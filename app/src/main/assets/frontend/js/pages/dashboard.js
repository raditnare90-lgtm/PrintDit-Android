(function (global) {
  "use strict";

  global.PrintDitPages = global.PrintDitPages || {};

  global.PrintDitPages.dashboard = {
    render(container) {
      const st = PrintDitStore.get();
      const defPrinter = PrintDitPrinter.getDefaultPrinter();
      const activeQueue = st.queue.filter((j) => j.status === "printing" || j.status === "paused").length;
      const totalPages = st.history.reduce((sum, h) => sum + (h.pages * h.copies), 0);
      const recentDocs = st.documents.slice(0, 4);
      const recentHist = st.history.slice(0, 5);

      const printerBlock = defPrinter
        ? `
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">${escapeHtml(defPrinter.name)}</h3>
                <p class="card-sub">${escapeHtml(defPrinter.brand)} • ${defPrinter.ip ? "Wi-Fi Otomatis" : "Terhubung & Siap Cetak"}</p>
              </div>
              <span class="badge ${defPrinter.status === "online" ? "badge-success" : "badge-danger"}">
                ${defPrinter.status === "online" ? "● Siap Cetak" : "● Offline"}
              </span>
            </div>
            <div class="grid-2">
              <div>
                <div class="form-label">Estimasi Status Tinta / Toner (Profil Lokal)</div>
                <div class="ink-grid">
                  ${renderInkBar("Black", defPrinter.ink.black, "#0F172A")}
                  ${renderInkBar("Cyan", defPrinter.ink.cyan, "#06B6D4")}
                  ${renderInkBar("Magenta", defPrinter.ink.magenta, "#EC4899")}
                  ${renderInkBar("Yellow", defPrinter.ink.yellow, "#EAB308")}
                </div>
              </div>
              <div style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
                <div class="stat-card">
                  <div class="stat-label">Status Kertas</div>
                  <div class="stat-value" style="font-size:16px;">${defPrinter.paperStatus}</div>
                  <div class="stat-meta">Default: ${st.settings.defaultPaper}</div>
                </div>
                <div class="btn-row">
                  <button class="btn btn-primary btn-sm" id="dashTestPrint">Test Print</button>
                  <button class="btn btn-outline btn-sm" id="dashManagePrinters">Ganti Printer</button>
                </div>
              </div>
            </div>
          </div>
        `
        : `
          <div class="empty-state" style="margin-bottom:14px;">
            <div class="empty-icon">🖨️</div>
            <h3 class="empty-title">Sambungkan Printer Anda</h3>
            <p class="empty-desc">Cukup tekan tombol di bawah — PrintDit akan mencari &amp; menyambungkan printer Wi-Fi Anda secara otomatis tanpa perlu ketik IP.</p>
            <div class="btn-row" style="justify-content:center;flex-wrap:wrap;">
              <button class="btn btn-primary" id="dashScanWifi">🔍 Cari Printer Otomatis</button>
              <button class="btn btn-outline" id="dashGoPrint">Buka Print Center</button>
            </div>
          </div>
        `;

      container.innerHTML = `
        <div class="grid-4" style="margin-bottom:14px;">
          <div class="stat-card">
            <div class="stat-label">Printer Terhubung</div>
            <div class="stat-value">${st.printers.length}</div>
            <div class="stat-meta">${defPrinter ? defPrinter.name : "Belum ada profil"}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Antrean Aktif</div>
            <div class="stat-value">${activeQueue}</div>
            <div class="stat-meta">Total antrean: ${st.queue.length}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Halaman Tercetak</div>
            <div class="stat-value">${totalPages}</div>
            <div class="stat-meta">${st.history.length} sesi pencetakan</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Dokumen Tersimpan</div>
            <div class="stat-value">${st.documents.length}</div>
            <div class="stat-meta">${st.folders.length} folder</div>
          </div>
        </div>

        ${printerBlock}

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Quick Actions</h3>
            <span class="badge badge-brand">PrintDit</span>
          </div>
          <div class="quick-grid">
            <button class="quick-btn" data-nav="printCenter">${PrintDitIcons.print}<span>Cetak Dokumen</span></button>
            <button class="quick-btn" data-nav="scanner">${PrintDitIcons.scanner}<span>Scan Dokumen</span></button>
            <button class="quick-btn" data-nav="imageEditor">${PrintDitIcons.editor}<span>Edit Gambar</span></button>
            <button class="quick-btn" data-nav="printers">${PrintDitIcons.printers}<span>Tambah Printer</span></button>
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-header">
              <h3 class="card-title">Dokumen Terakhir</h3>
              <button class="btn btn-secondary btn-sm" data-nav="documents">Lihat Semua</button>
            </div>
            ${
              recentDocs.length
                ? recentDocs.map((d) => `
                    <div class="toggle-item">
                      <div>
                        <div style="font-weight:700;font-size:13px;">${escapeHtml(d.name)}</div>
                        <div style="font-size:11.5px;color:var(--text-muted);">${d.type.toUpperCase()} • ${d.folder} • ${new Date(d.createdAt).toLocaleDateString("id-ID")}</div>
                      </div>
                      <button class="btn btn-outline btn-sm" data-print-doc="${d.id}">Cetak</button>
                    </div>
                  `).join("")
                : `<div class="empty-state"><p class="empty-desc" style="margin:0;">Belum ada dokumen. Simpan hasil scan atau unggah di Document Manager.</p></div>`
            }
          </div>

          <div class="card">
            <div class="card-header">
              <h3 class="card-title">Riwayat Aktivitas</h3>
              <button class="btn btn-secondary btn-sm" data-nav="history">Statistik</button>
            </div>
            ${
              recentHist.length
                ? recentHist.map((h) => `
                    <div class="toggle-item">
                      <div>
                        <div style="font-weight:700;font-size:13px;">${escapeHtml(h.docName)}</div>
                        <div style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(h.printerName)} • ${h.pages * h.copies} hal. • ${h.paperSize}</div>
                      </div>
                      <span class="badge badge-success">Selesai</span>
                    </div>
                  `).join("")
                : `<div class="empty-state"><p class="empty-desc" style="margin:0;">Belum ada riwayat pencetakan.</p></div>`
            }
          </div>
        </div>
      `;

      container.querySelectorAll("[data-nav]").forEach((btn) => {
        btn.addEventListener("click", () => PrintDitApp.navigate(btn.dataset.nav));
      });
      container.querySelectorAll("[data-print-doc]").forEach((btn) => {
        btn.addEventListener("click", () => {
          PrintDitApp.openDocInPrintCenter(btn.dataset.printDoc);
        });
      });

      const addBtn = container.querySelector("#dashAddPrinter");
      if (addBtn) addBtn.addEventListener("click", () => PrintDitApp.navigate("printers"));
      const scanBtn = container.querySelector("#dashScanWifi");
      if (scanBtn) scanBtn.addEventListener("click", () => PrintDitApp.navigate("printers"));
      const goPrintBtn = container.querySelector("#dashGoPrint");
      if (goPrintBtn) goPrintBtn.addEventListener("click", () => PrintDitApp.navigate("printCenter"));
      const testBtn = container.querySelector("#dashTestPrint");
      if (testBtn) testBtn.addEventListener("click", () => {
        PrintDitPrinter.printTestPage(defPrinter);
        PrintDitApp.toast("Mengirim Test Print...");
      });
      const mngBtn = container.querySelector("#dashManagePrinters");
      if (mngBtn) mngBtn.addEventListener("click", () => PrintDitApp.navigate("printers"));
    }
  };

  function renderInkBar(label, pct, color) {
    return `
      <div class="ink-box">
        <div style="font-size:11px;font-weight:700;color:var(--text-muted);">${label}</div>
        <div class="ink-bar-wrap"><div class="ink-bar-fill" style="height:${pct}%;background:${color};"></div></div>
        <div style="font-size:12px;font-weight:800;">${pct}%</div>
      </div>
    `;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }
})(window);
