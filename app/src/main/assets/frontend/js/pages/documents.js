(function (global) {
  "use strict";

  global.PrintDitPages = global.PrintDitPages || {};

  const docState = {
    filter: "all", // all, recent, favorites
    folder: "Semua",
    search: ""
  };

  global.PrintDitPages.documents = {
    render(container) {
      const st = PrintDitStore.get();
      let list = [...st.documents];
      if (docState.filter === "favorites") list = list.filter((d) => d.favorite);
      if (docState.filter === "recent") list = list.slice(0, 10);
      if (docState.folder !== "Semua") list = list.filter((d) => d.folder === docState.folder);
      if (docState.search.trim()) {
        const q = docState.search.trim().toLowerCase();
        list = list.filter((d) => d.name.toLowerCase().includes(q));
      }

      container.innerHTML = `
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">File &amp; Folder Manager</h3>
            <div class="btn-row">
              <label class="btn btn-primary btn-sm file-pick-wrap" id="dmBtnUpload">
                <span>+ Unggah File</span>
                <input type="file" id="dmUploadInput" accept="image/*,.pdf,.txt,.md" multiple class="file-pick-input" />
              </label>
              <button class="btn btn-secondary btn-sm" id="dmBtnNewFolder">+ Folder Baru</button>
            </div>
          </div>

          <div class="chip-row" id="dmFilterChips">
            <button class="chip ${docState.filter === "all" ? "active" : ""}" data-f="all">Semua File (${st.documents.length})</button>
            <button class="chip ${docState.filter === "recent" ? "active" : ""}" data-f="recent">Recent Documents</button>
            <button class="chip ${docState.filter === "favorites" ? "active" : ""}" data-f="favorites">★ Favorites</button>
          </div>

          <div class="grid-2" style="margin-bottom:12px;">
            <input class="input" id="dmSearch" value="${docState.search}" placeholder="Cari nama dokumen..." />
            <select class="select" id="dmFolderSel">
              <option value="Semua" ${docState.folder === "Semua" ? "selected" : ""}>Semua Folder</option>
              ${st.folders.map((fl) => `<option value="${fl}" ${docState.folder === fl ? "selected" : ""}>📁 ${fl}</option>`).join("")}
            </select>
          </div>

          ${
            list.length
              ? `<div class="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Dokumen</th>
                        <th>Folder</th>
                        <th>Tipe</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${list.map((d) => `
                        <tr>
                          <td>
                            <div style="font-weight:700;">${d.favorite ? "★ " : ""}${d.name}</div>
                            <div style="font-size:11px;color:var(--text-muted);">${new Date(d.createdAt).toLocaleString("id-ID")}</div>
                          </td>
                          <td><span class="badge badge-muted">${d.folder}</span></td>
                          <td><span class="badge badge-brand">${d.type.toUpperCase()}</span></td>
                          <td>
                            <div class="btn-row" style="gap:5px;">
                              <button class="btn btn-secondary btn-sm" data-prev="${d.id}">Preview</button>
                              <button class="btn btn-primary btn-sm" data-print="${d.id}">Cetak</button>
                              <button class="btn btn-secondary btn-sm" data-fav="${d.id}">${d.favorite ? "★" : "☆"}</button>
                              <button class="btn btn-secondary btn-sm" data-ren="${d.id}">Rename</button>
                              <button class="btn btn-secondary btn-sm" data-share="${d.id}">Share</button>
                              <button class="btn btn-outline btn-sm" data-exp="${d.id}">Export</button>
                              <button class="btn btn-danger-soft btn-sm" data-del="${d.id}">✕</button>
                            </div>
                          </td>
                        </tr>
                      `).join("")}
                    </tbody>
                  </table>
                </div>`
              : `<div class="empty-state">
                  <div class="empty-icon">📂</div>
                  <p class="empty-title">Belum Ada Dokumen</p>
                  <p class="empty-desc" style="margin:0;">Unggah file atau simpan hasil dari Print Center, Scanner, maupun Image Editor.</p>
                </div>`
          }
        </div>
      `;

      const upInp = container.querySelector("#dmUploadInput");
      upInp.addEventListener("change", (e) => {
        const files = Array.from(e.target.files || []);
        e.target.value = "";
        let done = 0;
        files.forEach((file) => {
          const r = new FileReader();
          const isImg = file.type.startsWith("image/");
          const isPdf = file.type === "application/pdf";
          r.onload = (ev) => {
            PrintDitStore.addDocument({
              name: file.name,
              type: isImg ? "image" : (isPdf ? "pdf" : "text"),
              folder: docState.folder === "Semua" ? "Umum" : docState.folder,
              sizeBytes: file.size,
              dataUrl: (isImg || isPdf) ? ev.target.result : "",
              textContent: (!isImg && !isPdf) ? ev.target.result : ""
            });
            if (++done === files.length) {
              PrintDitApp.toast(`${done} file diunggah`);
              PrintDitPages.documents.render(container);
            }
          };
          if (isImg || isPdf) r.readAsDataURL(file);
          else r.readAsText(file);
        });
      });

      container.querySelector("#dmBtnNewFolder").addEventListener("click", () => {
        PrintDitApp.openModal(
          "Buat Folder Baru",
          `<div class="form-group"><label class="form-label">Nama Folder</label><input class="input" id="newFolderName" placeholder="Contoh: Tugas Sekolah" /></div>`,
          `<button class="btn btn-secondary" onclick="PrintDitApp.closeModal()">Batal</button>
           <button class="btn btn-primary" id="saveFolderBtn">Buat</button>`
        );
        document.getElementById("saveFolderBtn").addEventListener("click", () => {
          const val = document.getElementById("newFolderName").value.trim();
          if (!val) return;
          if (!st.folders.includes(val)) { st.folders.push(val); PrintDitStore.save(); }
          PrintDitApp.closeModal();
          PrintDitPages.documents.render(container);
        });
      });

      container.querySelectorAll("#dmFilterChips .chip").forEach((c) => {
        c.addEventListener("click", () => { docState.filter = c.dataset.f; PrintDitPages.documents.render(container); });
      });
      container.querySelector("#dmSearch").addEventListener("input", (e) => { docState.search = e.target.value; PrintDitPages.documents.render(container); });
      container.querySelector("#dmFolderSel").addEventListener("change", (e) => { docState.folder = e.target.value; PrintDitPages.documents.render(container); });

      container.querySelectorAll("[data-prev]").forEach((b) => {
        b.addEventListener("click", () => {
          const d = st.documents.find((x) => x.id === b.dataset.prev);
          if (!d) return;
          const body = d.dataUrl && d.type !== "text"
            ? `<img src="${d.dataUrl}" style="max-width:100%;border-radius:8px;border:1px solid var(--border);" />`
            : `<pre style="white-space:pre-wrap;font-family:inherit;font-size:13px;background:var(--bg-subtle);padding:12px;border-radius:8px;">${d.textContent || "Pratinjau tidak tersedia."}</pre>`;
          PrintDitApp.openModal(`Preview: ${d.name}`, body, `<button class="btn btn-primary" onclick="PrintDitApp.closeModal()">Tutup</button>`);
        });
      });

      container.querySelectorAll("[data-print]").forEach((b) => {
        b.addEventListener("click", () => PrintDitApp.openDocInPrintCenter(b.dataset.print));
      });

      container.querySelectorAll("[data-fav]").forEach((b) => {
        b.addEventListener("click", () => {
          const d = st.documents.find((x) => x.id === b.dataset.fav);
          if (d) { d.favorite = !d.favorite; PrintDitStore.save(); PrintDitPages.documents.render(container); }
        });
      });

      container.querySelectorAll("[data-ren]").forEach((b) => {
        b.addEventListener("click", () => {
          const d = st.documents.find((x) => x.id === b.dataset.ren);
          if (!d) return;
          PrintDitApp.openModal(
            "Rename Dokumen",
            `<input class="input" id="renInput" value="${d.name}" />`,
            `<button class="btn btn-secondary" onclick="PrintDitApp.closeModal()">Batal</button>
             <button class="btn btn-primary" id="renSaveBtn">Simpan</button>`
          );
          document.getElementById("renSaveBtn").addEventListener("click", () => {
            const v = document.getElementById("renInput").value.trim();
            if (v) { d.name = v; PrintDitStore.save(); }
            PrintDitApp.closeModal();
            PrintDitPages.documents.render(container);
          });
        });
      });

      container.querySelectorAll("[data-share]").forEach((b) => {
        b.addEventListener("click", async () => {
          const d = st.documents.find((x) => x.id === b.dataset.share);
          if (!d) return;
          if (navigator.share) {
            try {
              await navigator.share({ title: d.name, text: d.textContent || `Dokumen dari PrintDit: ${d.name}` });
              return;
            } catch (_) {}
          }
          PrintDitApp.toast("Web Share tidak aktif di browser ini, gunakan tombol Export.");
        });
      });

      container.querySelectorAll("[data-exp]").forEach((b) => {
        b.addEventListener("click", () => {
          const d = st.documents.find((x) => x.id === b.dataset.exp);
          if (!d) return;
          if (d.dataUrl) {
            const a = document.createElement("a");
            a.href = d.dataUrl;
            a.download = d.name;
            a.click();
          } else {
            PrintDitPDF.downloadBlob(new Blob([d.textContent || ""], { type: "text/plain" }), d.name);
          }
          PrintDitApp.toast("Dokumen diekspor");
        });
      });

      container.querySelectorAll("[data-del]").forEach((b) => {
        b.addEventListener("click", () => {
          st.documents = st.documents.filter((x) => x.id !== b.dataset.del);
          PrintDitStore.save();
          PrintDitPages.documents.render(container);
        });
      });
    }
  };
})(window);
