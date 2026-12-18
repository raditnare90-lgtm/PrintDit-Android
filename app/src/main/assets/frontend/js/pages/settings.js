(function (global) {
  "use strict";

  global.PrintDitPages = global.PrintDitPages || {};

  global.PrintDitPages.settings = {
    render(container) {
      const st = PrintDitStore.get();
      const s = st.settings;
      const usageKb = PrintDitStore.getStorageUsageKB();

      container.innerHTML = `
        <div class="grid-2">
          <div>
            <div class="card">
              <h3 class="card-title" style="margin-bottom:10px;">Tampilan &amp; Bahasa</h3>
              <div class="toggle-item">
                <div>
                  <div style="font-weight:600;">Dark Mode</div>
                  <div style="font-size:11.5px;color:var(--text-muted);">Beralih antara Light Mode dan Dark Mode</div>
                </div>
                <input type="checkbox" id="stDark" ${s.theme === "dark" ? "checked" : ""} />
              </div>
              <div class="form-group" style="margin-top:10px;">
                <label class="form-label">Bahasa Antarmuka</label>
                <select class="select" id="stLang">
                  <option value="id" ${s.language === "id" ? "selected" : ""}>Bahasa Indonesia</option>
                  <option value="en" ${s.language === "en" ? "selected" : ""}>English</option>
                </select>
              </div>
            </div>

            <div class="card">
              <h3 class="card-title" style="margin-bottom:8px;">Pusat Izin Mikro Perangkat (Android)</h3>
              <p class="card-sub" style="margin-bottom:10px;" id="permAndroidVer">Mendeteksi kompatibilitas Android...</p>
              <div class="toggle-item">
                <div><strong>📶 Akses Wi-Fi &amp; Jaringan Lokal</strong><div style="font-size:11px;color:var(--text-muted);" id="permWifiSub">ACCESS_WIFI_STATE • MULTICAST</div></div>
                <div class="btn-row" style="gap:6px;"><span class="badge badge-muted" id="permBadgeWifi">...</span><button class="btn btn-secondary btn-sm" data-perm="wifi">Cek</button></div>
              </div>
              <div class="toggle-item">
                <div><strong>📡 Perangkat Terdekat (Nearby Wi-Fi)</strong><div style="font-size:11px;color:var(--text-muted);">NEARBY_WIFI_DEVICES (Android 13+)</div></div>
                <div class="btn-row" style="gap:6px;"><span class="badge badge-muted" id="permBadgeNearby">...</span><button class="btn btn-secondary btn-sm" data-perm="nearby">Info</button></div>
              </div>
              <div class="toggle-item">
                <div><strong>🔵 Bluetooth &amp; Scan BLE</strong><div style="font-size:11px;color:var(--text-muted);">BLUETOOTH_SCAN • BLUETOOTH_CONNECT</div></div>
                <div class="btn-row" style="gap:6px;"><span class="badge badge-muted" id="permBadgeBle">...</span><button class="btn btn-secondary btn-sm" data-perm="bluetooth">Minta</button></div>
              </div>
              <div class="toggle-item">
                <div><strong>🔌 USB OTG (Host Printer)</strong><div style="font-size:11px;color:var(--text-muted);">USB_PERMISSION • Printer Class 7</div></div>
                <div class="btn-row" style="gap:6px;"><span class="badge badge-muted" id="permBadgeUsb">...</span><button class="btn btn-secondary btn-sm" data-perm="usb">Minta</button></div>
              </div>
              <div class="toggle-item">
                <div><strong>📍 Lokasi (Scan Wi-Fi / BLE)</strong><div style="font-size:11px;color:var(--text-muted);">ACCESS_FINE_LOCATION</div></div>
                <div class="btn-row" style="gap:6px;"><span class="badge badge-muted" id="permBadgeLoc">...</span><button class="btn btn-secondary btn-sm" data-perm="location">Minta</button></div>
              </div>
              <div class="toggle-item">
                <div><strong>🔔 Notifikasi</strong><div style="font-size:11px;color:var(--text-muted);">POST_NOTIFICATIONS (Android 13+)</div></div>
                <div class="btn-row" style="gap:6px;"><span class="badge badge-muted" id="permBadgeNotif">...</span><button class="btn btn-secondary btn-sm" data-perm="notification">Minta</button></div>
              </div>
              <div class="toggle-item">
                <div><strong>📷 Kamera</strong><div style="font-size:11px;color:var(--text-muted);">CAMERA (Scanner &amp; Foto KTP)</div></div>
                <div class="btn-row" style="gap:6px;"><span class="badge badge-muted" id="permBadgeCam">...</span><button class="btn btn-secondary btn-sm" data-perm="camera">Minta</button></div>
              </div>
              <div class="toggle-item">
                <div><strong>🖼️ Foto, Media &amp; Galeri</strong><div style="font-size:11px;color:var(--text-muted);">READ_MEDIA_IMAGES • File Picker</div></div>
                <span class="badge badge-muted" id="permBadgeMedia">...</span>
              </div>
              <div class="toggle-item">
                <div><strong>💾 Penyimpanan Persisten</strong><div style="font-size:11px;color:var(--text-muted);">READ/WRITE_EXTERNAL_STORAGE</div></div>
                <div class="btn-row" style="gap:6px;"><span class="badge badge-muted" id="permBadgeStore">...</span><button class="btn btn-secondary btn-sm" data-perm="storage">Minta</button></div>
              </div>
              <div class="toggle-item">
                <div><strong>📤 Berbagi &amp; Layanan Cetak</strong><div style="font-size:11px;color:var(--text-muted);">Android Print Service / Web Share</div></div>
                <span class="badge badge-muted" id="permBadgeShare">...</span>
              </div>
              <div class="toggle-item">
                <div><strong>🖨️ Siap Cetak Otomatis (Android Print)</strong></div>
                <input type="checkbox" id="stAutoWifi" ${s.autoConnectWifi !== false ? "checked" : ""} />
              </div>
              <div class="btn-row" style="margin-top:10px;flex-wrap:wrap;">
                <button class="btn btn-primary btn-sm" id="stReqPerms">Izinkan Semua</button>
                <button class="btn btn-outline btn-sm" id="stTestAndroidPrint">Tes Cetak</button>
                <button class="btn btn-secondary btn-sm" id="stCopyManifest">Salin XML Izin APK</button>
                <button class="btn btn-secondary btn-sm" id="stShowOnboard">Panduan Awal</button>
              </div>
              <p style="font-size:11.5px;color:var(--text-muted);margin:8px 0 0;">
                Jika ada izin berstatus <strong>Ditolak</strong>, ketuk tombol <strong>Minta</strong> untuk panduan membuka <em>Pengaturan HP → Aplikasi → PrintDit → Izin</em>.
              </p>
            </div>

            <div class="card">
              <h3 class="card-title" style="margin-bottom:10px;">Pengaturan Cetak Default</h3>
              <div class="form-group">
                <label class="form-label">Default Paper Size</label>
                <select class="select" id="stPaper">
                  ${Object.entries(PrintDitPDF.PAPER_SIZES).map(([k, v]) => `<option value="${k}" ${s.defaultPaper === k ? "selected" : ""}>${v.label}</option>`).join("")}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Default Print Quality</label>
                <select class="select" id="stQuality">
                  <option value="draft" ${s.defaultQuality === "draft" ? "selected" : ""}>Draft</option>
                  <option value="normal" ${s.defaultQuality === "normal" ? "selected" : ""}>Normal</option>
                  <option value="high" ${s.defaultQuality === "high" ? "selected" : ""}>High</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Default Printer</label>
                <select class="select" id="stPrinter">
                  <option value="">Android System Print</option>
                  ${st.printers.map((p) => `<option value="${p.id}" ${s.defaultPrinterId === p.id ? "selected" : ""}>${p.name}</option>`).join("")}
                </select>
              </div>
            </div>
          </div>

          <div>
            <div class="card">
              <h3 class="card-title" style="margin-bottom:8px;">Notification &amp; Privacy Settings</h3>
              <div class="toggle-item"><span>Notifikasi Tinta Rendah (Low Ink)</span><input type="checkbox" id="stNLow" ${s.notifLowInk ? "checked" : ""} /></div>
              <div class="toggle-item"><span>Notifikasi Paper Jam / Kertas Habis</span><input type="checkbox" id="stNJam" ${s.notifPaperJam ? "checked" : ""} /></div>
              <div class="toggle-item"><span>Notifikasi Printing Completed</span><input type="checkbox" id="stNDone" ${s.notifComplete ? "checked" : ""} /></div>
              <div class="toggle-item"><span>Notifikasi Printer Offline / Terputus</span><input type="checkbox" id="stNOff" ${s.notifOffline ? "checked" : ""} /></div>
              <div class="toggle-item"><span>Simpan Riwayat Pencetakan Lokal</span><input type="checkbox" id="stPrivHist" ${s.privacySaveHistory ? "checked" : ""} /></div>
              <div class="toggle-item"><span>Mode Privasi 100% Lokal (Tanpa Cloud)</span><input type="checkbox" id="stPrivLoc" ${s.privacyLocalOnly ? "checked" : ""} /></div>
            </div>

            <div class="card">
              <h3 class="card-title" style="margin-bottom:8px;">Storage Management &amp; About PrintDit</h3>
              <div class="toggle-item">
                <span>Penyimpanan Lokal Terpakai</span>
                <strong>${usageKb} KB</strong>
              </div>
              <div class="btn-row" style="margin:10px 0 12px;flex-wrap:wrap;">
                <button class="btn btn-danger-soft btn-sm" id="stClearData">Bersihkan Cache &amp; Riwayat</button>
                <button class="btn btn-secondary btn-sm" id="stFaqBtn">Pusat Bantuan &amp; FAQ</button>
                <button class="btn btn-secondary btn-sm" id="stPrivacyBtn">Kebijakan Privasi</button>
                <button class="btn btn-secondary btn-sm" id="stTermsBtn">Syarat &amp; Ketentuan</button>
                <button class="btn btn-outline btn-sm" id="stFeedbackBtn">Kirim Masukan</button>
              </div>
              <div class="notice-box" style="margin:0;">
                <strong>PrintDit v2.5.0 (Android Full Edition)</strong> — <em>Print Smarter, Manage Easier.</em><br/>
                Mendukung Wi-Fi Print, Bluetooth ESC/POS, USB OTG, ukuran cetak bebas (cm), Scanner, Image Editor &amp; 100% privasi lokal.
              </div>
            </div>
          </div>
        </div>
      `;

      container.querySelector("#stDark").addEventListener("change", (e) => {
        s.theme = e.target.checked ? "dark" : "light";
        PrintDitStore.save();
        PrintDitApp.applyTheme();
      });
      container.querySelector("#stLang").addEventListener("change", (e) => { s.language = e.target.value; PrintDitStore.save(); PrintDitApp.refreshHeader(); PrintDitApp.toast("Bahasa diperbarui"); });
      container.querySelector("#stPaper").addEventListener("change", (e) => { s.defaultPaper = e.target.value; PrintDitStore.save(); PrintDitApp.toast("Kertas default disimpan"); });
      container.querySelector("#stQuality").addEventListener("change", (e) => { s.defaultQuality = e.target.value; PrintDitStore.save(); });
      container.querySelector("#stPrinter").addEventListener("change", (e) => { s.defaultPrinterId = e.target.value; PrintDitStore.save(); });

      const bindChk = (id, key) => container.querySelector(id).addEventListener("change", (e) => { s[key] = e.target.checked; PrintDitStore.save(); });
      bindChk("#stAutoWifi", "autoConnectWifi");
      bindChk("#stNLow", "notifLowInk");
      bindChk("#stNJam", "notifPaperJam");
      bindChk("#stNDone", "notifComplete");
      bindChk("#stNOff", "notifOffline");
      bindChk("#stPrivHist", "privacySaveHistory");
      bindChk("#stPrivLoc", "privacyLocalOnly");

      const refreshPermBadges = async () => {
        const setBadge = (id, state) => {
          const el = container.querySelector(id);
          if (!el) return;
          if (state === "granted" || state === true) {
            el.className = "badge badge-success";
            el.textContent = "Diizinkan";
          } else if (state === "denied") {
            el.className = "badge badge-danger";
            el.textContent = "Ditolak";
          } else if (state === "unsupported") {
            el.className = "badge badge-muted";
            el.textContent = "Terbatas";
          } else {
            el.className = "badge badge-warning";
            el.textContent = "Belum Aktif";
          }
        };

        const p = await PrintDitApp.getPermissionStatuses();
        setBadge("#permBadgeWifi", p.wifi);
        setBadge("#permBadgeNearby", p.nearby);
        setBadge("#permBadgeBle", p.bluetooth);
        setBadge("#permBadgeUsb", p.usb);
        setBadge("#permBadgeLoc", p.location);
        setBadge("#permBadgeNotif", p.notification);
        setBadge("#permBadgeCam", p.camera);
        setBadge("#permBadgeMedia", p.media);
        setBadge("#permBadgeStore", p.storage);
        setBadge("#permBadgeShare", p.share);
        const wifiSub = container.querySelector("#permWifiSub");
        if (wifiSub) wifiSub.textContent = `${p.wifiDetail} • ACCESS_WIFI_STATE`;
        const verEl = container.querySelector("#permAndroidVer");
        if (verEl && p.android) verEl.textContent = `Kompatibilitas: ${p.android.version} — ${p.android.sdkNote}`;
      };
      refreshPermBadges();

      const permLabels = {
        wifi: ["Akses Wi-Fi & Jaringan", "ACCESS_WIFI_STATE, CHANGE_WIFI_MULTICAST_STATE"],
        nearby: ["Perangkat Terdekat (Nearby Wi-Fi)", "NEARBY_WIFI_DEVICES"],
        bluetooth: ["Bluetooth & Scan BLE", "BLUETOOTH_SCAN, BLUETOOTH_CONNECT"],
        usb: ["USB OTG", "android.hardware.usb.host"],
        location: ["Lokasi", "ACCESS_FINE_LOCATION"],
        notification: ["Notifikasi", "POST_NOTIFICATIONS"],
        camera: ["Kamera", "CAMERA"],
        storage: ["Penyimpanan & Galeri", "READ_MEDIA_IMAGES, WRITE_EXTERNAL_STORAGE"]
      };
      container.querySelectorAll("[data-perm]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const key = btn.dataset.perm;
          const [lbl, code] = permLabels[key] || [key, ""];
          if (key === "nearby") {
            PrintDitApp.showPermissionDeniedGuide(lbl, code);
            return;
          }
          const stRes = await PrintDitApp.requestSinglePermission(key);
          await refreshPermBadges();
          if (stRes === "denied") {
            PrintDitApp.showPermissionDeniedGuide(lbl, code);
          } else {
            PrintDitApp.toast(`Izin ${lbl}: ${stRes === "granted" ? "Aktif" : "Diperiksa"}`);
          }
        });
      });

      container.querySelector("#stCopyManifest").addEventListener("click", async () => {
        const p = await PrintDitApp.getPermissionStatuses();
        const xml = (p.manifestPermissions || []).map((name) => `<uses-permission android:name="${name}" />`).join("\n");
        if (navigator.clipboard && navigator.clipboard.writeText) {
          try { await navigator.clipboard.writeText(xml); PrintDitApp.toast("Daftar XML izin AndroidManifest disalin!"); return; } catch (_) {}
        }
        PrintDitApp.openModal(
          "Daftar Izin AndroidManifest.xml",
          `<textarea class="textarea" style="min-height:220px;font-family:monospace;font-size:11px;">${xml}</textarea>`,
          `<button class="btn btn-primary" onclick="PrintDitApp.closeModal()">Tutup</button>`
        );
      });

      container.querySelector("#stTestAndroidPrint").addEventListener("click", () => {
        PrintDitPrinter.printTestPage(PrintDitPrinter.getDefaultPrinter());
        PrintDitApp.toast("Membuka dialog cetak Wi-Fi Android...");
      });
      container.querySelector("#stShowOnboard").addEventListener("click", () => PrintDitApp.showOnboarding());
      container.querySelector("#stReqPerms").addEventListener("click", async () => {
        const res = await PrintDitApp.requestAllPermissions(false);
        await refreshPermBadges();
        PrintDitApp.toast(`Status izin diperbarui (Notif: ${res.notification})`);
      });

      container.querySelector("#stFaqBtn").addEventListener("click", () => {
        PrintDitApp.openModal(
          "Pusat Bantuan & FAQ",
          `<div class="toggle-item"><div><strong>Bagaimana cara cetak ke printer Wi-Fi?</strong><div style="font-size:12px;color:var(--text-muted);">Pastikan HP &amp; printer di Wi-Fi sama, buka Print Center → pilih foto/PDF → tekan Print Sekarang atau Kirim ke HP Smart / PDF.</div></div></div>
           <div class="toggle-item"><div><strong>Bagaimana cara atur ukuran foto bebas (cm)?</strong><div style="font-size:12px;color:var(--text-muted);">Di Print Center mode Gambar, pilih "Atur Sendiri / Sesuka Hati (cm)" lalu geser slider Lebar &amp; Tinggi.</div></div></div>
           <div class="toggle-item"><div><strong>Izin ditolak permanen di HP?</strong><div style="font-size:12px;color:var(--text-muted);">Buka Pengaturan HP → Aplikasi → PrintDit → Izin, lalu aktifkan Kamera, Foto/Penyimpanan, Notifikasi &amp; Perangkat Terdekat.</div></div></div>`,
          `<button class="btn btn-primary" onclick="PrintDitApp.closeModal()">Mengerti</button>`
        );
      });

      container.querySelector("#stPrivacyBtn").addEventListener("click", () => {
        PrintDitApp.openModal(
          "Kebijakan Privasi & Keamanan Data",
          `<p style="margin-top:0;font-size:13px;"><strong>PrintDit berjalan 100% lokal di perangkat Anda.</strong></p>
           <ul style="padding-left:18px;font-size:12.5px;color:var(--text-muted);">
             <li>Dokumen, foto KTP, hasil scan, dan riwayat cetak disimpan hanya di penyimpanan lokal HP Anda (tanpa unggah ke server luar).</li>
             <li>Izin Kamera, Galeri, Bluetooth, dan Lokasi hanya digunakan saat Anda menjalankan fitur cetak/scan.</li>
             <li>Anda dapat menghapus seluruh cache &amp; riwayat kapan saja di menu Settings.</li>
           </ul>`,
          `<button class="btn btn-primary" onclick="PrintDitApp.closeModal()">Tutup</button>`
        );
      });

      container.querySelector("#stTermsBtn").addEventListener("click", () => {
        PrintDitApp.openModal(
          "Syarat & Ketentuan",
          `<p style="margin-top:0;font-size:13px;">PrintDit disediakan untuk membantu pencetakan dan pengelolaan dokumen secara lokal di perangkat Anda. Dukungan fitur hardware (Wi-Fi, Bluetooth ESC/POS, USB OTG, Duplex) mengikuti kemampuan sistem operasi Android dan model printer yang digunakan.</p>`,
          `<button class="btn btn-primary" onclick="PrintDitApp.closeModal()">Tutup</button>`
        );
      });

      container.querySelector("#stFeedbackBtn").addEventListener("click", () => {
        PrintDitApp.openModal(
          "Kirim Masukan & Dukungan",
          `<div class="form-group"><label class="form-label">Pesan / Laporan Kendala</label><textarea class="textarea" id="fbText" placeholder="Tulis saran atau kendala printer Anda..."></textarea></div>`,
          `<button class="btn btn-secondary" onclick="PrintDitApp.closeModal()">Batal</button><button class="btn btn-primary" id="fbSend">Kirim</button>`
        );
        document.getElementById("fbSend")?.addEventListener("click", () => {
          const msg = (document.getElementById("fbText")?.value || "").trim();
          if (!msg) return PrintDitApp.toast("Tulis pesan terlebih dahulu");
          PrintDitStore.addNotification("info", "Masukan Tersimpan", "Terima kasih atas masukan Anda untuk PrintDit!", "success");
          PrintDitApp.closeModal();
          PrintDitApp.toast("Terima kasih! Masukan Anda tercatat.");
        });
      });

      container.querySelector("#stClearData").addEventListener("click", () => {
        PrintDitStore.clearCache(true);
        PrintDitApp.toast("Cache dokumen & riwayat dibersihkan");
        PrintDitPages.settings.render(container);
      });
    }
  };
})(window);
