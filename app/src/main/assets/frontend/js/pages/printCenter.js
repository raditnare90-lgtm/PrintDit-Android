(function (global) {
  "use strict";

  global.PrintDitPages = global.PrintDitPages || {};

  const localState = {
    mode: "image", // image, pdf, word, web
    files: [],     // { id, name, type, dataUrl, img, text, copies }
    webUrl: "",
    webHtml: "",
    pageRange: "all", // all or custom like 1-2
    duplex: false,
    paperSize: "A4",
    orientation: "portrait",
    colorMode: "color",
    quality: "high",
    copies: 1,
    marginMm: 10,
    presetSize: "full", // full, ktp, pas3x4, pas4x6, 4r, custom
    customW: 10.0,
    customH: 10.0,
    customLockRatio: true,
    customFit: "contain" // contain, cover, stretch
  };

  global.PrintDitPages.printCenter = {
    preloadDocument(doc) {
      if (doc.type === "image" && doc.dataUrl) {
        const img = new Image();
        img.onload = () => {
          localState.mode = "image";
          localState.files.push({ id: PrintDitStore.uid("f"), name: doc.name, type: "image", dataUrl: doc.dataUrl, img, copies: 1 });
          PrintDitApp.navigate("printCenter");
        };
        img.src = doc.dataUrl;
      } else if (doc.textContent) {
        localState.mode = "word";
        localState.files.push({ id: PrintDitStore.uid("f"), name: doc.name, type: "word", text: doc.textContent, copies: 1 });
        PrintDitApp.navigate("printCenter");
      } else {
        PrintDitApp.navigate("printCenter");
      }
    },

    render(container) {
      const st = PrintDitStore.get();
      if (!localState._initDefault) {
        localState.paperSize = st.settings.defaultPaper || "A4";
        localState.quality = st.settings.defaultQuality || "high";
        localState._initDefault = true;
      }

      const defPrinter = PrintDitPrinter.getDefaultPrinter();
      container.innerHTML = `
        <div class="card" style="padding:12px 14px;margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <span class="badge ${defPrinter && defPrinter.status === "online" ? "badge-success" : "badge-warning"}">${defPrinter ? (defPrinter.status === "online" ? "● Wi-Fi Siap" : "● Offline") : "● System Print"}</span>
            <div style="min-width:0;">
              <div style="font-weight:700;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${defPrinter ? defPrinter.name : "Android System Print (Belum ada profil Wi-Fi)"}</div>
              <div style="font-size:11.5px;color:var(--text-muted);">${defPrinter ? `${defPrinter.brand} • ${defPrinter.connection} • ${defPrinter.address}` : "Klik Scan Wi-Fi untuk menyambung printer otomatis"}</div>
            </div>
          </div>
          <div class="btn-row" style="gap:6px;">
            ${st.printers.length > 1 ? `
              <select class="select" id="pcQuickPrinter" style="width:auto;min-width:150px;padding:6px 10px;font-size:12px;">
                ${st.printers.map((p) => `<option value="${p.id}" ${defPrinter && p.id === defPrinter.id ? "selected" : ""}>${p.name}</option>`).join("")}
              </select>
            ` : ""}
            <button class="btn btn-outline btn-sm" id="pcScanWifiBtn">Pilih Printer</button>
          </div>
        </div>

        <div class="chip-row" id="pcModeChips">
          <button class="chip ${localState.mode === "image" ? "active" : ""}" data-mode="image">Print Gambar / KTP</button>
          <button class="chip ${localState.mode === "pdf" ? "active" : ""}" data-mode="pdf">Print PDF</button>
          <button class="chip ${localState.mode === "word" ? "active" : ""}" data-mode="word">Print Word / Teks</button>
          <button class="chip ${localState.mode === "web" ? "active" : ""}" data-mode="web">Print Halaman Web</button>
        </div>

        <div class="grid-2">
          <!-- LEFT: SOURCE & OPTIONS -->
          <div>
            <div class="card">
              <div class="card-header">
                <h3 class="card-title">Sumber Dokumen (Multi-File)</h3>
                <button class="btn btn-danger-soft btn-sm" id="pcClearFiles">Reset</button>
              </div>

              ${renderSourceControls()}

              <div id="pcFileList" style="margin-top:10px;">
                ${renderFileList()}
              </div>
            </div>

            <div class="card">
              <h3 class="card-title" style="margin-bottom:10px;">Pengaturan Cetak</h3>

              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label">Ukuran Kertas</label>
                  <select class="select" id="pcPaper">
                    ${Object.entries(PrintDitPDF.PAPER_SIZES).map(([k, v]) => `<option value="${k}" ${localState.paperSize === k ? "selected" : ""}>${v.label}</option>`).join("")}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Orientasi</label>
                  <select class="select" id="pcOrient">
                    <option value="portrait" ${localState.orientation === "portrait" ? "selected" : ""}>Portrait (Tegak)</option>
                    <option value="landscape" ${localState.orientation === "landscape" ? "selected" : ""}>Landscape (Tidur)</option>
                  </select>
                </div>
              </div>

              ${localState.mode === "image" ? `
                <div class="form-group">
                  <label class="form-label">Ukuran Cetak Gambar (Presisi cm)</label>
                  <select class="select" id="pcPresetSize">
                    <option value="full" ${localState.presetSize === "full" ? "selected" : ""}>Penuh 1 Halaman (Fit)</option>
                    <option value="custom" ${localState.presetSize === "custom" ? "selected" : ""}>Atur Sendiri / Sesuka Hati (cm)</option>
                    <option value="ktp" ${localState.presetSize === "ktp" ? "selected" : ""}>KTP / SIM / Kartu (8.56 × 5.4 cm)</option>
                    <option value="pas3x4" ${localState.presetSize === "pas3x4" ? "selected" : ""}>Pas Foto 3 × 4 cm</option>
                    <option value="pas4x6" ${localState.presetSize === "pas4x6" ? "selected" : ""}>Pas Foto 4 × 6 cm</option>
                    <option value="4r" ${localState.presetSize === "4r" ? "selected" : ""}>Foto 4R (10.2 × 15.2 cm)</option>
                  </select>
                </div>
                ${localState.presetSize === "custom" ? renderCustomSizeControls() : ""}
              ` : ""}

              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label">Mode Warna</label>
                  <select class="select" id="pcColor">
                    <option value="color" ${localState.colorMode === "color" ? "selected" : ""}>Color (Berwarna)</option>
                    <option value="grayscale" ${localState.colorMode === "grayscale" ? "selected" : ""}>Grayscale (Hitam Putih)</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Kualitas Cetak</label>
                  <select class="select" id="pcQuality">
                    <option value="draft" ${localState.quality === "draft" ? "selected" : ""}>Draft (Hemat Tinta)</option>
                    <option value="normal" ${localState.quality === "normal" ? "selected" : ""}>Normal</option>
                    <option value="high" ${localState.quality === "high" ? "selected" : ""}>High (Tajam / Foto)</option>
                  </select>
                </div>
              </div>

              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label">Halaman Tertentu (cth: all / 1-2)</label>
                  <input class="input" id="pcPages" value="${localState.pageRange}" placeholder="all atau 1-3" />
                </div>
                <div class="form-group">
                  <label class="form-label">Jumlah Salinan (Copies)</label>
                  <input class="input" type="number" min="1" max="99" id="pcCopies" value="${localState.copies}" />
                </div>
              </div>

              <div class="form-group">
                <label class="form-label" id="pcMarginLbl">Margin Kertas: ${localState.marginMm} mm</label>
                <input type="range" min="0" max="25" id="pcMargin" value="${localState.marginMm}" />
              </div>

              <div class="toggle-item">
                <div>
                  <div style="font-weight:600;">Print Bolak-Balik (Duplex)</div>
                  <div style="font-size:11.5px;color:var(--text-muted);">Mengatur panduan cetak 2 sisi (dukungan otomatis mengikuti printer)</div>
                </div>
                <input type="checkbox" id="pcDuplex" ${localState.duplex ? "checked" : ""} />
              </div>
            </div>
          </div>

          <!-- RIGHT: LIVE PRINT PREVIEW & ACTIONS -->
          <div>
            <div class="card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Print Preview</h3>
                  <p class="card-sub" id="pcPreviewMeta">${localState.paperSize} • ${localState.orientation} • ${localState.colorMode}</p>
                </div>
                <span class="badge badge-brand" id="pcCopiesBadge">${localState.copies}x Salinan</span>
              </div>
              <div class="preview-stage">
                <canvas id="pcPreviewCanvas" width="520" height="735"></canvas>
              </div>

              <div class="btn-row" style="margin-top:14px;flex-wrap:wrap;">
                <button class="btn btn-primary" style="flex:1.2;" id="pcBtnPrintNow">${PrintDitIcons.print}<span>Print Sekarang</span></button>
                <button class="btn btn-outline" style="flex:1;" id="pcBtnSharePrint">Kirim ke HP Smart / PDF</button>
              </div>
              <div class="btn-row" style="margin-top:8px;">
                <button class="btn btn-secondary" style="flex:1;" id="pcBtnExportPdf">Unduh PDF (1:1)</button>
                <button class="btn btn-secondary" style="flex:1;" id="pcBtnSaveDoc">Simpan Dokumen</button>
              </div>
            </div>
          </div>
        </div>
      `;

      bindEvents(container);
      drawPreview(container);
    }
  };

  function renderSourceControls() {
    if (localState.mode === "image") {
      return `
        <div class="btn-row" style="gap:8px;flex-wrap:wrap;">
          <label class="btn btn-primary file-pick-wrap" style="flex:1.3;" id="pcPickBtn">
            <span>🖼️ Pilih Foto dari Galeri</span>
            <input type="file" id="pcFileInput" accept="image/*" multiple class="file-pick-input" />
          </label>
          <label class="btn btn-outline file-pick-wrap" style="flex:1;" id="pcCamBtn">
            <span>📷 Kamera</span>
            <input type="file" id="pcCamInput" accept="image/*" capture="environment" class="file-pick-input" />
          </label>
        </div>
        <p class="card-sub" style="margin-top:6px;">Ketuk Galeri atau Kamera untuk langsung memilih foto. Setiap gambar bisa diatur ukuran cm &amp; jumlah salinannya.</p>
      `;
    }
    if (localState.mode === "pdf") {
      return `
        <label class="btn btn-primary btn-block file-pick-wrap" id="pcPickBtn">
          <span>📄 + Pilih File PDF (Bisa Banyak)</span>
          <input type="file" id="pcFileInput" accept="application/pdf,.pdf" multiple class="file-pick-input" />
        </label>
        <p class="card-sub" style="margin-top:6px;">File PDF akan dibuka lewat layanan Print perangkat agar tata letak asli terjaga.</p>
      `;
    }
    if (localState.mode === "word") {
      return `
        <label class="btn btn-secondary btn-block file-pick-wrap" id="pcPickBtn" style="margin-bottom:8px;">
          <span>📝 + Muat File Teks / Dokumen (.txt, .md, .docx)</span>
          <input type="file" id="pcFileInput" accept=".txt,.doc,.docx,.md,.html" multiple class="file-pick-input" />
        </label>
        <textarea class="textarea" id="pcWordText" placeholder="Atau ketik / tempel isi dokumen Word di sini untuk langsung dicetak...">${localState.files[0]?.text || ""}</textarea>
      `;
    }
    return `
      <div class="form-group">
        <label class="form-label">URL Halaman Web atau Tempel Konten Web</label>
        <input class="input" id="pcWebUrl" value="${localState.webUrl}" placeholder="https://contoh.com" />
      </div>
      <div class="form-group">
        <label class="form-label">Teks / HTML Halaman Web</label>
        <textarea class="textarea" id="pcWebHtml" placeholder="Tempel teks/HTML artikel web di sini untuk pratinjau & cetak bersih...">${localState.webHtml}</textarea>
      </div>
    `;
  }

  function renderFileList() {
    if (!localState.files.length) {
      return `<div class="empty-state" style="padding:16px;"><p class="empty-desc" style="margin:0;">Belum ada file dipilih.</p></div>`;
    }
    return localState.files.map((f, idx) => `
      <div class="toggle-item">
        <div style="min-width:0;flex:1;">
          <div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${idx + 1}. ${f.name}</div>
          <div style="font-size:11px;color:var(--text-muted);">${f.type.toUpperCase()}</div>
        </div>
        ${f.type === "image" ? `
          <div class="btn-row" style="gap:4px;">
            <button class="btn btn-secondary btn-sm" data-dec="${f.id}">−</button>
            <input type="number" min="1" max="50" value="${f.copies || 1}" data-cnt="${f.id}" class="input" style="width:54px;padding:4px 6px;text-align:center;" />
            <button class="btn btn-secondary btn-sm" data-inc="${f.id}">+</button>
          </div>
        ` : ""}
        <button class="btn btn-danger-soft btn-sm" data-del="${f.id}">✕</button>
      </div>
    `).join("");
  }

  function bindEvents(container) {
    const quickPr = container.querySelector("#pcQuickPrinter");
    if (quickPr) {
      quickPr.addEventListener("change", () => {
        PrintDitPrinter.setDefaultPrinter(quickPr.value);
        PrintDitApp.toast("Printer aktif diubah");
        PrintDitPages.printCenter.render(container);
      });
    }
    const scanBtn = container.querySelector("#pcScanWifiBtn");
    if (scanBtn) {
      scanBtn.addEventListener("click", () => PrintDitApp.navigate("printers"));
    }

    container.querySelectorAll("#pcModeChips .chip").forEach((ch) => {
      ch.addEventListener("click", () => {
        localState.mode = ch.dataset.mode;
        PrintDitPages.printCenter.render(container);
      });
    });

    const fileInput = container.querySelector("#pcFileInput");
    if (fileInput) {
      fileInput.addEventListener("change", (e) => {
        handleFiles(e.target.files, container);
        e.target.value = "";
      });
    }
    const camInput = container.querySelector("#pcCamInput");
    if (camInput) {
      camInput.addEventListener("change", (e) => {
        handleFiles(e.target.files, container);
        e.target.value = "";
      });
    }

    container.querySelector("#pcClearFiles").addEventListener("click", () => {
      localState.files = [];
      localState.webHtml = "";
      PrintDitPages.printCenter.render(container);
    });

    const wordArea = container.querySelector("#pcWordText");
    if (wordArea) {
      wordArea.addEventListener("input", () => {
        if (!localState.files.length) {
          localState.files.push({ id: PrintDitStore.uid("f"), name: "Dokumen_Word.txt", type: "word", text: wordArea.value, copies: 1 });
        } else {
          localState.files[0].text = wordArea.value;
        }
        drawPreview(container);
      });
    }

    const webUrl = container.querySelector("#pcWebUrl");
    const webHtml = container.querySelector("#pcWebHtml");
    if (webUrl) webUrl.addEventListener("input", () => { localState.webUrl = webUrl.value; drawPreview(container); });
    if (webHtml) webHtml.addEventListener("input", () => { localState.webHtml = webHtml.value; drawPreview(container); });

    container.querySelectorAll("[data-del]").forEach((b) => {
      b.addEventListener("click", () => {
        localState.files = localState.files.filter((f) => f.id !== b.dataset.del);
        PrintDitPages.printCenter.render(container);
      });
    });
    container.querySelectorAll("[data-inc]").forEach((b) => {
      b.addEventListener("click", () => {
        const f = localState.files.find((x) => x.id === b.dataset.inc);
        if (f) { f.copies = Math.min(50, (f.copies || 1) + 1); PrintDitPages.printCenter.render(container); }
      });
    });
    container.querySelectorAll("[data-dec]").forEach((b) => {
      b.addEventListener("click", () => {
        const f = localState.files.find((x) => x.id === b.dataset.dec);
        if (f) { f.copies = Math.max(1, (f.copies || 1) - 1); PrintDitPages.printCenter.render(container); }
      });
    });
    container.querySelectorAll("[data-cnt]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const f = localState.files.find((x) => x.id === inp.dataset.cnt);
        if (f) { f.copies = Math.max(1, Math.min(50, parseInt(inp.value, 10) || 1)); drawPreview(container); }
      });
    });

    const bindSel = (id, key, rerender = false) => {
      const el = container.querySelector(id);
      if (!el) return;
      el.addEventListener("change", () => {
        localState[key] = el.type === "checkbox" ? el.checked : (el.type === "number" ? Math.max(1, parseInt(el.value, 10) || 1) : el.value);
        if (rerender) PrintDitPages.printCenter.render(container);
        else drawPreview(container);
      });
    };
    bindSel("#pcPaper", "paperSize", true);
    bindSel("#pcOrient", "orientation", true);
    bindSel("#pcPresetSize", "presetSize", true);
    bindSel("#pcColor", "colorMode");
    bindSel("#pcQuality", "quality");
    bindSel("#pcDuplex", "duplex");

    const pagesEl = container.querySelector("#pcPages");
    if (pagesEl) pagesEl.addEventListener("input", () => { localState.pageRange = pagesEl.value; drawPreview(container); });

    const copiesEl = container.querySelector("#pcCopies");
    if (copiesEl) {
      copiesEl.addEventListener("input", () => {
        localState.copies = Math.max(1, Math.min(99, parseInt(copiesEl.value, 10) || 1));
        const b = container.querySelector("#pcCopiesBadge");
        if (b) b.textContent = `${localState.copies}x Salinan`;
      });
    }

    bindCustomSizeEvents(container);

    const marginRange = container.querySelector("#pcMargin");
    marginRange.addEventListener("input", () => {
      localState.marginMm = parseInt(marginRange.value, 10);
      container.querySelector("#pcMarginLbl").textContent = `Margin Kertas: ${localState.marginMm} mm`;
      drawPreview(container);
    });

    container.querySelector("#pcBtnPrintNow").addEventListener("click", () => executePrint(container));
    container.querySelector("#pcBtnSharePrint").addEventListener("click", () => shareToPrinterApp());
    container.querySelector("#pcBtnExportPdf").addEventListener("click", () => exportPdf(container));
    container.querySelector("#pcBtnSaveDoc").addEventListener("click", () => saveToDocuments(container));
  }

  function handleFiles(fileList, container) {
    const arr = Array.from(fileList || []);
    if (!arr.length) return;
    let done = 0;
    arr.forEach((file) => {
      const reader = new FileReader();
      if (localState.mode === "image") {
        reader.onload = (ev) => {
          const img = new Image();
          img.onload = () => {
            localState.files.push({ id: PrintDitStore.uid("f"), name: file.name, type: "image", dataUrl: ev.target.result, img, copies: 1 });
            if (++done === arr.length) PrintDitPages.printCenter.render(container);
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      } else if (localState.mode === "pdf") {
        reader.onload = (ev) => {
          localState.files.push({ id: PrintDitStore.uid("f"), name: file.name, type: "pdf", dataUrl: ev.target.result, copies: 1 });
          if (++done === arr.length) PrintDitPages.printCenter.render(container);
        };
        reader.readAsDataURL(file);
      } else {
        reader.onload = (ev) => {
          localState.files.push({ id: PrintDitStore.uid("f"), name: file.name, type: "word", text: ev.target.result, copies: 1 });
          if (++done === arr.length) PrintDitPages.printCenter.render(container);
        };
        reader.readAsText(file);
      }
    });
  }

  function renderCustomSizeControls() {
    const dims = getPaperDims();
    const maxW = Math.max(2, +(dims.w - (localState.marginMm * 2) / 10).toFixed(1));
    const maxH = Math.max(2, +(dims.h - (localState.marginMm * 2) / 10).toFixed(1));
    const curW = Math.min(maxW, Math.max(1, +(Number(localState.customW) || 10).toFixed(1)));
    const curH = Math.min(maxH, Math.max(1, +(Number(localState.customH) || 10).toFixed(1)));
    localState.customW = curW;
    localState.customH = curH;

    return `
      <div style="border:1px solid var(--border);border-radius:12px;padding:12px;margin-bottom:12px;background:var(--bg-subtle);">
        <div class="grid-2" style="gap:10px;">
          <div class="form-group" style="margin-bottom:6px;">
            <label class="form-label" style="display:flex;justify-content:space-between;">
              <span>Lebar (cm)</span><strong id="pcCustWVal">${curW} cm</strong>
            </label>
            <input type="range" id="pcCustWRange" min="1" max="${maxW}" step="0.1" value="${curW}" />
            <input class="input" type="number" id="pcCustWNum" min="1" max="${maxW}" step="0.1" value="${curW}" style="margin-top:6px;padding:6px 10px;" />
          </div>
          <div class="form-group" style="margin-bottom:6px;">
            <label class="form-label" style="display:flex;justify-content:space-between;">
              <span>Tinggi (cm)</span><strong id="pcCustHVal">${curH} cm</strong>
            </label>
            <input type="range" id="pcCustHRange" min="1" max="${maxH}" step="0.1" value="${curH}" />
            <input class="input" type="number" id="pcCustHNum" min="1" max="${maxH}" step="0.1" value="${curH}" style="margin-top:6px;padding:6px 10px;" />
          </div>
        </div>
        <div class="grid-2" style="gap:10px;align-items:center;margin-top:4px;">
          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:600;cursor:pointer;">
            <input type="checkbox" id="pcCustLock" ${localState.customLockRatio ? "checked" : ""} />
            Kunci Rasio Asli
          </label>
          <select class="select" id="pcCustFit" style="padding:6px 10px;font-size:12.5px;">
            <option value="contain" ${localState.customFit === "contain" ? "selected" : ""}>Utuh (Tanpa Potong)</option>
            <option value="cover" ${localState.customFit === "cover" ? "selected" : ""}>Penuh Kotak (Crop Rapi)</option>
            <option value="stretch" ${localState.customFit === "stretch" ? "selected" : ""}>Tarik Bebas (Stretch)</option>
          </select>
        </div>
      </div>
    `;
  }

  function bindCustomSizeEvents(container) {
    const wRange = container.querySelector("#pcCustWRange");
    const wNum = container.querySelector("#pcCustWNum");
    const hRange = container.querySelector("#pcCustHRange");
    const hNum = container.querySelector("#pcCustHNum");
    const wVal = container.querySelector("#pcCustWVal");
    const hVal = container.querySelector("#pcCustHVal");
    const lockChk = container.querySelector("#pcCustLock");
    const fitSel = container.querySelector("#pcCustFit");
    if (!wRange || !hRange) return;

    const getRatio = () => {
      const firstImg = localState.files.find((f) => f.img && f.img.naturalWidth && f.img.naturalHeight);
      if (firstImg) return firstImg.img.naturalWidth / firstImg.img.naturalHeight;
      return (localState.customW || 10) / (localState.customH || 10);
    };

    const maxW = parseFloat(wRange.max) || 21;
    const maxH = parseFloat(hRange.max) || 29.7;

    const syncUI = () => {
      wRange.value = localState.customW;
      wNum.value = localState.customW;
      hRange.value = localState.customH;
      hNum.value = localState.customH;
      if (wVal) wVal.textContent = `${localState.customW} cm`;
      if (hVal) hVal.textContent = `${localState.customH} cm`;
      drawPreview(container);
    };

    const setW = (raw) => {
      const v = Math.min(maxW, Math.max(1, +(parseFloat(raw) || 1).toFixed(1)));
      localState.customW = v;
      if (localState.customLockRatio) {
        const r = getRatio();
        localState.customH = Math.min(maxH, Math.max(1, +(v / r).toFixed(1)));
      }
      syncUI();
    };

    const setH = (raw) => {
      const v = Math.min(maxH, Math.max(1, +(parseFloat(raw) || 1).toFixed(1)));
      localState.customH = v;
      if (localState.customLockRatio) {
        const r = getRatio();
        localState.customW = Math.min(maxW, Math.max(1, +(v * r).toFixed(1)));
      }
      syncUI();
    };

    wRange.addEventListener("input", () => setW(wRange.value));
    wNum.addEventListener("input", () => setW(wNum.value));
    hRange.addEventListener("input", () => setH(hRange.value));
    hNum.addEventListener("input", () => setH(hNum.value));
    if (lockChk) lockChk.addEventListener("change", () => { localState.customLockRatio = lockChk.checked; });
    if (fitSel) fitSel.addEventListener("change", () => { localState.customFit = fitSel.value; drawPreview(container); });
  }

  function getPaperDims() {
    const p = PrintDitPDF.PAPER_SIZES[localState.paperSize] || PrintDitPDF.PAPER_SIZES.A4;
    return localState.orientation === "landscape" ? { w: p.h, h: p.w } : { w: p.w, h: p.h };
  }

  function renderSheetCanvas(pxPerCm) {
    const dims = getPaperDims();
    const c = document.createElement("canvas");
    c.width = Math.round(dims.w * pxPerCm);
    c.height = Math.round(dims.h * pxPerCm);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, c.width, c.height);

    const marginPx = (localState.marginMm / 10) * pxPerCm;
    const usableW = Math.max(20, c.width - 2 * marginPx);
    const usableH = Math.max(20, c.height - 2 * marginPx);

    if (localState.colorMode === "grayscale") {
      ctx.filter = "grayscale(100%)";
    }

    if (localState.mode === "image") {
      const expanded = [];
      localState.files.filter((f) => f.img).forEach((f) => {
        for (let i = 0; i < (f.copies || 1); i++) expanded.push(f);
      });
      if (!expanded.length) {
        ctx.fillStyle = "#94A3B8";
        ctx.font = `600 ${Math.round(pxPerCm * 0.6)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText("Pilih gambar untuk melihat Print Preview", c.width / 2, c.height / 2);
        return c;
      }

      if (localState.presetSize === "full" && expanded.length === 1) {
        const img = expanded[0].img;
        const scale = Math.min(usableW / img.naturalWidth, usableH / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        ctx.drawImage(img, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
      } else {
        const sizeMap = {
          ktp: [8.56, 5.4],
          pas3x4: [3.0, 4.0],
          pas4x6: [4.0, 6.0],
          "4r": [10.2, 15.2],
          full: [9.0, 12.0],
          custom: [Math.max(1, Number(localState.customW) || 10), Math.max(1, Number(localState.customH) || 10)]
        };
        const [rawW, rawH] = sizeMap[localState.presetSize] || [8.56, 5.4];
        const iwCm = Math.min(rawW, dims.w - (localState.marginMm * 2) / 10);
        const ihCm = Math.min(rawH, dims.h - (localState.marginMm * 2) / 10);
        const iw = Math.max(12, iwCm * pxPerCm);
        const ih = Math.max(12, ihCm * pxPerCm);
        const gap = 0.4 * pxPerCm;
        const cols = Math.max(1, Math.floor((usableW + gap) / (iw + gap)));
        const startX = (c.width - (cols * iw + (cols - 1) * gap)) / 2;
        const fitMode = localState.presetSize === "custom" ? localState.customFit : "cover";

        expanded.forEach((f, idx) => {
          const col = idx % cols;
          const row = Math.floor(idx / cols);
          const x = startX + col * (iw + gap);
          const y = marginPx + row * (ih + gap);
          if (y + ih > c.height - marginPx + 2) return;
          ctx.save();
          ctx.beginPath();
          ctx.rect(x, y, iw, ih);
          ctx.clip();
          if (fitMode === "stretch") {
            ctx.drawImage(f.img, x, y, iw, ih);
          } else {
            const scale = fitMode === "contain"
              ? Math.min(iw / f.img.naturalWidth, ih / f.img.naturalHeight)
              : Math.max(iw / f.img.naturalWidth, ih / f.img.naturalHeight);
            const dw = f.img.naturalWidth * scale;
            const dh = f.img.naturalHeight * scale;
            ctx.drawImage(f.img, x + (iw - dw) / 2, y + (ih - dh) / 2, dw, dh);
          }
          ctx.restore();
          ctx.save();
          ctx.filter = "none";
          ctx.strokeStyle = "#94A3B8";
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(x, y, iw, ih);
          ctx.restore();
        });
      }
    } else if (localState.mode === "pdf") {
      ctx.fillStyle = "#1E293B";
      ctx.font = `700 ${Math.round(pxPerCm * 0.65)}px sans-serif`;
      ctx.fillText("Pratinjau Antrean PDF", marginPx, marginPx + pxPerCm);
      ctx.font = `${Math.round(pxPerCm * 0.48)}px sans-serif`;
      ctx.fillStyle = "#475569";
      if (!localState.files.length) {
        ctx.fillText("Belum ada file PDF dipilih.", marginPx, marginPx + pxPerCm * 2);
      } else {
        localState.files.forEach((f, i) => {
          ctx.fillText(`${i + 1}. ${f.name} (Hal: ${localState.pageRange})`, marginPx, marginPx + pxPerCm * (2 + i * 0.85));
        });
      }
    } else {
      const content = localState.mode === "web"
        ? `${localState.webUrl ? "URL: " + localState.webUrl + "\n\n" : ""}${localState.webHtml || "Tempel konten halaman web untuk melihat pratinjau."}`
        : (localState.files.map((f) => f.text).join("\n\n") || "Ketik atau muat dokumen Word/teks untuk pratinjau.");
      ctx.fillStyle = "#111827";
      const fontSize = Math.round(pxPerCm * 0.44);
      ctx.font = `${fontSize}px sans-serif`;
      wrapCanvasText(ctx, content, marginPx, marginPx + fontSize, usableW, fontSize * 1.45, c.height - marginPx);
    }
    return c;
  }

  function wrapCanvasText(ctx, text, x, y, maxW, lineH, maxY) {
    const paragraphs = String(text).split(/\r?\n/);
    let curY = y;
    for (const para of paragraphs) {
      const words = para.split(" ");
      let line = "";
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxW && line) {
          ctx.fillText(line, x, curY);
          line = word;
          curY += lineH;
          if (curY > maxY) return;
        } else {
          line = test;
        }
      }
      ctx.fillText(line, x, curY);
      curY += lineH;
      if (curY > maxY) return;
    }
  }

  function drawPreview(container) {
    const target = container.querySelector("#pcPreviewCanvas");
    const meta = container.querySelector("#pcPreviewMeta");
    if (!target) return;
    const dims = getPaperDims();
    const pxPerCm = 620 / Math.max(dims.w, dims.h);
    const rendered = renderSheetCanvas(pxPerCm);
    target.width = rendered.width;
    target.height = rendered.height;
    target.getContext("2d").drawImage(rendered, 0, 0);
    if (meta) meta.textContent = `${localState.paperSize} (${dims.w}×${dims.h} cm) • ${localState.orientation} • ${localState.colorMode}`;
  }

  function executePrint() {
    const dims = getPaperDims();
    const dpiScale = localState.quality === "high" ? 90 : (localState.quality === "normal" ? 72 : 55);
    const canvas = renderSheetCanvas(dpiScale);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.94);
    const docName = localState.files[0]?.name || (localState.mode === "web" ? (localState.webUrl || "Halaman_Web") : "Dokumen_PrintDit");
    const html = `
      <style>@media print { @page { size: ${dims.w}cm ${dims.h}cm; margin: 0; } }</style>
      <img class="print-page-img" src="${dataUrl}" style="width:${dims.w}cm;height:${dims.h}cm;" />
    `;
    const pdfBlob = PrintDitPDF.createPdfFromCanvases([canvas], dims.w, dims.h);
    const defP = PrintDitPrinter.getDefaultPrinter();
    PrintDitPrinter.enqueueJob({
      printerId: defP ? defP.id : "",
      docName,
      pages: 1,
      copies: localState.copies,
      paperSize: localState.paperSize,
      colorMode: localState.colorMode,
      printElementHtml: html,
      pdfBlob,
      previewDataUrl: dataUrl
    }, true);
    PrintDitApp.toast("Membuka Layanan Cetak / Kirim ke Printer...");
  }

  async function shareToPrinterApp() {
    const dims = getPaperDims();
    const canvas = renderSheetCanvas(86.6);
    const docName = localState.files[0]?.name || `PrintDit_${localState.paperSize}_${Date.now()}`;
    const blob = PrintDitPDF.createPdfFromCanvases([canvas], dims.w, dims.h);
    const shared = await PrintDitPrinter.shareOrPrintPdf(blob, `${docName}.pdf`, docName);
    PrintDitApp.toast(shared ? "Pilih HP Smart / Aplikasi Printer di menu Android" : "PDF siap — buka file PDF lalu pilih Cetak");
  }

  function exportPdf() {
    const dims = getPaperDims();
    const canvas = renderSheetCanvas(86.6);
    const blob = PrintDitPDF.createPdfFromCanvases([canvas], dims.w, dims.h);
    PrintDitPDF.downloadBlob(blob, `PrintDit_${localState.paperSize}_${Date.now()}.pdf`);
    PrintDitApp.toast("PDF 1:1 cm berhasil diunduh");
  }

  function saveToDocuments() {
    const canvas = renderSheetCanvas(65);
    const name = localState.files[0]?.name || `PrintDit_${localState.mode}_${new Date().toLocaleTimeString("id-ID").replace(/:/g, "")}.png`;
    PrintDitStore.addDocument({
      name,
      type: localState.mode === "word" ? "text" : "image",
      folder: "Umum",
      dataUrl: canvas.toDataURL("image/jpeg", 0.82),
      textContent: localState.files[0]?.text || localState.webHtml || "",
      sizeBytes: 42000
    });
    PrintDitApp.toast("Disimpan ke Document Manager");
  }
})(window);
