(function (global) {
  "use strict";

  global.PrintDitPages = global.PrintDitPages || {};

  const hFilter = { date: "", printer: "Semua" };

  global.PrintDitPages.history = {
    render(container) {
      const st = PrintDitStore.get();
      const printers = ["Semua", ...new Set(st.history.map((h) => h.printerName))];

      let rows = [...st.history];
      if (hFilter.date) rows = rows.filter((r) => r.createdAt.slice(0, 10) === hFilter.date);
      if (hFilter.printer !== "Semua") rows = rows.filter((r) => r.printerName === hFilter.printer);

      const totalPages = rows.reduce((s, r) => s + r.pages * r.copies, 0);
      const colorCount = rows.filter((r) => r.colorMode === "color").length;
      const bwCount = rows.length - colorCount;

      container.innerHTML = `
        <div class="grid-3" style="margin-bottom:14px;">
          <div class="stat-card">
            <div class="stat-label">Total Halaman Tercetak</div>
            <div class="stat-value">${totalPages}</div>
            <div class="stat-meta">Sesuai filter aktif</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Total Dokumen</div>
            <div class="stat-value">${rows.length}</div>
            <div class="stat-meta">Sesi pencetakan</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Warna vs Grayscale</div>
            <div class="stat-value">${colorCount} / ${bwCount}</div>
            <div class="stat-meta">Color / Hitam Putih</div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Statistik Penggunaan (7 Hari Terakhir)</h3>
            <button class="btn btn-outline btn-sm" id="hsExportCsv">Export Laporan CSV</button>
          </div>
          <canvas id="hsChart" width="760" height="190" style="width:100%;height:190px;"></canvas>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Riwayat Pencetakan</h3>
            <div class="btn-row" style="flex-wrap:wrap;">
              <input type="date" class="input" id="hsDate" value="${hFilter.date}" style="width:auto;" />
              <select class="select" id="hsPrinter" style="width:auto;">
                ${printers.map((p) => `<option value="${p}" ${hFilter.printer === p ? "selected" : ""}>${p}</option>`).join("")}
              </select>
              ${st.history.length ? '<button class="btn btn-danger-soft btn-sm" id="hsClearAll">Hapus Semua</button>' : ""}
            </div>
          </div>

          ${
            rows.length
              ? `<div class="table-wrap">
                  <table>
                    <thead><tr><th>Tanggal</th><th>Dokumen</th><th>Printer</th><th>Halaman</th><th>Mode</th><th>Aksi</th></tr></thead>
                    <tbody>
                      ${rows.map((r) => `
                        <tr>
                          <td>${new Date(r.createdAt).toLocaleString("id-ID")}</td>
                          <td><strong>${r.docName}</strong></td>
                          <td>${r.printerName}</td>
                          <td>${r.pages * r.copies} hal (${r.paperSize})</td>
                          <td><span class="badge ${r.colorMode === "color" ? "badge-brand" : "badge-muted"}">${r.colorMode}</span></td>
                          <td>
                            <div class="btn-row" style="gap:4px;">
                              <button class="btn btn-outline btn-sm" data-reprint="${r.id}">Cetak Ulang</button>
                              <button class="btn btn-danger-soft btn-sm" data-del-h="${r.id}">✕</button>
                            </div>
                          </td>
                        </tr>
                      `).join("")}
                    </tbody>
                  </table>
                </div>`
              : `<div class="empty-state"><p class="empty-desc" style="margin:0;">Belum ada data riwayat pencetakan pada filter ini.</p></div>`
          }
        </div>
      `;

      container.querySelector("#hsDate").addEventListener("change", (e) => { hFilter.date = e.target.value; PrintDitPages.history.render(container); });
      container.querySelector("#hsPrinter").addEventListener("change", (e) => { hFilter.printer = e.target.value; PrintDitPages.history.render(container); });

      const clearAllBtn = container.querySelector("#hsClearAll");
      if (clearAllBtn) {
        clearAllBtn.addEventListener("click", () => {
          PrintDitApp.confirmDialog("Hapus Semua Riwayat?", "Seluruh riwayat pencetakan akan dihapus permanen.", () => {
            st.history = [];
            PrintDitStore.save();
            PrintDitApp.toast("Semua riwayat dihapus");
            PrintDitPages.history.render(container);
          });
        });
      }

      container.querySelectorAll("[data-reprint]").forEach((b) => {
        b.addEventListener("click", () => {
          const item = st.history.find((x) => x.id === b.dataset.reprint);
          if (!item) return;
          const doc = st.documents.find((d) => d.name === item.docName);
          if (doc) {
            PrintDitApp.openDocInPrintCenter(doc.id);
            PrintDitApp.toast(`Memuat "${doc.name}" untuk cetak ulang`);
          } else {
            PrintDitPrinter.printTestPage(PrintDitPrinter.getDefaultPrinter());
            PrintDitApp.toast(`Mencetak ulang "${item.docName}"...`);
          }
        });
      });

      container.querySelectorAll("[data-del-h]").forEach((b) => {
        b.addEventListener("click", () => {
          st.history = st.history.filter((x) => x.id !== b.dataset.delH);
          PrintDitStore.save();
          PrintDitApp.toast("Riwayat dihapus");
          PrintDitPages.history.render(container);
        });
      });
      container.querySelector("#hsExportCsv").addEventListener("click", () => {
        const header = "Tanggal,Dokumen,Printer,Halaman,Salinan,Kertas,Mode\n";
        const body = rows.map((r) => `"${r.createdAt}","${r.docName}","${r.printerName}",${r.pages},${r.copies},"${r.paperSize}","${r.colorMode}"`).join("\n");
        PrintDitPDF.downloadBlob(new Blob([header + body], { type: "text/csv" }), `PrintDit_Laporan_${Date.now()}.csv`);
        PrintDitApp.toast("Laporan CSV diekspor");
      });

      drawChart(container.querySelector("#hsChart"), st.history);
    }
  };

  function drawChart(canvas, history) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const pages = history.filter((x) => x.createdAt.slice(0, 10) === iso).reduce((s, x) => s + x.pages * x.copies, 0);
      days.push({ label: d.toLocaleDateString("id-ID", { weekday: "short" }), pages });
    }

    const maxVal = Math.max(5, ...days.map((d) => d.pages));
    const padX = 36, padB = 30, padT = 20;
    const barW = (w - padX * 2) / days.length * 0.52;
    const step = (w - padX * 2) / days.length;

    days.forEach((d, idx) => {
      const barH = ((h - padB - padT) * d.pages) / maxVal;
      const x = padX + idx * step + (step - barW) / 2;
      const y = h - padB - barH;

      ctx.fillStyle = "#2563EB";
      ctx.fillRect(x, y, barW, Math.max(4, barH));

      ctx.fillStyle = "#64748B";
      ctx.font = "600 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(d.label, x + barW / 2, h - 10);
      ctx.fillText(String(d.pages), x + barW / 2, y - 6);
    });
  }
})(window);
