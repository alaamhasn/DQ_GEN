/**
 * DATA WORKSPACE DOCUMENTER - UNIVERSAL MODULAR BREAKDOWN STUDIO
 * Approach 5: Breakdown Generator with Lossless PDF Export / Import / Edit
 * 100% Offline, Zero Backend, Pure Vanilla ES6+
 *
 * Extends window.DQD_App via Object.assign before DOMContentLoaded.
 */

(function () {
  'use strict';

  const BRK_PDF_MARKER = 'DQD_BREAKDOWN_V1:';
  const BRK_PDF_KEYWORD = 'DQD_BREAKDOWN_STUDIO';
  const ACTION_TYPES_STORAGE_KEY = 'DQD_BRK_ACTION_TYPES';
  const DEFAULT_ACTION_TYPES = [
    'Build', 'Validate', 'Review', 'Migrate', 'Deploy',
    'Investigate', 'Sign-Off', 'Document', 'Backfill', 'Monitor'
  ];
  const SNIPPET_LANGUAGES = [
    'SQL / Trino', 'Snowflake SQL', 'BigQuery SQL', 'PostgreSQL',
    'Python', 'dbt / Jinja', 'Bash', 'JSON', 'Text'
  ];

  const ALL_BLOCKS = [
    { key: 'summary', label: 'Executive Summary', icon: '📝', defaultEnabled: true },
    { key: 'hierarchy', label: 'Breakdown Tree / Table', icon: '🌳', defaultEnabled: true },
    { key: 'analytics', label: 'Analytics & Visual Summary', icon: '📊', defaultEnabled: false, optional: true },
    { key: 'technical', label: 'Technical & SQL', icon: '💾', defaultEnabled: true },
    { key: 'raid', label: 'Risks & Dependencies', icon: '⚠️', defaultEnabled: true },
    { key: 'notes_signoff', label: 'Notes & Sign-Off', icon: '✅', defaultEnabled: true }
  ];
  const DEFAULT_ENABLED_BLOCKS = ALL_BLOCKS.filter(b => b.defaultEnabled !== false).map(b => b.key);

  const PRIORITY_OPTIONS = ['Critical', 'High', 'Medium', 'Low'];
  const STATUS_OPTIONS = ['Planned', 'In Progress', 'Done', 'Blocked', 'At Risk'];
  const EFFORT_UNITS = [
    { value: 'hrs', label: 'Hours (hrs)' },
    { value: 'pts', label: 'Story Points (pts)' },
    { value: 'days', label: 'Man-Days (days)' },
    { value: '%', label: 'Weight (%)' },
    { value: 'qty', label: 'Units (qty)' }
  ];

  function genId(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  }

  function genBreakdownCode() {
    const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rnd = Math.floor(1000 + Math.random() * 9000);
    return `BRK-${d}-${rnd}`;
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    const chunkSize = 0x8000;
    let binary = '';
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const slice = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode.apply(null, slice);
    }
    return btoa(binary);
  }

  function base64ToUtf8(b64) {
    const clean = String(b64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  }

  function bumpMinorVersion(ver) {
    const s = String(ver || '1.0').trim();
    const parts = s.split('.');
    if (parts.length >= 2 && !isNaN(parseInt(parts[1], 10))) {
      parts[1] = String(parseInt(parts[1], 10) + 1);
      return parts.slice(0, 2).join('.');
    }
    const n = parseFloat(s);
    if (!isNaN(n)) return (n + 0.1).toFixed(1);
    return '1.1';
  }

  function hexToRgbTuple(hex, fallback) {
    if (!hex || typeof hex !== 'string') return fallback;
    const h = hex.replace('#', '').trim();
    if (h.length === 3) {
      return [
        parseInt(h[0] + h[0], 16) || fallback[0],
        parseInt(h[1] + h[1], 16) || fallback[1],
        parseInt(h[2] + h[2], 16) || fallback[2]
      ];
    }
    if (h.length === 6) {
      return [
        parseInt(h.slice(0, 2), 16),
        parseInt(h.slice(2, 4), 16),
        parseInt(h.slice(4, 6), 16)
      ];
    }
    return fallback;
  }

  const BreakdownStudio = {

    // ====================================================================
    // 1. PRESETS & DEFAULT SCHEMA
    // ====================================================================

    getBreakdownPresets() {
      return [
        {
          key: 'wbs',
          name: 'WBS & Delivery Plan',
          shortName: 'WBS / Tasks',
          icon: '📋',
          color: '#1F4E79',
          effortUnit: 'hrs',
          desc: 'Phases → Deliverables → Tasks with effort rollups, owners, timelines & RAID log.'
        },
        {
          key: 'pipeline',
          name: 'Pipeline & Architecture',
          shortName: 'Pipeline',
          icon: '⚙️',
          color: '#0D9488',
          effortUnit: 'hrs',
          desc: 'Bronze / Silver / Gold / Serving stages, lineage, SQL checks & recovery caveats.'
        },
        {
          key: 'kpi_rca',
          name: 'KPI / Metric & Root-Cause',
          shortName: 'KPI / RCA',
          icon: '📈',
          color: '#4472C4',
          effortUnit: '%',
          desc: 'Top-level KPI or anomaly split into weighted drivers, SQL proof & CAPA actions.'
        },
        {
          key: 'requirement',
          name: 'Requirement-to-Spec (BRD)',
          shortName: 'Requirements',
          icon: '📄',
          color: '#7C3AED',
          effortUnit: 'pts',
          desc: 'Business goals → Functional requirements (MoSCoW) → Acceptance criteria & sign-offs.'
        },
        {
          key: 'custom',
          name: 'Blank Custom Modular',
          shortName: 'Custom',
          icon: '🧩',
          color: '#475569',
          effortUnit: 'hrs',
          desc: 'Clean modular canvas — toggle any section blocks and build your own hierarchy.'
        }
      ];
    },

    getBreakdownPresetMeta(mode) {
      const presets = this.getBreakdownPresets();
      return presets.find(p => p.key === mode) || presets[4];
    },

    getBreakdownBlockDefs() {
      return ALL_BLOCKS;
    },

    getSavedActionTypes() {
      const set = new Set(DEFAULT_ACTION_TYPES);
      try {
        const raw = localStorage.getItem(ACTION_TYPES_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) {
          parsed.forEach(v => { const s = String(v || '').trim(); if (s) set.add(s); });
        }
      } catch (e) {}
      (this.breakdowns || []).forEach(b => {
        (b.items || []).forEach(it => {
          const s = String(it.actionType || '').trim();
          if (s) set.add(s);
        });
      });
      if (this.currentBreakdown && Array.isArray(this.currentBreakdown.items)) {
        this.currentBreakdown.items.forEach(it => {
          const s = String(it.actionType || '').trim();
          if (s) set.add(s);
        });
      }
      return Array.from(set).sort((a, b) => a.localeCompare(b));
    },

    rememberActionType(val) {
      const clean = String(val || '').trim();
      if (!clean) return;
      try {
        const raw = localStorage.getItem(ACTION_TYPES_STORAGE_KEY);
        const list = raw ? JSON.parse(raw) : [];
        const arr = Array.isArray(list) ? list : [];
        if (!arr.some(x => String(x || '').toLowerCase() === clean.toLowerCase())) {
          arr.push(clean);
          localStorage.setItem(ACTION_TYPES_STORAGE_KEY, JSON.stringify(arr));
        }
      } catch (e) {}
      this.renderActionTypesDatalist();
    },

    renderActionTypesDatalist() {
      let dl = document.getElementById('dl-brk-action-types');
      if (!dl) {
        dl = document.createElement('datalist');
        dl.id = 'dl-brk-action-types';
        const host = document.getElementById('dqd-datalists-container') || document.body;
        host.appendChild(dl);
      }
      const types = this.getSavedActionTypes();
      dl.innerHTML = types.map(t => `<option value="${this.escapeHtml(t)}"></option>`).join('');
    },

    createDefaultBreakdown(mode = 'custom', options = {}) {
      const now = new Date().toISOString();
      const today = now.slice(0, 10);
      const profileKey = (typeof this.getActiveProfileKey === 'function' ? this.getActiveProfileKey() : 'data_quality') || 'data_quality';
      const defaultOwner = '';
      const preset = this.getBreakdownPresetMeta(mode);

      const base = {
        id: genBreakdownCode(),
        title: '',
        mode: preset.key,
        teamProfile: profileKey,
        domain: '',
        owner: '',
        status: 'Draft',
        version: '1.0',
        effortUnit: preset.effortUnit,
        summary: '',
        enabledBlocks: [...DEFAULT_ENABLED_BLOCKS],
        items: [],
        technical: {
          tableEntries: [],
          snippets: []
        },
        risks: [],
        richNotes: [],
        notes: '',
        signoffs: [],
        sourcePdfName: '',
        createdAt: now,
        updatedAt: now
      };

      if (!(options && options.withSample === true)) {
        return base;
      }

      if (mode === 'wbs') {
        base.title = 'New Data Initiative — Work Breakdown Plan';
        base.summary = 'Structured Work Breakdown Structure (WBS) decomposing project scope into phases, deliverables, and tasks with automated effort and progress rollups.';
        base.items = [
          { id: genId('it'), level: 0, title: 'Phase 1: Discovery & Scope', owner: defaultOwner, actionDate: today, actionType: 'Review', status: 'Done', priority: 'High', metricValue: 0, progress: 0, tag: 'Phase', details: 'Align stakeholders, confirm SLAs and data sources.', collapsed: false },
          { id: genId('it'), level: 1, title: 'Stakeholder Requirements Gathering', owner: defaultOwner, actionDate: today, actionType: 'Document', status: 'Done', priority: 'High', metricValue: 8, progress: 100, tag: 'Deliverable', details: 'Capture KPI definitions, owners and acceptance criteria.', collapsed: false },
          { id: genId('it'), level: 1, title: 'Source System & Schema Profiling', owner: defaultOwner, actionDate: today, actionType: 'Investigate', status: 'Done', priority: 'Medium', metricValue: 6, progress: 100, tag: 'Task', details: 'Profile row counts, null rates and primary key grain.', collapsed: false },
          { id: genId('it'), level: 0, title: 'Phase 2: Build & Validation', owner: defaultOwner, actionDate: '', actionType: 'Build', status: 'In Progress', priority: 'Critical', metricValue: 0, progress: 0, tag: 'Phase', details: 'Implement transformations and automated quality gates.', collapsed: false },
          { id: genId('it'), level: 1, title: 'Core Pipeline & Transformation Logic', owner: defaultOwner, actionDate: '', actionType: 'Build', status: 'In Progress', priority: 'Critical', metricValue: 16, progress: 60, tag: 'Deliverable', details: 'Incremental load with idempotent merge.', collapsed: false },
          { id: genId('it'), level: 2, title: 'Implement Unit & Reconciliation Tests', owner: defaultOwner, actionDate: '', actionType: 'Validate', status: 'Planned', priority: 'High', metricValue: 8, progress: 20, tag: 'Sub-task', details: 'Compare row counts and financial totals vs source.', collapsed: false },
          { id: genId('it'), level: 0, title: 'Phase 3: Sign-Off & Go-Live', owner: defaultOwner, actionDate: '', actionType: 'Deploy', status: 'Planned', priority: 'High', metricValue: 0, progress: 0, tag: 'Phase', details: 'UAT review, documentation handover and monitoring alerts.', collapsed: false },
          { id: genId('it'), level: 1, title: 'Production Cutover & Runbook Handover', owner: defaultOwner, actionDate: '', actionType: 'Sign-Off', status: 'Planned', priority: 'High', metricValue: 4, progress: 0, tag: 'Milestone', details: 'Publish final PDF report and activate alerting.', collapsed: false }
        ];
        base.risks = [
          { id: genId('rk'), type: 'Dependency', title: 'Upstream schema freeze pending source team sign-off', impact: 'High', owner: defaultOwner || 'Source Team', mitigation: 'Lock contract v1.0 before Phase 2 starts.' },
          { id: genId('rk'), type: 'Risk', title: 'Historical backfill may exceed nightly window', impact: 'Medium', owner: defaultOwner || 'Data Eng', mitigation: 'Partition backfill in weekly chunks over weekend.' }
        ];
        base.richNotes = [
          { id: genId('nt'), title: 'Delivery Guidance', html: '<p><strong>Delivery Guidance:</strong> Export this breakdown as an editable PDF and re-import it anytime to update progress and bump the version.</p>' }
        ];
      } else if (mode === 'pipeline') {
        base.title = 'Data Pipeline & Architecture Breakdown';
        base.summary = 'End-to-end medallion architecture decomposition from Bronze ingestion through Silver cleansing, Gold serving, and downstream BI consumption.';
        base.technical = {
          tableEntries: [
            { id: genId('tb'), system: 'Trino / Apache Iceberg', catalog: 'iceberg', schema: 'prod', table: 'fct_daily_orders' }
          ],
          snippets: [
            { id: genId('sn'), title: 'Daily Volume Check', language: 'SQL / Trino', code: 'SELECT event_date, COUNT(*) AS row_cnt\nFROM iceberg.prod.fct_daily_orders\nGROUP BY 1\nORDER BY 1 DESC;' }
          ]
        };
        base.items = [
          { id: genId('it'), level: 0, title: 'Stage 1: Ingestion (Bronze)', owner: defaultOwner, actionDate: today, actionType: 'Migrate', status: 'Done', priority: 'High', metricValue: 0, progress: 0, tag: 'Bronze', details: 'Raw landing zone with append-only ingestion.', collapsed: false },
          { id: genId('it'), level: 1, title: 'Extract CDC / Incremental Batches', owner: defaultOwner, actionDate: today, actionType: 'Migrate', status: 'Done', priority: 'High', metricValue: 8, progress: 100, tag: 'Ingestion', details: 'Keyed by updated_at watermark, daily 02:00 UTC.', collapsed: false },
          { id: genId('it'), level: 0, title: 'Stage 2: Cleansing & Transform (Silver)', owner: defaultOwner, actionDate: '', actionType: 'Build', status: 'In Progress', priority: 'Critical', metricValue: 0, progress: 0, tag: 'Silver', details: 'Deduplication, standardization and referential checks.', collapsed: false },
          { id: genId('it'), level: 1, title: 'Deduplicate & Cast Types', owner: defaultOwner, actionDate: '', actionType: 'Build', status: 'In Progress', priority: 'Critical', metricValue: 12, progress: 70, tag: 'Transform', details: 'ROW_NUMBER() over primary key keeping latest record.', collapsed: false },
          { id: genId('it'), level: 1, title: 'DQ Assertion Gates (Nulls / Uniqueness)', owner: defaultOwner, actionDate: '', actionType: 'Validate', status: 'Planned', priority: 'High', metricValue: 6, progress: 30, tag: 'DQ Gate', details: 'Fail pipeline if PK null count > 0.', collapsed: false },
          { id: genId('it'), level: 0, title: 'Stage 3: Serving Mart (Gold)', owner: defaultOwner, actionDate: '', actionType: 'Deploy', status: 'Planned', priority: 'High', metricValue: 0, progress: 0, tag: 'Gold', details: 'Analytics-ready star schema partitioned by event_date.', collapsed: false },
          { id: genId('it'), level: 1, title: 'Aggregate KPI Summary Table', owner: defaultOwner, actionDate: '', actionType: 'Monitor', status: 'Planned', priority: 'Medium', metricValue: 8, progress: 0, tag: 'Serving', details: 'Expose to BI dashboards before 06:00 UTC SLA.', collapsed: false }
        ];
        base.risks = [
          { id: genId('rk'), type: 'Caveat', title: 'Late-arriving records up to 48 hours after event_date', impact: 'Medium', owner: defaultOwner || 'Platform', mitigation: 'Reprocess rolling 3-day lookback partition window.' }
        ];
      } else if (mode === 'kpi_rca') {
        base.title = 'KPI Variance & Root-Cause Breakdown';
        base.effortUnit = '%';
        base.summary = 'Driver tree decomposing a top-level KPI variance into weighted contributing dimensions, verified SQL evidence, and corrective action items (CAPA).';
        base.items = [
          { id: genId('it'), level: 0, title: 'Primary Variance: Metric Discrepancy Investigation', owner: defaultOwner, actionDate: today, actionType: 'Investigate', status: 'In Progress', priority: 'Critical', metricValue: 0, progress: 0, tag: 'KPI', details: 'Investigating variance between source ledger and BI mart.', collapsed: false },
          { id: genId('it'), level: 1, title: 'Driver A: Ingestion Lag & Missing Partitions', owner: defaultOwner, actionDate: today, actionType: 'Backfill', status: 'Done', priority: 'High', metricValue: 45, progress: 100, tag: 'Driver', details: 'Confirmed 2 delayed regional batch files.', collapsed: false },
          { id: genId('it'), level: 1, title: 'Driver B: Duplicate Join Key Inflation', owner: defaultOwner, actionDate: '', actionType: 'Investigate', status: 'In Progress', priority: 'Critical', metricValue: 35, progress: 50, tag: 'Driver', details: 'Many-to-many join on currency lookup table.', collapsed: false },
          { id: genId('it'), level: 1, title: 'Driver C: Null / Unmapped Category Buckets', owner: defaultOwner, actionDate: '', actionType: 'Validate', status: 'Planned', priority: 'Medium', metricValue: 20, progress: 10, tag: 'Driver', details: 'New product codes awaiting dimension mapping.', collapsed: false }
        ];
        base.risks = [
          { id: genId('rk'), type: 'Risk', title: 'Executive report refreshed before backfill completes', impact: 'Critical', owner: defaultOwner || 'Analytics Lead', mitigation: 'Add automated freshness gate & Slack alert.' }
        ];
      } else if (mode === 'requirement') {
        base.title = 'Requirement-to-Specification Breakdown (BRD)';
        base.effortUnit = 'pts';
        base.summary = 'Functional requirements decomposed into MoSCoW priorities and testable acceptance criteria ready for development and validation.';
        base.items = [
          { id: genId('it'), level: 0, title: 'Goal 1: Automated Data Reconciliation', owner: defaultOwner, actionDate: '', actionType: 'Build', status: 'In Progress', priority: 'Critical', metricValue: 0, progress: 0, tag: 'Goal', details: 'Ensure daily source-to-target alignment within 0.01%.', collapsed: false },
          { id: genId('it'), level: 1, title: 'REQ-01: Daily Row Count & Sum Reconciliation', owner: defaultOwner, actionDate: '', actionType: 'Validate', status: 'In Progress', priority: 'Critical', metricValue: 5, progress: 60, tag: 'Must Have', details: 'Given EOD load, when checks run, then delta <= 0.01%.', collapsed: false },
          { id: genId('it'), level: 1, title: 'REQ-02: Exception Alert Notification', owner: defaultOwner, actionDate: '', actionType: 'Monitor', status: 'Planned', priority: 'High', metricValue: 3, progress: 0, tag: 'Should Have', details: 'Send Slack/Email alert with failing table and delta.', collapsed: false },
          { id: genId('it'), level: 0, title: 'Goal 2: Governance & Audit Readiness', owner: defaultOwner, actionDate: '', actionType: 'Review', status: 'Planned', priority: 'High', metricValue: 0, progress: 0, tag: 'Goal', details: 'Maintain traceable sign-offs and evidence archive.', collapsed: false },
          { id: genId('it'), level: 1, title: 'REQ-03: Exportable PDF Evidence Package', owner: defaultOwner, actionDate: '', actionType: 'Document', status: 'Planned', priority: 'Medium', metricValue: 2, progress: 0, tag: 'Could Have', details: 'One-click PDF export with embedded editable structure.', collapsed: false }
        ];
        base.risks = [
          { id: genId('rk'), type: 'Assumption', title: 'Read-only service account access available for audit queries', impact: 'Medium', owner: defaultOwner || 'Infra', mitigation: 'Confirm IAM role before sprint kickoff.' }
        ];
      } else {
        base.title = 'Custom Modular Breakdown';
        base.summary = 'Flexible breakdown workspace. Add root sections and sub-items, toggle modular blocks above, and export/re-import as an editable PDF.';
        base.items = [
          { id: genId('it'), level: 0, title: 'Section 1: Main Topic', owner: defaultOwner, actionDate: '', actionType: '', status: 'Planned', priority: 'Medium', metricValue: 0, progress: 0, tag: 'Section', details: '', collapsed: false },
          { id: genId('it'), level: 1, title: 'Sub-item 1.1', owner: defaultOwner, actionDate: '', actionType: '', status: 'Planned', priority: 'Medium', metricValue: 4, progress: 0, tag: 'Item', details: '', collapsed: false }
        ];
      }

      return base;
    },

    normalizeBreakdown(raw) {
      const now = new Date().toISOString();
      const b = Object.assign({
        id: genBreakdownCode(),
        title: 'Untitled Breakdown',
        mode: 'custom',
        teamProfile: (typeof this.getActiveProfileKey === 'function' ? this.getActiveProfileKey() : 'data_quality') || 'data_quality',
        domain: '',
        owner: '',
        status: 'In Progress',
        version: '1.0',
        effortUnit: 'hrs',
        summary: '',
        enabledBlocks: [...DEFAULT_ENABLED_BLOCKS],
        items: [],
        technical: { tableEntries: [], snippets: [] },
        risks: [],
        richNotes: [],
        notes: '',
        signoffs: [],
        sourcePdfName: '',
        createdAt: now,
        updatedAt: now
      }, raw || {});

      if (!Array.isArray(b.enabledBlocks) || b.enabledBlocks.length === 0) {
        b.enabledBlocks = [...DEFAULT_ENABLED_BLOCKS];
      }
      if (!Array.isArray(b.items)) b.items = [];
      b.items = b.items.map(it => ({
        id: it.id || genId('it'),
        level: Math.max(0, Math.min(3, parseInt(it.level, 10) || 0)),
        title: String(it.title || ''),
        owner: String(it.owner || ''),
        actionDate: String(it.actionDate || ''),
        actionType: String(it.actionType || ''),
        status: STATUS_OPTIONS.includes(it.status) ? it.status : 'Planned',
        priority: PRIORITY_OPTIONS.includes(it.priority) ? it.priority : 'Medium',
        metricValue: isNaN(parseFloat(it.metricValue)) ? 0 : parseFloat(it.metricValue),
        progress: Math.max(0, Math.min(100, isNaN(parseFloat(it.progress)) ? 0 : Math.round(parseFloat(it.progress)))),
        tag: String(it.tag || ''),
        details: String(it.details || ''),
        collapsed: Boolean(it.collapsed)
      }));

      // Normalize technical: migrate legacy single-table/single-snippet format into 0..N arrays
      const rawTech = (b.technical && typeof b.technical === 'object') ? b.technical : {};
      let tableEntries = [];
      if (Array.isArray(rawTech.tableEntries)) {
        tableEntries = rawTech.tableEntries.map(tb => ({
          id: tb.id || genId('tb'),
          system: String(tb.system || ''),
          catalog: String(tb.catalog || ''),
          schema: String(tb.schema || ''),
          table: String(tb.table || '')
        }));
      } else if (rawTech.sourceSystem || rawTech.catalog || rawTech.schema || rawTech.tables) {
        tableEntries = [{
          id: genId('tb'),
          system: String(rawTech.sourceSystem || ''),
          catalog: String(rawTech.catalog || ''),
          schema: String(rawTech.schema || ''),
          table: String(rawTech.tables || '')
        }];
      }

      let snippets = [];
      if (Array.isArray(rawTech.snippets)) {
        snippets = rawTech.snippets.map((sn, i) => ({
          id: sn.id || genId('sn'),
          title: String(sn.title || `Snippet ${i + 1}`),
          language: String(sn.language || 'SQL / Trino'),
          code: String(sn.code || '')
        }));
      } else if (rawTech.sqlSnippet && String(rawTech.sqlSnippet).trim()) {
        snippets = [{
          id: genId('sn'),
          title: 'SQL Snippet 1',
          language: 'SQL / Trino',
          code: String(rawTech.sqlSnippet)
        }];
      }
      b.technical = { tableEntries, snippets };

      // Normalize richNotes: migrate legacy single notes HTML into 0..N array
      if (Array.isArray(b.richNotes)) {
        b.richNotes = b.richNotes.map((n, i) => ({
          id: n.id || genId('nt'),
          title: String(n.title || `Note ${i + 1}`),
          html: typeof n.html === 'string' ? n.html : ''
        }));
      } else if (typeof b.notes === 'string' && b.notes.replace(/<[^>]+>/g, '').trim()) {
        b.richNotes = [{ id: genId('nt'), title: 'General Notes', html: b.notes }];
      } else {
        b.richNotes = [];
      }

      if (!Array.isArray(b.risks)) b.risks = [];
      if (!Array.isArray(b.signoffs)) b.signoffs = [];
      if (typeof b.notes !== 'string') b.notes = '';
      return b;
    },

    // ====================================================================
    // 2. HIERARCHY NUMBERING, ROLLUP & SUBTREE ENGINE
    // ====================================================================

    computeBreakdownHierarchy(items) {
      const list = Array.isArray(items) ? items : [];
      const counters = [0, 0, 0, 0];
      const meta = list.map((item, idx) => {
        const lvl = Math.max(0, Math.min(3, parseInt(item.level, 10) || 0));
        counters[lvl]++;
        for (let k = lvl + 1; k < counters.length; k++) counters[k] = 0;
        // Clamp any skipped ancestors smoothly
        const parts = [];
        for (let k = 0; k <= lvl; k++) {
          parts.push(counters[k] > 0 ? counters[k] : 1);
        }
        const next = list[idx + 1];
        const isParent = Boolean(next && (parseInt(next.level, 10) || 0) > lvl);
        return {
          idx,
          level: lvl,
          wbs: parts.join('.'),
          isParent,
          rolledUpMetric: 0,
          rolledUpProgress: 0,
          leafCount: 0,
          hiddenByAncestor: false
        };
      });

      // Compute rollups for each parent from leaf descendants
      let rootCount = 0;
      let leafCount = 0;
      let totalEffort = 0;
      let progressSum = 0;
      let doneCount = 0;
      let blockedCount = 0;

      for (let i = 0; i < list.length; i++) {
        const m = meta[i];
        const item = list[i];
        if (m.level === 0) rootCount++;

        if (m.isParent) {
          let sumMetric = 0;
          let sumProg = 0;
          let lCount = 0;
          for (let j = i + 1; j < list.length; j++) {
            if (meta[j].level <= m.level) break;
            if (!meta[j].isParent) {
              sumMetric += Number(list[j].metricValue) || 0;
              sumProg += Number(list[j].progress) || 0;
              lCount++;
            }
          }
          m.leafCount = lCount;
          m.rolledUpMetric = lCount > 0 ? Math.round(sumMetric * 100) / 100 : (Number(item.metricValue) || 0);
          m.rolledUpProgress = lCount > 0 ? Math.round(sumProg / lCount) : (Number(item.progress) || 0);
        } else {
          m.rolledUpMetric = Number(item.metricValue) || 0;
          m.rolledUpProgress = Number(item.progress) || 0;
          leafCount++;
          totalEffort += m.rolledUpMetric;
          progressSum += m.rolledUpProgress;
        }

        if (item.status === 'Done') doneCount++;
        if (item.status === 'Blocked' || item.status === 'At Risk') blockedCount++;
      }

      // Determine visibility based on collapsed ancestors
      let hideUntilLevel = null;
      for (let i = 0; i < list.length; i++) {
        const lvl = meta[i].level;
        if (hideUntilLevel !== null) {
          if (lvl > hideUntilLevel) {
            meta[i].hiddenByAncestor = true;
            continue;
          } else {
            hideUntilLevel = null;
          }
        }
        if (meta[i].isParent && list[i].collapsed) {
          hideUntilLevel = lvl;
        }
      }

      const avgProgress = leafCount > 0 ? Math.round(progressSum / leafCount) : 0;

      // Build root groups & structure stats for Analytics
      const rootGroups = [];
      let withDateCount = 0;
      const actionTypeSet = new Set();
      for (let i = 0; i < list.length; i++) {
        if ((list[i].actionDate || '').trim()) withDateCount++;
        if ((list[i].actionType || '').trim()) actionTypeSet.add(list[i].actionType.trim().toLowerCase());
        if (meta[i].level === 0) {
          let subCount = 0;
          for (let j = i + 1; j < list.length; j++) {
            if (meta[j].level <= 0) break;
            subCount++;
          }
          rootGroups.push({
            wbs: meta[i].wbs,
            title: list[i].title || `Section ${meta[i].wbs}`,
            effort: meta[i].rolledUpMetric,
            progress: meta[i].rolledUpProgress,
            subitemCount: subCount
          });
        }
      }

      return {
        meta,
        stats: {
          totalItems: list.length,
          rootCount,
          subitemCount: Math.max(0, list.length - rootCount),
          leafCount,
          withDateCount,
          uniqueActionTypes: actionTypeSet.size,
          totalEffort: Math.round(totalEffort * 100) / 100,
          avgProgress,
          doneCount,
          blockedCount
        },
        rootGroups
      };
    },

    getSubtreeEndIndex(items, idx) {
      const baseLvl = items[idx] ? (parseInt(items[idx].level, 10) || 0) : 0;
      let end = idx;
      for (let j = idx + 1; j < items.length; j++) {
        if ((parseInt(items[j].level, 10) || 0) > baseLvl) end = j;
        else break;
      }
      return end;
    },

    // ====================================================================
    // 3. PERSISTENCE (IndexedDB 'breakdowns' Store)
    // ====================================================================

    async saveCurrentBreakdown(silent = false) {
      if (!this.currentBreakdown) return null;
      this.syncBreakdownFromForm();
      const brk = this.currentBreakdown;

      if (!brk.id || !brk.id.trim()) {
        brk.id = genBreakdownCode();
      }
      if (!brk.title || !brk.title.trim()) {
        brk.title = 'Untitled Breakdown';
      }
      // Persist any custom action types used in items
      (brk.items || []).forEach(it => {
        if (it && it.actionType && String(it.actionType).trim()) {
          this.rememberActionType(it.actionType);
        }
      });
      brk.updatedAt = new Date().toISOString();

      // Record version snapshot before saving & clear unsaved draft flag
      if (typeof this.recordBreakdownVersion === 'function') this.recordBreakdownVersion(brk, silent ? 'Autosave snapshot' : 'Manual save');

      const oldId = brk._originalId;
      const toSave = JSON.parse(JSON.stringify(brk));
      delete toSave._originalId;

      if (oldId && oldId !== toSave.id) {
        try { await this.dbDelete('breakdowns', oldId); } catch (e) {}
        this.breakdowns = (this.breakdowns || []).filter(b => b.id !== oldId);
      }

      await this.dbPut('breakdowns', toSave);
      if (!Array.isArray(this.breakdowns)) this.breakdowns = [];
      const existingIdx = this.breakdowns.findIndex(b => b.id === toSave.id);
      if (existingIdx >= 0) this.breakdowns[existingIdx] = toSave;
      else this.breakdowns.unshift(toSave);

      this.currentBreakdown._originalId = toSave.id;
      this.updateSidebarBadges();
      if (typeof this.logAudit === 'function') {
        await this.logAudit('Breakdown Saved', `Saved breakdown "${toSave.title}" (${toSave.id}, v${toSave.version})`, toSave.owner || 'User', toSave.id);
      }

      if (typeof this.clearWorkspaceDirty === 'function') this.clearWorkspaceDirty('breakdown');
      if (!silent) {
        this.showToast(`Saved Breakdown "${toSave.title}" (v${toSave.version})`, 'success');
      }
      return toSave;
    },

    async deleteBreakdown(id) {
      const target = (this.breakdowns || []).find(b => b.id === id);
      if (!target) return false;
      await this.dbDelete('breakdowns', id);
      this.breakdowns = (this.breakdowns || []).filter(b => b.id !== id);
      this.updateSidebarBadges();
      if (typeof this.logAudit === 'function') {
        await this.logAudit('Breakdown Deleted', `Deleted breakdown "${target.title}" (${id})`, 'User', id);
      }
      this.showToast(`Deleted "${target.title}"`, 'info');
      return true;
    },

    openBreakdownInStudio(brkOrId, subView = 'studio') {
      let target = null;
      if (typeof brkOrId === 'string') {
        target = (this.breakdowns || []).find(b => b.id === brkOrId);
      } else if (brkOrId && typeof brkOrId === 'object') {
        target = brkOrId;
      }
      if (!target) return;
      this.currentBreakdown = this.normalizeBreakdown(JSON.parse(JSON.stringify(target)));
      this.currentBreakdown._originalId = target.id;
      this._brkUndoStack = [];
      this._brkSelectedIds = new Set();
      this._brkItemFilterText = '';
      this._brkItemFilterStatus = '';
      this.activeBreakdownSubView = subView;
      this.navigateTo('breakdown-studio', { subView });
    },

    // ====================================================================
    // 4. MAIN ROUTER: LIBRARY vs STUDIO
    // ====================================================================

    renderBreakdownStudio(container, params = {}) {
      if (params && params.subView) {
        this.activeBreakdownSubView = params.subView;
      }
      if (params && params.createMode) {
        this.currentBreakdown = this.createDefaultBreakdown(params.createMode);
        this._brkUndoStack = [];
        this._brkSelectedIds = new Set();
        this._brkItemFilterText = '';
        this._brkItemFilterStatus = '';
        this.activeBreakdownSubView = 'studio';
      }
      if (this.activeBreakdownSubView === 'studio' && this.currentBreakdown) {
        this.renderBreakdownEditorView(container);
      } else {
        this.activeBreakdownSubView = 'library';
        this.renderBreakdownLibraryView(container);
      }
    },

    // ====================================================================
    // 5. LIBRARY VIEW
    // ====================================================================

    renderBreakdownLibraryView(container) {
      this.destroyBreakdownChart();
      const presets = this.getBreakdownPresets();
      const list = Array.isArray(this.breakdowns) ? this.breakdowns : [];

      container.innerHTML = `
        <div class="brk-library-wrapper">
          <!-- Top Hero & Import Dropzone Bar -->
          <div class="card brk-hero-card">
            <div class="card-body brk-hero-body">
              <div class="brk-hero-info">
                <div class="brk-hero-badge">Approach 5 • Universal Modular Studio</div>
                <h2 class="brk-hero-title">🧩 Breakdown Generator</h2>
                <p class="brk-hero-subtitle">
                  Build hierarchical WBS plans, pipeline breakdowns, KPI root-cause trees, and BRD specs.
                  Export <strong>lossless editable PDFs</strong>, or import any PDF (ours or third-party) to edit and re-export offline.
                </p>
                <div class="brk-hero-actions">
                  <button type="button" class="btn btn-primary btn-sm" id="brk-btn-new-default">
                    ➕ New Breakdown
                  </button>
                  <button type="button" class="btn btn-outline btn-sm" id="brk-btn-import-pdf">
                    📄 Import / Edit PDF
                  </button>
                  <button type="button" class="btn btn-outline btn-sm" id="brk-btn-import-json">
                    📥 Import .dlbreakdown
                  </button>
                  <input type="file" id="brk-file-pdf-input" accept=".pdf" style="display: none;">
                  <input type="file" id="brk-file-json-input" accept=".dlbreakdown,.json" style="display: none;">
                </div>
              </div>
              <div class="brk-dropzone" id="brk-pdf-dropzone" title="Drop any PDF or .dlbreakdown file here">
                <div style="font-size: 28px; margin-bottom: 4px;">📄</div>
                <div style="font-weight: 700; font-size: 13px;">Drop PDF to Edit or Parse</div>
                <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">
                  100% offline • Restores Breakdown PDFs losslessly &amp; parses external PDFs
                </div>
              </div>
            </div>
          </div>

          <!-- Quick Preset Launcher -->
          <div class="brk-section-label">Start from a Modular Preset</div>
          <div class="brk-presets-grid">
            ${presets.map(p => `
              <button type="button" class="brk-preset-card" data-mode="${p.key}">
                <div class="brk-preset-icon" style="background: ${p.color}18; color: ${p.color};">${p.icon}</div>
                <div class="brk-preset-title">${this.escapeHtml(p.name)}</div>
                <div class="brk-preset-desc">${this.escapeHtml(p.desc)}</div>
                <div class="brk-preset-cta" style="color: ${p.color};">Launch Studio →</div>
              </button>
            `).join('')}
          </div>

          <!-- Saved Breakdowns Library -->
          <div class="card" style="margin-top: 20px;">
            <div class="card-header" style="justify-content: space-between; flex-wrap: wrap; gap: 10px;">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span class="card-title">Saved Breakdowns</span>
                <span class="badge badge-info">${list.length}</span>
              </div>
              <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
                <input type="text" id="brk-lib-search" class="form-control form-control-sm" style="width: 220px;" placeholder="Search title, ID, owner, item...">
                <select id="brk-lib-filter-mode" class="form-control form-control-sm" style="width: 165px;">
                  <option value="">All Modes</option>
                  ${presets.map(p => `<option value="${p.key}">${p.icon} ${this.escapeHtml(p.shortName)}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="card-body" id="brk-library-list-container">
              <!-- Populated dynamically -->
            </div>
          </div>
        </div>
      `;

      // Bind preset buttons
      container.querySelectorAll('.brk-preset-card').forEach(card => {
        card.addEventListener('click', () => {
          this.currentBreakdown = this.createDefaultBreakdown(card.dataset.mode);
          this.activeBreakdownSubView = 'studio';
          this.renderBreakdownEditorView(container);
        });
      });

      document.getElementById('brk-btn-new-default')?.addEventListener('click', () => {
        this.currentBreakdown = this.createDefaultBreakdown('wbs');
        this.activeBreakdownSubView = 'studio';
        this.renderBreakdownEditorView(container);
      });

      const pdfInput = document.getElementById('brk-file-pdf-input');
      const jsonInput = document.getElementById('brk-file-json-input');

      document.getElementById('brk-btn-import-pdf')?.addEventListener('click', () => pdfInput?.click());
      document.getElementById('brk-btn-import-json')?.addEventListener('click', () => jsonInput?.click());

      pdfInput?.addEventListener('change', (e) => {
        if (e.target.files[0]) this.importBreakdownFromPdfFile(e.target.files[0]);
        e.target.value = '';
      });
      jsonInput?.addEventListener('change', (e) => {
        if (e.target.files[0]) this.importBreakdownJsonFile(e.target.files[0]);
        e.target.value = '';
      });

      const dropzone = document.getElementById('brk-pdf-dropzone');
      if (dropzone) {
        dropzone.addEventListener('click', () => pdfInput?.click());
        dropzone.addEventListener('dragover', (e) => {
          e.preventDefault();
          dropzone.classList.add('is-dragover');
        });
        dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
        dropzone.addEventListener('drop', (e) => {
          e.preventDefault();
          dropzone.classList.remove('is-dragover');
          const file = e.dataTransfer.files[0];
          if (!file) return;
          if (/\.pdf$/i.test(file.name)) this.importBreakdownFromPdfFile(file);
          else if (/\.(dlbreakdown|json)$/i.test(file.name)) this.importBreakdownJsonFile(file);
          else this.showToast('Please drop a .pdf, .dlbreakdown, or .json file', 'warning');
        });
      }

      document.getElementById('brk-lib-search')?.addEventListener('input', () => this.updateBreakdownLibraryList());
      document.getElementById('brk-lib-filter-mode')?.addEventListener('change', () => this.updateBreakdownLibraryList());

      this.updateBreakdownLibraryList();
    },

    updateBreakdownLibraryList() {
      const target = document.getElementById('brk-library-list-container');
      if (!target) return;

      const q = (document.getElementById('brk-lib-search')?.value || '').toLowerCase().trim();
      const modeFilter = document.getElementById('brk-lib-filter-mode')?.value || '';

      const filtered = (this.breakdowns || []).filter(b => {
        if (modeFilter && b.mode !== modeFilter) return false;
        if (!q) return true;
        const hay = [
          b.id, b.title, b.domain, b.owner, b.mode, b.summary,
          ...(b.items || []).map(it => `${it.title} ${it.tag} ${it.owner} ${it.details}`)
        ].join(' ').toLowerCase();
        return hay.includes(q);
      }).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

      if (filtered.length === 0) {
        target.innerHTML = `
          <div style="text-align: center; padding: 36px 20px; color: var(--text-muted);">
            <div style="font-size: 32px; margin-bottom: 8px;">🗂️</div>
            <div style="font-weight: 600; font-size: 14px; color: var(--text-color);">
              ${(this.breakdowns || []).length === 0 ? 'No saved breakdowns yet' : 'No breakdowns match your filter'}
            </div>
            <div style="font-size: 12px; margin-top: 4px;">
              Pick a preset above or drop a PDF file to start building and editing.
            </div>
          </div>
        `;
        return;
      }

      target.innerHTML = `
        <div class="table-responsive">
          <table class="table-custom">
            <thead>
              <tr>
                <th>Breakdown</th>
                <th>Mode</th>
                <th>Structure &amp; Rollup</th>
                <th>Progress</th>
                <th>Version</th>
                <th>Updated</th>
                <th style="text-align: right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map(b => {
                const preset = this.getBreakdownPresetMeta(b.mode);
                const h = this.computeBreakdownHierarchy(b.items);
                const updated = b.updatedAt ? new Date(b.updatedAt).toLocaleDateString() : '—';
                return `
                  <tr>
                    <td>
                      <div style="font-weight: 700; font-size: 13px;">${this.escapeHtml(b.title || 'Untitled Breakdown')}</div>
                      <div style="font-size: 11px; color: var(--text-muted);">${this.escapeHtml(b.id)} ${b.owner ? `• ${this.escapeHtml(b.owner)}` : ''} ${b.domain ? `• ${this.escapeHtml(b.domain)}` : ''}</div>
                    </td>
                    <td>
                      <span class="badge" style="background: ${preset.color}18; color: ${preset.color}; border: 1px solid ${preset.color}40;">
                        ${preset.icon} ${this.escapeHtml(preset.shortName)}
                      </span>
                    </td>
                    <td style="font-size: 12px;">
                      <strong>${h.stats.totalItems}</strong> items
                      <div style="font-size: 11px; color: var(--text-muted);">${h.stats.rootCount} section${h.stats.rootCount === 1 ? '' : 's'}</div>
                    </td>
                    <td style="min-width: 110px;">
                      <span class="badge ${h.stats.withDateCount > 0 ? 'badge-passed' : 'badge-info'}">${h.stats.withDateCount} dated</span>
                    </td>
                    <td><span class="badge badge-info">v${this.escapeHtml(b.version || '1.0')}</span></td>
                    <td style="font-size: 12px; color: var(--text-muted);">${updated}</td>
                    <td style="text-align: right; white-space: nowrap;">
                      <button type="button" class="btn btn-primary btn-sm btn-brk-edit" data-id="${this.escapeHtml(b.id)}" title="Edit Breakdown">✏️ Edit</button>
                      <button type="button" class="btn btn-outline btn-sm btn-brk-pdf" data-id="${this.escapeHtml(b.id)}" title="Export Editable PDF">📄 PDF</button>
                      <button type="button" class="btn btn-outline btn-sm btn-brk-clone" data-id="${this.escapeHtml(b.id)}" title="Clone Breakdown">📋</button>
                      <button type="button" class="btn btn-outline btn-sm btn-brk-delete" data-id="${this.escapeHtml(b.id)}" style="color: #ef4444;" title="Delete Breakdown">🗑️</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;

      target.querySelectorAll('.btn-brk-edit').forEach(btn => {
        btn.addEventListener('click', () => this.openBreakdownInStudio(btn.dataset.id, 'studio'));
      });
      target.querySelectorAll('.btn-brk-pdf').forEach(btn => {
        btn.addEventListener('click', () => {
          const b = (this.breakdowns || []).find(x => x.id === btn.dataset.id);
          if (b) this.exportBreakdownPdf(b);
        });
      });
      target.querySelectorAll('.btn-brk-clone').forEach(btn => {
        btn.addEventListener('click', async () => {
          const src = (this.breakdowns || []).find(x => x.id === btn.dataset.id);
          if (!src) return;
          const copy = this.normalizeBreakdown(JSON.parse(JSON.stringify(src)));
          copy.id = genBreakdownCode();
          copy.title = `${src.title} (Copy)`;
          copy.version = '1.0';
          copy.createdAt = new Date().toISOString();
          copy.updatedAt = copy.createdAt;
          await this.dbPut('breakdowns', copy);
          this.breakdowns.unshift(copy);
          this.updateSidebarBadges();
          this.updateBreakdownLibraryList();
          this.showToast(`Cloned "${copy.title}"`, 'success');
        });
      });
      target.querySelectorAll('.btn-brk-delete').forEach(btn => {
        btn.addEventListener('click', async () => {
          const b = (this.breakdowns || []).find(x => x.id === btn.dataset.id);
          if (!b) return;
          if (await this.showConfirmModal(`Delete breakdown "${b.title}" (${b.id})?`, 'Delete Breakdown', 'Delete', true)) {
            await this.deleteBreakdown(b.id);
            this.updateBreakdownLibraryList();
          }
        });
      });
    },

    // ====================================================================
    // 6. STUDIO EDITOR VIEW
    // ====================================================================

    isBreakdownBlockEnabled(brk, key) {
      return Array.isArray(brk.enabledBlocks) && brk.enabledBlocks.includes(key);
    },

    renderBreakdownEditorView(container) {
      if (!this.currentBreakdown) {
        this.currentBreakdown = this.createDefaultBreakdown('wbs');
      }
      const brk = this.normalizeBreakdown(this.currentBreakdown);
      brk._originalId = this.currentBreakdown._originalId;
      this.currentBreakdown = brk;

      const preset = this.getBreakdownPresetMeta(brk.mode);
      const displayMode = this.activeBreakdownDisplayMode || 'tree';
      const hasBlock = (k) => this.isBreakdownBlockEnabled(brk, k);

      container.innerHTML = `
        <div class="brk-studio-wrapper" id="brk-studio-root">
          <!-- Sticky Action Header -->
          <div class="brk-studio-topbar">
            <div class="brk-topbar-left">
              <button type="button" class="btn btn-outline btn-sm" id="brk-btn-back-library">
                ← Library
              </button>
              <div class="brk-topbar-title-box">
                <div class="brk-topbar-title" id="brk-topbar-title-display">${preset.icon} ${this.escapeHtml(brk.title || 'Untitled Breakdown')}</div>
                <div class="brk-topbar-sub">
                  <span>${this.escapeHtml(brk.id)}</span> •
                  <span>${this.escapeHtml(preset.name)}</span> •
                  <span>v${this.escapeHtml(brk.version || '1.0')}</span>
                  ${brk.sourcePdfName ? ` • <span title="Imported from PDF">📄 ${this.escapeHtml(brk.sourcePdfName)}</span>` : ''}
                </div>
              </div>
            </div>
            <div class="brk-topbar-right">
              <button type="button" class="btn btn-outline btn-sm" id="brk-studio-btn-import-pdf" title="Import or Edit a PDF file">
                📂 Import PDF
              </button>
              <input type="file" id="brk-studio-pdf-input" accept=".pdf" style="display: none;">

              <div class="dropdown editor-dropdown" id="brk-dropdown-exports">
                <button type="button" class="btn btn-outline btn-sm dropdown-toggle" aria-haspopup="true" aria-expanded="false">
                  📤 More Exports <span class="dropdown-caret">▾</span>
                </button>
                <div class="dropdown-menu dropdown-menu-right">
                  <button type="button" class="dropdown-item" id="brk-btn-export-json">
                    <span class="dropdown-item-icon">📦</span>
                    <div class="dropdown-item-content">
                      <span class="dropdown-item-title">Export .dlbreakdown (JSON)</span>
                      <span class="dropdown-item-desc">Portable raw interchange file</span>
                    </div>
                  </button>
                  <button type="button" class="dropdown-item" id="brk-btn-export-xlsx">
                    <span class="dropdown-item-icon">📊</span>
                    <div class="dropdown-item-content">
                      <span class="dropdown-item-title">Export Excel (.xlsx)</span>
                      <span class="dropdown-item-desc">Overview, Hierarchy &amp; RAID sheets</span>
                    </div>
                  </button>
                  <button type="button" class="dropdown-item" id="brk-btn-share-md">
                    <span class="dropdown-item-icon">💬</span>
                    <div class="dropdown-item-content">
                      <span class="dropdown-item-title">Share Markdown</span>
                      <span class="dropdown-item-desc">Slack, Teams &amp; Plain Text tree</span>
                    </div>
                  </button>
                  <div class="dropdown-divider"></div>
                  <button type="button" class="dropdown-item" id="brk-btn-convert-doc">
                    <span class="dropdown-item-icon">📑</span>
                    <div class="dropdown-item-content">
                      <span class="dropdown-item-title">Convert to Document</span>
                      <span class="dropdown-item-desc">Open inside Document Editor</span>
                    </div>
                  </button>
                </div>
              </div>

              <button type="button" class="btn btn-outline btn-sm" id="brk-btn-history" title="View Version History">
                🕒 History
              </button>
              <button type="button" class="btn btn-outline btn-sm" id="brk-btn-compare" title="Compare against Snapshot or another Breakdown">
                ⚖ Compare
              </button>
              <button type="button" class="btn btn-outline btn-sm" id="brk-btn-preview-pdf" title="Preview rendered PDF inside the app">
                👁 Preview PDF
              </button>
              <button type="button" class="btn btn-outline btn-sm brk-btn-pdf-primary" id="brk-btn-export-pdf" title="Export editable PDF with embedded breakdown payload">
                📄 Export Editable PDF
              </button>
              <button type="button" class="btn btn-primary btn-sm" id="brk-btn-save" title="Save Breakdown (Ctrl+S)">
                💾 Save
              </button>
            </div>
          </div>

          <!-- Composable Modular Blocks Toggle Bar -->
          <div class="brk-blocks-bar">
            <span class="brk-blocks-bar-label">Modular Blocks:</span>
            ${ALL_BLOCKS.map(bl => {
              const active = hasBlock(bl.key);
              return `
                <button type="button" class="brk-block-pill ${active ? 'is-active' : ''}" data-block="${bl.key}" title="Toggle ${this.escapeHtml(bl.label)} block">
                  <span>${bl.icon}</span> ${this.escapeHtml(bl.label)}${bl.optional ? ' <span style="opacity:0.7;font-size:10px;margin-left:3px;">(Optional)</span>' : ''}
                </button>
              `;
            }).join('')}
          </div>

          <!-- Metadata Card (Always Shown) -->
          <div class="card brk-card">
            <div class="card-header" style="justify-content: space-between; align-items: center;">
              <span class="card-title">Breakdown Identity &amp; Configuration</span>
              <span class="badge" style="background: ${preset.color}18; color: ${preset.color}; border: 1px solid ${preset.color}40;">
                ${preset.icon} ${this.escapeHtml(preset.name)}
              </span>
            </div>
            <div class="card-body">
              <div class="brk-meta-grid">
                <div class="form-group brk-span-2" style="margin-bottom: 0;">
                  <label class="form-label required">Breakdown Title</label>
                  <input type="text" id="brk-input-title" class="form-control" value="${this.escapeHtml(brk.title || '')}" placeholder="e.g. Q1 Lakehouse Migration Breakdown">
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                  <label class="form-label">Breakdown ID</label>
                  <input type="text" id="brk-input-id" class="form-control" value="${this.escapeHtml(brk.id || '')}" placeholder="BRK-YYYYMMDD-0000">
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                  <label class="form-label">Mode / Preset</label>
                  <select id="brk-input-mode" class="form-control">
                    ${this.getBreakdownPresets().map(p => `<option value="${p.key}" ${brk.mode === p.key ? 'selected' : ''}>${p.icon} ${this.escapeHtml(p.name)}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                  <label class="form-label">Status</label>
                  <select id="brk-input-status" class="form-control">
                    ${['Draft', 'In Progress', 'In Review', 'Approved', 'Done'].map(st => `<option value="${st}" ${brk.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                  <label class="form-label">Version</label>
                  <input type="text" id="brk-input-version" class="form-control" value="${this.escapeHtml(brk.version || '1.0')}" placeholder="1.0">
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                  <label class="form-label">Owner / Lead</label>
                  <input type="text" id="brk-input-owner" class="form-control" list="dl-users" value="${this.escapeHtml(brk.owner || '')}" placeholder="e.g. jdoe">
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                  <label class="form-label">Domain / Initiative</label>
                  <input type="text" id="brk-input-domain" class="form-control" list="dl-domains" value="${this.escapeHtml(brk.domain || '')}" placeholder="e.g. Enterprise Data Platform">
                </div>
              </div>

              ${hasBlock('summary') ? `
                <div class="form-group" style="margin-top: 14px; margin-bottom: 0;">
                  <label class="form-label">Executive Summary &amp; Scope</label>
                  <textarea id="brk-input-summary" class="form-control" rows="3" placeholder="Summarize goals, scope boundaries, key deliverables, or problem statement...">${this.escapeHtml(brk.summary || '')}</textarea>
                </div>
              ` : ''}
            </div>
          </div>

          <!-- Analytics & Chart Block -->
          ${hasBlock('analytics') ? `
            <div class="card brk-card" id="brk-block-analytics">
              <div class="card-header" style="justify-content: space-between; align-items: center;">
                <span class="card-title">📊 Structure Analytics &amp; Visual Summary</span>
                <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                  <span style="font-size: 11px; color: var(--text-muted);">Auto-calculated from breakdown items &amp; sub-items</span>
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

          <!-- Interactive Hierarchy Block (Tree / Table Dual View) -->
          ${hasBlock('hierarchy') ? `
            <div class="card brk-card" id="brk-block-hierarchy">
              <div class="card-header" style="justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                  <span class="card-title">🌳 Breakdown Structure</span>
                  <div class="brk-view-toggle">
                    <button type="button" class="brk-view-btn ${displayMode === 'tree' ? 'active' : ''}" data-display="tree">🌳 Tree View</button>
                    <button type="button" class="brk-view-btn ${displayMode === 'table' ? 'active' : ''}" data-display="table">📊 Table View</button>
                    <button type="button" class="brk-view-btn ${displayMode === 'timeline' ? 'active' : ''}" data-display="timeline">📅 Timeline</button>
                  </div>
                </div>
                <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                  <button type="button" class="btn btn-outline btn-sm" id="brk-btn-undo" title="Undo last structural change" ${(this._brkUndoStack && this._brkUndoStack.length > 0) ? '' : 'disabled'}>↩ Undo</button>
                  <button type="button" class="btn btn-outline btn-sm" id="brk-btn-expand-all">⊞ Expand All</button>
                  <button type="button" class="btn btn-outline btn-sm" id="brk-btn-collapse-all">⊟ Collapse All</button>
                  <button type="button" class="btn btn-outline btn-sm" id="brk-btn-insert-snippet" title="Insert reusable phase or checklist snippet">⭐ Snippet</button>
                  <button type="button" class="btn btn-primary btn-sm" id="brk-btn-add-root">➕ Add Section</button>
                  <button type="button" class="btn btn-outline btn-sm" id="brk-btn-add-child">↳ Add Item</button>
                </div>
              </div>
              <div class="brk-structure-subbar">
                <div class="brk-drag-hint">
                  💡 Drag <strong>⋮⋮</strong> onto top/bottom edge to reorder, or center to nest as subitem &bull; <kbd>Tab</kbd>/<kbd>Shift+Tab</kbd> indent/outdent &bull; <kbd>Enter</kbd> add sibling
                </div>
                <div class="brk-filter-controls">
                  <input type="text" id="brk-item-filter-input" class="form-control form-control-sm" placeholder="Filter items..." value="${this.escapeHtml(this._brkItemFilterText || '')}" style="width: 210px;">
                </div>
              </div>
              <div id="brk-bulk-bar" class="brk-bulk-bar" style="display: none;"></div>
              <div class="card-body" id="brk-items-container" style="padding: 12px 16px;">
                <!-- Rendered via renderBreakdownItems() -->
              </div>
            </div>
          ` : ''}

          <!-- Technical & Data Source Block (0..N Tables & 0..N Snippets) -->
          ${hasBlock('technical') ? `
            <div class="card brk-card" id="brk-block-technical">
              <div class="card-header" style="justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
                <span class="card-title">💾 Technical Context, Data Sources &amp; Snippets</span>
                <span style="font-size: 11px; color: var(--text-muted);">Optional — add 0, 1, or many tables &amp; code snippets • dotted names auto-detect Catalog &amp; Schema</span>
              </div>
              <div class="card-body">
                <!-- Tables Subsection -->
                <div class="brk-tech-subsection">
                  <div class="brk-subsection-header">
                    <div style="display: flex; align-items: center; gap: 8px;">
                      <span class="brk-subsection-title">🗄️ Data Source Tables</span>
                      <span class="badge badge-info" id="brk-tech-tables-count">${(brk.technical.tableEntries || []).length}</span>
                    </div>
                    <button type="button" class="btn btn-outline btn-sm" id="brk-btn-add-tech-table">＋ Add Table Path</button>
                  </div>
                  <div id="brk-tech-tables-list"></div>
                </div>

                <!-- Snippets Subsection -->
                <div class="brk-tech-subsection" style="margin-top: 16px;">
                  <div class="brk-subsection-header">
                    <div style="display: flex; align-items: center; gap: 8px;">
                      <span class="brk-subsection-title">💻 SQL / Technical Snippets</span>
                      <span class="badge badge-info" id="brk-tech-snippets-count">${(brk.technical.snippets || []).length}</span>
                    </div>
                    <button type="button" class="btn btn-outline btn-sm" id="brk-btn-add-tech-snippet">➕ Add Snippet</button>
                  </div>
                  <div id="brk-tech-snippets-list"></div>
                </div>
              </div>
            </div>
          ` : ''}

          <!-- Risks, Assumptions & Dependencies (RAID) Block -->
          ${hasBlock('raid') ? `
            <div class="card brk-card" id="brk-block-raid">
              <div class="card-header" style="justify-content: space-between; align-items: center;">
                <span class="card-title">⚠️ Risks, Assumptions, Dependencies &amp; Caveats (RAID)</span>
                <button type="button" class="btn btn-outline btn-sm" id="brk-btn-add-risk">➕ Add Entry</button>
              </div>
              <div class="card-body" id="brk-raid-container" style="padding: 12px 16px;"></div>
            </div>
          ` : ''}

          <!-- Rich Text Notes (0..N) & Sign-Off Block -->
          ${hasBlock('notes_signoff') ? `
            <div class="card brk-card" id="brk-block-notes-signoff">
              <div class="card-header" style="justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span class="card-title">✅ Rich Notes &amp; Stakeholder Sign-Off</span>
                  <span class="badge badge-info" id="brk-rich-notes-count">${(brk.richNotes || []).length}</span>
                </div>
                <button type="button" class="btn btn-outline btn-sm" id="brk-btn-add-rich-note">➕ Add Rich Note</button>
              </div>
              <div class="card-body">
                <div id="brk-rich-notes-list"></div>

                <div style="margin-top: 20px;">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                    <label class="form-label" style="margin-bottom: 0;">Stakeholder Sign-Offs</label>
                    <button type="button" class="btn btn-outline btn-sm" id="brk-btn-add-signoff">➕ Add Sign-Off</button>
                  </div>
                  <div id="brk-signoffs-container"></div>
                </div>
              </div>
            </div>
          ` : ''}
        </div>
      `;

      this.renderActionTypesDatalist();
      this.bindBreakdownStudioEvents(container);
      this.renderBreakdownItems();
      this.renderBreakdownTechnical();
      this.renderBreakdownRichNotes();
      this.renderBreakdownRaid();
      this.renderBreakdownSignoffs();
      this.refreshBreakdownAnalytics();
    },

    bindBreakdownStudioEvents(container) {
      const brk = this.currentBreakdown;

      document.getElementById('brk-btn-back-library')?.addEventListener('click', () => {
        this.destroyBreakdownChart();
        this.activeBreakdownSubView = 'library';
        this.renderBreakdownLibraryView(container);
      });

      document.getElementById('brk-btn-save')?.addEventListener('click', () => this.saveCurrentBreakdown());
      document.getElementById('brk-btn-history')?.addEventListener('click', () => {
        this.syncBreakdownFromForm();
        this.openBreakdownHistoryModal?.(this.currentBreakdown);
      });
      document.getElementById('brk-btn-compare')?.addEventListener('click', () => {
        this.syncBreakdownFromForm();
        this.openBreakdownCompareModal?.(this.currentBreakdown);
      });
      document.getElementById('brk-btn-preview-pdf')?.addEventListener('click', () => {
        this.syncBreakdownFromForm();
        this.previewBreakdownPdf?.(this.currentBreakdown);
      });
      document.getElementById('brk-btn-insert-snippet')?.addEventListener('click', () => {
        this.syncBreakdownFromForm();
        this.openInsertSubtreeSnippetModal?.();
      });
      document.getElementById('brk-btn-export-pdf')?.addEventListener('click', () => {
        this.syncBreakdownFromForm();
        this.exportBreakdownPdf(this.currentBreakdown);
      });

      const studioPdfInp = document.getElementById('brk-studio-pdf-input');
      document.getElementById('brk-studio-btn-import-pdf')?.addEventListener('click', () => studioPdfInp?.click());
      studioPdfInp?.addEventListener('change', (e) => {
        if (e.target.files[0]) this.importBreakdownFromPdfFile(e.target.files[0]);
        e.target.value = '';
      });

      // Exports dropdown
      const dd = document.getElementById('brk-dropdown-exports');
      if (dd) {
        dd.querySelector('.dropdown-toggle')?.addEventListener('click', (e) => this.toggleEditorDropdown(dd, e));
        dd.querySelectorAll('.dropdown-item').forEach(it => it.addEventListener('click', () => this.closeAllEditorDropdowns()));
      }

      document.getElementById('brk-btn-export-json')?.addEventListener('click', () => {
        this.syncBreakdownFromForm();
        this.exportBreakdownJson(this.currentBreakdown);
      });
      document.getElementById('brk-btn-export-xlsx')?.addEventListener('click', () => {
        this.syncBreakdownFromForm();
        this.exportBreakdownExcel(this.currentBreakdown);
      });
      document.getElementById('brk-btn-share-md')?.addEventListener('click', () => {
        this.syncBreakdownFromForm();
        this.showBreakdownMarkdownModal(this.currentBreakdown);
      });
      document.getElementById('brk-btn-convert-doc')?.addEventListener('click', () => {
        this.syncBreakdownFromForm();
        this.convertBreakdownToDocument(this.currentBreakdown);
      });

      // Modular block pills
      container.querySelectorAll('.brk-block-pill').forEach(pill => {
        pill.addEventListener('click', () => {
          this.syncBreakdownFromForm();
          const key = pill.dataset.block;
          if (!Array.isArray(brk.enabledBlocks)) brk.enabledBlocks = [...DEFAULT_ENABLED_BLOCKS];
          if (brk.enabledBlocks.includes(key)) {
            if (brk.enabledBlocks.length <= 1) {
              this.showToast('Keep at least one block active.', 'warning');
              return;
            }
            brk.enabledBlocks = brk.enabledBlocks.filter(k => k !== key);
          } else {
            brk.enabledBlocks.push(key);
          }
          this.renderBreakdownEditorView(container);
        });
      });

      document.getElementById('btn-brk-hide-analytics')?.addEventListener('click', () => {
        this.syncBreakdownFromForm();
        if (Array.isArray(brk.enabledBlocks)) {
          if (brk.enabledBlocks.length <= 1) {
            this.showToast('Keep at least one block active.', 'warning');
            return;
          }
          brk.enabledBlocks = brk.enabledBlocks.filter(k => k !== 'analytics');
        }
        this.renderBreakdownEditorView(container);
      });

      // Metadata live sync
      const titleInp = document.getElementById('brk-input-title');
      titleInp?.addEventListener('input', () => {
        brk.title = titleInp.value;
        const disp = document.getElementById('brk-topbar-title-display');
        const preset = this.getBreakdownPresetMeta(brk.mode);
        if (disp) disp.textContent = `${preset.icon} ${brk.title || 'Untitled Breakdown'}`;
      });
      document.getElementById('brk-input-id')?.addEventListener('change', (e) => { brk.id = e.target.value.trim(); });
      document.getElementById('brk-input-mode')?.addEventListener('change', (e) => {
        this.syncBreakdownFromForm();
        brk.mode = e.target.value;
        this.renderBreakdownEditorView(container);
      });
      document.getElementById('brk-input-unit')?.addEventListener('change', (e) => {
        this.syncBreakdownFromForm();
        brk.effortUnit = e.target.value;
        this.renderBreakdownItems();
        this.refreshBreakdownAnalytics();
      });
      document.getElementById('brk-input-status')?.addEventListener('change', (e) => { brk.status = e.target.value; });
      document.getElementById('brk-input-version')?.addEventListener('change', (e) => { brk.version = e.target.value.trim() || '1.0'; });
      document.getElementById('brk-input-owner')?.addEventListener('change', (e) => { brk.owner = e.target.value.trim(); });
      document.getElementById('brk-input-domain')?.addEventListener('change', (e) => { brk.domain = e.target.value.trim(); });
      document.getElementById('brk-input-summary')?.addEventListener('input', (e) => { brk.summary = e.target.value; });

      // Tree vs Table view toggle
      container.querySelectorAll('.brk-view-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          this.syncBreakdownFromForm();
          this.activeBreakdownDisplayMode = btn.dataset.display;
          container.querySelectorAll('.brk-view-btn').forEach(b => b.classList.toggle('active', b === btn));
          this.renderBreakdownItems();
        });
      });

      // Hierarchy toolbar
      document.getElementById('brk-btn-undo')?.addEventListener('click', () => {
        this.undoBreakdownStructure();
      });
      document.getElementById('brk-btn-add-root')?.addEventListener('click', () => {
        this.syncBreakdownFromForm();
        this.addBreakdownItem(brk.items.length - 1, 0);
      });
      document.getElementById('brk-btn-add-child')?.addEventListener('click', () => {
        this.syncBreakdownFromForm();
        const last = brk.items[brk.items.length - 1];
        const lvl = last ? Math.min(3, Math.max(1, (last.level || 0) === 0 ? 1 : last.level)) : 1;
        this.addBreakdownItem(brk.items.length - 1, lvl);
      });
      document.getElementById('brk-btn-expand-all')?.addEventListener('click', () => {
        brk.items.forEach(it => { it.collapsed = false; });
        this.renderBreakdownItems();
      });
      document.getElementById('brk-btn-collapse-all')?.addEventListener('click', () => {
        brk.items.forEach((it, idx) => {
          const next = brk.items[idx + 1];
          if (next && next.level > it.level) it.collapsed = true;
        });
        this.renderBreakdownItems();
      });
      document.getElementById('brk-item-filter-input')?.addEventListener('input', (e) => {
        this._brkItemFilterText = e.target.value;
        this.renderBreakdownItems();
      });

      // Technical Context add table / snippet buttons
      document.getElementById('brk-btn-add-tech-table')?.addEventListener('click', () => {
        this.syncBreakdownFromForm();
        brk.technical = brk.technical || { tableEntries: [], snippets: [] };
        if (!Array.isArray(brk.technical.tableEntries)) brk.technical.tableEntries = [];
        brk.technical.tableEntries.push({ id: genId('tb'), system: '', catalog: '', schema: '', table: '' });
        this.renderBreakdownTechnical();
      });
      document.getElementById('brk-btn-add-tech-snippet')?.addEventListener('click', () => {
        this.syncBreakdownFromForm();
        brk.technical = brk.technical || { tableEntries: [], snippets: [] };
        if (!Array.isArray(brk.technical.snippets)) brk.technical.snippets = [];
        const n = brk.technical.snippets.length + 1;
        brk.technical.snippets.push({ id: genId('sn'), title: `Snippet ${n}`, language: 'SQL / Trino', code: '' });
        this.renderBreakdownTechnical();
      });

      // Rich Notes add button
      document.getElementById('brk-btn-add-rich-note')?.addEventListener('click', () => {
        this.syncBreakdownFromForm();
        if (!Array.isArray(brk.richNotes)) brk.richNotes = [];
        const n = brk.richNotes.length + 1;
        brk.richNotes.push({ id: genId('nt'), title: `Note ${n}`, html: '' });
        this.renderBreakdownRichNotes();
      });

      // RAID add button
      document.getElementById('brk-btn-add-risk')?.addEventListener('click', () => {
        this.syncBreakdownFromForm();
        brk.risks.push({ id: genId('rk'), type: 'Risk', title: '', impact: 'Medium', owner: brk.owner || '', mitigation: '' });
        this.renderBreakdownRaid();
      });

      // Sign-off add button
      document.getElementById('brk-btn-add-signoff')?.addEventListener('click', () => {
        this.syncBreakdownFromForm();
        brk.signoffs.push({ role: 'Reviewer', name: '', status: 'Pending', date: new Date().toISOString().slice(0, 10) });
        this.renderBreakdownSignoffs();
      });
    },

    renderBreakdownTechnical() {
      const brk = this.currentBreakdown;
      if (!brk) return;
      brk.technical = brk.technical || { tableEntries: [], snippets: [] };
      if (!Array.isArray(brk.technical.tableEntries)) brk.technical.tableEntries = [];
      if (!Array.isArray(brk.technical.snippets)) brk.technical.snippets = [];

      const tablesCountEl = document.getElementById('brk-tech-tables-count');
      if (tablesCountEl) tablesCountEl.textContent = String(brk.technical.tableEntries.length);
      const snippetsCountEl = document.getElementById('brk-tech-snippets-count');
      if (snippetsCountEl) snippetsCountEl.textContent = String(brk.technical.snippets.length);

      // 1. Tables list (0..N)
      const tablesHost = document.getElementById('brk-tech-tables-list');
      if (tablesHost) {
        if (brk.technical.tableEntries.length === 0) {
          tablesHost.innerHTML = `<div class="brk-empty-optional">No target table paths added (optional). Click <strong>"＋ Add Table Path"</strong> to link one or more tables.</div>`;
        } else {
          tablesHost.innerHTML = brk.technical.tableEntries.map((tb, i) => `
            <div class="brk-tech-table-row" data-tidx="${i}">
              <div class="form-group" style="margin-bottom: 0;">
                <label class="form-label" style="font-size: 11px;">Target Table Path</label>
                <input type="text" class="form-control form-control-sm brk-tb-field brk-tb-table-inp" data-tidx="${i}" data-field="table" list="dl-tables" value="${this.escapeHtml(tb.table || '')}" placeholder="e.g. hive.raw.table_name">
              </div>
              <div class="form-group" style="margin-bottom: 0;">
                <label class="form-label" style="font-size: 11px;">Database / Catalog</label>
                <input type="text" class="form-control form-control-sm brk-tb-field brk-tb-catalog-inp" data-tidx="${i}" data-field="catalog" list="dl-catalogs" value="${this.escapeHtml(tb.catalog || '')}" placeholder="e.g. hive">
              </div>
              <div class="form-group" style="margin-bottom: 0;">
                <label class="form-label" style="font-size: 11px;">Schema</label>
                <input type="text" class="form-control form-control-sm brk-tb-field brk-tb-schema-inp" data-tidx="${i}" data-field="schema" list="dl-schemas" value="${this.escapeHtml(tb.schema || '')}" placeholder="e.g. raw">
              </div>
              <div class="brk-tech-row-remove">
                <button type="button" class="brk-act-btn brk-act-del btn-brk-del-table" data-tidx="${i}" title="Remove table path">✕</button>
              </div>
            </div>
          `).join('');

          tablesHost.querySelectorAll('.brk-tb-field').forEach(inp => {
            const idx = parseInt(inp.dataset.tidx, 10);
            const field = inp.dataset.field;
            inp.addEventListener('input', () => {
              if (brk.technical.tableEntries[idx]) brk.technical.tableEntries[idx][field] = inp.value;
            });
            if (field === 'table') {
              const autoDetect = () => {
                if (typeof this.parseDottedTableName !== 'function') return;
                const parsed = this.parseDottedTableName(inp.value);
                if (!parsed) return;
                const row = inp.closest('.brk-tech-table-row');
                const entry = brk.technical.tableEntries[idx];
                if (!entry) return;
                inp.value = parsed.cleanTables;
                entry.table = parsed.cleanTables;
                if (parsed.catalog) {
                  entry.catalog = parsed.catalog;
                  const catInp = row?.querySelector('.brk-tb-catalog-inp');
                  if (catInp) {
                    catInp.value = parsed.catalog;
                    catInp.classList.remove('input-auto-detected');
                    void catInp.offsetWidth;
                    catInp.classList.add('input-auto-detected');
                  }
                }
                if (parsed.schema) {
                  entry.schema = parsed.schema;
                  const schInp = row?.querySelector('.brk-tb-schema-inp');
                  if (schInp) {
                    schInp.value = parsed.schema;
                    schInp.classList.remove('input-auto-detected');
                    void schInp.offsetWidth;
                    schInp.classList.add('input-auto-detected');
                  }
                }
                this.showToast(`Auto-detected Catalog "${parsed.catalog || '—'}" & Schema "${parsed.schema || '—'}"`, 'success');
              };
              inp.addEventListener('change', autoDetect);
              inp.addEventListener('blur', autoDetect);
              inp.addEventListener('paste', () => setTimeout(autoDetect, 15));
            }
          });

          tablesHost.querySelectorAll('.btn-brk-del-table').forEach(btn => {
            btn.addEventListener('click', () => {
              brk.technical.tableEntries.splice(parseInt(btn.dataset.tidx, 10), 1);
              this.renderBreakdownTechnical();
            });
          });
        }
      }

      // 2. Snippets list (0..N)
      const snippetsHost = document.getElementById('brk-tech-snippets-list');
      if (snippetsHost) {
        if (brk.technical.snippets.length === 0) {
          snippetsHost.innerHTML = `<div class="brk-empty-optional">No snippets added (optional). Click <strong>"➕ Add Snippet"</strong> to attach SQL, Python, dbt, or config code.</div>`;
        } else {
          snippetsHost.innerHTML = brk.technical.snippets.map((sn, i) => `
            <div class="brk-snippet-card" data-sidx="${i}">
              <div class="brk-snippet-header">
                <input type="text" class="form-control form-control-sm brk-sn-field" data-sidx="${i}" data-field="title" value="${this.escapeHtml(sn.title || '')}" placeholder="Snippet title (e.g. Row Count Check)" style="flex: 1; min-width: 180px;">
                <select class="form-control form-control-sm brk-sn-field" data-sidx="${i}" data-field="language" style="width: 150px;">
                  ${SNIPPET_LANGUAGES.map(l => `<option value="${l}" ${(sn.language || 'SQL / Trino') === l ? 'selected' : ''}>${l}</option>`).join('')}
                </select>
                <button type="button" class="btn btn-outline btn-sm btn-brk-copy-snippet" data-sidx="${i}" title="Copy snippet">📋 Copy</button>
                <button type="button" class="brk-act-btn brk-act-del btn-brk-del-snippet" data-sidx="${i}" title="Remove snippet">✕</button>
              </div>
              <textarea class="form-control brk-code-textarea brk-sn-field" data-sidx="${i}" data-field="code" rows="4" placeholder="-- Enter SQL, Python, dbt, JSON, or shell snippet...">${this.escapeHtml(sn.code || '')}</textarea>
            </div>
          `).join('');

          snippetsHost.querySelectorAll('.brk-sn-field').forEach(el => {
            const idx = parseInt(el.dataset.sidx, 10);
            const field = el.dataset.field;
            const upd = () => { if (brk.technical.snippets[idx]) brk.technical.snippets[idx][field] = el.value; };
            el.addEventListener('input', upd);
            el.addEventListener('change', upd);
          });
          snippetsHost.querySelectorAll('.btn-brk-copy-snippet').forEach(btn => {
            btn.addEventListener('click', () => {
              const sn = brk.technical.snippets[parseInt(btn.dataset.sidx, 10)];
              if (sn && navigator.clipboard) {
                navigator.clipboard.writeText(sn.code || '').then(() => this.showToast(`Copied "${sn.title || 'Snippet'}"`, 'success'));
              }
            });
          });
          snippetsHost.querySelectorAll('.btn-brk-del-snippet').forEach(btn => {
            btn.addEventListener('click', () => {
              brk.technical.snippets.splice(parseInt(btn.dataset.sidx, 10), 1);
              this.renderBreakdownTechnical();
            });
          });
        }
      }
    },

    renderBreakdownRichNotes() {
      const brk = this.currentBreakdown;
      if (!brk) return;
      if (!Array.isArray(brk.richNotes)) brk.richNotes = [];

      const countEl = document.getElementById('brk-rich-notes-count');
      if (countEl) countEl.textContent = String(brk.richNotes.length);

      const host = document.getElementById('brk-rich-notes-list');
      if (!host) return;

      if (brk.richNotes.length === 0) {
        host.innerHTML = `<div class="brk-empty-optional">No rich notes added (optional). Click <strong>"➕ Add Rich Note"</strong> to add one or more rich-text note blocks.</div>`;
        return;
      }

      host.innerHTML = brk.richNotes.map((note, i) => `
        <div class="brk-note-card" data-nidx="${i}">
          <div class="brk-note-card-header">
            <input type="text" class="form-control form-control-sm brk-note-title-inp" data-nidx="${i}" value="${this.escapeHtml(note.title || '')}" placeholder="Note title (e.g. Operational Handover, Caveats...)" style="flex: 1; min-width: 180px; font-weight: 600;">
            <div style="display: flex; gap: 4px; align-items: center;">
              <button type="button" class="brk-act-btn btn-brk-note-up" data-nidx="${i}" title="Move note up" ${i === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="brk-act-btn btn-brk-note-down" data-nidx="${i}" title="Move note down" ${i === brk.richNotes.length - 1 ? 'disabled' : ''}>↓</button>
              <button type="button" class="brk-act-btn brk-act-del btn-brk-del-note" data-nidx="${i}" title="Remove note">✕</button>
            </div>
          </div>
          <div class="brk-notes-toolbar">
            <button type="button" class="notes-tool-btn brk-note-cmd" data-nidx="${i}" data-cmd="bold" title="Bold"><strong>B</strong></button>
            <button type="button" class="notes-tool-btn brk-note-cmd" data-nidx="${i}" data-cmd="italic" title="Italic"><em>I</em></button>
            <button type="button" class="notes-tool-btn brk-note-cmd" data-nidx="${i}" data-cmd="underline" title="Underline"><u>U</u></button>
            <button type="button" class="notes-tool-btn brk-note-cmd" data-nidx="${i}" data-cmd="insertUnorderedList" title="Bullet List">•≡</button>
            <button type="button" class="notes-tool-btn brk-note-cmd" data-nidx="${i}" data-cmd="insertOrderedList" title="Numbered List">1≡</button>
            <button type="button" class="notes-tool-btn brk-note-callout" data-nidx="${i}" title="Insert Info Callout">ℹ️ Callout</button>
            <button type="button" class="notes-tool-btn brk-note-clear" data-nidx="${i}" title="Clear Note Body">🗑️ Clear</button>
          </div>
          <div class="notes-content-editable brk-notes-editable brk-note-editable" data-nidx="${i}" contenteditable="true" role="textbox" aria-multiline="true" data-placeholder="Write rich formatted notes here..."></div>
        </div>
      `).join('');

      // Safely populate each note editor via DOM innerHTML + XSS sanitizer
      host.querySelectorAll('.brk-note-editable').forEach(editorEl => {
        const idx = parseInt(editorEl.dataset.nidx, 10);
        const rawHtml = (brk.richNotes[idx] && brk.richNotes[idx].html) ? brk.richNotes[idx].html : '';
        editorEl.innerHTML = typeof this.sanitizeRichHtml === 'function' ? this.sanitizeRichHtml(rawHtml) : rawHtml;
        editorEl.addEventListener('input', () => {
          if (brk.richNotes[idx]) brk.richNotes[idx].html = editorEl.innerHTML;
        });
      });

      host.querySelectorAll('.brk-note-title-inp').forEach(inp => {
        inp.addEventListener('input', () => {
          const idx = parseInt(inp.dataset.nidx, 10);
          if (brk.richNotes[idx]) brk.richNotes[idx].title = inp.value;
        });
      });

      host.querySelectorAll('.brk-note-cmd').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          const idx = parseInt(btn.dataset.nidx, 10);
          const editorEl = host.querySelector(`.brk-note-editable[data-nidx="${idx}"]`);
          if (!editorEl) return;
          editorEl.focus();
          document.execCommand(btn.dataset.cmd, false, null);
          if (brk.richNotes[idx]) brk.richNotes[idx].html = editorEl.innerHTML;
        });
      });

      host.querySelectorAll('.brk-note-callout').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          const idx = parseInt(btn.dataset.nidx, 10);
          const editorEl = host.querySelector(`.brk-note-editable[data-nidx="${idx}"]`);
          if (!editorEl) return;
          editorEl.focus();
          editorEl.insertAdjacentHTML('beforeend', `<div class="note-callout note-callout-info"><strong>ℹ️ Note:</strong> Add key context or assumption here.</div><p><br></p>`);
          if (brk.richNotes[idx]) brk.richNotes[idx].html = editorEl.innerHTML;
        });
      });

      host.querySelectorAll('.brk-note-clear').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.dataset.nidx, 10);
          const editorEl = host.querySelector(`.brk-note-editable[data-nidx="${idx}"]`);
          if (!editorEl) return;
          editorEl.innerHTML = '';
          if (brk.richNotes[idx]) brk.richNotes[idx].html = '';
        });
      });

      host.querySelectorAll('.btn-brk-note-up').forEach(btn => {
        btn.addEventListener('click', () => {
          const i = parseInt(btn.dataset.nidx, 10);
          if (i > 0) {
            const tmp = brk.richNotes[i - 1];
            brk.richNotes[i - 1] = brk.richNotes[i];
            brk.richNotes[i] = tmp;
            this.renderBreakdownRichNotes();
          }
        });
      });

      host.querySelectorAll('.btn-brk-note-down').forEach(btn => {
        btn.addEventListener('click', () => {
          const i = parseInt(btn.dataset.nidx, 10);
          if (i < brk.richNotes.length - 1) {
            const tmp = brk.richNotes[i + 1];
            brk.richNotes[i + 1] = brk.richNotes[i];
            brk.richNotes[i] = tmp;
            this.renderBreakdownRichNotes();
          }
        });
      });

      host.querySelectorAll('.btn-brk-del-note').forEach(btn => {
        btn.addEventListener('click', () => {
          brk.richNotes.splice(parseInt(btn.dataset.nidx, 10), 1);
          this.renderBreakdownRichNotes();
        });
      });
    },

    syncBreakdownFromForm() {
      const brk = this.currentBreakdown;
      if (!brk) return;

      const val = (id) => document.getElementById(id)?.value;
      if (val('brk-input-title') !== undefined) brk.title = val('brk-input-title');
      if (val('brk-input-id') !== undefined) brk.id = val('brk-input-id').trim();
      if (val('brk-input-mode') !== undefined) brk.mode = val('brk-input-mode');
      if (val('brk-input-unit') !== undefined) brk.effortUnit = val('brk-input-unit');
      if (val('brk-input-status') !== undefined) brk.status = val('brk-input-status');
      if (val('brk-input-version') !== undefined) brk.version = val('brk-input-version').trim() || '1.0';
      if (val('brk-input-owner') !== undefined) brk.owner = val('brk-input-owner').trim();
      if (val('brk-input-domain') !== undefined) brk.domain = val('brk-input-domain').trim();
      if (val('brk-input-summary') !== undefined) brk.summary = val('brk-input-summary');

      // Technical block: sync 0..N table entries (with dotted table auto-parse safeguard) and 0..N snippets
      brk.technical = brk.technical || { tableEntries: [], snippets: [] };
      if (!Array.isArray(brk.technical.tableEntries)) brk.technical.tableEntries = [];
      if (!Array.isArray(brk.technical.snippets)) brk.technical.snippets = [];

      document.querySelectorAll('.brk-tech-table-row').forEach(row => {
        const idx = parseInt(row.dataset.tidx, 10);
        const entry = brk.technical.tableEntries[idx];
        if (!entry) return;
        entry.system = row.querySelector('[data-field="system"]')?.value ?? entry.system;
        entry.catalog = row.querySelector('[data-field="catalog"]')?.value ?? entry.catalog;
        entry.schema = row.querySelector('[data-field="schema"]')?.value ?? entry.schema;
        const rawT = row.querySelector('[data-field="table"]')?.value ?? entry.table;
        if (typeof this.parseDottedTableName === 'function') {
          const parsed = this.parseDottedTableName(rawT);
          if (parsed) {
            if (parsed.catalog) entry.catalog = parsed.catalog;
            if (parsed.schema) entry.schema = parsed.schema;
            entry.table = parsed.cleanTables;
          } else {
            entry.table = rawT;
          }
        } else {
          entry.table = rawT;
        }
      });

      document.querySelectorAll('.brk-snippet-card').forEach(card => {
        const idx = parseInt(card.dataset.sidx, 10);
        const sn = brk.technical.snippets[idx];
        if (!sn) return;
        sn.title = card.querySelector('[data-field="title"]')?.value ?? sn.title;
        sn.language = card.querySelector('[data-field="language"]')?.value ?? sn.language;
        sn.code = card.querySelector('[data-field="code"]')?.value ?? sn.code;
      });

      // Rich Notes (0..N)
      if (!Array.isArray(brk.richNotes)) brk.richNotes = [];
      document.querySelectorAll('.brk-note-card').forEach(card => {
        const idx = parseInt(card.dataset.nidx, 10);
        const note = brk.richNotes[idx];
        if (!note) return;
        const tInp = card.querySelector('.brk-note-title-inp');
        const ed = card.querySelector('.brk-note-editable');
        if (tInp) note.title = tInp.value;
        if (ed) note.html = ed.innerHTML;
      });
    },

    // ====================================================================
    // 7. HIERARCHY TREE & TABLE RENDERING + DRAG-DROP & BULK MANAGEMENT
    // ====================================================================

    pushBreakdownUndo() {
      const brk = this.currentBreakdown;
      if (!brk || !Array.isArray(brk.items)) return;
      if (!Array.isArray(this._brkUndoStack)) this._brkUndoStack = [];
      this._brkUndoStack.push(JSON.stringify(brk.items));
      if (this._brkUndoStack.length > 25) this._brkUndoStack.shift();
      this.updateBreakdownUndoButton();
    },

    updateBreakdownUndoButton() {
      const btn = document.getElementById('brk-btn-undo');
      if (btn) {
        const count = Array.isArray(this._brkUndoStack) ? this._brkUndoStack.length : 0;
        btn.disabled = count === 0;
        btn.textContent = count > 0 ? `↩ Undo (${count})` : '↩ Undo';
      }
    },

    undoBreakdownStructure() {
      const brk = this.currentBreakdown;
      if (!brk || !Array.isArray(this._brkUndoStack) || this._brkUndoStack.length === 0) return false;
      const snap = this._brkUndoStack.pop();
      try {
        brk.items = JSON.parse(snap);
        this.normalizeHierarchyLevels(brk.items);
        if (this._brkSelectedIds) {
          const valid = new Set(brk.items.map(it => it.id));
          Array.from(this._brkSelectedIds).forEach(id => { if (!valid.has(id)) this._brkSelectedIds.delete(id); });
        }
        this.updateBreakdownUndoButton();
        this.renderBreakdownItems();
        this.refreshBreakdownAnalytics();
        this.showToast('Undid last structural change', 'info');
        return true;
      } catch (e) {
        return false;
      }
    },

    normalizeHierarchyLevels(items) {
      if (!Array.isArray(items) || items.length === 0) return;
      items[0].level = 0;
      for (let i = 1; i < items.length; i++) {
        const prevLvl = Math.max(0, Math.min(3, parseInt(items[i - 1].level, 10) || 0));
        const curLvl = Math.max(0, Math.min(3, parseInt(items[i].level, 10) || 0));
        items[i].level = Math.min(curLvl, Math.min(3, prevLvl + 1));
      }
    },

    dropBreakdownItem(sourceIdx, targetIdx, position = 'after') {
      const brk = this.currentBreakdown;
      if (!brk || !Array.isArray(brk.items)) return false;
      const items = brk.items;
      if (isNaN(sourceIdx) || isNaN(targetIdx) || sourceIdx < 0 || targetIdx < 0 || sourceIdx >= items.length || targetIdx >= items.length) {
        return false;
      }
      const srcEnd = this.getSubtreeEndIndex(items, sourceIdx);
      // Guard: cannot drop item onto itself or any of its own descendants
      if (targetIdx >= sourceIdx && targetIdx <= srcEnd) {
        return false;
      }

      const oldBaseLevel = parseInt(items[sourceIdx].level, 10) || 0;
      const targetLevel = parseInt(items[targetIdx].level, 10) || 0;
      const movedTitle = items[sourceIdx].title || 'item';
      const targetTitle = items[targetIdx].title || 'item';

      let newBaseLevel = targetLevel;
      let rawInsertIndex = targetIdx;
      if (position === 'before') {
        newBaseLevel = targetLevel;
        rawInsertIndex = targetIdx;
      } else if (position === 'inside') {
        newBaseLevel = Math.min(3, targetLevel + 1);
        items[targetIdx].collapsed = false;
        rawInsertIndex = this.getSubtreeEndIndex(items, targetIdx) + 1;
      } else {
        // 'after'
        newBaseLevel = targetLevel;
        rawInsertIndex = this.getSubtreeEndIndex(items, targetIdx) + 1;
      }

      this.pushBreakdownUndo();

      const blockLen = srcEnd - sourceIdx + 1;
      const block = items.splice(sourceIdx, blockLen);
      const insertIndex = rawInsertIndex > sourceIdx ? rawInsertIndex - blockLen : rawInsertIndex;
      const delta = newBaseLevel - oldBaseLevel;

      block.forEach(node => {
        node.level = Math.max(0, Math.min(3, (parseInt(node.level, 10) || 0) + delta));
      });

      items.splice(insertIndex, 0, ...block);
      this.normalizeHierarchyLevels(items);
      this.renderBreakdownItems();
      this.refreshBreakdownAnalytics();

      if (position === 'inside') {
        this.showToast(`Nested "${movedTitle}" under "${targetTitle}"`, 'success');
      } else {
        this.showToast(`Moved "${movedTitle}"${blockLen > 1 ? ` (+${blockLen - 1} subitems)` : ''}`, 'info');
      }
      return true;
    },

    applyBulkBreakdownAction(action, value) {
      const brk = this.currentBreakdown;
      if (!brk || !this._brkSelectedIds || this._brkSelectedIds.size === 0) return;
      const sel = this._brkSelectedIds;

      this.pushBreakdownUndo();

      if (action === 'delete') {
        // Remove selected items and their descendants
        const toRemove = new Set();
        for (let i = 0; i < brk.items.length; i++) {
          if (sel.has(brk.items[i].id)) {
            const end = this.getSubtreeEndIndex(brk.items, i);
            for (let j = i; j <= end; j++) toRemove.add(j);
          }
        }
        brk.items = brk.items.filter((_, idx) => !toRemove.has(idx));
        this.normalizeHierarchyLevels(brk.items);
        sel.clear();
        this.showToast(`Deleted ${toRemove.size} item(s)`, 'info');
      } else if (action === 'indent') {
        for (let i = 1; i < brk.items.length; i++) {
          if (sel.has(brk.items[i].id)) {
            const prevLvl = brk.items[i - 1].level;
            brk.items[i].level = Math.min(3, Math.min(prevLvl + 1, brk.items[i].level + 1));
          }
        }
        this.normalizeHierarchyLevels(brk.items);
        this.showToast('Indented selected item(s)', 'info');
      } else if (action === 'outdent') {
        for (let i = 0; i < brk.items.length; i++) {
          if (sel.has(brk.items[i].id)) {
            brk.items[i].level = Math.max(0, brk.items[i].level - 1);
          }
        }
        this.normalizeHierarchyLevels(brk.items);
        this.showToast('Outdented selected item(s)', 'info');
      } else if (action === 'status' && STATUS_OPTIONS.includes(value)) {
        brk.items.forEach(it => { if (sel.has(it.id)) it.status = value; });
        this.showToast(`Updated status to "${value}" for ${sel.size} item(s)`, 'success');
      } else if (action === 'priority' && PRIORITY_OPTIONS.includes(value)) {
        brk.items.forEach(it => { if (sel.has(it.id)) it.priority = value; });
        this.showToast(`Updated priority to "${value}" for ${sel.size} item(s)`, 'success');
      } else if (action === 'clear') {
        sel.clear();
      }

      this.renderBreakdownItems();
      this.refreshBreakdownAnalytics();
    },

    renderBreakdownBulkBar() {
      const bar = document.getElementById('brk-bulk-bar');
      const brk = this.currentBreakdown;
      if (!bar || !brk) return;
      if (!this._brkSelectedIds) this._brkSelectedIds = new Set();

      // Prune stale IDs
      const validIds = new Set(brk.items.map(it => it.id));
      Array.from(this._brkSelectedIds).forEach(id => { if (!validIds.has(id)) this._brkSelectedIds.delete(id); });

      const count = this._brkSelectedIds.size;
      if (count === 0) {
        bar.style.display = 'none';
        bar.innerHTML = '';
        return;
      }

      bar.style.display = 'flex';
      bar.innerHTML = `
        <div class="brk-bulk-left">
          <span class="badge badge-info">${count} selected</span>
          <button type="button" class="btn btn-outline btn-sm" id="brk-bulk-select-all">Select All</button>
          <button type="button" class="btn btn-outline btn-sm" id="brk-bulk-clear">Clear</button>
        </div>
        <div class="brk-bulk-right">
          <button type="button" class="btn btn-outline btn-sm" id="brk-bulk-outdent">← Outdent</button>
          <button type="button" class="btn btn-outline btn-sm" id="brk-bulk-indent">→ Indent</button>
          <button type="button" class="btn btn-outline btn-sm" id="brk-bulk-delete" style="color: #dc2626; border-color: #fca5a5;">🗑️ Delete</button>
        </div>
      `;

      document.getElementById('brk-bulk-select-all')?.addEventListener('click', () => {
        brk.items.forEach(it => this._brkSelectedIds.add(it.id));
        this.renderBreakdownItems();
      });
      document.getElementById('brk-bulk-clear')?.addEventListener('click', () => {
        this._brkSelectedIds.clear();
        this.renderBreakdownItems();
      });
      document.getElementById('brk-bulk-indent')?.addEventListener('click', () => this.applyBulkBreakdownAction('indent'));
      document.getElementById('brk-bulk-outdent')?.addEventListener('click', () => this.applyBulkBreakdownAction('outdent'));
      document.getElementById('brk-bulk-delete')?.addEventListener('click', () => {
        this.applyBulkBreakdownAction('delete');
      });
    },

    addBreakdownItem(afterIdx, level = 0, options = {}) {
      const brk = this.currentBreakdown;
      if (!brk) return null;
      this.pushBreakdownUndo();
      const newItem = {
        id: genId('it'),
        level: Math.max(0, Math.min(3, level)),
        title: level === 0 ? 'New Section' : 'New Breakdown Item',
        owner: brk.owner || '',
        actionDate: '',
        actionType: '',
        status: 'Planned',
        priority: 'Medium',
        metricValue: level === 0 ? 0 : 4,
        progress: 0,
        tag: level === 0 ? 'Phase' : 'Task',
        details: '',
        collapsed: false
      };
      const insertAt = afterIdx >= 0 && afterIdx < brk.items.length ? afterIdx + 1 : brk.items.length;
      brk.items.splice(insertAt, 0, newItem);
      this.normalizeHierarchyLevels(brk.items);
      this.renderBreakdownItems();
      this.refreshBreakdownAnalytics();
      if (options.focusNew) {
        const inp = document.querySelector(`.brk-it-field[data-field="title"][data-item-id="${newItem.id}"]`)
          || document.querySelector(`[data-item-id="${newItem.id}"] .brk-it-field[data-field="title"]`);
        if (inp) { inp.focus(); inp.select(); }
      }
      return newItem;
    },

    indentBreakdownItem(idx) {
      const brk = this.currentBreakdown;
      if (!brk || idx <= 0 || !brk.items[idx]) return;
      const prevLvl = brk.items[idx - 1].level;
      if (brk.items[idx].level < Math.min(3, prevLvl + 1)) {
        this.pushBreakdownUndo();
        const end = this.getSubtreeEndIndex(brk.items, idx);
        for (let i = idx; i <= end; i++) {
          brk.items[i].level = Math.min(3, brk.items[i].level + 1);
        }
        this.normalizeHierarchyLevels(brk.items);
        this.renderBreakdownItems();
        this.refreshBreakdownAnalytics();
      }
    },

    outdentBreakdownItem(idx) {
      const brk = this.currentBreakdown;
      if (!brk || !brk.items[idx] || brk.items[idx].level <= 0) return;
      this.pushBreakdownUndo();
      const end = this.getSubtreeEndIndex(brk.items, idx);
      for (let i = idx; i <= end; i++) {
        brk.items[i].level = Math.max(0, brk.items[i].level - 1);
      }
      this.normalizeHierarchyLevels(brk.items);
      this.renderBreakdownItems();
      this.refreshBreakdownAnalytics();
    },

    moveBreakdownItem(idx, dir) {
      const brk = this.currentBreakdown;
      if (!brk || !brk.items[idx]) return;
      const items = brk.items;
      const end = this.getSubtreeEndIndex(items, idx);
      const blockLen = end - idx + 1;
      const baseLvl = items[idx].level;

      if (dir === -1) {
        if (idx === 0) return;
        this.pushBreakdownUndo();
        let targetIdx = idx - 1;
        while (targetIdx > 0 && items[targetIdx].level > baseLvl) {
          targetIdx--;
        }
        const block = items.splice(idx, blockLen);
        items.splice(targetIdx, 0, ...block);
      } else {
        if (end >= items.length - 1) return;
        this.pushBreakdownUndo();
        const nextEnd = this.getSubtreeEndIndex(items, end + 1);
        const block = items.splice(idx, blockLen);
        items.splice(nextEnd - blockLen + 1, 0, ...block);
      }
      this.normalizeHierarchyLevels(items);
      this.renderBreakdownItems();
      this.refreshBreakdownAnalytics();
    },

    duplicateBreakdownItem(idx) {
      const brk = this.currentBreakdown;
      if (!brk || !brk.items[idx]) return;
      this.pushBreakdownUndo();
      const end = this.getSubtreeEndIndex(brk.items, idx);
      const copies = brk.items.slice(idx, end + 1).map(it => Object.assign({}, it, { id: genId('it') }));
      brk.items.splice(end + 1, 0, ...copies);
      this.normalizeHierarchyLevels(brk.items);
      this.renderBreakdownItems();
      this.refreshBreakdownAnalytics();
    },

    deleteBreakdownItem(idx) {
      const brk = this.currentBreakdown;
      if (!brk || !brk.items[idx]) return;
      this.pushBreakdownUndo();
      const end = this.getSubtreeEndIndex(brk.items, idx);
      const count = end - idx + 1;
      if (this._brkSelectedIds) {
        for (let i = idx; i <= end; i++) this._brkSelectedIds.delete(brk.items[i].id);
      }
      brk.items.splice(idx, count);
      this.normalizeHierarchyLevels(brk.items);
      this.renderBreakdownItems();
      this.refreshBreakdownAnalytics();
    },

    renderBreakdownItems() {
      const container = document.getElementById('brk-items-container');
      const brk = this.currentBreakdown;
      if (!container || !brk) return;
      if (!this._brkSelectedIds) this._brkSelectedIds = new Set();

      const { meta } = this.computeBreakdownHierarchy(brk.items);
      const unit = brk.effortUnit || 'hrs';
      const displayMode = this.activeBreakdownDisplayMode || 'tree';
      const fText = (this._brkItemFilterText || '').toLowerCase().trim();
      const isFiltering = Boolean(fText);

      this.updateBreakdownUndoButton();
      this.renderBreakdownBulkBar();

      if (brk.items.length === 0) {
        container.innerHTML = `
          <div style="text-align: center; padding: 28px; color: var(--text-muted);">
            No breakdown items yet. Click <strong>"➕ Add Section"</strong> to get started.
          </div>
        `;
        return;
      }

      const matchesFilter = (it) => {
        if (fText) {
          const hay = `${it.title || ''} ${it.tag || ''} ${it.owner || ''} ${it.actionType || ''} ${it.actionDate || ''} ${it.details || ''}`.toLowerCase();
          if (!hay.includes(fText)) return false;
        }
        return true;
      };

      const visibleIndices = [];
      brk.items.forEach((it, idx) => {
        const m = meta[idx];
        if (!isFiltering && m.hiddenByAncestor) return;
        if (isFiltering && !matchesFilter(it)) return;
        visibleIndices.push(idx);
      });

      if (visibleIndices.length === 0) {
        container.innerHTML = `
          <div style="text-align: center; padding: 24px; color: var(--text-muted);">
            No items match your current filter. Clear the search or status filter to view all items.
          </div>
        `;
        return;
      }

      if (displayMode === 'timeline' && typeof this.renderBreakdownTimeline === 'function') {
        this.renderBreakdownTimeline(container, brk, visibleIndices, meta);
        return;
      }

      if (displayMode === 'table') {
        container.innerHTML = `
          <div class="table-responsive">
            <table class="table-custom brk-table">
              <thead>
                <tr>
                  <th style="width: 112px;">Move / WBS</th>
                  <th>Title / Deliverable</th>
                  <th style="width: 125px;">Owner</th>
                  <th style="width: 145px;">Action Type</th>
                  <th style="width: 165px;">Action Date</th>
                  <th style="width: 165px; text-align: right;">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${visibleIndices.map(idx => {
                  const it = brk.items[idx];
                  const m = meta[idx];
                  const padLeft = m.level * 18;
                  const checked = this._brkSelectedIds.has(it.id) ? 'checked' : '';
                  const isoDate = /^\d{4}-\d{2}-\d{2}$/.test(it.actionDate || '') ? it.actionDate : '';
                  return `
                    <tr class="brk-draggable-row brk-row-lvl-${m.level} ${m.isParent ? 'is-parent' : ''}" draggable="true" data-idx="${idx}" data-item-id="${this.escapeHtml(it.id)}">
                      <td>
                        <div style="display: flex; align-items: center; gap: 5px;">
                          <input type="checkbox" class="brk-select-cb" data-id="${this.escapeHtml(it.id)}" ${checked} title="Select item for bulk actions">
                          <span class="brk-drag-handle" title="Drag to reorder or nest as subitem">⋮⋮</span>
                          ${m.isParent ? `<button type="button" class="brk-collapse-btn" data-idx="${idx}" title="Collapse/Expand">${it.collapsed ? '▸' : '▾'}</button>` : ''}
                          <span class="brk-wbs-code">${m.wbs}</span>
                        </div>
                      </td>
                      <td>
                        <div style="padding-left: ${padLeft}px;">
                          <input type="text" class="form-control form-control-sm brk-it-field ${m.isParent ? 'brk-input-bold' : ''}" data-idx="${idx}" data-item-id="${this.escapeHtml(it.id)}" data-field="title" value="${this.escapeHtml(it.title)}" placeholder="Item title">
                          <input type="text" class="form-control form-control-sm brk-it-detail-inline brk-it-field" data-idx="${idx}" data-field="details" value="${this.escapeHtml(it.details)}" placeholder="Details / acceptance note...">
                        </div>
                      </td>
                      <td><input type="text" class="form-control form-control-sm brk-it-field" data-idx="${idx}" data-field="owner" list="dl-users" value="${this.escapeHtml(it.owner)}" placeholder="Owner"></td>
                      <td><input type="text" class="form-control form-control-sm brk-it-field brk-action-type-inp" data-idx="${idx}" data-field="actionType" list="dl-brk-action-types" value="${this.escapeHtml(it.actionType || '')}" placeholder="Action type"></td>
                      <td>
                        <div class="brk-date-combo">
                          <input type="text" class="form-control form-control-sm brk-it-field brk-date-text-inp" data-idx="${idx}" data-field="actionDate" value="${this.escapeHtml(it.actionDate || '')}" placeholder="Date or text">
                          <label class="brk-date-picker-btn" title="Pick date from calendar">
                            <span>📅</span>
                            <input type="date" class="brk-date-native-inp" data-idx="${idx}" value="${isoDate}" aria-label="Calendar picker">
                          </label>
                        </div>
                      </td>
                      <td style="text-align: right; white-space: nowrap;">
                        <button type="button" class="brk-act-btn" data-act="up" data-idx="${idx}" title="Move Up (Alt+↑)">↑</button>
                        <button type="button" class="brk-act-btn" data-act="down" data-idx="${idx}" title="Move Down (Alt+↓)">↓</button>
                        <button type="button" class="brk-act-btn" data-act="outdent" data-idx="${idx}" title="Outdent (Shift+Tab)">←</button>
                        <button type="button" class="brk-act-btn" data-act="indent" data-idx="${idx}" title="Indent (Tab)">→</button>
                        <button type="button" class="brk-act-btn" data-act="add-child" data-idx="${idx}" title="Add Child">+</button>
                        <button type="button" class="brk-act-btn" data-act="dup" data-idx="${idx}" title="Duplicate">⧉</button>
                        <button type="button" class="brk-act-btn" data-act="save-snippet" data-idx="${idx}" title="Save Subtree as Snippet">★</button>
                        <button type="button" class="brk-act-btn brk-act-del" data-act="del" data-idx="${idx}" title="Delete">✕</button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `;
      } else {
        // Tree View
        container.innerHTML = `
          <div class="brk-tree-list">
            ${visibleIndices.map(idx => {
              const it = brk.items[idx];
              const m = meta[idx];
              const statusCls = it.status === 'Done' ? 'is-done' : (it.status === 'Blocked' || it.status === 'At Risk' ? 'is-risk' : (it.status === 'In Progress' ? 'is-prog' : ''));
              const checked = this._brkSelectedIds.has(it.id) ? 'checked' : '';
              return `
                <div class="brk-tree-node brk-draggable-row brk-lvl-${m.level} ${m.isParent ? 'is-parent' : ''}" draggable="true" data-idx="${idx}" data-item-id="${this.escapeHtml(it.id)}" style="margin-left: ${m.level * 26}px;">
                  <div class="brk-tree-node-main">
                    <div class="brk-tree-node-left">
                      <input type="checkbox" class="brk-select-cb" data-id="${this.escapeHtml(it.id)}" ${checked} title="Select item for bulk actions">
                      <span class="brk-drag-handle" title="Drag to reorder or nest as subitem">⋮⋮</span>
                      ${m.isParent
                        ? `<button type="button" class="brk-collapse-btn" data-idx="${idx}" title="Collapse/Expand">${it.collapsed ? '▸' : '▾'}</button>`
                        : `<span class="brk-tree-dot"></span>`}
                      <span class="brk-wbs-code">${m.wbs}</span>
                      <input type="text" class="brk-tree-title-input brk-it-field ${m.isParent ? 'is-bold' : ''}" data-idx="${idx}" data-item-id="${this.escapeHtml(it.id)}" data-field="title" value="${this.escapeHtml(it.title)}" placeholder="Item title">
                    </div>
                    <div class="brk-tree-node-controls">
                      <input type="text" class="brk-chip-input brk-owner-inp brk-it-field" data-idx="${idx}" data-field="owner" list="dl-users" value="${this.escapeHtml(it.owner)}" placeholder="Owner" title="Owner">
                      <input type="text" class="brk-chip-input brk-action-type-inp brk-it-field" data-idx="${idx}" data-field="actionType" list="dl-brk-action-types" value="${this.escapeHtml(it.actionType || '')}" placeholder="Action type" title="Action Type (auto-saved for reuse)">
                      <div class="brk-date-combo brk-date-combo-sm" title="Action Date (type any text or pick from calendar)">
                        <input type="text" class="brk-chip-input brk-date-text-inp brk-it-field" data-idx="${idx}" data-field="actionDate" value="${this.escapeHtml(it.actionDate || '')}" placeholder="Action date">
                        <label class="brk-date-picker-btn" title="Pick date from calendar">
                          <span>📅</span>
                          <input type="date" class="brk-date-native-inp" data-idx="${idx}" value="${/^\d{4}-\d{2}-\d{2}$/.test(it.actionDate || '') ? it.actionDate : ''}" aria-label="Calendar picker">
                        </label>
                      </div>
                      <div class="brk-node-actions">
                        <button type="button" class="brk-act-btn" data-act="up" data-idx="${idx}" title="Move Up (Alt+↑)">↑</button>
                        <button type="button" class="brk-act-btn" data-act="down" data-idx="${idx}" title="Move Down (Alt+↓)">↓</button>
                        <button type="button" class="brk-act-btn" data-act="outdent" data-idx="${idx}" title="Outdent (Shift+Tab)">←</button>
                        <button type="button" class="brk-act-btn" data-act="indent" data-idx="${idx}" title="Indent (Tab)">→</button>
                        <button type="button" class="brk-act-btn" data-act="add-child" data-idx="${idx}" title="Add Child">+</button>
                        <button type="button" class="brk-act-btn" data-act="dup" data-idx="${idx}" title="Duplicate Subtree">⧉</button>
                        <button type="button" class="brk-act-btn" data-act="save-snippet" data-idx="${idx}" title="Save Subtree as Snippet">★</button>
                        <button type="button" class="brk-act-btn brk-act-del" data-act="del" data-idx="${idx}" title="Delete Subtree">✕</button>
                      </div>
                    </div>
                  </div>
                  <div class="brk-tree-node-sub">
                    <input type="text" class="brk-detail-input brk-it-field" data-idx="${idx}" data-field="details" value="${this.escapeHtml(it.details)}" placeholder="Add description, acceptance criteria, or technical note...">
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
      }

      // Bind inline edits + keyboard shortcuts on title inputs
      container.querySelectorAll('.brk-it-field').forEach(el => {
        const handler = () => {
          const idx = parseInt(el.dataset.idx, 10);
          const field = el.dataset.field;
          if (!brk.items[idx]) return;
          if (field === 'metricValue') {
            brk.items[idx][field] = parseFloat(el.value) || 0;
            this.refreshBreakdownAnalytics();
          } else if (field === 'progress') {
            brk.items[idx][field] = Math.max(0, Math.min(100, Math.round(parseFloat(el.value) || 0)));
            this.refreshBreakdownAnalytics();
          } else {
            brk.items[idx][field] = el.value;
            if (field === 'status' || field === 'title') this.refreshBreakdownAnalytics();
          }
        };
        el.addEventListener('input', handler);
        el.addEventListener('change', (e) => {
          handler(e);
          if (el.dataset.field === 'actionType') {
            this.rememberActionType(el.value);
          }
          if (['metricValue', 'progress', 'status'].includes(el.dataset.field)) {
            this.renderBreakdownItems();
          }
        });
        if (el.dataset.field === 'actionType') {
          el.addEventListener('blur', () => this.rememberActionType(el.value));
        }

        if (el.dataset.field === 'title') {
          el.addEventListener('keydown', (e) => {
            const idx = parseInt(el.dataset.idx, 10);
            const itemId = el.dataset.itemId || (brk.items[idx] && brk.items[idx].id);
            const refocus = () => {
              const nextEl = container.querySelector(`.brk-it-field[data-field="title"][data-item-id="${itemId}"]`);
              if (nextEl) { nextEl.focus(); }
            };
            if (e.key === 'Tab' && !e.shiftKey) {
              e.preventDefault();
              this.indentBreakdownItem(idx);
              refocus();
            } else if (e.key === 'Tab' && e.shiftKey) {
              e.preventDefault();
              this.outdentBreakdownItem(idx);
              refocus();
            } else if (e.key === 'Enter') {
              e.preventDefault();
              const cur = brk.items[idx];
              if (cur) {
                const after = this.getSubtreeEndIndex(brk.items, idx);
                this.addBreakdownItem(after, cur.level, { focusNew: true });
              }
            } else if (e.altKey && e.key === 'ArrowUp') {
              e.preventDefault();
              this.moveBreakdownItem(idx, -1);
              refocus();
            } else if (e.altKey && e.key === 'ArrowDown') {
              e.preventDefault();
              this.moveBreakdownItem(idx, 1);
              refocus();
            }
          });
        }
      });

      // Calendar picker sync into text Action Date input
      container.querySelectorAll('.brk-date-native-inp').forEach(picker => {
        picker.addEventListener('change', () => {
          const idx = parseInt(picker.dataset.idx, 10);
          if (!brk.items[idx] || !picker.value) return;
          brk.items[idx].actionDate = picker.value;
          const combo = picker.closest('.brk-date-combo');
          const txt = combo?.querySelector('.brk-date-text-inp');
          if (txt) txt.value = picker.value;
        });
      });
      container.querySelectorAll('.brk-date-picker-btn').forEach(lbl => {
        lbl.addEventListener('click', (e) => {
          const picker = lbl.querySelector('.brk-date-native-inp');
          if (picker && typeof picker.showPicker === 'function' && e.target !== picker) {
            try { picker.showPicker(); } catch (err) {}
          }
        });
      });

      this.renderActionTypesDatalist();

      // Selection checkboxes
      container.querySelectorAll('.brk-select-cb').forEach(cb => {
        cb.addEventListener('change', () => {
          const id = cb.dataset.id;
          if (!id) return;
          if (cb.checked) this._brkSelectedIds.add(id);
          else this._brkSelectedIds.delete(id);
          this.renderBreakdownBulkBar();
        });
      });

      // Collapse toggles
      container.querySelectorAll('.brk-collapse-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.dataset.idx, 10);
          if (!brk.items[idx]) return;
          brk.items[idx].collapsed = !brk.items[idx].collapsed;
          this.renderBreakdownItems();
        });
      });

      // Row action buttons
      container.querySelectorAll('.brk-act-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.dataset.idx, 10);
          const act = btn.dataset.act;
          if (act === 'up') this.moveBreakdownItem(idx, -1);
          else if (act === 'down') this.moveBreakdownItem(idx, 1);
          else if (act === 'indent') this.indentBreakdownItem(idx);
          else if (act === 'outdent') this.outdentBreakdownItem(idx);
          else if (act === 'add-child') {
            if (brk.items[idx]) {
              brk.items[idx].collapsed = false;
              this.addBreakdownItem(this.getSubtreeEndIndex(brk.items, idx), Math.min(3, brk.items[idx].level + 1), { focusNew: true });
            }
          } else if (act === 'dup') this.duplicateBreakdownItem(idx);
          else if (act === 'save-snippet') this.saveSubtreeAsSnippet?.(idx);
          else if (act === 'del') this.deleteBreakdownItem(idx);
        });
      });

      // HTML5 Drag-and-Drop (3-zone reorder & nest as subitem)
      this.bindBreakdownDragAndDrop(container);
    },

    bindBreakdownDragAndDrop(container) {
      const brk = this.currentBreakdown;
      if (!container || !brk) return;
      const rows = container.querySelectorAll('.brk-draggable-row');
      let lastPointerTarget = null;

      const clearAllIndicators = () => {
        container.querySelectorAll('.is-dragging, .brk-drop-before, .brk-drop-inside, .brk-drop-after').forEach(el => {
          el.classList.remove('is-dragging', 'brk-drop-before', 'brk-drop-inside', 'brk-drop-after');
          delete el.dataset.dropPos;
        });
      };

      const computeZone = (row, clientY) => {
        const rect = row.getBoundingClientRect();
        if (!rect || rect.height <= 0) return 'after';
        const rel = (clientY - rect.top) / rect.height;
        if (rel < 0.28) return 'before';
        if (rel > 0.72) return 'after';
        return 'inside';
      };

      rows.forEach(row => {
        row.addEventListener('pointerdown', (e) => { lastPointerTarget = e.target; });
        row.addEventListener('mousedown', (e) => { lastPointerTarget = e.target; });

        row.addEventListener('dragstart', (e) => {
          const origin = lastPointerTarget || e.target;
          const isInteractive = origin && origin.closest && origin.closest('input, select, textarea, button');
          const isHandle = origin && origin.closest && origin.closest('.brk-drag-handle');
          if (isInteractive && !isHandle) {
            e.preventDefault();
            return;
          }
          const srcIdx = parseInt(row.dataset.idx, 10);
          if (isNaN(srcIdx)) return;
          this._brkDragSourceIdx = srcIdx;
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            try { e.dataTransfer.setData('text/plain', String(srcIdx)); } catch (err) {}
          }
          // Highlight dragged item and its descendants
          const srcEnd = this.getSubtreeEndIndex(brk.items, srcIdx);
          rows.forEach(r => {
            const ri = parseInt(r.dataset.idx, 10);
            if (ri >= srcIdx && ri <= srcEnd) r.classList.add('is-dragging');
          });
        });

        row.addEventListener('dragover', (e) => {
          const srcIdx = this._brkDragSourceIdx;
          const tgtIdx = parseInt(row.dataset.idx, 10);
          if (srcIdx === null || srcIdx === undefined || isNaN(srcIdx) || isNaN(tgtIdx)) return;
          const srcEnd = this.getSubtreeEndIndex(brk.items, srcIdx);
          if (tgtIdx >= srcIdx && tgtIdx <= srcEnd) return; // Block self/descendant drop

          e.preventDefault();
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
          const pos = computeZone(row, e.clientY);

          rows.forEach(r => {
            if (r !== row) {
              r.classList.remove('brk-drop-before', 'brk-drop-inside', 'brk-drop-after');
              delete r.dataset.dropPos;
            }
          });
          row.classList.remove('brk-drop-before', 'brk-drop-inside', 'brk-drop-after');
          row.classList.add(`brk-drop-${pos}`);
          row.dataset.dropPos = pos;
        });

        row.addEventListener('dragleave', (e) => {
          if (e.relatedTarget && row.contains(e.relatedTarget)) return;
          row.classList.remove('brk-drop-before', 'brk-drop-inside', 'brk-drop-after');
          delete row.dataset.dropPos;
        });

        row.addEventListener('drop', (e) => {
          e.preventDefault();
          let srcIdx = this._brkDragSourceIdx;
          if ((srcIdx === null || srcIdx === undefined) && e.dataTransfer) {
            const raw = e.dataTransfer.getData('text/plain');
            if (raw !== '') srcIdx = parseInt(raw, 10);
          }
          const tgtIdx = parseInt(row.dataset.idx, 10);
          const pos = row.dataset.dropPos || computeZone(row, e.clientY);
          clearAllIndicators();
          this._brkDragSourceIdx = null;
          lastPointerTarget = null;
          if (!isNaN(srcIdx) && !isNaN(tgtIdx)) {
            this.dropBreakdownItem(srcIdx, tgtIdx, pos);
          }
        });

        row.addEventListener('dragend', () => {
          clearAllIndicators();
          this._brkDragSourceIdx = null;
          lastPointerTarget = null;
        });
      });
    },

    // ====================================================================
    // 8. ANALYTICS KPI CARDS & CHART.JS
    // ====================================================================

    destroyBreakdownChart() {
      if (this.breakdownChartInstance) {
        try { this.breakdownChartInstance.destroy(); } catch (e) {}
        this.breakdownChartInstance = null;
      }
    },

    refreshBreakdownAnalytics() {
      const brk = this.currentBreakdown;
      if (!brk) return;
      const kpiGrid = document.getElementById('brk-kpi-grid');
      if (!kpiGrid) {
        this.destroyBreakdownChart();
        return;
      }

      const { stats, rootGroups } = this.computeBreakdownHierarchy(brk.items);

      kpiGrid.innerHTML = `
        <div class="brk-kpi-card">
          <div class="brk-kpi-label">Total Items</div>
          <div class="brk-kpi-value">${stats.totalItems}</div>
          <div class="brk-kpi-sub">${stats.rootCount} root • ${stats.subitemCount} sub-items</div>
        </div>
        <div class="brk-kpi-card">
          <div class="brk-kpi-label">Root Sections</div>
          <div class="brk-kpi-value" style="color: var(--primary-color);">${stats.rootCount}</div>
          <div class="brk-kpi-sub">Top-level breakdown groups</div>
        </div>
        <div class="brk-kpi-card">
          <div class="brk-kpi-label">Action Types Used</div>
          <div class="brk-kpi-value" style="color: var(--accent-color);">${stats.uniqueActionTypes}</div>
          <div class="brk-kpi-sub">Distinct action categories</div>
        </div>
        <div class="brk-kpi-card">
          <div class="brk-kpi-label">With Action Date</div>
          <div class="brk-kpi-value" style="color: var(--status-passed);">${stats.withDateCount}</div>
          <div class="brk-kpi-sub">${(brk.risks || []).length} RAID entries logged</div>
        </div>
      `;

      const canvas = document.getElementById('brk-analytics-chart');
      if (!canvas || !window.Chart) return;
      this.destroyBreakdownChart();

      if (rootGroups.length === 0) return;

      const labels = rootGroups.map(g => `${g.wbs}. ${g.title.slice(0, 36)}`);
      const subCounts = rootGroups.map(g => g.subitemCount);

      const primary = getComputedStyle(document.documentElement).getPropertyValue('--primary-color').trim() || '#1F4E79';

      this.breakdownChartInstance = new window.Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels,
          datasets: [
            {
              label: 'Sub-items Count',
              data: subCounts,
              backgroundColor: primary,
              borderRadius: 4
            }
          ]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 150 },
          plugins: {
            legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11 } } }
          },
          scales: {
            x: {
              beginAtZero: true,
              ticks: { precision: 0, font: { size: 10 } },
              title: { display: true, text: 'Number of Sub-items', font: { size: 10 } }
            },
            y: {
              ticks: { font: { size: 11 } }
            }
          }
        }
      });
    },

    // ====================================================================
    // 9. RAID & SIGN-OFFS RENDERERS
    // ====================================================================

    renderBreakdownRaid() {
      const container = document.getElementById('brk-raid-container');
      const brk = this.currentBreakdown;
      if (!container || !brk) return;

      if (!brk.risks || brk.risks.length === 0) {
        container.innerHTML = `<div style="text-align:center;color:var(--text-muted);padding:16px;font-size:12px;">No risks, assumptions, or dependencies logged. Click "➕ Add Entry" to add one.</div>`;
        return;
      }

      container.innerHTML = `
        <div class="table-responsive">
          <table class="table-custom">
            <thead>
              <tr>
                <th style="width: 125px;">Type</th>
                <th>Description</th>
                <th style="width: 110px;">Impact</th>
                <th style="width: 120px;">Owner</th>
                <th>Mitigation / Action</th>
                <th style="width: 44px;"></th>
              </tr>
            </thead>
            <tbody>
              ${brk.risks.map((rk, i) => `
                <tr>
                  <td>
                    <select class="form-control form-control-sm brk-rk-field" data-idx="${i}" data-field="type">
                      ${['Risk', 'Dependency', 'Assumption', 'Caveat'].map(t => `<option value="${t}" ${rk.type === t ? 'selected' : ''}>${t}</option>`).join('')}
                    </select>
                  </td>
                  <td><input type="text" class="form-control form-control-sm brk-rk-field" data-idx="${i}" data-field="title" value="${this.escapeHtml(rk.title || '')}" placeholder="Describe risk or dependency"></td>
                  <td>
                    <select class="form-control form-control-sm brk-rk-field" data-idx="${i}" data-field="impact">
                      ${PRIORITY_OPTIONS.map(p => `<option value="${p}" ${rk.impact === p ? 'selected' : ''}>${p}</option>`).join('')}
                    </select>
                  </td>
                  <td><input type="text" class="form-control form-control-sm brk-rk-field" data-idx="${i}" data-field="owner" value="${this.escapeHtml(rk.owner || '')}" placeholder="Owner"></td>
                  <td><input type="text" class="form-control form-control-sm brk-rk-field" data-idx="${i}" data-field="mitigation" value="${this.escapeHtml(rk.mitigation || '')}" placeholder="Mitigation plan"></td>
                  <td><button type="button" class="brk-act-btn brk-act-del btn-brk-del-risk" data-idx="${i}" title="Remove">✕</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;

      container.querySelectorAll('.brk-rk-field').forEach(el => {
        el.addEventListener('input', () => {
          const i = parseInt(el.dataset.idx, 10);
          if (brk.risks[i]) brk.risks[i][el.dataset.field] = el.value;
        });
        el.addEventListener('change', () => {
          const i = parseInt(el.dataset.idx, 10);
          if (brk.risks[i]) brk.risks[i][el.dataset.field] = el.value;
        });
      });
      container.querySelectorAll('.btn-brk-del-risk').forEach(btn => {
        btn.addEventListener('click', () => {
          brk.risks.splice(parseInt(btn.dataset.idx, 10), 1);
          this.renderBreakdownRaid();
          this.refreshBreakdownAnalytics();
        });
      });
    },

    renderBreakdownSignoffs() {
      const container = document.getElementById('brk-signoffs-container');
      const brk = this.currentBreakdown;
      if (!container || !brk) return;

      if (!brk.signoffs || brk.signoffs.length === 0) {
        container.innerHTML = `<div style="color:var(--text-muted);font-size:12px;">No sign-offs added yet.</div>`;
        return;
      }

      container.innerHTML = `
        <div class="table-responsive">
          <table class="table-custom">
            <thead>
              <tr>
                <th>Role</th>
                <th>Name</th>
                <th style="width: 120px;">Status</th>
                <th style="width: 140px;">Date</th>
                <th style="width: 44px;"></th>
              </tr>
            </thead>
            <tbody>
              ${brk.signoffs.map((sf, i) => `
                <tr>
                  <td><input type="text" class="form-control form-control-sm brk-sf-field" data-idx="${i}" data-field="role" value="${this.escapeHtml(sf.role || '')}" placeholder="e.g. Data Owner"></td>
                  <td><input type="text" class="form-control form-control-sm brk-sf-field" data-idx="${i}" data-field="name" value="${this.escapeHtml(sf.name || '')}" placeholder="Full name / username"></td>
                  <td>
                    <select class="form-control form-control-sm brk-sf-field" data-idx="${i}" data-field="status">
                      ${['Pending', 'Approved', 'Changes Requested'].map(s => `<option value="${s}" ${sf.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                    </select>
                  </td>
                  <td><input type="date" class="form-control form-control-sm brk-sf-field" data-idx="${i}" data-field="date" value="${this.escapeHtml(sf.date || '')}"></td>
                  <td><button type="button" class="brk-act-btn brk-act-del btn-brk-del-sf" data-idx="${i}" title="Remove">✕</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;

      container.querySelectorAll('.brk-sf-field').forEach(el => {
        el.addEventListener('input', () => {
          const i = parseInt(el.dataset.idx, 10);
          if (brk.signoffs[i]) brk.signoffs[i][el.dataset.field] = el.value;
        });
        el.addEventListener('change', () => {
          const i = parseInt(el.dataset.idx, 10);
          if (brk.signoffs[i]) brk.signoffs[i][el.dataset.field] = el.value;
        });
      });
      container.querySelectorAll('.btn-brk-del-sf').forEach(btn => {
        btn.addEventListener('click', () => {
          brk.signoffs.splice(parseInt(btn.dataset.idx, 10), 1);
          this.renderBreakdownSignoffs();
        });
      });
    },

    // ====================================================================
    // 10. LOSSLESS EDITABLE PDF EXPORT (jsPDF + AutoTable + Embedded JSON)
    // ====================================================================

    exportBreakdownPdf(rawBrk, options = {}) {
      if (!window.jspdf || !window.jspdf.jsPDF) {
        this.showToast('jsPDF library is not loaded', 'error');
        return null;
      }

      const brk = this.normalizeBreakdown(rawBrk || this.currentBreakdown);
      const preset = this.getBreakdownPresetMeta(brk.mode);
      const { meta, stats, rootGroups } = this.computeBreakdownHierarchy(brk.items);
      const hasBlock = (k) => this.isBreakdownBlockEnabled(brk, k);

      const profile = typeof this.getActiveProfile === 'function' ? this.getActiveProfile() : {};
      const branding = Object.assign({}, (profile && profile.branding) || {}, (this.config && this.config.branding) || {});
      const pdfBrand = typeof this.getPdfBrandingConfig === 'function' ? this.getPdfBrandingConfig() : {};

      // Shared Modern Light SaaS Indigo-Violet Design Tokens (+ Full Cover Controls)
      const primaryRgb = hexToRgbTuple(pdfBrand.accentColor || branding.primaryColor, [91, 92, 230]);      // #5B5CE6
      const secondaryRgb = hexToRgbTuple(pdfBrand.secondaryColor || branding.secondaryColor, [124, 111, 247]); // #7C6FF7
      const accentRgb = hexToRgbTuple(branding.accentColor, [16, 185, 129]);        // #10B981
      const brkCoverBg = hexToRgbTuple(pdfBrand.coverBgColor || '#FFFFFF', [255, 255, 255]);
      const brkCoverText = hexToRgbTuple(pdfBrand.coverTextColor || '#111827', [17, 24, 39]);
      const brkIsDarkCover = (0.299 * brkCoverBg[0] + 0.587 * brkCoverBg[1] + 0.114 * brkCoverBg[2]) < 128;
      const brkFont = (['helvetica', 'times', 'courier'].includes(pdfBrand.fontFamily) ? pdfBrand.fontFamily : 'helvetica');
      const brkLayout = pdfBrand.coverLayout || 'executive';
      const brkBorder = pdfBrand.borderStyle || 'none';
      const brkEffectiveWm = typeof this.getEffectivePdfWatermark === 'function'
        ? this.getEffectivePdfWatermark(pdfBrand)
        : (pdfBrand.watermarkCustom || pdfBrand.watermark || '');
      const brkEffectiveDate = typeof this.getEffectivePdfCoverDate === 'function'
        ? this.getEffectivePdfCoverDate(pdfBrand, new Date().toISOString().slice(0, 10))
        : new Date().toISOString().slice(0, 10);
      const brkTitleSize = pdfBrand.titleScale === 'xl' ? 24 : (pdfBrand.titleScale === 'large' ? 20 : 17);
      const brkLogoMaxH = pdfBrand.logoSize === 'lg' ? 38 : (pdfBrand.logoSize === 'sm' ? 20 : 28);
      const brkHasCustomLogo = Boolean(pdfBrand.logoDataUrl && pdfBrand.logoDataUrl.startsWith('data:image/'));
      const deepNavyHeader = [47, 46, 97];      // #2F2E61
      const lavenderBg = [238, 240, 254];       // #EEF0FE
      const lavenderSoft = [224, 227, 252];     // #E0E3FC
      const lavenderTrack = [232, 235, 252];    // #E8EBFC
      const cardBg = [248, 249, 253];           // #F8F9FD
      const borderLight = [229, 231, 235];      // #E5E7EB
      const inkDark = [17, 24, 39];             // #111827
      const inkBody = [51, 65, 85];             // #334155
      const inkMuted = [100, 116, 139];         // #64748B
      const codeBg = [30, 41, 59];              // #1E293B
      const codeText = [226, 232, 240];         // #E2E8F0

      const getStatusPillColors = (statusStr) => {
        const s = String(statusStr || '').toLowerCase();
        if (s.includes('approv') || s.includes('done') || s.includes('final') || s.includes('pass') || s.includes('complete')) {
          return { bg: [236, 253, 245], fg: [4, 120, 87], dot: [16, 185, 129] };
        }
        if (s.includes('reject') || s.includes('block') || s.includes('fail') || s.includes('critical')) {
          return { bg: [254, 226, 226], fg: [185, 28, 28], dot: [220, 38, 38] };
        }
        if (s.includes('pend') || s.includes('review') || s.includes('draft') || s.includes('high') || s.includes('warn')) {
          return { bg: [254, 243, 199], fg: [180, 83, 9], dot: [217, 119, 6] };
        }
        return { bg: [224, 237, 255], fg: [37, 99, 235], dot: [59, 130, 246] };
      };

      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 34;
      const contentWidth = pageWidth - margin * 2;
      const footerSafeY = pageHeight - 40;

      // Embed lossless UTF-8 Base64 JSON payload inside PDF metadata
      const cleanPayload = JSON.parse(JSON.stringify(brk));
      delete cleanPayload._originalId;
      const b64Payload = utf8ToBase64(JSON.stringify(cleanPayload));

      if (typeof pdf.setProperties === 'function') {
        const subjectPayload = (options && options.unifiedDoc && typeof this.encodeUnifiedDocPdfPayload === 'function')
          ? this.encodeUnifiedDocPdfPayload(options.unifiedDoc)
          : `${BRK_PDF_MARKER}${b64Payload}`;
        pdf.setProperties({
          title: brk.title || 'Breakdown Report',
          subject: subjectPayload,
          author: brk.owner || 'Data Workspace Documenter',
          keywords: (options && options.unifiedDoc) ? 'DQD_UNIFIED_DOC_V2' : BRK_PDF_KEYWORD,
          creator: 'Data Workspace Documenter - Unified Studio'
        });
      }

      // ---- Pure Vector Mini-Icon Helpers (100% WinAnsi safe) ----
      const drawBrandLogoBars = (x, y) => {
        pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.roundedRect(x, y + 10, 5.2, 13, 2, 2, 'F');
        pdf.setFillColor(secondaryRgb[0], secondaryRgb[1], secondaryRgb[2]);
        pdf.roundedRect(x + 7.2, y + 2, 5.2, 21, 2, 2, 'F');
        pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.roundedRect(x + 14.4, y + 6, 5.2, 17, 2, 2, 'F');
      };

      const drawDocIcon = (x, y, s, color) => {
        pdf.setDrawColor(color[0], color[1], color[2]);
        pdf.setLineWidth(1.1);
        const w = s * 0.78;
        const ox = x + (s - w) / 2;
        pdf.roundedRect(ox, y, w, s, 1.5, 1.5, 'S');
        pdf.line(ox + w * 0.22, y + s * 0.34, ox + w * 0.78, y + s * 0.34);
        pdf.line(ox + w * 0.22, y + s * 0.56, ox + w * 0.78, y + s * 0.56);
        pdf.line(ox + w * 0.22, y + s * 0.76, ox + w * 0.56, y + s * 0.76);
      };

      const drawCubeIcon = (x, y, s, color) => {
        const cx = x + s / 2;
        const cy = y + s / 2;
        const r = s * 0.44;
        pdf.setDrawColor(color[0], color[1], color[2]);
        pdf.setLineWidth(1.1);
        const pts = [];
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI / 180) * (60 * i - 30);
          pts.push([cx + r * Math.cos(ang), cy + r * Math.sin(ang)]);
        }
        for (let i = 0; i < 6; i++) {
          const p1 = pts[i], p2 = pts[(i + 1) % 6];
          pdf.line(p1[0], p1[1], p2[0], p2[1]);
        }
        pdf.line(cx, cy, pts[1][0], pts[1][1]);
        pdf.line(cx, cy, pts[3][0], pts[3][1]);
        pdf.line(cx, cy, pts[5][0], pts[5][1]);
      };

      const drawLayersIcon = (x, y, s, color) => {
        const cx = x + s / 2;
        const cy = y + s / 2;
        const hw = s * 0.44;
        const hh = s * 0.22;
        pdf.setDrawColor(color[0], color[1], color[2]);
        pdf.setLineWidth(1.1);
        // Top diamond
        pdf.line(cx, cy - hh * 1.35, cx + hw, cy - hh * 0.45);
        pdf.line(cx + hw, cy - hh * 0.45, cx, cy + hh * 0.45);
        pdf.line(cx, cy + hh * 0.45, cx - hw, cy - hh * 0.45);
        pdf.line(cx - hw, cy - hh * 0.45, cx, cy - hh * 1.35);
        // Bottom chevron
        pdf.line(cx - hw, cy + hh * 0.35, cx, cy + hh * 1.25);
        pdf.line(cx, cy + hh * 1.25, cx + hw, cy + hh * 0.35);
      };

      const drawBoltIcon = (x, y, s, color) => {
        const cx = x + s / 2;
        pdf.setFillColor(color[0], color[1], color[2]);
        pdf.triangle(cx + s * 0.14, y + s * 0.05, cx - s * 0.26, y + s * 0.56, cx + s * 0.08, y + s * 0.56, 'F');
        pdf.triangle(cx - s * 0.12, y + s * 0.95, cx + s * 0.28, y + s * 0.44, cx - s * 0.06, y + s * 0.44, 'F');
      };

      const drawCalIcon = (x, y, s, color) => {
        pdf.setDrawColor(color[0], color[1], color[2]);
        pdf.setLineWidth(1.05);
        pdf.roundedRect(x + s * 0.08, y + s * 0.16, s * 0.84, s * 0.76, 1.4, 1.4, 'S');
        pdf.line(x + s * 0.08, y + s * 0.4, x + s * 0.92, y + s * 0.4);
        pdf.line(x + s * 0.32, y + s * 0.05, x + s * 0.32, y + s * 0.24);
        pdf.line(x + s * 0.68, y + s * 0.05, x + s * 0.68, y + s * 0.24);
      };

      const drawBulbIcon = (x, y, s, color) => {
        const cx = x + s / 2;
        pdf.setDrawColor(color[0], color[1], color[2]);
        pdf.setLineWidth(1.1);
        pdf.circle(cx, y + s * 0.38, s * 0.3, 'S');
        pdf.line(cx - s * 0.14, y + s * 0.76, cx + s * 0.14, y + s * 0.76);
        pdf.line(cx - s * 0.1, y + s * 0.9, cx + s * 0.1, y + s * 0.9);
      };

      const drawChartIcon = (x, y, s, color) => {
        pdf.setDrawColor(color[0], color[1], color[2]);
        pdf.setLineWidth(1.1);
        pdf.line(x + 1, y + s - 1, x + s - 1, y + s - 1);
        pdf.line(x + 1, y + 1, x + 1, y + s - 1);
        pdf.line(x + 3, y + s * 0.65, x + s * 0.45, y + s * 0.4);
        pdf.line(x + s * 0.45, y + s * 0.4, x + s * 0.68, y + s * 0.58);
        pdf.line(x + s * 0.68, y + s * 0.58, x + s - 1.5, y + s * 0.22);
      };

      const drawListIcon = (x, y, s, color) => {
        pdf.setFillColor(color[0], color[1], color[2]);
        pdf.setDrawColor(color[0], color[1], color[2]);
        pdf.setLineWidth(1.1);
        [0.22, 0.52, 0.82].forEach(f => {
          pdf.circle(x + s * 0.14, y + s * f, 0.9, 'F');
          pdf.line(x + s * 0.34, y + s * f, x + s * 0.95, y + s * f);
        });
      };

      const drawDbIcon = (x, y, s, color) => {
        const cx = x + s / 2;
        pdf.setDrawColor(color[0], color[1], color[2]);
        pdf.setLineWidth(1.0);
        pdf.ellipse(cx, y + s * 0.2, s * 0.38, s * 0.15, 'S');
        pdf.line(cx - s * 0.38, y + s * 0.2, cx - s * 0.38, y + s * 0.8);
        pdf.line(cx + s * 0.38, y + s * 0.2, cx + s * 0.38, y + s * 0.8);
        pdf.ellipse(cx, y + s * 0.5, s * 0.38, s * 0.14, 'S');
        pdf.ellipse(cx, y + s * 0.8, s * 0.38, s * 0.14, 'S');
      };

      const drawAlertIcon = (x, y, s, color) => {
        pdf.setDrawColor(color[0], color[1], color[2]);
        pdf.setLineWidth(1.1);
        pdf.triangle(x + s / 2, y + 1, x + s - 1, y + s - 1, x + 1, y + s - 1, 'S');
        pdf.line(x + s / 2, y + s * 0.4, x + s / 2, y + s * 0.68);
        pdf.setFillColor(color[0], color[1], color[2]);
        pdf.circle(x + s / 2, y + s * 0.82, 0.7, 'F');
      };

      const drawNotesIcon = (x, y, s, color) => {
        pdf.setDrawColor(color[0], color[1], color[2]);
        pdf.setLineWidth(1.05);
        pdf.roundedRect(x + 1, y + 1, s - 2, s * 0.72, 1.8, 1.8, 'S');
        pdf.line(x + 3.5, y + s * 0.32, x + s - 3.5, y + s * 0.32);
        pdf.line(x + 3.5, y + s * 0.54, x + s * 0.7, y + s * 0.54);
        pdf.line(x + s * 0.28, y + s * 0.82, x + s * 0.18, y + s * 0.96);
      };

      const drawUsersIcon = (x, y, s, color) => {
        pdf.setDrawColor(color[0], color[1], color[2]);
        pdf.setLineWidth(1.05);
        pdf.circle(x + s * 0.36, y + s * 0.32, s * 0.18, 'S');
        pdf.ellipse(x + s * 0.36, y + s * 0.82, s * 0.28, s * 0.16, 'S');
        pdf.circle(x + s * 0.72, y + s * 0.38, s * 0.13, 'S');
        pdf.line(x + s * 0.62, y + s * 0.64, x + s * 0.92, y + s * 0.76);
      };

      const drawInfoIcon = (x, y, r, color) => {
        pdf.setDrawColor(color[0], color[1], color[2]);
        pdf.setLineWidth(0.75);
        pdf.circle(x, y, r, 'S');
        pdf.setFillColor(color[0], color[1], color[2]);
        pdf.circle(x, y - r * 0.42, 0.55, 'F');
        pdf.line(x, y - r * 0.1, x, y + r * 0.5);
      };

      const drawSectionIcon = (type, x, y, s, color) => {
        if (type === 'chart') drawChartIcon(x, y, s, color);
        else if (type === 'list') drawListIcon(x, y, s, color);
        else if (type === 'db') drawDbIcon(x, y, s, color);
        else if (type === 'alert') drawAlertIcon(x, y, s, color);
        else if (type === 'notes') drawNotesIcon(x, y, s, color);
        else if (type === 'users') drawUsersIcon(x, y, s, color);
        else drawDocIcon(x, y, s, color);
      };

      const drawPillBadge = (x, y, text, bgRgb, fgRgb, dotRgb, fontSize = 7) => {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(fontSize);
        const tw = pdf.getTextWidth(text);
        const dotSpace = dotRgb ? 9 : 0;
        const padX = 7;
        const w = tw + dotSpace + padX * 2;
        const h = fontSize + 7.5;
        pdf.setFillColor(bgRgb[0], bgRgb[1], bgRgb[2]);
        pdf.roundedRect(x, y, w, h, h / 2, h / 2, 'F');
        if (dotRgb) {
          pdf.setFillColor(dotRgb[0], dotRgb[1], dotRgb[2]);
          pdf.circle(x + padX + 2.2, y + h / 2, 2.2, 'F');
        }
        pdf.setTextColor(fgRgb[0], fgRgb[1], fgRgb[2]);
        pdf.text(text, x + padX + dotSpace, y + h / 2 + fontSize * 0.34);
        return { width: w, height: h };
      };

      const drawDonutRing = (cx, cy, outerR, thickness, ratio, fgRgb, bgRgb) => {
        const steps = 64;
        const midR = outerR - thickness / 2;
        pdf.setDrawColor(bgRgb[0], bgRgb[1], bgRgb[2]);
        pdf.setLineWidth(thickness);
        pdf.circle(cx, cy, midR, 'S');
        const clamped = Math.max(0, Math.min(1, ratio));
        if (clamped > 0.001) {
          pdf.setDrawColor(fgRgb[0], fgRgb[1], fgRgb[2]);
          pdf.setLineWidth(thickness);
          pdf.setLineCap('round');
          const segs = Math.max(2, Math.round(steps * clamped));
          const startAng = -Math.PI / 2;
          const endAng = startAng + Math.PI * 2 * clamped;
          for (let i = 0; i < segs; i++) {
            const a1 = startAng + ((endAng - startAng) * i) / segs;
            const a2 = startAng + ((endAng - startAng) * (i + 1)) / segs;
            pdf.line(cx + midR * Math.cos(a1), cy + midR * Math.sin(a1), cx + midR * Math.cos(a2), cy + midR * Math.sin(a2));
          }
          pdf.setLineCap('butt');
        }
      };

      const drawSectionHeader = (title, iconType = 'doc') => {
        if (y > pageHeight - 96) {
          pdf.addPage();
          y = margin + 12;
        }
        pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.roundedRect(margin, y - 9.5, 3, 13, 1.5, 1.5, 'F');
        drawSectionIcon(iconType, margin + 8, y - 8.5, 11, primaryRgb);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10.5);
        pdf.setTextColor(inkDark[0], inkDark[1], inkDark[2]);
        pdf.text(title, margin + 24, y + 0.8);
        y += 12;
      };

      const ensureSpace = (needed) => {
        if (y + needed > footerSafeY) {
          pdf.addPage();
          y = margin + 12;
        }
      };

      // ================================================================
      // PAGE 1: COVER BACKGROUND, FRAME & HEADER BAR (FULL COVER CONTROL)
      // ================================================================
      const drawBrkLogo = (lx, ly, maxH, maxW) => {
        if (!brkHasCustomLogo) return 0;
        try {
          const fmt = pdfBrand.logoDataUrl.includes('image/jpeg') ? 'JPEG' : 'PNG';
          let props = null;
          try { props = pdf.getImageProperties(pdfBrand.logoDataUrl); } catch (_) {}
          const aspect = (props && props.width > 0) ? (props.height / props.width) : 1;
          let h = maxH;
          let w = h / (aspect || 1);
          if (maxW && w > maxW) { w = maxW; h = w * aspect; }
          pdf.addImage(pdfBrand.logoDataUrl, fmt, lx, ly + (maxH - h) / 2, w, h);
          return w;
        } catch (_) { return 0; }
      };

      const brkIsBoldBanner = brkLayout === 'bold-banner';
      const brkIsSplitHero = brkLayout === 'split-hero';
      const brkBgIsNonWhite = (brkCoverBg[0] !== 255 || brkCoverBg[1] !== 255 || brkCoverBg[2] !== 255);
      if (brkBgIsNonWhite) {
        pdf.setFillColor(brkCoverBg[0], brkCoverBg[1], brkCoverBg[2]);
        pdf.rect(0, 0, pageWidth, pageHeight, 'F');
      }
      if (pdfBrand.coverBgImageDataUrl && typeof pdfBrand.coverBgImageDataUrl === 'string' && pdfBrand.coverBgImageDataUrl.startsWith('data:image/')) {
        try {
          const bgFmt = pdfBrand.coverBgImageDataUrl.includes('image/jpeg') ? 'JPEG' : 'PNG';
          const op = Math.max(0.04, Math.min(0.85, Number(pdfBrand.coverBgOpacity) || 0.16));
          pdf.saveGraphicsState();
          if (typeof pdf.GState === 'function' && typeof pdf.setGState === 'function') {
            pdf.setGState(new pdf.GState({ opacity: op }));
          }
          pdf.addImage(pdfBrand.coverBgImageDataUrl, bgFmt, 0, 0, pageWidth, pageHeight);
          pdf.restoreGraphicsState();
        } catch (_) { try { pdf.restoreGraphicsState(); } catch (__) {} }
      }
      if (brkBorder === 'top-bar') {
        pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.rect(0, 0, pageWidth, 8, 'F');
        pdf.setFillColor(secondaryRgb[0], secondaryRgb[1], secondaryRgb[2]);
        pdf.rect(pageWidth * 0.62, 0, pageWidth * 0.38, 8, 'F');
      } else if (brkBorder === 'left-bar') {
        pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.rect(0, 0, 10, pageHeight, 'F');
      } else if (brkBorder === 'full-frame') {
        pdf.setDrawColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.setLineWidth(2);
        pdf.roundedRect(14, 14, pageWidth - 28, pageHeight - 28, 6, 6, 'S');
      } else if (brkBorder === 'corner-accent') {
        pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.triangle(pageWidth - 95, 0, pageWidth, 0, pageWidth, 95, 'F');
        pdf.setFillColor(secondaryRgb[0], secondaryRgb[1], secondaryRgb[2]);
        pdf.triangle(0, pageHeight - 95, 0, pageHeight, 95, pageHeight, 'F');
      } else if (brkLayout === 'minimal') {
        pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.rect(0, 0, 9, pageHeight, 'F');
      }

      const brkBannerH = brkIsBoldBanner ? (168 + (pdfBrand.coverSubtitleOverride ? 16 : 0)) : 0;
      if (brkIsBoldBanner) {
        pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.rect(0, 0, pageWidth, brkBannerH, 'F');
        pdf.setFillColor(secondaryRgb[0], secondaryRgb[1], secondaryRgb[2]);
        pdf.rect(0, brkBannerH - 5, pageWidth, 5, 'F');
      }
      if (brkIsSplitHero) {
        pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.rect(0, 0, 26, pageHeight, 'F');
        pdf.setFillColor(secondaryRgb[0], secondaryRgb[1], secondaryRgb[2]);
        pdf.rect(22, 0, 4, pageHeight, 'F');
      }

      const wsName = pdfBrand.headerBrand || profile.name || 'Data Workspace Hub';
      const wsSub = pdfBrand.headerSubtitle || profile.subtitle || 'Analytics Command Center';
      const brkHdrInk = brkIsBoldBanner ? [255, 255, 255] : (brkIsDarkCover ? brkCoverText : inkDark);
      const brkHdrMuted = brkIsBoldBanner ? [226, 232, 240] : (brkIsDarkCover ? [148, 163, 184] : inkMuted);
      const brkLeft = brkIsSplitHero ? margin + 12 : margin;

      let y = 70;
      if (brkLayout === 'centered-minimal') {
        // Centered Clean cover: ONLY Logo + Header/Title + Accent Rule + Description centered on Page 1
        const cLogoH = pdfBrand.logoSize === 'lg' ? 64 : (pdfBrand.logoSize === 'sm' ? 34 : 48);
        const cTitleStr = pdfBrand.coverTitleOverride || brk.title || 'Untitled Breakdown';
        const cTitleSz = Math.max(22, brkTitleSize + 3);
        const cDescStr = pdfBrand.coverSubtitleOverride || brk.summary || '';

        pdf.setFont(brkFont, 'bold');
        pdf.setFontSize(cTitleSz);
        const cTitleLines = pdf.splitTextToSize(cTitleStr, contentWidth * 0.84).slice(0, 3);
        const cTitleLineH = cTitleSz + 5;
        const cTitleBlockH = cTitleLines.length * cTitleLineH;

        pdf.setFont(brkFont, 'normal');
        pdf.setFontSize(10.5);
        const cDescLines = cDescStr ? pdf.splitTextToSize(cDescStr, contentWidth * 0.76).slice(0, 6) : [];
        const cDescLineH = 15;
        const cDescBlockH = cDescLines.length > 0 ? (18 + cDescLines.length * cDescLineH) : 0;

        const cLogoPos = pdfBrand.logoPosition || 'hero';
        const cTopLogoH = pdfBrand.logoSize === 'lg' ? 42 : (pdfBrand.logoSize === 'sm' ? 22 : 30);
        const measureBrkLogoW = (maxH, maxW) => {
          if (!brkHasCustomLogo) return 20;
          try {
            const p = pdf.getImageProperties(pdfBrand.logoDataUrl);
            if (p && p.width > 0 && p.height > 0) return Math.min(maxW || 240, maxH * (p.width / p.height));
          } catch (_) {}
          return maxH;
        };
        const totalBlockH = (cLogoPos === 'hero' ? (cLogoH + 22) : 0) + cTitleBlockH + 16 + 3 + cDescBlockH;
        let cy = Math.max(margin + (cLogoPos === 'hero' ? 24 : cTopLogoH + 34), (pageHeight - totalBlockH) / 2);

        if (cLogoPos !== 'hero') {
          const cTopW = measureBrkLogoW(cTopLogoH, 160);
          const tx = cLogoPos === 'top-right'
            ? (pageWidth - margin - cTopW)
            : (cLogoPos === 'top-center' ? (pageWidth - cTopW) / 2 : margin);
          if (brkHasCustomLogo) {
            drawBrkLogo(tx, margin, cTopLogoH, 160);
          } else {
            drawBrandLogoBars(tx, margin);
          }
        } else {
          if (brkHasCustomLogo) {
            const lw = measureBrkLogoW(cLogoH, 240);
            drawBrkLogo((pageWidth - lw) / 2, cy, cLogoH, 240);
          } else {
            drawBrandLogoBars(pageWidth / 2 - 10, cy + Math.max(0, (cLogoH - 24) / 2));
          }
          cy += cLogoH + 22;
        }

        pdf.setFont(brkFont, 'bold');
        pdf.setFontSize(cTitleSz);
        const cInk = brkIsDarkCover ? brkCoverText : inkDark;
        pdf.setTextColor(cInk[0], cInk[1], cInk[2]);
        cTitleLines.forEach((line, li) => {
          pdf.text(line, pageWidth / 2, cy + Math.round(cTitleSz * 0.85) + li * cTitleLineH, { align: 'center' });
        });
        cy += cTitleBlockH + 16;

        pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.roundedRect((pageWidth - 64) / 2, cy, 64, 3, 1.5, 1.5, 'F');
        cy += 3;

        if (cDescLines.length > 0) {
          cy += 18;
          pdf.setFont(brkFont, 'normal');
          pdf.setFontSize(10.5);
          const dInk = brkIsDarkCover ? [203, 213, 225] : inkMuted;
          pdf.setTextColor(dInk[0], dInk[1], dInk[2]);
          cDescLines.forEach((line, di) => {
            pdf.text(line, pageWidth / 2, cy + 10 + di * cDescLineH, { align: 'center' });
          });
        }

        pdf.addPage();
        y = margin + 18;
      } else {
      if (pdfBrand.showTopHeaderBar !== false) {
        const bLogoPos = pdfBrand.logoPosition || 'top-left';
        const measureHdrLogoW = (maxH, maxW) => {
          if (!brkHasCustomLogo) return 22;
          try {
            const p = pdf.getImageProperties(pdfBrand.logoDataUrl);
            if (p && p.width > 0 && p.height > 0) return Math.min(maxW || 120, maxH * (p.width / p.height));
          } catch (_) {}
          return maxH;
        };

        if (bLogoPos === 'top-center') {
          if (brkHasCustomLogo) {
            const lw = measureHdrLogoW(brkLogoMaxH, 120);
            drawBrkLogo((pageWidth - lw) / 2, 12, brkLogoMaxH, 120);
          } else {
            drawBrandLogoBars(pageWidth / 2 - 10, 14);
          }
          pdf.setFont(brkFont, 'bold');
          pdf.setFontSize(10.5);
          pdf.setTextColor(brkHdrInk[0], brkHdrInk[1], brkHdrInk[2]);
          pdf.text(wsName, pageWidth / 2, 18 + brkLogoMaxH + 10, { align: 'center' });
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(6.8);
          pdf.setTextColor(brkHdrMuted[0], brkHdrMuted[1], brkHdrMuted[2]);
          pdf.text(wsSub, pageWidth / 2, 18 + brkLogoMaxH + 19, { align: 'center' });
          const hdrLineY = 18 + brkLogoMaxH + 26;
          pdf.setDrawColor(brkIsBoldBanner ? 255 : (brkIsDarkCover ? 51 : 238), brkIsBoldBanner ? 255 : (brkIsDarkCover ? 65 : 240), brkIsBoldBanner ? 255 : (brkIsDarkCover ? 85 : 246));
          pdf.setLineWidth(0.8);
          pdf.line(brkLeft, hdrLineY, pageWidth - margin, hdrLineY);
          y = hdrLineY + 16;
        } else {
          let bx = brkLeft;
          if (bLogoPos === 'top-left') {
            if (brkHasCustomLogo) {
              const lw = drawBrkLogo(brkLeft, 16, brkLogoMaxH, 84);
              bx = brkLeft + Math.max(24, lw + 8);
            } else {
              drawBrandLogoBars(brkLeft, 20);
              bx = brkLeft + 26;
            }
          }

          pdf.setFont(brkFont, 'bold');
          pdf.setFontSize(10.5);
          pdf.setTextColor(brkHdrInk[0], brkHdrInk[1], brkHdrInk[2]);
          pdf.text(pdf.splitTextToSize(wsName, 120)[0] || wsName, bx, 31);
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(6.8);
          pdf.setTextColor(brkHdrMuted[0], brkHdrMuted[1], brkHdrMuted[2]);
          pdf.text(pdf.splitTextToSize(wsSub, 120)[0] || wsSub, bx, 40.5);

          let rightEdge = pageWidth - margin;
          if (bLogoPos === 'top-right') {
            if (brkHasCustomLogo) {
              const lw = measureHdrLogoW(brkLogoMaxH, 84);
              drawBrkLogo(rightEdge - lw, 16, brkLogoMaxH, 84);
              rightEdge -= (lw + 10);
            } else {
              drawBrandLogoBars(rightEdge - 22, 20);
              rightEdge -= 30;
            }
          }
          const rightBadgeText = pdfBrand.classificationBadge
            ? pdfBrand.classificationBadge.toUpperCase()
            : (hasBlock('analytics') ? `v${brk.version || '1.0'}  |  ${stats.totalItems} items` : `v${brk.version || '1.0'}  |  ${brk.status || 'Active'}`);
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(7.2);
          const rbW = pdf.getTextWidth(rightBadgeText) + 23;
          drawPillBadge(rightEdge - rbW, 25, rightBadgeText, brkIsBoldBanner ? [255, 255, 255] : [236, 253, 245], brkIsBoldBanner ? primaryRgb : [4, 120, 87], brkIsBoldBanner ? null : [16, 185, 129], 7.2);

          const hdrLineY = Math.max(54, 18 + (bLogoPos === 'top-left' || bLogoPos === 'top-right' ? brkLogoMaxH : 28) + 8);
          pdf.setDrawColor(brkIsBoldBanner ? 255 : (brkIsDarkCover ? 51 : 238), brkIsBoldBanner ? 255 : (brkIsDarkCover ? 65 : 240), brkIsBoldBanner ? 255 : (brkIsDarkCover ? 85 : 246));
          pdf.setLineWidth(0.8);
          pdf.line(brkLeft, hdrLineY, pageWidth - margin, hdrLineY);
          y = hdrLineY + 16;
        }
      } else {
        y = 36;
      }

      // ================================================================
      // DOCUMENT HERO TITLE ROW
      // ================================================================
      const isBrkCenter = pdfBrand.titleAlign === 'center';
      const showBrkIcon = pdfBrand.showHeroIcon !== false && !brkIsBoldBanner && !isBrkCenter && pdfBrand.logoPosition !== 'hero';
      const tileS = 38;
      if (pdfBrand.logoPosition === 'hero' && brkHasCustomLogo) {
        drawBrkLogo(isBrkCenter ? (pageWidth / 2 - 44) : brkLeft, y, brkLogoMaxH, 96);
        y += brkLogoMaxH + 10;
      }
      if (showBrkIcon) {
        pdf.setFillColor(lavenderBg[0], lavenderBg[1], lavenderBg[2]);
        pdf.roundedRect(brkLeft, y, tileS, tileS, 8, 8, 'F');
        drawDocIcon(brkLeft + 10, y + 9, 20, primaryRgb);
      }

      const titleX = isBrkCenter ? (pageWidth / 2) : (showBrkIcon ? brkLeft + tileS + 12 : brkLeft);
      const titleMaxW = showBrkIcon ? (contentWidth - tileS - 18) : (contentWidth - (brkIsSplitHero ? 12 : 0));
      let ty = y;
      if (pdfBrand.coverKicker) {
        pdf.setFont(brkFont, 'bold');
        pdf.setFontSize(7.8);
        pdf.setTextColor(brkIsBoldBanner ? 226 : primaryRgb[0], brkIsBoldBanner ? 232 : primaryRgb[1], brkIsBoldBanner ? 240 : primaryRgb[2]);
        pdf.text(pdfBrand.coverKicker.toUpperCase(), titleX, ty + 8, isBrkCenter ? { align: 'center' } : undefined);
        ty += 13;
      }

      pdf.setFont(brkFont, 'bold');
      pdf.setFontSize(brkTitleSize);
      pdf.setTextColor(brkHdrInk[0], brkHdrInk[1], brkHdrInk[2]);
      const brkTitleStr = pdfBrand.coverTitleOverride || brk.title || 'Untitled Breakdown';
      const titleLines = pdf.splitTextToSize(brkTitleStr, titleMaxW).slice(0, 2);
      titleLines.forEach((tl, li) => {
        pdf.text(tl, titleX, ty + Math.round(brkTitleSize * 0.85) + li * (brkTitleSize + 2), isBrkCenter ? { align: 'center' } : undefined);
      });
      ty += titleLines.length * (brkTitleSize + 2) + 4;

      if (pdfBrand.coverSubtitleOverride) {
        pdf.setFont(brkFont, 'normal');
        pdf.setFontSize(9);
        pdf.setTextColor(brkHdrMuted[0], brkHdrMuted[1], brkHdrMuted[2]);
        const sLines = pdf.splitTextToSize(pdfBrand.coverSubtitleOverride, titleMaxW).slice(0, 2);
        sLines.forEach((sl, si) => pdf.text(sl, titleX, ty + 8 + si * 11, isBrkCenter ? { align: 'center' } : undefined));
        ty += sLines.length * 11 + 4;
      }

      // Inline Metadata Row with status pill (respects showStatusPills)
      let metaY = ty + 6;
      if (pdfBrand.showStatusPills !== false) {
        let mx = isBrkCenter ? Math.max(brkLeft, pageWidth / 2 - 125) : titleX;
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.2);
        pdf.setTextColor(brkHdrMuted[0], brkHdrMuted[1], brkHdrMuted[2]);

        const idTxt = `ID: ${brk.id}`;
        pdf.text(idTxt, mx, metaY);
        mx += pdf.getTextWidth(idTxt) + 7;
        pdf.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
        pdf.setLineWidth(0.7);
        pdf.line(mx, metaY - 6, mx, metaY + 2);
        mx += 7;

        const verTxt = `Version: v${brk.version || '1.0'}`;
        pdf.text(verTxt, mx, metaY);
        mx += pdf.getTextWidth(verTxt) + 7;
        pdf.line(mx, metaY - 6, mx, metaY + 2);
        mx += 7;

        const stColors = getStatusPillColors(brk.status || 'In Progress');
        const stPill = drawPillBadge(mx, metaY - 8.5, brk.status || 'In Progress', stColors.bg, stColors.fg, stColors.dot, 6.6);
        mx += stPill.width + 7;
        pdf.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
        pdf.line(mx, metaY - 6, mx, metaY + 2);
        mx += 7;

        const ownTxt = `Owner: ${pdfBrand.preparedByOverride || brk.owner || 'Unassigned'}`;
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.2);
        pdf.setTextColor(brkHdrMuted[0], brkHdrMuted[1], brkHdrMuted[2]);
        pdf.text(pdf.splitTextToSize(ownTxt, 110)[0] || ownTxt, mx, metaY);
        mx += Math.min(110, pdf.getTextWidth(ownTxt)) + 7;

        if (brkEffectiveDate && mx + 56 < pageWidth - margin) {
          pdf.line(mx, metaY - 6, mx, metaY + 2);
          mx += 7;
          pdf.text(brkEffectiveDate, mx, metaY);
        }
        metaY += 8;
      }

      if (pdfBrand.preparedFor) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7.5);
        pdf.setTextColor(brkHdrMuted[0], brkHdrMuted[1], brkHdrMuted[2]);
        pdf.text(`Prepared for: ${pdfBrand.preparedFor}`, titleX, metaY + 6, isBrkCenter ? { align: 'center' } : undefined);
        metaY += 14;
      }

      y = brkIsBoldBanner ? (brkBannerH + 16) : (Math.max(y + (showBrkIcon ? tileS : 0), metaY) + 14);
      }

      // ================================================================
      // KPI CARDS ROW (ONLY WHEN OPTIONAL ANALYTICS BLOCK IS ON)
      // ================================================================
      if (hasBlock('analytics')) {
        const kpiGap = 9;
        const kpiW = (contentWidth - kpiGap * 3) / 4;
        const kpiH = 50;
        const kpis = [
          {
            label: 'Total Items', val: String(stats.totalItems), sub: `${stats.rootCount} sections / ${stats.subitemCount} sub-items`,
            tileBg: [238, 240, 254], iconColor: primaryRgb, icon: 'cube'
          },
          {
            label: 'Root Sections', val: String(stats.rootCount), sub: 'Top-level groups',
            tileBg: [224, 242, 254], iconColor: [14, 165, 233], icon: 'layers'
          },
          {
            label: 'Action Types', val: String(stats.uniqueActionTypes), sub: 'Distinct categories',
            tileBg: [220, 252, 231], iconColor: [16, 185, 129], icon: 'bolt'
          },
          {
            label: 'With Action Date', val: String(stats.withDateCount), sub: `${brk.risks.length} RAID entries`,
            tileBg: [254, 243, 199], iconColor: [217, 119, 6], icon: 'cal'
          }
        ];

        kpis.forEach((k, i) => {
          const kx = margin + i * (kpiW + kpiGap);
          pdf.setFillColor(255, 255, 255);
          pdf.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
          pdf.setLineWidth(0.75);
          pdf.roundedRect(kx, y, kpiW, kpiH, 8, 8, 'FD');

          // Left pastel icon tile
          pdf.setFillColor(k.tileBg[0], k.tileBg[1], k.tileBg[2]);
          pdf.roundedRect(kx + 8, y + 11, 27, 27, 6, 6, 'F');
          if (k.icon === 'cube') drawCubeIcon(kx + 14.5, y + 17.5, 14, k.iconColor);
          else if (k.icon === 'layers') drawLayersIcon(kx + 14.5, y + 17.5, 14, k.iconColor);
          else if (k.icon === 'bolt') drawBoltIcon(kx + 14.5, y + 17.5, 14, k.iconColor);
          else drawCalIcon(kx + 14.5, y + 17.5, 14, k.iconColor);

          const tx = kx + 42;
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(6.6);
          pdf.setTextColor(inkMuted[0], inkMuted[1], inkMuted[2]);
          pdf.text(k.label, tx, y + 15);
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(13.5);
          pdf.setTextColor(inkDark[0], inkDark[1], inkDark[2]);
          pdf.text(k.val, tx, y + 30);
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(5.9);
          pdf.setTextColor(inkMuted[0], inkMuted[1], inkMuted[2]);
          pdf.text(pdf.splitTextToSize(k.sub, kpiW - 46)[0] || k.sub, tx, y + 40.5);
        });
        y += kpiH + 20;
      }

      // ================================================================
      // EXECUTIVE SUMMARY & SCOPE (Soft Lavender Banner)
      // ================================================================
      if (hasBlock('summary') && (brk.summary || brk.domain)) {
        drawSectionHeader('Executive Summary & Scope', 'doc');
        const sumText = [brk.domain ? `Domain: ${brk.domain}` : '', brk.summary || ''].filter(Boolean).join('\n');
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8.2);
        const lines = pdf.splitTextToSize(sumText, contentWidth - 52);
        const boxH = Math.max(40, lines.length * 12 + 18);
        ensureSpace(boxH + 16);

        pdf.setFillColor(lavenderBg[0], lavenderBg[1], lavenderBg[2]);
        pdf.roundedRect(margin, y, contentWidth, boxH, 8, 8, 'F');
        // Subtle right-side decorative pill strictly inside banner bounds
        pdf.setFillColor(lavenderSoft[0], lavenderSoft[1], lavenderSoft[2]);
        pdf.roundedRect(margin + contentWidth - 92, y + 6, 84, boxH - 12, 8, 8, 'F');
        pdf.setFillColor(lavenderBg[0], lavenderBg[1], lavenderBg[2]);
        pdf.roundedRect(margin, y, contentWidth - 62, boxH, 8, 8, 'F');

        drawBulbIcon(margin + 13, y + (boxH - 15) / 2, 15, primaryRgb);
        pdf.setTextColor(inkBody[0], inkBody[1], inkBody[2]);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8.2);
        pdf.text(lines, margin + 36, y + 17);
        y += boxH + 20;
      }

      // ================================================================
      // VISUAL PROGRESS & ROLLUP CHART (Pure Vector Card, Analytics ON)
      // ================================================================
      if (hasBlock('analytics')) {
        drawSectionHeader('Visual Progress & Rollup Chart', 'chart');
        const visibleGroups = (rootGroups || []).slice(0, 5);
        const extraGroups = Math.max(0, (rootGroups || []).length - visibleGroups.length);
        const chartCardH = Math.max(82, 24 + visibleGroups.length * 26 + (extraGroups > 0 ? 12 : 0));
        ensureSpace(chartCardH + 16);

        pdf.setFillColor(255, 255, 255);
        pdf.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
        pdf.setLineWidth(0.75);
        pdf.roundedRect(margin, y, contentWidth, chartCardH, 8, 8, 'FD');

        // Left Column: Vector Donut Ring + Legend
        const leftW = contentWidth * 0.34;
        const donutCx = margin + 46;
        const donutCy = y + chartCardH / 2;
        const totalItemsSafe = Math.max(1, stats.totalItems);
        const rootShare = stats.totalItems > 0 ? (stats.subitemCount / totalItemsSafe) : 0;
        drawDonutRing(donutCx, donutCy, 27, 6.5, stats.totalItems > 0 ? Math.max(0.08, rootShare) : 0, primaryRgb, lavenderSoft);

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(12);
        pdf.setTextColor(inkDark[0], inkDark[1], inkDark[2]);
        const ctrVal = String(stats.totalItems);
        pdf.text(ctrVal, donutCx, donutCy + 2, { align: 'center' });
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(5.8);
        pdf.setTextColor(inkMuted[0], inkMuted[1], inkMuted[2]);
        pdf.text('Total Items', donutCx, donutCy + 10.5, { align: 'center' });

        // Legend next to donut
        const legX = donutCx + 38;
        pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.circle(legX, donutCy - 7, 3, 'F');
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7.2);
        pdf.setTextColor(inkDark[0], inkDark[1], inkDark[2]);
        pdf.text(`${stats.rootCount}`, legX + 8, donutCy - 4.5);
        pdf.setFont('helvetica', 'normal');
        pdf.setTextColor(inkMuted[0], inkMuted[1], inkMuted[2]);
        pdf.text('Sections', legX + 18, donutCy - 4.5);

        pdf.setFillColor(199, 204, 250);
        pdf.circle(legX, donutCy + 8, 3, 'F');
        pdf.setFont('helvetica', 'bold');
        pdf.setTextColor(inkDark[0], inkDark[1], inkDark[2]);
        pdf.text(`${stats.subitemCount}`, legX + 8, donutCy + 10.5);
        pdf.setFont('helvetica', 'normal');
        pdf.setTextColor(inkMuted[0], inkMuted[1], inkMuted[2]);
        pdf.text('Sub-items', legX + 18, donutCy + 10.5);

        // Vertical Divider
        pdf.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
        pdf.setLineWidth(0.7);
        pdf.line(margin + leftW, y + 14, margin + leftW, y + chartCardH - 14);

        // Right Column: Root Section Breakdown Bars
        const rx = margin + leftW + 16;
        const rw = contentWidth - leftW - 30;
        const maxSubs = Math.max(1, ...visibleGroups.map(g => g.subitemCount || 0));
        if (visibleGroups.length === 0) {
          pdf.setFont('helvetica', 'italic');
          pdf.setFontSize(7.8);
          pdf.setTextColor(inkMuted[0], inkMuted[1], inkMuted[2]);
          pdf.text('Add root sections to see distribution bars here.', rx, y + chartCardH / 2 + 2);
        } else {
          visibleGroups.forEach((g, gi) => {
            const gy = y + 20 + gi * 26;
            pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
            pdf.roundedRect(rx, gy - 5.5, 5, 5, 1, 1, 'F');
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(7.8);
            pdf.setTextColor(inkDark[0], inkDark[1], inkDark[2]);
            const gLabel = pdf.splitTextToSize(`${g.wbs}. ${g.title || 'Section'}`, rw - 64)[0] || '';
            pdf.text(gLabel, rx + 9, gy);

            const cntStr = `${g.subitemCount} sub-item${g.subitemCount === 1 ? '' : 's'}`;
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(6.8);
            pdf.setTextColor(inkMuted[0], inkMuted[1], inkMuted[2]);
            pdf.text(cntStr, rx + rw - pdf.getTextWidth(cntStr), gy);

            // Progress bar track
            const barY = gy + 5;
            pdf.setFillColor(lavenderTrack[0], lavenderTrack[1], lavenderTrack[2]);
            pdf.roundedRect(rx, barY, rw, 8.5, 4, 4, 'F');
            const fillRatio = g.subitemCount > 0 ? Math.max(0.14, g.subitemCount / maxSubs) : 0.08;
            pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
            pdf.roundedRect(rx, barY, Math.max(12, rw * fillRatio), 8.5, 4, 4, 'F');
          });
          if (extraGroups > 0) {
            pdf.setFont('helvetica', 'italic');
            pdf.setFontSize(6.5);
            pdf.setTextColor(inkMuted[0], inkMuted[1], inkMuted[2]);
            pdf.text(`+ ${extraGroups} more root section(s)`, rx, y + chartCardH - 7);
          }
        }
        y += chartCardH + 20;
      }

      // ================================================================
      // HIERARCHICAL BREAKDOWN STRUCTURE TABLE
      // ================================================================
      if (hasBlock('hierarchy') && brk.items.length > 0 && typeof pdf.autoTable === 'function') {
        drawSectionHeader('Hierarchical Breakdown Structure', 'list');
        const rows = brk.items.map((it, idx) => {
          const m = meta[idx];
          const indent = '    '.repeat(m.level);
          const titleCell = `${indent}${it.title || 'Untitled'}${it.details ? `\n${indent}${it.details}` : ''}`;
          return [
            m.wbs,
            titleCell,
            it.owner || '—',
            it.actionType || '—',
            it.actionDate || '—'
          ];
        });

        pdf.autoTable({
          startY: y,
          head: [['WBS', 'Item / Deliverable', 'Owner', 'Action Type', 'Action Date']],
          body: rows,
          margin: { left: margin, right: margin, bottom: 42 },
          theme: 'plain',
          tableLineColor: borderLight,
          tableLineWidth: 0.6,
          styles: {
            fontSize: 7.5,
            cellPadding: { top: 6.5, right: 6, bottom: 6.5, left: 6 },
            textColor: inkBody,
            lineColor: borderLight,
            lineWidth: { bottom: 0.5 },
            overflow: 'linebreak',
            valign: 'middle'
          },
          headStyles: {
            fillColor: deepNavyHeader,
            textColor: [255, 255, 255],
            fontSize: 7.6,
            fontStyle: 'bold',
            cellPadding: { top: 7, right: 6, bottom: 7, left: 6 },
            lineWidth: 0
          },
          columnStyles: {
            0: { cellWidth: 42, halign: 'center' },
            1: { cellWidth: 'auto' },
            2: { cellWidth: 72 },
            3: { cellWidth: 78 },
            4: { cellWidth: 72 }
          },
          didParseCell: (data) => {
            if (data.section === 'body') {
              const m = meta[data.row.index];
              if (data.column.index === 0) {
                data.cell._wbsText = String(data.cell.raw || '');
                data.cell._wbsLevel = m ? m.level : 0;
                data.cell.text = [];
              }
              if (m && m.level === 0) {
                data.cell.styles.fillColor = [248, 249, 253];
                data.cell.styles.fontStyle = 'bold';
                data.cell.styles.textColor = inkDark;
              } else {
                data.cell.styles.fillColor = [255, 255, 255];
                if (m && m.isParent) data.cell.styles.fontStyle = 'bold';
              }
            }
          },
          didDrawCell: (data) => {
            if (data.section === 'body' && data.column.index === 0) {
              const wbsTxt = data.cell._wbsText || '';
              const isRoot = (data.cell._wbsLevel || 0) === 0;
              pdf.setFont('helvetica', 'bold');
              pdf.setFontSize(6.8);
              const pw = Math.max(20, Math.min(data.cell.width - 8, pdf.getTextWidth(wbsTxt) + 10));
              const ph = 13;
              const px = data.cell.x + (data.cell.width - pw) / 2;
              const py = data.cell.y + (data.cell.height - ph) / 2;
              if (isRoot) {
                pdf.setFillColor(224, 231, 255);
                pdf.roundedRect(px, py, pw, ph, 3, 3, 'F');
                pdf.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
              } else {
                pdf.setFillColor(241, 245, 249);
                pdf.roundedRect(px, py, pw, ph, 3, 3, 'F');
                pdf.setTextColor(71, 85, 105);
              }
              pdf.text(wbsTxt, px + pw / 2, py + ph / 2 + 2.3, { align: 'center' });
            }
          }
        });
        y = pdf.lastAutoTable.finalY + 20;
      }

      // Optional Vector Roadmap Timeline (by Action Date)
      if (typeof this.drawBreakdownTimelineToPdf === 'function') {
        y = this.drawBreakdownTimelineToPdf(pdf, brk, {
          y,
          getY: () => y,
          margin,
          contentWidth,
          pageHeight,
          primaryRgb,
          borderLight,
          inkDark,
          inkBody,
          inkMuted,
          ensureSpace,
          drawSectionHeader
        });
      }

      // ================================================================
      // TECHNICAL CONTEXT, DATA SOURCES & SNIPPETS (0..N)
      // ================================================================
      const t = brk.technical || { tableEntries: [], snippets: [] };
      const tblEntries = Array.isArray(t.tableEntries) ? t.tableEntries.filter(tb => tb.catalog || tb.schema || tb.table) : [];
      const snEntries = Array.isArray(t.snippets) ? t.snippets.filter(sn => sn.code || sn.title) : [];
      if (hasBlock('technical') && (tblEntries.length > 0 || snEntries.length > 0)) {
        drawSectionHeader('Technical Context, Data Sources & Snippets', 'db');
        if (tblEntries.length > 0 && typeof pdf.autoTable === 'function') {
          pdf.autoTable({
            startY: y,
            head: [['#', 'Database / Catalog', 'Schema', 'Table / View', 'Full Table Path']],
            body: tblEntries.map((tb, idx) => {
              const fullPath = [tb.catalog, tb.schema, tb.table].map(v => String(v || '').trim()).filter(Boolean).join('.') || '—';
              return [String(idx + 1), tb.catalog || '—', tb.schema || '—', tb.table || '—', fullPath];
            }),
            margin: { left: margin, right: margin, bottom: 42 },
            theme: 'plain',
            tableLineColor: borderLight,
            tableLineWidth: 0.6,
            styles: {
              fontSize: 7.4,
              cellPadding: { top: 5.5, right: 6, bottom: 5.5, left: 6 },
              textColor: inkBody,
              lineColor: borderLight,
              lineWidth: { bottom: 0.5 }
            },
            headStyles: {
              fillColor: lavenderBg,
              textColor: inkDark,
              fontSize: 7.4,
              fontStyle: 'bold',
              cellPadding: { top: 6, right: 6, bottom: 6, left: 6 },
              lineWidth: { bottom: 0.6 },
              lineColor: borderLight
            },
            columnStyles: {
              0: { cellWidth: 26, halign: 'center' },
              4: { fontStyle: 'bold', textColor: inkDark }
            }
          });
          y = pdf.lastAutoTable.finalY + 14;
        }

        snEntries.forEach((sn, si) => {
          const snCode = String(sn.code || '').replace(/\r\n/g, '\n').trim();
          const snTitle = `${sn.title || `Snippet ${si + 1}`} (${sn.language || 'Text'})`;
          const rawLines = snCode ? snCode.split('\n') : [];
          pdf.setFont('courier', 'normal');
          pdf.setFontSize(7);
          const codeMaxW = contentWidth - 46;
          const wrapped = [];
          rawLines.forEach((ln, li) => {
            const parts = pdf.splitTextToSize(ln || ' ', codeMaxW);
            parts.forEach((pt, pi) => wrapped.push({ num: pi === 0 ? String(li + 1) : '', text: pt }));
          });
          const shownLines = wrapped.slice(0, 28);
          const codeBlockH = shownLines.length > 0 ? Math.max(24, shownLines.length * 10 + 12) : 0;
          const cardH = 22 + (codeBlockH > 0 ? codeBlockH + 8 : 2);
          ensureSpace(cardH + 10);

          // Outer rounded card
          pdf.setFillColor(255, 255, 255);
          pdf.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
          pdf.setLineWidth(0.75);
          pdf.roundedRect(margin, y, contentWidth, cardH, 6, 6, 'FD');

          // Header strip inside card
          pdf.setFont('courier', 'bold');
          pdf.setFontSize(7.6);
          pdf.setTextColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          pdf.text('</>', margin + 10, y + 14);
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(7.8);
          pdf.setTextColor(inkDark[0], inkDark[1], inkDark[2]);
          pdf.text(pdf.splitTextToSize(snTitle, contentWidth - 95)[0] || snTitle, margin + 28, y + 14);
          if (rawLines.length > 0) {
            const lineLabel = `${rawLines.length} line${rawLines.length === 1 ? '' : 's'}`;
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(6.5);
            pdf.setTextColor(inkMuted[0], inkMuted[1], inkMuted[2]);
            pdf.text(lineLabel, pageWidth - margin - 10 - pdf.getTextWidth(lineLabel), y + 13.5);
          }

          if (codeBlockH > 0) {
            const cx = margin + 7;
            const cy = y + 21;
            const cw = contentWidth - 14;
            pdf.setFillColor(codeBg[0], codeBg[1], codeBg[2]);
            pdf.roundedRect(cx, cy, cw, codeBlockH, 4.5, 4.5, 'F');
            shownLines.forEach((wl, wi) => {
              const ly = cy + 12 + wi * 10;
              if (wl.num) {
                pdf.setFont('courier', 'normal');
                pdf.setFontSize(6.5);
                pdf.setTextColor(100, 116, 139);
                pdf.text(wl.num, cx + 18 - pdf.getTextWidth(wl.num), ly);
              }
              pdf.setFont('courier', 'normal');
              pdf.setFontSize(7);
              pdf.setTextColor(codeText[0], codeText[1], codeText[2]);
              pdf.text(wl.text, cx + 26, ly);
            });
          }
          y += cardH + 12;
        });
        y += 6;
      }

      // ================================================================
      // RAID TABLE (Risks, Assumptions, Dependencies & Caveats)
      // ================================================================
      if (hasBlock('raid') && brk.risks.length > 0 && typeof pdf.autoTable === 'function') {
        drawSectionHeader('Risks, Assumptions, Dependencies & Caveats', 'alert');
        pdf.autoTable({
          startY: y,
          head: [['Type', 'Description', 'Impact', 'Owner', 'Mitigation']],
          body: brk.risks.map(r => [r.type || '—', r.title || '—', r.impact || '—', r.owner || '—', r.mitigation || '—']),
          margin: { left: margin, right: margin, bottom: 42 },
          theme: 'plain',
          tableLineColor: borderLight,
          tableLineWidth: 0.6,
          styles: {
            fontSize: 7.3,
            cellPadding: { top: 5.5, right: 6, bottom: 5.5, left: 6 },
            textColor: inkBody,
            lineColor: borderLight,
            lineWidth: { bottom: 0.5 },
            valign: 'middle'
          },
          headStyles: {
            fillColor: lavenderBg,
            textColor: inkDark,
            fontSize: 7.4,
            fontStyle: 'bold',
            cellPadding: { top: 6, right: 6, bottom: 6, left: 6 },
            lineWidth: { bottom: 0.6 },
            lineColor: borderLight
          },
          didParseCell: (data) => {
            if (data.section === 'body' && data.column.index === 2) {
              data.cell._pillText = String(data.cell.raw || '');
              data.cell.text = [];
            }
          },
          didDrawCell: (data) => {
            if (data.section === 'body' && data.column.index === 2 && data.cell._pillText && data.cell._pillText !== '—') {
              const txt = data.cell._pillText;
              const col = getStatusPillColors(txt);
              pdf.setFont('helvetica', 'bold');
              pdf.setFontSize(6.5);
              const pw = pdf.getTextWidth(txt) + 18;
              const px = data.cell.x + 5;
              const py = data.cell.y + (data.cell.height - 13.5) / 2;
              drawPillBadge(px, py, txt, col.bg, col.fg, col.dot, 6.5);
            }
          }
        });
        y = pdf.lastAutoTable.finalY + 20;
      }

      // ================================================================
      // RICH NOTES (0..N) & STAKEHOLDER SIGN-OFFS
      // ================================================================
      if (hasBlock('notes_signoff')) {
        const noteList = Array.isArray(brk.richNotes) ? brk.richNotes.filter(n => {
          const p = typeof this.htmlToPlainText === 'function' ? this.htmlToPlainText(n.html) : String(n.html || '').replace(/<[^>]+>/g, '').trim();
          return Boolean(p);
        }) : [];

        if (noteList.length > 0) {
          drawSectionHeader('Notes & Technical Annotations', 'notes');
          noteList.forEach((n, ni) => {
            const plain = typeof this.htmlToPlainText === 'function'
              ? this.htmlToPlainText(n.html)
              : String(n.html || '').replace(/<[^>]+>/g, '').trim();
            const hasComplexHtml = /<(h[1-3]|table|ul|ol|blockquote|pre|code)/i.test(String(n.html || '')) || /note-callout/i.test(String(n.html || ''));
            const noteTitle = n.title || `Note ${ni + 1}`;

            if (!hasComplexHtml) {
              pdf.setFont('helvetica', 'normal');
              pdf.setFontSize(7.8);
              const nLines = pdf.splitTextToSize(plain, contentWidth - 52);
              const cardH = Math.max(36, nLines.length * 11 + 24);
              ensureSpace(cardH + 10);

              pdf.setFillColor(cardBg[0], cardBg[1], cardBg[2]);
              pdf.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
              pdf.setLineWidth(0.7);
              pdf.roundedRect(margin, y, contentWidth, cardH, 7, 7, 'FD');

              pdf.setFillColor(lavenderBg[0], lavenderBg[1], lavenderBg[2]);
              pdf.roundedRect(margin + 10, y + (cardH - 22) / 2, 22, 22, 5, 5, 'F');
              drawDocIcon(margin + 15.5, y + (cardH - 12) / 2, 12, primaryRgb);

              pdf.setFont('helvetica', 'bold');
              pdf.setFontSize(8.2);
              pdf.setTextColor(inkDark[0], inkDark[1], inkDark[2]);
              pdf.text(noteTitle, margin + 40, y + 14.5);

              pdf.setFont('helvetica', 'normal');
              pdf.setFontSize(7.8);
              pdf.setTextColor(inkBody[0], inkBody[1], inkBody[2]);
              pdf.text(nLines, margin + 40, y + 25.5);
              y += cardH + 10;
            } else {
              ensureSpace(34);
              pdf.setFillColor(lavenderBg[0], lavenderBg[1], lavenderBg[2]);
              pdf.roundedRect(margin, y, contentWidth, 20, 5, 5, 'F');
              drawDocIcon(margin + 8, y + 4.5, 11, primaryRgb);
              pdf.setFont('helvetica', 'bold');
              pdf.setFontSize(8.2);
              pdf.setTextColor(inkDark[0], inkDark[1], inkDark[2]);
              pdf.text(noteTitle, margin + 24, y + 13);
              y += 26;
              if (typeof this.renderNotesHtmlToPdf === 'function') {
                y = this.renderNotesHtmlToPdf(pdf, n.html, margin, y, contentWidth, pageHeight, primaryRgb, borderLight, cardBg, inkBody, inkMuted);
                y += 12;
              } else {
                const lines = pdf.splitTextToSize(plain, contentWidth);
                pdf.setFont('helvetica', 'normal');
                pdf.setFontSize(7.8);
                pdf.setTextColor(inkBody[0], inkBody[1], inkBody[2]);
                pdf.text(lines, margin, y);
                y += lines.length * 10 + 12;
              }
            }
          });
          y += 8;
        }

        if (brk.signoffs.length > 0 && typeof pdf.autoTable === 'function') {
          drawSectionHeader('Stakeholder Sign-offs', 'users');
          pdf.autoTable({
            startY: y,
            head: [['Role', 'Name', 'Status', 'Date']],
            body: brk.signoffs.map(s => [s.role || '—', s.name || '—', s.status || 'Pending', s.date || '—']),
            margin: { left: margin, right: margin, bottom: 42 },
            theme: 'plain',
            tableLineColor: borderLight,
            tableLineWidth: 0.6,
            styles: {
              fontSize: 7.5,
              cellPadding: { top: 6, right: 6, bottom: 6, left: 6 },
              textColor: inkBody,
              lineColor: borderLight,
              lineWidth: { bottom: 0.5 },
              valign: 'middle'
            },
            headStyles: {
              fillColor: lavenderBg,
              textColor: inkDark,
              fontSize: 7.5,
              fontStyle: 'bold',
              cellPadding: { top: 6.5, right: 6, bottom: 6.5, left: 6 },
              lineWidth: { bottom: 0.6 },
              lineColor: borderLight
            },
            columnStyles: {
              0: { fontStyle: 'bold', textColor: inkDark },
              2: { cellWidth: 96 }
            },
            didParseCell: (data) => {
              if (data.section === 'body' && data.column.index === 2) {
                data.cell._pillText = String(data.cell.raw || 'Pending');
                data.cell.text = [];
              }
            },
            didDrawCell: (data) => {
              if (data.section === 'body' && data.column.index === 2) {
                const txt = data.cell._pillText || 'Pending';
                const col = getStatusPillColors(txt);
                const py = data.cell.y + (data.cell.height - 14) / 2;
                drawPillBadge(data.cell.x + 5, py, txt, col.bg, col.fg, col.dot, 6.6);
              }
            }
          });
          y = pdf.lastAutoTable.finalY + 14;
        }
      }

      // ================================================================
      // RUNNING HEADERS, SOFT CORNER ACCENT & FOOTER (EVERY PAGE)
      // ================================================================
      const totalPages = pdf.internal.getNumberOfPages();
      for (let p = 1; p <= totalPages; p++) {
        pdf.setPage(p);
        if (p > 1) {
          pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
          pdf.rect(0, 0, pageWidth, 2.2, 'F');
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7);
          pdf.setTextColor(inkMuted[0], inkMuted[1], inkMuted[2]);
          pdf.text(`${brk.id}  |  ${brk.title || 'Breakdown'}  (v${brk.version || '1.0'})`, margin, 17);
          pdf.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
          pdf.setLineWidth(0.5);
          pdf.line(margin, 22, pageWidth - margin, 22);
        }

        // Optional diagonal watermark from Custom PDF Branding Studio
        if (brkEffectiveWm && (!pdfBrand.watermarkOnCoverOnly || p === 1) && typeof this.drawPdfWatermark === 'function') {
          this.drawPdfWatermark(pdf, brkEffectiveWm, pageWidth, pageHeight, {
            angle: pdfBrand.watermarkAngle,
            size: pdfBrand.watermarkSize,
            darkSurface: p === 1 && brkIsDarkCover
          });
        }

        const skipBrkFooter = (p === 1 && pdfBrand.showCoverFooter === false);
        if (!skipBrkFooter) {
          const isDarkP1 = (p === 1 && brkIsDarkCover);
          if (!isDarkP1 && !(p === 1 && (brkIsSplitHero || brkLayout === 'centered-minimal'))) {
            // Subtle soft lavender corner wave on bottom-left
            pdf.setFillColor(lavenderBg[0], lavenderBg[1], lavenderBg[2]);
            pdf.ellipse(26, pageHeight + 8, 92, 34, 'F');
          }

          pdf.setDrawColor(isDarkP1 ? 51 : borderLight[0], isDarkP1 ? 65 : borderLight[1], isDarkP1 ? 85 : borderLight[2]);
          pdf.setLineWidth(0.5);
          pdf.line(margin, pageHeight - 28, pageWidth - margin, pageHeight - 28);

          const ftInk = isDarkP1 ? [148, 163, 184] : inkMuted;
          drawInfoIcon(margin + 5, pageHeight - 16, 4.2, ftInk);
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(6.8);
          pdf.setTextColor(ftInk[0], ftInk[1], ftInk[2]);
          pdf.text(pdfBrand.footerText || 'Editable Breakdown PDF — Re-import into Breakdown Generator to edit & re-export', margin + 13, pageHeight - 13.7);

          if (pdfBrand.showPageNumbers !== false) {
            const pStr = `Page ${p} of ${totalPages}`;
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(7);
            pdf.setTextColor(isDarkP1 ? 241 : inkDark[0], isDarkP1 ? 245 : inkDark[1], isDarkP1 ? 249 : inkDark[2]);
            pdf.text(pStr, pageWidth - margin - pdf.getTextWidth(pStr), pageHeight - 13.7);
          }
        }
      }

      const filename = `BRK-${brk.id}-${new Date().toISOString().slice(0, 10)}.pdf`;
      if (options.returnArrayBuffer) {
        return pdf.output('arraybuffer');
      }
      pdf.save(filename);
      if (typeof this.logAudit === 'function') {
        this.logAudit('Breakdown PDF Exported', `Exported editable PDF "${filename}"`, brk.owner || 'User', brk.id);
      }
      this.showToast(`Exported editable PDF: ${filename}`, 'success');
      return filename;
    },

    // ====================================================================
    // 11. SMART PDF IMPORT & EDIT (Lossless Restore + External Heuristic)
    // ====================================================================

    extractBreakdownPayloadFromBytes(arrayBuffer) {
      try {
        const bytes = new Uint8Array(arrayBuffer);
        // Decode in latin1 chunks so raw ASCII marker inside PDF Info dict is found without memory spikes
        const chunkSize = 0x8000;
        let text = '';
        for (let i = 0; i < bytes.length; i += chunkSize) {
          text += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
        }
        const match = text.match(/DQD_BREAKDOWN_V1:([A-Za-z0-9+/=]+)/);
        if (match && match[1]) {
          const jsonStr = base64ToUtf8(match[1]);
          return JSON.parse(jsonStr);
        }
      } catch (e) {
        console.warn('Lossless raw PDF scan fallback triggered:', e);
      }
      return null;
    },

    async importBreakdownFromPdfFile(file, options = {}) {
      if (!file) return null;
      try {
        const arrayBuffer = await file.arrayBuffer();

        // Path A: Instant lossless round-trip detection on raw bytes
        let embedded = this.extractBreakdownPayloadFromBytes(arrayBuffer);

        // Path A fallback & Path B: pdf.js inspection
        let pdfDoc = null;
        if (!embedded && window.pdfjsLib) {
          pdfDoc = await window.pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise;
          try {
            const meta = await pdfDoc.getMetadata();
            const subj = meta && meta.info && meta.info.Subject ? String(meta.info.Subject) : '';
            const m = subj.match(/DQD_BREAKDOWN_V1:([A-Za-z0-9+/=]+)/);
            if (m && m[1]) {
              embedded = JSON.parse(base64ToUtf8(m[1]));
            }
          } catch (e) {}
        }

        if (embedded) {
          const restored = this.normalizeBreakdown(embedded);
          restored.sourcePdfName = file.name;
          (restored.items || []).forEach(it => { if (it.actionType) this.rememberActionType(it.actionType); });
          if (!options.silent) {
            this.showBreakdownImportPreviewModal(restored, true, file.name);
          }
          return { isLossless: true, breakdown: restored };
        }

        // Path B: External / Third-party PDF heuristic parsing
        if (!pdfDoc) {
          if (!window.pdfjsLib) {
            throw new Error('PDF.js library is not loaded.');
          }
          pdfDoc = await window.pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise;
        }
        const parsed = await this.parseExternalPdfToBreakdown(pdfDoc, file.name);
        if (!options.silent) {
          this.showBreakdownImportPreviewModal(parsed, false, file.name);
        }
        return { isLossless: false, breakdown: parsed };
      } catch (err) {
        console.error('PDF Breakdown Import Error:', err);
        if (!options.silent) {
          this.showToast('Failed to import PDF: ' + err.message, 'error');
        }
        return null;
      }
    },

    async parseExternalPdfToBreakdown(pdf, filename) {
      const allLines = [];

      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const tc = await page.getTextContent();
        const buckets = new Map();

        tc.items.forEach(item => {
          const str = (item.str || '').trim();
          if (!str) return;
          const yKey = Math.round((item.transform ? item.transform[5] : 0) / 4);
          const x = item.transform ? item.transform[4] : 0;
          const h = item.height || (item.transform ? Math.abs(item.transform[3]) : 10);
          if (!buckets.has(yKey)) buckets.set(yKey, []);
          buckets.get(yKey).push({ x, str, h });
        });

        // Sort top-to-bottom (higher Y first in PDF coordinates)
        const sortedYs = Array.from(buckets.keys()).sort((a, b) => b - a);
        sortedYs.forEach(yk => {
          const segs = buckets.get(yk).sort((a, b) => a.x - b.x);
          const text = segs.map(s => s.str).join(' ').replace(/\s+/g, ' ').trim();
          const maxH = Math.max(...segs.map(s => s.h || 10));
          if (text) allLines.push({ text, height: maxH, page: p });
        });
      }

      if (allLines.length === 0) {
        throw new Error('No extractable text found in this PDF (it may be scanned images only).');
      }

      // Compute median font height to spot headings reliably
      const heights = allLines.map(l => l.height).sort((a, b) => a - b);
      const medianH = heights[Math.floor(heights.length / 2)] || 10;

      const items = [];
      const sqlLines = [];
      const summaryLines = [];
      let currentTitle = filename.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();

      // Use first large line as document title if reasonable
      if (allLines[0] && allLines[0].text.length <= 90) {
        currentTitle = allLines[0].text;
      }

      const startIdx = (allLines[0] && allLines[0].text === currentTitle && allLines.length > 1) ? 1 : 0;

      for (let i = startIdx; i < allLines.length; i++) {
        const line = allLines[i];
        const t = line.text;

        // Detect SQL blocks
        if (/^(SELECT|WITH|INSERT|CREATE|ALTER|FROM|WHERE|GROUP BY|ORDER BY)\b/i.test(t) && (sqlLines.length > 0 || /\b(FROM|TABLE|SELECT)\b/i.test(t))) {
          sqlLines.push(t);
          continue;
        }

        // Skip obvious page footers
        if (/^page\s+\d+\s+of\s+\d+$/i.test(t)) continue;

        const isThreeLevelNum = /^\d+\.\d+\.\d+[\s.):-]/.test(t);
        const isTwoLevelNum = /^\d+\.\d+[\s.):-]/.test(t);
        const isOneLevelNum = /^(\d+[\s.)-]|§\s*\d+|phase\s+\d+|stage\s+\d+|step\s+\d+|section\s+\d+)/i.test(t);
        const isBullet = /^[•\-*▪◦–—]\s+/.test(t);
        const isBigHeading = line.height >= medianH * 1.18 && t.length <= 90;
        const isAllCapsHeader = t.length >= 4 && t.length <= 70 && t === t.toUpperCase() && /[A-Z]/.test(t);

        if (isBigHeading || isAllCapsHeader || isOneLevelNum) {
          items.push({
            id: genId('it'),
            level: 0,
            title: t.replace(/^(\d+[\s.)-]+|§\s*\d+[\s.:-]*)/, '').trim() || t,
            owner: '',
            status: 'Planned',
            priority: 'Medium',
            metricValue: 0,
            progress: 0,
            tag: 'Section',
            details: '',
            collapsed: false
          });
        } else if (isTwoLevelNum) {
          items.push({
            id: genId('it'),
            level: 1,
            title: t.replace(/^\d+\.\d+[\s.):-]+/, '').trim() || t,
            owner: '',
            status: 'Planned',
            priority: 'Medium',
            metricValue: 4,
            progress: 0,
            tag: 'Item',
            details: '',
            collapsed: false
          });
        } else if (isThreeLevelNum || isBullet) {
          const parentLvl = items.length > 0 ? Math.min(2, Math.max(1, items[items.length - 1].level === 0 ? 1 : (isThreeLevelNum ? 2 : items[items.length - 1].level))) : 1;
          items.push({
            id: genId('it'),
            level: parentLvl,
            title: t.replace(/^(\d+\.\d+\.\d+[\s.):-]+|[•\-*▪◦–—]\s+)/, '').trim() || t,
            owner: '',
            status: 'Planned',
            priority: 'Medium',
            metricValue: 2,
            progress: 0,
            tag: 'Task',
            details: '',
            collapsed: false
          });
        } else if (items.length === 0) {
          summaryLines.push(t);
        } else {
          const last = items[items.length - 1];
          last.details = last.details ? `${last.details} ${t}` : t;
        }
      }

      if (items.length === 0) {
        items.push({
          id: genId('it'),
          level: 0,
          title: 'Imported Content',
          owner: '',
          status: 'Planned',
          priority: 'Medium',
          metricValue: 4,
          progress: 0,
          tag: 'Imported',
          details: summaryLines.join(' ').slice(0, 500),
          collapsed: false
        });
      }

      const brk = this.createDefaultBreakdown('custom');
      brk.id = genBreakdownCode();
      brk.title = currentTitle;
      brk.summary = summaryLines.join(' ').slice(0, 800) || `Parsed heuristically from external PDF "${filename}" (${pdf.numPages} page(s)).`;
      brk.items = items;
      brk.sourcePdfName = filename;
      if (sqlLines.length > 0) {
        brk.technical.snippets = [{
          id: genId('sn'),
          title: 'Extracted SQL Snippet',
          language: 'SQL / Trino',
          code: sqlLines.join('\n')
        }];
      }
      return this.normalizeBreakdown(brk);
    },

    showBreakdownImportPreviewModal(brk, isLossless, filename) {
      const h = this.computeBreakdownHierarchy(brk.items);
      const presets = this.getBreakdownPresets();
      const badgeHtml = isLossless
        ? `<div class="alert-banner" style="background:#ECFDF5;border:1px solid #10B981;color:#065F46;padding:10px 12px;border-radius:6px;margin-bottom:14px;">
             <span>✅</span>
             <div><strong>Lossless Editable Breakdown PDF Detected!</strong> Every section, hierarchy level, rollup metric, SQL snippet, RAID item, note, and sign-off will be restored with <strong>100% accuracy</strong>.</div>
           </div>`
        : `<div class="alert-banner alert-info" style="margin-bottom:14px;">
             <span>🔍</span>
             <div><strong>External PDF Parsed:</strong> Extracted <strong>${h.stats.rootCount}</strong> root section(s) and <strong>${h.stats.totalItems}</strong> total item(s) from <em>${this.escapeHtml(filename)}</em>. Choose a preset mode and open in Studio to refine.</div>
           </div>`;

      const modalHtml = `
        <div>
          ${badgeHtml}
          <div class="grid-cols-2" style="gap: 12px; margin-bottom: 12px;">
            <div class="form-group" style="margin-bottom: 0;">
              <label class="form-label">Breakdown Title</label>
              <input type="text" id="brk-imp-title" class="form-control" value="${this.escapeHtml(brk.title)}">
            </div>
            <div class="form-group" style="margin-bottom: 0;">
              <label class="form-label">Preset Mode</label>
              <select id="brk-imp-mode" class="form-control">
                ${presets.map(p => `<option value="${p.key}" ${brk.mode === p.key ? 'selected' : ''}>${p.icon} ${this.escapeHtml(p.name)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div style="font-size: 12px; font-weight: 700; margin-bottom: 6px;">Preview (${h.stats.totalItems} items, ${brk.risks.length} RAID entries):</div>
          <div style="max-height: 220px; overflow-y: auto; border: 1px solid var(--surface-border); border-radius: 6px; padding: 8px 10px; background: var(--surface-alt); font-size: 12px;">
            ${brk.items.slice(0, 25).map((it, idx) => `
              <div style="padding: 3px 0 3px ${h.meta[idx].level * 16}px; ${h.meta[idx].level === 0 ? 'font-weight:700;color:var(--primary-color);' : ''}">
                <span style="opacity:0.7;margin-right:6px;">${h.meta[idx].wbs}</span>${this.escapeHtml(it.title)}
              </div>
            `).join('')}
            ${brk.items.length > 25 ? `<div style="color:var(--text-muted);margin-top:4px;">... and ${brk.items.length - 25} more item(s)</div>` : ''}
          </div>
        </div>
      `;

      const buttons = [
        { label: 'Cancel', class: 'btn-outline', action: () => this.closeModal() }
      ];

      if (isLossless) {
        buttons.push({
          label: 'Import as New Copy (Bump Version)',
          class: 'btn-outline',
          action: () => {
            brk.title = document.getElementById('brk-imp-title')?.value.trim() || brk.title;
            brk.mode = document.getElementById('brk-imp-mode')?.value || brk.mode;
            brk.id = genBreakdownCode();
            brk.version = bumpMinorVersion(brk.version);
            delete brk._originalId;
            this.closeModal();
            this.currentBreakdown = brk;
            this.activeBreakdownSubView = 'studio';
            this.navigateTo('breakdown-studio', { subView: 'studio' });
            this.showToast(`Opened copy as v${brk.version} — ready to edit!`, 'success');
          }
        });
      }

      buttons.push({
        label: isLossless ? 'Open & Edit Original' : 'Open in Breakdown Studio',
        class: 'btn-primary',
        action: () => {
          brk.title = document.getElementById('brk-imp-title')?.value.trim() || brk.title;
          brk.mode = document.getElementById('brk-imp-mode')?.value || brk.mode;
          if (isLossless) brk._originalId = brk.id;
          this.closeModal();
          this.currentBreakdown = brk;
          this.activeBreakdownSubView = 'studio';
          this.navigateTo('breakdown-studio', { subView: 'studio' });
          this.showToast(`Loaded "${brk.title}" into Studio`, 'success');
        }
      });

      this.openModal(isLossless ? '✅ Restore Editable Breakdown PDF' : '🔍 Import External PDF to Breakdown', modalHtml, buttons, { size: 'lg' });
    },

    // ====================================================================
    // 12. JSON, EXCEL, MARKDOWN & CONVERT-TO-DOCUMENT EXPORTERS
    // ====================================================================

    exportBreakdownJson(brk) {
      const clean = JSON.parse(JSON.stringify(this.normalizeBreakdown(brk || this.currentBreakdown)));
      delete clean._originalId;
      const payload = { _format: 'DQD_BREAKDOWN_INTERCHANGE', _version: '1.0', exportedAt: new Date().toISOString(), breakdown: clean };
      const filename = `${(clean.id || 'breakdown')}.dlbreakdown`;
      this.downloadJson(payload, filename);
      this.showToast(`Exported ${filename}`, 'success');
    },

    importBreakdownJsonFile(file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const raw = JSON.parse(e.target.result);
          const data = raw && raw.breakdown ? raw.breakdown : raw;
          if (!data || !Array.isArray(data.items)) {
            throw new Error('Invalid .dlbreakdown file (missing items array).');
          }
          const restored = this.normalizeBreakdown(data);
          this.showBreakdownImportPreviewModal(restored, true, file.name);
        } catch (err) {
          this.showToast('Failed to import file: ' + err.message, 'error');
        }
      };
      reader.readAsText(file);
    },

    exportBreakdownExcel(rawBrk) {
      if (!window.XLSX) {
        this.showToast('SheetJS (XLSX) library is not loaded', 'error');
        return;
      }
      const brk = this.normalizeBreakdown(rawBrk || this.currentBreakdown);
      const { meta, stats } = this.computeBreakdownHierarchy(brk.items);
      const unit = brk.effortUnit || 'hrs';

      const wb = window.XLSX.utils.book_new();
      const overviewRows = [
        { Field: 'Breakdown ID', Value: brk.id },
        { Field: 'Title', Value: brk.title },
        { Field: 'Mode', Value: this.getBreakdownPresetMeta(brk.mode).name },
        { Field: 'Version', Value: brk.version },
        { Field: 'Status', Value: brk.status },
        { Field: 'Owner', Value: brk.owner },
        { Field: 'Domain', Value: brk.domain },
        { Field: 'Total Items', Value: stats.totalItems },
        { Field: `Total (${unit})`, Value: stats.totalEffort },
        { Field: 'Overall Progress %', Value: stats.avgProgress },
        { Field: 'Summary', Value: brk.summary }
      ];
      window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(overviewRows), 'Overview');

      const itemRows = brk.items.map((it, idx) => ({
        WBS: meta[idx].wbs,
        Level: meta[idx].level,
        Title: '  '.repeat(meta[idx].level) + it.title,
        Owner: it.owner,
        'Action Type': it.actionType || '',
        'Action Date': it.actionDate || '',
        Details: it.details
      }));
      window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(itemRows), 'Breakdown');

      const tblEntries = (brk.technical && Array.isArray(brk.technical.tableEntries)) ? brk.technical.tableEntries : [];
      if (tblEntries.length > 0) {
        const tblRows = tblEntries.map(tb => ({
          'Source System': tb.system || '', Catalog: tb.catalog || '', Schema: tb.schema || '', Table: tb.table || ''
        }));
        window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(tblRows), 'Technical_Tables');
      }

      const raidRows = (brk.risks || []).map(r => ({
        Type: r.type, Description: r.title, Impact: r.impact, Owner: r.owner, Mitigation: r.mitigation
      }));
      window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.json_to_sheet(raidRows.length ? raidRows : [{ Type: '', Description: 'None', Impact: '', Owner: '', Mitigation: '' }]), 'Risks_RAID');

      const filename = `${brk.id || 'breakdown'}-${new Date().toISOString().slice(0, 10)}.xlsx`;
      window.XLSX.writeFile(wb, filename);
      this.showToast(`Exported Excel workbook: ${filename}`, 'success');
    },

    buildBreakdownMarkdown(rawBrk) {
      const brk = this.normalizeBreakdown(rawBrk || this.currentBreakdown);
      const { meta, stats } = this.computeBreakdownHierarchy(brk.items);
      const unit = brk.effortUnit || 'hrs';
      const preset = this.getBreakdownPresetMeta(brk.mode);

      const treeLines = brk.items.map((it, idx) => {
        const m = meta[idx];
        const indent = '  '.repeat(m.level);
        const actionMeta = [it.actionType, it.actionDate].filter(Boolean).join(' • ');
        return `${indent}- **${m.wbs} ${it.title}**${actionMeta ? ` [${actionMeta}]` : ''}${it.owner ? ` (@${it.owner})` : ''}`;
      }).join('\n');

      const tblEntries = (brk.technical && Array.isArray(brk.technical.tableEntries)) ? brk.technical.tableEntries : [];
      const snEntries = (brk.technical && Array.isArray(brk.technical.snippets)) ? brk.technical.snippets : [];
      const techSection = (tblEntries.length || snEntries.length)
        ? `\n#### Technical Context\n` +
          (tblEntries.length ? `- **Tables (${tblEntries.length}):** ${tblEntries.map(tb => [tb.catalog, tb.schema, tb.table].filter(Boolean).join('.') || tb.system).join(', ')}\n` : '') +
          (snEntries.length ? `- **Snippets (${snEntries.length}):** ${snEntries.map(s => `${s.title} (${s.language})`).join(', ')}\n` : '')
        : '';

      const md = `### ${preset.icon} ${brk.title}\n` +
        `**ID:** \`${brk.id}\` | **Version:** \`v${brk.version}\` | **Status:** **${brk.status}** | **Progress:** **${stats.avgProgress}%** | **Total:** **${stats.totalEffort} ${unit}**\n\n` +
        (brk.summary ? `> ${brk.summary}\n\n` : '') +
        `#### Breakdown Structure (${stats.totalItems} items)\n${treeLines}\n` +
        techSection +
        (brk.risks.length ? `\n#### Risks & Dependencies\n` + brk.risks.map(r => `- **[${r.type} / ${r.impact}]** ${r.title} → ${r.mitigation}`).join('\n') : '');

      return md;
    },

    showBreakdownMarkdownModal(rawBrk) {
      const md = this.buildBreakdownMarkdown(rawBrk);
      const html = `
        <div>
          <p style="font-size: 12px; color: var(--text-muted); margin-bottom: 10px;">
            Ready to paste into Slack, Microsoft Teams, Jira, or Confluence:
          </p>
          <pre class="markdown-preview-box" style="max-height: 360px; overflow-y: auto; white-space: pre-wrap;">${this.escapeHtml(md)}</pre>
        </div>
      `;
      this.openModal('💬 Share Breakdown Markdown', html, [
        { label: 'Close', class: 'btn-outline', action: () => this.closeModal() },
        {
          label: '📋 Copy Markdown',
          class: 'btn-primary',
          action: () => {
            navigator.clipboard.writeText(md).then(() => this.showToast('Breakdown Markdown copied!', 'success'));
          }
        }
      ], { size: 'lg' });
    },

    convertBreakdownToDocument(rawBrk) {
      const brk = this.normalizeBreakdown(rawBrk || this.currentBreakdown);
      const { meta, stats } = this.computeBreakdownHierarchy(brk.items);
      const unit = brk.effortUnit || 'hrs';
      const t = brk.technical || { tableEntries: [], snippets: [] };
      const tblEntries = Array.isArray(t.tableEntries) ? t.tableEntries : [];
      const snEntries = Array.isArray(t.snippets) ? t.snippets : [];
      const firstTbl = tblEntries[0] || {};
      const allTableNames = tblEntries.map(tb => tb.table).filter(Boolean);

      const tableRows = brk.items.map((it, idx) => {
        const m = meta[idx];
        return `<tr><td><strong>${m.wbs}</strong></td><td>${'&nbsp;&nbsp;&nbsp;'.repeat(m.level)}${this.escapeHtml(it.title)}</td><td>${this.escapeHtml(it.owner || '')}</td><td>${this.escapeHtml(it.actionType || '')}</td><td>${this.escapeHtml(it.actionDate || '')}</td></tr>`;
      }).join('');

      const richNotesCombined = (Array.isArray(brk.richNotes) ? brk.richNotes : [])
        .filter(n => n && (n.html || '').replace(/<[^>]+>/g, '').trim())
        .map(n => `<h4>${this.escapeHtml(n.title || 'Notes')}</h4>${n.html}`)
        .join('<hr>');

      const notesHtml =
        `<h3>${this.escapeHtml(brk.title)} — Breakdown Snapshot (${this.escapeHtml(brk.id)})</h3>` +
        `<p><strong>Mode:</strong> ${this.escapeHtml(this.getBreakdownPresetMeta(brk.mode).name)} &bull; <strong>Items:</strong> ${stats.totalItems}</p>` +
        `<table><thead><tr><th>WBS</th><th>Item</th><th>Owner</th><th>Action Type</th><th>Action Date</th></tr></thead><tbody>${tableRows}</tbody></table>` +
        (richNotesCombined ? `<hr>${richNotesCombined}` : '');

      const mappedQueries = snEntries.length > 0
        ? snEntries.map((sn, i) => ({
            id: `Q-${i + 1}`,
            title: sn.title || `Snippet ${i + 1}`,
            dialect: (sn.language || 'Trino').replace(/^SQL\s*\/\s*/i, ''),
            query: sn.code || '',
            notes: ''
          }))
        : [{ id: 'Q-1', title: 'Primary Query', dialect: 'Trino', query: '', notes: '' }];

      const now = new Date().toISOString();
      const docId = 'DOC-' + now.slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);
      this.currentDoc = {
        id: docId,
        title: brk.title || 'Converted Breakdown Spec',
        teamProfile: brk.teamProfile || this.getActiveProfileKey() || 'data_quality',
        teamAttributes: {},
        validationType: 'Model Validation',
        team: '',
        usernames: brk.owner ? [brk.owner] : [],
        activeSections: ['quick_types', 'bulk_import', 'catalog_picker', 'custom_rule_builder', 'catalog_schema'],
        dynamicInputs: [],
        validatedModels: [],
        validatedTables: [],
        screenshots: [],
        documentType: 'Data Quality Validation Rules',
        businessDomain: brk.domain || '',
        owner: brk.owner || '',
        reviewer: '',
        status: 'Draft',
        priority: 'Medium',
        executionFrequency: 'Daily',
        version: '1.0',
        createdAt: now,
        updatedAt: now,
        executiveSummary: brk.summary || '',
        businessObjective: '',
        dataSource: {
          system: firstTbl.system || '',
          catalog: firstTbl.catalog || '',
          schema: firstTbl.schema || '',
          tables: allTableNames,
          dependencies: '',
          mappings: []
        },
        sqlDialect: mappedQueries[0].dialect || 'Trino',
        sqlQuery: mappedQueries[0].query || '',
        sqlNotes: '',
        sqlQueries: mappedQueries,
        expectedResult: '',
        actualResult: '',
        threshold: '0',
        remediation: '',
        rules: [],
        executions: [],
        issues: [],
        approvals: [],
        notes: notesHtml,
        versionHistory: [{ version: '1.0', createdAt: now, author: brk.owner || 'Author', summary: `Converted from Breakdown ${brk.id}` }]
      };
      this.currentEditorTab = 'tab-meta';
      this.navigateTo('editor');
      this.showToast(`Converted "${brk.title}" to Document Editor!`, 'success');
    }
  };

  // Attach cleanly onto the main DQD_App instance
  if (window.DQD_App) {
    Object.assign(window.DQD_App, BreakdownStudio);
  } else {
    console.warn('BreakdownStudio: window.DQD_App not found at load time.');
  }
})();
