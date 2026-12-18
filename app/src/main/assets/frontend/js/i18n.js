(function (global) {
  "use strict";

  const DICT = {
    id: {
      dashboard: { title: "Dashboard", sub: "Ringkasan status printer & aktivitas cetak" },
      printCenter: { title: "Print Center", sub: "Cetak PDF, gambar, Word/teks, halaman web & pratinjau" },
      scanner: { title: "Scanner", sub: "Pindai dokumen & gambar multi-halaman ke PDF/JPG/PNG" },
      printers: { title: "Printer Management", sub: "Kelola koneksi USB, Wi-Fi, IP & diagnostik printer" },
      queue: { title: "Print Queue", sub: "Pantau, jeda, lanjutkan & atur prioritas antrean" },
      documents: { title: "Document Manager", sub: "Kelola file, folder, favorit, pratinjau & ekspor" },
      imageEditor: { title: "Image Editor", sub: "Crop, putar, resize, filter & konversi gambar ke PDF" },
      history: { title: "History & Statistics", sub: "Riwayat pencetakan, statistik & ekspor laporan" },
      settings: { title: "Settings", sub: "Tema, bahasa, pengaturan default cetak & privasi" },
      notifications: { title: "Notifications", sub: "Pusat peringatan printer & status pencetakan" }
    },
    en: {
      dashboard: { title: "Dashboard", sub: "Printer status & printing activity overview" },
      printCenter: { title: "Print Center", sub: "Print PDF, images, Word/text, web pages & preview" },
      scanner: { title: "Scanner", sub: "Multi-page document & image scanner to PDF/JPG/PNG" },
      printers: { title: "Printer Management", sub: "Manage USB, Wi-Fi, IP printers & diagnostics" },
      queue: { title: "Print Queue", sub: "Monitor, pause, resume & prioritize print jobs" },
      documents: { title: "Document Manager", sub: "Manage files, folders, favorites, preview & export" },
      imageEditor: { title: "Image Editor", sub: "Crop, rotate, resize, filters & Image to PDF" },
      history: { title: "History & Statistics", sub: "Print logs, usage analytics & report export" },
      settings: { title: "Settings", sub: "Theme, language, print defaults & privacy" },
      notifications: { title: "Notifications", sub: "Printer alerts & print job notifications" }
    }
  };

  global.PrintDitI18n = {
    getPageMeta(route) {
      const lang = PrintDitStore.get().settings.language || "id";
      const pack = DICT[lang] || DICT.id;
      return pack[route] || { title: "PrintDit", sub: "Print Smarter, Manage Easier." };
    }
  };
})(window);
