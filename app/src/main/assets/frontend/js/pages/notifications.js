(function (global) {
  "use strict";

  global.PrintDitPages = global.PrintDitPages || {};

  const TEST_ALERTS = [
    { type: "offline", title: "Printer Offline", msg: "Printer tidak merespons di jaringan Wi-Fi.", sev: "danger" },
    { type: "paper_jam", title: "Paper Jam", msg: "Kertas tersangkut di baki keluar. Periksa jalur kertas.", sev: "danger" },
    { type: "low_ink", title: "Low Ink", msg: "Estimasi tinta Black di bawah 15%.", sev: "warning" },
    { type: "out_of_paper", title: "Out of Paper", msg: "Baki kertas A4 kosong. Tambahkan kertas baru.", sev: "warning" },
    { type: "completed", title: "Printing Completed", msg: "Dokumen selesai dicetak dengan sukses.", sev: "success" },
    { type: "failed", title: "Printing Failed", msg: "Pengiriman job gagal. Coba ulangi dari Print Queue.", sev: "danger" },
    { type: "connection_lost", title: "Connection Lost", msg: "Koneksi Wi-Fi Direct terputus sementara.", sev: "warning" }
  ];

  global.PrintDitPages.notifications = {
    render(container) {
      const st = PrintDitStore.get();
      container.innerHTML = `
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Pusat Notifikasi (${st.notifications.length})</h3>
              <p class="card-sub">Pantau peringatan printer, status tinta, kertas, dan hasil pencetakan.</p>
            </div>
            <div class="btn-row">
              <button class="btn btn-secondary btn-sm" id="ntMarkAll">Tandai Dibaca</button>
              <button class="btn btn-danger-soft btn-sm" id="ntClearAll">Hapus Semua</button>
            </div>
          </div>

          ${
            st.notifications.length
              ? st.notifications.map((n) => `
                  <div class="toggle-item" style="opacity:${n.read ? "0.7" : "1"};">
                    <div>
                      <div style="display:flex;align-items:center;gap:8px;">
                        <span class="badge badge-${n.severity === "info" ? "brand" : n.severity}">${n.title}</span>
                        <span style="font-size:11px;color:var(--text-muted);">${new Date(n.createdAt).toLocaleString("id-ID")}</span>
                      </div>
                      <div style="font-size:13px;margin-top:4px;">${n.message}</div>
                    </div>
                    ${!n.read ? `<button class="btn btn-secondary btn-sm" data-read="${n.id}">Baca</button>` : ""}
                  </div>
                `).join("")
              : `<div class="empty-state"><div class="empty-icon">🔔</div><p class="empty-title">Belum Ada Notifikasi</p><p class="empty-desc" style="margin:0;">Notifikasi pencetakan dan peringatan printer akan muncul di sini.</p></div>`
          }
        </div>

        <div class="card">
          <h3 class="card-title" style="margin-bottom:6px;">Uji Peringatan Diagnostik (7 Kategori)</h3>
          <p class="card-sub" style="margin-bottom:10px;">Gunakan tombol berikut untuk menguji tampilan &amp; filter notifikasi pada perangkat Anda:</p>
          <div class="btn-row">
            ${TEST_ALERTS.map((a, i) => `<button class="btn btn-secondary btn-sm" data-sim="${i}">${a.title}</button>`).join("")}
          </div>
        </div>
      `;

      container.querySelector("#ntMarkAll").addEventListener("click", () => {
        st.notifications.forEach((n) => { n.read = true; });
        PrintDitStore.save();
        PrintDitPages.notifications.render(container);
      });
      container.querySelector("#ntClearAll").addEventListener("click", () => {
        st.notifications = [];
        PrintDitStore.save();
        PrintDitPages.notifications.render(container);
      });
      container.querySelectorAll("[data-read]").forEach((b) => {
        b.addEventListener("click", () => {
          const n = st.notifications.find((x) => x.id === b.dataset.read);
          if (n) { n.read = true; PrintDitStore.save(); PrintDitPages.notifications.render(container); }
        });
      });
      container.querySelectorAll("[data-sim]").forEach((b) => {
        b.addEventListener("click", () => {
          const a = TEST_ALERTS[parseInt(b.dataset.sim, 10)];
          PrintDitStore.addNotification(a.type, a.title, `[Uji Diagnostik] ${a.msg}`, a.sev);
          PrintDitPages.notifications.render(container);
        });
      });
    }
  };
})(window);
