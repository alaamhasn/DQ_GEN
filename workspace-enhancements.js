/**
 * DATA WORKSPACE DOCUMENTER - WORKSPACE ENHANCEMENTS MODULE
 * Modular extensions attached to window.DQD_App:
 *  - XSS-safe DOM allowlist sanitizer for Rich Text Notes
 *  - In-app Alert / Confirm / Prompt modal replacements (no native popups)
 *  - Live In-App PDF Preview Modal (powered by local pdf.js)
 *  - Interactive Command Palette (Ctrl/Cmd + K)
 *  - Breakdown Version History & Side-by-Side Diff/Compare (Breakdowns & Documents)
 *  - Breakdown Subtree Duplication & Reusable Subtree Snippets
 *  - Debounced Draft Autosave & Unsaved Changes Guard
 *  - Global Keyboard Shortcuts (Ctrl+S, Ctrl+K, Ctrl+Z, Esc) & Accessibility
 *
 * 100% Offline, Zero Backend, Pure Vanilla ES6+.
 */

(function () {
  'use strict';

  const SUBTREE_SNIPPETS_KEY = 'DQD_BRK_SUBTREE_SNIPPETS';
  const DRAFT_DOC_KEY = 'DQD_DRAFT_DOC';
  const DRAFT_BRK_KEY = 'DQD_DRAFT_BRK';
  const MAX_BRK_VERSIONS = 15;

  const DEFAULT_SUBTREE_SNIPPETS = [
    {
      id: 'snip-dq-checklist',
      name: 'Data Quality Validation Checklist',
      desc: 'Standard completeness, uniqueness, freshness, and reconciliation checks.',
      builtIn: true,
      items: [
        { level: 0, title: 'Data Quality Validation Checks', owner: '', actionType: 'Validate', actionDate: '', details: 'Core assertion suite covering key dimensions.' },
        { level: 1, title: 'Null / Completeness check on primary & mandatory keys', owner: '', actionType: 'Validate', actionDate: '', details: 'Verify 0 unexpected NULLs.' },
        { level: 1, title: 'Uniqueness & duplicate detection check', owner: '', actionType: 'Validate', actionDate: '', details: 'GROUP BY grain HAVING COUNT(*) > 1.' },
        { level: 1, title: 'Source-to-target row count & sum reconciliation', owner: '', actionType: 'Validate', actionDate: '', details: 'Confirm delta within SLA threshold.' },
        { level: 1, title: 'Freshness & partition completeness verification', owner: '', actionType: 'Monitor', actionDate: '', details: 'Confirm latest load timestamp meets SLA.' }
      ]
    },
    {
      id: 'snip-medallion',
      name: 'Bronze → Silver → Gold Pipeline',
      desc: 'Medallion architecture stages from raw ingestion to BI serving mart.',
      builtIn: true,
      items: [
        { level: 0, title: 'Medallion Pipeline Delivery', owner: '', actionType: 'Build', actionDate: '', details: 'End-to-end layered data pipeline.' },
        { level: 1, title: 'Bronze: Raw ingestion & landing schema check', owner: '', actionType: 'Build', actionDate: '', details: 'Append-only immutable landing table.' },
        { level: 1, title: 'Silver: Cleansing, dedupe & conformance', owner: '', actionType: 'Build', actionDate: '', details: 'Typed columns and SCD handling.' },
        { level: 1, title: 'Gold: Aggregated serving mart & semantic KPIs', owner: '', actionType: 'Deploy', actionDate: '', details: 'BI-ready partitioned mart.' }
      ]
    },
    {
      id: 'snip-release-signoff',
      name: 'Release Readiness & Sign-off',
      desc: 'Pre-production QA, documentation, monitoring, and stakeholder approval.',
      builtIn: true,
      items: [
        { level: 0, title: 'Release Readiness & Go-Live', owner: '', actionType: 'Deploy', actionDate: '', details: 'Final gate before production cutover.' },
        { level: 1, title: 'Peer code review & SQL performance tuning', owner: '', actionType: 'Review', actionDate: '', details: 'Verify partition pruning and query cost.' },
        { level: 1, title: 'UAT verification & stakeholder sign-off', owner: '', actionType: 'Sign-Off', actionDate: '', details: 'Capture formal approval before release.' },
        { level: 1, title: 'Runbook & alerting documentation', owner: '', actionType: 'Document', actionDate: '', details: 'Publish recovery notes and SLA alerts.' }
      ]
    }
  ];

  function genEnhId(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function safeClone(obj) {
    try {
      return JSON.parse(JSON.stringify(obj));
    } catch (e) {
      return obj;
    }
  }

  const WorkspaceEnhancements = {

    // ====================================================================
    // 1. XSS-SAFE RICH HTML SANITIZER (DOM Allowlist)
    // ====================================================================

    sanitizeRichHtml(dirtyHtml) {
      if (dirtyHtml == null) return '';
      const raw = String(dirtyHtml);
      if (!raw.trim()) return '';

      const ALLOWED_TAGS = new Set([
        'P', 'BR', 'DIV', 'SPAN', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'STRIKE', 'SUB', 'SUP',
        'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'CODE',
        'HR', 'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TH', 'TD', 'A', 'MARK', 'SMALL'
      ]);
      const DROP_WITH_CONTENT = new Set([
        'SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'FORM', 'INPUT',
        'BUTTON', 'TEXTAREA', 'SELECT', 'OPTION', 'LINK', 'META', 'BASE', 'NOSCRIPT', 'TEMPLATE'
      ]);
      const ALLOWED_CLASSES = new Set([
        'note-callout', 'note-callout-info', 'note-callout-warning', 'note-callout-danger',
        'note-callout-success', 'note-code-block', 'notes-content-editable'
      ]);
      const ALLOWED_STYLE_PROPS = new Set([
        'color', 'background-color', 'text-align', 'font-weight', 'font-style', 'text-decoration'
      ]);

      const parser = new DOMParser();
      const doc = parser.parseFromString(`<div>${raw}</div>`, 'text/html');
      const root = doc.body.firstElementChild;
      if (!root) return '';

      const cleanNode = (node) => {
        const children = Array.from(node.childNodes);
        for (const child of children) {
          if (child.nodeType === Node.COMMENT_NODE) {
            node.removeChild(child);
            continue;
          }
          if (child.nodeType !== Node.ELEMENT_NODE) continue;
          const tag = child.tagName.toUpperCase();
          if (DROP_WITH_CONTENT.has(tag)) {
            node.removeChild(child);
            continue;
          }
          if (!ALLOWED_TAGS.has(tag)) {
            cleanNode(child);
            while (child.firstChild) node.insertBefore(child.firstChild, child);
            node.removeChild(child);
            continue;
          }
          // Strip unsafe attributes
          for (const attr of Array.from(child.attributes)) {
            const name = attr.name.toLowerCase();
            if (name.startsWith('on')) {
              child.removeAttribute(attr.name);
            } else if (name === 'href' && tag === 'A') {
              const val = String(attr.value || '').trim();
              if (!/^(https?:\/\/|mailto:|#|\/|\.)/i.test(val) || /^javascript:/i.test(val) || /^vbscript:/i.test(val)) {
                child.removeAttribute(attr.name);
              } else {
                child.setAttribute('rel', 'noopener noreferrer');
                child.setAttribute('target', '_blank');
              }
            } else if (name === 'class') {
              const safeClasses = String(attr.value || '').split(/\s+/).filter(c => ALLOWED_CLASSES.has(c));
              if (safeClasses.length > 0) child.setAttribute('class', safeClasses.join(' '));
              else child.removeAttribute('class');
            } else if (name === 'style') {
              const kept = [];
              String(attr.value || '').split(';').forEach(decl => {
                const idx = decl.indexOf(':');
                if (idx <= 0) return;
                const prop = decl.slice(0, idx).trim().toLowerCase();
                const val = decl.slice(idx + 1).trim();
                if (ALLOWED_STYLE_PROPS.has(prop) && val && !/expression|url\s*\(|javascript:/i.test(val)) {
                  kept.push(`${prop}: ${val}`);
                }
              });
              if (kept.length > 0) child.setAttribute('style', kept.join('; '));
              else child.removeAttribute('style');
            } else if (name === 'colspan' || name === 'rowspan') {
              if (!/^\d{1,2}$/.test(attr.value)) child.removeAttribute(attr.name);
            } else if (name === 'target' || name === 'rel') {
              if (tag !== 'A') child.removeAttribute(attr.name);
            } else if (name === 'title') {
              // safe plain text attribute
            } else {
              child.removeAttribute(attr.name);
            }
          }
          cleanNode(child);
        }
      };

      cleanNode(root);
      return root.innerHTML;
    },

    // ====================================================================
    // 2. IN-APP MODAL DIALOGS (Replacing Native alert / confirm / prompt)
    // ====================================================================

    showAlertModal(message, title = 'Notice') {
      return new Promise((resolve) => {
        const html = `<p style="margin:0; font-size:13.5px; line-height:1.55; color:var(--text-color); white-space:pre-line;">${this.escapeHtml(String(message || ''))}</p>`;
        this.openModal(title, html, [
          { label: 'OK', class: 'btn-primary', action: () => { this.closeModal(); resolve(true); } }
        ]);
      });
    },

    showConfirmModal(message, title = 'Confirm Action', confirmLabel = 'Confirm', danger = false) {
      return new Promise((resolve) => {
        let settled = false;
        const done = (val) => {
          if (settled) return;
          settled = true;
          this.closeModal();
          resolve(val);
        };
        const html = `
          <div style="display:flex; gap:12px; align-items:flex-start;">
            <div style="width:36px; height:36px; border-radius:10px; flex-shrink:0; display:flex; align-items:center; justify-content:center; font-size:18px; background:${danger ? 'rgba(239,68,68,0.12)' : 'rgba(91,92,230,0.12)'}; color:${danger ? '#DC2626' : 'var(--primary-color)'};">
              ${danger ? '⚠️' : '❓'}
            </div>
            <p style="margin:4px 0 0; font-size:13.5px; line-height:1.55; color:var(--text-color); white-space:pre-line;">${this.escapeHtml(String(message || ''))}</p>
          </div>
        `;
        this.openModal(title, html, [
          { label: 'Cancel', class: 'btn-outline', action: () => done(false) },
          { label: confirmLabel, class: danger ? 'btn-danger' : 'btn-primary', action: () => done(true) }
        ]);
      });
    },

    showPromptModal(message, defaultValue = '', title = 'Input Required', placeholder = '') {
      return new Promise((resolve) => {
        let settled = false;
        const done = (val) => {
          if (settled) return;
          settled = true;
          this.closeModal();
          resolve(val);
        };
        const inputId = 'dqd-prompt-modal-input';
        const html = `
          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label" for="${inputId}" style="margin-bottom:8px;">${this.escapeHtml(String(message || ''))}</label>
            <input type="text" id="${inputId}" class="form-control" value="${this.escapeHtml(String(defaultValue || ''))}" placeholder="${this.escapeHtml(String(placeholder || ''))}" autocomplete="off">
          </div>
        `;
        this.openModal(title, html, [
          { label: 'Cancel', class: 'btn-outline', action: () => done(null) },
          { label: 'OK', class: 'btn-primary', action: () => done(document.getElementById(inputId)?.value ?? '') }
        ]);
        setTimeout(() => {
          const inp = document.getElementById(inputId);
          if (inp) {
            inp.focus();
            inp.select();
            inp.addEventListener('keydown', (e) => {
              if (e.key === 'Enter') { e.preventDefault(); done(inp.value); }
              else if (e.key === 'Escape') { e.preventDefault(); done(null); }
            });
          }
        }, 30);
      });
    },

    // ====================================================================
    // 3. IN-APP LIVE PDF PREVIEW MODAL (Powered by Local pdf.js)
    // ====================================================================

    previewDocumentPdf(doc) {
      const target = doc || this.currentDoc;
      if (!target) return;
      if (this.syncDocFromForm && target === this.currentDoc) this.syncDocFromForm();
      if (typeof this.generatePdfReport !== 'function') {
        this.showToast('PDF engine is not loaded.', 'error');
        return;
      }
      const buf = this.generatePdfReport(target, { returnArrayBuffer: true });
      if (!buf) return;
      const filename = `DQD-${target.id || 'doc'}-${new Date().toISOString().slice(0, 10)}.pdf`;
      return this.openPdfPreviewModal({
        arrayBuffer: buf,
        title: `PDF Preview — ${target.title || 'Untitled Document'}`,
        filename
      });
    },

    previewBreakdownPdf(brk) {
      const target = brk || this.currentBreakdown;
      if (!target) return;
      if (this.syncBreakdownFromForm && target === this.currentBreakdown) this.syncBreakdownFromForm();
      if (typeof this.exportBreakdownPdf !== 'function') {
        this.showToast('Breakdown PDF engine is not loaded.', 'error');
        return;
      }
      const buf = this.exportBreakdownPdf(target, { returnArrayBuffer: true });
      if (!buf) return;
      const filename = `BRK-${target.id || 'breakdown'}-${new Date().toISOString().slice(0, 10)}.pdf`;
      return this.openPdfPreviewModal({
        arrayBuffer: buf,
        title: `PDF Preview — ${target.title || 'Untitled Breakdown'}`,
        filename
      });
    },

    async openPdfPreviewModal({ arrayBuffer, title = 'PDF Preview', filename = 'report.pdf' }) {
      if (!window.pdfjsLib) {
        this.showToast('PDF.js library is not loaded — downloading directly instead.', 'warning');
        this._downloadArrayBufferAsPdf(arrayBuffer, filename);
        return;
      }
      let pdfDoc = null;
      try {
        pdfDoc = await window.pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise;
      } catch (err) {
        this.showToast('Unable to preview PDF: ' + err.message, 'error');
        return;
      }

      let currentPage = 1;
      let zoomScale = 1.25;
      const totalPages = pdfDoc.numPages;

      const html = `
        <div class="pdf-preview-wrap">
          <div class="pdf-preview-toolbar">
            <div class="pdf-preview-nav">
              <button type="button" class="btn btn-outline btn-xs" id="pdf-prev-page" ${totalPages <= 1 ? 'disabled' : ''}>◀ Prev</button>
              <span class="pdf-preview-page-badge" id="pdf-page-indicator">Page 1 of ${totalPages}</span>
              <button type="button" class="btn btn-outline btn-xs" id="pdf-next-page" ${totalPages <= 1 ? 'disabled' : ''}>Next ▶</button>
            </div>
            <div class="pdf-preview-controls">
              <label style="font-size:11.5px; color:var(--text-muted); font-weight:600;">Zoom</label>
              <select id="pdf-preview-zoom" class="form-control form-control-sm" style="width:auto; padding:3px 8px; height:28px;">
                <option value="0.9">75%</option>
                <option value="1.15">100%</option>
                <option value="1.25" selected>125%</option>
                <option value="1.6">150%</option>
              </select>
              <button type="button" class="btn btn-primary btn-xs" id="pdf-preview-download">⬇ Download PDF</button>
            </div>
          </div>
          <div class="pdf-preview-stage">
            <canvas id="pdf-preview-canvas" class="pdf-preview-canvas"></canvas>
          </div>
        </div>
      `;

      this.openModal(title, html, [
        { label: 'Download PDF', class: 'btn-primary', action: () => this._downloadArrayBufferAsPdf(arrayBuffer, filename) },
        { label: 'Close', class: 'btn-outline', action: () => this.closeModal() }
      ], { size: 'xl' });

      const renderPage = async (pageNum) => {
        const canvas = document.getElementById('pdf-preview-canvas');
        if (!canvas) return;
        const page = await pdfDoc.getPage(pageNum);
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const viewport = page.getViewport({ scale: zoomScale * dpr });
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = `${Math.round(viewport.width / dpr)}px`;
        canvas.style.height = `${Math.round(viewport.height / dpr)}px`;
        await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;

        const ind = document.getElementById('pdf-page-indicator');
        if (ind) ind.textContent = `Page ${pageNum} of ${totalPages}`;
        const prevBtn = document.getElementById('pdf-prev-page');
        const nextBtn = document.getElementById('pdf-next-page');
        if (prevBtn) prevBtn.disabled = pageNum <= 1;
        if (nextBtn) nextBtn.disabled = pageNum >= totalPages;
      };

      document.getElementById('pdf-prev-page')?.addEventListener('click', () => {
        if (currentPage > 1) { currentPage--; renderPage(currentPage); }
      });
      document.getElementById('pdf-next-page')?.addEventListener('click', () => {
        if (currentPage < totalPages) { currentPage++; renderPage(currentPage); }
      });
      document.getElementById('pdf-preview-zoom')?.addEventListener('change', (e) => {
        zoomScale = parseFloat(e.target.value) || 1.25;
        renderPage(currentPage);
      });
      document.getElementById('pdf-preview-download')?.addEventListener('click', () => {
        this._downloadArrayBufferAsPdf(arrayBuffer, filename);
      });

      await renderPage(1);
    },

    _downloadArrayBufferAsPdf(arrayBuffer, filename) {
      try {
        const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.showToast(`Downloaded ${filename}`, 'success');
      } catch (e) {
        this.showToast('Download failed: ' + e.message, 'error');
      }
    },

    // ====================================================================
    // 4. INTERACTIVE COMMAND PALETTE (Ctrl+K / Cmd+K)
    // ====================================================================

    openCommandPalette() {
      let overlay = document.getElementById('dqd-cmd-palette');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'dqd-cmd-palette';
        overlay.className = 'cmd-palette-overlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Command Palette');
        overlay.innerHTML = `
          <div class="cmd-palette-dialog">
            <div class="cmd-palette-search-row">
              <span class="cmd-palette-icon" aria-hidden="true">⌘</span>
              <input type="text" id="cmd-palette-input" class="cmd-palette-input" placeholder="Type a command or search documents, breakdowns, SQL..." autocomplete="off">
              <kbd class="cmd-palette-esc">ESC</kbd>
            </div>
            <div class="cmd-palette-results" id="cmd-palette-results"></div>
            <div class="cmd-palette-footer">
              <span><kbd>↑↓</kbd> Navigate</span>
              <span><kbd>↵</kbd> Run</span>
              <span><kbd>Esc</kbd> Close</span>
            </div>
          </div>
        `;
        document.body.appendChild(overlay);
        overlay.addEventListener('click', (e) => {
          if (e.target === overlay) this.closeCommandPalette();
        });
      }

      overlay.classList.add('is-open');
      const input = document.getElementById('cmd-palette-input');
      const resultsEl = document.getElementById('cmd-palette-results');
      if (!input || !resultsEl) return;

      let activeIdx = 0;
      let currentItems = [];

      const buildCatalog = () => {
        const items = [
          { group: 'Quick Actions', icon: '✨', title: 'New Document', sub: 'Open blank Document Editor', run: () => {
            this.currentDoc = null;
            this.currentEditorTab = 'tab-meta';
            this.navigateTo?.('editor');
          }},
          { group: 'Quick Actions', icon: '🧩', title: 'New Breakdown', sub: 'Create Modular Breakdown in Studio', run: () => this.navigateTo?.('breakdown-studio', { createMode: 'wbs' }) },
          { group: 'Quick Actions', icon: '👁️', title: 'Preview Current PDF', sub: 'Render in-app live PDF preview', run: () => {
            if (this.currentView === 'breakdown-studio' && this.currentBreakdown) this.previewBreakdownPdf(this.currentBreakdown);
            else if (this.currentDoc) this.previewDocumentPdf(this.currentDoc);
            else this.showToast('Open a Document or Breakdown first to preview PDF.', 'info');
          }},
          { group: 'Quick Actions', icon: '💾', title: 'Save Current Workspace Item', sub: 'Shortcut: Ctrl+S / Cmd+S', run: () => {
            if (this.currentView === 'breakdown-studio' && this.currentBreakdown) this.saveCurrentBreakdown?.();
            else if (this.currentView === 'editor' && this.currentDoc) this.saveCurrentDocument?.();
            else this.showToast('Open a Document or Breakdown Editor to save.', 'info');
          }},
          { group: 'Quick Actions', icon: '🌓', title: 'Toggle Light / Dark Mode', sub: 'Switch application color theme', run: () => document.getElementById('btn-toggle-theme')?.click() },
          { group: 'Quick Actions', icon: '💾', title: 'Open SQL Library', sub: 'Browse & reuse saved SQL queries', run: () => this.navigateTo?.('sql-library') },
          { group: 'Quick Actions', icon: '🔍', title: 'Table Impact Search', sub: 'Find every document & SQL using a table', run: () => this.openTableImpactModal?.('') },
          { group: 'Quick Actions', icon: '⚖️', title: 'SQL Diff & Compare', sub: 'Compare queries side-by-side', run: () => this.openSqlDiffModal?.(0) },
          { group: 'Quick Actions', icon: '◫', title: 'Toggle Split-Screen Live Preview', sub: 'Preview formatted spec beside editor', run: () => { if (this.currentView === 'editor') this.toggleEditorSplitPreview?.(); else this.showToast('Open Document Studio to use Split Preview.', 'info'); } },
          { group: 'Quick Actions', icon: '⭐', title: 'Save Document as Custom Template', sub: 'Add to Dashboard Document Templates', run: () => { if (this.currentDoc) this.openSaveAsTemplateModal?.(this.currentDoc); else this.showToast('Open a Document first.', 'info'); } },
          { group: 'Quick Actions', icon: '📁', title: 'Open Projects & Folders', sub: 'Group documents, breakdowns & export packs', run: () => this.navigateTo?.('projects') },
          { group: 'Quick Actions', icon: '🔎', title: 'Deep Full-Text & Regex Search', sub: 'Shortcut: Ctrl+Shift+F — search SQL, notes & breakdowns', run: () => this.openDeepSearchModal?.('') },
          { group: 'Quick Actions', icon: '📽️', title: 'Presentation / Stakeholder Review Mode', sub: 'Open full-screen walkthrough slides', run: () => { if (this.currentDoc) this.openPresentationMode?.(this.currentDoc); else this.showToast('Open a Document or Breakdown first.', 'info'); } },
          { group: 'Quick Actions', icon: '🎨', title: 'Custom PDF Branding & Cover Theme Studio', sub: 'Cover layout, accent color, watermark & logo', run: () => this.openPdfThemeStudioModal?.() },
          { group: 'Quick Actions', icon: '📦', title: 'Smart Export Pack (Word / Notion / Confluence / HTML)', sub: 'Export current document to wiki or .docx', run: () => { if (this.currentDoc) this.openSmartExportPackModal?.(this.currentDoc); else this.showToast('Open a Document first.', 'info'); } },
          { group: 'Quick Actions', icon: '📦', title: 'Download Full Backup', sub: 'Export all documents, SQL & breakdowns', run: () => document.getElementById('btn-quick-backup')?.click() },
          { group: 'Quick Actions', icon: '📅', title: 'Open Action Tracker', sub: 'Overview of breakdown actions, owners & reference dates', run: () => this.navigateTo?.('action-tracker') },
          { group: 'Quick Actions', icon: '📈', title: 'Open Workspace Analytics', sub: 'View documents, projects, tables & action analytics', run: () => this.navigateTo?.('scorecards') },
          { group: 'Quick Actions', icon: '📥', title: 'Import PDF to Breakdown', sub: 'Open Breakdown Library dropzone', run: () => this.navigateTo?.('breakdown-studio', { subView: 'library' }) },
          { group: 'Quick Actions', icon: '⚙️', title: 'Open Settings', sub: 'Configure branding, profiles & backup', run: () => this.navigateTo?.('settings') }
        ];

        (this.documents || []).slice(0, 40).forEach(d => {
          items.push({
            group: 'Documents',
            icon: '📄',
            title: d.title || d.id,
            sub: `${d.id || ''} • ${d.status || 'Draft'}`,
            run: () => {
              this.currentDoc = d;
              this.navigateTo?.('editor');
            }
          });
        });

        (this.breakdowns || []).slice(0, 40).forEach(b => {
          items.push({
            group: 'Breakdowns',
            icon: '🧩',
            title: b.title || b.id,
            sub: `${b.id || ''} • ${(b.items || []).length} items`,
            run: () => {
              this.currentBreakdown = typeof this.normalizeBreakdown === 'function' ? this.normalizeBreakdown(b) : b;
              this.activeBreakdownSubView = 'studio';
              this.navigateTo?.('breakdown-studio', { subView: 'studio' });
            }
          });
        });

        (this.sqlAssertions || []).slice(0, 20).forEach(q => {
          items.push({
            group: 'SQL Queries',
            icon: '💾',
            title: q.title || q.id || 'SQL Query',
            sub: q.dialect || 'SQL',
            run: () => this.navigateTo?.('sql-library')
          });
        });

        return items;
      };

      const allItems = buildCatalog();

      const render = () => {
        const q = input.value.trim().toLowerCase();
        currentItems = !q
          ? allItems.slice(0, 18)
          : allItems.filter(it => (`${it.title} ${it.sub} ${it.group}`).toLowerCase().includes(q)).slice(0, 24);
        if (activeIdx >= currentItems.length) activeIdx = 0;

        if (currentItems.length === 0) {
          resultsEl.innerHTML = `<div class="cmd-palette-empty">No commands or records match "${this.escapeHtml(input.value)}"</div>`;
          return;
        }

        let lastGroup = '';
        resultsEl.innerHTML = currentItems.map((it, idx) => {
          const groupHtml = it.group !== lastGroup ? `<div class="cmd-palette-group">${this.escapeHtml(it.group)}</div>` : '';
          lastGroup = it.group;
          return `${groupHtml}
            <button type="button" class="cmd-palette-item ${idx === activeIdx ? 'is-active' : ''}" data-cidx="${idx}">
              <span class="cmd-palette-item-icon">${it.icon}</span>
              <span class="cmd-palette-item-body">
                <span class="cmd-palette-item-title">${this.escapeHtml(it.title)}</span>
                <span class="cmd-palette-item-sub">${this.escapeHtml(it.sub)}</span>
              </span>
            </button>`;
        }).join('');

        resultsEl.querySelectorAll('.cmd-palette-item').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.cidx, 10);
            const item = currentItems[idx];
            if (item && item.run) {
              this.closeCommandPalette();
              item.run();
            }
          });
          btn.addEventListener('mouseenter', () => {
            activeIdx = parseInt(btn.dataset.cidx, 10);
            resultsEl.querySelectorAll('.cmd-palette-item').forEach((b, i) => b.classList.toggle('is-active', i === activeIdx));
          });
        });
      };

      input.value = '';
      render();
      setTimeout(() => input.focus(), 20);

      input.oninput = () => { activeIdx = 0; render(); };
      input.onkeydown = (e) => {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          activeIdx = (activeIdx + 1) % Math.max(1, currentItems.length);
          render();
          resultsEl.querySelector('.cmd-palette-item.is-active')?.scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          activeIdx = (activeIdx - 1 + Math.max(1, currentItems.length)) % Math.max(1, currentItems.length);
          render();
          resultsEl.querySelector('.cmd-palette-item.is-active')?.scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const item = currentItems[activeIdx];
          if (item && item.run) {
            this.closeCommandPalette();
            item.run();
          }
        } else if (e.key === 'Escape') {
          e.preventDefault();
          this.closeCommandPalette();
        }
      };
    },

    closeCommandPalette() {
      const overlay = document.getElementById('dqd-cmd-palette');
      if (overlay) overlay.classList.remove('is-open');
    },

    // ====================================================================
    // 5. BREAKDOWN VERSION HISTORY & SIDE-BY-SIDE DIFF / COMPARE
    // ====================================================================

    recordBreakdownVersion(brk, note = 'Saved snapshot') {
      if (!brk) return;
      if (!Array.isArray(brk.versionHistory)) brk.versionHistory = [];
      const snapItems = safeClone(brk.items || []).map(it => ({
        id: it.id, level: it.level, title: it.title, owner: it.owner, actionType: it.actionType, actionDate: it.actionDate, details: it.details
      }));
      const snap = {
        snapId: genEnhId('ver'),
        version: brk.version || '1.0',
        timestamp: new Date().toISOString(),
        note,
        title: brk.title || 'Untitled Breakdown',
        status: brk.status || 'In Progress',
        owner: brk.owner || '',
        summary: brk.summary || '',
        itemCount: snapItems.length,
        tableCount: ((brk.technical && brk.technical.tableEntries) || []).length,
        snippetCount: ((brk.technical && brk.technical.snippets) || []).length,
        noteCount: (brk.richNotes || []).length,
        items: snapItems
      };
      brk.versionHistory.unshift(snap);
      if (brk.versionHistory.length > MAX_BRK_VERSIONS) {
        brk.versionHistory = brk.versionHistory.slice(0, MAX_BRK_VERSIONS);
      }
    },

    openBreakdownHistoryModal(brk) {
      const target = brk || this.currentBreakdown;
      if (!target) return;
      const history = Array.isArray(target.versionHistory) ? target.versionHistory : [];
      const html = history.length === 0
        ? `<div class="brk-empty-optional">No version snapshots yet. Click <strong>Save</strong> in Breakdown Studio to record your first snapshot.</div>`
        : `
          <div style="max-height:360px; overflow-y:auto;">
            <table class="data-table">
              <thead>
                <tr><th>Version</th><th>Saved At</th><th>Title</th><th>Items</th><th>Actions</th></tr>
              </thead>
              <tbody>
                ${history.map((s, idx) => `
                  <tr>
                    <td><span class="badge badge-info">v${this.escapeHtml(s.version || '1.0')}</span></td>
                    <td style="font-size:12px;">${new Date(s.timestamp).toLocaleString()}</td>
                    <td><strong>${this.escapeHtml(s.title || 'Untitled')}</strong><div style="font-size:11px;color:var(--text-muted);">${this.escapeHtml(s.note || 'Snapshot')}</div></td>
                    <td>${s.itemCount ?? (s.items || []).length}</td>
                    <td>
                      <button type="button" class="btn btn-outline btn-xs brk-hist-restore" data-hidx="${idx}">↩ Restore</button>
                      <button type="button" class="btn btn-outline btn-xs brk-hist-compare" data-hidx="${idx}">⚖ Diff</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;

      this.openModal(`🕒 Version History — ${target.title || 'Breakdown'}`, html, [
        { label: 'Compare...', class: 'btn-outline', action: () => this.openBreakdownCompareModal(target) },
        { label: 'Close', class: 'btn-primary', action: () => this.closeModal() }
      ], { size: 'lg' });

      document.querySelectorAll('.brk-hist-restore').forEach(btn => {
        btn.addEventListener('click', async () => {
          const snap = history[parseInt(btn.dataset.hidx, 10)];
          if (!snap) return;
          const ok = await this.showConfirmModal(`Restore snapshot v${snap.version} from ${new Date(snap.timestamp).toLocaleString()}?\nCurrent unsaved edits will be pushed to Undo.`, 'Restore Snapshot', 'Restore');
          if (!ok) return;
          if (typeof this.pushBreakdownUndo === 'function') this.pushBreakdownUndo();
          target.title = snap.title || target.title;
          target.summary = snap.summary ?? target.summary;
          target.status = snap.status || target.status;
          target.owner = snap.owner ?? target.owner;
          if (Array.isArray(snap.items)) target.items = safeClone(snap.items);
          this.renderBreakdownEditorView?.(document.getElementById('main-content-view'));
          this.showToast(`Restored snapshot v${snap.version}`, 'success');
        });
      });

      document.querySelectorAll('.brk-hist-compare').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.dataset.hidx, 10);
          this.openBreakdownCompareModal(target, `snap:${idx}`);
        });
      });
    },

    openBreakdownCompareModal(brk, preselectKey = '') {
      const target = brk || this.currentBreakdown;
      if (!target) return;
      if (this.syncBreakdownFromForm && target === this.currentBreakdown) this.syncBreakdownFromForm();

      const sources = [];
      (target.versionHistory || []).forEach((s, idx) => {
        sources.push({ key: `snap:${idx}`, label: `Snapshot v${s.version} (${new Date(s.timestamp).toLocaleString()})`, data: s });
      });
      (this.breakdowns || []).filter(b => b.id !== target.id).forEach(b => {
        sources.push({ key: `brk:${b.id}`, label: `Breakdown: ${b.title || b.id} (${b.id})`, data: b });
      });

      if (sources.length === 0) {
        this.showToast('Save a version snapshot or create another breakdown to compare.', 'info');
        return;
      }

      const initialKey = preselectKey && sources.some(s => s.key === preselectKey) ? preselectKey : sources[0].key;
      const html = `
        <div>
          <div class="form-group" style="margin-bottom:12px;">
            <label class="form-label">Compare current breakdown against:</label>
            <select id="brk-compare-select" class="form-control">
              ${sources.map(s => `<option value="${this.escapeHtml(s.key)}" ${s.key === initialKey ? 'selected' : ''}>${this.escapeHtml(s.label)}</option>`).join('')}
            </select>
          </div>
          <div id="brk-compare-diff-output"></div>
        </div>
      `;

      this.openModal(`⚖ Compare Breakdown — ${target.title || target.id}`, html, [
        { label: 'Close', class: 'btn-primary', action: () => this.closeModal() }
      ], { size: 'lg' });

      const renderDiff = (key) => {
        const out = document.getElementById('brk-compare-diff-output');
        const entry = sources.find(s => s.key === key);
        if (!out || !entry) return;
        const other = entry.data;
        const curItems = target.items || [];
        const oldItems = other.items || [];
        const curMap = new Map(curItems.map(i => [i.title.trim().toLowerCase(), i]));
        const oldMap = new Map(oldItems.map(i => [i.title.trim().toLowerCase(), i]));
        const added = curItems.filter(i => !oldMap.has(i.title.trim().toLowerCase()));
        const removed = oldItems.filter(i => !curMap.has(i.title.trim().toLowerCase()));
        const changed = curItems.filter(i => {
          const prev = oldMap.get(i.title.trim().toLowerCase());
          if (!prev) return false;
          return prev.owner !== i.owner || prev.actionType !== i.actionType || prev.actionDate !== i.actionDate || prev.level !== i.level;
        });

        out.innerHTML = `
          <div class="diff-kpi-row">
            <div class="diff-pill diff-added">+${added.length} Added</div>
            <div class="diff-pill diff-removed">-${removed.length} Removed</div>
            <div class="diff-pill diff-changed">~${changed.length} Modified</div>
            <div class="diff-pill diff-meta">${oldItems.length} → ${curItems.length} Items</div>
          </div>
          <div class="diff-section">
            <div class="diff-section-title">Metadata Changes</div>
            <table class="data-table">
              <thead><tr><th>Field</th><th>Previous</th><th>Current</th></tr></thead>
              <tbody>
                <tr><td><strong>Title</strong></td><td>${this.escapeHtml(other.title || '—')}</td><td>${this.escapeHtml(target.title || '—')}</td></tr>
                <tr><td><strong>Status</strong></td><td>${this.escapeHtml(other.status || '—')}</td><td>${this.escapeHtml(target.status || '—')}</td></tr>
                <tr><td><strong>Owner</strong></td><td>${this.escapeHtml(other.owner || '—')}</td><td>${this.escapeHtml(target.owner || '—')}</td></tr>
              </tbody>
            </table>
          </div>
          <div class="diff-section" style="max-height:240px; overflow-y:auto;">
            <div class="diff-section-title">Item Differences</div>
            ${added.length === 0 && removed.length === 0 && changed.length === 0
              ? `<div class="diff-empty">No structural differences detected.</div>`
              : `<ul class="diff-list">
                  ${added.map(i => `<li class="diff-row diff-added">+ ${this.escapeHtml(i.title || 'Untitled')}</li>`).join('')}
                  ${removed.map(i => `<li class="diff-row diff-removed">− ${this.escapeHtml(i.title || 'Untitled')}</li>`).join('')}
                  ${changed.map(i => `<li class="diff-row diff-changed">~ ${this.escapeHtml(i.title || 'Untitled')} <span class="diff-note">(owner/type/date/level updated)</span></li>`).join('')}
                </ul>`}
          </div>
        `;
      };

      renderDiff(initialKey);
      document.getElementById('brk-compare-select')?.addEventListener('change', (e) => renderDiff(e.target.value));
    },

    openDocumentCompareModal(doc) {
      const target = doc || this.currentDoc;
      if (!target) return;
      if (this.syncDocFromForm && target === this.currentDoc) this.syncDocFromForm();
      const others = (this.documents || []).filter(d => d.id !== target.id);
      if (others.length === 0) {
        this.showToast('Create or import another document to compare side-by-side.', 'info');
        return;
      }

      const html = `
        <div>
          <div class="form-group" style="margin-bottom:12px;">
            <label class="form-label">Compare "${this.escapeHtml(target.title || target.id)}" against:</label>
            <select id="doc-compare-select" class="form-control">
              ${others.map(d => `<option value="${this.escapeHtml(d.id)}">${this.escapeHtml(d.title || d.id)} (${this.escapeHtml(d.id)})</option>`).join('')}
            </select>
          </div>
          <div id="doc-compare-diff-output"></div>
        </div>
      `;

      this.openModal('⚖ Compare Documents', html, [
        { label: 'Close', class: 'btn-primary', action: () => this.closeModal() }
      ], { size: 'lg' });

      const renderDocDiff = (otherId) => {
        const out = document.getElementById('doc-compare-diff-output');
        const other = others.find(d => d.id === otherId);
        if (!out || !other) return;
        const curRules = (target.rules || []).map(r => r.name || r.id);
        const oldRules = (other.rules || []).map(r => r.name || r.id);
        const addedRules = curRules.filter(r => !oldRules.includes(r));
        const removedRules = oldRules.filter(r => !curRules.includes(r));
        const curSqlCount = (target.sqlQueries || []).length;
        const oldSqlCount = (other.sqlQueries || []).length;
        const curNotesLen = (this.htmlToPlainText ? this.htmlToPlainText(target.notes) : String(target.notes || '')).length;
        const oldNotesLen = (this.htmlToPlainText ? this.htmlToPlainText(other.notes) : String(other.notes || '')).length;

        out.innerHTML = `
          <div class="diff-kpi-row">
            <div class="diff-pill diff-added">+${addedRules.length} Rules</div>
            <div class="diff-pill diff-removed">-${removedRules.length} Rules</div>
            <div class="diff-pill diff-meta">SQL: ${oldSqlCount} → ${curSqlCount}</div>
            <div class="diff-pill diff-meta">Notes: ${oldNotesLen} → ${curNotesLen} chars</div>
          </div>
          <table class="data-table">
            <thead><tr><th>Attribute</th><th>${this.escapeHtml(other.id)}</th><th>${this.escapeHtml(target.id)} (Current)</th></tr></thead>
            <tbody>
              <tr><td><strong>Title</strong></td><td>${this.escapeHtml(other.title || '—')}</td><td>${this.escapeHtml(target.title || '—')}</td></tr>
              <tr><td><strong>Status</strong></td><td>${this.escapeHtml(other.status || '—')}</td><td>${this.escapeHtml(target.status || '—')}</td></tr>
              <tr><td><strong>Priority</strong></td><td>${this.escapeHtml(other.priority || '—')}</td><td>${this.escapeHtml(target.priority || '—')}</td></tr>
              <tr><td><strong>Table</strong></td><td>${this.escapeHtml((other.dataSource && (other.dataSource.tables || []).join(', ')) || '—')}</td><td>${this.escapeHtml((target.dataSource && (target.dataSource.tables || []).join(', ')) || '—')}</td></tr>
              <tr><td><strong>Rules Count</strong></td><td>${oldRules.length}</td><td>${curRules.length}</td></tr>
            </tbody>
          </table>
        `;
      };

      renderDocDiff(others[0].id);
      document.getElementById('doc-compare-select')?.addEventListener('change', (e) => renderDocDiff(e.target.value));
    },

    // ====================================================================
    // 6. BREAKDOWN SUBTREE DUPLICATION & REUSABLE SNIPPETS
    // ====================================================================

    duplicateBreakdownSubtree(idx) {
      const brk = this.currentBreakdown;
      if (!brk || !Array.isArray(brk.items) || !brk.items[idx]) return;
      if (typeof this.pushBreakdownUndo === 'function') this.pushBreakdownUndo();

      const items = brk.items;
      const baseLvl = items[idx].level || 0;
      let endIdx = idx + 1;
      while (endIdx < items.length && (items[endIdx].level || 0) > baseLvl) {
        endIdx++;
      }

      const clones = items.slice(idx, endIdx).map((it, ci) => {
        const c = safeClone(it);
        c.id = genEnhId('it');
        if (ci === 0) c.title = `${c.title || 'Item'} (Copy)`;
        return c;
      });

      items.splice(endIdx, 0, ...clones);
      this.renderBreakdownItems?.();
      this.refreshBreakdownAnalytics?.();
      this.markWorkspaceDirty?.('breakdown');
      this.showToast(`Duplicated ${clones.length} item${clones.length === 1 ? '' : 's'}`, 'success');
    },

    getSavedSubtreeSnippets() {
      try {
        const raw = localStorage.getItem(SUBTREE_SNIPPETS_KEY);
        const custom = raw ? JSON.parse(raw) : [];
        return [...DEFAULT_SUBTREE_SNIPPETS, ...(Array.isArray(custom) ? custom : [])];
      } catch (e) {
        return [...DEFAULT_SUBTREE_SNIPPETS];
      }
    },

    async saveSubtreeAsSnippet(idx) {
      const brk = this.currentBreakdown;
      if (!brk || !Array.isArray(brk.items) || !brk.items[idx]) return;
      const baseItem = brk.items[idx];
      const name = await this.showPromptModal('Name this reusable breakdown snippet:', baseItem.title || 'Custom Snippet', 'Save Subtree as Snippet', 'e.g. Monthly Governance Checklist');
      if (!name || !name.trim()) return;

      const baseLvl = baseItem.level || 0;
      let endIdx = idx + 1;
      while (endIdx < brk.items.length && (brk.items[endIdx].level || 0) > baseLvl) endIdx++;

      const captured = brk.items.slice(idx, endIdx).map(it => ({
        level: Math.max(0, (it.level || 0) - baseLvl),
        title: it.title || '',
        owner: it.owner || '',
        actionType: it.actionType || '',
        actionDate: it.actionDate || '',
        details: it.details || ''
      }));

      let custom = [];
      try {
        const raw = localStorage.getItem(SUBTREE_SNIPPETS_KEY);
        custom = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(custom)) custom = [];
      } catch (e) { custom = []; }

      custom.push({
        id: genEnhId('snip'),
        name: name.trim(),
        desc: `${captured.length} item(s) saved from "${brk.title || brk.id}"`,
        builtIn: false,
        items: captured
      });
      localStorage.setItem(SUBTREE_SNIPPETS_KEY, JSON.stringify(custom));
      this.showToast(`Saved snippet "${name.trim()}" (${captured.length} items)`, 'success');
    },

    openInsertSubtreeSnippetModal() {
      const brk = this.currentBreakdown;
      if (!brk) return;
      const snippets = this.getSavedSubtreeSnippets();
      const html = `
        <div class="snippet-picker-grid">
          ${snippets.map((sn, i) => `
            <div class="snippet-picker-card">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                <div>
                  <strong style="font-size:13.5px; color:var(--text-color);">${this.escapeHtml(sn.name)}</strong>
                  <div style="font-size:11.5px; color:var(--text-muted); margin-top:2px;">${this.escapeHtml(sn.desc || '')}</div>
                </div>
                <span class="badge ${sn.builtIn ? 'badge-info' : 'badge-success'}">${(sn.items || []).length} items</span>
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-top:10px;">
                ${sn.builtIn ? `<span style="font-size:10.5px; color:var(--text-muted);">Built-in</span>` : `<button type="button" class="btn btn-outline btn-xs snip-del-btn" data-sid="${this.escapeHtml(sn.id)}">🗑 Delete</button>`}
                <button type="button" class="btn btn-primary btn-xs snip-insert-btn" data-sidx="${i}">➕ Insert into Breakdown</button>
              </div>
            </div>
          `).join('')}
        </div>
      `;

      this.openModal('⭐ Insert Reusable Breakdown Snippet', html, [
        { label: 'Close', class: 'btn-outline', action: () => this.closeModal() }
      ], { size: 'lg' });

      document.querySelectorAll('.snip-insert-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const sn = snippets[parseInt(btn.dataset.sidx, 10)];
          if (!sn || !Array.isArray(sn.items)) return;
          if (typeof this.pushBreakdownUndo === 'function') this.pushBreakdownUndo();
          const newItems = sn.items.map(it => ({
            id: genEnhId('it'),
            level: Math.max(0, Math.min(3, it.level || 0)),
            title: String(it.title || ''),
            owner: String(it.owner || ''),
            actionType: String(it.actionType || ''),
            actionDate: String(it.actionDate || ''),
            details: String(it.details || ''),
            tag: '',
            collapsed: false
          }));
          if (!Array.isArray(brk.items)) brk.items = [];
          brk.items.push(...newItems);
          this.closeModal();
          this.renderBreakdownItems?.();
          this.refreshBreakdownAnalytics?.();
          this.markWorkspaceDirty?.('breakdown');
          this.showToast(`Inserted "${sn.name}" (${newItems.length} items)`, 'success');
        });
      });

      document.querySelectorAll('.snip-del-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const sid = btn.dataset.sid;
          try {
            const raw = localStorage.getItem(SUBTREE_SNIPPETS_KEY);
            const list = (raw ? JSON.parse(raw) : []).filter(x => x.id !== sid);
            localStorage.setItem(SUBTREE_SNIPPETS_KEY, JSON.stringify(list));
          } catch (e) {}
          this.openInsertSubtreeSnippetModal();
        });
      });
    },

    // ====================================================================
    // 7. DRAFT AUTOSAVE, UNSAVED CHANGES GUARD & KEYBOARD SHORTCUTS
    // ====================================================================

    _dirtyState: { doc: false, breakdown: false },
    _draftTimers: {},

    markWorkspaceDirty(kind = 'doc') {
      this._dirtyState[kind] = true;
      clearTimeout(this._draftTimers[kind]);
      this._draftTimers[kind] = setTimeout(() => {
        try {
          if (kind === 'doc' && this.currentDoc) {
            localStorage.setItem(DRAFT_DOC_KEY, JSON.stringify({
              savedAt: new Date().toISOString(),
              id: this.currentDoc.id,
              title: this.currentDoc.title,
              payload: this.currentDoc
            }));
          } else if (kind === 'breakdown' && this.currentBreakdown) {
            localStorage.setItem(DRAFT_BRK_KEY, JSON.stringify({
              savedAt: new Date().toISOString(),
              id: this.currentBreakdown.id,
              title: this.currentBreakdown.title,
              payload: this.currentBreakdown
            }));
          }
        } catch (e) { /* ignore quota errors */ }
      }, 1500);
    },

    clearWorkspaceDirty(kind = 'doc') {
      this._dirtyState[kind] = false;
      clearTimeout(this._draftTimers[kind]);
      try {
        localStorage.removeItem(kind === 'doc' ? DRAFT_DOC_KEY : DRAFT_BRK_KEY);
      } catch (e) {}
    },

    initWorkspaceEnhancements() {
      if (this._enhancementsInitialized) return;
      this._enhancementsInitialized = true;

      // Track edits inside main content view for autosave
      const view = document.getElementById('main-content-view');
      if (view) {
        view.addEventListener('input', () => {
          if (this.currentView === 'editor') this.markWorkspaceDirty('doc');
          else if (this.currentView === 'breakdown-studio') this.markWorkspaceDirty('breakdown');
        });
      }

      // Warn on closing tab with unsaved changes
      window.addEventListener('beforeunload', (e) => {
        if (this._dirtyState.doc || this._dirtyState.breakdown) {
          e.preventDefault();
          e.returnValue = '';
        }
      });

      // Click on topbar ⌘ K pill opens Command Palette
      document.querySelector('.navbar-search-kbd')?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.openCommandPalette();
      });

      // Global keyboard shortcuts
      document.addEventListener('keydown', (e) => {
        const mod = e.ctrlKey || e.metaKey;
        const tag = (document.activeElement?.tagName || '').toUpperCase();
        const isEditing = tag === 'INPUT' || tag === 'TEXTAREA' || Boolean(document.activeElement?.isContentEditable);

        if (mod && e.key.toLowerCase() === 's') {
          if (this.currentView === 'editor' && this.currentDoc) {
            e.preventDefault();
            this.saveCurrentDocument?.();
          } else if (this.currentView === 'breakdown-studio' && this.currentBreakdown) {
            e.preventDefault();
            this.saveCurrentBreakdown?.();
          }
        } else if (mod && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          const palette = document.getElementById('dqd-cmd-palette');
          if (palette && palette.classList.contains('is-open')) this.closeCommandPalette();
          else this.openCommandPalette();
        } else if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey && !isEditing && this.currentView === 'breakdown-studio') {
          if (typeof this.undoBreakdownStructure === 'function' && (this._brkUndoStack || []).length > 0) {
            e.preventDefault();
            this.undoBreakdownStructure();
          }
        } else if (e.key === 'Escape') {
          const palette = document.getElementById('dqd-cmd-palette');
          if (palette && palette.classList.contains('is-open')) {
            this.closeCommandPalette();
            return;
          }
          const modal = document.getElementById('app-modal');
          if (modal && modal.classList.contains('active')) {
            this.closeModal?.();
            return;
          }
          document.getElementById('app-container')?.classList.remove('sidebar-mobile-open');
        }
      });
    }
  };

  if (window.DQD_App) {
    Object.assign(window.DQD_App, WorkspaceEnhancements);
  }
})();
