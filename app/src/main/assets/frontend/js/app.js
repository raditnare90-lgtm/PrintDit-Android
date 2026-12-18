(function (global) {
  "use strict";

  const ROUTES = [
    { id: "dashboard", label: "Dashboard", short: "Home", icon: "dashboard", bottom: true },
    { id: "printCenter", label: "Print Center", short: "Print", icon: "print", bottom: true },
    { id: "scanner", label: "Scanner", short: "Scan", icon: "scanner", bottom: true },
    { id: "printers", label: "Printers", short: "Printer", icon: "printers", bottom: false },
    { id: "queue", label: "Print Queue", short: "Antrean", icon: "queue", bottom: true },
    { id: "documents", label: "Documents", short: "Dokumen", icon: "documents", bottom: true },
    { id: "imageEditor", label: "Image Editor", icon: "editor", bottom: false },
    { id: "history", label: "History & Stats", icon: "history", bottom: false },
    { id: "settings", label: "Settings", icon: "settings", bottom: false },
    { id: "notifications", label: "Notifications", icon: "notifications", bottom: false }
  ];

  let currentRoute = "dashboard";
  let toastTimer = null;



  let lastBnavX = null;
  let lastSideY = null;

  function updateBottomLiquidPill(instant = false) {
    const bot = document.getElementById("bottomNav");
    const pill = document.getElementById("bnavLiquidPill");
    if (!bot || !pill) return;
    const activeBtn = bot.querySelector(".bnav-btn.active");
    if (!activeBtn) {
      pill.style.opacity = "0";
      return;
    }
    pill.style.opacity = "1";
    const x = activeBtn.offsetLeft;
    const w = activeBtn.offsetWidth;

    if (instant || lastBnavX === null) {
      const prevTrans = pill.style.transition;
      pill.style.transition = "none";
      pill.style.width = w + "px";
      pill.style.transform = `translate3d(${x}px, 0, 0) scale(1, 1)`;
      void pill.offsetWidth;
      pill.style.transition = prevTrans;
    } else {
      const dist = Math.abs(x - lastBnavX);
      const stretchX = Math.min(1.24, 1 + dist / 420);
      const squishY = Math.max(0.88, 1 - dist / 1600);
      pill.classList.remove("is-morphing");
      void pill.offsetWidth;
      pill.classList.add("is-morphing");
      pill.style.width = w + "px";
      // First stretch toward target, then spring settle
      pill.style.transform = `translate3d(${x}px, 0, 0) scale(${stretchX.toFixed(3)}, ${squishY.toFixed(3)})`;
      clearTimeout(pill._settleTimer);
      pill._settleTimer = setTimeout(() => {
        pill.style.transform = `translate3d(${x}px, 0, 0) scale(1, 1)`;
      }, 150);
    }
    lastBnavX = x;
  }

  function updateSidebarLiquidPill(instant = false) {
    const side = document.getElementById("sidebarNav");
    const pill = document.getElementById("sideLiquidPill");
    if (!side || !pill) return;
    const activeBtn = side.querySelector(".nav-item.active");
    if (!activeBtn) return;

    const y = activeBtn.offsetTop;
    const h = activeBtn.offsetHeight;

    if (instant || lastSideY === null) {
      const prevTrans = pill.style.transition;
      pill.style.transition = "none";
      pill.style.height = h + "px";
      pill.style.transform = `translate3d(0, ${y}px, 0) scale(1, 1)`;
      void pill.offsetWidth;
      pill.style.transition = prevTrans;
    } else {
      const dist = Math.abs(y - lastSideY);
      const stretchY = Math.min(1.18, 1 + dist / 600);
      const squishX = Math.max(0.94, 1 - dist / 2200);
      pill.style.height = h + "px";
      pill.style.transform = `translate3d(0, ${y}px, 0) scale(${squishX.toFixed(3)}, ${stretchY.toFixed(3)})`;
      clearTimeout(pill._settleTimer);
      pill._settleTimer = setTimeout(() => {
        pill.style.transform = `translate3d(0, ${y}px, 0) scale(1, 1)`;
      }, 145);
    }
    lastSideY = y;
  }

  function initBottomBarScrubbing() {
    const bot = document.getElementById("bottomNav");
    const pill = document.getElementById("bnavLiquidPill");
    if (!bot || !pill) return;

    let dragging = false;
    let startX = 0;
    let hoveredBtn = null;

    bot.addEventListener("pointerdown", (e) => {
      const btn = e.target.closest(".bnav-btn");
      if (!btn) return;
      dragging = true;
      startX = e.clientX;
      hoveredBtn = btn;
    });

    bot.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      if (Math.abs(e.clientX - startX) < 10 && !pill.classList.contains("is-scrubbing")) return;

      if (!pill.classList.contains("is-scrubbing")) {
        pill.classList.add("is-scrubbing");
        try { bot.setPointerCapture?.(e.pointerId); } catch (_) {}
      }
      const botRect = bot.getBoundingClientRect();
      const buttons = Array.from(bot.querySelectorAll(".bnav-btn"));
      if (!buttons.length) return;

      const pillW = buttons[0].offsetWidth;
      const relX = e.clientX - botRect.left - pillW / 2;
      const minX = buttons[0].offsetLeft;
      const maxX = buttons[buttons.length - 1].offsetLeft;
      const clampedX = Math.max(minX, Math.min(maxX, relX));

      // Apple-style magnified liquid lens while dragging across tabs
      pill.style.width = pillW + "px";
      pill.style.transform = `translate3d(${clampedX}px, 0, 0) scale(1.12, 1.14)`;

      // Highlight whichever tab is under the finger
      let closest = buttons[0];
      let bestDist = Infinity;
      buttons.forEach((b) => {
        const center = b.offsetLeft + b.offsetWidth / 2;
        const d = Math.abs((e.clientX - botRect.left) - center);
        if (d < bestDist) { bestDist = d; closest = b; }
      });
      hoveredBtn = closest;
    });

    const endScrub = () => {
      if (!dragging) return;
      const wasScrubbing = pill.classList.contains("is-scrubbing");
      dragging = false;
      pill.classList.remove("is-scrubbing");
      if (wasScrubbing && hoveredBtn && hoveredBtn.dataset.route) {
        navigate(hoveredBtn.dataset.route);
      } else {
        updateBottomLiquidPill(false);
      }
    };

    bot.addEventListener("pointerup", endScrub);
    bot.addEventListener("pointercancel", endScrub);
  }

  function syncChipLiquidPills(root = document) {
    root.querySelectorAll(".chip-row").forEach((row) => {
      const active = row.querySelector(".chip.active");
      if (!active) return;
      let pill = row.querySelector(".chip-liquid-pill");
      const isNew = !pill;
      if (isNew) {
        pill = document.createElement("div");
        pill.className = "chip-liquid-pill";
        row.prepend(pill);
      }
      const x = active.offsetLeft;
      const y = active.offsetTop;
      const w = active.offsetWidth;
      const h = active.offsetHeight;

      if (isNew) {
        pill.style.transition = "none";
        pill.style.width = w + "px";
        pill.style.height = h + "px";
        pill.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        void pill.offsetWidth;
        pill.style.transition = "";
      } else {
        pill.style.width = w + "px";
        pill.style.height = h + "px";
        pill.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.06, 0.94)`;
        setTimeout(() => {
          pill.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1, 1)`;
        }, 120);
      }
    });
  }

  function initLiquidGlassFX() {
    // Pointer specular highlight tracking on glass cards
    document.addEventListener("pointermove", (e) => {
      const card = e.target.closest(".card, .stat-card");
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      card.style.setProperty("--gx", x.toFixed(1) + "%");
      card.style.setProperty("--gy", y.toFixed(1) + "%");
    }, { passive: true });

    // Liquid glass tap ripple on buttons, chips, nav items, quick actions
    document.addEventListener("pointerdown", (e) => {
      const target = e.target.closest(".btn, .chip, .quick-btn, .nav-item, .bnav-btn, .icon-btn");
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height);
      const ripple = document.createElement("span");
      ripple.className = "liquid-ripple";
      ripple.style.width = size + "px";
      ripple.style.height = size + "px";
      ripple.style.left = (e.clientX - rect.left - size / 2) + "px";
      ripple.style.top = (e.clientY - rect.top - size / 2) + "px";
      target.appendChild(ripple);
      setTimeout(() => ripple.remove(), 580);
    }, { passive: true });
  }

  function init() {
    initGlobalErrorHandling();
    applyTheme();
    buildNavigation();
    bindGlobalControls();
    initLiquidGlassFX();
    initBottomBarScrubbing();
    window.addEventListener('resize', () => { updateBottomLiquidPill(true); updateSidebarLiquidPill(true); syncChipLiquidPills(); });
    navigate("dashboard");

    PrintDitStore.subscribe(() => {
      updateBadgesAndStatus();
      if (currentRoute === "queue" || currentRoute === "dashboard") {
        renderCurrentPage();
      } else if (currentRoute === "printers") {
        // Avoid wiping form inputs while user is typing in Printers page
        const active = document.activeElement;
        const isTyping = active && /^(INPUT|SELECT|TEXTAREA)$/.test(active.tagName);
        if (!isTyping) renderCurrentPage();
      }
    });

    // Auto-connect Wi-Fi printers & request Android permissions
    PrintDitPrinter.initAutoConnect();

    // Splash screen fade-out
    requestAnimationFrame(() => { updateBottomLiquidPill(true); updateSidebarLiquidPill(true); });
    setTimeout(() => {
      const sp = document.getElementById("splashScreen");
      if (sp) sp.classList.add("fade-out");
      initPermissionsFlow();
    }, 850);
  }

  function initGlobalErrorHandling() {
    global.addEventListener("error", (ev) => {
      const msg = ev && ev.message ? ev.message : "Terjadi kesalahan aplikasi";
      try {
        PrintDitStore.addNotification("error", "Error Aplikasi", msg, "danger");
        toast("Terjadi kendala: " + msg.slice(0, 60));
      } catch (_) {}
    });
    global.addEventListener("unhandledrejection", (ev) => {
      const msg = ev && ev.reason ? String(ev.reason.message || ev.reason) : "Proses gagal dijalankan";
      try {
        PrintDitStore.addNotification("error", "Proses Gagal", msg, "warning");
      } catch (_) {}
    });
  }

  function getAndroidVersionInfo() {
    const ua = navigator.userAgent || "";
    const m = ua.match(/Android\s+([\d.]+)/i);
    if (!m) return { isAndroid: false, version: "Web/Desktop", sdkNote: "Browser / Desktop Mode" };
    const ver = parseFloat(m[1]) || 10;
    const note = ver >= 13
      ? "Android 13+ (Izin Notifikasi & Media terpisah)"
      : ver >= 12
        ? "Android 12 (Izin Perangkat Terdekat / Bluetooth Scan)"
        : "Android " + m[1] + " (Izin Penyimpanan & Lokasi untuk Bluetooth)";
    return { isAndroid: true, version: "Android " + m[1], sdkNote: note };
  }

  const ANDROID_MANIFEST_PERMISSIONS = [
    "android.permission.INTERNET",
    "android.permission.ACCESS_NETWORK_STATE",
    "android.permission.ACCESS_WIFI_STATE",
    "android.permission.CHANGE_WIFI_STATE",
    "android.permission.CHANGE_WIFI_MULTICAST_STATE",
    "android.permission.NEARBY_WIFI_DEVICES",
    "android.permission.BLUETOOTH",
    "android.permission.BLUETOOTH_ADMIN",
    "android.permission.BLUETOOTH_SCAN",
    "android.permission.BLUETOOTH_CONNECT",
    "android.permission.ACCESS_FINE_LOCATION",
    "android.permission.ACCESS_COARSE_LOCATION",
    "android.permission.POST_NOTIFICATIONS",
    "android.permission.CAMERA",
    "android.permission.READ_MEDIA_IMAGES",
    "android.permission.READ_EXTERNAL_STORAGE",
    "android.permission.WRITE_EXTERNAL_STORAGE"
  ];

  async function getPermissionStatuses() {
    const queryPerm = async (name) => {
      if (!navigator.permissions || !navigator.permissions.query) return "prompt";
      try { return (await navigator.permissions.query({ name })).state; } catch (_) { return "prompt"; }
    };
    const persisted = (navigator.storage && navigator.storage.persisted)
      ? await navigator.storage.persisted().catch(() => true)
      : true;
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;
    const wifiType = conn && conn.type ? conn.type : (navigator.onLine ? "online" : "offline");

    return {
      wifi: navigator.onLine ? "granted" : "denied",
      wifiDetail: wifiType === "wifi" ? "Terhubung Wi-Fi" : (navigator.onLine ? "Jaringan Aktif" : "Wi-Fi / Jaringan Offline"),
      nearby: (navigator.bluetooth || navigator.usb || navigator.onLine) ? "prompt" : "unsupported",
      bluetooth: navigator.bluetooth ? "prompt" : "unsupported",
      usb: navigator.usb ? "prompt" : "unsupported",
      location: await queryPerm("geolocation"),
      notification: ("Notification" in global) ? Notification.permission : "unsupported",
      camera: await queryPerm("camera"),
      media: typeof FileReader !== "undefined" ? "granted" : "unsupported",
      storage: persisted ? "granted" : "prompt",
      share: (navigator.share || typeof global.print === "function") ? "granted" : "prompt",
      android: getAndroidVersionInfo(),
      manifestPermissions: ANDROID_MANIFEST_PERMISSIONS
    };
  }

  async function requestSinglePermission(key) {
    const native = global.PrintDitAndroid || global.AndroidPrinter;
    if (native && typeof native.requestPermission === "function") {
      try { native.requestPermission(key); } catch (_) {}
    }

    if (key === "notification" && "Notification" in global) {
      try { return await Notification.requestPermission(); } catch (_) { return "denied"; }
    }
    if (key === "camera" && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        s.getTracks().forEach((t) => t.stop());
        return "granted";
      } catch (e) { return e && e.name === "NotAllowedError" ? "denied" : "prompt"; }
    }
    if (key === "location" && navigator.geolocation) {
      return await new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          () => resolve("granted"),
          (e) => resolve(e && e.code === 1 ? "denied" : "prompt"),
          { timeout: 3500 }
        );
      });
    }
    if (key === "storage" && navigator.storage && navigator.storage.persist) {
      try { return (await navigator.storage.persist()) ? "granted" : "prompt"; } catch (_) { return "granted"; }
    }
    if (key === "bluetooth") {
      const r = await PrintDitPrinter.scanBluetoothPrinter();
      return r.ok ? "granted" : "prompt";
    }
    if (key === "usb") {
      const r = await PrintDitPrinter.scanUsbOtgPrinter();
      return r.ok ? "granted" : "prompt";
    }
    if (key === "wifi" || key === "nearby") {
      return navigator.onLine ? "granted" : "denied";
    }
    return "granted";
  }

  function showPermissionDeniedGuide(label, androidConst) {
    const hasNativeSettings = !!(global.PrintDitAndroid && typeof global.PrintDitAndroid.openAppSettings === "function");
    openModal(
      `Aktifkan Izin ${label}`,
      `<p style="margin-top:0;font-size:13px;">Izin <strong>${label}</strong> diblokir oleh perangkat atau belum diaktifkan di Pengaturan HP Android.</p>
       <ol style="padding-left:18px;font-size:12.5px;color:var(--text-muted);line-height:1.6;">
         <li>Buka <strong>Pengaturan HP (Settings)</strong>.</li>
         <li>Pilih <strong>Aplikasi (Apps) → PrintDit → Izin (Permissions)</strong>.</li>
         <li>Aktifkan <strong>${label}</strong> lalu kembali ke PrintDit.</li>
       </ol>
       ${androidConst ? `<p style="font-size:11.5px;color:var(--text-muted);margin:8px 0 0;">Izin Android terkait: <code>${androidConst}</code></p>` : ""}`,
      `${hasNativeSettings ? `<button class="btn btn-primary" id="btnOpenAndroidSettings">Buka Pengaturan HP</button>` : ""}
       <button class="btn btn-secondary" onclick="PrintDitApp.closeModal()">Tutup</button>`
    );
    document.getElementById("btnOpenAndroidSettings")?.addEventListener("click", () => {
      closeModal();
      try { global.PrintDitAndroid.openAppSettings(); } catch (_) {}
    });
  }

  async function requestAllPermissions(silentOnly = false) {
    const result = { notification: "unsupported", storage: false, camera: "prompt", location: "prompt", bluetooth: !!navigator.bluetooth };

    const native = global.PrintDitAndroid || global.AndroidPrinter;
    if (native && typeof native.requestPermissions === "function") {
      try { native.requestPermissions(); } catch (_) {}
    }

    if (navigator.storage && typeof navigator.storage.persist === "function") {
      try { result.storage = await navigator.storage.persist(); } catch (_) {}
    } else {
      result.storage = true;
    }

    if ("Notification" in global) {
      result.notification = Notification.permission;
      if (!silentOnly && Notification.permission === "default") {
        try { result.notification = await Notification.requestPermission(); } catch (_) {}
      }
    }

    if (!silentOnly && navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function") {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        stream.getTracks().forEach((t) => t.stop());
        result.camera = "granted";
      } catch (e) {
        result.camera = e && e.name === "NotAllowedError" ? "denied" : "prompt";
      }
    }

    if (!silentOnly && navigator.geolocation && typeof navigator.geolocation.getCurrentPosition === "function") {
      await new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          () => { result.location = "granted"; resolve(); },
          (err) => { result.location = err && err.code === 1 ? "denied" : "prompt"; resolve(); },
          { timeout: 3000 }
        );
      });
    }

    return result;
  }

  function initPermissionsFlow() {
    requestAllPermissions(true).catch(() => {});

    const st = PrintDitStore.get();
    if (st.settings.onboardingDone || st.settings.permissionsPrompted) return;

    showOnboardingStep(1);
  }

  function showOnboardingStep(step) {
    const st = PrintDitStore.get();
    const finishOnboarding = () => {
      st.settings.onboardingDone = true;
      st.settings.permissionsPrompted = true;
      PrintDitStore.save();
      closeModal();
    };

    if (step === 1) {
      openModal(
        "Selamat Datang di PrintDit",
        `<div style="text-align:center;padding:6px 0 10px;">
           <div style="font-size:40px;margin-bottom:6px;">🖨️</div>
           <div style="font-weight:800;font-size:16px;margin-bottom:6px;">Print Smarter, Manage Easier.</div>
           <p style="font-size:13px;color:var(--text-muted);margin:0;">Cetak foto, PDF, KTP, ukuran bebas (cm), dan pindai dokumen lewat Wi-Fi, Bluetooth Thermal, atau USB OTG langsung dari HP Android.</p>
         </div>
         <div class="toggle-item"><span>📶 Wi-Fi, Bluetooth ESC/POS &amp; USB OTG</span><span class="badge badge-success">Siap</span></div>
         <div class="toggle-item"><span>📐 Atur Ukuran Gambar Bebas (cm)</span><span class="badge badge-brand">Presisi</span></div>
         <div class="toggle-item"><span>🔒 100% Privasi Lokal di Perangkat</span><span class="badge badge-success">Aman</span></div>`,
        `<button class="btn btn-secondary" id="obSkip">Lewati</button>
         <button class="btn btn-primary" id="obNext1">Lanjut →</button>`
      );
      document.getElementById("obSkip")?.addEventListener("click", finishOnboarding);
      document.getElementById("obNext1")?.addEventListener("click", () => showOnboardingStep(2));
      return;
    }

    if (step === 2) {
      const av = getAndroidVersionInfo();
      openModal(
        "Izin Perangkat (Langkah 2/2)",
        `<p style="margin-top:0;font-size:12.5px;color:var(--text-muted);">Perangkat: <strong>${av.version}</strong> • ${av.sdkNote}</p>
         <div class="toggle-item"><div><strong>🔔 Notifikasi</strong><div style="font-size:11px;color:var(--text-muted);">Status cetak selesai &amp; peringatan</div></div><span class="badge badge-brand">Core</span></div>
         <div class="toggle-item"><div><strong>💾 Penyimpanan, Foto &amp; Media</strong><div style="font-size:11px;color:var(--text-muted);">Pilih galeri &amp; simpan PDF lokal</div></div><span class="badge badge-success">Core</span></div>
         <div class="toggle-item"><div><strong>📷 Kamera</strong><div style="font-size:11px;color:var(--text-muted);">Scan dokumen &amp; foto KTP</div></div><span class="badge badge-brand">Core</span></div>
         <div class="toggle-item"><div><strong>📶 Bluetooth, Nearby &amp; Lokasi</strong><div style="font-size:11px;color:var(--text-muted);">Scan printer Bluetooth &amp; Wi-Fi sekitar</div></div><span class="badge badge-muted">Opsional</span></div>`,
        `<button class="btn btn-secondary" id="obLater">Nanti</button>
         <button class="btn btn-primary" id="obAllow">Izinkan &amp; Mulai</button>`
      );
      document.getElementById("obLater")?.addEventListener("click", finishOnboarding);
      document.getElementById("obAllow")?.addEventListener("click", async () => {
        finishOnboarding();
        const res = await requestAllPermissions(false);
        toast(res.notification === "granted" ? "Semua izin aktif! PrintDit siap dipakai." : "PrintDit siap dipakai. Izin tambahan bisa diatur di Settings.");
      });
    }
  }

  function confirmDialog(title, message, onConfirm) {
    openModal(
      title,
      `<p style="margin:0;font-size:13.5px;">${message}</p>`,
      `<button class="btn btn-secondary" onclick="PrintDitApp.closeModal()">Batal</button>
       <button class="btn btn-danger" id="btnGlobalConfirm">Ya, Lanjutkan</button>`
    );
    document.getElementById("btnGlobalConfirm")?.addEventListener("click", () => {
      closeModal();
      if (typeof onConfirm === "function") onConfirm();
    });
  }

  function applyTheme() {
    const theme = PrintDitStore.get().settings.theme || "light";
    document.documentElement.setAttribute("data-theme", theme);
    const btn = document.getElementById("btnThemeToggle");
    if (btn) btn.innerHTML = theme === "dark" ? PrintDitIcons.sun : PrintDitIcons.moon;
  }

  function buildNavigation() {
    const side = document.getElementById("sidebarNav");
    const bot = document.getElementById("bottomNav");
    side.innerHTML = '<div id="sideLiquidPill" class="sidebar-liquid-pill"></div>' + ROUTES.map((r) => `
      <button class="nav-item" data-route="${r.id}">
        ${PrintDitIcons[r.icon]}
        <span>${r.label}</span>
        ${r.id === "queue" ? '<span id="sideQueueBadge" class="nav-badge hidden">0</span>' : ""}
      </button>
    `).join("");

    bot.innerHTML = '<div id="bnavLiquidPill" class="bnav-liquid-pill"></div>' + ROUTES.filter((r) => r.bottom).map((r) => `
      <button class="bnav-btn" data-route="${r.id}">
        ${PrintDitIcons[r.icon]}
        <span>${r.short || r.label.split(" ")[0]}</span>
      </button>
    `).join("");

    document.querySelectorAll("[data-route]").forEach((btn) => {
      btn.addEventListener("click", () => {
        navigate(btn.dataset.route);
        closeSidebar();
      });
    });

    document.getElementById("notifIconSlot").innerHTML = PrintDitIcons.notifications;
    updateBadgesAndStatus();
  }

  function bindGlobalControls() {
    document.getElementById("btnOpenSidebar").addEventListener("click", openSidebar);
    document.getElementById("btnCloseSidebar").addEventListener("click", closeSidebar);
    document.getElementById("sidebarBackdrop").addEventListener("click", closeSidebar);

    document.getElementById("btnThemeToggle").addEventListener("click", () => {
      const st = PrintDitStore.get();
      st.settings.theme = st.settings.theme === "dark" ? "light" : "dark";
      PrintDitStore.save();
      applyTheme();
      if (currentRoute === "settings") renderCurrentPage();
    });

    document.getElementById("btnNotifTop").addEventListener("click", () => navigate("notifications"));
    const sideChip = document.getElementById("sidebarPrinterChip");
    if (sideChip) {
      sideChip.style.cursor = "pointer";
      sideChip.addEventListener("click", () => { navigate("printers"); closeSidebar(); });
    }
    document.getElementById("btnModalClose").addEventListener("click", closeModal);
    document.getElementById("modalOverlay").addEventListener("click", (e) => {
      if (e.target.id === "modalOverlay") closeModal();
    });
  }

  function openSidebar() {
    document.getElementById("sidebar").classList.add("open");
    document.getElementById("sidebarBackdrop").classList.add("show");
  }

  function closeSidebar() {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("sidebarBackdrop").classList.remove("show");
  }

  function navigate(route) {
    if (!PrintDitPages[route]) route = "dashboard";
    currentRoute = route;
    document.querySelectorAll("[data-route]").forEach((el) => {
      el.classList.toggle("active", el.dataset.route === route);
    });
    refreshHeader();
    renderCurrentPage();
    requestAnimationFrame(() => {
      updateBottomLiquidPill(false);
      updateSidebarLiquidPill(false);
    });
    const pc = document.getElementById("pageContainer");
    if (pc) {
      pc.classList.remove("glass-enter");
      void pc.offsetWidth;
      pc.classList.add("glass-enter");
    }
    window.scrollTo(0, 0);
  }

  function refreshHeader() {
    const meta = PrintDitI18n.getPageMeta(currentRoute);
    document.getElementById("pageTitle").textContent = meta.title;
    document.getElementById("pageSubtitle").textContent = meta.sub;
  }

  function renderCurrentPage() {
    const container = document.getElementById("pageContainer");
    const page = PrintDitPages[currentRoute];
    if (page && container) {
      page.render(container);
      requestAnimationFrame(() => syncChipLiquidPills(container));
    }
    updateBadgesAndStatus();
  }

  function updateBadgesAndStatus() {
    const st = PrintDitStore.get();
    const unread = st.notifications.filter((n) => !n.read).length;
    const nBadge = document.getElementById("notifBadge");
    if (nBadge) {
      nBadge.textContent = unread;
      nBadge.classList.toggle("hidden", unread === 0);
    }

    const activeJobs = st.queue.filter((j) => j.status === "printing" || j.status === "paused").length;
    const qBadge = document.getElementById("sideQueueBadge");
    if (qBadge) {
      qBadge.textContent = activeJobs;
      qBadge.classList.toggle("hidden", activeJobs === 0);
    }

    const defP = PrintDitPrinter.getDefaultPrinter();
    const chip = document.getElementById("sidebarPrinterChip");
    const nameEl = document.getElementById("sidebarPrinterName");
    if (chip && nameEl) {
      chip.className = `printer-chip ${defP && defP.status === "online" ? "online" : "offline"}`;
      nameEl.textContent = defP ? defP.name : "Belum ada printer";
    }
  }

  function openDocInPrintCenter(docId) {
    const doc = PrintDitStore.get().documents.find((d) => d.id === docId);
    if (!doc) return;
    PrintDitPages.printCenter.preloadDocument(doc);
  }

  function openModal(title, bodyHtml, footerHtml = "") {
    document.getElementById("modalTitle").textContent = title;
    document.getElementById("modalBody").innerHTML = bodyHtml;
    document.getElementById("modalFooter").innerHTML = footerHtml;
    document.getElementById("modalOverlay").classList.remove("hidden");
  }

  function closeModal() {
    document.getElementById("modalOverlay").classList.add("hidden");
  }

  function setLoading(show, text = "Memproses...") {
    document.getElementById("loadingText").textContent = text;
    document.getElementById("loadingOverlay").classList.toggle("hidden", !show);
  }

  function toast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  global.PrintDitApp = {
    navigate,
    refreshHeader,
    applyTheme,
    openModal,
    closeModal,
    setLoading,
    toast,
    openDocInPrintCenter,
    requestAllPermissions,
    requestSinglePermission,
    getPermissionStatuses,
    showPermissionDeniedGuide,
    confirmDialog,
    showOnboarding: () => showOnboardingStep(1)
  };

  document.addEventListener("DOMContentLoaded", init);
})(window);
