/**
 * DATA WORKSPACE DOCUMENTER - WORKSPACE PRO SUITE
 * 100% Offline extensions adding:
 *   1. Projects / Folders, Tags & Selective Project Export (.dqproj.json & .zip)
 *   2. Interactive Walkthrough / Presentation Mode (Stakeholder Review Mode)
 *   3. Workspace Full-Text Search with Highlighted Snippets & Regex (Ctrl+Shift+F)
 *   4. Custom PDF Branding & Cover Theme Studio (Executive / Minimal / Compact + Watermark)
 *
 * Extends window.DQD_App via Object.assign (loaded after studio-pro-features.js).
 */

(function () {
  'use strict';

  const PROJECT_COLORS = ['#5B5CE6', '#10B981', '#0EA5E9', '#F59E0B', '#EC4899', '#8B5CF6', '#334155', '#DC2626'];
  const PROJECT_ICONS = ['📁', '🚀', '🛡️', '📊', '⚙️', '🧩', '🏛️', '🗂️'];
  const BRANDING_SWATCHES = ['#5B5CE6', '#10B981', '#0EA5E9', '#334155', '#DC2626'];

  function genId(prefix) {
    return `${prefix}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
  }

  function formatEntryPath(entry) {
    if (!entry) return '';
    return [entry.catalog, entry.schema, entry.table].map(v => String(v || '').trim()).filter(Boolean).join('.');
  }

  function safeAscii(str) {
    return String(str == null ? '' : str)
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      try { a.remove(); URL.revokeObjectURL(url); } catch (e) {}
    }, 100);
  }

  function escapeRegex(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function buildSnippetHtml(text, regex, escFn) {
    const plain = String(text || '').replace(/\s+/g, ' ').trim();
    if (!plain) return '';
    regex.lastIndex = 0;
    const m = regex.exec(plain);
    if (!m) return escFn(plain.slice(0, 110));
    const start = Math.max(0, m.index - 42);
    const end = Math.min(plain.length, m.index + Math.max(1, m[0].length) + 48);
    const prefix = start > 0 ? '…' : '';
    const suffix = end < plain.length ? '…' : '';
    const slice = plain.slice(start, end);

    const localRe = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : regex.flags + 'g');
    let out = '';
    let last = 0;
    let match;
    let guard = 0;
    while ((match = localRe.exec(slice)) !== null && guard++ < 25) {
      out += escFn(slice.slice(last, match.index));
      const matchedTxt = match[0];
      if (!matchedTxt) {
        localRe.lastIndex++;
        continue;
      }
      out += `<mark class="deep-search-hl">${escFn(matchedTxt)}</mark>`;
      last = match.index + matchedTxt.length;
    }
    out += escFn(slice.slice(last));
    return prefix + out + suffix;
  }

  const WorkspaceProSuite = {

    // ====================================================================
    // 1. PROJECTS / FOLDERS, TAGS & SELECTIVE PROJECT EXPORT
    // ====================================================================

    getProjectById(projectId) {
      if (!projectId) return null;
      return (this.projects || []).find(p => p.id === projectId) || null;
    },

    getDocumentsInProject(projectId) {
      if (!projectId) return [];
      return (this.documents || []).filter(d => d.projectId === projectId);
    },

    getAllUniqueTags() {
      const set = new Set();
      (this.documents || []).forEach(d => {
        if (Array.isArray(d.tags)) {
          d.tags.forEach(t => {
            const clean = String(t || '').trim();
            if (clean) set.add(clean);
          });
        }
      });
      return Array.from(set).sort((a, b) => a.localeCompare(b));
    },

    normalizeDocTags(raw) {
      const list = Array.isArray(raw) ? raw : String(raw || '').split(/[,;]+/);
      const seen = new Set();
      const out = [];
      list.forEach(t => {
        const clean = String(t || '').trim().toLowerCase();
        if (clean && !seen.has(clean)) {
          seen.add(clean);
          out.push(clean);
        }
      });
      return out;
    },

    async saveProject(projectObj) {
      if (!Array.isArray(this.projects)) this.projects = [];
      const now = new Date().toISOString();
      const existingIdx = projectObj.id ? this.projects.findIndex(p => p.id === projectObj.id) : -1;
      const proj = {
        id: projectObj.id || genId('PRJ'),
        name: String(projectObj.name || 'Untitled Project').trim(),
        description: String(projectObj.description || '').trim(),
        icon: projectObj.icon || '📁',
        color: projectObj.color || '#5B5CE6',
        pinned: Boolean(projectObj.pinned),
        createdAt: existingIdx >= 0 ? (this.projects[existingIdx].createdAt || now) : now,
        updatedAt: now
      };
      if (existingIdx >= 0) this.projects[existingIdx] = proj;
      else this.projects.unshift(proj);
      try { await this.dbPut('projects', proj); } catch (e) {}
      this.updateSidebarBadges?.();
      return proj;
    },

    async deleteProject(projectId, options = {}) {
      const proj = this.getProjectById(projectId);
      if (!proj) return false;
      if (!options.silent && typeof this.showConfirmModal === 'function') {
        const ok = await this.showConfirmModal(
          `Delete project "${proj.name}"?\n\nDocuments and breakdowns inside it will NOT be deleted — they will simply be unassigned.`,
          'Delete Project',
          'Delete',
          true
        );
        if (!ok) return false;
      }
      this.projects = (this.projects || []).filter(p => p.id !== projectId);
      try { await this.dbDelete('projects', projectId); } catch (e) {}

      // Unassign member documents without deleting them
      const members = this.getDocumentsInProject(projectId);
      for (const doc of members) {
        doc.projectId = '';
        doc.updatedAt = new Date().toISOString();
        try { await this.dbPut('documents', doc); } catch (e) {}
      }
      if (this.currentDoc && this.currentDoc.projectId === projectId) this.currentDoc.projectId = '';
      if (this._activeProjectId === projectId) this._activeProjectId = null;

      this.updateSidebarBadges?.();
      if (!options.silent) this.showToast(`Deleted project "${proj.name}" (${members.length} item(s) kept)`, 'info');
      if (this.currentView === 'projects') this.renderProjects(document.getElementById('main-content-view'));
      return true;
    },

    async toggleDocumentPin(docId) {
      let target = (this.documents || []).find(d => d.id === docId);
      if (target) {
        target.pinned = !target.pinned;
        try { await this.dbPut('documents', target); } catch (e) {}
      }
      if (this.currentDoc && this.currentDoc.id === docId) {
        if (!target) this.currentDoc.pinned = !this.currentDoc.pinned;
        else this.currentDoc.pinned = target.pinned;
      }
      const isPinned = Boolean(target ? target.pinned : this.currentDoc?.pinned);
      this.showToast(isPinned ? 'Pinned document ★' : 'Unpinned document', 'info');
      return isPinned;
    },

    openProjectEditorModal(existingProj = null) {
      const isEdit = Boolean(existingProj);
      const html = `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label required">Project Name</label>
            <input type="text" id="prj-in-name" class="form-control" value="${this.escapeHtml(existingProj?.name || '')}" placeholder="e.g. Q1 Lakehouse Migration">
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label">Description</label>
            <textarea id="prj-in-desc" class="form-control" rows="2" placeholder="Scope, goals, or team context...">${this.escapeHtml(existingProj?.description || '')}</textarea>
          </div>
          <div class="grid-cols-2" style="gap:10px;">
            <div class="form-group" style="margin-bottom:0;">
              <label class="form-label">Icon</label>
              <select id="prj-in-icon" class="form-control form-control-sm">
                ${PROJECT_ICONS.map(ic => `<option value="${ic}" ${(existingProj?.icon || '📁') === ic ? 'selected' : ''}>${ic} ${ic}</option>`).join('')}
              </select>
            </div>
            <div class="form-group" style="margin-bottom:0;">
              <label class="form-label">Accent Color</label>
              <select id="prj-in-color" class="form-control form-control-sm">
                ${PROJECT_COLORS.map(c => `<option value="${c}" ${(existingProj?.color || '#5B5CE6') === c ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
            </div>
          </div>
          <label class="hub-check-row"><input type="checkbox" id="prj-in-pinned" ${existingProj?.pinned ? 'checked' : ''}> Pin this project to top</label>
        </div>
      `;

      this.openModal(isEdit ? 'Edit Project' : 'Create New Project', html, [
        { label: 'Cancel', class: 'btn-outline', action: () => this.closeModal() },
        {
          label: isEdit ? 'Save Changes' : 'Create Project',
          class: 'btn-primary',
          action: async () => {
            const name = (document.getElementById('prj-in-name')?.value || '').trim();
            if (!name) {
              this.showToast('Please enter a project name', 'warning');
              return;
            }
            const saved = await this.saveProject({
              id: existingProj?.id,
              name,
              description: (document.getElementById('prj-in-desc')?.value || '').trim(),
              icon: document.getElementById('prj-in-icon')?.value || '📁',
              color: document.getElementById('prj-in-color')?.value || '#5B5CE6',
              pinned: Boolean(document.getElementById('prj-in-pinned')?.checked)
            });
            this._activeProjectId = saved.id;
            this.closeModal();
            this.showToast(`Project "${saved.name}" saved`, 'success');
            if (this.currentView === 'projects') this.renderProjects(document.getElementById('main-content-view'));
          }
        }
      ]);
      setTimeout(() => document.getElementById('prj-in-name')?.focus(), 20);
    },

    openAssignDocsToProjectModal(projectId) {
      const proj = this.getProjectById(projectId);
      if (!proj) return;
      const docs = this.documents || [];
      if (docs.length === 0) {
        this.showToast('No documents exist yet. Create a document or breakdown first.', 'info');
        return;
      }
      const html = `
        <div class="prj-assign-list">
          ${docs.map(d => {
            const checked = d.projectId === projectId;
            return `
              <label class="prj-assign-row">
                <input type="checkbox" class="prj-assign-chk" value="${this.escapeHtml(d.id)}" ${checked ? 'checked' : ''}>
                <span style="flex:1;min-width:0;">
                  <strong>${this.escapeHtml(d.title || d.id)}</strong>
                  <span style="font-size:11px;color:var(--text-muted);display:block;">${this.escapeHtml(d.id)} &bull; ${this.escapeHtml(d.docMode || 'spec')}</span>
                </span>
                ${d.projectId && d.projectId !== projectId ? `<span class="badge badge-outline">In another project</span>` : ''}
              </label>
            `;
          }).join('')}
        </div>
      `;
      this.openModal(`Add Documents / Breakdowns to "${proj.name}"`, html, [
        { label: 'Cancel', class: 'btn-outline', action: () => this.closeModal() },
        {
          label: 'Update Project Members',
          class: 'btn-primary',
          action: async () => {
            const checks = Array.from(document.querySelectorAll('.prj-assign-chk'));
            for (const chk of checks) {
              const doc = (this.documents || []).find(d => d.id === chk.value);
              if (!doc) continue;
              const nextPid = chk.checked ? projectId : (doc.projectId === projectId ? '' : doc.projectId);
              if (doc.projectId !== nextPid) {
                doc.projectId = nextPid;
                doc.updatedAt = new Date().toISOString();
                try { await this.dbPut('documents', doc); } catch (e) {}
              }
            }
            this.closeModal();
            this.showToast(`Updated items in "${proj.name}"`, 'success');
            if (this.currentView === 'projects') this.renderProjects(document.getElementById('main-content-view'));
          }
        }
      ]);
    },

    exportProjectPackJson(projectId, selectedDocIds = null) {
      const proj = this.getProjectById(projectId);
      if (!proj) return null;
      const allMembers = this.getDocumentsInProject(projectId);
      const docs = Array.isArray(selectedDocIds)
        ? allMembers.filter(d => selectedDocIds.includes(d.id))
        : allMembers;
      const pack = {
        format: 'DQD_PROJECT_PACK_V1',
        exportedAt: new Date().toISOString(),
        project: proj,
        documents: docs
      };
      const jsonStr = JSON.stringify(pack, null, 2);
      const safeName = proj.name.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase() || proj.id;
      downloadBlob(new Blob([jsonStr], { type: 'application/json;charset=utf-8' }), `${safeName}.dqproj.json`);
      this.showToast(`Exported "${proj.name}" (${docs.length} item(s)) as .dqproj.json`, 'success');
      return pack;
    },

    exportProjectPackZip(projectId, selectedDocIds = null) {
      const proj = this.getProjectById(projectId);
      if (!proj) return null;
      if (typeof this._buildZipArchive !== 'function') {
        this.showToast('ZIP builder unavailable; exporting .dqproj.json instead.', 'warning');
        return this.exportProjectPackJson(projectId, selectedDocIds);
      }
      const allMembers = this.getDocumentsInProject(projectId);
      const docs = Array.isArray(selectedDocIds)
        ? allMembers.filter(d => selectedDocIds.includes(d.id))
        : allMembers;

      const files = [{
        name: 'project.json',
        data: JSON.stringify({ format: 'DQD_PROJECT_PACK_V1', exportedAt: new Date().toISOString(), project: proj, documents: docs }, null, 2)
      }];

      docs.forEach((d, idx) => {
        const slug = `${String(idx + 1).padStart(2, '0')}-${(d.title || d.id).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40)}`;
        if (typeof this.generateNotionMarkdown === 'function') {
          files.push({ name: `docs/${slug}.md`, data: this.generateNotionMarkdown(d) });
        }
        if (typeof this.generatePrintableHtml === 'function') {
          files.push({ name: `docs/${slug}.html`, data: this.generatePrintableHtml(d) });
        }
        if (typeof this.generateDocxArrayBuffer === 'function') {
          files.push({ name: `docs/${slug}.docx`, data: new Uint8Array(this.generateDocxArrayBuffer(d)) });
        }
      });

      const buf = this._buildZipArchive(files);
      const safeName = proj.name.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase() || proj.id;
      downloadBlob(new Blob([buf], { type: 'application/zip' }), `${safeName}-bundle.zip`);
      this.showToast(`Exported "${proj.name}" ZIP bundle (${docs.length} item(s))`, 'success');
      return buf;
    },

    openSelectiveProjectExportModal(projectId) {
      const proj = this.getProjectById(projectId);
      if (!proj) return;
      const members = this.getDocumentsInProject(projectId);
      if (members.length === 0) {
        this.showToast('Add at least one document or breakdown to this project before exporting.', 'info');
        return;
      }

      const html = `
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:12.5px;color:var(--text-muted);">Select documents &amp; breakdowns to include:</span>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-outline btn-xs" id="prj-exp-all">Select All</button>
              <button type="button" class="btn btn-outline btn-xs" id="prj-exp-none">Clear</button>
            </div>
          </div>
          <div class="prj-assign-list">
            ${members.map(d => `
              <label class="prj-assign-row">
                <input type="checkbox" class="prj-exp-chk" value="${this.escapeHtml(d.id)}" checked>
                <span style="flex:1;min-width:0;">
                  <strong>${this.escapeHtml(d.title || d.id)}</strong>
                  <span style="font-size:11px;color:var(--text-muted);display:block;">${this.escapeHtml(d.id)} &bull; ${this.escapeHtml(d.docMode || 'spec')} &bull; ${this.escapeHtml(d.status || 'Draft')}</span>
                </span>
              </label>
            `).join('')}
          </div>
        </div>
      `;

      this.openModal(`Selective Export — ${proj.name}`, html, [
        { label: 'Cancel', class: 'btn-outline', action: () => this.closeModal() },
        {
          label: '📦 Export .dqproj.json',
          class: 'btn-outline',
          action: () => {
            const ids = Array.from(document.querySelectorAll('.prj-exp-chk:checked')).map(c => c.value);
            if (!ids.length) { this.showToast('Select at least one item', 'warning'); return; }
            this.exportProjectPackJson(projectId, ids);
            this.closeModal();
          }
        },
        {
          label: '🗜️ Export .zip Bundle',
          class: 'btn-primary',
          action: () => {
            const ids = Array.from(document.querySelectorAll('.prj-exp-chk:checked')).map(c => c.value);
            if (!ids.length) { this.showToast('Select at least one item', 'warning'); return; }
            this.exportProjectPackZip(projectId, ids);
            this.closeModal();
          }
        }
      ]);

      document.getElementById('prj-exp-all')?.addEventListener('click', () => {
        document.querySelectorAll('.prj-exp-chk').forEach(c => { c.checked = true; });
      });
      document.getElementById('prj-exp-none')?.addEventListener('click', () => {
        document.querySelectorAll('.prj-exp-chk').forEach(c => { c.checked = false; });
      });
    },

    async importProjectPackObject(pack) {
      if (!pack || pack.format !== 'DQD_PROJECT_PACK_V1' || !pack.project) {
        throw new Error('Invalid project pack format (expected DQD_PROJECT_PACK_V1).');
      }
      const savedProj = await this.saveProject(pack.project);
      const importedDocs = Array.isArray(pack.documents) ? pack.documents : [];
      if (!Array.isArray(this.documents)) this.documents = [];
      let count = 0;
      for (const rawDoc of importedDocs) {
        if (!rawDoc || !rawDoc.id) continue;
        const doc = Object.assign({}, rawDoc, { projectId: savedProj.id });
        if (typeof this.ensureUnifiedDocStructure === 'function') this.ensureUnifiedDocStructure(doc);
        const idx = this.documents.findIndex(d => d.id === doc.id);
        if (idx >= 0) this.documents[idx] = doc;
        else this.documents.unshift(doc);
        try { await this.dbPut('documents', doc); } catch (e) {}
        count++;
      }
      this.syncBreakdownsMirrorFromDocuments?.();
      this.updateSidebarBadges?.();
      this._activeProjectId = savedProj.id;
      return { project: savedProj, count };
    },

    async importProjectPackFile(file) {
      if (!file) return null;
      try {
        const text = await file.text();
        const pack = JSON.parse(text);
        const res = await this.importProjectPackObject(pack);
        this.showToast(`Imported project "${res.project.name}" with ${res.count} item(s)`, 'success');
        if (this.currentView === 'projects') this.renderProjects(document.getElementById('main-content-view'));
        return res;
      } catch (err) {
        this.showToast(`Import failed: ${err.message}`, 'error');
        return null;
      }
    },

    renderProjects(container) {
      container = container || document.getElementById('main-content-view');
      if (!container) return;
      if (!Array.isArray(this.projects)) this.projects = [];

      const sortedProjects = [...this.projects].sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
      });

      if (!this._activeProjectId && sortedProjects.length > 0) {
        this._activeProjectId = sortedProjects[0].id;
      }
      const activeProj = this.getProjectById(this._activeProjectId);
      const members = activeProj ? this.getDocumentsInProject(activeProj.id) : [];

      container.innerHTML = `
        <div class="projects-view-wrap">
          <div class="projects-header-bar">
            <div>
              <h2 style="margin:0;font-size:19px;font-weight:800;color:var(--text-color);">Projects &amp; Collections</h2>
              <div style="font-size:12.5px;color:var(--text-muted);margin-top:2px;">Group documents, breakdowns, and tags together — export or share an entire initiative offline</div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <input type="file" id="input-import-project-pack" accept=".json,.dqproj.json" style="display:none;">
              <button type="button" class="btn btn-outline btn-sm" id="btn-import-project-pack">📥 Import Project Pack</button>
              <button type="button" class="btn btn-primary btn-sm" id="btn-new-project">＋ New Project</button>
            </div>
          </div>

          ${sortedProjects.length === 0 ? `
            <div class="card" style="padding:40px;text-align:center;">
              <div style="font-size:38px;margin-bottom:8px;">📁</div>
              <h3 style="margin:0 0 6px;color:var(--text-color);">No Projects Yet</h3>
              <p style="color:var(--text-muted);font-size:13px;max-width:420px;margin:0 auto 16px;">Create a Project / Folder to bundle related Documents and Breakdowns together and export them selectively as <code>.dqproj.json</code> or <code>.zip</code>.</p>
              <button type="button" class="btn btn-primary btn-sm" id="btn-empty-new-project">＋ Create First Project</button>
            </div>
          ` : `
            <div class="projects-grid">
              ${sortedProjects.map(p => {
                const docs = this.getDocumentsInProject(p.id);
                const brkCnt = docs.filter(d => d.docMode === 'breakdown' || d.docMode === 'hybrid').length;
                const tags = new Set();
                docs.forEach(d => (d.tags || []).forEach(t => tags.add(t)));
                const isSel = activeProj && activeProj.id === p.id;
                return `
                  <div class="project-card ${isSel ? 'is-selected' : ''}" data-project-id="${this.escapeHtml(p.id)}">
                    <div class="project-color-bar" style="background:${this.escapeHtml(p.color || '#5B5CE6')};"></div>
                    <div class="project-card-top">
                      <span class="project-card-icon">${this.escapeHtml(p.icon || '📁')}</span>
                      <div class="project-card-actions">
                        <button type="button" class="prj-icon-btn btn-prj-pin" data-id="${this.escapeHtml(p.id)}" title="${p.pinned ? 'Unpin' : 'Pin'}">${p.pinned ? '★' : '☆'}</button>
                        <button type="button" class="prj-icon-btn btn-prj-edit" data-id="${this.escapeHtml(p.id)}" title="Edit Project">✏️</button>
                        <button type="button" class="prj-icon-btn btn-prj-export" data-id="${this.escapeHtml(p.id)}" title="Export Project Pack">📦</button>
                        <button type="button" class="prj-icon-btn btn-prj-delete" data-id="${this.escapeHtml(p.id)}" title="Delete Project" style="color:#ef4444;">🗑️</button>
                      </div>
                    </div>
                    <div class="project-card-title">${this.escapeHtml(p.name)}</div>
                    <div class="project-card-desc">${this.escapeHtml(p.description || 'No description')}</div>
                    <div class="project-card-stats">
                      <span>${docs.length} item${docs.length === 1 ? '' : 's'}</span>
                      ${brkCnt > 0 ? `<span>&bull; ${brkCnt} breakdown${brkCnt === 1 ? '' : 's'}</span>` : ''}
                      ${tags.size > 0 ? `<span>&bull; ${tags.size} tag${tags.size === 1 ? '' : 's'}</span>` : ''}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>

            ${activeProj ? `
              <div class="card project-detail-card">
                <div class="card-header" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;background:var(--surface-alt);">
                  <div style="display:flex;align-items:center;gap:10px;">
                    <span style="font-size:20px;">${this.escapeHtml(activeProj.icon || '📁')}</span>
                    <div>
                      <span class="card-title" style="margin:0;">${this.escapeHtml(activeProj.name)}</span>
                      <div style="font-size:11.5px;color:var(--text-muted);">${members.length} document${members.length === 1 ? '' : 's'} / breakdown${members.length === 1 ? '' : 's'}</div>
                    </div>
                  </div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-outline btn-sm" id="btn-prj-add-existing">📎 Add Existing</button>
                    <button type="button" class="btn btn-outline btn-sm" id="btn-prj-new-doc">＋ New Spec</button>
                    <button type="button" class="btn btn-outline btn-sm" id="btn-prj-new-brk">＋ New Breakdown</button>
                    <button type="button" class="btn btn-primary btn-sm" id="btn-prj-selective-export">📦 Selective Export</button>
                  </div>
                </div>
                <div class="card-body" style="padding:0;">
                  ${members.length === 0 ? `
                    <div style="padding:28px;text-align:center;color:var(--text-muted);font-size:12.5px;">
                      This project is empty. Click <strong>＋ New Spec</strong>, <strong>＋ New Breakdown</strong>, or <strong>📎 Add Existing</strong>.
                    </div>
                  ` : `
                    <div class="table-responsive">
                      <table class="table-custom">
                        <thead><tr><th>Title</th><th>Mode</th><th>Tags</th><th>Status</th><th style="text-align:right;">Actions</th></tr></thead>
                        <tbody>
                          ${members.map(d => `
                            <tr>
                              <td><strong>${d.pinned ? '★ ' : ''}${this.escapeHtml(d.title || d.id)}</strong><div style="font-size:11px;color:var(--text-muted);">${this.escapeHtml(d.id)}</div></td>
                              <td>${this.getDocModeBadgeHtml ? this.getDocModeBadgeHtml(d) : this.escapeHtml(d.docMode || 'spec')}</td>
                              <td>${(d.tags || []).map(t => `<span class="doc-tag-pill">#${this.escapeHtml(t)}</span>`).join(' ') || '<span style="color:var(--text-muted);font-size:11px;">—</span>'}</td>
                              <td>${this.getStatusBadge ? this.getStatusBadge(d.status) : this.escapeHtml(d.status || 'Draft')}</td>
                              <td style="text-align:right;white-space:nowrap;">
                                <button type="button" class="btn btn-outline btn-xs btn-prj-member-present" data-id="${this.escapeHtml(d.id)}" title="Presentation Mode">📽️</button>
                                <button type="button" class="btn btn-outline btn-xs btn-prj-member-open" data-id="${this.escapeHtml(d.id)}">Open</button>
                                <button type="button" class="btn btn-outline btn-xs btn-prj-member-remove" data-id="${this.escapeHtml(d.id)}" style="color:#ef4444;" title="Remove from project">✕</button>
                              </td>
                            </tr>
                          `).join('')}
                        </tbody>
                      </table>
                    </div>
                  `}
                </div>
              </div>
            ` : ''}
          `}
        </div>
      `;

      document.getElementById('btn-new-project')?.addEventListener('click', () => this.openProjectEditorModal(null));
      document.getElementById('btn-empty-new-project')?.addEventListener('click', () => this.openProjectEditorModal(null));
      document.getElementById('btn-import-project-pack')?.addEventListener('click', () => document.getElementById('input-import-project-pack')?.click());
      document.getElementById('input-import-project-pack')?.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) this.importProjectPackFile(e.target.files[0]);
        e.target.value = '';
      });

      container.querySelectorAll('.project-card').forEach(card => {
        card.addEventListener('click', (e) => {
          if (e.target.closest('.project-card-actions')) return;
          this._activeProjectId = card.dataset.projectId;
          this.renderProjects(container);
        });
      });

      container.querySelectorAll('.btn-prj-pin').forEach(btn => {
        btn.addEventListener('click', async () => {
          const p = this.getProjectById(btn.dataset.id);
          if (!p) return;
          p.pinned = !p.pinned;
          await this.saveProject(p);
          this.renderProjects(container);
        });
      });
      container.querySelectorAll('.btn-prj-edit').forEach(btn => {
        btn.addEventListener('click', () => this.openProjectEditorModal(this.getProjectById(btn.dataset.id)));
      });
      container.querySelectorAll('.btn-prj-export').forEach(btn => {
        btn.addEventListener('click', () => this.openSelectiveProjectExportModal(btn.dataset.id));
      });
      container.querySelectorAll('.btn-prj-delete').forEach(btn => {
        btn.addEventListener('click', () => this.deleteProject(btn.dataset.id));
      });

      if (activeProj) {
        document.getElementById('btn-prj-add-existing')?.addEventListener('click', () => this.openAssignDocsToProjectModal(activeProj.id));
        document.getElementById('btn-prj-selective-export')?.addEventListener('click', () => this.openSelectiveProjectExportModal(activeProj.id));
        document.getElementById('btn-prj-new-doc')?.addEventListener('click', () => {
          this.currentDoc = this.createUnifiedDocument('spec', 'custom', {});
          this.currentDoc.projectId = activeProj.id;
          this.currentEditorTab = 'tab-meta';
          this.navigateTo('editor', { activeTab: 'tab-meta' });
        });
        document.getElementById('btn-prj-new-brk')?.addEventListener('click', () => {
          this.currentDoc = this.createUnifiedDocument('breakdown', 'wbs', {});
          this.currentDoc.projectId = activeProj.id;
          this.currentEditorTab = 'tab-breakdown';
          this.navigateTo('editor', { activeTab: 'tab-breakdown' });
        });
      }

      container.querySelectorAll('.btn-prj-member-open').forEach(btn => {
        btn.addEventListener('click', () => {
          const d = (this.documents || []).find(x => x.id === btn.dataset.id);
          if (!d) return;
          this.currentDoc = JSON.parse(JSON.stringify(d));
          this.currentDoc._originalId = d.id;
          this.currentEditorTab = d.docMode === 'breakdown' ? 'tab-breakdown' : 'tab-meta';
          this.navigateTo('editor', { activeTab: this.currentEditorTab });
        });
      });
      container.querySelectorAll('.btn-prj-member-present').forEach(btn => {
        btn.addEventListener('click', () => {
          const d = (this.documents || []).find(x => x.id === btn.dataset.id);
          if (d) this.openPresentationMode(d);
        });
      });
      container.querySelectorAll('.btn-prj-member-remove').forEach(btn => {
        btn.addEventListener('click', async () => {
          const d = (this.documents || []).find(x => x.id === btn.dataset.id);
          if (!d) return;
          d.projectId = '';
          try { await this.dbPut('documents', d); } catch (e) {}
          this.renderProjects(container);
        });
      });
    },

    // ====================================================================
    // 2. INTERACTIVE WALKTHROUGH / PRESENTATION MODE
    // ====================================================================

    buildPresentationSlides(doc) {
      if (!doc) return [];
      const slides = [];
      const proj = this.getProjectById(doc.projectId);
      const tags = Array.isArray(doc.tags) ? doc.tags : [];
      const entries = (doc.dataSource && Array.isArray(doc.dataSource.tableEntries)) ? doc.dataSource.tableEntries : [];
      const queries = Array.isArray(doc.sqlQueries) ? doc.sqlQueries : [];
      const brkItems = (doc.breakdown && Array.isArray(doc.breakdown.items)) ? doc.breakdown.items : [];
      const screenshots = Array.isArray(doc.screenshots) ? doc.screenshots : [];
      const approvals = Array.isArray(doc.approvals) ? doc.approvals : [];
      const plainNotes = String(doc.notes || '').replace(/<[^>]+>/g, '').trim();
      const graph = typeof this.extractLineageGraph === 'function' ? this.extractLineageGraph(doc) : { nodes: [], edges: [] };

      // Slide 1: Overview
      slides.push({
        title: 'Overview & Executive Summary',
        render: () => `
          <div class="ps-hero">
            <div class="ps-badges">
              <span class="lp-meta-chip">${this.escapeHtml(doc.id || 'DRAFT')}</span>
              <span class="lp-status-pill">${this.escapeHtml(doc.status || 'Draft')} &bull; v${this.escapeHtml(doc.version || '1.0')}</span>
              ${proj ? `<span class="doc-project-pill" style="border-color:${this.escapeHtml(proj.color)};">${this.escapeHtml(proj.icon || '📁')} ${this.escapeHtml(proj.name)}</span>` : ''}
              ${tags.map(t => `<span class="doc-tag-pill">#${this.escapeHtml(t)}</span>`).join('')}
            </div>
            <h1 class="ps-title">${this.escapeHtml(doc.title || 'Untitled Document')}</h1>
            <div class="ps-meta-grid">
              <div><small>Owner</small><strong>${this.escapeHtml(doc.owner || 'Unassigned')}</strong></div>
              <div><small>Domain</small><strong>${this.escapeHtml(doc.businessDomain || '—')}</strong></div>
              <div><small>Tables</small><strong>${entries.length}</strong></div>
              <div><small>SQL Queries</small><strong>${queries.length}</strong></div>
            </div>
            ${doc.executiveSummary ? `<div class="ps-summary">${this.escapeHtml(doc.executiveSummary)}</div>` : '<p class="lp-muted">No executive summary provided.</p>'}
          </div>
        `
      });

      // Slide 2: Data Sources & Lineage
      if (entries.length > 0 || graph.nodes.length > 0) {
        slides.push({
          title: 'Target Table Paths & Lineage',
          render: () => `
            ${entries.length > 0 ? `
              <table class="lp-table" style="margin-bottom:18px;">
                <thead><tr><th>#</th><th>Catalog</th><th>Schema</th><th>Table</th><th>Full Path</th></tr></thead>
                <tbody>
                  ${entries.map((e, i) => `<tr><td>${i + 1}</td><td>${this.escapeHtml(e.catalog || '—')}</td><td>${this.escapeHtml(e.schema || '—')}</td><td>${this.escapeHtml(e.table || '—')}</td><td><strong>${this.escapeHtml(formatEntryPath(e) || '—')}</strong></td></tr>`).join('')}
                </tbody>
              </table>
            ` : ''}
            ${graph.nodes.length >= 2 ? `<div class="ps-lineage-wrap">${this.renderLineageGraphSvg(graph, { zoom: 0.95 })}</div>` : ''}
          `
        });
      }

      // Slide 3: Breakdown Structure & Timeline
      if (brkItems.length > 0) {
        slides.push({
          title: 'Breakdown Structure & Roadmap',
          hasTimelineToggle: true,
          render: (mode) => {
            if (mode === 'timeline' && typeof this.parseActionDateValue === 'function') {
              const dated = brkItems.map((it, i) => ({ it, d: this.parseActionDateValue(it.actionDate), wbs: String(i + 1) })).filter(x => x.d);
              if (dated.length === 0) return '<div class="lp-muted">No breakdown items have an Action Date yet.</div>';
              const dayMs = 86400000;
              const minT = Math.min(...dated.map(x => x.d.getTime())) - 2 * dayMs;
              const maxT = Math.max(...dated.map(x => x.d.getTime())) + 4 * dayMs;
              const span = Math.max(7 * dayMs, maxT - minT);
              return `
                <div class="brk-timeline-chart">
                  ${dated.map(x => {
                    const pct = Math.max(2, Math.min(90, ((x.d.getTime() - minT) / span) * 100));
                    return `<div class="brk-timeline-row"><div class="brk-timeline-label-col"><span class="brk-timeline-item-title">${this.escapeHtml(x.it.title || 'Untitled')}</span></div><div class="brk-timeline-track"><div class="brk-timeline-bar" style="left:${pct.toFixed(1)}%;background:#5B5CE6;">${this.escapeHtml(x.d.toISOString().slice(5, 10))}</div></div></div>`;
                  }).join('')}
                </div>
              `;
            }
            return `
              <ul class="ps-brk-list">
                ${brkItems.map(it => `<li style="margin-left:${Math.min(3, it.level || 0) * 24}px;"><strong>${this.escapeHtml(it.title || 'Untitled')}</strong> ${[it.owner, it.actionType, it.actionDate].filter(Boolean).map(v => `<span class="ps-chip">${this.escapeHtml(v)}</span>`).join(' ')}</li>`).join('')}
              </ul>
            `;
          }
        });
      }

      // Slide 4: SQL Workbench
      if (queries.length > 0) {
        slides.push({
          title: `SQL Workbench (${queries.length})`,
          render: () => queries.map((q, i) => `
            <div class="lp-sql-card" style="margin-bottom:14px;">
              <div class="lp-sql-head">
                <span>&lt;/&gt; ${this.escapeHtml(q.title || `Query ${i + 1}`)} &bull; ${this.escapeHtml(q.dialect || 'SQL')}</span>
                <button type="button" class="btn btn-outline btn-xs btn-ps-copy-sql" data-qidx="${i}">Copy</button>
              </div>
              <pre class="lp-sql-pre">${this.escapeHtml(q.query || '')}</pre>
            </div>
          `).join('')
        });
      }

      // Slide 5: Screenshots
      if (screenshots.length > 0) {
        slides.push({
          title: `Visual Evidence (${screenshots.length})`,
          render: () => `
            <div class="ps-ss-grid">
              ${screenshots.map(ss => `<figure class="ps-ss-card"><img src="${ss.dataUrl}" alt="${this.escapeHtml(ss.caption || 'Evidence')}"><figcaption>${this.escapeHtml(ss.caption || ss.name || '')}</figcaption></figure>`).join('')}
            </div>
          `
        });
      }

      // Slide 6: Governance & Notes
      if (approvals.length > 0 || plainNotes) {
        slides.push({
          title: 'Governance, Approvals & Notes',
          render: () => `
            ${approvals.length > 0 ? `
              <table class="lp-table" style="margin-bottom:16px;">
                <thead><tr><th>Reviewer</th><th>Decision</th><th>Comments</th></tr></thead>
                <tbody>${approvals.map(a => `<tr><td>${this.escapeHtml(a.reviewer || '—')}</td><td>${this.escapeHtml(a.status || 'Pending')}</td><td>${this.escapeHtml(a.comments || '')}</td></tr>`).join('')}</tbody>
              </table>
            ` : ''}
            ${plainNotes ? `<div class="ps-notes-box">${typeof this.sanitizeRichHtml === 'function' ? this.sanitizeRichHtml(doc.notes) : this.escapeHtml(plainNotes)}</div>` : ''}
          `
        });
      }

      return slides;
    },

    openPresentationMode(doc, startIdx = 0) {
      const target = doc || this.currentDoc;
      if (!target) {
        this.showToast('Open a Document or Breakdown to start Presentation Mode.', 'info');
        return;
      }
      if (target === this.currentDoc && this.currentView === 'editor') this.syncDocFromForm?.();
      this.closePresentationMode();

      const slides = this.buildPresentationSlides(target);
      let curIdx = Math.max(0, Math.min(slides.length - 1, startIdx));
      let brkSlideMode = 'tree';
      let isDark = document.documentElement.getAttribute('data-theme') === 'dark';

      const overlay = document.createElement('div');
      overlay.id = 'dqd-present-overlay';
      overlay.className = `dqd-present-overlay ${isDark ? 'is-dark' : ''}`;
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      document.body.appendChild(overlay);

      const render = () => {
        const s = slides[curIdx];
        overlay.classList.toggle('is-dark', isDark);
        overlay.innerHTML = `
          <div class="present-topbar">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;">
              <strong>📽️ ${this.escapeHtml(target.title || target.id)}</strong>
              <span class="badge badge-info" id="ps-slide-counter">Slide ${curIdx + 1} / ${slides.length}</span>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              ${s.hasTimelineToggle ? `
                <div class="brk-view-toggle">
                  <button type="button" class="brk-tl-grp-btn ${brkSlideMode === 'tree' ? 'active' : ''}" data-ps-mode="tree">Tree</button>
                  <button type="button" class="brk-tl-grp-btn ${brkSlideMode === 'timeline' ? 'active' : ''}" data-ps-mode="timeline">Timeline</button>
                </div>
              ` : ''}
              <button type="button" class="btn btn-outline btn-xs" id="btn-ps-theme">${isDark ? '☀ Light' : '☾ Dark'}</button>
              <button type="button" class="btn btn-outline btn-xs" id="btn-ps-pdf">📄 PDF</button>
              <button type="button" class="btn btn-primary btn-xs" id="btn-ps-exit">✕ Exit</button>
            </div>
          </div>
          <div class="present-stage">
            <div class="present-slide">
              <div class="present-slide-title">${this.escapeHtml(s.title)}</div>
              <div class="present-slide-body">${s.render(brkSlideMode)}</div>
            </div>
          </div>
          <div class="present-footer">
            <button type="button" class="btn btn-outline btn-sm" id="btn-ps-prev" ${curIdx === 0 ? 'disabled' : ''}>← Prev</button>
            <div class="present-dots">
              ${slides.map((sl, i) => `<button type="button" class="present-dot ${i === curIdx ? 'active' : ''}" data-sidx="${i}" title="${this.escapeHtml(sl.title)}"></button>`).join('')}
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="btn-ps-next" ${curIdx >= slides.length - 1 ? 'disabled' : ''}>Next →</button>
          </div>
        `;

        overlay.querySelector('#btn-ps-prev')?.addEventListener('click', () => { if (curIdx > 0) { curIdx--; render(); } });
        overlay.querySelector('#btn-ps-next')?.addEventListener('click', () => { if (curIdx < slides.length - 1) { curIdx++; render(); } });
        overlay.querySelector('#btn-ps-exit')?.addEventListener('click', () => this.closePresentationMode());
        overlay.querySelector('#btn-ps-theme')?.addEventListener('click', () => { isDark = !isDark; render(); });
        overlay.querySelector('#btn-ps-pdf')?.addEventListener('click', () => this.generatePdfReport?.(target));
        overlay.querySelectorAll('.present-dot').forEach(dot => {
          dot.addEventListener('click', () => { curIdx = Number(dot.dataset.sidx); render(); });
        });
        overlay.querySelectorAll('[data-ps-mode]').forEach(b => {
          b.addEventListener('click', () => { brkSlideMode = b.dataset.psMode; render(); });
        });
        overlay.querySelectorAll('.btn-ps-copy-sql').forEach(b => {
          b.addEventListener('click', () => {
            const q = (target.sqlQueries || [])[Number(b.dataset.qidx)];
            if (q && q.query) navigator.clipboard?.writeText(q.query).then(() => this.showToast('SQL copied', 'success'));
          });
        });
      };

      this._presentKeyHandler = (e) => {
        if (e.key === 'Escape') this.closePresentationMode();
        else if (e.key === 'ArrowRight' || e.key === ' ') { if (curIdx < slides.length - 1) { e.preventDefault(); curIdx++; render(); } }
        else if (e.key === 'ArrowLeft') { if (curIdx > 0) { e.preventDefault(); curIdx--; render(); } }
        else if (e.key === 'Home') { curIdx = 0; render(); }
        else if (e.key === 'End') { curIdx = slides.length - 1; render(); }
      };
      window.addEventListener('keydown', this._presentKeyHandler);
      render();
    },

    closePresentationMode() {
      const existing = document.getElementById('dqd-present-overlay');
      if (existing) existing.remove();
      if (this._presentKeyHandler) {
        window.removeEventListener('keydown', this._presentKeyHandler);
        this._presentKeyHandler = null;
      }
    },

    // ====================================================================
    // 3. WORKSPACE FULL-TEXT SEARCH WITH SNIPPETS & REGEX
    // ====================================================================

    runDeepWorkspaceSearch(query, opts = {}) {
      const raw = String(query || '');
      if (!raw.trim()) return { error: null, results: [] };
      const useRegex = Boolean(opts.useRegex);
      const caseSensitive = Boolean(opts.caseSensitive);
      const scope = opts.scope || 'all';
      const flags = caseSensitive ? 'g' : 'gi';
      let regex;
      try {
        regex = new RegExp(useRegex ? raw : escapeRegex(raw), flags);
      } catch (err) {
        return { error: `Invalid Regex: ${err.message}`, results: [] };
      }

      const results = [];
      const test = (str) => {
        if (!str) return false;
        regex.lastIndex = 0;
        return regex.test(String(str));
      };

      const want = (s) => scope === 'all' || scope === s;

      // Scan Documents & Breakdowns
      (this.documents || []).forEach(doc => {
        const proj = this.getProjectById(doc.projectId);
        const candidates = [];
        if (want('all')) {
          if (test(doc.title)) candidates.push({ field: 'Title', text: doc.title, tab: 'tab-meta' });
          if (test(doc.executiveSummary)) candidates.push({ field: 'Summary', text: doc.executiveSummary, tab: 'tab-meta' });
          if (test(doc.id)) candidates.push({ field: 'ID', text: doc.id, tab: 'tab-meta' });
          if (Array.isArray(doc.tags) && test(doc.tags.join(' '))) candidates.push({ field: 'Tags', text: doc.tags.map(t => `#${t}`).join(' '), tab: 'tab-meta' });
          if (proj && test(proj.name)) candidates.push({ field: 'Project', text: proj.name, tab: 'tab-meta' });
        }
        if (want('tables')) {
          (doc.dataSource?.tableEntries || []).forEach(e => {
            const fp = formatEntryPath(e);
            if (test(fp)) candidates.push({ field: 'Table Path', text: fp, tab: 'tab-sources' });
          });
        }
        if (want('sql')) {
          (doc.sqlQueries || []).forEach((q, idx) => {
            const hay = `${q.title || ''}\n${q.query || ''}`;
            if (test(hay)) candidates.push({ field: `SQL Q${idx + 1}`, text: q.query || q.title, tab: 'tab-sql' });
          });
        }
        if (want('notes')) {
          const plainNotes = String(doc.notes || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ');
          if (test(plainNotes)) candidates.push({ field: 'Notes', text: plainNotes, tab: 'tab-notes' });
        }
        if (want('breakdowns')) {
          (doc.breakdown?.items || []).forEach(it => {
            const hay = `${it.title || ''} ${it.owner || ''} ${it.actionType || ''} ${it.details || ''}`;
            if (test(hay)) candidates.push({ field: 'Breakdown', text: hay, tab: 'tab-breakdown' });
          });
        }

        if (candidates.length > 0) {
          const first = candidates[0];
          results.push({
            kind: 'doc',
            id: doc.id,
            title: doc.title || doc.id,
            targetTab: first.tab,
            field: first.field,
            matchCount: candidates.length,
            snippetHtml: buildSnippetHtml(first.text, regex, (s) => this.escapeHtml(s))
          });
        }
      });

      // Scan SQL Library
      if (want('sql')) {
        (this.sqlAssertions || []).forEach(q => {
          const hay = `${q.title || ''} ${q.query || ''} ${q.dialect || ''}`;
          if (test(hay)) {
            results.push({
              kind: 'sql',
              id: q.id || '',
              title: q.title || q.id || 'SQL Library Query',
              field: 'SQL Library',
              matchCount: 1,
              snippetHtml: buildSnippetHtml(q.query || q.title, regex, (s) => this.escapeHtml(s))
            });
          }
        });
      }

      // Scan Projects
      if (want('projects')) {
        (this.projects || []).forEach(p => {
          const hay = `${p.name || ''} ${p.description || ''}`;
          if (test(hay)) {
            results.push({
              kind: 'project',
              id: p.id,
              title: `${p.icon || '📁'} ${p.name}`,
              field: 'Project',
              matchCount: 1,
              snippetHtml: buildSnippetHtml(p.description || p.name, regex, (s) => this.escapeHtml(s))
            });
          }
        });
      }

      return { error: null, results };
    },

    openDeepSearchModal(initialQuery = '') {
      const scopes = [
        { k: 'all', lbl: 'All' },
        { k: 'sql', lbl: 'SQL' },
        { k: 'notes', lbl: 'Notes' },
        { k: 'tables', lbl: 'Tables' },
        { k: 'breakdowns', lbl: 'Breakdowns' },
        { k: 'projects', lbl: 'Projects' }
      ];

      const html = `
        <div class="deep-search-wrap">
          <div class="deep-search-controls">
            <input type="text" id="deep-search-input" class="form-control" value="${this.escapeHtml(initialQuery)}" placeholder="Search across SQL bodies, notes, breakdowns, tables, projects...">
            <button type="button" id="deep-search-regex" class="btn btn-outline btn-sm deep-search-toggle" title="Toggle Regex (.*)">.*</button>
            <button type="button" id="deep-search-case" class="btn btn-outline btn-sm deep-search-toggle" title="Toggle Case Sensitive (Aa)">Aa</button>
          </div>
          <div class="deep-search-scopes">
            ${scopes.map(s => `<button type="button" class="studio-preset-chip deep-scope-pill ${s.k === 'all' ? 'active' : ''}" data-scope="${s.k}">${s.lbl}</button>`).join('')}
          </div>
          <div id="deep-search-status" class="deep-search-status"></div>
          <div id="deep-search-results" class="deep-search-results"></div>
        </div>
      `;

      this.openModal('Workspace Full-Text & Regex Search', html, [
        { label: 'Close', class: 'btn-primary', action: () => this.closeModal() }
      ]);

      let useRegex = false;
      let caseSensitive = false;
      let scope = 'all';
      const inp = document.getElementById('deep-search-input');
      const statusEl = document.getElementById('deep-search-status');
      const resEl = document.getElementById('deep-search-results');

      const run = () => {
        const q = (inp?.value || '').trim();
        if (!q) {
          if (statusEl) statusEl.textContent = 'Type a keyword or enable .* for regular expression search across your entire workspace.';
          if (resEl) resEl.innerHTML = '';
          return;
        }
        const out = this.runDeepWorkspaceSearch(q, { useRegex, caseSensitive, scope });
        if (out.error) {
          if (statusEl) statusEl.innerHTML = `<span class="deep-search-err">${this.escapeHtml(out.error)}</span>`;
          if (resEl) resEl.innerHTML = '';
          return;
        }
        if (statusEl) statusEl.textContent = `${out.results.length} matching record${out.results.length === 1 ? '' : 's'}`;
        if (resEl) {
          resEl.innerHTML = out.results.length === 0
            ? `<div class="impact-empty">No matches for "${this.escapeHtml(q)}"</div>`
            : out.results.map(r => `
              <div class="deep-search-result-card">
                <div style="flex:1;min-width:0;">
                  <div class="impact-result-title">
                    ${r.kind === 'doc' ? '📄' : (r.kind === 'sql' ? '💾' : '📁')} ${this.escapeHtml(r.title)}
                    <span class="impact-match-badge">${this.escapeHtml(r.field)}</span>
                    ${r.matchCount > 1 ? `<span style="font-size:10.5px;color:var(--text-muted);">${r.matchCount} hits</span>` : ''}
                  </div>
                  <div class="deep-search-snippet">${r.snippetHtml}</div>
                </div>
                <button type="button" class="btn btn-outline btn-xs btn-deep-open" data-kind="${r.kind}" data-id="${this.escapeHtml(r.id)}" data-tab="${this.escapeHtml(r.targetTab || 'tab-meta')}">Open →</button>
              </div>
            `).join('');

          resEl.querySelectorAll('.btn-deep-open').forEach(btn => {
            btn.addEventListener('click', () => {
              const kind = btn.dataset.kind;
              const id = btn.dataset.id;
              const tab = btn.dataset.tab;
              this.closeModal();
              if (kind === 'doc') {
                const target = (this.documents || []).find(d => d.id === id);
                if (!target) return;
                this.currentDoc = JSON.parse(JSON.stringify(target));
                this.currentDoc._originalId = target.id;
                this.currentEditorTab = tab || 'tab-meta';
                this.navigateTo('editor', { activeTab: this.currentEditorTab });
              } else if (kind === 'sql') {
                this.navigateTo('sql-library');
              } else if (kind === 'project') {
                this._activeProjectId = id;
                this.navigateTo('projects');
              }
            });
          });
        }
      };

      inp?.addEventListener('input', run);
      document.getElementById('deep-search-regex')?.addEventListener('click', (e) => {
        useRegex = !useRegex;
        e.currentTarget.classList.toggle('active', useRegex);
        run();
      });
      document.getElementById('deep-search-case')?.addEventListener('click', (e) => {
        caseSensitive = !caseSensitive;
        e.currentTarget.classList.toggle('active', caseSensitive);
        run();
      });
      document.querySelectorAll('.deep-scope-pill').forEach(p => {
        p.addEventListener('click', () => {
          scope = p.dataset.scope;
          document.querySelectorAll('.deep-scope-pill').forEach(x => x.classList.toggle('active', x === p));
          run();
        });
      });

      run();
      setTimeout(() => inp?.focus(), 20);
    },

    // ====================================================================
    // 4. CUSTOM PDF BRANDING & COVER THEME STUDIO
    // ====================================================================

    getPdfBrandingConfig() {
      const saved = (this.config && this.config.pdfBranding) || {};
      return {
        coverLayout: saved.coverLayout || 'executive',
        accentColor: saved.accentColor || '#5B5CE6',
        watermark: saved.watermark || '',
        headerBrand: saved.headerBrand || '',
        footerText: saved.footerText || '',
        logoDataUrl: saved.logoDataUrl || ''
      };
    },

    savePdfBrandingConfig(patch = {}, opts = {}) {
      this.config = this.config || {};
      this.config.pdfBranding = Object.assign({}, this.getPdfBrandingConfig(), patch);
      try {
        localStorage.setItem('DQD_CONFIG_OVERRIDE', JSON.stringify(this.config));
      } catch (e) {}
      if (!opts.silent) this.showToast('PDF Branding & Cover Theme saved', 'success');
      return this.config.pdfBranding;
    },

    drawPdfWatermark(pdf, watermarkText, pageWidth, pageHeight) {
      const txt = safeAscii(watermarkText).toUpperCase();
      if (!txt) return;
      try {
        pdf.saveGraphicsState();
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(46);
        pdf.setTextColor(218, 223, 234);
        pdf.text(txt, pageWidth / 2, pageHeight / 2, { align: 'center', angle: 35 });
        pdf.restoreGraphicsState();
      } catch (e) {}
    },

    renderPdfMiniCoverHtml(cfg) {
      const accent = this.escapeHtml(cfg.accentColor || '#5B5CE6');
      const brand = this.escapeHtml(cfg.headerBrand || this.config?.appName || 'Data Workspace Hub');
      const footer = this.escapeHtml(cfg.footerText || 'Enterprise Specification • Internal');
      const layout = cfg.coverLayout || 'executive';
      const logoHtml = cfg.logoDataUrl ? `<img src="${cfg.logoDataUrl}" alt="Logo" class="pdf-mini-logo">` : `<span class="pdf-mini-dot" style="background:${accent};"></span>`;
      const wm = cfg.watermark ? `<div class="pdf-mini-watermark">${this.escapeHtml(cfg.watermark)}</div>` : '';

      return `
        <div class="pdf-mini-cover is-${this.escapeHtml(layout)}" style="--pdf-accent:${accent};">
          ${wm}
          <div class="pdf-mini-top">${logoHtml}<span>${brand}</span></div>
          ${layout === 'minimal' ? `<div class="pdf-mini-leftbar" style="background:${accent};"></div>` : ''}
          <div class="pdf-mini-body">
            <div class="pdf-mini-kicker" style="color:${accent};">${layout.toUpperCase()} LAYOUT</div>
            <div class="pdf-mini-title">Revenue &amp; Pipeline Specification</div>
            ${layout === 'executive' ? `<div class="pdf-mini-kpis"><span style="border-top-color:${accent};"></span><span></span><span></span><span></span></div>` : ''}
            ${layout === 'compact' ? `<div class="pdf-mini-lines"><div></div><div></div><div style="width:72%;"></div></div>` : `<div class="pdf-mini-lines"><div></div><div style="width:80%;"></div></div>`}
          </div>
          <div class="pdf-mini-footer"><span>${footer}</span><span>Page 1</span></div>
        </div>
      `;
    },

    renderPdfThemeStudioHtml() {
      const cfg = this.getPdfBrandingConfig();
      const layouts = [
        { k: 'executive', title: 'Executive', desc: 'Hero + KPIs + TOC' },
        { k: 'minimal', title: 'Minimal', desc: 'Left accent bar' },
        { k: 'compact', title: 'Compact', desc: 'Flow directly on p.1' }
      ];
      return `
        <div class="pdf-theme-studio-grid">
          <div class="pdf-theme-controls">
            <div>
              <label class="form-label">Cover Layout</label>
              <div class="pdf-layout-cards">
                ${layouts.map(l => `<button type="button" class="pdf-layout-card ${cfg.coverLayout === l.k ? 'active' : ''}" data-pdf-layout="${l.k}"><strong>${l.title}</strong><span>${l.desc}</span></button>`).join('')}
              </div>
            </div>
            <div>
              <label class="form-label">Accent Color</label>
              <div class="pdf-swatch-row">
                ${BRANDING_SWATCHES.map(c => `<button type="button" class="pdf-swatch ${cfg.accentColor.toLowerCase() === c.toLowerCase() ? 'active' : ''}" data-pdf-color="${c}" style="background:${c};" title="${c}"></button>`).join('')}
                <input type="color" id="pdf-brand-color-picker" value="${this.escapeHtml(cfg.accentColor)}" title="Custom accent color">
              </div>
            </div>
            <div class="grid-cols-2" style="gap:10px;">
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label">Watermark</label>
                <select id="pdf-brand-watermark" class="form-control form-control-sm">
                  <option value="" ${!cfg.watermark ? 'selected' : ''}>None (Clean)</option>
                  <option value="DRAFT" ${cfg.watermark === 'DRAFT' ? 'selected' : ''}>DRAFT</option>
                  <option value="CONFIDENTIAL" ${cfg.watermark === 'CONFIDENTIAL' ? 'selected' : ''}>CONFIDENTIAL</option>
                  <option value="INTERNAL" ${cfg.watermark === 'INTERNAL' ? 'selected' : ''}>INTERNAL</option>
                  <option value="APPROVED" ${cfg.watermark === 'APPROVED' ? 'selected' : ''}>APPROVED</option>
                </select>
              </div>
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label">Header Brand Text</label>
                <input type="text" id="pdf-brand-header" class="form-control form-control-sm" value="${this.escapeHtml(cfg.headerBrand)}" placeholder="e.g. Acme Data Platform">
              </div>
            </div>
            <div class="form-group" style="margin-bottom:0;">
              <label class="form-label">Footer Text</label>
              <input type="text" id="pdf-brand-footer" class="form-control form-control-sm" value="${this.escapeHtml(cfg.footerText)}" placeholder="e.g. Internal Analytics • Do Not Distribute">
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <input type="file" id="pdf-brand-logo-input" accept="image/png,image/jpeg" style="display:none;">
              <button type="button" class="btn btn-outline btn-xs" id="btn-pdf-brand-upload-logo">🖼️ Upload Logo</button>
              <button type="button" class="btn btn-outline btn-xs" id="btn-pdf-brand-clear-logo">Clear Logo</button>
              <button type="button" class="btn btn-outline btn-xs" id="btn-pdf-brand-reset">Reset</button>
              <button type="button" class="btn btn-primary btn-sm" id="btn-pdf-brand-save" style="margin-left:auto;">Save Theme</button>
            </div>
          </div>
          <div class="pdf-theme-preview-col">
            <div style="font-size:11px;font-weight:700;color:var(--text-muted);margin-bottom:6px;text-transform:uppercase;">Live Cover Preview</div>
            <div id="pdf-theme-live-preview">${this.renderPdfMiniCoverHtml(cfg)}</div>
          </div>
        </div>
      `;
    },

    bindPdfThemeStudioEvents(root) {
      const scope = root || document;
      const state = Object.assign({}, this.getPdfBrandingConfig());
      const previewHost = scope.querySelector('#pdf-theme-live-preview') || document.getElementById('pdf-theme-live-preview');

      const refreshPreview = () => {
        if (previewHost) previewHost.innerHTML = this.renderPdfMiniCoverHtml(state);
      };

      scope.querySelectorAll('.pdf-layout-card').forEach(card => {
        card.addEventListener('click', () => {
          state.coverLayout = card.dataset.pdfLayout;
          scope.querySelectorAll('.pdf-layout-card').forEach(c => c.classList.toggle('active', c === card));
          refreshPreview();
        });
      });

      scope.querySelectorAll('.pdf-swatch').forEach(sw => {
        sw.addEventListener('click', () => {
          state.accentColor = sw.dataset.pdfColor;
          const picker = scope.querySelector('#pdf-brand-color-picker');
          if (picker) picker.value = state.accentColor;
          scope.querySelectorAll('.pdf-swatch').forEach(s => s.classList.toggle('active', s === sw));
          refreshPreview();
        });
      });

      scope.querySelector('#pdf-brand-color-picker')?.addEventListener('input', (e) => {
        state.accentColor = e.target.value;
        scope.querySelectorAll('.pdf-swatch').forEach(s => s.classList.remove('active'));
        refreshPreview();
      });
      scope.querySelector('#pdf-brand-watermark')?.addEventListener('change', (e) => { state.watermark = e.target.value; refreshPreview(); });
      scope.querySelector('#pdf-brand-header')?.addEventListener('input', (e) => { state.headerBrand = e.target.value; refreshPreview(); });
      scope.querySelector('#pdf-brand-footer')?.addEventListener('input', (e) => { state.footerText = e.target.value; refreshPreview(); });

      scope.querySelector('#btn-pdf-brand-upload-logo')?.addEventListener('click', () => {
        scope.querySelector('#pdf-brand-logo-input')?.click();
      });
      scope.querySelector('#pdf-brand-logo-input')?.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          state.logoDataUrl = String(reader.result || '');
          refreshPreview();
          this.showToast('Logo loaded into PDF preview', 'info');
        };
        reader.readAsDataURL(file);
        e.target.value = '';
      });
      scope.querySelector('#btn-pdf-brand-clear-logo')?.addEventListener('click', () => {
        state.logoDataUrl = '';
        refreshPreview();
      });
      scope.querySelector('#btn-pdf-brand-reset')?.addEventListener('click', () => {
        Object.assign(state, { coverLayout: 'executive', accentColor: '#5B5CE6', watermark: '', headerBrand: '', footerText: '', logoDataUrl: '' });
        this.savePdfBrandingConfig(state, { silent: true });
        this.showToast('PDF Branding reset to defaults', 'info');
        const wmSel = scope.querySelector('#pdf-brand-watermark'); if (wmSel) wmSel.value = '';
        const hIn = scope.querySelector('#pdf-brand-header'); if (hIn) hIn.value = '';
        const fIn = scope.querySelector('#pdf-brand-footer'); if (fIn) fIn.value = '';
        const cIn = scope.querySelector('#pdf-brand-color-picker'); if (cIn) cIn.value = '#5B5CE6';
        scope.querySelectorAll('.pdf-layout-card').forEach(c => c.classList.toggle('active', c.dataset.pdfLayout === 'executive'));
        scope.querySelectorAll('.pdf-swatch').forEach(s => s.classList.toggle('active', s.dataset.pdfColor === '#5B5CE6'));
        refreshPreview();
      });
      scope.querySelector('#btn-pdf-brand-save')?.addEventListener('click', () => {
        this.savePdfBrandingConfig(state);
      });
    },

    openPdfThemeStudioModal() {
      this.openModal('Custom PDF Branding & Cover Theme Studio', this.renderPdfThemeStudioHtml(), [
        { label: 'Close', class: 'btn-outline', action: () => this.closeModal() }
      ]);
      const modalBody = document.getElementById('modal-body-content') || document;
      this.bindPdfThemeStudioEvents(modalBody);
    },

    // ====================================================================
    // 5. CROSS-DOCUMENT ACTION TRACKER
    // ====================================================================

    _parseActionDateInfo(dateStr) {
      const raw = String(dateStr || '').trim();
      if (!raw) {
        return { raw: '', iso: '', dateObj: null, bucket: 'unscheduled', label: 'Unscheduled', daysDiff: null };
      }
      const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
      let parsed = null;
      let iso = '';
      if (isoMatch) {
        const y = parseInt(isoMatch[1], 10);
        const m = parseInt(isoMatch[2], 10) - 1;
        const d = parseInt(isoMatch[3], 10);
        parsed = new Date(y, m, d);
        if (!isNaN(parsed.getTime()) && parsed.getFullYear() === y && parsed.getMonth() === m && parsed.getDate() === d) {
          iso = `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
        } else {
          parsed = null;
        }
      } else {
        const tryDate = new Date(raw);
        if (!isNaN(tryDate.getTime())) {
          parsed = new Date(tryDate.getFullYear(), tryDate.getMonth(), tryDate.getDate());
          iso = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
        }
      }
      if (!parsed) {
        return { raw, iso: '', dateObj: null, bucket: 'unscheduled', label: raw, daysDiff: null };
      }
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const daysDiff = Math.round((parsed.getTime() - today.getTime()) / 86400000);
      if (daysDiff < 0) {
        return { raw, iso, dateObj: parsed, bucket: 'overdue', label: `Overdue (${Math.abs(daysDiff)}d)`, daysDiff };
      }
      if (daysDiff === 0) {
        return { raw, iso, dateObj: parsed, bucket: 'today', label: 'Due Today', daysDiff: 0 };
      }
      if (daysDiff <= 7) {
        return { raw, iso, dateObj: parsed, bucket: 'upcoming7', label: `In ${daysDiff}d`, daysDiff };
      }
      return { raw, iso, dateObj: parsed, bucket: 'later', label: iso, daysDiff };
    },

    collectAllBreakdownActions() {
      const results = [];
      const projectsById = {};
      (this.projects || []).forEach(p => {
        if (p && p.id) projectsById[p.id] = p;
      });

      const walkItems = (doc, proj, items, prefixWbs, parentTrail) => {
        if (!Array.isArray(items)) return;
        items.forEach((item, idx) => {
          if (!item || typeof item !== 'object') return;
          const wbs = prefixWbs ? `${prefixWbs}.${idx + 1}` : `${idx + 1}`;
          const title = String(item.title || '').trim() || '(Untitled Item)';
          const owner = String(item.owner || '').trim();
          const actionType = String(item.actionType || '').trim();
          const actionDate = String(item.actionDate || '').trim();
          const itemId = item.id || `wbs-${wbs}`;
          results.push({
            key: `${doc.id}::${itemId}::${wbs}`,
            docId: doc.id,
            docTitle: doc.title || doc.id,
            docMode: doc.docMode || 'breakdown',
            projectId: doc.projectId || '',
            projectName: proj ? (proj.name || 'Project') : '',
            projectColor: proj ? (proj.color || '#5B5CE6') : '',
            projectIcon: proj ? (proj.icon || '📁') : '',
            itemId,
            wbs,
            title,
            parentTrail: parentTrail.slice(),
            owner,
            actionType,
            actionDate,
            dateInfo: this._parseActionDateInfo(actionDate)
          });
          if (Array.isArray(item.children) && item.children.length > 0) {
            walkItems(doc, proj, item.children, wbs, parentTrail.concat([title]));
          }
        });
      };

      (this.documents || []).forEach(doc => {
        if (!doc || !doc.breakdown || !Array.isArray(doc.breakdown.items) || doc.breakdown.items.length === 0) return;
        const proj = doc.projectId ? projectsById[doc.projectId] : null;
        walkItems(doc, proj, doc.breakdown.items, '', []);
      });

      return results;
    },

    _findBreakdownItemById(items, targetId, prefixWbs = '') {
      if (!Array.isArray(items)) return null;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const wbs = prefixWbs ? `${prefixWbs}.${i + 1}` : `${i + 1}`;
        const curId = it.id || `wbs-${wbs}`;
        if (curId === targetId) return it;
        if (Array.isArray(it.children) && it.children.length > 0) {
          const found = this._findBreakdownItemById(it.children, targetId, wbs);
          if (found) return found;
        }
      }
      return null;
    },

    openActionItemInStudio(docId, itemId) {
      const doc = (this.documents || []).find(d => d.id === docId);
      if (!doc) {
        this.showToast('Document not found.', 'error');
        return;
      }
      this.currentDoc = doc;
      this.currentEditorTab = 'tab-breakdown';
      this.navigateTo('editor', { activeTab: 'tab-breakdown' });
      setTimeout(() => {
        const host = document.getElementById('tab-breakdown');
        if (!host) return;
        const safeId = String(itemId || '').replace(/"/g, '\\"');
        const el = host.querySelector(`[data-item-id="${safeId}"], [data-id="${safeId}"]`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.add('act-highlight-pulse');
          setTimeout(() => el.classList.remove('act-highlight-pulse'), 2200);
        }
      }, 180);
    },

    renderActionTracker(container) {
      container = container || document.getElementById('main-content-view');
      if (!container) return;

      const allActions = this.collectAllBreakdownActions();
      const filters = this._actionTrackerFilters || {
        scope: 'all',
        search: '',
        projectId: '',
        owner: '',
        actionType: '',
        sort: 'date_asc'
      };
      this._actionTrackerFilters = filters;

      const counts = {
        all: allActions.length,
        overdue: allActions.filter(a => a.dateInfo.bucket === 'overdue').length,
        upcoming7: allActions.filter(a => a.dateInfo.bucket === 'today' || a.dateInfo.bucket === 'upcoming7').length,
        scheduled: allActions.filter(a => a.dateInfo.bucket !== 'unscheduled').length,
        unscheduled: allActions.filter(a => a.dateInfo.bucket === 'unscheduled').length
      };

      const uniqueOwners = Array.from(new Set(allActions.map(a => a.owner).filter(Boolean))).sort((a, b) => a.localeCompare(b));
      const uniqueTypes = Array.from(new Set(allActions.map(a => a.actionType).filter(Boolean))).sort((a, b) => a.localeCompare(b));
      const projects = (this.projects || []).slice().sort((a, b) => (a.name || '').localeCompare(b.name || ''));

      let filtered = allActions.filter(a => {
        if (filters.scope === 'overdue' && a.dateInfo.bucket !== 'overdue') return false;
        if (filters.scope === 'upcoming7' && a.dateInfo.bucket !== 'today' && a.dateInfo.bucket !== 'upcoming7') return false;
        if (filters.scope === 'scheduled' && a.dateInfo.bucket === 'unscheduled') return false;
        if (filters.scope === 'unscheduled' && a.dateInfo.bucket !== 'unscheduled') return false;
        if (filters.projectId === '__unassigned__' && a.projectId) return false;
        if (filters.projectId && filters.projectId !== '__unassigned__' && a.projectId !== filters.projectId) return false;
        if (filters.owner && a.owner !== filters.owner) return false;
        if (filters.actionType && a.actionType !== filters.actionType) return false;
        if (filters.search) {
          const q = filters.search.toLowerCase();
          const hay = `${a.wbs} ${a.title} ${a.parentTrail.join(' ')} ${a.docTitle} ${a.projectName} ${a.owner} ${a.actionType} ${a.actionDate}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      const sortMode = filters.sort || 'date_asc';
      filtered.sort((a, b) => {
        if (sortMode === 'owner') {
          return (a.owner || 'zzz').localeCompare(b.owner || 'zzz') || a.docTitle.localeCompare(b.docTitle);
        }
        if (sortMode === 'doc') {
          return a.docTitle.localeCompare(b.docTitle) || a.wbs.localeCompare(b.wbs, undefined, { numeric: true });
        }
        const aTime = a.dateInfo.dateObj ? a.dateInfo.dateObj.getTime() : null;
        const bTime = b.dateInfo.dateObj ? b.dateInfo.dateObj.getTime() : null;
        if (aTime === null && bTime === null) return a.docTitle.localeCompare(b.docTitle) || a.wbs.localeCompare(b.wbs, undefined, { numeric: true });
        if (aTime === null) return 1;
        if (bTime === null) return -1;
        return sortMode === 'date_desc' ? (bTime - aTime) : (aTime - bTime);
      });

      const pillClass = (bucket) => {
        if (bucket === 'overdue') return 'act-date-overdue';
        if (bucket === 'today') return 'act-date-today';
        if (bucket === 'upcoming7') return 'act-date-upcoming';
        if (bucket === 'later') return 'act-date-later';
        return 'act-date-unscheduled';
      };

      container.innerHTML = `
        <div class="act-page-header">
          <div>
            <h2 style="margin:0;font-size:1.35rem;font-weight:800;color:var(--text-color);">Cross-Document Action Tracker</h2>
            <p style="margin:4px 0 0;font-size:0.86rem;color:var(--text-muted);">Aggregate agenda of every breakdown action, owner, action type, and target date across all documents and projects.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" id="btn-export-actions-csv">📥 Export CSV (${filtered.length})</button>
            <button type="button" class="btn btn-primary btn-sm" id="btn-act-new-breakdown">+ New Breakdown</button>
          </div>
        </div>

        <div class="act-kpi-grid">
          <button type="button" class="act-kpi-card ${filters.scope === 'all' ? 'active' : ''}" data-scope="all">
            <span class="act-kpi-label">All Actions</span>
            <span class="act-kpi-val">${counts.all}</span>
            <span class="act-kpi-sub">Across ${(new Set(allActions.map(a => a.docId))).size} doc(s)</span>
          </button>
          <button type="button" class="act-kpi-card ${filters.scope === 'overdue' ? 'active' : ''}" data-scope="overdue">
            <span class="act-kpi-label" style="color:#dc2626;">Overdue</span>
            <span class="act-kpi-val" style="color:#dc2626;">${counts.overdue}</span>
            <span class="act-kpi-sub">Past target date</span>
          </button>
          <button type="button" class="act-kpi-card ${filters.scope === 'upcoming7' ? 'active' : ''}" data-scope="upcoming7">
            <span class="act-kpi-label" style="color:#d97706;">Due in 7 Days</span>
            <span class="act-kpi-val" style="color:#d97706;">${counts.upcoming7}</span>
            <span class="act-kpi-sub">Today + next week</span>
          </button>
          <button type="button" class="act-kpi-card ${filters.scope === 'scheduled' ? 'active' : ''}" data-scope="scheduled">
            <span class="act-kpi-label" style="color:#059669;">Scheduled</span>
            <span class="act-kpi-val" style="color:#059669;">${counts.scheduled}</span>
            <span class="act-kpi-sub">With target date</span>
          </button>
          <button type="button" class="act-kpi-card ${filters.scope === 'unscheduled' ? 'active' : ''}" data-scope="unscheduled">
            <span class="act-kpi-label">Unscheduled</span>
            <span class="act-kpi-val">${counts.unscheduled}</span>
            <span class="act-kpi-sub">No date set yet</span>
          </button>
        </div>

        <div class="card" style="margin-bottom:16px;">
          <div class="card-body act-filter-bar">
            <input type="text" id="act-filter-search" class="form-control form-control-sm" placeholder="Search action, owner, doc, project..." value="${this.escapeHtml(filters.search)}" style="flex:1 1 220px;">
            <select id="act-filter-project" class="form-control form-control-sm" style="width:auto;min-width:150px;">
              <option value="">All Projects</option>
              <option value="__unassigned__" ${filters.projectId === '__unassigned__' ? 'selected' : ''}>Unassigned</option>
              ${projects.map(p => `<option value="${this.escapeHtml(p.id)}" ${filters.projectId === p.id ? 'selected' : ''}>${this.escapeHtml(p.icon || '📁')} ${this.escapeHtml(p.name)}</option>`).join('')}
            </select>
            <select id="act-filter-owner" class="form-control form-control-sm" style="width:auto;min-width:140px;">
              <option value="">All Owners</option>
              ${uniqueOwners.map(o => `<option value="${this.escapeHtml(o)}" ${filters.owner === o ? 'selected' : ''}>${this.escapeHtml(o)}</option>`).join('')}
            </select>
            <select id="act-filter-type" class="form-control form-control-sm" style="width:auto;min-width:140px;">
              <option value="">All Action Types</option>
              ${uniqueTypes.map(t => `<option value="${this.escapeHtml(t)}" ${filters.actionType === t ? 'selected' : ''}>${this.escapeHtml(t)}</option>`).join('')}
            </select>
            <select id="act-filter-sort" class="form-control form-control-sm" style="width:auto;min-width:145px;">
              <option value="date_asc" ${sortMode === 'date_asc' ? 'selected' : ''}>Date (Soonest)</option>
              <option value="date_desc" ${sortMode === 'date_desc' ? 'selected' : ''}>Date (Latest)</option>
              <option value="owner" ${sortMode === 'owner' ? 'selected' : ''}>Owner (A–Z)</option>
              <option value="doc" ${sortMode === 'doc' ? 'selected' : ''}>Document (A–Z)</option>
            </select>
            <button type="button" class="btn btn-outline btn-sm" id="btn-act-clear-filters">Reset</button>
          </div>
        </div>

        <div class="card">
          <div class="card-body table-responsive" style="padding:0;">
            ${filtered.length === 0 ? `
              <div style="padding:48px 24px;text-align:center;color:var(--text-muted);">
                <div style="font-size:2rem;margin-bottom:8px;">📅</div>
                <div style="font-weight:700;font-size:1rem;color:var(--text-color);margin-bottom:4px;">${allActions.length === 0 ? 'No breakdown actions yet' : 'No actions match your filters'}</div>
                <div style="font-size:0.86rem;margin-bottom:14px;">${allActions.length === 0 ? 'Create a Breakdown or Hybrid document to track owners, action types, and target dates here.' : 'Try clearing filters or selecting a different scope card above.'}</div>
                ${allActions.length === 0 ? `<button type="button" class="btn btn-primary btn-sm" id="btn-act-empty-new">+ Create Breakdown</button>` : `<button type="button" class="btn btn-outline btn-sm" id="btn-act-empty-clear">Clear Filters</button>`}
              </div>
            ` : `
              <table class="table-custom act-table">
                <thead>
                  <tr>
                    <th style="width:210px;">Date &amp; Urgency</th>
                    <th>WBS &amp; Action Item</th>
                    <th>Document &amp; Project</th>
                    <th style="width:150px;">Owner</th>
                    <th style="width:140px;">Action Type</th>
                    <th style="width:92px;text-align:right;">Go</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered.map(a => `
                    <tr>
                      <td>
                        <div style="display:flex;flex-direction:column;gap:4px;">
                          <span class="act-date-pill ${pillClass(a.dateInfo.bucket)}">${this.escapeHtml(a.dateInfo.label)}</span>
                          <input type="date" class="form-control form-control-sm act-inline-date" value="${this.escapeHtml(a.dateInfo.iso || '')}" data-doc-id="${this.escapeHtml(a.docId)}" data-item-id="${this.escapeHtml(a.itemId)}" title="Edit target action date inline">
                        </div>
                      </td>
                      <td>
                        <div style="display:flex;align-items:baseline;gap:8px;">
                          <span class="act-wbs-badge">${this.escapeHtml(a.wbs)}</span>
                          <strong style="color:var(--text-color);">${this.escapeHtml(a.title)}</strong>
                        </div>
                        ${a.parentTrail.length > 0 ? `<div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px;">${a.parentTrail.map(t => this.escapeHtml(t)).join(' › ')}</div>` : ''}
                      </td>
                      <td>
                        <button type="button" class="act-doc-link btn-act-open-item" data-doc-id="${this.escapeHtml(a.docId)}" data-item-id="${this.escapeHtml(a.itemId)}">
                          ${this.escapeHtml(a.docTitle)}
                        </button>
                        <div style="margin-top:4px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                          <span class="badge badge-info" style="font-size:0.68rem;">${this.escapeHtml(a.docMode)}</span>
                          ${a.projectName ? `<span class="badge" style="font-size:0.68rem;background:${this.escapeHtml(a.projectColor)}22;color:${this.escapeHtml(a.projectColor)};border:1px solid ${this.escapeHtml(a.projectColor)}44;">${this.escapeHtml(a.projectIcon)} ${this.escapeHtml(a.projectName)}</span>` : ''}
                        </div>
                      </td>
                      <td>${a.owner ? `<span class="act-owner-chip">${this.escapeHtml(a.owner)}</span>` : '<span style="color:var(--text-muted);font-size:0.8rem;">Unassigned</span>'}</td>
                      <td>${a.actionType ? `<span class="badge badge-neutral">${this.escapeHtml(a.actionType)}</span>` : '<span style="color:var(--text-muted);font-size:0.8rem;">—</span>'}</td>
                      <td style="text-align:right;">
                        <button type="button" class="btn btn-outline btn-sm btn-act-open-item" data-doc-id="${this.escapeHtml(a.docId)}" data-item-id="${this.escapeHtml(a.itemId)}">Open →</button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            `}
          </div>
        </div>
      `;

      // Events
      const refresh = () => this.renderActionTracker(container);

      container.querySelectorAll('.act-kpi-card').forEach(btn => {
        btn.addEventListener('click', () => {
          filters.scope = btn.dataset.scope || 'all';
          refresh();
        });
      });

      const searchEl = container.querySelector('#act-filter-search');
      if (searchEl) {
        let timer = null;
        searchEl.addEventListener('input', (e) => {
          filters.search = e.target.value;
          clearTimeout(timer);
          timer = setTimeout(() => {
            refresh();
            const restored = container.querySelector('#act-filter-search');
            if (restored) {
              restored.focus();
              restored.setSelectionRange(restored.value.length, restored.value.length);
            }
          }, 150);
        });
      }

      container.querySelector('#act-filter-project')?.addEventListener('change', (e) => { filters.projectId = e.target.value; refresh(); });
      container.querySelector('#act-filter-owner')?.addEventListener('change', (e) => { filters.owner = e.target.value; refresh(); });
      container.querySelector('#act-filter-type')?.addEventListener('change', (e) => { filters.actionType = e.target.value; refresh(); });
      container.querySelector('#act-filter-sort')?.addEventListener('change', (e) => { filters.sort = e.target.value; refresh(); });

      const clearAll = () => {
        this._actionTrackerFilters = { scope: 'all', search: '', projectId: '', owner: '', actionType: '', sort: 'date_asc' };
        refresh();
      };
      container.querySelector('#btn-act-clear-filters')?.addEventListener('click', clearAll);
      container.querySelector('#btn-act-empty-clear')?.addEventListener('click', clearAll);

      const newBrk = () => this.navigateTo('breakdown-studio', { createMode: 'wbs' });
      container.querySelector('#btn-act-new-breakdown')?.addEventListener('click', newBrk);
      container.querySelector('#btn-act-empty-new')?.addEventListener('click', newBrk);

      container.querySelectorAll('.btn-act-open-item').forEach(btn => {
        btn.addEventListener('click', () => {
          this.openActionItemInStudio(btn.dataset.docId, btn.dataset.itemId);
        });
      });

      container.querySelectorAll('.act-inline-date').forEach(input => {
        input.addEventListener('change', async (e) => {
          const docId = e.target.dataset.docId;
          const itemId = e.target.dataset.itemId;
          const newVal = e.target.value || '';
          const doc = (this.documents || []).find(d => d.id === docId);
          if (!doc || !doc.breakdown || !Array.isArray(doc.breakdown.items)) return;
          const item = this._findBreakdownItemById(doc.breakdown.items, itemId);
          if (!item) return;
          item.actionDate = newVal;
          doc.updatedAt = new Date().toISOString();
          await this.dbPut('documents', doc);
          this.updateSidebarBadges?.();
          this.showToast(newVal ? `Updated action date to ${newVal}` : 'Cleared action date', 'success');
          refresh();
        });
      });

      container.querySelector('#btn-export-actions-csv')?.addEventListener('click', () => {
        const header = ['WBS', 'Title', 'Owner', 'Action Type', 'Action Date', 'Urgency', 'Document', 'Project'];
        const csvLines = [header.join(',')];
        const esc = (v) => `"${String(typeof this.sanitizeCsv === 'function' ? this.sanitizeCsv(v) : (v || '')).replace(/"/g, '""')}"`;
        filtered.forEach(a => {
          csvLines.push([
            esc(a.wbs),
            esc(a.title),
            esc(a.owner),
            esc(a.actionType),
            esc(a.actionDate),
            esc(a.dateInfo.label),
            esc(a.docTitle),
            esc(a.projectName || 'Unassigned')
          ].join(','));
        });
        const filename = `workspace-actions-${new Date().toISOString().slice(0, 10)}.csv`;
        this.downloadBlob(new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' }), filename);
        this.showToast(`Exported ${filtered.length} actions to ${filename}`, 'success');
      });
    }
  };

  if (window.DQD_App) {
    Object.assign(window.DQD_App, WorkspaceProSuite);
  }
})();
