(function (global) {
  "use strict";

  global.PrintDitPages = global.PrintDitPages || {};

  global.PrintDitPages.queue = {
    render(container) {
      const st = PrintDitStore.get();
      container.innerHTML = `
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Daftar Antrean Cetak (${st.queue.length})</h3>
              <p class="card-sub">Kelola jeda, lanjutkan, batalkan, dan atur prioritas antrean.</p>
            </div>
            <button class="btn btn-secondary btn-sm" id="qClearDone">Bersihkan Selesai</button>
          </div>

          ${
            st.queue.length
              ? st.queue.map((j) => `
                  <div style="border:1px solid var(--border);border-radius:12px;padding:12px;margin-bottom:10px;background:var(--bg-subtle);">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                      <div>
                        <div style="font-weight:700;font-size:14px;">${j.docName}</div>
                        <div style="font-size:12px;color:var(--text-muted);">${j.printerName} • ${j.pages * j.copies} hal. • ${j.paperSize} • Prioritas: <strong>${j.priority}</strong></div>
                      </div>
                      ${statusBadge(j.status)}
                    </div>
                    <div class="progress-track" style="margin:8px 0;">
                      <div class="progress-fill" style="width:${j.progress}%;"></div>
                    </div>
                    <div class="btn-row">
                      ${j.status === "printing" ? `<button class="btn btn-secondary btn-sm" data-pause="${j.id}">⏸ Pause</button>` : ""}
                      ${j.status === "paused" ? `<button class="btn btn-primary btn-sm" data-resume="${j.id}">▶ Resume</button>` : ""}
                      ${(j.status === "failed" || j.status === "cancelled") ? `<button class="btn btn-primary btn-sm" data-retry="${j.id}">↻ Coba Lagi</button>` : ""}
                      ${(j.status === "printing" || j.status === "paused") ? `<button class="btn btn-danger-soft btn-sm" data-cancel="${j.id}">✕ Cancel</button>` : ""}
                      <button class="btn btn-outline btn-sm" data-prio="${j.id}">Ubah Prioritas</button>
                    </div>
                  </div>
                `).join("")
              : `<div class="empty-state">
                  <div class="empty-icon">📋</div>
                  <p class="empty-title">Antrean Cetak Kosong</p>
                  <p class="empty-desc">Semua dokumen yang dicetak dari Print Center akan muncul di sini.</p>
                  <button class="btn btn-primary" id="qGoPrint">Buka Print Center</button>
                </div>`
          }
        </div>
      `;

      const goBtn = container.querySelector("#qGoPrint");
      if (goBtn) goBtn.addEventListener("click", () => PrintDitApp.navigate("printCenter"));

      container.querySelector("#qClearDone").addEventListener("click", () => {
        st.queue = st.queue.filter((j) => j.status === "printing" || j.status === "paused");
        PrintDitStore.save();
        PrintDitPages.queue.render(container);
      });

      container.querySelectorAll("[data-pause]").forEach((b) => b.addEventListener("click", () => PrintDitPrinter.pauseJob(b.dataset.pause)));
      container.querySelectorAll("[data-resume]").forEach((b) => b.addEventListener("click", () => PrintDitPrinter.resumeJob(b.dataset.resume)));
      container.querySelectorAll("[data-retry]").forEach((b) => b.addEventListener("click", () => { PrintDitPrinter.retryJob(b.dataset.retry); PrintDitApp.toast("Mencoba cetak ulang..."); }));
      container.querySelectorAll("[data-cancel]").forEach((b) => b.addEventListener("click", () => PrintDitPrinter.cancelJob(b.dataset.cancel)));
      container.querySelectorAll("[data-prio]").forEach((b) => b.addEventListener("click", () => PrintDitPrinter.cyclePriority(b.dataset.prio)));
    }
  };

  function statusBadge(s) {
    const map = {
      printing: '<span class="badge badge-brand">Mencetak...</span>',
      paused: '<span class="badge badge-warning">Dijeda</span>',
      completed: '<span class="badge badge-success">Selesai</span>',
      cancelled: '<span class="badge badge-muted">Dibatalkan</span>',
      failed: '<span class="badge badge-danger">Gagal</span>'
    };
    return map[s] || map.printing;
  }
})(window);
