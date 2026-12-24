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

  const PROJECT_COLORS = [
    '#5B5CE6', '#4F46E5', '#7C3AED', '#EC4899',
    '#EF4444', '#F59E0B', '#10B981', '#14B8A6',
    '#0EA5E9', '#2563EB', '#334155', '#0F172A'
  ];
  const PROJECT_ICONS = [
    '📁', '🚀', '🛡️', '📊', '⚙️', '🧩', '🏛️', '🗂️',
    '🗄️', '📈', '🔬', '🌐', '⚡', '🎯', '📦', '🧠',
    '🔒', '💎', '🧭', '🏗️', '🛰️', '📋', '🏷️', '✨'
  ];
  const BRANDING_SWATCHES = ['#5B5CE6', '#10B981', '#0EA5E9', '#334155', '#DC2626'];

  function normalizeHex(hex, fallback = '#5B5CE6') {
    if (!hex || typeof hex !== 'string') return fallback;
    let h = hex.trim();
    if (!h.startsWith('#')) h = '#' + h;
    if (/^#[0-9a-fA-F]{3}$/.test(h)) {
      h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
    }
    return /^#[0-9a-fA-F]{6}$/.test(h) ? h.toUpperCase() : fallback;
  }

  function hexToHsl(hex) {
    const clean = normalizeHex(hex).slice(1);
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
      else if (max === g) h = ((b - r) / d + 2);
      else h = ((r - g) / d + 4);
      h *= 60;
    }
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
  }

  function hslToHex(h, s, l) {
    const hue = ((Number(h) % 360) + 360) % 360;
    const sat = Math.max(0, Math.min(100, Number(s))) / 100;
    const lig = Math.max(0, Math.min(100, Number(l))) / 100;
    const c = (1 - Math.abs(2 * lig - 1)) * sat;
    const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
    const m = lig - c / 2;
    let r = 0, g = 0, b = 0;
    if (hue < 60) { r = c; g = x; }
    else if (hue < 120) { r = x; g = c; }
    else if (hue < 180) { g = c; b = x; }
    else if (hue < 240) { g = x; b = c; }
    else if (hue < 300) { r = x; b = c; }
    else { r = c; b = x; }
    const toHex = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
    return (`#${toHex(r)}${toHex(g)}${toHex(b)}`).toUpperCase();
  }

  const PDF_BRANDING_DEFAULTS = {
    // Layout & visual style
    coverEnabled: true,
    coverLayout: 'executive',
    pageBreakAfterCover: true,
    accentColor: '#5B5CE6',
    secondaryColor: '#7C6FF7',
    coverBgColor: '#FFFFFF',
    coverTextColor: '#111827',
    borderStyle: 'none',
    fontFamily: 'helvetica',
    titleAlign: 'left',
    titleScale: 'normal',
    coverBgImageDataUrl: '',
    coverBgOpacity: 0.16,
    // Cover text & identity
    headerBrand: '',
    headerSubtitle: '',
    coverKicker: '',
    coverTitleOverride: '',
    coverSubtitleOverride: '',
    classificationBadge: '',
    preparedFor: '',
    preparedByOverride: '',
    coverDateMode: 'auto',
    coverCustomDate: '',
    footerText: '',
    // Cover section visibility
    showTopHeaderBar: true,
    showHeroIcon: true,
    showStatusPills: true,
    showSummaryCard: true,
    showKpiStrip: true,
    showMetadataMatrix: true,
    showTocCard: true,
    showCoverFooter: true,
    showPageNumbers: true,
    // Logo & watermark
    logoDataUrl: '',
    logoPosition: 'top-left',
    logoSize: 'md',
    watermark: '',
    watermarkCustom: '',
    watermarkAngle: 35,
    watermarkSize: 46,
    watermarkOnCoverOnly: false
  };

  const PDF_THEME_PRESETS = {
    saas_indigo: {
      label: 'SaaS Indigo',
      swatch: '#5B5CE6',
      cfg: {
        coverEnabled: true, coverLayout: 'executive', pageBreakAfterCover: true,
        accentColor: '#5B5CE6', secondaryColor: '#7C6FF7', coverBgColor: '#FFFFFF', coverTextColor: '#111827',
        borderStyle: 'none', fontFamily: 'helvetica', titleAlign: 'left', titleScale: 'normal',
        showTopHeaderBar: true, showHeroIcon: true, showStatusPills: true, showSummaryCard: true,
        showKpiStrip: true, showMetadataMatrix: true, showTocCard: true, showCoverFooter: true, showPageNumbers: true
      }
    },
    dark_boardroom: {
      label: 'Dark Boardroom',
      swatch: '#0F172A',
      cfg: {
        coverEnabled: true, coverLayout: 'dark-executive', pageBreakAfterCover: true,
        accentColor: '#38BDF8', secondaryColor: '#6366F1', coverBgColor: '#0F172A', coverTextColor: '#F8FAFC',
        borderStyle: 'top-bar', fontFamily: 'helvetica', titleAlign: 'left', titleScale: 'large',
        showTopHeaderBar: true, showHeroIcon: false, showStatusPills: true, showSummaryCard: true,
        showKpiStrip: true, showMetadataMatrix: true, showTocCard: true, showCoverFooter: true, showPageNumbers: true
      }
    },
    bold_corporate: {
      label: 'Bold Corporate',
      swatch: '#1E3A8A',
      cfg: {
        coverEnabled: true, coverLayout: 'bold-banner', pageBreakAfterCover: true,
        accentColor: '#1E3A8A', secondaryColor: '#0EA5E9', coverBgColor: '#FFFFFF', coverTextColor: '#0F172A',
        borderStyle: 'none', fontFamily: 'helvetica', titleAlign: 'left', titleScale: 'large',
        showTopHeaderBar: true, showHeroIcon: false, showStatusPills: true, showSummaryCard: true,
        showKpiStrip: true, showMetadataMatrix: true, showTocCard: true, showCoverFooter: true, showPageNumbers: true
      }
    },
    swiss_minimal: {
      label: 'Swiss Minimal',
      swatch: '#334155',
      cfg: {
        coverEnabled: true, coverLayout: 'minimal', pageBreakAfterCover: true,
        accentColor: '#334155', secondaryColor: '#64748B', coverBgColor: '#FFFFFF', coverTextColor: '#0F172A',
        borderStyle: 'left-bar', fontFamily: 'times', titleAlign: 'left', titleScale: 'xl',
        showTopHeaderBar: true, showHeroIcon: false, showStatusPills: false, showSummaryCard: true,
        showKpiStrip: false, showMetadataMatrix: true, showTocCard: true, showCoverFooter: true, showPageNumbers: true
      }
    },
    compact_engineer: {
      label: 'Compact Engineer',
      swatch: '#10B981',
      cfg: {
        coverEnabled: true, coverLayout: 'compact', pageBreakAfterCover: false,
        accentColor: '#10B981', secondaryColor: '#0EA5E9', coverBgColor: '#FFFFFF', coverTextColor: '#111827',
        borderStyle: 'top-bar', fontFamily: 'courier', titleAlign: 'left', titleScale: 'normal',
        showTopHeaderBar: true, showHeroIcon: true, showStatusPills: true, showSummaryCard: true,
        showKpiStrip: true, showMetadataMatrix: false, showTocCard: false, showCoverFooter: true, showPageNumbers: true
      }
    },
    centered_clean: {
      label: 'Centered Clean',
      swatch: '#5B5CE6',
      cfg: {
        coverEnabled: true, coverLayout: 'centered-minimal', pageBreakAfterCover: true,
        accentColor: '#5B5CE6', secondaryColor: '#7C6FF7', coverBgColor: '#FFFFFF', coverTextColor: '#111827',
        borderStyle: 'none', fontFamily: 'helvetica', titleAlign: 'center', titleScale: 'xl',
        logoPosition: 'hero', logoSize: 'lg',
        showTopHeaderBar: false, showHeroIcon: false, showStatusPills: false, showSummaryCard: false,
        showKpiStrip: false, showMetadataMatrix: false, showTocCard: false, showCoverFooter: false, showPageNumbers: true
      }
    }
  };

  function isHexDark(hex) {
    if (!hex || typeof hex !== 'string') return false;
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    if (h.length !== 6) return false;
    const n = parseInt(h, 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) < 128;
  }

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

    renderProjectAvatarHtml(proj, size = 'md') {
      const safeSize = ['xs', 'sm', 'md', 'lg'].includes(size) ? size : 'md';
      const color = normalizeHex(proj?.color || '#5B5CE6');
      const img = String(proj?.iconImage || '').trim();
      const esc = (v) => (typeof this.escapeHtml === 'function' ? this.escapeHtml(v) : String(v || ''));
      if (img && /^data:image\//i.test(img)) {
        return `<span class="prj-avatar prj-avatar-${safeSize} is-img" style="--prj-color:${esc(color)};"><img src="${esc(img)}" alt="${esc(proj?.name || 'Project')}"></span>`;
      }
      return `<span class="prj-avatar prj-avatar-${safeSize}" style="--prj-color:${esc(color)};">${esc(proj?.icon || '📁')}</span>`;
    },

    _resizeProjectImageFile(file, maxSize = 192) {
      return new Promise((resolve, reject) => {
        if (!file) { reject(new Error('No file selected.')); return; }
        if (file.size > 4 * 1024 * 1024) {
          reject(new Error('Image is too large (max 4 MB).'));
          return;
        }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          if (file.type === 'image/svg+xml') {
            resolve(dataUrl);
            return;
          }
          const img = new Image();
          img.onerror = () => resolve(dataUrl);
          img.onload = () => {
            try {
              const canvas = document.createElement('canvas');
              let w = img.naturalWidth || maxSize;
              let h = img.naturalHeight || maxSize;
              if (w > maxSize || h > maxSize) {
                const ratio = Math.min(maxSize / w, maxSize / h);
                w = Math.max(1, Math.round(w * ratio));
                h = Math.max(1, Math.round(h * ratio));
              }
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext('2d');
              ctx.clearRect(0, 0, w, h);
              ctx.drawImage(img, 0, 0, w, h);
              const out = canvas.toDataURL('image/png');
              resolve(out);
            } catch (e) {
              resolve(dataUrl);
            }
          };
          img.src = dataUrl;
        };
        reader.readAsDataURL(file);
      });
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
        iconImage: String(projectObj.iconImage || '').trim(),
        color: normalizeHex(projectObj.color || '#5B5CE6'),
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
      const state = {
        icon: existingProj?.icon || '📁',
        iconImage: (existingProj?.iconImage && /^data:image\//i.test(existingProj.iconImage)) ? existingProj.iconImage : '',
        visualMode: (existingProj?.iconImage && /^data:image\//i.test(existingProj.iconImage)) ? 'image' : 'icon',
        color: normalizeHex(existingProj?.color || '#5B5CE6'),
        selectedDocIds: new Set(
          isEdit ? (this.documents || []).filter(d => d.projectId === existingProj.id).map(d => d.id) : []
        ),
        docSearch: ''
      };
      const initialHsl = hexToHsl(state.color);
      const allDocs = (this.documents || []).slice().sort((a, b) =>
        String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''))
      );
      const projectsMap = {};
      (this.projects || []).forEach(p => { if (p && p.id) projectsMap[p.id] = p; });

      const buildPreviewAvatar = () => this.renderProjectAvatarHtml({
        name: document.getElementById('prj-in-name')?.value || existingProj?.name || 'Project',
        icon: state.icon,
        iconImage: state.visualMode === 'image' ? state.iconImage : '',
        color: state.color
      }, 'lg');

      const html = `
        <div class="prj-editor-modal">
          <!-- Live Preview Banner -->
          <div class="prj-editor-preview" id="prj-editor-preview" style="--prj-color:${this.escapeHtml(state.color)};">
            <div class="prj-editor-preview-bar" id="prj-preview-bar" style="background:${this.escapeHtml(state.color)};"></div>
            <div class="prj-editor-preview-inner">
              <div id="prj-preview-avatar">${this.renderProjectAvatarHtml({ name: existingProj?.name || 'New Project', icon: state.icon, iconImage: state.visualMode === 'image' ? state.iconImage : '', color: state.color }, 'lg')}</div>
              <div style="min-width:0;flex:1;">
                <div class="prj-editor-preview-title" id="prj-preview-title">${this.escapeHtml(existingProj?.name || 'New Project')}</div>
                <div class="prj-editor-preview-desc" id="prj-preview-desc">${this.escapeHtml(existingProj?.description || 'Live preview of how your project card will appear')}</div>
              </div>
              <span class="badge badge-info" id="prj-preview-doc-count" style="flex-shrink:0;">${state.selectedDocIds.size} doc${state.selectedDocIds.size === 1 ? '' : 's'}</span>
            </div>
          </div>

          <!-- Core Details -->
          <div class="prj-editor-section">
            <div class="form-group" style="margin-bottom:10px;">
              <label class="form-label required" for="prj-in-name">Project Name</label>
              <input type="text" id="prj-in-name" class="form-control" value="${this.escapeHtml(existingProj?.name || '')}" placeholder="e.g. Q1 Lakehouse Migration">
            </div>
            <div class="form-group" style="margin-bottom:8px;">
              <label class="form-label" for="prj-in-desc">Description</label>
              <textarea id="prj-in-desc" class="form-control" rows="2" placeholder="Scope, goals, or team context...">${this.escapeHtml(existingProj?.description || '')}</textarea>
            </div>
            <label class="hub-check-row" style="margin-top:2px;"><input type="checkbox" id="prj-in-pinned" ${existingProj?.pinned ? 'checked' : ''}> Pin this project to top</label>
          </div>

          <!-- Visual Identity & Smooth Color -->
          <div class="prj-editor-two-col">
            <!-- Icon OR Image Upload -->
            <div class="prj-editor-section">
              <div class="prj-section-head">
                <label class="form-label" style="margin:0;">Project Icon / Image</label>
                <div class="prj-mode-tabs" role="tablist">
                  <button type="button" class="prj-mode-tab ${state.visualMode === 'icon' ? 'active' : ''}" data-mode="icon" id="prj-tab-icon">😀 Icon</button>
                  <button type="button" class="prj-mode-tab ${state.visualMode === 'image' ? 'active' : ''}" data-mode="image" id="prj-tab-image">🖼️ Image</button>
                </div>
              </div>

              <div id="prj-panel-icon" style="${state.visualMode === 'icon' ? '' : 'display:none;'}">
                <div class="prj-icon-grid" id="prj-icon-grid">
                  ${PROJECT_ICONS.map(ic => `
                    <button type="button" class="prj-icon-option ${state.icon === ic ? 'active' : ''}" data-icon="${ic}" title="${ic}">${ic}</button>
                  `).join('')}
                </div>
              </div>

              <div id="prj-panel-image" style="${state.visualMode === 'image' ? '' : 'display:none;'}">
                <input type="file" id="prj-in-image-file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" style="display:none;">
                <div class="prj-image-dropzone" id="prj-image-dropzone">
                  <div id="prj-image-preview-wrap" style="${state.iconImage ? '' : 'display:none;'}">
                    <img id="prj-image-preview-img" src="${this.escapeHtml(state.iconImage)}" alt="Project image preview">
                  </div>
                  <div id="prj-image-empty-wrap" style="${state.iconImage ? 'display:none;' : ''}">
                    <div style="font-size:24px;margin-bottom:4px;">🖼️</div>
                    <div style="font-size:12.5px;font-weight:700;color:var(--text-color);">Click to upload or drag &amp; drop</div>
                    <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">PNG, JPG, WebP, GIF, or SVG (auto-resized)</div>
                  </div>
                  <div style="display:flex;gap:8px;justify-content:center;margin-top:10px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-outline btn-xs" id="btn-prj-choose-img">${state.iconImage ? 'Replace Image' : 'Choose Image'}</button>
                    <button type="button" class="btn btn-outline btn-xs" id="btn-prj-remove-img" style="color:#ef4444;${state.iconImage ? '' : 'display:none;'}">Remove</button>
                  </div>
                </div>
              </div>
            </div>

            <!-- Smooth Color Input -->
            <div class="prj-editor-section">
              <div class="prj-section-head">
                <label class="form-label" style="margin:0;">Accent Color</label>
                <span class="prj-color-hex-chip" id="prj-color-hex-chip" style="background:${this.escapeHtml(state.color)}18;color:${this.escapeHtml(state.color)};border-color:${this.escapeHtml(state.color)}44;">${this.escapeHtml(state.color)}</span>
              </div>

              <div class="prj-color-smooth-row">
                <label class="prj-color-well" title="Pick any custom color">
                  <input type="color" id="prj-in-color-picker" value="${this.escapeHtml(state.color)}">
                </label>
                <input type="text" id="prj-in-color-hex" class="form-control form-control-sm" value="${this.escapeHtml(state.color)}" maxlength="7" placeholder="#5B5CE6" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;text-transform:uppercase;flex:1;">
              </div>

              <div class="prj-hue-wrap">
                <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-muted);margin-bottom:4px;">
                  <span>Smooth Hue Slider</span>
                  <span id="prj-hue-deg">${initialHsl.h}°</span>
                </div>
                <input type="range" id="prj-in-color-hue" class="prj-hue-slider" min="0" max="360" step="1" value="${initialHsl.h}">
              </div>

              <div class="prj-color-swatches" id="prj-color-swatches">
                ${PROJECT_COLORS.map(c => `
                  <button type="button" class="prj-color-swatch ${state.color === normalizeHex(c) ? 'active' : ''}" data-color="${normalizeHex(c)}" style="background:${c};" title="${c}"></button>
                `).join('')}
              </div>
            </div>
          </div>

          <!-- Inline Document Selection -->
          <div class="prj-editor-section">
            <div class="prj-section-head" style="flex-wrap:wrap;gap:8px;">
              <label class="form-label" style="margin:0;">
                Include Documents &amp; Breakdowns
                <span class="badge badge-info" id="prj-doc-selected-badge" style="margin-left:6px;">${state.selectedDocIds.size} selected</span>
              </label>
              ${allDocs.length > 0 ? `
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                  <input type="text" id="prj-doc-picker-search" class="form-control form-control-sm" placeholder="Filter documents..." style="width:170px;">
                  <button type="button" class="btn btn-outline btn-xs" id="btn-prj-doc-sel-all">Select Visible</button>
                  <button type="button" class="btn btn-outline btn-xs" id="btn-prj-doc-clear">Clear</button>
                </div>
              ` : ''}
            </div>

            ${allDocs.length === 0 ? `
              <div style="padding:14px;text-align:center;color:var(--text-muted);font-size:12px;border:1px dashed var(--surface-border);border-radius:10px;background:var(--surface-alt);">
                No documents exist yet. Save this project now and add documents anytime.
              </div>
            ` : `
              <div class="prj-assign-list prj-editor-doc-list" id="prj-editor-doc-list">
                ${allDocs.map(d => {
                  const checked = state.selectedDocIds.has(d.id);
                  const otherProj = (d.projectId && d.projectId !== existingProj?.id) ? projectsMap[d.projectId] : null;
                  const searchText = `${d.title || ''} ${d.id || ''} ${d.docMode || ''} ${d.status || ''} ${otherProj?.name || ''}`.toLowerCase();
                  return `
                    <label class="prj-assign-row ${checked ? 'is-checked' : ''}" data-doc-search="${this.escapeHtml(searchText)}" data-doc-id="${this.escapeHtml(d.id)}">
                      <input type="checkbox" class="prj-editor-doc-chk" value="${this.escapeHtml(d.id)}" ${checked ? 'checked' : ''}>
                      <span style="flex:1;min-width:0;">
                        <strong style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${this.escapeHtml(d.title || d.id)}</strong>
                        <span style="font-size:11px;color:var(--text-muted);display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                          <span>${this.escapeHtml(d.id)}</span>
                          <span>&bull;</span>
                          <span>${this.escapeHtml(d.docMode || 'spec')}</span>
                          ${d.status ? `<span>&bull;</span><span>${this.escapeHtml(d.status)}</span>` : ''}
                        </span>
                      </span>
                      ${otherProj ? `<span class="badge badge-outline" style="font-size:10px;flex-shrink:0;" title="Will move from ${this.escapeHtml(otherProj.name)}">In: ${this.escapeHtml(otherProj.name)}</span>` : ''}
                    </label>
                  `;
                }).join('')}
              </div>
            `}
          </div>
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
              document.getElementById('prj-in-name')?.focus();
              return;
            }
            const iconImageToSave = (state.visualMode === 'image' && state.iconImage) ? state.iconImage : '';
            const saved = await this.saveProject({
              id: existingProj?.id,
              name,
              description: (document.getElementById('prj-in-desc')?.value || '').trim(),
              icon: state.icon || '📁',
              iconImage: iconImageToSave,
              color: normalizeHex(state.color || '#5B5CE6'),
              pinned: Boolean(document.getElementById('prj-in-pinned')?.checked)
            });

            // Sync document memberships selected inside the modal
            let updatedMembersCount = 0;
            const nowIso = new Date().toISOString();
            for (const doc of (this.documents || [])) {
              const shouldBelong = state.selectedDocIds.has(doc.id);
              const currentlyBelongs = doc.projectId === saved.id;
              if (shouldBelong && !currentlyBelongs) {
                doc.projectId = saved.id;
                doc.updatedAt = nowIso;
                try { await this.dbPut('documents', doc); } catch (e) {}
                if (this.currentDoc && this.currentDoc.id === doc.id) this.currentDoc.projectId = saved.id;
                updatedMembersCount++;
              } else if (!shouldBelong && currentlyBelongs) {
                doc.projectId = '';
                doc.updatedAt = nowIso;
                try { await this.dbPut('documents', doc); } catch (e) {}
                if (this.currentDoc && this.currentDoc.id === doc.id) this.currentDoc.projectId = '';
                updatedMembersCount++;
              }
            }

            this._activeProjectId = saved.id;
            this.updateSidebarBadges?.();
            this.closeModal();
            this.showToast(
              `Project "${saved.name}" saved${updatedMembersCount > 0 ? ` (${state.selectedDocIds.size} doc(s) linked)` : ''}`,
              'success'
            );
            if (this.currentView === 'projects') this.renderProjects(document.getElementById('main-content-view'));
            else if (this.currentView === 'documents') this.renderDocuments?.(document.getElementById('main-content-view'));
            else if (this.currentView === 'users') this.renderUserDirectory?.(document.getElementById('main-content-view'));
            else if (this.currentView === 'action-tracker') this.renderActionTracker?.(document.getElementById('main-content-view'));
          }
        }
      ], { size: 'lg' });

      // Live bindings inside modal
      const syncPreview = () => {
        const previewEl = document.getElementById('prj-editor-preview');
        const barEl = document.getElementById('prj-preview-bar');
        const avatarEl = document.getElementById('prj-preview-avatar');
        const titleEl = document.getElementById('prj-preview-title');
        const descEl = document.getElementById('prj-preview-desc');
        const docCountEl = document.getElementById('prj-preview-doc-count');
        const badgeEl = document.getElementById('prj-doc-selected-badge');

        const curName = (document.getElementById('prj-in-name')?.value || '').trim() || 'New Project';
        const curDesc = (document.getElementById('prj-in-desc')?.value || '').trim() || 'Live preview of how your project card will appear';
        if (previewEl) previewEl.style.setProperty('--prj-color', state.color);
        if (barEl) barEl.style.background = state.color;
        if (avatarEl) avatarEl.innerHTML = buildPreviewAvatar();
        if (titleEl) titleEl.textContent = curName;
        if (descEl) descEl.textContent = curDesc;
        const cnt = state.selectedDocIds.size;
        if (docCountEl) docCountEl.textContent = `${cnt} doc${cnt === 1 ? '' : 's'}`;
        if (badgeEl) badgeEl.textContent = `${cnt} selected`;
      };

      const applyColor = (newHex, source = '') => {
        const valid = normalizeHex(newHex, state.color);
        state.color = valid;
        const picker = document.getElementById('prj-in-color-picker');
        const hexIn = document.getElementById('prj-in-color-hex');
        const hueEl = document.getElementById('prj-in-color-hue');
        const hueDeg = document.getElementById('prj-hue-deg');
        const chip = document.getElementById('prj-color-hex-chip');

        if (picker && source !== 'picker') picker.value = valid;
        if (hexIn && source !== 'hex') hexIn.value = valid;
        const hsl = hexToHsl(valid);
        if (hueEl && source !== 'hue') hueEl.value = hsl.h;
        if (hueDeg) hueDeg.textContent = `${source === 'hue' ? (hueEl?.value || hsl.h) : hsl.h}°`;
        if (chip) {
          chip.textContent = valid;
          chip.style.background = `${valid}18`;
          chip.style.color = valid;
          chip.style.borderColor = `${valid}44`;
        }
        document.querySelectorAll('#prj-color-swatches .prj-color-swatch').forEach(sw => {
          sw.classList.toggle('active', normalizeHex(sw.dataset.color) === valid);
        });
        syncPreview();
      };

      document.getElementById('prj-in-name')?.addEventListener('input', syncPreview);
      document.getElementById('prj-in-desc')?.addEventListener('input', syncPreview);

      // Visual mode tabs (Icon vs Image)
      const setVisualMode = (mode) => {
        state.visualMode = mode === 'image' ? 'image' : 'icon';
        document.getElementById('prj-tab-icon')?.classList.toggle('active', state.visualMode === 'icon');
        document.getElementById('prj-tab-image')?.classList.toggle('active', state.visualMode === 'image');
        const pIcon = document.getElementById('prj-panel-icon');
        const pImg = document.getElementById('prj-panel-image');
        if (pIcon) pIcon.style.display = state.visualMode === 'icon' ? '' : 'none';
        if (pImg) pImg.style.display = state.visualMode === 'image' ? '' : 'none';
        syncPreview();
      };
      document.getElementById('prj-tab-icon')?.addEventListener('click', () => setVisualMode('icon'));
      document.getElementById('prj-tab-image')?.addEventListener('click', () => setVisualMode('image'));

      // Icon grid click
      document.querySelectorAll('#prj-icon-grid .prj-icon-option').forEach(btn => {
        btn.addEventListener('click', () => {
          state.icon = btn.dataset.icon || '📁';
          document.querySelectorAll('#prj-icon-grid .prj-icon-option').forEach(b => b.classList.toggle('active', b === btn));
          syncPreview();
        });
      });

      // Image upload & drag/drop
      const fileInput = document.getElementById('prj-in-image-file');
      const dropzone = document.getElementById('prj-image-dropzone');
      const handleImageFile = async (file) => {
        if (!file) return;
        if (!file.type.startsWith('image/')) {
          this.showToast('Please select a valid image file (PNG, JPG, WebP, GIF, or SVG).', 'warning');
          return;
        }
        try {
          const dataUrl = await this._resizeProjectImageFile(file, 192);
          state.iconImage = dataUrl;
          state.visualMode = 'image';
          const prevWrap = document.getElementById('prj-image-preview-wrap');
          const prevImg = document.getElementById('prj-image-preview-img');
          const emptyWrap = document.getElementById('prj-image-empty-wrap');
          const removeBtn = document.getElementById('btn-prj-remove-img');
          const chooseBtn = document.getElementById('btn-prj-choose-img');
          if (prevImg) prevImg.src = dataUrl;
          if (prevWrap) prevWrap.style.display = '';
          if (emptyWrap) emptyWrap.style.display = 'none';
          if (removeBtn) removeBtn.style.display = '';
          if (chooseBtn) chooseBtn.textContent = 'Replace Image';
          syncPreview();
          this.showToast('Project image loaded', 'success');
        } catch (err) {
          this.showToast(err.message || 'Could not process image', 'error');
        }
      };

      document.getElementById('btn-prj-choose-img')?.addEventListener('click', (e) => {
        e.stopPropagation();
        fileInput?.click();
      });
      dropzone?.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        fileInput?.click();
      });
      fileInput?.addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        if (f) handleImageFile(f);
        e.target.value = '';
      });
      dropzone?.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('is-dragover');
      });
      dropzone?.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
      dropzone?.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('is-dragover');
        const f = e.dataTransfer?.files && e.dataTransfer.files[0];
        if (f) handleImageFile(f);
      });
      document.getElementById('btn-prj-remove-img')?.addEventListener('click', (e) => {
        e.stopPropagation();
        state.iconImage = '';
        const prevWrap = document.getElementById('prj-image-preview-wrap');
        const prevImg = document.getElementById('prj-image-preview-img');
        const emptyWrap = document.getElementById('prj-image-empty-wrap');
        const removeBtn = document.getElementById('btn-prj-remove-img');
        const chooseBtn = document.getElementById('btn-prj-choose-img');
        if (prevImg) prevImg.src = '';
        if (prevWrap) prevWrap.style.display = 'none';
        if (emptyWrap) emptyWrap.style.display = '';
        if (removeBtn) removeBtn.style.display = 'none';
        if (chooseBtn) chooseBtn.textContent = 'Choose Image';
        syncPreview();
      });

      // Smooth color controls
      document.getElementById('prj-in-color-picker')?.addEventListener('input', (e) => applyColor(e.target.value, 'picker'));
      document.getElementById('prj-in-color-hex')?.addEventListener('input', (e) => {
        const raw = e.target.value.trim();
        if (/^#?[0-9a-fA-F]{6}$/.test(raw) || /^#?[0-9a-fA-F]{3}$/.test(raw)) {
          applyColor(raw, 'hex');
        }
      });
      document.getElementById('prj-in-color-hue')?.addEventListener('input', (e) => {
        const h = parseInt(e.target.value, 10) || 0;
        const curHsl = hexToHsl(state.color);
        const sat = Math.max(58, curHsl.s || 74);
        const lig = (curHsl.l < 25 || curHsl.l > 78) ? 54 : (curHsl.l || 54);
        applyColor(hslToHex(h, sat, lig), 'hue');
      });
      document.querySelectorAll('#prj-color-swatches .prj-color-swatch').forEach(sw => {
        sw.addEventListener('click', () => applyColor(sw.dataset.color, 'swatch'));
      });

      // Inline document picker search & selection
      const docSearchEl = document.getElementById('prj-doc-picker-search');
      const docRows = Array.from(document.querySelectorAll('#prj-editor-doc-list .prj-assign-row'));
      docSearchEl?.addEventListener('input', (e) => {
        const q = e.target.value.toLowerCase().trim();
        docRows.forEach(row => {
          row.style.display = (!q || (row.dataset.docSearch || '').includes(q)) ? '' : 'none';
        });
      });
      document.querySelectorAll('#prj-editor-doc-list .prj-editor-doc-chk').forEach(chk => {
        chk.addEventListener('change', () => {
          if (chk.checked) state.selectedDocIds.add(chk.value);
          else state.selectedDocIds.delete(chk.value);
          chk.closest('.prj-assign-row')?.classList.toggle('is-checked', chk.checked);
          syncPreview();
        });
      });
      document.getElementById('btn-prj-doc-sel-all')?.addEventListener('click', () => {
        docRows.forEach(row => {
          if (row.style.display === 'none') return;
          const chk = row.querySelector('.prj-editor-doc-chk');
          if (chk) {
            chk.checked = true;
            state.selectedDocIds.add(chk.value);
            row.classList.add('is-checked');
          }
        });
        syncPreview();
      });
      document.getElementById('btn-prj-doc-clear')?.addEventListener('click', () => {
        docRows.forEach(row => {
          const chk = row.querySelector('.prj-editor-doc-chk');
          if (chk) {
            chk.checked = false;
            state.selectedDocIds.delete(chk.value);
            row.classList.remove('is-checked');
          }
        });
        syncPreview();
      });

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
                      ${this.renderProjectAvatarHtml(p, 'md')}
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
                    ${this.renderProjectAvatarHtml(activeProj, 'md')}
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
              ${proj ? `<span class="doc-project-pill" style="border-color:${this.escapeHtml(proj.color)};">${this.renderProjectAvatarHtml(proj, 'xs')} ${this.escapeHtml(proj.name)}</span>` : ''}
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

      // Slide 2: Target Data Sources table
      if (entries.length > 0) {
        slides.push({
          title: `Target Data Sources (${entries.length})`,
          render: () => `
            <div class="ps-table-wrap">
              <table class="lp-table ps-sources-table">
                <thead><tr><th style="width:46px;">#</th><th>Catalog</th><th>Schema</th><th>Table</th><th>Full Table Path</th></tr></thead>
                <tbody>
                  ${entries.map((e, i) => `
                    <tr>
                      <td><span class="ps-idx-badge">${i + 1}</span></td>
                      <td>${this.escapeHtml(e.catalog || '—')}</td>
                      <td>${this.escapeHtml(e.schema || '—')}</td>
                      <td><strong>${this.escapeHtml(e.table || '—')}</strong></td>
                      <td><code class="ps-path-code">${this.escapeHtml(formatEntryPath(e) || '—')}</code></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `
        });
      }

      // Slide 3: Dedicated Executive Lineage & Architecture Flow Slide
      if (graph.nodes.length > 0) {
        const srcCount = graph.nodes.filter(n => n.kind === 'source').length;
        const tgtCount = graph.nodes.filter(n => n.kind === 'target').length;
        const stgCount = graph.nodes.filter(n => n.kind === 'stage').length;
        const nodesById = new Map(graph.nodes.map(n => [n.id, n]));

        slides.push({
          title: 'Data Lineage & Architecture Flow',
          isLineageSlide: true,
          wide: true,
          graph,
          render: (_brkMode, ctx = {}) => {
            const linZoom = Number(ctx.lineageZoom || 1);
            const linTheme = ctx.isDark ? 'dark' : 'light';
            const selId = String(ctx.selectedLineageNodeId || '').trim().toLowerCase();
            const selNode = selId ? nodesById.get(selId) : null;

            let inspectorHtml = `
              <div class="ps-lineage-hint">
                <span>💡 Click any node in the diagram to trace its upstream &amp; downstream lineage path and inspect details.</span>
              </div>
            `;
            if (selNode) {
              const upstream = graph.edges.filter(e => e.to === selNode.id).map(e => nodesById.get(e.from)).filter(Boolean);
              const downstream = graph.edges.filter(e => e.from === selNode.id).map(e => nodesById.get(e.to)).filter(Boolean);
              const metaItems = [];
              if (selNode.meta?.owner) metaItems.push(`<span><small>Owner:</small> <strong>${this.escapeHtml(selNode.meta.owner)}</strong></span>`);
              if (selNode.meta?.actionType) metaItems.push(`<span><small>Type:</small> <strong>${this.escapeHtml(selNode.meta.actionType)}</strong></span>`);
              if (selNode.meta?.actionDate) metaItems.push(`<span><small>Date:</small> <strong>${this.escapeHtml(selNode.meta.actionDate)}</strong></span>`);
              if (selNode.meta?.dialect) metaItems.push(`<span><small>Dialect:</small> <strong>${this.escapeHtml(selNode.meta.dialect)}</strong></span>`);

              inspectorHtml = `
                <div class="ps-lineage-inspector is-${this.escapeHtml(selNode.kind)}">
                  <div class="ps-lin-insp-head">
                    <div class="ps-lin-insp-title-row">
                      <span class="ps-lin-kind-badge is-${this.escapeHtml(selNode.kind)}">${this.escapeHtml(selNode.kind.toUpperCase())}</span>
                      <strong class="ps-lin-insp-title">${this.escapeHtml(selNode.label)}</strong>
                      ${selNode.fullPath ? `<code class="ps-path-code">${this.escapeHtml(selNode.fullPath)}</code>` : (selNode.sub ? `<span class="ps-lin-insp-sub">${this.escapeHtml(selNode.sub)}</span>` : '')}
                    </div>
                    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                      ${selNode.fullPath ? `<button type="button" class="btn btn-outline btn-xs" id="btn-ps-lin-copy-path" data-path="${this.escapeHtml(selNode.fullPath)}">Copy Path</button>` : ''}
                      <button type="button" class="btn btn-outline btn-xs" id="btn-ps-lin-clear-insp">Clear Focus</button>
                    </div>
                  </div>
                  ${metaItems.length > 0 ? `<div class="ps-lin-meta-row">${metaItems.join('')}</div>` : ''}
                  <div class="ps-lin-rel-grid">
                    <div class="ps-lin-rel-col">
                      <span class="ps-lin-rel-label">← Upstream (${upstream.length})</span>
                      <div class="ps-lin-rel-chips">
                        ${upstream.length > 0
                          ? upstream.map(u => `<button type="button" class="ps-lin-jump-chip is-${this.escapeHtml(u.kind)}" data-jump-node="${this.escapeHtml(u.id)}">${this.escapeHtml(u.label)}</button>`).join('')
                          : '<span class="ps-lin-none">Root / no upstream links</span>'}
                      </div>
                    </div>
                    <div class="ps-lin-rel-col">
                      <span class="ps-lin-rel-label">Downstream (${downstream.length}) →</span>
                      <div class="ps-lin-rel-chips">
                        ${downstream.length > 0
                          ? downstream.map(d => `<button type="button" class="ps-lin-jump-chip is-${this.escapeHtml(d.kind)}" data-jump-node="${this.escapeHtml(d.id)}">${this.escapeHtml(d.label)}</button>`).join('')
                          : '<span class="ps-lin-none">Leaf / no downstream links</span>'}
                      </div>
                    </div>
                  </div>
                </div>
              `;
            }

            return `
              <div class="ps-lineage-header">
                <div class="ps-lineage-stats">
                  <span class="ps-lineage-pill is-source"><i class="ps-lin-dot"></i><strong>${srcCount}</strong> Source${srcCount === 1 ? '' : 's'}</span>
                  <span class="ps-lineage-pill is-target"><i class="ps-lin-dot"></i><strong>${tgtCount}</strong> Target${tgtCount === 1 ? '' : 's'}</span>
                  ${stgCount > 0 ? `<span class="ps-lineage-pill is-stage"><i class="ps-lin-dot"></i><strong>${stgCount}</strong> Stage${stgCount === 1 ? '' : 's'}</span>` : ''}
                  <span class="ps-lineage-pill is-link"><strong>${graph.edges.length}</strong> Link${graph.edges.length === 1 ? '' : 's'}</span>
                </div>
                <div class="ps-lineage-controls">
                  ${selNode ? `<button type="button" class="btn btn-outline btn-xs" id="btn-ps-lin-clear" title="Clear node highlight">Reset Focus</button>` : ''}
                  <div class="ps-lin-zoom-grp">
                    <button type="button" class="btn btn-outline btn-xs" id="btn-ps-lin-zoom-out" title="Zoom out">−</button>
                    <span class="ps-lin-zoom-val" id="ps-lin-zoom-val">${Math.round(linZoom * 100)}%</span>
                    <button type="button" class="btn btn-outline btn-xs" id="btn-ps-lin-zoom-in" title="Zoom in">+</button>
                  </div>
                  <button type="button" class="btn btn-outline btn-xs" id="btn-ps-lin-fit" title="Fit diagram to slide">Fit</button>
                  <button type="button" class="btn btn-outline btn-xs" id="btn-ps-lin-export" title="Export lineage diagram as SVG">⬇ SVG</button>
                </div>
              </div>
              <div class="ps-lineage-stage" id="ps-lineage-stage">
                <div class="ps-lineage-canvas-inner" id="ps-lineage-canvas-inner">
                  ${this.renderLineageGraphSvg(graph, {
                    zoom: linZoom,
                    theme: linTheme,
                    presentation: true,
                    selectedNodeId: selId,
                    showColumnHeaders: true
                  })}
                </div>
              </div>
              ${inspectorHtml}
            `;
          }
        });
      }

      // Slide 4: Breakdown Structure & Timeline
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
      let lineageZoom = 1;
      let selectedLineageNodeId = '';
      let hasAutoFittedLineage = false;
      let isDark = document.documentElement.getAttribute('data-theme') === 'dark';

      const overlay = document.createElement('div');
      overlay.id = 'dqd-present-overlay';
      overlay.className = `dqd-present-overlay ${isDark ? 'is-dark' : ''}`;
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      document.body.appendChild(overlay);

      const computeFitZoom = () => {
        const stage = overlay.querySelector('#ps-lineage-stage');
        const svg = stage?.querySelector('svg');
        if (!stage || !svg) return 1;
        const baseW = Number(svg.getAttribute('data-base-w')) || 0;
        const availW = Math.max(280, stage.clientWidth - 40);
        if (!baseW) return 1;
        const fit = Math.min(1.08, Math.max(0.6, Math.round((availW / baseW) * 100) / 100));
        return fit;
      };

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
            <div class="present-slide ${s.wide ? 'is-wide-slide' : ''}">
              <div class="present-slide-title">${this.escapeHtml(s.title)}</div>
              <div class="present-slide-body">${s.render(brkSlideMode, { isDark, lineageZoom, selectedLineageNodeId })}</div>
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

        // Smart initial fit on Lineage slide when diagram exceeds stage width
        if (s.isLineageSlide && !hasAutoFittedLineage) {
          hasAutoFittedLineage = true;
          const fit = computeFitZoom();
          if (fit < 0.99) {
            lineageZoom = fit;
            render();
            return;
          }
        }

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

        // Lineage Slide Interactive Bindings
        if (s.isLineageSlide) {
          overlay.querySelector('#btn-ps-lin-zoom-in')?.addEventListener('click', () => {
            lineageZoom = Math.min(1.85, Math.round((lineageZoom + 0.15) * 100) / 100);
            render();
          });
          overlay.querySelector('#btn-ps-lin-zoom-out')?.addEventListener('click', () => {
            lineageZoom = Math.max(0.45, Math.round((lineageZoom - 0.15) * 100) / 100);
            render();
          });
          overlay.querySelector('#btn-ps-lin-fit')?.addEventListener('click', () => {
            lineageZoom = computeFitZoom();
            render();
          });
          overlay.querySelector('#btn-ps-lin-clear')?.addEventListener('click', () => {
            selectedLineageNodeId = '';
            render();
          });
          overlay.querySelector('#btn-ps-lin-clear-insp')?.addEventListener('click', () => {
            selectedLineageNodeId = '';
            render();
          });
          overlay.querySelector('#btn-ps-lin-export')?.addEventListener('click', () => {
            const svgEl = overlay.querySelector('#ps-lineage-stage svg');
            if (!svgEl) return;
            const blob = new Blob([svgEl.outerHTML], { type: 'image/svg+xml;charset=utf-8' });
            downloadBlob(blob, `${target.id || 'lineage'}-architecture.svg`);
            this.showToast('Lineage SVG exported', 'success');
          });
          overlay.querySelector('#btn-ps-lin-copy-path')?.addEventListener('click', (e) => {
            const p = e.currentTarget.dataset.path || '';
            if (p) navigator.clipboard?.writeText(p).then(() => this.showToast('Table path copied', 'success'));
          });
          overlay.querySelectorAll('.ps-lineage-node').forEach(nodeEl => {
            nodeEl.addEventListener('click', (e) => {
              e.stopPropagation();
              const nid = nodeEl.getAttribute('data-node-id') || '';
              selectedLineageNodeId = (selectedLineageNodeId === nid) ? '' : nid;
              render();
            });
          });
          overlay.querySelectorAll('[data-jump-node]').forEach(chip => {
            chip.addEventListener('click', () => {
              selectedLineageNodeId = chip.getAttribute('data-jump-node') || '';
              render();
            });
          });
          overlay.querySelector('#ps-lineage-stage')?.addEventListener('click', (e) => {
            if (e.target.closest('.ps-lineage-node')) return;
            if (selectedLineageNodeId) {
              selectedLineageNodeId = '';
              render();
            }
          });
        }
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
    // 4. CUSTOM PDF BRANDING & COVER THEME STUDIO (FULL COVER CONTROL)
    // ====================================================================

    getPdfBrandingConfig() {
      const saved = (this.config && this.config.pdfBranding) || {};
      return Object.assign({}, PDF_BRANDING_DEFAULTS, saved);
    },

    getEffectivePdfWatermark(cfg) {
      const c = cfg || this.getPdfBrandingConfig();
      const custom = String(c.watermarkCustom || '').trim();
      return custom || String(c.watermark || '').trim();
    },

    getEffectivePdfCoverDate(cfg, fallbackDate) {
      const c = cfg || this.getPdfBrandingConfig();
      if (c.coverDateMode === 'hide') return '';
      if (c.coverDateMode === 'custom' && String(c.coverCustomDate || '').trim()) {
        return String(c.coverCustomDate).trim();
      }
      return fallbackDate || new Date().toISOString().slice(0, 10);
    },

    isPdfColorDark(hex) {
      return isHexDark(hex);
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

    drawPdfWatermark(pdf, watermarkText, pageWidth, pageHeight, opts = {}) {
      const txt = safeAscii(watermarkText).toUpperCase();
      if (!txt) return;
      const angle = Number.isFinite(Number(opts.angle)) ? Number(opts.angle) : 35;
      const size = Math.max(18, Math.min(84, Number(opts.size) || 46));
      try {
        pdf.saveGraphicsState();
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(size);
        if (opts.darkSurface) {
          pdf.setTextColor(71, 85, 105);
        } else {
          pdf.setTextColor(218, 223, 234);
        }
        pdf.text(txt, pageWidth / 2, pageHeight / 2, { align: 'center', angle });
        pdf.restoreGraphicsState();
      } catch (e) {}
    },

    renderPdfMiniCoverHtml(cfg) {
      const c = Object.assign({}, PDF_BRANDING_DEFAULTS, cfg || {});
      const accent = this.escapeHtml(c.accentColor || '#5B5CE6');
      const secondary = this.escapeHtml(c.secondaryColor || '#7C6FF7');
      const bg = this.escapeHtml(c.coverBgColor || '#FFFFFF');
      const textCol = this.escapeHtml(c.coverTextColor || '#111827');
      const isDark = isHexDark(c.coverBgColor || '#FFFFFF');
      const mutedCol = isDark ? '#94a3b8' : '#64748b';
      const brand = this.escapeHtml(c.headerBrand || this.config?.appName || 'Data Workspace Hub');
      const brandSub = this.escapeHtml(c.headerSubtitle || 'Analytics Command Center');
      const kicker = this.escapeHtml(c.coverKicker || (c.coverLayout || 'executive').toUpperCase() + ' LAYOUT');
      const title = this.escapeHtml(c.coverTitleOverride || 'Revenue & Pipeline Specification');
      const subtitle = this.escapeHtml(c.coverSubtitleOverride || '');
      const classification = this.escapeHtml(c.classificationBadge || '');
      const prepFor = this.escapeHtml(c.preparedFor || '');
      const prepBy = this.escapeHtml(c.preparedByOverride || '');
      const dateStr = this.escapeHtml(this.getEffectivePdfCoverDate(c));
      const footer = this.escapeHtml(c.footerText || 'Enterprise Specification • Internal');
      const layout = c.coverLayout || 'executive';
      const border = c.borderStyle || 'none';
      const fontMap = {
        helvetica: "'Segoe UI', Arial, sans-serif",
        times: "Georgia, 'Times New Roman', serif",
        courier: "'Courier New', Consolas, monospace"
      };
      const fontCss = fontMap[c.fontFamily] || fontMap.helvetica;
      const logoSizePx = c.logoSize === 'lg' ? 24 : (c.logoSize === 'sm' ? 12 : 17);
      const logoHtml = c.logoDataUrl
        ? `<img src="${c.logoDataUrl}" alt="Logo" class="pdf-mini-logo" style="max-height:${logoSizePx}px;max-width:${logoSizePx * 2.5}px;">`
        : `<span class="pdf-mini-dot" style="background:${accent};width:${Math.max(8, Math.round(logoSizePx * 0.65))}px;height:${Math.max(8, Math.round(logoSizePx * 0.65))}px;"></span>`;
      const wmText = this.getEffectivePdfWatermark(c);
      const wmAngle = Number.isFinite(Number(c.watermarkAngle)) ? Number(c.watermarkAngle) : 35;
      const wmScale = Math.max(9, Math.min(26, Math.round((Number(c.watermarkSize) || 46) * 0.34)));
      const wm = wmText
        ? `<div class="pdf-mini-watermark" style="transform:rotate(${-wmAngle}deg);font-size:${wmScale}px;color:${isDark ? 'rgba(226,232,240,0.16)' : 'rgba(100,116,139,0.22)'};">${this.escapeHtml(wmText)}</div>`
        : '';

      if (c.coverEnabled === false) {
        return `
          <div class="pdf-mini-cover is-disabled" style="--pdf-accent:${accent};background:#ffffff;color:#1e293b;font-family:${fontCss};">
            ${wm}
            <div class="pdf-mini-top" style="border-bottom-color:${accent};">
              ${logoHtml}
              <div style="display:flex;flex-direction:column;line-height:1.1;">
                <span>${brand}</span>
                <span style="font-size:6.5px;color:#64748b;font-weight:500;">Cover disabled — flows directly into Section 1</span>
              </div>
            </div>
            <div class="pdf-mini-body" style="padding:10px 4px;">
              <div style="font-size:11px;font-weight:800;color:#0f172a;">${title}</div>
              <div class="pdf-mini-lines"><div></div><div></div><div style="width:72%;"></div><div></div><div style="width:88%;"></div><div></div></div>
            </div>
            ${c.showCoverFooter !== false ? `<div class="pdf-mini-footer"><span>${footer}</span><span>${c.showPageNumbers !== false ? 'Page 1' : ''}</span></div>` : ''}
          </div>
        `;
      }

      const alignClass = c.titleAlign === 'center' ? 'align-center' : '';
      const scaleClass = c.titleScale === 'xl' ? 'title-xl' : (c.titleScale === 'large' ? 'title-lg' : '');
      const borderClass = border !== 'none' ? `border-${border}` : '';
      const isBoldBanner = layout === 'bold-banner';
      const isSplitHero = layout === 'split-hero';
      const isCenteredMinimal = layout === 'centered-minimal';
      const bgImgHtml = c.coverBgImageDataUrl
        ? `<img src="${c.coverBgImageDataUrl}" alt="" class="pdf-mini-bg-img" style="opacity:${Math.max(0.04, Math.min(0.85, Number(c.coverBgOpacity) || 0.16))};">`
        : '';

      if (isCenteredMinimal) {
        const logoPos = c.logoPosition || 'hero';
        const desc = this.escapeHtml(c.coverSubtitleOverride || 'Comprehensive technical specification, target tables, and governance overview.');
        const centeredLogoSize = c.logoSize === 'lg' ? 30 : (c.logoSize === 'sm' ? 16 : 22);
        const centeredLogoHtml = c.logoDataUrl
          ? `<img src="${c.logoDataUrl}" alt="Logo" class="pdf-mini-centered-logo" style="max-height:${centeredLogoSize}px;max-width:${centeredLogoSize * 3.2}px;">`
          : `<div class="pdf-mini-centered-bars" style="--pdf-accent:${accent};--pdf-secondary:${secondary};"><span style="height:${Math.round(centeredLogoSize * 0.55)}px;background:${accent};"></span><span style="height:${centeredLogoSize}px;background:${secondary};"></span><span style="height:${Math.round(centeredLogoSize * 0.78)}px;background:${accent};"></span></div>`;
        const topLogoRowHtml = logoPos !== 'hero'
          ? `<div class="pdf-mini-centered-logo-row logo-${this.escapeHtml(logoPos)}">${centeredLogoHtml}</div>`
          : '';
        return `
          <div class="pdf-mini-cover is-centered-minimal ${borderClass}" style="--pdf-accent:${accent};--pdf-secondary:${secondary};background:${bg};color:${textCol};font-family:${fontCss};">
            ${bgImgHtml}
            ${wm}
            ${topLogoRowHtml}
            <div class="pdf-mini-centered-stack">
              ${logoPos === 'hero' ? `<div class="pdf-mini-hero-logo">${centeredLogoHtml}</div>` : ''}
              <div class="pdf-mini-centered-title ${scaleClass}" style="color:${textCol};">${title}</div>
              <div class="pdf-mini-centered-rule" style="background:${accent};"></div>
              <div class="pdf-mini-centered-desc" style="color:${mutedCol};">${desc}</div>
            </div>
            ${c.showCoverFooter === true ? `<div class="pdf-mini-footer" style="color:${mutedCol};border-top-color:${isDark ? 'rgba(255,255,255,0.14)' : '#e2e8f0'};"><span>${footer}</span><span>${c.showPageNumbers !== false ? 'Page 1' : ''}</span></div>` : ''}
          </div>
        `;
      }

      const logoPos = c.logoPosition || 'top-left';
      const headerContent = c.showTopHeaderBar !== false ? `
        <div class="pdf-mini-top logo-${this.escapeHtml(logoPos)}" style="${isBoldBanner ? 'color:#fff;border-bottom-color:rgba(255,255,255,0.22);' : `color:${textCol};border-bottom-color:${isDark ? 'rgba(255,255,255,0.14)' : '#e2e8f0'};`}">
          <div class="pdf-mini-brand-lockup">
            ${logoPos === 'top-left' || logoPos === 'top-center' ? logoHtml : ''}
            <div style="display:flex;flex-direction:column;line-height:1.1;">
              <span style="font-weight:800;">${brand}</span>
              <span style="font-size:6px;opacity:0.75;font-weight:500;">${brandSub}</span>
            </div>
          </div>
          <div class="pdf-mini-top-right-slot">
            ${classification ? `<span class="pdf-mini-class-badge" style="background:${isBoldBanner ? 'rgba(255,255,255,0.22)' : accent};color:#fff;">${classification}</span>` : ''}
            ${logoPos === 'top-right' ? logoHtml : ''}
          </div>
        </div>
      ` : '';

      const metaBits = [];
      if (prepFor) metaBits.push(`For: ${prepFor}`);
      if (prepBy) metaBits.push(`By: ${prepBy}`);
      if (dateStr) metaBits.push(dateStr);

      const heroTitleBlock = `
        <div class="pdf-mini-hero ${alignClass} ${scaleClass}" style="${isBoldBanner ? 'color:#fff;' : `color:${textCol};`}">
          ${logoPos === 'hero' ? `<div class="pdf-mini-hero-logo" style="margin-bottom:4px;">${logoHtml}</div>` : ''}
          ${c.showHeroIcon !== false && !isBoldBanner && logoPos !== 'hero' ? `<span class="pdf-mini-icon-tile" style="background:${isDark ? 'rgba(255,255,255,0.1)' : '#eef0fe'};border-color:${accent};"></span>` : ''}
          <div class="pdf-mini-kicker" style="color:${isBoldBanner ? 'rgba(255,255,255,0.88)' : accent};">${kicker}</div>
          <div class="pdf-mini-title" style="color:${isBoldBanner ? '#fff' : textCol};">${title}</div>
          ${subtitle ? `<div class="pdf-mini-sub" style="color:${isBoldBanner ? 'rgba(255,255,255,0.85)' : mutedCol};">${subtitle}</div>` : ''}
          ${c.showStatusPills !== false ? `<div class="pdf-mini-pills"><span>Active</span><span>High</span></div>` : ''}
          ${metaBits.length > 0 && !isSplitHero ? `<div class="pdf-mini-meta-line" style="color:${isBoldBanner ? 'rgba(255,255,255,0.82)' : mutedCol};">${metaBits.join(' • ')}</div>` : ''}
        </div>
      `;

      const sectionsHtml = `
        ${c.showSummaryCard !== false ? `<div class="pdf-mini-summary" style="background:${isDark ? 'rgba(255,255,255,0.06)' : '#eef0fe'};border-left-color:${accent};"><div style="background:${isDark ? 'rgba(255,255,255,0.22)' : '#cbd5e1'};"></div><div style="width:72%;background:${isDark ? 'rgba(255,255,255,0.15)' : '#cbd5e1'};"></div></div>` : ''}
        ${c.showKpiStrip !== false ? `<div class="pdf-mini-kpis"><span style="border-top-color:${accent};"></span><span style="border-top-color:${secondary};"></span><span></span><span></span></div>` : ''}
        ${c.showMetadataMatrix !== false ? `<div class="pdf-mini-matrix" style="border-color:${isDark ? 'rgba(255,255,255,0.14)' : '#e2e8f0'};"><div></div><div></div><div></div></div>` : ''}
        ${c.showTocCard !== false ? `<div class="pdf-mini-toc" style="background:${isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc'};border-left-color:${accent};"><span>§ 1 Data Sources</span><span>§ 2 SQL</span><span>§ 3 Governance</span></div>` : ''}
      `;

      if (isSplitHero) {
        const railLogoHtml = (logoPos === 'top-left' || logoPos === 'top-center')
          ? `<div class="pdf-mini-rail-logo logo-${this.escapeHtml(logoPos)}">${logoHtml}</div>`
          : '';
        const splitTopRightLogo = logoPos === 'top-right'
          ? `<div class="pdf-mini-split-top-logo">${logoHtml}</div>`
          : '';
        return `
          <div class="pdf-mini-cover is-split-hero ${borderClass}" style="--pdf-accent:${accent};--pdf-secondary:${secondary};background:${bg};color:${textCol};font-family:${fontCss};">
            ${bgImgHtml}
            ${wm}
            <div class="pdf-mini-split-grid">
              <div class="pdf-mini-rail" style="background:linear-gradient(180deg, ${accent}, ${secondary});">
                ${railLogoHtml}
                <div class="pdf-mini-rail-brand">${brand}</div>
                <div class="pdf-mini-rail-sub">${brandSub}</div>
                ${classification ? `<div class="pdf-mini-rail-pill">${classification}</div>` : ''}
                <div class="pdf-mini-rail-meta">
                  ${prepFor ? `<div><strong>For:</strong> ${prepFor}</div>` : ''}
                  ${prepBy ? `<div><strong>By:</strong> ${prepBy}</div>` : ''}
                  ${dateStr ? `<div>${dateStr}</div>` : ''}
                </div>
              </div>
              <div class="pdf-mini-split-main">
                ${splitTopRightLogo}
                ${heroTitleBlock}
                ${sectionsHtml}
                ${c.showCoverFooter !== false ? `<div class="pdf-mini-footer" style="color:${mutedCol};border-top-color:${isDark ? 'rgba(255,255,255,0.14)' : '#e2e8f0'};"><span>${footer}</span><span>${c.showPageNumbers !== false ? 'P.1' : ''}</span></div>` : ''}
              </div>
            </div>
          </div>
        `;
      }

      return `
        <div class="pdf-mini-cover is-${this.escapeHtml(layout)} ${borderClass}" style="--pdf-accent:${accent};--pdf-secondary:${secondary};background:${bg};color:${textCol};font-family:${fontCss};">
          ${bgImgHtml}
          ${wm}
          ${layout === 'minimal' && border === 'none' ? `<div class="pdf-mini-leftbar" style="background:${accent};"></div>` : ''}
          ${isBoldBanner ? `
            <div class="pdf-mini-banner" style="background:linear-gradient(135deg, ${accent}, ${secondary});">
              ${headerContent}
              ${heroTitleBlock}
            </div>
            <div class="pdf-mini-body">${sectionsHtml}</div>
          ` : `
            ${headerContent}
            <div class="pdf-mini-body">
              ${heroTitleBlock}
              ${sectionsHtml}
            </div>
          `}
          ${c.showCoverFooter !== false ? `<div class="pdf-mini-footer" style="color:${mutedCol};border-top-color:${isDark ? 'rgba(255,255,255,0.14)' : '#e2e8f0'};"><span>${footer}</span><span>${c.showPageNumbers !== false ? 'Page 1' : ''}</span></div>` : ''}
        </div>
      `;
    },

    renderPdfThemeStudioHtml() {
      const cfg = this.getPdfBrandingConfig();
      const layouts = [
        { k: 'executive', title: 'Executive', desc: 'Hero + KPIs + TOC' },
        { k: 'minimal', title: 'Minimal', desc: 'Left accent bar' },
        { k: 'compact', title: 'Compact', desc: 'Flow on page 1' },
        { k: 'bold-banner', title: 'Bold Banner', desc: 'Full top hero band' },
        { k: 'dark-executive', title: 'Dark Exec', desc: 'Slate night cover' },
        { k: 'split-hero', title: 'Split Hero', desc: 'Vertical brand rail' },
        { k: 'centered-minimal', title: 'Centered Clean', desc: 'Logo + Title + Desc only' }
      ];
      return `
        <div class="pdf-presets-bar">
          <span class="pdf-presets-label">Presets:</span>
          ${Object.entries(PDF_THEME_PRESETS).map(([k, p]) => `
            <button type="button" class="pdf-preset-chip" data-pdf-preset="${k}">
              <span class="pdf-preset-dot" style="background:${p.swatch};"></span>${this.escapeHtml(p.label)}
            </button>
          `).join('')}
        </div>

        <div class="pdf-theme-studio-grid">
          <div class="pdf-theme-controls">
            <div class="pdf-studio-tabs" role="tablist">
              <button type="button" class="pdf-studio-tab-btn active" data-studio-tab="layout">Layout &amp; Style</button>
              <button type="button" class="pdf-studio-tab-btn" data-studio-tab="content">Cover Text</button>
              <button type="button" class="pdf-studio-tab-btn" data-studio-tab="sections">Sections</button>
              <button type="button" class="pdf-studio-tab-btn" data-studio-tab="media">Logo &amp; Watermark</button>
            </div>

            <!-- TAB 1: LAYOUT & STYLE -->
            <div class="pdf-studio-pane active" data-studio-pane="layout">
              <div class="pdf-toggle-row-inline">
                <label class="pdf-toggle-item"><input type="checkbox" id="pdf-brand-cover-enabled" ${cfg.coverEnabled !== false ? 'checked' : ''}> Enable Cover Page</label>
                <label class="pdf-toggle-item"><input type="checkbox" id="pdf-brand-page-break" ${cfg.pageBreakAfterCover !== false ? 'checked' : ''}> Page Break After Cover</label>
              </div>
              <div>
                <label class="form-label">Cover Layout</label>
                <div class="pdf-layout-cards">
                  ${layouts.map(l => `<button type="button" class="pdf-layout-card ${cfg.coverLayout === l.k ? 'active' : ''}" data-pdf-layout="${l.k}"><strong>${l.title}</strong><span>${l.desc}</span></button>`).join('')}
                </div>
              </div>
              <div>
                <label class="form-label">Accent Swatches &amp; Palette</label>
                <div class="pdf-swatch-row" style="margin-bottom:8px;">
                  ${BRANDING_SWATCHES.map(c => `<button type="button" class="pdf-swatch ${cfg.accentColor.toLowerCase() === c.toLowerCase() ? 'active' : ''}" data-pdf-color="${c}" style="background:${c};" title="${c}"></button>`).join('')}
                </div>
                <div class="pdf-color-grid">
                  <label class="pdf-color-field"><span>Accent</span><input type="color" id="pdf-brand-color-picker" value="${this.escapeHtml(cfg.accentColor)}"></label>
                  <label class="pdf-color-field"><span>Secondary</span><input type="color" id="pdf-brand-secondary-color" value="${this.escapeHtml(cfg.secondaryColor)}"></label>
                  <label class="pdf-color-field"><span>Cover BG</span><input type="color" id="pdf-brand-bg-color" value="${this.escapeHtml(cfg.coverBgColor)}"></label>
                  <label class="pdf-color-field"><span>Cover Text</span><input type="color" id="pdf-brand-text-color" value="${this.escapeHtml(cfg.coverTextColor)}"></label>
                </div>
              </div>
              <div class="grid-cols-2" style="gap:10px;">
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Border / Frame</label>
                  <select id="pdf-brand-border-style" class="form-control form-control-sm">
                    <option value="none" ${cfg.borderStyle === 'none' ? 'selected' : ''}>None (Clean)</option>
                    <option value="top-bar" ${cfg.borderStyle === 'top-bar' ? 'selected' : ''}>Top Accent Bar</option>
                    <option value="left-bar" ${cfg.borderStyle === 'left-bar' ? 'selected' : ''}>Left Accent Bar</option>
                    <option value="full-frame" ${cfg.borderStyle === 'full-frame' ? 'selected' : ''}>Full Page Frame</option>
                    <option value="corner-accent" ${cfg.borderStyle === 'corner-accent' ? 'selected' : ''}>Corner Accents</option>
                  </select>
                </div>
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Font Family</label>
                  <select id="pdf-brand-font-family" class="form-control form-control-sm">
                    <option value="helvetica" ${cfg.fontFamily === 'helvetica' ? 'selected' : ''}>Helvetica (Modern Sans)</option>
                    <option value="times" ${cfg.fontFamily === 'times' ? 'selected' : ''}>Times (Editorial Serif)</option>
                    <option value="courier" ${cfg.fontFamily === 'courier' ? 'selected' : ''}>Courier (Technical Mono)</option>
                  </select>
                </div>
              </div>
              <div class="grid-cols-2" style="gap:10px;">
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Title Alignment</label>
                  <select id="pdf-brand-title-align" class="form-control form-control-sm">
                    <option value="left" ${cfg.titleAlign !== 'center' ? 'selected' : ''}>Left Aligned</option>
                    <option value="center" ${cfg.titleAlign === 'center' ? 'selected' : ''}>Centered</option>
                  </select>
                </div>
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Title Size Scale</label>
                  <select id="pdf-brand-title-scale" class="form-control form-control-sm">
                    <option value="normal" ${cfg.titleScale === 'normal' ? 'selected' : ''}>Normal (17pt)</option>
                    <option value="large" ${cfg.titleScale === 'large' ? 'selected' : ''}>Large (21pt)</option>
                    <option value="xl" ${cfg.titleScale === 'xl' ? 'selected' : ''}>Extra Large (25pt)</option>
                  </select>
                </div>
              </div>
              <div class="pdf-bg-img-box">
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                  <input type="file" id="pdf-brand-bg-img-input" accept="image/png,image/jpeg" style="display:none;">
                  <button type="button" class="btn btn-outline btn-xs" id="btn-pdf-brand-upload-bg">🖼️ Cover BG Image</button>
                  <button type="button" class="btn btn-outline btn-xs" id="btn-pdf-brand-clear-bg">Clear BG</button>
                  <div class="pdf-range-row" style="flex:1;min-width:140px;">
                    <span style="font-size:11px;color:var(--text-muted);">Opacity</span>
                    <input type="range" id="pdf-brand-bg-opacity" min="0.05" max="0.60" step="0.05" value="${Number(cfg.coverBgOpacity) || 0.16}">
                    <span id="pdf-brand-bg-opacity-val" style="font-size:11px;font-weight:700;min-width:30px;">${Math.round((Number(cfg.coverBgOpacity) || 0.16) * 100)}%</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- TAB 2: COVER TEXT & IDENTITY -->
            <div class="pdf-studio-pane" data-studio-pane="content">
              <div class="grid-cols-2" style="gap:10px;">
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Header Brand Text</label>
                  <input type="text" id="pdf-brand-header" class="form-control form-control-sm" value="${this.escapeHtml(cfg.headerBrand)}" placeholder="e.g. Acme Data Platform">
                </div>
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Header Subtitle</label>
                  <input type="text" id="pdf-brand-header-sub" class="form-control form-control-sm" value="${this.escapeHtml(cfg.headerSubtitle)}" placeholder="e.g. Analytics Command Center">
                </div>
              </div>
              <div class="grid-cols-2" style="gap:10px;">
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Eyebrow Kicker</label>
                  <input type="text" id="pdf-brand-kicker" class="form-control form-control-sm" value="${this.escapeHtml(cfg.coverKicker)}" placeholder="e.g. Q4 ARCHITECTURE BRIEF">
                </div>
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Classification Badge</label>
                  <input type="text" id="pdf-brand-classification" class="form-control form-control-sm" value="${this.escapeHtml(cfg.classificationBadge)}" placeholder="e.g. CONFIDENTIAL">
                </div>
              </div>
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label">Custom Cover Title <span style="font-weight:400;color:var(--text-muted);">(blank = document title)</span></label>
                <input type="text" id="pdf-brand-title" class="form-control form-control-sm" value="${this.escapeHtml(cfg.coverTitleOverride)}" placeholder="Override document title on cover...">
              </div>
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label">Cover Description / Subtitle <span style="font-weight:400;color:var(--text-muted);">(centered in Centered Clean)</span></label>
                <input type="text" id="pdf-brand-subtitle" class="form-control form-control-sm" value="${this.escapeHtml(cfg.coverSubtitleOverride)}" placeholder="Optional description beneath cover title">
              </div>
              <div class="grid-cols-2" style="gap:10px;">
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Prepared For</label>
                  <input type="text" id="pdf-brand-prepared-for" class="form-control form-control-sm" value="${this.escapeHtml(cfg.preparedFor)}" placeholder="e.g. Executive Steering Committee">
                </div>
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Prepared By <span style="font-weight:400;color:var(--text-muted);">(override)</span></label>
                  <input type="text" id="pdf-brand-prepared-by" class="form-control form-control-sm" value="${this.escapeHtml(cfg.preparedByOverride)}" placeholder="e.g. Data Platform Team">
                </div>
              </div>
              <div class="grid-cols-2" style="gap:10px;">
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Cover Date Mode</label>
                  <select id="pdf-brand-date-mode" class="form-control form-control-sm">
                    <option value="auto" ${cfg.coverDateMode === 'auto' ? 'selected' : ''}>Auto (Document / Today)</option>
                    <option value="custom" ${cfg.coverDateMode === 'custom' ? 'selected' : ''}>Custom Date Text</option>
                    <option value="hide" ${cfg.coverDateMode === 'hide' ? 'selected' : ''}>Hide Date on Cover</option>
                  </select>
                </div>
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Custom Date Value</label>
                  <input type="text" id="pdf-brand-custom-date" class="form-control form-control-sm" value="${this.escapeHtml(cfg.coverCustomDate)}" placeholder="e.g. December 2026 / Q4">
                </div>
              </div>
              <div class="form-group" style="margin-bottom:0;">
                <label class="form-label">Footer Text</label>
                <input type="text" id="pdf-brand-footer" class="form-control form-control-sm" value="${this.escapeHtml(cfg.footerText)}" placeholder="e.g. Internal Analytics • Do Not Distribute">
              </div>
            </div>

            <!-- TAB 3: COVER SECTIONS -->
            <div class="pdf-studio-pane" data-studio-pane="sections">
              <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px;">Toggle exactly which elements appear on the PDF cover page:</div>
              <div class="pdf-toggle-grid">
                <label class="pdf-toggle-item"><input type="checkbox" id="pdf-sec-top-header" ${cfg.showTopHeaderBar !== false ? 'checked' : ''}> Top Brand Header Bar</label>
                <label class="pdf-toggle-item"><input type="checkbox" id="pdf-sec-hero-icon" ${cfg.showHeroIcon !== false ? 'checked' : ''}> Hero Icon Tile</label>
                <label class="pdf-toggle-item"><input type="checkbox" id="pdf-sec-status-pills" ${cfg.showStatusPills !== false ? 'checked' : ''}> Status &amp; Priority Pills</label>
                <label class="pdf-toggle-item"><input type="checkbox" id="pdf-sec-summary" ${cfg.showSummaryCard !== false ? 'checked' : ''}> Executive Briefing Card</label>
                <label class="pdf-toggle-item"><input type="checkbox" id="pdf-sec-kpis" ${cfg.showKpiStrip !== false ? 'checked' : ''}> 4-Card KPI Strip</label>
                <label class="pdf-toggle-item"><input type="checkbox" id="pdf-sec-matrix" ${cfg.showMetadataMatrix !== false ? 'checked' : ''}> Governance Control Matrix</label>
                <label class="pdf-toggle-item"><input type="checkbox" id="pdf-sec-toc" ${cfg.showTocCard !== false ? 'checked' : ''}> Table of Contents Card</label>
                <label class="pdf-toggle-item"><input type="checkbox" id="pdf-sec-cover-footer" ${cfg.showCoverFooter !== false ? 'checked' : ''}> Cover Footer Line</label>
                <label class="pdf-toggle-item"><input type="checkbox" id="pdf-sec-page-numbers" ${cfg.showPageNumbers !== false ? 'checked' : ''}> Page Numbers</label>
              </div>
            </div>

            <!-- TAB 4: LOGO & WATERMARK -->
            <div class="pdf-studio-pane" data-studio-pane="media">
              <div class="pdf-media-group">
                <label class="form-label">Brand Logo</label>
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px;">
                  <input type="file" id="pdf-brand-logo-input" accept="image/png,image/jpeg" style="display:none;">
                  <button type="button" class="btn btn-outline btn-xs" id="btn-pdf-brand-upload-logo">🖼️ Upload Logo</button>
                  <button type="button" class="btn btn-outline btn-xs" id="btn-pdf-brand-clear-logo">Clear Logo</button>
                </div>
                <div class="grid-cols-2" style="gap:10px;">
                  <div class="form-group" style="margin-bottom:0;">
                    <label class="form-label">Logo Position</label>
                    <select id="pdf-brand-logo-pos" class="form-control form-control-sm">
                      <option value="top-left" ${cfg.logoPosition === 'top-left' ? 'selected' : ''}>Top Left</option>
                      <option value="top-right" ${cfg.logoPosition === 'top-right' ? 'selected' : ''}>Top Right</option>
                      <option value="top-center" ${cfg.logoPosition === 'top-center' ? 'selected' : ''}>Top Center</option>
                      <option value="hero" ${cfg.logoPosition === 'hero' ? 'selected' : ''}>Above Cover Title</option>
                    </select>
                  </div>
                  <div class="form-group" style="margin-bottom:0;">
                    <label class="form-label">Logo Size</label>
                    <select id="pdf-brand-logo-size" class="form-control form-control-sm">
                      <option value="sm" ${cfg.logoSize === 'sm' ? 'selected' : ''}>Small (20pt)</option>
                      <option value="md" ${cfg.logoSize === 'md' ? 'selected' : ''}>Medium (28pt)</option>
                      <option value="lg" ${cfg.logoSize === 'lg' ? 'selected' : ''}>Large (40pt)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div class="pdf-media-group">
                <label class="form-label">Watermark</label>
                <div class="grid-cols-2" style="gap:10px;margin-bottom:8px;">
                  <div class="form-group" style="margin-bottom:0;">
                    <label class="form-label" style="font-size:11px;">Preset</label>
                    <select id="pdf-brand-watermark" class="form-control form-control-sm">
                      <option value="" ${!cfg.watermark ? 'selected' : ''}>None (Clean)</option>
                      <option value="DRAFT" ${cfg.watermark === 'DRAFT' ? 'selected' : ''}>DRAFT</option>
                      <option value="CONFIDENTIAL" ${cfg.watermark === 'CONFIDENTIAL' ? 'selected' : ''}>CONFIDENTIAL</option>
                      <option value="INTERNAL" ${cfg.watermark === 'INTERNAL' ? 'selected' : ''}>INTERNAL</option>
                      <option value="APPROVED" ${cfg.watermark === 'APPROVED' ? 'selected' : ''}>APPROVED</option>
                    </select>
                  </div>
                  <div class="form-group" style="margin-bottom:0;">
                    <label class="form-label" style="font-size:11px;">Custom Text <span style="font-weight:400;color:var(--text-muted);">(overrides preset)</span></label>
                    <input type="text" id="pdf-brand-watermark-custom" class="form-control form-control-sm" value="${this.escapeHtml(cfg.watermarkCustom)}" placeholder="e.g. BOARD REVIEW">
                  </div>
                </div>
                <div class="grid-cols-2" style="gap:10px;margin-bottom:8px;">
                  <div class="pdf-range-row">
                    <span style="font-size:11px;color:var(--text-muted);min-width:38px;">Angle</span>
                    <input type="range" id="pdf-brand-watermark-angle" min="0" max="90" step="5" value="${Number.isFinite(Number(cfg.watermarkAngle)) ? Number(cfg.watermarkAngle) : 35}">
                    <span id="pdf-brand-watermark-angle-val" style="font-size:11px;font-weight:700;min-width:30px;">${Number.isFinite(Number(cfg.watermarkAngle)) ? Number(cfg.watermarkAngle) : 35}°</span>
                  </div>
                  <div class="pdf-range-row">
                    <span style="font-size:11px;color:var(--text-muted);min-width:38px;">Size</span>
                    <input type="range" id="pdf-brand-watermark-size" min="22" max="72" step="2" value="${Number(cfg.watermarkSize) || 46}">
                    <span id="pdf-brand-watermark-size-val" style="font-size:11px;font-weight:700;min-width:34px;">${Number(cfg.watermarkSize) || 46}pt</span>
                  </div>
                </div>
                <label class="pdf-toggle-item"><input type="checkbox" id="pdf-brand-watermark-cover-only" ${cfg.watermarkOnCoverOnly ? 'checked' : ''}> Show Watermark on Cover Page Only</label>
              </div>
            </div>

            <!-- Action Footer -->
            <div class="pdf-studio-actions">
              <input type="file" id="pdf-brand-import-input" accept=".json,.dqtheme.json" style="display:none;">
              <button type="button" class="btn btn-outline btn-xs" id="btn-pdf-brand-export-theme">📤 Export Theme</button>
              <button type="button" class="btn btn-outline btn-xs" id="btn-pdf-brand-import-theme">📥 Import Theme</button>
              <button type="button" class="btn btn-outline btn-xs" id="btn-pdf-brand-reset">Reset</button>
              <button type="button" class="btn btn-primary btn-sm" id="btn-pdf-brand-save" style="margin-left:auto;">Save Theme</button>
            </div>
          </div>

          <div class="pdf-theme-preview-col">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <span style="font-size:11px;font-weight:700;color:var(--text-muted);text-transform:uppercase;">Live Cover Preview</span>
              <span style="font-size:10px;color:var(--text-muted);">A4 Portrait</span>
            </div>
            <div id="pdf-theme-live-preview">${this.renderPdfMiniCoverHtml(cfg)}</div>
            <div class="pdf-preview-actions">
              <button type="button" class="btn btn-outline btn-sm" id="btn-pdf-brand-live-pdf" style="width:100%;">👁️ Preview Real PDF</button>
            </div>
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

      const syncAllInputs = () => {
        const setVal = (sel, v) => { const el = scope.querySelector(sel); if (el) el.value = v == null ? '' : String(v); };
        const setChk = (sel, v) => { const el = scope.querySelector(sel); if (el) el.checked = Boolean(v); };
        setChk('#pdf-brand-cover-enabled', state.coverEnabled !== false);
        setChk('#pdf-brand-page-break', state.pageBreakAfterCover !== false);
        setVal('#pdf-brand-color-picker', state.accentColor);
        setVal('#pdf-brand-secondary-color', state.secondaryColor);
        setVal('#pdf-brand-bg-color', state.coverBgColor);
        setVal('#pdf-brand-text-color', state.coverTextColor);
        setVal('#pdf-brand-border-style', state.borderStyle);
        setVal('#pdf-brand-font-family', state.fontFamily);
        setVal('#pdf-brand-title-align', state.titleAlign);
        setVal('#pdf-brand-title-scale', state.titleScale);
        setVal('#pdf-brand-bg-opacity', state.coverBgOpacity);
        const opVal = scope.querySelector('#pdf-brand-bg-opacity-val');
        if (opVal) opVal.textContent = `${Math.round((Number(state.coverBgOpacity) || 0.16) * 100)}%`;

        setVal('#pdf-brand-header', state.headerBrand);
        setVal('#pdf-brand-header-sub', state.headerSubtitle);
        setVal('#pdf-brand-kicker', state.coverKicker);
        setVal('#pdf-brand-classification', state.classificationBadge);
        setVal('#pdf-brand-title', state.coverTitleOverride);
        setVal('#pdf-brand-subtitle', state.coverSubtitleOverride);
        setVal('#pdf-brand-prepared-for', state.preparedFor);
        setVal('#pdf-brand-prepared-by', state.preparedByOverride);
        setVal('#pdf-brand-date-mode', state.coverDateMode);
        setVal('#pdf-brand-custom-date', state.coverCustomDate);
        setVal('#pdf-brand-footer', state.footerText);

        setChk('#pdf-sec-top-header', state.showTopHeaderBar !== false);
        setChk('#pdf-sec-hero-icon', state.showHeroIcon !== false);
        setChk('#pdf-sec-status-pills', state.showStatusPills !== false);
        setChk('#pdf-sec-summary', state.showSummaryCard !== false);
        setChk('#pdf-sec-kpis', state.showKpiStrip !== false);
        setChk('#pdf-sec-matrix', state.showMetadataMatrix !== false);
        setChk('#pdf-sec-toc', state.showTocCard !== false);
        setChk('#pdf-sec-cover-footer', state.showCoverFooter !== false);
        setChk('#pdf-sec-page-numbers', state.showPageNumbers !== false);

        setVal('#pdf-brand-logo-pos', state.logoPosition);
        setVal('#pdf-brand-logo-size', state.logoSize);
        setVal('#pdf-brand-watermark', state.watermark);
        setVal('#pdf-brand-watermark-custom', state.watermarkCustom);
        setVal('#pdf-brand-watermark-angle', state.watermarkAngle);
        const angVal = scope.querySelector('#pdf-brand-watermark-angle-val');
        if (angVal) angVal.textContent = `${state.watermarkAngle}°`;
        setVal('#pdf-brand-watermark-size', state.watermarkSize);
        const szVal = scope.querySelector('#pdf-brand-watermark-size-val');
        if (szVal) szVal.textContent = `${state.watermarkSize}pt`;
        setChk('#pdf-brand-watermark-cover-only', state.watermarkOnCoverOnly);

        scope.querySelectorAll('.pdf-layout-card').forEach(c => c.classList.toggle('active', c.dataset.pdfLayout === state.coverLayout));
        scope.querySelectorAll('.pdf-swatch').forEach(s => s.classList.toggle('active', s.dataset.pdfColor.toLowerCase() === String(state.accentColor || '').toLowerCase()));
      };

      // Sub-tab switching
      scope.querySelectorAll('.pdf-studio-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const target = btn.dataset.studioTab;
          scope.querySelectorAll('.pdf-studio-tab-btn').forEach(b => b.classList.toggle('active', b === btn));
          scope.querySelectorAll('.pdf-studio-pane').forEach(p => p.classList.toggle('active', p.dataset.studioPane === target));
        });
      });

      // One-click theme presets
      scope.querySelectorAll('.pdf-preset-chip').forEach(chip => {
        chip.addEventListener('click', () => {
          const preset = PDF_THEME_PRESETS[chip.dataset.pdfPreset];
          if (!preset) return;
          Object.assign(state, preset.cfg);
          syncAllInputs();
          refreshPreview();
          this.showToast(`Applied "${preset.label}" cover preset`, 'info');
        });
      });

      // Layout cards (with smart dark-executive BG swap)
      scope.querySelectorAll('.pdf-layout-card').forEach(card => {
        card.addEventListener('click', () => {
          const next = card.dataset.pdfLayout;
          state.coverLayout = next;
          if (next === 'dark-executive' && String(state.coverBgColor || '').toUpperCase() === '#FFFFFF') {
            state.coverBgColor = '#0F172A';
            state.coverTextColor = '#F8FAFC';
          } else if (next !== 'dark-executive' && String(state.coverBgColor || '').toUpperCase() === '#0F172A') {
            state.coverBgColor = '#FFFFFF';
            state.coverTextColor = '#111827';
          }
          if (next === 'centered-minimal') {
            state.titleAlign = 'center';
            state.logoPosition = 'hero';
          }
          syncAllInputs();
          refreshPreview();
        });
      });

      // Accent swatches
      scope.querySelectorAll('.pdf-swatch').forEach(sw => {
        sw.addEventListener('click', () => {
          state.accentColor = sw.dataset.pdfColor;
          const picker = scope.querySelector('#pdf-brand-color-picker');
          if (picker) picker.value = state.accentColor;
          scope.querySelectorAll('.pdf-swatch').forEach(s => s.classList.toggle('active', s === sw));
          refreshPreview();
        });
      });

      const bindVal = (sel, key, ev = 'input', transform) => {
        const el = scope.querySelector(sel);
        if (!el) return;
        el.addEventListener(ev, (e) => {
          state[key] = transform ? transform(e.target.value) : e.target.value;
          refreshPreview();
        });
      };
      const bindChk = (sel, key) => {
        const el = scope.querySelector(sel);
        if (!el) return;
        el.addEventListener('change', (e) => {
          state[key] = Boolean(e.target.checked);
          refreshPreview();
        });
      };

      // Tab 1 bindings
      bindChk('#pdf-brand-cover-enabled', 'coverEnabled');
      bindChk('#pdf-brand-page-break', 'pageBreakAfterCover');
      scope.querySelector('#pdf-brand-color-picker')?.addEventListener('input', (e) => {
        state.accentColor = e.target.value;
        scope.querySelectorAll('.pdf-swatch').forEach(s => s.classList.remove('active'));
        refreshPreview();
      });
      bindVal('#pdf-brand-secondary-color', 'secondaryColor');
      bindVal('#pdf-brand-bg-color', 'coverBgColor');
      bindVal('#pdf-brand-text-color', 'coverTextColor');
      bindVal('#pdf-brand-border-style', 'borderStyle', 'change');
      bindVal('#pdf-brand-font-family', 'fontFamily', 'change');
      bindVal('#pdf-brand-title-align', 'titleAlign', 'change');
      bindVal('#pdf-brand-title-scale', 'titleScale', 'change');
      scope.querySelector('#pdf-brand-bg-opacity')?.addEventListener('input', (e) => {
        state.coverBgOpacity = parseFloat(e.target.value) || 0.16;
        const lbl = scope.querySelector('#pdf-brand-bg-opacity-val');
        if (lbl) lbl.textContent = `${Math.round(state.coverBgOpacity * 100)}%`;
        refreshPreview();
      });

      scope.querySelector('#btn-pdf-brand-upload-bg')?.addEventListener('click', () => {
        scope.querySelector('#pdf-brand-bg-img-input')?.click();
      });
      scope.querySelector('#pdf-brand-bg-img-input')?.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          state.coverBgImageDataUrl = String(reader.result || '');
          refreshPreview();
          this.showToast('Cover background image loaded', 'info');
        };
        reader.readAsDataURL(file);
        e.target.value = '';
      });
      scope.querySelector('#btn-pdf-brand-clear-bg')?.addEventListener('click', () => {
        state.coverBgImageDataUrl = '';
        refreshPreview();
      });

      // Tab 2 bindings
      bindVal('#pdf-brand-header', 'headerBrand');
      bindVal('#pdf-brand-header-sub', 'headerSubtitle');
      bindVal('#pdf-brand-kicker', 'coverKicker');
      bindVal('#pdf-brand-classification', 'classificationBadge');
      bindVal('#pdf-brand-title', 'coverTitleOverride');
      bindVal('#pdf-brand-subtitle', 'coverSubtitleOverride');
      bindVal('#pdf-brand-prepared-for', 'preparedFor');
      bindVal('#pdf-brand-prepared-by', 'preparedByOverride');
      bindVal('#pdf-brand-date-mode', 'coverDateMode', 'change');
      bindVal('#pdf-brand-custom-date', 'coverCustomDate');
      bindVal('#pdf-brand-footer', 'footerText');

      // Tab 3 bindings
      bindChk('#pdf-sec-top-header', 'showTopHeaderBar');
      bindChk('#pdf-sec-hero-icon', 'showHeroIcon');
      bindChk('#pdf-sec-status-pills', 'showStatusPills');
      bindChk('#pdf-sec-summary', 'showSummaryCard');
      bindChk('#pdf-sec-kpis', 'showKpiStrip');
      bindChk('#pdf-sec-matrix', 'showMetadataMatrix');
      bindChk('#pdf-sec-toc', 'showTocCard');
      bindChk('#pdf-sec-cover-footer', 'showCoverFooter');
      bindChk('#pdf-sec-page-numbers', 'showPageNumbers');

      // Tab 4 bindings
      bindVal('#pdf-brand-logo-pos', 'logoPosition', 'change');
      bindVal('#pdf-brand-logo-size', 'logoSize', 'change');
      bindVal('#pdf-brand-watermark', 'watermark', 'change');
      bindVal('#pdf-brand-watermark-custom', 'watermarkCustom');
      scope.querySelector('#pdf-brand-watermark-angle')?.addEventListener('input', (e) => {
        state.watermarkAngle = parseInt(e.target.value, 10) || 0;
        const lbl = scope.querySelector('#pdf-brand-watermark-angle-val');
        if (lbl) lbl.textContent = `${state.watermarkAngle}°`;
        refreshPreview();
      });
      scope.querySelector('#pdf-brand-watermark-size')?.addEventListener('input', (e) => {
        state.watermarkSize = parseInt(e.target.value, 10) || 46;
        const lbl = scope.querySelector('#pdf-brand-watermark-size-val');
        if (lbl) lbl.textContent = `${state.watermarkSize}pt`;
        refreshPreview();
      });
      bindChk('#pdf-brand-watermark-cover-only', 'watermarkOnCoverOnly');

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

      // Theme Export / Import (.dqtheme.json)
      scope.querySelector('#btn-pdf-brand-export-theme')?.addEventListener('click', () => {
        const payload = {
          format: 'DQD_PDF_THEME',
          version: '2.0',
          exportedAt: new Date().toISOString(),
          pdfBranding: Object.assign({}, PDF_BRANDING_DEFAULTS, state)
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        downloadBlob(blob, `pdf-cover-theme-${new Date().toISOString().slice(0, 10)}.dqtheme.json`);
        this.showToast('Exported PDF cover theme (.dqtheme.json)', 'success');
      });

      scope.querySelector('#btn-pdf-brand-import-theme')?.addEventListener('click', () => {
        scope.querySelector('#pdf-brand-import-input')?.click();
      });
      scope.querySelector('#pdf-brand-import-input')?.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || '{}'));
            const themeObj = parsed.pdfBranding || parsed;
            if (!themeObj || typeof themeObj !== 'object') throw new Error('Invalid theme file');
            Object.assign(state, PDF_BRANDING_DEFAULTS, themeObj);
            syncAllInputs();
            refreshPreview();
            this.showToast('Imported PDF cover theme — click Save Theme to apply', 'success');
          } catch (err) {
            this.showToast('Failed to import theme: ' + err.message, 'error');
          }
        };
        reader.readAsText(file);
        e.target.value = '';
      });

      // Preview Real PDF (temporarily applies unsaved studio state for preview)
      scope.querySelector('#btn-pdf-brand-live-pdf')?.addEventListener('click', () => {
        if (typeof this.generatePdfReport !== 'function') return;
        const prev = Object.assign({}, this.getPdfBrandingConfig());
        this.config = this.config || {};
        this.config.pdfBranding = Object.assign({}, PDF_BRANDING_DEFAULTS, state);
        try {
          const sampleDoc = this.currentDoc || (this.documents && this.documents[0]) || {
            id: 'SAMPLE-COVER',
            title: state.coverTitleOverride || 'Revenue & Pipeline Specification',
            docMode: 'spec',
            status: 'Active',
            priority: 'High',
            version: '1.0',
            businessDomain: 'Data Platform',
            owner: state.preparedByOverride || 'Data Team',
            executiveSummary: 'Preview generated from Custom PDF Branding & Cover Theme Studio.',
            dataSource: { tableEntries: [{ catalog: 'iceberg', schema: 'prod', table: 'fct_revenue' }] },
            sqlQueries: [],
            approvals: [],
            screenshots: []
          };
          const buf = this.generatePdfReport(sampleDoc, { returnArrayBuffer: true });
          if (buf && typeof this.openPdfPreviewModal === 'function') {
            this.openPdfPreviewModal({
              arrayBuffer: buf,
              title: 'PDF Cover Theme Preview',
              filename: `cover-theme-preview-${new Date().toISOString().slice(0, 10)}.pdf`
            });
          } else if (buf) {
            this.showToast('PDF generated (live preview modal unavailable)', 'info');
          }
        } finally {
          this.config.pdfBranding = prev;
        }
      });

      scope.querySelector('#btn-pdf-brand-reset')?.addEventListener('click', () => {
        Object.assign(state, PDF_BRANDING_DEFAULTS);
        this.savePdfBrandingConfig(state, { silent: true });
        this.showToast('PDF Branding reset to defaults', 'info');
        syncAllInputs();
        refreshPreview();
      });
      scope.querySelector('#btn-pdf-brand-save')?.addEventListener('click', () => {
        this.savePdfBrandingConfig(state);
      });
    },

    openPdfThemeStudioModal() {
      this.openModal('Custom PDF Branding & Cover Theme Studio', this.renderPdfThemeStudioHtml(), [
        { label: 'Close', class: 'btn-outline', action: () => this.closeModal() }
      ], { size: 'xl' });
      const modalBody = document.getElementById('modal-body-content') || document;
      this.bindPdfThemeStudioEvents(modalBody);
    },

    // ====================================================================
    // 5. CROSS-DOCUMENT ACTION TRACKER
    // ====================================================================

    _parseActionDateInfo(dateStr) {
      const raw = String(dateStr || '').trim();
      if (!raw) {
        return {
          raw: '',
          iso: '',
          dateObj: null,
          hasDate: false,
          isStandardDate: false,
          bucket: 'undated',
          displayDate: 'No date',
          monthKey: '',
          monthLabel: ''
        };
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
        if (!isNaN(tryDate.getTime()) && /\d{4}/.test(raw)) {
          parsed = new Date(tryDate.getFullYear(), tryDate.getMonth(), tryDate.getDate());
          iso = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
        }
      }
      if (!parsed) {
        return {
          raw,
          iso: '',
          dateObj: null,
          hasDate: true,
          isStandardDate: false,
          bucket: 'custom',
          displayDate: raw,
          monthKey: '__custom__',
          monthLabel: 'Custom Text'
        };
      }
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthLabel = `${months[parsed.getMonth()]} ${parsed.getFullYear()}`;
      const displayDate = `${months[parsed.getMonth()]} ${parsed.getDate()}, ${parsed.getFullYear()}`;
      const monthKey = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
      return {
        raw,
        iso,
        dateObj: parsed,
        hasDate: true,
        isStandardDate: true,
        bucket: 'dated',
        displayDate,
        monthKey,
        monthLabel
      };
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
            projectImage: proj ? (proj.iconImage || '') : '',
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
        monthKey: '',
        sort: 'date_asc'
      };
      this._actionTrackerFilters = filters;

      const uniqueDocs = new Set(allActions.map(a => a.docId));
      const uniqueOwners = Array.from(new Set(allActions.map(a => a.owner).filter(Boolean))).sort((a, b) => a.localeCompare(b));
      const uniqueTypes = Array.from(new Set(allActions.map(a => a.actionType).filter(Boolean))).sort((a, b) => a.localeCompare(b));
      const uniqueProjectsCovered = new Set(allActions.map(a => a.projectId).filter(Boolean));
      const projects = (this.projects || []).slice().sort((a, b) => (a.name || '').localeCompare(b.name || ''));

      const counts = {
        all: allActions.length,
        dated: allActions.filter(a => a.dateInfo.hasDate).length,
        undated: allActions.filter(a => !a.dateInfo.hasDate).length,
        assigned: allActions.filter(a => Boolean(a.owner)).length,
        unassigned: allActions.filter(a => !a.owner).length
      };
      const datedPct = counts.all > 0 ? Math.round((counts.dated / counts.all) * 100) : 0;
      const assignedPct = counts.all > 0 ? Math.round((counts.assigned / counts.all) * 100) : 0;

      // Insights aggregations across all actions
      const ownerStatsMap = new Map();
      const typeStatsMap = new Map();
      const monthStatsMap = new Map();
      allActions.forEach(a => {
        const oKey = a.owner || 'Unassigned';
        ownerStatsMap.set(oKey, (ownerStatsMap.get(oKey) || 0) + 1);
        if (a.actionType) {
          typeStatsMap.set(a.actionType, (typeStatsMap.get(a.actionType) || 0) + 1);
        }
        if (a.dateInfo.isStandardDate && a.dateInfo.monthKey) {
          const prev = monthStatsMap.get(a.dateInfo.monthKey) || { key: a.dateInfo.monthKey, label: a.dateInfo.monthLabel, count: 0 };
          prev.count++;
          monthStatsMap.set(a.dateInfo.monthKey, prev);
        }
      });
      const customTextCount = allActions.filter(a => a.dateInfo.bucket === 'custom').length;
      const topOwners = Array.from(ownerStatsMap.entries())
        .map(([owner, count]) => ({ owner, count, pct: counts.all > 0 ? Math.round((count / counts.all) * 100) : 0 }))
        .sort((a, b) => {
          if (a.owner === 'Unassigned' && b.owner !== 'Unassigned') return 1;
          if (b.owner === 'Unassigned' && a.owner !== 'Unassigned') return -1;
          return b.count - a.count || a.owner.localeCompare(b.owner);
        })
        .slice(0, 5);
      const topTypes = Array.from(typeStatsMap.entries())
        .map(([type, count]) => ({ type, count }))
        .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type))
        .slice(0, 8);
      const topMonths = Array.from(monthStatsMap.values())
        .sort((a, b) => a.key.localeCompare(b.key))
        .slice(0, 6);

      let filtered = allActions.filter(a => {
        if (filters.scope === 'dated' && !a.dateInfo.hasDate) return false;
        if (filters.scope === 'undated' && a.dateInfo.hasDate) return false;
        if (filters.scope === 'assigned' && !a.owner) return false;
        if (filters.scope === 'unassigned' && Boolean(a.owner)) return false;
        if (filters.projectId === '__unassigned__' && a.projectId) return false;
        if (filters.projectId && filters.projectId !== '__unassigned__' && a.projectId !== filters.projectId) return false;
        if (filters.owner && a.owner !== filters.owner) return false;
        if (filters.actionType && a.actionType !== filters.actionType) return false;
        if (filters.monthKey === '__custom__' && a.dateInfo.bucket !== 'custom') return false;
        if (filters.monthKey && filters.monthKey !== '__custom__' && a.dateInfo.monthKey !== filters.monthKey) return false;
        if (filters.search) {
          const q = filters.search.toLowerCase();
          const hay = `${a.wbs} ${a.title} ${a.parentTrail.join(' ')} ${a.docTitle} ${a.projectName} ${a.owner} ${a.actionType} ${a.actionDate} ${a.dateInfo.displayDate}`.toLowerCase();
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
        if (sortMode === 'type') {
          return (a.actionType || 'zzz').localeCompare(b.actionType || 'zzz') || a.docTitle.localeCompare(b.docTitle);
        }
        const aTime = a.dateInfo.dateObj ? a.dateInfo.dateObj.getTime() : null;
        const bTime = b.dateInfo.dateObj ? b.dateInfo.dateObj.getTime() : null;
        if (aTime === null && bTime === null) return a.docTitle.localeCompare(b.docTitle) || a.wbs.localeCompare(b.wbs, undefined, { numeric: true });
        if (aTime === null) return 1;
        if (bTime === null) return -1;
        return sortMode === 'date_desc' ? (bTime - aTime) : (aTime - bTime);
      });

      const hasActiveFilters = Boolean(
        filters.scope !== 'all' || filters.search || filters.projectId || filters.owner || filters.actionType || filters.monthKey
      );

      container.innerHTML = `
        <div class="act-page-header">
          <div>
            <h2 style="margin:0;font-size:1.35rem;font-weight:800;color:var(--text-color);">Cross-Document Action Tracker</h2>
            <p style="margin:4px 0 0;font-size:0.86rem;color:var(--text-muted);">Overview of every breakdown action, owner, action type, and reference date across all documents and projects. Dates are informational metadata.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" id="btn-export-actions-csv">📥 Export CSV (${filtered.length})</button>
            <button type="button" class="btn btn-primary btn-sm" id="btn-act-new-breakdown">+ New Breakdown</button>
          </div>
        </div>

        <!-- Informational KPI / Scope Cards -->
        <div class="act-kpi-grid">
          <button type="button" class="act-kpi-card ${filters.scope === 'all' ? 'active' : ''}" data-scope="all">
            <span class="act-kpi-label">All Actions</span>
            <span class="act-kpi-val">${counts.all}</span>
            <span class="act-kpi-sub">Across ${uniqueDocs.size} doc${uniqueDocs.size === 1 ? '' : 's'}</span>
          </button>
          <button type="button" class="act-kpi-card ${filters.scope === 'dated' ? 'active' : ''}" data-scope="dated">
            <span class="act-kpi-label" style="color:#2563eb;">With Date</span>
            <span class="act-kpi-val" style="color:#2563eb;">${counts.dated}</span>
            <span class="act-kpi-sub">${datedPct}% have date info</span>
          </button>
          <button type="button" class="act-kpi-card ${filters.scope === 'undated' ? 'active' : ''}" data-scope="undated">
            <span class="act-kpi-label">No Date</span>
            <span class="act-kpi-val">${counts.undated}</span>
            <span class="act-kpi-sub">No date recorded</span>
          </button>
          <button type="button" class="act-kpi-card ${filters.scope === 'assigned' ? 'active' : ''}" data-scope="assigned">
            <span class="act-kpi-label" style="color:#059669;">Assigned</span>
            <span class="act-kpi-val" style="color:#059669;">${counts.assigned}</span>
            <span class="act-kpi-sub">${uniqueOwners.length} distinct owner${uniqueOwners.length === 1 ? '' : 's'}</span>
          </button>
          <button type="button" class="act-kpi-card ${filters.scope === 'unassigned' ? 'active' : ''}" data-scope="unassigned">
            <span class="act-kpi-label" style="color:#64748b;">Unassigned</span>
            <span class="act-kpi-val">${counts.unassigned}</span>
            <span class="act-kpi-sub">No owner set</span>
          </button>
        </div>

        ${allActions.length > 0 ? `
          <!-- 3-Column Action Insights Panel -->
          <div class="act-insights-grid">
            <!-- Insight 1: Top Owners -->
            <div class="act-insight-card">
              <div class="act-insight-head">
                <span class="act-insight-title">👥 Top Owners</span>
                <span class="act-insight-meta">${uniqueOwners.length} named</span>
              </div>
              <div class="act-bar-list">
                ${topOwners.map(o => {
                  const isUnassigned = o.owner === 'Unassigned';
                  const isActive = isUnassigned ? filters.scope === 'unassigned' : filters.owner === o.owner;
                  return `
                    <button type="button" class="act-bar-row ${isActive ? 'active' : ''}" data-insight-owner="${this.escapeHtml(isUnassigned ? '__unassigned__' : o.owner)}" title="Filter by ${this.escapeHtml(o.owner)}">
                      <div class="act-bar-label-row">
                        <span class="act-bar-name">${this.escapeHtml(o.owner)}</span>
                        <span class="act-bar-count">${o.count} <small>(${o.pct}%)</small></span>
                      </div>
                      <div class="act-bar-track">
                        <div class="act-bar-fill ${isUnassigned ? 'is-muted' : ''}" style="width:${Math.max(4, o.pct)}%;"></div>
                      </div>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <!-- Insight 2: Action Types -->
            <div class="act-insight-card">
              <div class="act-insight-head">
                <span class="act-insight-title">🏷️ Action Types</span>
                <span class="act-insight-meta">${uniqueTypes.length} distinct</span>
              </div>
              ${topTypes.length === 0 ? `
                <div class="act-insight-empty">No action types recorded yet.</div>
              ` : `
                <div class="act-chip-cloud">
                  ${topTypes.map(t => `
                    <button type="button" class="act-type-chip ${filters.actionType === t.type ? 'active' : ''}" data-insight-type="${this.escapeHtml(t.type)}" title="Filter by ${this.escapeHtml(t.type)}">
                      <span>${this.escapeHtml(t.type)}</span>
                      <strong>${t.count}</strong>
                    </button>
                  `).join('')}
                </div>
              `}
            </div>

            <!-- Insight 3: Date & Coverage Insights -->
            <div class="act-insight-card">
              <div class="act-insight-head">
                <span class="act-insight-title">🗓️ Date &amp; Coverage</span>
                <span class="act-insight-meta">${uniqueProjectsCovered.size} project${uniqueProjectsCovered.size === 1 ? '' : 's'}</span>
              </div>
              <div class="act-coverage-strip">
                <div class="act-cov-pill">
                  <strong>${assignedPct}%</strong>
                  <span>Assigned</span>
                </div>
                <div class="act-cov-pill">
                  <strong>${datedPct}%</strong>
                  <span>With Date</span>
                </div>
                <div class="act-cov-pill">
                  <strong>${uniqueDocs.size}</strong>
                  <span>Documents</span>
                </div>
              </div>
              ${(topMonths.length > 0 || customTextCount > 0) ? `
                <div class="act-period-label">Reference Date Periods</div>
                <div class="act-chip-cloud">
                  ${topMonths.map(m => `
                    <button type="button" class="act-month-chip ${filters.monthKey === m.key ? 'active' : ''}" data-insight-month="${this.escapeHtml(m.key)}">
                      <span>${this.escapeHtml(m.label)}</span>
                      <strong>${m.count}</strong>
                    </button>
                  `).join('')}
                  ${customTextCount > 0 ? `
                    <button type="button" class="act-month-chip ${filters.monthKey === '__custom__' ? 'active' : ''}" data-insight-month="__custom__">
                      <span>Custom Text</span>
                      <strong>${customTextCount}</strong>
                    </button>
                  ` : ''}
                </div>
              ` : `<div class="act-insight-empty" style="margin-top:8px;">All actions currently have no reference date.</div>`}
            </div>
          </div>
        ` : ''}

        <div class="card" style="margin-bottom:16px;">
          <div class="card-body act-filter-bar">
            <input type="text" id="act-filter-search" class="form-control form-control-sm" placeholder="Search action, owner, doc, project, date..." value="${this.escapeHtml(filters.search)}" style="flex:1 1 220px;">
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
            <select id="act-filter-sort" class="form-control form-control-sm" style="width:auto;min-width:150px;">
              <option value="date_asc" ${sortMode === 'date_asc' ? 'selected' : ''}>Date (Earliest)</option>
              <option value="date_desc" ${sortMode === 'date_desc' ? 'selected' : ''}>Date (Latest)</option>
              <option value="owner" ${sortMode === 'owner' ? 'selected' : ''}>Owner (A–Z)</option>
              <option value="doc" ${sortMode === 'doc' ? 'selected' : ''}>Document (A–Z)</option>
              <option value="type" ${sortMode === 'type' ? 'selected' : ''}>Action Type (A–Z)</option>
            </select>
            <button type="button" class="btn btn-outline btn-sm" id="btn-act-clear-filters" ${hasActiveFilters ? '' : 'disabled'}>Reset</button>
          </div>
        </div>

        <div class="card">
          <div class="card-body table-responsive" style="padding:0;">
            ${filtered.length === 0 ? `
              <div style="padding:48px 24px;text-align:center;color:var(--text-muted);">
                <div style="font-size:2rem;margin-bottom:8px;">📅</div>
                <div style="font-weight:700;font-size:1rem;color:var(--text-color);margin-bottom:4px;">${allActions.length === 0 ? 'No breakdown actions yet' : 'No actions match your filters'}</div>
                <div style="font-size:0.86rem;margin-bottom:14px;">${allActions.length === 0 ? 'Create a Breakdown or Hybrid document to track owners, action types, and reference dates here.' : 'Try clearing filters or selecting a different scope card above.'}</div>
                ${allActions.length === 0 ? `<button type="button" class="btn btn-primary btn-sm" id="btn-act-empty-new">+ Create Breakdown</button>` : `<button type="button" class="btn btn-outline btn-sm" id="btn-act-empty-clear">Clear Filters</button>`}
              </div>
            ` : `
              <table class="table-custom act-table">
                <thead>
                  <tr>
                    <th style="width:170px;">Action Date</th>
                    <th>WBS &amp; Action Item</th>
                    <th>Document &amp; Project</th>
                    <th style="width:155px;">Owner</th>
                    <th style="width:140px;">Action Type</th>
                    <th style="width:92px;text-align:right;">Go</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered.map(a => `
                    <tr>
                      <td>
                        <div class="act-date-info-cell">
                          ${a.dateInfo.isStandardDate ? `
                            <span class="act-date-badge is-calendar">📅 ${this.escapeHtml(a.dateInfo.displayDate)}</span>
                            <span class="act-date-iso">${this.escapeHtml(a.dateInfo.iso)}</span>
                          ` : a.dateInfo.bucket === 'custom' ? `
                            <span class="act-date-badge is-custom">📝 ${this.escapeHtml(a.dateInfo.displayDate)}</span>
                          ` : `
                            <span class="act-date-badge is-empty">No date</span>
                          `}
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
                          ${a.projectName ? `<span class="doc-project-pill" style="border-color:${this.escapeHtml(a.projectColor)}55;background:${this.escapeHtml(a.projectColor)}14;">${this.renderProjectAvatarHtml({ name: a.projectName, icon: a.projectIcon, iconImage: a.projectImage, color: a.projectColor }, 'xs')} ${this.escapeHtml(a.projectName)}</span>` : ''}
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

      container.querySelectorAll('[data-insight-owner]').forEach(btn => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.insightOwner;
          if (val === '__unassigned__') {
            filters.owner = '';
            filters.scope = filters.scope === 'unassigned' ? 'all' : 'unassigned';
          } else {
            filters.scope = filters.scope === 'unassigned' ? 'all' : filters.scope;
            filters.owner = filters.owner === val ? '' : val;
          }
          refresh();
        });
      });

      container.querySelectorAll('[data-insight-type]').forEach(btn => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.insightType;
          filters.actionType = filters.actionType === val ? '' : val;
          refresh();
        });
      });

      container.querySelectorAll('[data-insight-month]').forEach(btn => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.insightMonth;
          filters.monthKey = filters.monthKey === val ? '' : val;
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
        this._actionTrackerFilters = { scope: 'all', search: '', projectId: '', owner: '', actionType: '', monthKey: '', sort: 'date_asc' };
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

      container.querySelector('#btn-export-actions-csv')?.addEventListener('click', () => {
        const header = ['WBS', 'Title', 'Owner', 'Action Type', 'Action Date', 'Date Status', 'Document', 'Project'];
        const csvLines = [header.join(',')];
        const esc = (v) => `"${String(typeof this.sanitizeCsv === 'function' ? this.sanitizeCsv(v) : (v || '')).replace(/"/g, '""')}"`;
        filtered.forEach(a => {
          const dateStatus = a.dateInfo.isStandardDate ? 'Dated' : (a.dateInfo.bucket === 'custom' ? 'Custom Text' : 'No Date');
          csvLines.push([
            esc(a.wbs),
            esc(a.title),
            esc(a.owner),
            esc(a.actionType),
            esc(a.dateInfo.isStandardDate ? a.dateInfo.iso : a.actionDate),
            esc(dateStatus),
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
