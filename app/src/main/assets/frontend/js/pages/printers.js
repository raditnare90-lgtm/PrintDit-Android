(function (global) {
  "use strict";

  global.PrintDitPages = global.PrintDitPages || {};
  let activeTab = "wifi"; // wifi | bluetooth | usb

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, (m) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[m]));
  }

  global.PrintDitPages.printers = {
    render(container) {
      const st = PrintDitStore.get();
      const defId = st.settings.defaultPrinterId;
      const defPrinter = PrintDitPrinter.getDefaultPrinter();

      container.innerHTML = `
        <!-- ACTIVE PRINTER HERO CARD -->
        <div class="card" style="margin-bottom:14px;padding:18px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:14px;min-width:0;">
              <div style="width:50px;height:50px;border-radius:15px;background:linear-gradient(135deg,#2563EB,#38BDF8);color:#fff;display:flex;align-items:center;justify-content:center;font-size:24px;flex-shrink:0;">
                🖨️
              </div>
              <div style="min-width:0;">
                <h3 class="card-title" style="font-size:16.5px;margin-bottom:3px;">
                  ${defPrinter ? esc(defPrinter.name) : "Android Wi-Fi Print"}
                </h3>
                <p class="card-sub" style="margin:0;">
                  ${defPrinter ? `${esc(defPrinter.brand)} • ${esc(defPrinter.connection)}` : "Siap cetak lewat Layanan Cetak Android"}
                </p>
              </div>
            </div>
            <span class="badge ${defPrinter && defPrinter.status === "offline" ? "badge-danger" : "badge-success"}">
              ${defPrinter && defPrinter.status === "offline" ? "● Terputus" : "● Siap Cetak"}
            </span>
          </div>

          <div class="btn-row" style="margin-top:14px;flex-wrap:wrap;gap:8px;">
            <button class="btn btn-primary btn-sm" id="prBtnQuickPrint">Mulai Cetak</button>
            <button class="btn btn-outline btn-sm" id="prBtnQuickTest">Test Print</button>
            <button class="btn btn-secondary btn-sm" id="prBtnMaint">Maintenance</button>
            <button class="btn btn-secondary btn-sm" id="prBtnDiag">Diagnostik &amp; Solusi</button>
          </div>
        </div>

        <!-- CONNECTION MODE TABS: WI-FI | BLUETOOTH | USB OTG -->
        <div class="chip-row" id="prConnTabs" style="margin-bottom:12px;">
          <button class="chip ${activeTab === "wifi" ? "active" : ""}" data-tab="wifi">📶 Wi-Fi Printer</button>
          <button class="chip ${activeTab === "bluetooth" ? "active" : ""}" data-tab="bluetooth">🔵 Bluetooth (ESC/POS)</button>
          <button class="chip ${activeTab === "usb" ? "active" : ""}" data-tab="usb">🔌 USB OTG</button>
        </div>

        <div class="card" style="margin-bottom:14px;">
          ${renderConnectionPanel()}
        </div>

        <!-- SAVED & RECENTLY CONNECTED PRINTERS -->
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Printer Tersimpan (${st.printers.length})</h3>
              <p class="card-sub" style="margin:0;">Multi-printer, ubah nama, putuskan, atau sambungkan ulang kapan saja.</p>
            </div>
            <button class="btn btn-secondary btn-sm" id="prBtnCompat">Cek Protokol</button>
          </div>

          ${
            st.printers.map((p) => {
              const isActive = p.id === defId;
              const isOffline = p.status === "offline";
              return `
                <div style="border:${isActive ? "2px solid #2563EB" : "1px solid var(--border)"};border-radius:14px;padding:13px;margin-bottom:10px;background:var(--bg-subtle);display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
                  <div style="min-width:0;flex:1;">
                    <div style="font-weight:700;font-size:14px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                      <span>${esc(p.name)}</span>
                      ${isActive ? '<span class="badge badge-brand">Default</span>' : ""}
                      <span class="badge ${isOffline ? "badge-danger" : "badge-success"}">${isOffline ? "Offline" : "Online"}</span>
                    </div>
                    <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">
                      ${esc(p.brand)} • ${esc(p.connection)}${p.ip ? ` • ${esc(p.ip)}` : ""}
                    </div>
                  </div>
                  <div class="btn-row" style="gap:6px;flex-wrap:wrap;">
                    ${!isActive ? `<button class="btn btn-primary btn-sm" data-connect="${p.id}">Gunakan</button>` : ""}
                    ${isOffline
                      ? `<button class="btn btn-outline btn-sm" data-reconnect="${p.id}">Sambung Ulang</button>`
                      : `<button class="btn btn-secondary btn-sm" data-disconnect="${p.id}">Putuskan</button>`}
                    <button class="btn btn-secondary btn-sm" data-rename="${p.id}">Ubah Nama</button>
                    <button class="btn btn-outline btn-sm" data-test="${p.id}">Test Print</button>
                    ${st.printers.length > 1 ? `<button class="btn btn-danger-soft btn-sm" data-del="${p.id}">Hapus</button>` : ""}
                  </div>
                </div>
              `;
            }).join("")
          }
        </div>
      `;

      bindEvents(container, st, defPrinter);
    }
  };

  function renderConnectionPanel() {
    if (activeTab === "bluetooth") {
      return `
        <h3 class="card-title" style="margin-bottom:4px;">Koneksi Printer Bluetooth (Thermal / ESC/POS)</h3>
        <p class="card-sub" style="margin-bottom:12px;">Pindai &amp; pasangkan printer Bluetooth (XPrinter, RPP02N, EPPOS, Panda 58mm/80mm).</p>
        <div class="btn-row" style="flex-wrap:wrap;gap:8px;">
          <button class="btn btn-primary" id="prBtnScanBle">🔵 Pindai &amp; Pasangkan Bluetooth</button>
          <button class="btn btn-outline" id="prBtnTestEscPos">Cetak Uji ESC/POS</button>
        </div>
      `;
    }
    if (activeTab === "usb") {
      return `
        <h3 class="card-title" style="margin-bottom:4px;">Koneksi Printer USB OTG</h3>
        <p class="card-sub" style="margin-bottom:12px;">Colokkan kabel USB OTG ke HP Android lalu tekan Deteksi USB OTG.</p>
        <div class="btn-row" style="flex-wrap:wrap;gap:8px;">
          <button class="btn btn-primary" id="prBtnScanUsb">🔌 Deteksi Printer USB OTG</button>
        </div>
      `;
    }
    return `
      <h3 class="card-title" style="margin-bottom:4px;">Tambah Printer Wi-Fi Cepat (1 Klik)</h3>
      <p class="card-sub" style="margin-bottom:12px;">Pilih tipe printer Wi-Fi Anda, atau ketik nama / IP printer di bawah:</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px;margin-bottom:12px;">
        ${PrintDitPrinter.POPULAR_PRINTERS.map((m, idx) => `
          <button class="btn btn-secondary" data-preset="${idx}" style="justify-content:flex-start;text-align:left;padding:10px 12px;height:auto;">
            <div>
              <div style="font-weight:700;font-size:12.5px;">${esc(m.name)}</div>
              <div style="font-size:11px;color:var(--text-muted);">${esc(m.brand)} • ${esc(m.connection)}</div>
            </div>
          </button>
        `).join("")}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <input class="input" id="prName" style="flex:1.4;min-width:180px;" placeholder="Nama printer (cth: HP Smart Tank 580)" />
        <input class="input" id="prIp" style="flex:1;min-width:140px;" placeholder="IP Wi-Fi (opsional)" />
        <button class="btn btn-primary" id="prBtnAdd">+ Tambah</button>
      </div>
    `;
  }

  function bindEvents(container, st, defPrinter) {
    container.querySelectorAll("#prConnTabs .chip").forEach((ch) => {
      ch.addEventListener("click", () => {
        activeTab = ch.dataset.tab;
        PrintDitPages.printers.render(container);
      });
    });

    container.querySelector("#prBtnQuickPrint").addEventListener("click", () => PrintDitApp.navigate("printCenter"));
    container.querySelector("#prBtnQuickTest").addEventListener("click", () => {
      PrintDitPrinter.printTestPage(defPrinter);
      PrintDitApp.toast("Menjalankan Test Print...");
    });

    container.querySelector("#prBtnMaint").addEventListener("click", () => {
      PrintDitApp.openModal(
        "Printer Maintenance",
        `<p style="margin-top:0;font-size:13px;">Pilih pola perawatan untuk membersihkan &amp; mengecek hasil head printer Anda:</p>
         <div style="display:flex;flex-direction:column;gap:8px;">
           <button class="btn btn-primary btn-block" id="mMaintNozzle">🎨 Nozzle &amp; Color Cleaning Pattern</button>
           <button class="btn btn-outline btn-block" id="mMaintAlign">📐 Printhead Alignment Check</button>
         </div>`,
        `<button class="btn btn-secondary" onclick="PrintDitApp.closeModal()">Tutup</button>`
      );
      document.getElementById("mMaintNozzle")?.addEventListener("click", () => {
        PrintDitApp.closeModal();
        PrintDitPrinter.printMaintenancePage(defPrinter, "nozzle");
      });
      document.getElementById("mMaintAlign")?.addEventListener("click", () => {
        PrintDitApp.closeModal();
        PrintDitPrinter.printMaintenancePage(defPrinter, "align");
      });
    });

    container.querySelector("#prBtnDiag").addEventListener("click", () => {
      const checks = PrintDitPrinter.runDiagnostics(PrintDitPrinter.getDefaultPrinter());
      const html = checks.map((c) => `
        <div class="toggle-item">
          <div><div style="font-weight:700;font-size:13px;">${esc(c.item)}</div><div style="font-size:12px;color:var(--text-muted);">${esc(c.detail)}</div></div>
          <span class="badge ${c.ok ? "badge-success" : "badge-warning"}">${c.ok ? "OK" : "Cek"}</span>
        </div>
      `).join("") + `
        <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);font-size:12px;color:var(--text-muted);">
          <strong>Panduan Troubleshooting Cepat:</strong>
          <ul style="padding-left:18px;margin:6px 0 0;">
            <li><strong>Printer Tidak Ditemukan:</strong> Pastikan HP &amp; printer di jaringan Wi-Fi yang sama atau Bluetooth aktif.</li>
            <li><strong>Kertas Habis / Offline:</strong> Cek tray kertas &amp; pastikan lampu Wi-Fi printer tidak berkedip merah.</li>
            <li><strong>WebView Blokir Print:</strong> Gunakan tombol <em>Kirim ke HP Smart / PDF</em> di Print Center.</li>
          </ul>
        </div>
      `;
      PrintDitApp.openModal("Diagnostik & Troubleshooting", html, `<button class="btn btn-primary" onclick="PrintDitApp.closeModal()">Tutup</button>`);
    });

    container.querySelector("#prBtnCompat").addEventListener("click", () => {
      const list = PrintDitPrinter.getProtocolCompatibility();
      const html = list.map((x) => `
        <div class="toggle-item">
          <div><div style="font-weight:700;font-size:13px;">${esc(x.name)}</div><div style="font-size:11.5px;color:var(--text-muted);">${esc(x.note)}</div></div>
          <span class="badge ${x.ok ? "badge-success" : "badge-muted"}">${x.ok ? "Didukung" : "Terbatas"}</span>
        </div>
      `).join("");
      PrintDitApp.openModal("Kompatibilitas Protokol Printer", html, `<button class="btn btn-primary" onclick="PrintDitApp.closeModal()">Tutup</button>`);
    });

    const scanBle = container.querySelector("#prBtnScanBle");
    if (scanBle) {
      scanBle.addEventListener("click", async () => {
        const res = await PrintDitPrinter.scanBluetoothPrinter();
        PrintDitApp.toast(res.ok ? res.detail : res.error);
        if (res.ok) PrintDitPages.printers.render(container);
      });
    }
    const testEsc = container.querySelector("#prBtnTestEscPos");
    if (testEsc) {
      testEsc.addEventListener("click", async () => {
        const ok = await PrintDitPrinter.printEscPosText("PrintDit ESC/POS\nTest Bluetooth OK!\n------------------\n");
        PrintDitApp.toast(ok ? "Data ESC/POS terkirim ke printer Bluetooth!" : "Pasangkan printer Bluetooth BLE dulu");
      });
    }
    const scanUsb = container.querySelector("#prBtnScanUsb");
    if (scanUsb) {
      scanUsb.addEventListener("click", async () => {
        const res = await PrintDitPrinter.scanUsbOtgPrinter();
        PrintDitApp.toast(res.ok ? res.detail : res.error);
        if (res.ok) PrintDitPages.printers.render(container);
      });
    }

    container.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = PrintDitPrinter.POPULAR_PRINTERS[Number(btn.dataset.preset)];
        if (!item) return;
        PrintDitPrinter.addPrinter({ ...item, setDefault: true, source: "preset" });
        PrintDitApp.toast(`${item.name} dipilih & aktif!`);
        PrintDitPages.printers.render(container);
      });
    });

    const addBtn = container.querySelector("#prBtnAdd");
    if (addBtn) {
      addBtn.addEventListener("click", () => {
        const name = container.querySelector("#prName").value.trim();
        const ip = container.querySelector("#prIp").value.trim();
        if (!name && !ip) return PrintDitApp.toast("Ketik nama atau IP printer dulu");
        PrintDitPrinter.addPrinter({
          name: name || `Wi-Fi Printer (${ip})`,
          ip,
          address: ip || "Android Wi-Fi Print Service",
          connection: ip ? "Wi-Fi (IP)" : "Wi-Fi (Android Print)",
          setDefault: true,
          source: "manual"
        });
        PrintDitApp.toast("Printer ditambahkan & aktif");
        PrintDitPages.printers.render(container);
      });
    }

    container.querySelectorAll("[data-connect]").forEach((b) => {
      b.addEventListener("click", async () => {
        const res = await PrintDitPrinter.connectPrinter(b.dataset.connect);
        PrintDitApp.toast(res.detail);
        PrintDitPages.printers.render(container);
      });
    });
    container.querySelectorAll("[data-disconnect]").forEach((b) => {
      b.addEventListener("click", () => {
        PrintDitPrinter.disconnectPrinter(b.dataset.disconnect);
        PrintDitApp.toast("Printer diputuskan");
        PrintDitPages.printers.render(container);
      });
    });
    container.querySelectorAll("[data-reconnect]").forEach((b) => {
      b.addEventListener("click", async () => {
        const res = await PrintDitPrinter.reconnectPrinter(b.dataset.reconnect);
        PrintDitApp.toast(res.detail);
        PrintDitPages.printers.render(container);
      });
    });
    container.querySelectorAll("[data-rename]").forEach((b) => {
      b.addEventListener("click", () => {
        const p = st.printers.find((x) => x.id === b.dataset.rename);
        if (!p) return;
        PrintDitApp.openModal(
          "Ubah Nama Printer",
          `<div class="form-group"><label class="form-label">Nama Baru</label><input class="input" id="mRenInput" value="${esc(p.name)}" /></div>`,
          `<button class="btn btn-secondary" onclick="PrintDitApp.closeModal()">Batal</button><button class="btn btn-primary" id="mRenSave">Simpan</button>`
        );
        document.getElementById("mRenSave")?.addEventListener("click", () => {
          const v = document.getElementById("mRenInput").value.trim();
          if (v) { PrintDitPrinter.renamePrinter(p.id, v); PrintDitApp.toast("Nama printer diperbarui"); }
          PrintDitApp.closeModal();
          PrintDitPages.printers.render(container);
        });
      });
    });
    container.querySelectorAll("[data-test]").forEach((b) => {
      b.addEventListener("click", () => {
        const p = st.printers.find((x) => x.id === b.dataset.test);
        PrintDitPrinter.printTestPage(p);
      });
    });
    container.querySelectorAll("[data-del]").forEach((b) => {
      b.addEventListener("click", () => {
        const p = st.printers.find((x) => x.id === b.dataset.del);
        PrintDitApp.confirmDialog("Hapus Printer?", `Hapus "${p ? p.name : "printer"}" dari daftar tersimpan?`, () => {
          PrintDitPrinter.removePrinter(b.dataset.del);
          PrintDitApp.toast("Printer dihapus");
          PrintDitPages.printers.render(container);
        });
      });
    });
  }
})(window);
