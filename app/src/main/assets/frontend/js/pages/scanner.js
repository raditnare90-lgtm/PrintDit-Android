(function (global) {
  "use strict";

  global.PrintDitPages = global.PrintDitPages || {};

  const scanState = {
    pages: [], // { id, name, dataUrl, rotation, autoCropped, enhanced }
    resolution: 220, // 150, 220, 300 DPI
    ocrText: ""
  };

  global.PrintDitPages.scanner = {
    render(container) {
      container.innerHTML = `
        <div class="grid-2">
          <div>
            <div class="card">
              <h3 class="card-title" style="margin-bottom:8px;">Pindai Dokumen &amp; Gambar</h3>
              <p class="card-sub" style="margin-bottom:12px;">Gunakan kamera HP atau pilih foto dokumen untuk dipindai multi-halaman.</p>

              <div class="btn-row" style="margin-bottom:12px;">
                <label class="btn btn-primary file-pick-wrap" style="flex:1;" id="scBtnCam">
                  <span>📷 Scan via Kamera</span>
                  <input type="file" id="scCamInput" accept="image/*" capture="environment" class="file-pick-input" />
                </label>
                <label class="btn btn-outline file-pick-wrap" style="flex:1;" id="scBtnGal">
                  <span>🖼️ Scan dari Galeri</span>
                  <input type="file" id="scGalInput" accept="image/*" multiple class="file-pick-input" />
                </label>
              </div>

              <div class="form-group">
                <label class="form-label">Pengaturan Resolusi Output</label>
                <select class="select" id="scRes">
                  <option value="150" ${scanState.resolution === 150 ? "selected" : ""}>150 DPI (Cepat &amp; Ringan)</option>
                  <option value="220" ${scanState.resolution === 220 ? "selected" : ""}>220 DPI (Standar Dokumen)</option>
                  <option value="300" ${scanState.resolution === 300 ? "selected" : ""}>300 DPI (Tinggi / Arsip)</option>
                </select>
              </div>

              <div class="btn-row">
                <button class="btn btn-secondary btn-sm" id="scAutoCrop">✂️ Auto Crop Tepi</button>
                <button class="btn btn-secondary btn-sm" id="scAutoRotate">↻ Auto Rotate 90°</button>
                <button class="btn btn-secondary btn-sm" id="scEnhance">✨ Mode Dokumen</button>
                <button class="btn btn-danger-soft btn-sm" id="scClear">Hapus Semua</button>
              </div>
            </div>

            <div class="card">
              <div class="card-header">
                <h3 class="card-title">OCR (Image to Text)</h3>
                <span class="badge badge-warning">Offline Note</span>
              </div>
              <div class="notice-box notice-warn">
                <strong>Transparansi Teknis:</strong> Ekstraksi teks otomatis (OCR) secara penuh membutuhkan engine Tesseract WASM/Server (~15 MB model bahasa). Di mode offline ringan ini, Anda dapat langsung mengetik/menyalin hasil transkripsi dokumen di bawah untuk diekspor atau dicetak.
              </div>
              <textarea class="textarea" id="scOcrArea" placeholder="Hasil teks OCR atau catatan transkripsi dokumen...">${scanState.ocrText}</textarea>
              <div class="btn-row" style="margin-top:8px;">
                <button class="btn btn-secondary btn-sm" id="scCopyOcr">Salin Teks</button>
                <button class="btn btn-outline btn-sm" id="scSaveOcrDoc">Simpan ke Dokumen</button>
              </div>
            </div>
          </div>

          <div>
            <div class="card">
              <div class="card-header">
                <h3 class="card-title">Halaman Scan (${scanState.pages.length})</h3>
                <span class="badge badge-brand">${scanState.resolution} DPI</span>
              </div>

              ${
                scanState.pages.length
                  ? `<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:14px;">
                      ${scanState.pages.map((p, i) => `
                        <div style="border:1px solid var(--border);border-radius:10px;padding:6px;background:var(--bg-subtle);text-align:center;">
                          <img src="${p.dataUrl}" style="width:100%;height:130px;object-fit:contain;background:#FFF;border-radius:6px;transform:rotate(${p.rotation}deg);filter:${p.enhanced ? "contrast(1.35) grayscale(100%)" : "none"};" />
                          <div style="font-size:11.5px;font-weight:700;margin:4px 0;">Halaman ${i + 1}</div>
                          <button class="btn btn-danger-soft btn-sm" data-sc-del="${p.id}">Hapus</button>
                        </div>
                      `).join("")}
                    </div>`
                  : `<div class="empty-state" style="margin-bottom:14px;">
                      <div class="empty-icon">📄</div>
                      <p class="empty-title">Belum Ada Halaman Scan</p>
                      <p class="empty-desc" style="margin:0;">Tekan "Scan via Kamera" atau pilih foto dari galeri untuk mulai scan multi-halaman.</p>
                    </div>`
              }

              <div class="btn-row">
                <button class="btn btn-primary" style="flex:1;" id="scExportPdf">Export PDF Multi-Page</button>
                <button class="btn btn-outline" id="scExportJpg">Export JPG</button>
                <button class="btn btn-secondary" id="scExportPng">Export PNG</button>
              </div>
            </div>
          </div>
        </div>
      `;

      const camInp = container.querySelector("#scCamInput");
      const galInp = container.querySelector("#scGalInput");
      camInp.addEventListener("change", (e) => { loadScans(e.target.files, container); e.target.value = ""; });
      galInp.addEventListener("change", (e) => { loadScans(e.target.files, container); e.target.value = ""; });

      container.querySelector("#scRes").addEventListener("change", (e) => {
        scanState.resolution = parseInt(e.target.value, 10);
        PrintDitPages.scanner.render(container);
      });

      container.querySelector("#scAutoCrop").addEventListener("click", () => {
        if (!scanState.pages.length) return PrintDitApp.toast("Tambahkan halaman scan dulu");
        autoCropPages(container);
      });

      container.querySelector("#scAutoRotate").addEventListener("click", () => {
        if (!scanState.pages.length) return PrintDitApp.toast("Tambahkan halaman scan dulu");
        scanState.pages.forEach((p) => { p.rotation = (p.rotation + 90) % 360; });
        PrintDitPages.scanner.render(container);
      });

      container.querySelector("#scEnhance").addEventListener("click", () => {
        if (!scanState.pages.length) return PrintDitApp.toast("Tambahkan halaman scan dulu");
        scanState.pages.forEach((p) => { p.enhanced = !p.enhanced; });
        PrintDitPages.scanner.render(container);
      });

      container.querySelector("#scClear").addEventListener("click", () => {
        scanState.pages = [];
        PrintDitPages.scanner.render(container);
      });

      container.querySelectorAll("[data-sc-del]").forEach((b) => {
        b.addEventListener("click", () => {
          scanState.pages = scanState.pages.filter((p) => p.id !== b.dataset.scDel);
          PrintDitPages.scanner.render(container);
        });
      });

      const ocrArea = container.querySelector("#scOcrArea");
      ocrArea.addEventListener("input", () => { scanState.ocrText = ocrArea.value; });
      container.querySelector("#scCopyOcr").addEventListener("click", () => {
        if (!scanState.ocrText.trim()) return PrintDitApp.toast("Teks OCR masih kosong");
        navigator.clipboard?.writeText(scanState.ocrText);
        PrintDitApp.toast("Teks disalin ke clipboard");
      });
      container.querySelector("#scSaveOcrDoc").addEventListener("click", () => {
        if (!scanState.ocrText.trim()) return PrintDitApp.toast("Teks OCR masih kosong");
        PrintDitStore.addDocument({ name: `Scan_OCR_${Date.now()}.txt`, type: "text", folder: "Scan Dokumen", textContent: scanState.ocrText });
        PrintDitApp.toast("Teks disimpan ke Document Manager");
      });

      container.querySelector("#scExportPdf").addEventListener("click", () => exportScanPdf());
      container.querySelector("#scExportJpg").addEventListener("click", () => exportScanImage("image/jpeg", "jpg"));
      container.querySelector("#scExportPng").addEventListener("click", () => exportScanImage("image/png", "png"));
    }
  };

  function loadScans(fileList, container) {
    const arr = Array.from(fileList || []);
    if (!arr.length) return;
    let done = 0;
    arr.forEach((file) => {
      const r = new FileReader();
      r.onload = (ev) => {
        scanState.pages.push({
          id: PrintDitStore.uid("sc"),
          name: file.name,
          dataUrl: ev.target.result,
          rotation: 0,
          enhanced: false
        });
        if (++done === arr.length) PrintDitPages.scanner.render(container);
      };
      r.readAsDataURL(file);
    });
  }

  async function autoCropPages(container) {
    for (const p of scanState.pages) {
      const img = await loadImage(p.dataUrl);
      const c = document.createElement("canvas");
      const trim = 0.05; // Smart 5% margin border trim
      const sx = Math.round(img.naturalWidth * trim);
      const sy = Math.round(img.naturalHeight * trim);
      const sw = Math.round(img.naturalWidth * (1 - 2 * trim));
      const sh = Math.round(img.naturalHeight * (1 - 2 * trim));
      c.width = sw;
      c.height = sh;
      c.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      p.dataUrl = c.toDataURL("image/jpeg", 0.92);
    }
    PrintDitPages.scanner.render(container);
    PrintDitApp.toast("Auto Crop tepi diterapkan");
  }

  function loadImage(src) {
    return new Promise((res) => {
      const i = new Image();
      i.onload = () => res(i);
      i.src = src;
    });
  }

  async function renderScanCanvas(page) {
    const img = await loadImage(page.dataUrl);
    const pxPerCm = scanState.resolution / 2.54;
    const c = document.createElement("canvas");
    c.width = Math.round(21.0 * pxPerCm);
    c.height = Math.round(29.7 * pxPerCm);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, c.width, c.height);
    if (page.enhanced) ctx.filter = "contrast(1.35) grayscale(100%)";

    const rot = page.rotation % 360;
    const srcW = (rot === 90 || rot === 270) ? img.naturalHeight : img.naturalWidth;
    const srcH = (rot === 90 || rot === 270) ? img.naturalWidth : img.naturalHeight;
    const pad = Math.round(pxPerCm * 0.8);
    const scale = Math.min((c.width - pad * 2) / srcW, (c.height - pad * 2) / srcH);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;

    ctx.translate(c.width / 2, c.height / 2);
    if (rot) ctx.rotate((rot * Math.PI) / 180);
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    return c;
  }

  async function exportScanPdf() {
    if (!scanState.pages.length) return PrintDitApp.toast("Belum ada halaman scan");
    PrintDitApp.setLoading(true, "Membuat PDF multi-halaman...");
    const canvases = [];
    for (const p of scanState.pages) canvases.push(await renderScanCanvas(p));
    const blob = PrintDitPDF.createPdfFromCanvases(canvases, 21.0, 29.7);
    const fname = `PrintDit_Scan_${Date.now()}.pdf`;
    PrintDitPDF.downloadBlob(blob, fname);
    PrintDitStore.addDocument({
      name: fname,
      type: "pdf",
      folder: "Scan Dokumen",
      pages: canvases.length,
      dataUrl: canvases[0].toDataURL("image/jpeg", 0.65),
      sizeBytes: blob.size
    });
    PrintDitApp.setLoading(false);
    PrintDitApp.toast("PDF Scan berhasil diunduh & disimpan");
  }

  async function exportScanImage(mime, ext) {
    if (!scanState.pages.length) return PrintDitApp.toast("Belum ada halaman scan");
    const c = await renderScanCanvas(scanState.pages[0]);
    c.toBlob((blob) => {
      if (blob) {
        PrintDitPDF.downloadBlob(blob, `PrintDit_Scan_Hal1.${ext}`);
        PrintDitApp.toast(`Halaman 1 diekspor ke ${ext.toUpperCase()}`);
      }
    }, mime, 0.92);
  }
})(window);
