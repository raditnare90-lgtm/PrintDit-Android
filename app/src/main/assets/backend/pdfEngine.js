(function (global) {
  "use strict";

  const PT_PER_CM = 72 / 2.54;

  const PAPER_SIZES = {
    A4: { label: "A4 (21 × 29.7 cm)", w: 21.0, h: 29.7 },
    F4: { label: "F4 / Folio (21.5 × 33 cm)", w: 21.5, h: 33.0 },
    LETTER: { label: "Letter (21.6 × 27.9 cm)", w: 21.59, h: 27.94 },
    "4R": { label: "4R (10.2 × 15.2 cm)", w: 10.16, h: 15.24 },
    KTP: { label: "Kartu KTP (8.56 × 5.4 cm)", w: 8.56, h: 5.4 }
  };

  function base64ToBytes(b64) {
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  function createPdfFromCanvases(canvases, paperWcm, paperHcm) {
    const pageWpt = +(paperWcm * PT_PER_CM).toFixed(2);
    const pageHpt = +(paperHcm * PT_PER_CM).toFixed(2);
    const pages = canvases.map((c) => {
      const url = c.toDataURL("image/jpeg", 0.92);
      return { wPx: c.width, hPx: c.height, bytes: base64ToBytes(url.split(",")[1]) };
    });

    const enc = new TextEncoder();
    const chunks = [];
    let offset = 0;
    const offsets = [0];

    const pushStr = (s) => { const b = enc.encode(s); chunks.push(b); offset += b.length; };
    const pushBytes = (b) => { chunks.push(b); offset += b.length; };

    pushStr("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");
    const pageCount = pages.length;
    const kids = [];
    for (let i = 0; i < pageCount; i++) kids.push(`${3 + i * 3} 0 R`);

    offsets.push(offset);
    pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

    offsets.push(offset);
    pushStr(`2 0 obj\n<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${pageCount} >>\nendobj\n`);

    for (let i = 0; i < pageCount; i++) {
      const pId = 3 + i * 3;
      const imgId = 4 + i * 3;
      const cntId = 5 + i * 3;
      const img = pages[i];

      offsets.push(offset);
      pushStr(
        `${pId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWpt} ${pageHpt}] ` +
        `/Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${cntId} 0 R >>\nendobj\n`
      );

      offsets.push(offset);
      pushStr(
        `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${img.wPx} /Height ${img.hPx} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>\nstream\n`
      );
      pushBytes(img.bytes);
      pushStr("\nendstream\nendobj\n");

      const cmd = `q\n${pageWpt} 0 0 ${pageHpt} 0 0 cm\n/Im0 Do\nQ\n`;
      offsets.push(offset);
      pushStr(`${cntId} 0 obj\n<< /Length ${cmd.length} >>\nstream\n${cmd}endstream\nendobj\n`);
    }

    const xrefOffset = offset;
    const total = offsets.length;
    pushStr(`xref\n0 ${total}\n0000000000 65535 f \n`);
    for (let i = 1; i < total; i++) {
      pushStr(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
    }
    pushStr(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);
    return new Blob(chunks, { type: "application/pdf" });
  }

  function isAndroidWebView() {
    const ua = navigator.userAgent || "";
    return /; wv\)/i.test(ua) || (global.location && global.location.protocol === "file:");
  }

  function downloadDataUrl(dataUrl, filename) {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => document.body.removeChild(a), 1000);
  }

  function downloadBlob(blob, filename) {
    // Android WebView DownloadManager often rejects blob: URLs; use data: URL there
    if (isAndroidWebView() && typeof FileReader !== "undefined") {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (reader.result) downloadDataUrl(reader.result, filename);
      };
      reader.readAsDataURL(blob);
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1500);
  }

  global.PrintDitPDF = {
    PAPER_SIZES,
    createPdfFromCanvases,
    downloadBlob,
    downloadDataUrl,
    isAndroidWebView
  };
})(window);
