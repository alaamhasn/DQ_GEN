/**
 * DATA WORKSPACE DOCUMENTER - UNIFIED MODULAR DOCUMENT & BREAKDOWN STUDIO
 * Option A: Merges Generate/Edit Documents and Generate/Edit Breakdowns
 * into ONE modular studio, ONE unified library, and ONE universal lossless
 * editable PDF format (DQD_DOC_V2:), while staying 100% backward-compatible
 * with legacy .dldoc, .dlbreakdown, DQD_BREAKDOWN_V1: PDFs, and IndexedDB records.
 *
 * Extends window.DQD_App via Object.assign (loaded after breakdown-studio.js).
 */

(function () {
  'use strict';

  const DOC_PDF_MARKER_V2 = 'DQD_DOC_V2:';
  const BRK_PDF_MARKER_V1 = 'DQD_BREAKDOWN_V1:';
  const MAX_EMBEDDED_PAYLOAD_CHARS = 2_000_000;

  const UNIFIED_MODULES = [
    { key: 'meta', tabKey: 'tab-meta', label: 'Overview', icon: '📄', locked: true },
    { key: 'breakdown', tabKey: 'tab-breakdown', label: 'Breakdown Structure', icon: '🌳' },
    { key: 'analytics', tabKey: null, label: 'Analytics', icon: '📊', optional: true, requires: 'breakdown' },
    { key: 'sources', tabKey: 'tab-sources', label: 'Data Sources', icon: '💾' },
    { key: 'sql', tabKey: 'tab-sql', label: 'SQL', icon: '💻' },
    { key: 'screenshots', tabKey: 'tab-screenshots', label: 'Screenshots', icon: '📷' },
    { key: 'governance', tabKey: 'tab-governance', label: 'Governance', icon: '✅' },
    { key: 'notes', tabKey: 'tab-notes', label: 'Notes', icon: '📝' }
  ];

  const SPEC_PRESET_MODULES = ['meta', 'sources', 'sql', 'screenshots', 'governance', 'notes'];
  const BREAKDOWN_PRESET_MODULES = ['meta', 'breakdown', 'sources', 'sql', 'governance', 'notes'];

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    const chunkSize = 0x8000;
    let binary = '';
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  function base64ToUtf8(b64) {
    const clean = String(b64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  }

  function genUnifiedId(prefix) {
    return `${prefix}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
  }

  const UnifiedStudio = {

    getUnifiedModules() {
      return UNIFIED_MODULES;
    },

    getPresetModules(kind = 'spec') {
      return kind === 'breakdown' ? [...BREAKDOWN_PRESET_MODULES] : [...SPEC_PRESET_MODULES];
    },

    computeDocMode(doc) {
      const mods = Array.isArray(doc?.enabledModules) ? doc.enabledModules : SPEC_PRESET_MODULES;
      const hasBrk = mods.includes('breakdown');
      const hasSpecHeavy = mods.includes('screenshots');
      if (hasBrk && hasSpecHeavy) return 'hybrid';
      if (hasBrk) return 'breakdown';
      return 'spec';
    },

    hasUnifiedModule(doc, moduleKey) {
      const d = doc || this.currentDoc;
      if (!d) return moduleKey !== 'breakdown' && moduleKey !== 'analytics';
      const mods = Array.isArray(d.enabledModules) ? d.enabledModules : SPEC_PRESET_MODULES;
      return mods.includes(moduleKey);
    },

    ensureUnifiedDocStructure(doc) {
      if (!doc || typeof doc !== 'object') return doc;
      if (!Array.isArray(doc.enabledModules) || doc.enabledModules.length === 0) {
        if (doc.docMode === 'breakdown') {
          doc.enabledModules = [...BREAKDOWN_PRESET_MODULES];
        } else if (doc.docMode === 'hybrid') {
          doc.enabledModules = ['meta', 'breakdown', ...SPEC_PRESET_MODULES.slice(1)];
        } else {
          doc.enabledModules = [...SPEC_PRESET_MODULES];
        }
      }
      doc.enabledModules = doc.enabledModules.filter(k => k !== 'rules' && k !== 'executions' && k !== 'issues');
      if (!doc.enabledModules.includes('meta')) {
        doc.enabledModules.unshift('meta');
      }
      // Keep analytics OFF unless breakdown is also enabled
      if (doc.enabledModules.includes('analytics') && !doc.enabledModules.includes('breakdown')) {
        doc.enabledModules = doc.enabledModules.filter(k => k !== 'analytics');
      }
      doc.docMode = this.computeDocMode(doc);

      if ((doc.enabledModules.includes('breakdown') || doc.breakdown) && typeof this.normalizeBreakdown === 'function') {
        doc.breakdown = this.normalizeBreakdown(doc.breakdown || this.createDefaultBreakdown(doc.breakdownMode || 'wbs'));
        // Sync breakdown's analytics flag with unified enabledModules
        const wantsAnalytics = doc.enabledModules.includes('analytics');
        if (!Array.isArray(doc.breakdown.enabledBlocks)) doc.breakdown.enabledBlocks = ['summary', 'hierarchy', 'technical', 'raid', 'notes_signoff'];
        if (wantsAnalytics && !doc.breakdown.enabledBlocks.includes('analytics')) {
          doc.breakdown.enabledBlocks.push('analytics');
        } else if (!wantsAnalytics) {
          doc.breakdown.enabledBlocks = doc.breakdown.enabledBlocks.filter(b => b !== 'analytics');
        }
      }
      return doc;
    },

    createUnifiedDocument(mode = 'spec', presetKey = 'custom', overrides = {}) {
      const now = new Date().toISOString();
      const profileKey = overrides.teamProfile || (typeof this.getActiveProfileKey === 'function' ? this.getActiveProfileKey() : 'data_quality') || 'data_quality';
      const isBrk = mode === 'breakdown';
      const brk = (isBrk && typeof this.createDefaultBreakdown === 'function')
        ? this.createDefaultBreakdown(presetKey || 'custom')
        : null;

      const doc = {
        id: overrides.id || genUnifiedId(isBrk ? 'BRK' : 'DOC'),
        title: overrides.title || '',
        docMode: isBrk ? 'breakdown' : 'spec',
        breakdownMode: presetKey || 'custom',
        enabledModules: isBrk ? [...BREAKDOWN_PRESET_MODULES] : [...SPEC_PRESET_MODULES],
        teamProfile: profileKey,
        teamAttributes: {},
        validationType: '',
        team: '',
        usernames: [],
        activeSections: [],
        dynamicInputs: [],
        validatedModels: [],
        validatedTables: [],
        screenshots: [],
        documentType: isBrk ? 'Modular Breakdown Document' : '',
        businessDomain: overrides.businessDomain || '',
        owner: overrides.owner || '',
        reviewer: '',
        status: overrides.status || 'Draft',
        priority: 'Medium',
        executionFrequency: '',
        version: overrides.version || '1.0',
        createdAt: now,
        updatedAt: now,
        executiveSummary: overrides.executiveSummary || '',
        businessObjective: '',
        userInfo: {
          username: null,
          useremail: null,
          userphone: null
        },
        username: null,
        useremail: null,
        userphone: null,
        dataSource: Object.assign({
          system: '',
          catalog: '',
          schema: '',
          tables: [],
          tableEntries: [],
          domain: '',
          dataOwner: '',
          technicalOwner: '',
          dependencies: '',
          mappings: []
        }, overrides.dataSource || {}),
        rules: [],
        sqlQueries: [],
        sqlQuery: '',
        sqlDialect: 'Trino',
        sqlNotes: '',
        expectedResult: '',
        actualResult: '',
        threshold: '',
        remediation: '',
        executions: [],
        issues: [],
        approvals: [],
        versionHistory: [],
        notes: overrides.notes || '',
        breakdown: brk
      };

      if (doc.breakdown) {
        doc.breakdown.id = doc.id;
        doc.breakdown.title = doc.title;
        doc.breakdown.owner = doc.owner;
        doc.breakdown.domain = doc.businessDomain;
        doc.breakdown.status = doc.status;
        doc.breakdown.version = doc.version;
        doc.breakdown.summary = doc.executiveSummary;
      }

      return this.ensureUnifiedDocStructure(doc);
    },

    convertLegacyBreakdownToDoc(rawBrk) {
      if (!rawBrk || typeof this.normalizeBreakdown !== 'function') return null;
      const brk = this.normalizeBreakdown(rawBrk);
      const brkEntries = (brk.technical && Array.isArray(brk.technical.tableEntries))
        ? brk.technical.tableEntries.map((e, i) => ({
            id: e.id || `tbl-${i + 1}`,
            catalog: e.catalog || '',
            schema: e.schema || '',
            table: e.table || ''
          })).filter(e => e.catalog || e.schema || e.table)
        : [];
      const firstTable = brkEntries[0] || { catalog: '', schema: '', table: '' };
      const sqlQueries = (brk.technical && Array.isArray(brk.technical.snippets) ? brk.technical.snippets : []).map((sn, i) => ({
        id: sn.id || `Q-${i + 1}`,
        title: sn.title || `Snippet ${i + 1}`,
        dialect: sn.language || 'SQL / Trino',
        query: sn.code || '',
        notes: ''
      }));
      const richNotesHtml = (brk.richNotes || []).map(n => {
        const title = n.title ? `<h3>${this.escapeHtml(n.title)}</h3>` : '';
        return `${title}${n.html || ''}`;
      }).join('<hr>') || brk.notes || '';
      const hasAnalytics = Array.isArray(brk.enabledBlocks) && brk.enabledBlocks.includes('analytics');

      const doc = {
        id: brk.id || genUnifiedId('BRK'),
        title: brk.title || 'Untitled Breakdown',
        docMode: 'breakdown',
        breakdownMode: brk.mode || 'custom',
        enabledModules: hasAnalytics ? [...BREAKDOWN_PRESET_MODULES, 'analytics'] : [...BREAKDOWN_PRESET_MODULES],
        teamProfile: brk.teamProfile || (typeof this.getActiveProfileKey === 'function' ? this.getActiveProfileKey() : 'data_quality'),
        teamAttributes: {},
        validationType: 'Modular Breakdown',
        team: 'Breakdown Studio',
        usernames: brk.owner ? [brk.owner] : [],
        activeSections: [],
        dynamicInputs: [],
        validatedModels: [],
        validatedTables: [],
        screenshots: [],
        documentType: 'Modular Breakdown Document',
        businessDomain: brk.domain || '',
        owner: brk.owner || '',
        reviewer: '',
        status: brk.status || 'In Progress',
        priority: 'Medium',
        executionFrequency: 'On Demand',
        version: brk.version || '1.0',
        createdAt: brk.createdAt || new Date().toISOString(),
        updatedAt: brk.updatedAt || new Date().toISOString(),
        executiveSummary: brk.summary || '',
        businessObjective: '',
        dataSource: {
          system: '',
          catalog: firstTable.catalog || '',
          schema: firstTable.schema || '',
          tables: brkEntries.map(e => e.table).filter(Boolean),
          tableEntries: brkEntries,
          domain: brk.domain || '',
          dataOwner: brk.owner || '',
          technicalOwner: '',
          dependencies: '',
          mappings: []
        },
        rules: [],
        sqlQueries,
        sqlQuery: sqlQueries[0] ? sqlQueries[0].query : '',
        sqlDialect: sqlQueries[0] ? sqlQueries[0].dialect : 'Trino',
        sqlNotes: '',
        executions: [],
        issues: [],
        approvals: (brk.signoffs || []).map(s => ({
          reviewer: s.name || s.role || 'Reviewer',
          role: s.role || '',
          status: s.status || 'Pending',
          timestamp: s.date || new Date().toISOString(),
          comments: ''
        })),
        versionHistory: Array.isArray(brk.versionHistory) ? brk.versionHistory : [],
        notes: richNotesHtml,
        breakdown: brk
      };

      return this.ensureUnifiedDocStructure(doc);
    },

    async migrateLegacyBreakdownsToDocuments() {
      if (!Array.isArray(this.documents)) this.documents = [];
      if (!Array.isArray(this.breakdowns)) this.breakdowns = [];

      // Normalize all existing documents first
      this.documents = this.documents.map(d => this.ensureUnifiedDocStructure(d));

      let migrated = 0;
      const existingIds = new Set(this.documents.map(d => d.id));
      for (const b of this.breakdowns) {
        if (!b || !b.id || existingIds.has(b.id)) continue;
        const converted = this.convertLegacyBreakdownToDoc(b);
        if (!converted) continue;
        try {
          await this.dbPut('documents', converted);
        } catch (e) {}
        this.documents.unshift(converted);
        existingIds.add(converted.id);
        migrated++;
      }

      this.syncBreakdownsMirrorFromDocuments();
      return migrated;
    },

    syncBreakdownsMirrorFromDocuments() {
      const derived = [];
      (this.documents || []).forEach(d => {
        this.ensureUnifiedDocStructure(d);
        if ((d.docMode === 'breakdown' || d.docMode === 'hybrid') && d.breakdown) {
          d.breakdown.id = d.id;
          d.breakdown.title = d.title || d.breakdown.title;
          d.breakdown.status = d.status || d.breakdown.status;
          d.breakdown.version = d.version || d.breakdown.version;
          d.breakdown.owner = d.owner || d.breakdown.owner;
          d.breakdown.domain = d.businessDomain || d.breakdown.domain;
          d.breakdown.updatedAt = d.updatedAt || d.breakdown.updatedAt;
          derived.push(d.breakdown);
        }
      });
      this.breakdowns = derived;
    },

    syncUnifiedBreakdownIntoDoc(doc) {
      if (!doc || !doc.breakdown) return;
      const b = doc.breakdown;
      b.id = doc.id || b.id;
      b.title = doc.title || b.title || 'Untitled Breakdown';
      b.status = doc.status || b.status;
      b.version = doc.version || b.version;
      b.owner = doc.owner || b.owner;
      b.domain = doc.businessDomain || b.domain;
      b.summary = doc.executiveSummary || b.summary;
      b.mode = doc.breakdownMode || b.mode || 'wbs';
      b.updatedAt = doc.updatedAt || new Date().toISOString();

      // Mirror Data Source & SQL queries into breakdown technical context for pure-breakdown PDF export
      if (!b.technical) b.technical = { tableEntries: [], snippets: [] };
      const ds = doc.dataSource || {};
      let docEntries = Array.isArray(ds.tableEntries) ? ds.tableEntries : [];
      if (docEntries.length === 0 && (ds.catalog || ds.schema || (Array.isArray(ds.tables) && ds.tables.length > 0))) {
        const tblNames = Array.isArray(ds.tables) ? ds.tables.filter(Boolean) : [];
        docEntries = (tblNames.length > 0 ? tblNames : ['']).map((tName, idx) => ({
          id: `tb-${idx + 1}`,
          catalog: ds.catalog || '',
          schema: ds.schema || '',
          table: tName
        }));
      }
      if (docEntries.length > 0) {
        b.technical.tableEntries = docEntries.map((entry, idx) => ({
          id: entry.id || (b.technical.tableEntries[idx] && b.technical.tableEntries[idx].id) || `tb-${idx + 1}`,
          system: entry.system || '',
          catalog: entry.catalog || '',
          schema: entry.schema || '',
          table: entry.table || ''
        }));
      }

      if (Array.isArray(doc.sqlQueries) && doc.sqlQueries.length > 0) {
        b.technical.snippets = doc.sqlQueries
          .filter(q => (q.query && q.query.trim()) || (q.title && q.title.trim()))
          .map((q, idx) => ({
            id: q.id || `sn-${idx + 1}`,
            title: q.title || `Snippet ${idx + 1}`,
            language: q.dialect || doc.sqlDialect || 'SQL / Trino',
            code: q.query || ''
          }));
      }

      if (typeof doc.notes === 'string' && doc.notes.trim()) {
        b.richNotes = [{
          id: (b.richNotes && b.richNotes[0] && b.richNotes[0].id) || 'rn-unified-1',
          title: 'Notes',
          html: typeof this.sanitizeRichHtml === 'function' ? this.sanitizeRichHtml(doc.notes) : doc.notes
        }];
      }

      const wantsAnalytics = Array.isArray(doc.enabledModules) && doc.enabledModules.includes('analytics');
      if (!Array.isArray(b.enabledBlocks)) b.enabledBlocks = ['summary', 'hierarchy', 'technical', 'raid', 'notes_signoff'];
      if (wantsAnalytics && !b.enabledBlocks.includes('analytics')) b.enabledBlocks.push('analytics');
      else if (!wantsAnalytics) b.enabledBlocks = b.enabledBlocks.filter(k => k !== 'analytics');

      // Mirror breakdown mode
      doc.docMode = this.computeDocMode(doc);
    },

    // ====================================================================
    // 2. MODULAR BLOCKS BAR & EMBEDDED BREAKDOWN TAB UI
    // ====================================================================

    getDocModeBadgeHtml(doc) {
      const mode = doc?.docMode || this.computeDocMode(doc);
      if (mode === 'hybrid') return `<span class="unified-mode-badge mode-hybrid" title="Contains both Specification and Breakdown sections">⚡ Hybrid</span>`;
      if (mode === 'breakdown') return `<span class="unified-mode-badge mode-breakdown" title="Modular Breakdown Document">🧩 Breakdown</span>`;
      return `<span class="unified-mode-badge mode-spec" title="Standard Specification Document">📄 Spec</span>`;
    },

    renderStudioControlsHtml(doc) {
      this.ensureUnifiedDocStructure(doc);
      const mods = doc.enabledModules || SPEC_PRESET_MODULES;
      const mode = doc.docMode || 'spec';
      const hasBrk = mods.includes('breakdown');
      const activeBrkPreset = doc.breakdownMode || (doc.breakdown && doc.breakdown.mode) || 'wbs';
      const brkPresets = [
        { key: 'wbs', label: 'WBS' },
        { key: 'pipeline', label: 'Pipeline' },
        { key: 'kpi_rca', label: 'KPI / RCA' },
        { key: 'requirement', label: 'BRD' },
        { key: 'custom', label: 'Custom' }
      ];
      const visibleCount = mods.filter(k => k !== 'analytics').length;

      return `
        <div class="studio-controls-group">
          <div class="studio-mode-segment" role="group" aria-label="Document mode">
            <button type="button" class="studio-mode-btn ${mode === 'spec' ? 'active' : ''}" data-studio-mode="spec" title="Specification Mode (Data Sources, SQL, Screenshots, Governance)">Spec</button>
            <button type="button" class="studio-mode-btn ${mode === 'breakdown' ? 'active' : ''}" data-studio-mode="breakdown" title="Breakdown Mode (Tree, Actions, RAID)">Breakdown</button>
            <button type="button" class="studio-mode-btn ${mode === 'hybrid' ? 'active' : ''}" data-studio-mode="hybrid" title="Hybrid Mode (Specification + Breakdown)">Hybrid</button>
          </div>

          <div class="studio-sections-dropdown" id="studio-sections-dropdown">
            <button type="button" class="btn btn-outline btn-sm studio-sections-trigger" id="btn-studio-sections" aria-haspopup="true" aria-expanded="false" title="Show or hide sections &amp; presets">
              <span>⚙ Sections</span>
              <span class="studio-sections-count">${visibleCount}</span>
            </button>
            <div class="studio-sections-popover" id="studio-sections-popover" role="region" aria-label="Customize Visible Sections">
              <div class="studio-pop-header">
                <div class="studio-pop-title">Visible Sections</div>
                <div class="studio-pop-sub">Toggle blocks shown in the Studio &amp; exported PDF</div>
              </div>
              <div class="studio-sections-grid">
                ${UNIFIED_MODULES.map(m => {
                  if (m.requires && !mods.includes(m.requires)) return '';
                  const active = mods.includes(m.key);
                  const optLabel = m.optional ? ' <span class="unified-opt-tag">Optional</span>' : '';
                  return `<button type="button" class="studio-sec-toggle unified-mod-pill ${active ? 'is-active' : ''} ${m.locked ? 'is-locked' : ''}" data-umod="${m.key}" ${m.locked ? 'disabled' : ''}>
                    <span class="studio-sec-check">${active ? '✓' : ''}</span>
                    <span class="studio-sec-label">${m.icon} ${this.escapeHtml(m.label)}${optLabel}</span>
                  </button>`;
                }).join('')}
              </div>
              ${hasBrk ? `
                <div class="studio-pop-section">
                  <div class="studio-pop-eyebrow">Breakdown Preset</div>
                  <div class="studio-preset-chips">
                    ${brkPresets.map(p => `<button type="button" class="studio-preset-chip ${activeBrkPreset === p.key ? 'active' : ''}" data-brk-preset="${p.key}">${this.escapeHtml(p.label)}</button>`).join('')}
                  </div>
                </div>
              ` : ''}
              <div class="studio-pop-footer">
                <input type="file" id="unified-pdf-import-input" accept=".pdf" style="display: none;">
                <button type="button" class="btn btn-outline btn-xs" id="unified-btn-import-pdf" style="width: 100%; justify-content: center;">
                  📥 Import Editable PDF (Spec / Breakdown / External)
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    },

    renderUnifiedModularBarHtml(doc) {
      return this.renderStudioControlsHtml(doc);
    },

    renderUnifiedBreakdownTabHtml(doc) {
      if (!doc || !this.hasUnifiedModule(doc, 'breakdown')) return '';
      this.ensureUnifiedDocStructure(doc);
      const hasAnalytics = this.hasUnifiedModule(doc, 'analytics');
      const displayMode = this.activeBreakdownDisplayMode || this.breakdownDisplayMode || 'tree';

      return `
        <div class="unified-brk-panel">
          ${hasAnalytics ? `
            <div class="card brk-card" id="brk-block-analytics">
              <div class="card-header" style="justify-content: space-between; align-items: center;">
                <span class="card-title">📊 Structure Analytics &amp; Visual Summary</span>
                <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                  <span style="font-size: 11px; color: var(--text-muted);">Auto-calculated from breakdown items</span>
                  <button type="button" class="btn btn-outline btn-xs" id="btn-brk-hide-analytics" title="Hide Structure Analytics &amp; Visual Summary">✕ Hide</button>
                </div>
              </div>
              <div class="card-body">
                <div class="brk-kpi-grid" id="brk-kpi-grid"></div>
                <div class="brk-chart-box">
                  <canvas id="brk-analytics-chart" height="190"></canvas>
                </div>
              </div>
            </div>
          ` : ''}

          <div class="card brk-card" id="brk-block-hierarchy">
            <div class="card-header studio-brk-header">
              <div class="studio-brk-header-left">
                <span class="card-title">🌳 Breakdown Structure</span>
                <div class="brk-view-toggle">
                  <button type="button" class="brk-view-btn ${displayMode === 'tree' ? 'active' : ''}" data-display="tree">Tree</button>
                  <button type="button" class="brk-view-btn ${displayMode === 'table' ? 'active' : ''}" data-display="table">Table</button>
                  <button type="button" class="brk-view-btn ${displayMode === 'timeline' ? 'active' : ''}" data-display="timeline">Timeline</button>
                </div>
              </div>
              <div class="studio-brk-actions">
                <button type="button" class="btn btn-outline btn-xs" id="brk-btn-undo" title="Undo last structural change" ${(this._brkUndoStack && this._brkUndoStack.length > 0) ? '' : 'disabled'}>↩ Undo</button>
                <button type="button" class="btn btn-outline btn-xs" id="brk-btn-expand-all" title="Expand all sections">⊞</button>
                <button type="button" class="btn btn-outline btn-xs" id="brk-btn-collapse-all" title="Collapse all sections">⊟</button>
                <button type="button" class="btn btn-outline btn-xs" id="brk-btn-insert-snippet" title="Insert reusable snippet">★ Snippet</button>
                <button type="button" class="btn btn-outline btn-xs" id="brk-btn-add-child" title="Add sub-item">↳ Item</button>
                <button type="button" class="btn btn-primary btn-xs" id="brk-btn-add-root" title="Add root section">＋ Section</button>
              </div>
            </div>
            <div class="brk-structure-subbar studio-brk-subbar">
              <input type="text" id="brk-item-filter-input" class="form-control form-control-sm studio-brk-filter" placeholder="Filter items..." value="${this.escapeHtml(this._brkItemFilterText || '')}">
              <span class="brk-drag-hint">Drag <strong>⋮⋮</strong> to reorder or nest &bull; <kbd>Tab</kbd> / <kbd>Shift+Tab</kbd></span>
            </div>
            <div id="brk-bulk-bar" class="brk-bulk-bar" style="display: none;"></div>
            <div class="card-body" id="brk-items-container" style="padding: 14px 16px;"></div>
          </div>

          <div class="card brk-card" id="brk-block-raid">
            <div class="card-header" style="justify-content: space-between; align-items: center;">
              <span class="card-title">⚠ Risks &amp; Dependencies (RAID)</span>
              <button type="button" class="btn btn-outline btn-xs" id="brk-btn-add-raid">＋ Add Entry</button>
            </div>
            <div class="card-body" id="brk-raid-container" style="padding: 14px 16px;"></div>
          </div>
        </div>
      `;
    },

    bindUnifiedBreakdownTabEvents(container) {
      const doc = this.currentDoc;
      if (!doc || !container) return;

      // 0. 3-way Mode Segmented Control (Spec | Breakdown | Hybrid)
      container.querySelectorAll('.studio-mode-btn[data-studio-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          const mode = btn.dataset.studioMode;
          if (!mode || mode === doc.docMode) return;
          this.syncDocFromForm();
          if (mode === 'spec') {
            doc.enabledModules = [...SPEC_PRESET_MODULES];
            this.currentEditorTab = 'tab-meta';
          } else if (mode === 'breakdown') {
            doc.enabledModules = [...BREAKDOWN_PRESET_MODULES];
            if (!doc.breakdown && typeof this.createDefaultBreakdown === 'function') {
              doc.breakdown = this.createDefaultBreakdown(doc.breakdownMode || 'wbs');
            }
            this.currentEditorTab = 'tab-breakdown';
          } else if (mode === 'hybrid') {
            doc.enabledModules = ['meta', 'breakdown', ...SPEC_PRESET_MODULES.slice(1)];
            if (!doc.breakdown && typeof this.createDefaultBreakdown === 'function') {
              doc.breakdown = this.createDefaultBreakdown(doc.breakdownMode || 'wbs');
            }
            this.currentEditorTab = 'tab-breakdown';
          }
          doc.docMode = this.computeDocMode(doc);
          this.renderEditor(container);
        });
      });

      // 0b. Sections Popover Toggle & Outside Click Close
      const secWrap = document.getElementById('studio-sections-dropdown');
      const secBtn = document.getElementById('btn-studio-sections');
      const closePop = () => {
        if (secWrap) secWrap.classList.remove('is-open');
        if (secBtn) secBtn.setAttribute('aria-expanded', 'false');
      };
      const togglePop = (e) => {
        if (e) e.stopPropagation();
        if (!secWrap) return;
        const open = !secWrap.classList.contains('is-open');
        secWrap.classList.toggle('is-open', open);
        if (secBtn) secBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      };
      secBtn?.addEventListener('click', togglePop);
      document.getElementById('btn-rail-customize-sections')?.addEventListener('click', togglePop);
      document.getElementById('studio-sections-popover')?.addEventListener('click', (e) => e.stopPropagation());
      if (this._studioOutsideCloseHandler) {
        document.removeEventListener('click', this._studioOutsideCloseHandler);
      }
      this._studioOutsideCloseHandler = () => closePop();
      document.addEventListener('click', this._studioOutsideCloseHandler);

      // 0c. Breakdown Preset Chips inside Sections popover
      container.querySelectorAll('.studio-preset-chip[data-brk-preset]').forEach(chip => {
        chip.addEventListener('click', () => {
          const presetKey = chip.dataset.brkPreset;
          if (!presetKey) return;
          this.syncDocFromForm();
          doc.breakdownMode = presetKey;
          if ((!doc.breakdown || !Array.isArray(doc.breakdown.items) || doc.breakdown.items.length === 0) && typeof this.createDefaultBreakdown === 'function') {
            doc.breakdown = this.createDefaultBreakdown(presetKey);
          } else if (doc.breakdown) {
            doc.breakdown.mode = presetKey;
          }
          if (!doc.enabledModules.includes('breakdown')) doc.enabledModules.push('breakdown');
          doc.docMode = this.computeDocMode(doc);
          this.currentEditorTab = 'tab-breakdown';
          this.renderEditor(container);
          this.showToast(`Applied ${chip.textContent.trim()} breakdown preset`, 'success');
        });
      });

      // 1. Modular block toggle pills (inside Sections popover)
      container.querySelectorAll('.unified-mod-pill').forEach(pill => {
        pill.addEventListener('click', () => {
          const key = pill.dataset.umod;
          if (!key || key === 'meta') return;
          this.syncDocFromForm();
          this.ensureUnifiedDocStructure(doc);

          if (doc.enabledModules.includes(key)) {
            if (doc.enabledModules.length <= 2) {
              this.showToast('Keep at least one content section active.', 'warning');
              return;
            }
            doc.enabledModules = doc.enabledModules.filter(k => k !== key);
            if (key === 'breakdown') {
              doc.enabledModules = doc.enabledModules.filter(k => k !== 'analytics');
            }
          } else {
            doc.enabledModules.push(key);
            if (key === 'breakdown' && !doc.breakdown && typeof this.createDefaultBreakdown === 'function') {
              doc.breakdown = this.createDefaultBreakdown(doc.breakdownMode || 'wbs');
            }
          }

          doc.docMode = this.computeDocMode(doc);
          const visibleTabs = this.getEditorTabsList(doc.teamProfile || this.getActiveProfileKey(), doc);
          if (!visibleTabs.some(t => t.key === this.currentEditorTab)) {
            this.currentEditorTab = visibleTabs[0] ? visibleTabs[0].key : 'tab-meta';
          }
          if (key === 'breakdown' && doc.enabledModules.includes('breakdown')) {
            this.currentEditorTab = 'tab-breakdown';
          }
          this.renderEditor(container);
        });
      });

      // 2. Universal Import PDF inside Sections popover
      const pdfInp = document.getElementById('unified-pdf-import-input');
      document.getElementById('unified-btn-import-pdf')?.addEventListener('click', () => pdfInp?.click());
      pdfInp?.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) this.importUnifiedPdfFile(e.target.files[0]);
        e.target.value = '';
      });

      // 4. Wire embedded Breakdown workspace if enabled
      if (!this.hasUnifiedModule(doc, 'breakdown') || !doc.breakdown) return;
      this.currentBreakdown = doc.breakdown;

      if (typeof this.renderActionTypesDatalist === 'function') this.renderActionTypesDatalist();
      if (typeof this.renderBreakdownItems === 'function') this.renderBreakdownItems();
      if (typeof this.renderBreakdownRaid === 'function') this.renderBreakdownRaid();
      if (typeof this.refreshBreakdownAnalytics === 'function') this.refreshBreakdownAnalytics();

      document.getElementById('btn-brk-hide-analytics')?.addEventListener('click', () => {
        this.syncDocFromForm();
        doc.enabledModules = doc.enabledModules.filter(k => k !== 'analytics');
        this.renderEditor(container);
      });

      container.querySelectorAll('#tab-breakdown .brk-view-btn[data-display]').forEach(btn => {
        btn.addEventListener('click', () => {
          const nextMode = btn.dataset.display || 'tree';
          this.breakdownDisplayMode = nextMode;
          this.activeBreakdownDisplayMode = nextMode;
          container.querySelectorAll('#tab-breakdown .brk-view-btn[data-display]').forEach(b => b.classList.toggle('active', b === btn));
          this.renderBreakdownItems?.();
        });
      });

      document.getElementById('brk-btn-undo')?.addEventListener('click', () => this.undoBreakdownStructure?.());
      document.getElementById('brk-btn-expand-all')?.addEventListener('click', () => {
        (doc.breakdown.items || []).forEach(it => { it.collapsed = false; });
        this.renderBreakdownItems?.();
      });
      document.getElementById('brk-btn-collapse-all')?.addEventListener('click', () => {
        (doc.breakdown.items || []).forEach(it => { if ((it.level || 0) === 0) it.collapsed = true; });
        this.renderBreakdownItems?.();
      });
      document.getElementById('brk-btn-insert-snippet')?.addEventListener('click', () => {
        this.currentBreakdown = doc.breakdown;
        this.openInsertSubtreeSnippetModal?.();
      });
      document.getElementById('brk-btn-add-root')?.addEventListener('click', () => {
        this.currentBreakdown = doc.breakdown;
        this.addBreakdownItem?.((doc.breakdown.items || []).length, 0, { focusNew: true });
      });
      document.getElementById('brk-btn-add-child')?.addEventListener('click', () => {
        this.currentBreakdown = doc.breakdown;
        const items = doc.breakdown.items || [];
        const lvl = items.length > 0 ? Math.min(3, (items[items.length - 1].level || 0) === 0 ? 1 : (items[items.length - 1].level || 1)) : 0;
        this.addBreakdownItem?.(items.length, lvl, { focusNew: true });
      });
      document.getElementById('brk-item-filter-input')?.addEventListener('input', (e) => {
        this._brkItemFilterText = e.target.value;
        this.renderBreakdownItems?.();
      });
      document.getElementById('brk-btn-add-raid')?.addEventListener('click', () => {
        this.currentBreakdown = doc.breakdown;
        if (!Array.isArray(doc.breakdown.risks)) doc.breakdown.risks = [];
        doc.breakdown.risks.push({
          id: `rk-${Date.now().toString(36)}`,
          type: 'Risk',
          title: '',
          impact: 'Medium',
          owner: doc.owner || '',
          mitigation: ''
        });
        this.renderBreakdownRaid?.();
      });
    },

    // ====================================================================
    // 3. UNIVERSAL LOSSLESS EDITABLE PDF EMBED & IMPORT
    // ====================================================================

    encodeUnifiedDocPdfPayload(doc) {
      if (!doc) return '';
      const clone = JSON.parse(JSON.stringify(doc));
      delete clone._originalId;
      let json = JSON.stringify(clone);
      // Omit heavy screenshot dataUrls only if serialized JSON exceeds 2 MB
      if (json.length > MAX_EMBEDDED_PAYLOAD_CHARS && Array.isArray(clone.screenshots)) {
        clone.screenshots = clone.screenshots.map(ss => ({ id: ss.id, name: ss.name, caption: ss.caption, placement: ss.placement, relatedQueryId: ss.relatedQueryId, dataUrl: '' }));
        json = JSON.stringify(clone);
      }
      return `${DOC_PDF_MARKER_V2}${utf8ToBase64(json)}`;
    },

    _extractMarkerPayload(arrayBuffer, marker) {
      try {
        const bytes = new Uint8Array(arrayBuffer);
        const chunkSize = 0x8000;
        let text = '';
        for (let i = 0; i < bytes.length; i += chunkSize) {
          text += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
        }
        const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`${escaped}([A-Za-z0-9+/=]+)`);
        const match = text.match(re);
        if (match && match[1]) {
          return JSON.parse(base64ToUtf8(match[1]));
        }
      } catch (e) {
        console.warn(`PDF marker scan (${marker}) warning:`, e);
      }
      return null;
    },

    async importUnifiedPdfFile(file, options = {}) {
      if (!file) return null;
      try {
        const arrayBuffer = await file.arrayBuffer();

        // 1. Universal V2 lossless payload (Spec / Breakdown / Hybrid)
        let v2 = this._extractMarkerPayload(arrayBuffer, DOC_PDF_MARKER_V2);
        let v1 = !v2 ? this._extractMarkerPayload(arrayBuffer, BRK_PDF_MARKER_V1) : null;

        // Metadata fallback via pdf.js
        let pdfDoc = null;
        if (!v2 && !v1 && window.pdfjsLib) {
          pdfDoc = await window.pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise;
          try {
            const meta = await pdfDoc.getMetadata();
            const subj = meta && meta.info && meta.info.Subject ? String(meta.info.Subject) : '';
            const m2 = subj.match(/DQD_DOC_V2:([A-Za-z0-9+/=]+)/);
            const m1 = subj.match(/DQD_BREAKDOWN_V1:([A-Za-z0-9+/=]+)/);
            if (m2 && m2[1]) v2 = JSON.parse(base64ToUtf8(m2[1]));
            else if (m1 && m1[1]) v1 = JSON.parse(base64ToUtf8(m1[1]));
          } catch (e) {}
        }

        let restoredDoc = null;
        let isLossless = false;
        let formatLabel = 'External PDF';

        if (v2) {
          restoredDoc = this.ensureUnifiedDocStructure(v2);
          isLossless = true;
          formatLabel = `Editable ${restoredDoc.docMode === 'hybrid' ? 'Hybrid' : (restoredDoc.docMode === 'breakdown' ? 'Breakdown' : 'Specification')} PDF`;
        } else if (v1) {
          restoredDoc = this.convertLegacyBreakdownToDoc(v1);
          isLossless = true;
          formatLabel = 'Legacy Breakdown PDF (Upgraded)';
        } else {
          // 3. External PDF heuristic parse via pdf.js
          if (!pdfDoc && window.pdfjsLib) {
            pdfDoc = await window.pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise;
          }
          if (pdfDoc && typeof this.parseExternalPdfToBreakdown === 'function') {
            const parsedBrk = await this.parseExternalPdfToBreakdown(pdfDoc, file.name);
            restoredDoc = this.convertLegacyBreakdownToDoc(parsedBrk);
          } else {
            this.showToast('Unable to parse external PDF: pdf.js not loaded.', 'error');
            return null;
          }
        }

        if (!restoredDoc) return null;

        if (options.silent) {
          return { doc: restoredDoc, isLossless, formatLabel };
        }

        // Open clean import confirmation modal
        const itemCount = (restoredDoc.breakdown && Array.isArray(restoredDoc.breakdown.items)) ? restoredDoc.breakdown.items.length : 0;
        const ruleCount = Array.isArray(restoredDoc.rules) ? restoredDoc.rules.length : 0;
        const html = `
          <div>
            <div class="alert-banner ${isLossless ? 'alert-success' : 'alert-info'}" style="margin-bottom:14px;">
              <span>${isLossless ? '✅' : '🔍'}</span>
              <div><strong>${this.escapeHtml(formatLabel)} Detected!</strong> ${isLossless ? 'Every section, rule, SQL query, note, and breakdown item will be restored 100% accurately.' : 'Extracted structure heuristically — refine inside Unified Studio.'}</div>
            </div>
            <div class="grid-cols-2" style="gap:12px; margin-bottom:10px;">
              <div><strong>Title:</strong> ${this.escapeHtml(restoredDoc.title || 'Untitled')}</div>
              <div><strong>Mode:</strong> ${this.getDocModeBadgeHtml(restoredDoc)}</div>
              <div><strong>Breakdown Items:</strong> ${itemCount}</div>
              <div><strong>Validation Rules:</strong> ${ruleCount}</div>
            </div>
          </div>
        `;

        const buttons = [
          { label: 'Cancel', class: 'btn-outline', action: () => this.closeModal() }
        ];
        if (isLossless) {
          buttons.push({
            label: 'Import as New Copy',
            class: 'btn-outline',
            action: () => {
              restoredDoc.id = genUnifiedId(restoredDoc.docMode === 'breakdown' ? 'BRK' : 'DOC');
              delete restoredDoc._originalId;
              this.closeModal();
              this.currentDoc = restoredDoc;
              this.currentEditorTab = restoredDoc.docMode === 'breakdown' ? 'tab-breakdown' : 'tab-meta';
              this.navigateTo('editor');
              this.showToast(`Opened copy "${restoredDoc.title}" in Unified Studio`, 'success');
            }
          });
        }
        buttons.push({
          label: isLossless ? 'Open & Edit Original' : 'Open in Unified Studio',
          class: 'btn-primary',
          action: () => {
            if (isLossless) restoredDoc._originalId = restoredDoc.id;
            this.closeModal();
            this.currentDoc = restoredDoc;
            this.currentEditorTab = restoredDoc.docMode === 'breakdown' ? 'tab-breakdown' : 'tab-meta';
            this.navigateTo('editor');
            this.showToast(`Loaded "${restoredDoc.title}" into Unified Studio`, 'success');
          }
        });

        this.openModal(isLossless ? '✅ Import Editable PDF' : '🔍 Import External PDF', html, buttons, { size: 'lg' });
        return { doc: restoredDoc, isLossless, formatLabel };
      } catch (err) {
        this.showToast('Failed to import PDF: ' + err.message, 'error');
        return null;
      }
    }
  };

  if (window.DQD_App) {
    Object.assign(window.DQD_App, UnifiedStudio);
  }
})();
