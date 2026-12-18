(function (global) {
  "use strict";

  global.PrintDitPages = global.PrintDitPages || {};

  const ed = {
    img: null,
    name: "",
    rotation: 0,
    brightness: 100,
    contrast: 100,
    grayscale: false,
    filter: "none", // none, sepia, vivid, scan
    cropPct: 0,     // 0 to 25% uniform edge crop
    resizeScale: 100
  };

  global.PrintDitPages.imageEditor = {
    render(container) {
      container.innerHTML = `
        <div class="grid-2">
          <div class="card">
            <div class="card-header">
              <h3 class="card-title">Kanvas Editor</h3>
              <div>
                <label class="btn btn-primary btn-sm file-pick-wrap" id="edPickBtn">
                  <span>+ Pilih Gambar</span>
                  <input type="file" id="edFileInput" accept="image/*" class="file-pick-input" />
                </label>
              </div>
            </div>
            <div class="preview-stage">
              <canvas id="edCanvas" width="520" height="360"></canvas>
            </div>
            <div class="btn-row" style="margin-top:12px;">
              <button class="btn btn-primary" style="flex:1;" id="edToPdf">Image to PDF</button>
              <button class="btn btn-outline" id="edSaveDoc">Simpan ke Dokumen</button>
              <button class="btn btn-secondary" id="edDownload">Unduh JPG</button>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <h3 class="card-title">Alat Edit Gambar</h3>
              <button class="btn btn-danger-soft btn-sm" id="edReset">Reset</button>
            </div>

            <div class="btn-row" style="margin-bottom:12px;">
              <button class="btn btn-secondary btn-sm" id="edRotL">↺ Putar -90°</button>
              <button class="btn btn-secondary btn-sm" id="edRotR">↻ Putar +90°</button>
            </div>

            <div class="form-group">
              <label class="form-label" id="edCropLbl">Crop Tepi: ${ed.cropPct}%</label>
              <input type="range" min="0" max="25" id="edCrop" value="${ed.cropPct}" />
            </div>

            <div class="form-group">
              <label class="form-label" id="edResizeLbl">Resize Skala: ${ed.resizeScale}%</label>
              <input type="range" min="25" max="100" id="edResize" value="${ed.resizeScale}" />
            </div>

            <div class="form-group">
              <label class="form-label" id="edBrightLbl">Brightness: ${ed.brightness}%</label>
              <input type="range" min="50" max="160" id="edBright" value="${ed.brightness}" />
            </div>

            <div class="form-group">
              <label class="form-label" id="edContLbl">Contrast: ${ed.contrast}%</label>
              <input type="range" min="50" max="180" id="edCont" value="${ed.contrast}" />
            </div>

            <div class="toggle-item">
              <span>Grayscale (Hitam Putih)</span>
              <input type="checkbox" id="edGray" ${ed.grayscale ? "checked" : ""} />
            </div>

            <div class="form-group" style="margin-top:10px;">
              <label class="form-label">Filters</label>
              <div class="chip-row" id="edFilters">
                <button class="chip ${ed.filter === "none" ? "active" : ""}" data-flt="none">Normal</button>
                <button class="chip ${ed.filter === "sepia" ? "active" : ""}" data-flt="sepia">Sepia</button>
                <button class="chip ${ed.filter === "vivid" ? "active" : ""}" data-flt="vivid">Vivid</button>
                <button class="chip ${ed.filter === "scan" ? "active" : ""}" data-flt="scan">Dokumen Tajam</button>
              </div>
            </div>
          </div>
        </div>
      `;

      const inp = container.querySelector("#edFileInput");
      inp.addEventListener("change", (e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (!f) return;
        const r = new FileReader();
        r.onload = (ev) => {
          const i = new Image();
          i.onload = () => { ed.img = i; ed.name = f.name; drawEditor(container); };
          i.src = ev.target.result;
        };
        r.readAsDataURL(f);
      });

      container.querySelector("#edRotL").addEventListener("click", () => { ed.rotation = (ed.rotation + 270) % 360; drawEditor(container); });
      container.querySelector("#edRotR").addEventListener("click", () => { ed.rotation = (ed.rotation + 90) % 360; drawEditor(container); });

      const bindSlider = (id, lblId, key, prefix) => {
        const el = container.querySelector(id);
        el.addEventListener("input", () => {
          ed[key] = parseInt(el.value, 10);
          container.querySelector(lblId).textContent = `${prefix}: ${ed[key]}%`;
          drawEditor(container);
        });
      };
      bindSlider("#edCrop", "#edCropLbl", "cropPct", "Crop Tepi");
      bindSlider("#edResize", "#edResizeLbl", "resizeScale", "Resize Skala");
      bindSlider("#edBright", "#edBrightLbl", "brightness", "Brightness");
      bindSlider("#edCont", "#edContLbl", "contrast", "Contrast");

      container.querySelector("#edGray").addEventListener("change", (e) => { ed.grayscale = e.target.checked; drawEditor(container); });

      container.querySelectorAll("#edFilters .chip").forEach((c) => {
        c.addEventListener("click", () => {
          ed.filter = c.dataset.flt;
          PrintDitPages.imageEditor.render(container);
        });
      });

      container.querySelector("#edReset").addEventListener("click", () => {
        ed.rotation = 0; ed.brightness = 100; ed.contrast = 100;
        ed.grayscale = false; ed.filter = "none"; ed.cropPct = 0; ed.resizeScale = 100;
        PrintDitPages.imageEditor.render(container);
      });

      container.querySelector("#edToPdf").addEventListener("click", () => {
        if (!ed.img) return PrintDitApp.toast("Pilih gambar dulu");
        const c = renderEditedCanvas();
        const blob = PrintDitPDF.createPdfFromCanvases([c], 21.0, 29.7);
        PrintDitPDF.downloadBlob(blob, `PrintDit_Edit_${Date.now()}.pdf`);
        PrintDitApp.toast("Image to PDF berhasil diunduh");
      });

      container.querySelector("#edSaveDoc").addEventListener("click", () => {
        if (!ed.img) return PrintDitApp.toast("Pilih gambar dulu");
        const c = renderEditedCanvas();
        PrintDitStore.addDocument({
          name: `Edit_${ed.name || "Gambar.jpg"}`,
          type: "image",
          folder: "Foto & KTP",
          dataUrl: c.toDataURL("image/jpeg", 0.88)
        });
        PrintDitApp.toast("Gambar disimpan ke Document Manager");
      });

      container.querySelector("#edDownload").addEventListener("click", () => {
        if (!ed.img) return PrintDitApp.toast("Pilih gambar dulu");
        const c = renderEditedCanvas();
        c.toBlob((blob) => blob && PrintDitPDF.downloadBlob(blob, `PrintDit_Edit_${Date.now()}.jpg`), "image/jpeg", 0.92);
      });

      drawEditor(container);
    }
  };

  function buildFilterString() {
    const parts = [`brightness(${ed.brightness}%)`, `contrast(${ed.contrast}%)`];
    if (ed.grayscale) parts.push("grayscale(100%)");
    if (ed.filter === "sepia") parts.push("sepia(75%)");
    if (ed.filter === "vivid") parts.push("saturate(150%)");
    if (ed.filter === "scan") parts.push("grayscale(100%) contrast(155%) brightness(108%)");
    return parts.join(" ");
  }

  function renderEditedCanvas() {
    const img = ed.img;
    const crop = ed.cropPct / 100;
    const sx = Math.round(img.naturalWidth * crop);
    const sy = Math.round(img.naturalHeight * crop);
    const sw = Math.max(10, Math.round(img.naturalWidth * (1 - 2 * crop)));
    const sh = Math.max(10, Math.round(img.naturalHeight * (1 - 2 * crop)));

    const scale = ed.resizeScale / 100;
    const rot = ed.rotation % 360;
    const outW = Math.max(20, Math.round(((rot === 90 || rot === 270) ? sh : sw) * scale));
    const outH = Math.max(20, Math.round(((rot === 90 || rot === 270) ? sw : sh) * scale));

    const c = document.createElement("canvas");
    c.width = outW;
    c.height = outH;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, outW, outH);
    ctx.filter = buildFilterString();
    ctx.translate(outW / 2, outH / 2);
    if (rot) ctx.rotate((rot * Math.PI) / 180);
    ctx.drawImage(img, sx, sy, sw, sh, -(sw * scale) / 2, -(sh * scale) / 2, sw * scale, sh * scale);
    return c;
  }

  function drawEditor(container) {
    const target = container.querySelector("#edCanvas");
    if (!target) return;
    if (!ed.img) {
      target.width = 520; target.height = 300;
      const ctx = target.getContext("2d");
      ctx.fillStyle = "#F8FAFC";
      ctx.fillRect(0, 0, target.width, target.height);
      ctx.fillStyle = "#94A3B8";
      ctx.font = "600 15px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Pilih gambar untuk mulai mengedit", target.width / 2, target.height / 2);
      return;
    }
    const rendered = renderEditedCanvas();
    target.width = rendered.width;
    target.height = rendered.height;
    target.getContext("2d").drawImage(rendered, 0, 0);
  }
})(window);
