(function (global) {
  "use strict";

  const STORAGE_KEY = "printdit_state_v1";

  const DEFAULT_DATA = {
    printers: [],
    queue: [],
    folders: ["Umum", "Scan Dokumen", "Foto & KTP"],
    documents: [],
    history: [],
    notifications: [],
    settings: {
      theme: "light",
      language: "id",
      defaultPaper: "A4",
      defaultQuality: "high",
      defaultPrinterId: "",
      autoConnectWifi: true,
      autoScanOnLaunch: true,
      bridgeUrl: "http://127.0.0.1:8765",
      wifiSubnet: "",
      notifLowInk: true,
      notifPaperJam: true,
      notifComplete: true,
      notifOffline: true,
      privacyLocalOnly: true,
      privacySaveHistory: true
    }
  };

  let state = load();
  const listeners = new Set();

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredCloneFallback(DEFAULT_DATA);
      const parsed = JSON.parse(raw);
      return {
        ...structuredCloneFallback(DEFAULT_DATA),
        ...parsed,
        settings: { ...DEFAULT_DATA.settings, ...(parsed.settings || {}) }
      };
    } catch (_) {
      return structuredCloneFallback(DEFAULT_DATA);
    }
  }

  function structuredCloneFallback(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn("PrintDit storage quota warning:", e);
    }
    listeners.forEach((fn) => {
      try { fn(state); } catch (_) {}
    });
  }

  function uid(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function addNotification(type, title, message, severity = "info") {
    const s = state.settings;
    if (type === "low_ink" && !s.notifLowInk) return;
    if (type === "paper_jam" && !s.notifPaperJam) return;
    if (type === "completed" && !s.notifComplete) return;
    if ((type === "offline" || type === "connection_lost") && !s.notifOffline) return;

    state.notifications.unshift({
      id: uid("ntf"),
      type,
      title,
      message,
      severity, // info, success, warning, danger
      read: false,
      createdAt: new Date().toISOString()
    });
    if (state.notifications.length > 80) state.notifications.length = 80;
    save();
  }

  function addDocument(doc) {
    const entry = {
      id: uid("doc"),
      name: doc.name || "Dokumen Tanpa Nama",
      type: doc.type || "image", // image, pdf, text, web
      folder: doc.folder || "Umum",
      favorite: !!doc.favorite,
      sizeBytes: doc.sizeBytes || 0,
      pages: doc.pages || 1,
      dataUrl: doc.dataUrl || "",
      textContent: doc.textContent || "",
      createdAt: new Date().toISOString()
    };
    state.documents.unshift(entry);
    save();
    return entry;
  }

  function addHistory(item) {
    if (!state.settings.privacySaveHistory) return;
    state.history.unshift({
      id: uid("his"),
      docName: item.docName || "Dokumen",
      printerName: item.printerName || "Android System Print",
      pages: item.pages || 1,
      copies: item.copies || 1,
      colorMode: item.colorMode || "color",
      paperSize: item.paperSize || "A4",
      status: item.status || "completed",
      createdAt: new Date().toISOString()
    });
    save();
  }

  function getStorageUsageKB() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || "";
      return +(raw.length * 2 / 1024).toFixed(1);
    } catch (_) {
      return 0;
    }
  }

  function clearCache(keepPrinters = true) {
    const savedPrinters = keepPrinters ? state.printers : [];
    const savedSettings = state.settings;
    state = structuredCloneFallback(DEFAULT_DATA);
    state.printers = savedPrinters;
    state.settings = savedSettings;
    save();
  }

  global.PrintDitStore = {
    get: () => state,
    save,
    uid,
    subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    addNotification,
    addDocument,
    addHistory,
    getStorageUsageKB,
    clearCache
  };
})(window);
