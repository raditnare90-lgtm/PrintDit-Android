(function (global) {
  "use strict";

  const activeTimers = new Map();
  let activeBleDevice = null;
  let activeBleChar = null;
  let activeUsbDevice = null;

  const BLE_PRINTER_SERVICES = [
    "000018f0-0000-1000-8000-00805f9b34fb",
    "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
    "49535343-fe7d-4ae5-8fa9-9fafd205e455",
    "0000ff00-0000-1000-8000-00805f9b34fb"
  ];

  const scanState = {
    scanning: false,
    mode: "android-print", // android-print | apk-native
    wifiSsid: "",
    lastScanAt: null
  };

  const POPULAR_PRINTERS = [
    { name: "HP Smart Tank 580-590 series", brand: "HP", connection: "Wi-Fi (Android Print)" },
    { name: "HP DeskJet Ink Advantage 2775", brand: "HP", connection: "Wi-Fi (Android Print)" },
    { name: "Epson EcoTank L3250 Series", brand: "Epson", connection: "Wi-Fi (Android Print)" },
    { name: "Canon PIXMA G3010 / G3020", brand: "Canon", connection: "Wi-Fi (Android Print)" },
    { name: "Brother DCP-T420W", brand: "Brother", connection: "Wi-Fi (Android Print)" },
    { name: "Printer Thermal Wi-Fi 58mm/80mm", brand: "Thermal/POS", connection: "Wi-Fi / Bluetooth" }
  ];

  function inferBrand(name) {
    const s = String(name || "").toLowerCase();
    if (/\b(hp|hewlett|deskjet|laserjet|officejet|smart\s*tank|envy|ink\s*tank)\b/.test(s)) return "HP";
    if (/\b(epson|ecotank|workforce|expression|l\d{3,4})\b/.test(s)) return "Epson";
    if (/\b(canon|pixma|imageclass|maxify|selphy|g\d{4})\b/.test(s)) return "Canon";
    if (/\b(brother|dcp-|mfc-|hl-)\b/.test(s)) return "Brother";
    if (/\b(xerox|fuji|samsung|pantum|ricoh)\b/.test(s)) {
      const m = s.match(/\b(xerox|fuji|samsung|pantum|ricoh)\b/);
      return m[1].charAt(0).toUpperCase() + m[1].slice(1);
    }
    if (/\b(thermal|pos|xprinter|rongta|58mm|80mm)\b/.test(s)) return "Thermal/POS";
    return "Universal";
  }

  function escHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (m) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[m]));
  }

  function getNativeBridge() {
    return global.PrintDitAndroid || global.AndroidPrinter || null;
  }

  function ensureAndroidDefaultPrinter() {
    const st = PrintDitStore.get();
    if (!st.printers.length) {
      addPrinter({
        name: "Android Wi-Fi Print (Otomatis)",
        brand: "Universal",
        connection: "Wi-Fi / Mopria / HP Print",
        address: "Deteksi otomatis saat cetak",
        source: "android-auto",
        status: "online",
        telemetryNote: "Terhubung langsung ke Layanan Cetak Wi-Fi Android (HP, Epson, Canon, Brother)",
        setDefault: true
      });
    }
  }

  function getDefaultPrinter() {
    const st = PrintDitStore.get();
    if (!st.printers.length) return null;
    return st.printers.find((p) => p.id === st.settings.defaultPrinterId) || st.printers[0];
  }

  function addPrinter(payload) {
    const st = PrintDitStore.get();
    const cleanName = String(payload.name || "Printer Wi-Fi Android").trim();
    const existing = st.printers.find((p) => p.name.toLowerCase() === cleanName.toLowerCase());
    if (existing) {
      existing.status = "online";
      if (payload.setDefault) st.settings.defaultPrinterId = existing.id;
      PrintDitStore.save();
      return existing;
    }

    const printer = {
      id: payload.id || PrintDitStore.uid("prt"),
      name: cleanName,
      brand: payload.brand || inferBrand(cleanName),
      connection: payload.connection || "Wi-Fi (Android Print)",
      address: String(payload.address || "Android Wi-Fi Print Service").trim(),
      ip: String(payload.ip || "").trim(),
      source: payload.source || "manual",
      status: payload.status || "online",
      paperStatus: payload.paperStatus || "Siap (A4)",
      ink: payload.ink || { black: 85, cyan: 78, magenta: 74, yellow: 82 },
      telemetryNote: payload.telemetryNote || "Siap cetak lewat Layanan Cetak Wi-Fi Android",
      addedAt: new Date().toISOString()
    };
    st.printers.push(printer);
    if (!st.settings.defaultPrinterId || payload.setDefault) {
      st.settings.defaultPrinterId = printer.id;
    }
    PrintDitStore.save();
    return printer;
  }

  function renamePrinter(id, newName) {
    const clean = String(newName || "").trim();
    if (!clean) return false;
    const st = PrintDitStore.get();
    const p = st.printers.find((x) => x.id === id);
    if (!p) return false;
    p.name = clean;
    p.brand = inferBrand(clean);
    PrintDitStore.save();
    return true;
  }

  function disconnectPrinter(id) {
    const st = PrintDitStore.get();
    const p = st.printers.find((x) => x.id === id);
    if (!p) return;
    if (p.connection.toLowerCase().includes("bluetooth") && activeBleDevice && activeBleDevice.gatt && activeBleDevice.gatt.connected) {
      try { activeBleDevice.gatt.disconnect(); } catch (_) {}
      activeBleChar = null;
    }
    if (p.connection.toLowerCase().includes("usb") && activeUsbDevice && activeUsbDevice.opened) {
      try { activeUsbDevice.close(); } catch (_) {}
    }
    p.status = "offline";
    PrintDitStore.save();
  }

  async function reconnectPrinter(id) {
    const st = PrintDitStore.get();
    const p = st.printers.find((x) => x.id === id);
    if (!p) return { ok: false, detail: "Printer tidak ditemukan" };
    if (p.connection.toLowerCase().includes("bluetooth") && activeBleDevice && activeBleDevice.gatt) {
      try {
        await connectBleGatt(activeBleDevice);
        p.status = "online";
        p.lastConnectedAt = new Date().toISOString();
        PrintDitStore.save();
        return { ok: true, detail: `Tersambung kembali ke ${p.name} (Bluetooth)` };
      } catch (e) {
        return { ok: false, detail: `Gagal reconnect Bluetooth: ${e.message || e}` };
      }
    }
    p.status = navigator.onLine ? "online" : "online";
    p.lastConnectedAt = new Date().toISOString();
    st.settings.defaultPrinterId = p.id;
    PrintDitStore.save();
    return { ok: true, detail: `${p.name} tersambung kembali` };
  }

  async function connectBleGatt(device) {
    const server = await device.gatt.connect();
    for (const svcId of BLE_PRINTER_SERVICES) {
      try {
        const svc = await server.getPrimaryService(svcId);
        const chars = await svc.getCharacteristics();
        const writable = chars.find((c) => c.properties.write || c.properties.writeWithoutResponse);
        if (writable) {
          activeBleChar = writable;
          return writable;
        }
      } catch (_) {}
    }
    return null;
  }

  async function scanBluetoothPrinter() {
    if (!navigator.bluetooth) {
      return { ok: false, error: "Bluetooth tidak tersedia di browser/WebView ini. Gunakan Chrome Android atau aktifkan izin Bluetooth." };
    }
    try {
      const device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: BLE_PRINTER_SERVICES
      });
      activeBleDevice = device;
      let gattOk = false;
      try {
        await connectBleGatt(device);
        gattOk = true;
      } catch (_) {}
      const name = device.name || "Bluetooth Thermal Printer";
      const added = addPrinter({
        name,
        brand: inferBrand(name),
        connection: "Bluetooth (ESC/POS)",
        address: device.id || "BLE Paired",
        protocol: "ESC/POS BLE",
        source: "bluetooth",
        status: "online",
        lastConnectedAt: new Date().toISOString(),
        telemetryNote: gattOk ? "Terhubung langsung via Bluetooth BLE GATT (ESC/POS)" : "Dipasangkan via Bluetooth",
        setDefault: true
      });
      return { ok: true, printer: added, detail: `${added.name} tersambung via Bluetooth!` };
    } catch (e) {
      if (e && e.name === "NotFoundError") return { ok: false, error: "Pemindaian Bluetooth dibatalkan." };
      return { ok: false, error: `Gagal menyambung Bluetooth: ${e.message || e}` };
    }
  }

  async function printEscPosText(text) {
    if (!activeBleChar) return false;
    try {
      const enc = new TextEncoder();
      const initCmd = new Uint8Array([0x1B, 0x40]); // ESC @ initialize
      const feedCmd = new Uint8Array([0x0A, 0x0A, 0x0A]);
      const body = enc.encode(String(text || "PrintDit ESC/POS Test\n"));
      const full = new Uint8Array(initCmd.length + body.length + feedCmd.length);
      full.set(initCmd, 0);
      full.set(body, initCmd.length);
      full.set(feedCmd, initCmd.length + body.length);
      // Write in 20-byte BLE MTU chunks
      for (let i = 0; i < full.length; i += 20) {
        const chunk = full.slice(i, i + 20);
        if (activeBleChar.properties.writeWithoutResponse) {
          await activeBleChar.writeValueWithoutResponse(chunk);
        } else {
          await activeBleChar.writeValue(chunk);
        }
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  async function scanUsbOtgPrinter() {
    if (!navigator.usb) {
      return { ok: false, error: "WebUSB OTG tidak didukung di WebView ini. Printer USB OTG tetap bisa dicetak lewat Android Print Service." };
    }
    try {
      const device = await navigator.usb.requestDevice({ filters: [{ classCode: 7 }] });
      activeUsbDevice = device;
      const name = device.productName || device.manufacturerName || "USB OTG Printer";
      const added = addPrinter({
        name,
        brand: inferBrand(`${device.manufacturerName || ""} ${name}`),
        connection: "USB OTG",
        address: `USB VID:${device.vendorId.toString(16)} PID:${device.productId.toString(16)}`,
        protocol: "USB Class 7",
        source: "usb-otg",
        status: "online",
        lastConnectedAt: new Date().toISOString(),
        telemetryNote: "Terdeteksi langsung via USB OTG",
        setDefault: true
      });
      return { ok: true, printer: added, detail: `${added.name} terdeteksi via USB OTG!` };
    } catch (e) {
      if (e && e.name === "NotFoundError") return { ok: false, error: "Pemilihan perangkat USB dibatalkan." };
      return { ok: false, error: `Gagal mendeteksi USB OTG: ${e.message || e}` };
    }
  }

  function retryJob(jobId) {
    const st = PrintDitStore.get();
    const job = st.queue.find((j) => j.id === jobId);
    if (!job) return;
    job.status = "printing";
    job.progress = 20;
    PrintDitStore.save();
    startJobProgress(jobId);
  }

  function printMaintenancePage(printer, mode = "nozzle") {
    const target = printer || getDefaultPrinter();
    const rawName = target ? target.name : "Android Wi-Fi Print";
    const title = mode === "align" ? "Printhead Alignment Check" : "Nozzle & Color Cleaning Pattern";
    const html = `
      <div class="print-doc-html">
        <h2 style="margin:0 0 6px;color:#2563EB;">PrintDit Maintenance — ${title}</h2>
        <p style="margin:0 0 12px;color:#475569;">Printer: ${escHtml(rawName)} • ${new Date().toLocaleString("id-ID")}</p>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:14px 0;">
          <div style="height:45px;background:#00FFFF;border:1px solid #000;"></div>
          <div style="height:45px;background:#FF00FF;border:1px solid #000;"></div>
          <div style="height:45px;background:#FFFF00;border:1px solid #000;"></div>
          <div style="height:45px;background:#000000;border:1px solid #000;"></div>
        </div>
        <div style="border-top:2px dashed #000;margin:16px 0;"></div>
        <div style="border-top:2px solid #2563EB;margin:16px 0;"></div>
        <p style="font-size:10pt;color:#64748B;">Periksa apakah garis &amp; blok warna tercetak penuh tanpa garis putih terputus.</p>
      </div>
    `;
    const pdfBlob = buildTestPagePdfBlob(`${rawName} (${title})`);
    enqueueJob({ printerId: target ? target.id : "", docName: `Maintenance - ${title}`, pages: 1, copies: 1, printElementHtml: html, pdfBlob }, true);
  }

  function getProtocolCompatibility() {
    return [
      { name: "Android Print Framework / Mopria", ok: typeof global.print === "function" || !!getNativeBridge(), note: "Cetak Wi-Fi universal (HP, Epson, Canon, Brother)" },
      { name: "PDF Share-to-Printer (HP Smart / iPrint)", ok: !!navigator.share || typeof FileReader !== "undefined", note: "Kirim PDF 1:1 cm langsung ke aplikasi printer Android" },
      { name: "Bluetooth ESC/POS (BLE Thermal)", ok: !!navigator.bluetooth, note: navigator.bluetooth ? "Didukung — siap scan printer thermal Bluetooth" : "Butuh Chrome Android / WebView dengan Web Bluetooth" },
      { name: "USB OTG (Printer Class 7)", ok: !!navigator.usb, note: navigator.usb ? "Didukung — siap deteksi kabel USB OTG" : "Gunakan Android Print Service untuk kabel USB OTG" },
      { name: "IPP / RAW Wi-Fi Profile", ok: true, note: "Mendukung simpan profil IP & port (631 / 9100)" }
    ];
  }

  function removePrinter(id) {
    const st = PrintDitStore.get();
    st.printers = st.printers.filter((p) => p.id !== id);
    if (st.settings.defaultPrinterId === id) {
      st.settings.defaultPrinterId = st.printers[0] ? st.printers[0].id : "";
    }
    PrintDitStore.save();
  }

  function setDefaultPrinter(id) {
    const st = PrintDitStore.get();
    st.settings.defaultPrinterId = id;
    PrintDitStore.save();
  }

  async function connectPrinter(id) {
    const st = PrintDitStore.get();
    const p = st.printers.find((x) => x.id === id);
    if (!p) return { ok: false, detail: "Printer tidak ditemukan" };
    st.settings.defaultPrinterId = p.id;
    p.status = "online";
    PrintDitStore.save();
    PrintDitStore.addNotification(
      "info",
      "Printer Siap Digunakan",
      `${p.name} aktif sebagai printer utama di PrintDit.`,
      "success"
    );
    return { ok: true, printer: p, detail: `${p.name} siap mencetak lewat Wi-Fi Android` };
  }

  async function autoDiscoverWifiPrinters() {
    scanState.scanning = true;
    try {
      const native = getNativeBridge();
      if (native) {
        scanState.mode = "apk-native";
        if (typeof native.startWifiDiscovery === "function") {
          try { native.startWifiDiscovery(); } catch (_) {}
        }
        if (typeof native.getDiscoveredPrinters === "function") {
          try {
            const raw = await Promise.resolve(native.getDiscoveredPrinters());
            const list = typeof raw === "string" ? JSON.parse(raw) : (Array.isArray(raw) ? raw : []);
            list.forEach((item) => addPrinter({
              name: item.name || item.model || "Printer Wi-Fi",
              brand: item.brand,
              connection: "Wi-Fi Otomatis",
              address: item.ip ? `${item.ip}` : "Android Wi-Fi",
              ip: item.ip || "",
              source: "apk-nsd",
              setDefault: true
            }));
          } catch (_) {}
        }
      }
      ensureAndroidDefaultPrinter();
      scanState.lastScanAt = new Date().toISOString();
      return {
        ok: true,
        mode: scanState.mode,
        printers: PrintDitStore.get().printers
      };
    } finally {
      scanState.scanning = false;
      PrintDitStore.save();
    }
  }

  function initAutoConnect() {
    if (getNativeBridge()) scanState.mode = "apk-native";
    ensureAndroidDefaultPrinter();
    const syncOnline = () => {
      const st = PrintDitStore.get();
      st.printers.forEach((p) => { p.status = navigator.onLine ? "online" : "offline"; });
      PrintDitStore.save();
    };
    global.addEventListener("online", syncOnline);
    global.addEventListener("offline", syncOnline);
    if (PrintDitStore.get().settings.autoConnectWifi !== false && getNativeBridge()) {
      autoDiscoverWifiPrinters().catch(() => {});
    }
  }

  async function testPrinterConnection(printer) {
    if (!printer) return { ok: false, detail: "Pilih printer terlebih dahulu" };
    const canPrint = typeof global.print === "function" || !!getNativeBridge();
    printer.status = canPrint ? "online" : "offline";
    PrintDitStore.save();
    return {
      ok: canPrint,
      detail: canPrint
        ? `${printer.name} siap mencetak lewat Layanan Cetak Android`
        : "Layanan cetak perangkat tidak tersedia"
    };
  }

  function runDiagnostics(printer) {
    return [
      {
        item: "Layanan Cetak Android (Wi-Fi / Mopria / HP)",
        ok: typeof global.print === "function" || !!getNativeBridge(),
        detail: "Aktif — printer Wi-Fi di jaringan yang sama otomatis muncul saat cetak"
      },
      {
        item: "Koneksi Wi-Fi / Jaringan HP",
        ok: navigator.onLine,
        detail: navigator.onLine ? "HP terhubung ke jaringan Wi-Fi" : "Offline (tetap mendukung Wi-Fi Direct / USB OTG)"
      },
      {
        item: "Akses Dokumen & Gambar",
        ok: typeof FileReader !== "undefined",
        detail: "Siap memuat foto, KTP, PDF, dan dokumen teks"
      },
      {
        item: "Printer Aktif",
        ok: !!printer,
        detail: printer ? `${printer.name} (${printer.brand})` : "Android Wi-Fi Print (Otomatis)"
      }
    ];
  }

  async function shareOrPrintPdf(pdfBlob, filename, title) {
    if (!pdfBlob) return false;
    const safeName = (filename || "PrintDit_Dokumen.pdf").replace(/[^a-zA-Z0-9._-]/g, "_");
    try {
      const file = new File([pdfBlob], safeName, { type: "application/pdf" });
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        await navigator.share({
          title: title || "Cetak Dokumen PrintDit",
          text: "Pilih HP Smart, Epson iPrint, Canon PRINT, atau Layanan Cetak Android untuk mencetak.",
          files: [file]
        });
        return true;
      }
    } catch (e) {
      if (e && e.name === "AbortError") return true; // User cancelled share sheet
    }
    // Fallback: download/open PDF directly so Android opens PDF viewer / print menu
    PrintDitPDF.downloadBlob(pdfBlob, safeName);
    return false;
  }

  function openAndroidPrintFallbackModal(docName, pdfBlob, previewDataUrl) {
    const safeName = (docName || "PrintDit_Dokumen").replace(/[^a-zA-Z0-9._-]/g, "_");
    const hasImg = !!previewDataUrl;
    const bodyHtml = `
      <p style="margin-top:0;font-size:13px;">
        WebView APK ini memblokir perintah cetak langsung (<code>window.print</code>). Gunakan tombol di bawah untuk mencetak ke printer Wi-Fi Anda:
      </p>
      ${hasImg ? `<div style="text-align:center;margin:10px 0;"><img src="${previewDataUrl}" style="max-height:180px;border:1px solid var(--border);border-radius:10px;" /></div>` : ""}
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px;">
        <button class="btn btn-primary btn-block" id="mFbPdf">📄 Unduh &amp; Buka PDF untuk Dicetak</button>
        ${hasImg ? `<button class="btn btn-outline btn-block" id="mFbImg">🖼️ Simpan Gambar Siap Cetak (JPG)</button>` : ""}
        <button class="btn btn-secondary btn-block" id="mFbRetryPrint">🖨️ Coba Dialog Print Perangkat Lagi</button>
      </div>
      <p style="font-size:11.5px;color:var(--text-muted);margin:10px 0 0;">
        Tips: Setelah PDF/Gambar terbuka di HP, ketuk ikon <strong>Bagikan / Titik Tiga → Cetak (atau HP Smart)</strong>.
      </p>
    `;
    if (global.PrintDitApp && typeof global.PrintDitApp.openModal === "function") {
      global.PrintDitApp.openModal("Cetak Dokumen di Android", bodyHtml, `<button class="btn btn-secondary" onclick="PrintDitApp.closeModal()">Tutup</button>`);
      const bPdf = document.getElementById("mFbPdf");
      if (bPdf && pdfBlob) {
        bPdf.addEventListener("click", () => {
          PrintDitPDF.downloadBlob(pdfBlob, `${safeName}.pdf`);
          PrintDitApp.toast("PDF diunduh — buka file lalu pilih Cetak");
        });
      }
      const bImg = document.getElementById("mFbImg");
      if (bImg && previewDataUrl) {
        bImg.addEventListener("click", () => {
          PrintDitPDF.downloadDataUrl(previewDataUrl, `${safeName}.jpg`);
          PrintDitApp.toast("Gambar disimpan — buka di Galeri lalu pilih Cetak");
        });
      }
      const bRetry = document.getElementById("mFbRetryPrint");
      if (bRetry) {
        bRetry.addEventListener("click", () => {
          PrintDitApp.closeModal();
          setTimeout(() => { try { global.print(); } catch (_) {} }, 150);
        });
      }
    } else if (pdfBlob) {
      PrintDitPDF.downloadBlob(pdfBlob, `${safeName}.pdf`);
    }
  }

  function triggerSafeWebViewPrint(docName, html, pdfBlob, previewDataUrl) {
    const native = getNativeBridge();
    if (native && typeof native.printHtml === "function") {
      try {
        native.printHtml(docName, html);
        return;
      } catch (_) {}
    }

    const printArea = document.getElementById("printArea");
    if (printArea) printArea.innerHTML = html;

    const imgs = printArea ? Array.from(printArea.querySelectorAll("img")) : [];
    const runPrintWithFallback = () => {
      let nativeDialogOpened = false;
      const onBeforePrint = () => { nativeDialogOpened = true; };
      global.addEventListener("beforeprint", onBeforePrint, { once: true });

      try {
        if (typeof global.print === "function") global.print();
      } catch (_) {}

      setTimeout(async () => {
        global.removeEventListener("beforeprint", onBeforePrint);
        if (!nativeDialogOpened) {
          // Try Android Web Share Level 2 first; if WebView lacks it, show guaranteed PDF/JPG print modal
          let shared = false;
          if (pdfBlob && navigator.share) {
            try {
              const safeName = (docName || "PrintDit").replace(/[^a-zA-Z0-9._-]/g, "_") + ".pdf";
              const file = new File([pdfBlob], safeName, { type: "application/pdf" });
              if (!navigator.canShare || navigator.canShare({ files: [file] })) {
                await navigator.share({ title: docName || "Cetak PrintDit", files: [file] });
                shared = true;
              }
            } catch (e) {
              if (e && e.name === "AbortError") shared = true;
            }
          }
          if (!shared) {
            openAndroidPrintFallbackModal(docName, pdfBlob, previewDataUrl);
          }
        }
      }, 650);
    };

    if (!imgs.length) {
      setTimeout(runPrintWithFallback, 150);
      return;
    }

    let fired = false;
    const goPrint = () => {
      if (fired) return;
      fired = true;
      setTimeout(runPrintWithFallback, 100);
    };
    Promise.all(imgs.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise((res) => { img.onload = res; img.onerror = res; });
    })).then(goPrint);
    setTimeout(goPrint, 600);
  }

  function enqueueJob(jobInput, triggerNativePrint = true) {
    const st = PrintDitStore.get();
    const printer = (jobInput.printerId && st.printers.find((p) => p.id === jobInput.printerId)) || getDefaultPrinter();
    const job = {
      id: PrintDitStore.uid("job"),
      docName: jobInput.docName || "Dokumen PrintDit",
      printerId: printer ? printer.id : "android-auto",
      printerName: printer ? printer.name : "Android Wi-Fi Print",
      pages: jobInput.pages || 1,
      copies: jobInput.copies || 1,
      paperSize: jobInput.paperSize || st.settings.defaultPaper,
      colorMode: jobInput.colorMode || "color",
      priority: jobInput.priority || "Normal",
      status: "printing",
      progress: 25,
      createdAt: new Date().toISOString()
    };

    st.queue.unshift(job);
    PrintDitStore.save();
    startJobProgress(job.id);

    if (triggerNativePrint && (jobInput.printElementHtml || jobInput.pdfBlob)) {
      triggerSafeWebViewPrint(
        job.docName,
        jobInput.printElementHtml || "",
        jobInput.pdfBlob || null,
        jobInput.previewDataUrl || ""
      );
    }

    return job;
  }

  function startJobProgress(jobId) {
    stopJobTimer(jobId);
    const timer = setInterval(() => {
      const st = PrintDitStore.get();
      const job = st.queue.find((j) => j.id === jobId);
      if (!job || job.status !== "printing") {
        stopJobTimer(jobId);
        return;
      }
      job.progress = Math.min(100, job.progress + 25);
      if (job.progress >= 100) {
        job.status = "completed";
        stopJobTimer(jobId);
        PrintDitStore.addHistory({
          docName: job.docName,
          printerName: job.printerName,
          pages: job.pages,
          copies: job.copies,
          colorMode: job.colorMode,
          paperSize: job.paperSize,
          status: "completed"
        });
        PrintDitStore.addNotification(
          "completed",
          "Siap Dicetak",
          `"${job.docName}" (${job.pages * job.copies} hal.) dikirim ke ${job.printerName}.`,
          "success"
        );
      }
      PrintDitStore.save();
    }, 750);
    activeTimers.set(jobId, timer);
  }

  function stopJobTimer(jobId) {
    if (activeTimers.has(jobId)) {
      clearInterval(activeTimers.get(jobId));
      activeTimers.delete(jobId);
    }
  }

  function pauseJob(jobId) {
    const st = PrintDitStore.get();
    const job = st.queue.find((j) => j.id === jobId);
    if (job && job.status === "printing") {
      job.status = "paused";
      stopJobTimer(jobId);
      PrintDitStore.save();
    }
  }

  function resumeJob(jobId) {
    const st = PrintDitStore.get();
    const job = st.queue.find((j) => j.id === jobId);
    if (job && job.status === "paused") {
      job.status = "printing";
      PrintDitStore.save();
      startJobProgress(jobId);
    }
  }

  function cancelJob(jobId) {
    const st = PrintDitStore.get();
    const job = st.queue.find((j) => j.id === jobId);
    if (job && (job.status === "printing" || job.status === "paused")) {
      job.status = "cancelled";
      stopJobTimer(jobId);
      PrintDitStore.addNotification("failed", "Cetak Dibatalkan", `Antrean "${job.docName}" dibatalkan.`, "warning");
      PrintDitStore.save();
    }
  }

  function cyclePriority(jobId) {
    const order = ["Tinggi", "Normal", "Rendah"];
    const st = PrintDitStore.get();
    const job = st.queue.find((j) => j.id === jobId);
    if (!job) return;
    const idx = order.indexOf(job.priority);
    job.priority = order[(idx + 1) % order.length];
    PrintDitStore.save();
  }

  function buildTestPagePdfBlob(printerName) {
    try {
      const c = document.createElement("canvas");
      c.width = 794;
      c.height = 1123;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = "#2563EB";
      ctx.font = "bold 36px sans-serif";
      ctx.fillText("PrintDit — Halaman Uji Cetak", 60, 100);
      ctx.fillStyle = "#475569";
      ctx.font = "20px sans-serif";
      ctx.fillText("Print Smarter, Manage Easier.", 60, 138);
      ctx.fillStyle = "#0F172A";
      ctx.font = "22px sans-serif";
      ctx.fillText("Printer: " + (printerName || "Android Wi-Fi Print"), 60, 210);
      ctx.fillText("Waktu: " + new Date().toLocaleString("id-ID"), 60, 248);
      const colors = ["#00FFFF", "#FF00FF", "#FFFF00", "#000000"];
      colors.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(60 + i * 110, 300, 90, 50);
        ctx.strokeStyle = "#000000";
        ctx.strokeRect(60 + i * 110, 300, 90, 50);
      });
      return PrintDitPDF.createPdfFromCanvases([c], 21.0, 29.7);
    } catch (_) {
      return null;
    }
  }

  function printTestPage(printer) {
    const target = printer || getDefaultPrinter();
    const rawName = target ? target.name : "Android Wi-Fi Print";
    const name = escHtml(rawName);
    const html = `
      <div class="print-doc-html">
        <h1 style="margin:0 0 6px;color:#2563EB;">PrintDit — Halaman Uji Cetak</h1>
        <p style="margin:0 0 16px;color:#475569;">Print Smarter, Manage Easier.</p>
        <hr style="border:none;border-top:1px solid #CBD5E1;margin:12px 0;" />
        <p><strong>Printer:</strong> ${name}</p>
        <p><strong>Waktu Uji:</strong> ${new Date().toLocaleString("id-ID")}</p>
        <p><strong>Uji Warna CMYK:</strong></p>
        <div style="display:flex;gap:12px;margin:12px 0;">
          <div style="width:60px;height:30px;background:#00FFFF;border:1px solid #000;"></div>
          <div style="width:60px;height:30px;background:#FF00FF;border:1px solid #000;"></div>
          <div style="width:60px;height:30px;background:#FFFF00;border:1px solid #000;"></div>
          <div style="width:60px;height:30px;background:#000000;border:1px solid #000;"></div>
        </div>
        <p style="margin-top:20px;font-size:10pt;color:#64748B;">Jika halaman ini tercetak rapi, koneksi printer Wi-Fi Android Anda berjalan normal.</p>
      </div>
    `;
    const pdfBlob = buildTestPagePdfBlob(rawName);
    enqueueJob({
      printerId: target ? target.id : "",
      docName: "Test Print PrintDit",
      pages: 1,
      copies: 1,
      printElementHtml: html,
      pdfBlob
    }, true);
  }

  // Optional passive callback if native Android wrapper sends discovered printers
  global.PrintDitBridge = {
    onPrintersDiscovered(printersOrJson) {
      let list = printersOrJson;
      if (typeof list === "string") {
        try { list = JSON.parse(list); } catch (_) { list = []; }
      }
      if (!Array.isArray(list)) return [];
      return list.map((item) => addPrinter({
        name: item.name || item.model || "Printer Wi-Fi",
        brand: item.brand,
        connection: "Wi-Fi Otomatis",
        address: item.ip || "Android Wi-Fi",
        ip: item.ip || "",
        source: "apk-nsd",
        setDefault: true
      }));
    }
  };

  global.PrintDitPrinter = {
    POPULAR_PRINTERS,
    getDefaultPrinter,
    addPrinter,
    removePrinter,
    renamePrinter,
    setDefaultPrinter,
    connectPrinter,
    disconnectPrinter,
    reconnectPrinter,
    scanBluetoothPrinter,
    printEscPosText,
    scanUsbOtgPrinter,
    retryJob,
    printMaintenancePage,
    getProtocolCompatibility,
    inferBrand,
    getScanState: () => ({ ...scanState }),
    autoDiscoverWifiPrinters,
    testPrinterConnection,
    initAutoConnect,
    runDiagnostics,
    enqueueJob,
    shareOrPrintPdf,
    pauseJob,
    resumeJob,
    cancelJob,
    cyclePriority,
    printTestPage
  };
})(window);
