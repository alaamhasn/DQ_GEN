/**
 * DATA QUALITY DOCUMENTER - PORTABLE WINDOWS EDITION
 * Main Application Logic (Vanilla JavaScript ES6+)
 * 
 * 100% Offline, Zero Backend, Browser Native APIs & Locally Bundled Libraries
 */

(function () {
  'use strict';

  // ====================================================================
  // 1. CONFIGURATION SYSTEM & STATE MANAGEMENT
  // ====================================================================

  const DQD = {
    config: {},
    db: null,
    currentView: 'dashboard',
    currentDoc: null,
    currentEditorTab: 'tab-meta',
    editingRuleId: null,
    documents: [],
    rules: [],
    templates: [],
    sqlAssertions: [],
    projects: [],
    breakdowns: [],
    currentBreakdown: null,
    activeBreakdownSubView: 'library',
    activeBreakdownDisplayMode: 'tree',
    breakdownChartInstance: null,
    searchKeywords: [],
    executions: [],
    issues: [],
    auditLogs: [],
    activeChart: null,
    vocabulary: {},
    activeProfileKey: 'data_quality',
    activeTplProfileFilter: 'all',
    activeDocValTypeFilter: '',
    activeDocTeamFilter: '',
    activeDocUserFilter: '',

    // Initialize the entire application
    async init() {
      try {
        // Load default config and stored overrides
        this.initConfig();
        
        // Initialize IndexedDB
        await this.initDatabase();
        
        // Apply branding & theme
        this.applyBranding();

        // Initialize Smart Autocomplete Vocabulary
        this.initVocabulary();
        this.renderDatalists();

        // Setup PDF.js worker locally (preserve pre-configured Blob URL in single-file mode)
        if (window.pdfjsLib && !window.pdfjsLib.GlobalWorkerOptions.workerSrc) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
        }

        // Attach DOM event listeners
        this.attachGlobalEvents();

        // Load data from storage or seed defaults
        await this.loadInitialData();

        // Render current view
        this.navigateTo('dashboard');
        this.updateSidebarBadges();

        const profile = this.getActiveProfile();
        const profileName = (profile && profile.name) || 'Data Quality';
        this.showToast(`${profileName} Documenter loaded successfully`, 'info');
      } catch (err) {
        console.error('Initialization error:', err);
        this.showToast('Initialization error: ' + err.message, 'error');
      }
    },

    // Initialize configuration with defaults
    initConfig() {
      this.defaultLogoBase64 = window.DQD_DEFAULT_LOGO_BASE64 || "";
      const defaults = window.DQD_CONFIG || {
        appName: "Data Quality Documenter",
        allowPublicationWithMissingFields: true,
        branding: {
          logoPath: "./assets/logo.png",
          primaryColor: "#1F4E79",
          secondaryColor: "#4472C4",
          accentColor: "#00A6A6",
          backgroundColor: "#F5F7FA",
          textColor: "#1F2937",
          fontFamily: "Segoe UI, Arial, sans-serif",
          footerText: "Data Quality Documenter",
          showLogo: true,
          showPageNumbers: true
        },
        pdf: {
          paperSize: "A4",
          orientation: "portrait",
          includeTableOfContents: true,
          includeMetadata: true,
          includeRevisionHistory: true,
          includeApprovals: true,
          onlyGeneratePdf: true
        },
        requiredFields: [
          "rule_name",
          "rule_description",
          "validation_type",
          "data_source",
          "sql_query",
          "expected_result"
        ],
        optionalFields: [
          "business_domain",
          "owner",
          "priority",
          "execution_frequency",
          "actual_result",
          "remediation",
          "reviewer"
        ],
        features: {
          templates: true,
          pdfImport: true,
          sqlEditor: true,
          filesystemSearch: true,
          excelImportExport: true,
          dbtImport: false,
          versioning: true,
          approvals: false,
          auditTrail: true,
          issueTracking: true,
          qualityScorecards: true
        },
        limits: {
          maxPdfSizeMB: 50,
          maxFileSizeMB: 25,
          maxSearchResults: 100
        }
      };

      // Check localStorage for saved custom overrides
      try {
        const stored = localStorage.getItem('DQD_CONFIG_OVERRIDE');
        if (stored) {
          const parsed = JSON.parse(stored);
          this.config = this.deepMerge(defaults, parsed);
        } else {
          this.config = JSON.parse(JSON.stringify(defaults));
        }
      } catch (e) {
        this.config = JSON.parse(JSON.stringify(defaults));
      }

      // Prioritize Author Attribution & Sign-Off Details directly from config.js
      if (defaults && defaults.username !== undefined && defaults.username !== null && String(defaults.username).trim() !== '') {
        this.config.username = String(defaults.username).trim();
      }
      if (defaults && defaults.useremail !== undefined && defaults.useremail !== null && String(defaults.useremail).trim() !== '') {
        this.config.useremail = String(defaults.useremail).trim();
      }
      if (defaults && defaults.userphone !== undefined && defaults.userphone !== null && String(defaults.userphone).trim() !== '') {
        this.config.userphone = String(defaults.userphone).trim();
      }
      if (!this.config.userInfo) this.config.userInfo = {};
      if (this.config.username) this.config.userInfo.username = this.config.username;
      if (this.config.useremail) this.config.userInfo.useremail = this.config.useremail;
      if (this.config.userphone) this.config.userInfo.userphone = this.config.userphone;

      // Resolve active team profile
      const savedProfile = localStorage.getItem('DQD_ACTIVE_PROFILE');
      if (savedProfile && this.config.teamProfiles && this.config.teamProfiles[savedProfile]) {
        this.activeProfileKey = savedProfile;
      } else if (this.config.activeTeamProfile && this.config.teamProfiles && this.config.teamProfiles[this.config.activeTeamProfile]) {
        this.activeProfileKey = this.config.activeTeamProfile;
      } else {
        this.activeProfileKey = 'data_quality';
      }
    },

    getActiveProfileKey() {
      return this.activeProfileKey || 'data_quality';
    },

    getActiveProfile() {
      const key = this.getActiveProfileKey();
      if (this.config && this.config.teamProfiles && this.config.teamProfiles[key]) {
        return this.config.teamProfiles[key];
      }
      return {
        key: 'data_quality',
        name: 'Data Quality',
        label: 'Data Quality Engineering',
        roleTitle: 'Data Quality Engineer',
        editionTag: 'Data Quality Edition',
        subtitle: 'Quality Metrics, Assertions & SLA Governance',
        branding: this.config.branding || {},
        documentTypes: ['Data Quality Validation Rules', 'Data Quality Assessment'],
        subtypes: [
          { id: 'Model Validation', name: 'Model Validation', icon: '🧩', desc: 'dbt models, transformation lineage' },
          { id: 'Table Validation', name: 'Table Validation', icon: '🗄️', desc: 'Physical tables, catalogs, schemas' }
        ],
        requiredFields: this.config.requiredFields || ['rule_name', 'validation_type'],
        optionalFields: this.config.optionalFields || [],
        suggestedInputs: []
      };
    },

    switchTeamProfile(profileKey, rerender = true) {
      if (!this.config.teamProfiles || !this.config.teamProfiles[profileKey]) {
        console.warn('Unknown team profile:', profileKey);
        return;
      }
      this.activeProfileKey = profileKey;
      localStorage.setItem('DQD_ACTIVE_PROFILE', profileKey);

      // Reset filter chip so document list doesn't get stuck filtering by the previous profile's subtype
      this.activeDocValTypeFilter = '';

      // Adapt active branding to the switched team profile palette
      const profile = this.getActiveProfile();
      if (profile && profile.branding) {
        this.config.branding = Object.assign({}, this.config.branding || {}, profile.branding);
        try {
          localStorage.setItem('DQD_CONFIG_OVERRIDE', JSON.stringify(this.config));
        } catch (e) {}
      }

      // Apply branding for active profile
      this.applyBranding();

      // Synchronize navbar dropdown
      const selectEl = document.getElementById('team-profile-select');
      if (selectEl && selectEl.value !== profileKey) {
        selectEl.value = profileKey;
      }

      this.showToast(`Switched workspace to ${profile.label}`, 'info');

      // Re-render current view if requested
      if (rerender && this.currentView) {
        if (this.currentView === 'editor') {
          this.navigateTo('editor', { activeTab: this.currentEditorTab });
        } else {
          this.navigateTo(this.currentView);
        }
      }
    },

    getUserInfo(doc = null) {
      // 1. Author Attribution & Sign-Off Details from config.js (window.DQD_CONFIG)
      const winCfg = (typeof window !== 'undefined' && window.DQD_CONFIG) ? window.DQD_CONFIG : {};
      const winUser = (winCfg.userInfo && typeof winCfg.userInfo === 'object') ? winCfg.userInfo : {};

      const configUsername = (winCfg.username !== undefined && winCfg.username !== null && String(winCfg.username).trim() !== '') 
        ? String(winCfg.username).trim() 
        : ((winUser.username && String(winUser.username).trim() !== '') ? String(winUser.username).trim() : null);

      const configUseremail = (winCfg.useremail !== undefined && winCfg.useremail !== null && String(winCfg.useremail).trim() !== '') 
        ? String(winCfg.useremail).trim() 
        : ((winUser.useremail && String(winUser.useremail).trim() !== '') ? String(winUser.useremail).trim() : null);

      const configUserphone = (winCfg.userphone !== undefined && winCfg.userphone !== null && String(winCfg.userphone).trim() !== '') 
        ? String(winCfg.userphone).trim() 
        : ((winUser.userphone && String(winUser.userphone).trim() !== '') ? String(winUser.userphone).trim() : null);

      // App config / local storage fallbacks
      const appCfg = this.config || {};
      const appUser = appCfg.userInfo || {};
      const fallbackName = configUsername || (appCfg.username && String(appCfg.username).trim()) || (appUser.username && String(appUser.username).trim()) || localStorage.getItem('DQD_USER_NAME') || null;
      const fallbackEmail = configUseremail || (appCfg.useremail && String(appCfg.useremail).trim()) || (appUser.useremail && String(appUser.useremail).trim()) || localStorage.getItem('DQD_USER_EMAIL') || null;
      const fallbackPhone = configUserphone || (appCfg.userphone && String(appCfg.userphone).trim()) || (appUser.userphone && String(appUser.userphone).trim()) || localStorage.getItem('DQD_USER_PHONE') || null;

      // 2. If document has its own userInfo
      if (doc && doc.userInfo && typeof doc.userInfo === 'object') {
        const u = doc.userInfo;
        const uName = (u.username !== undefined && u.username !== null && String(u.username).trim() !== '') ? String(u.username).trim() : fallbackName;
        const uEmail = (u.useremail !== undefined && u.useremail !== null && String(u.useremail).trim() !== '') ? String(u.useremail).trim() : fallbackEmail;
        const uPhone = (u.userphone !== undefined && u.userphone !== null && String(u.userphone).trim() !== '') ? String(u.userphone).trim() : fallbackPhone;
        return {
          username: uName,
          useremail: uEmail,
          userphone: uPhone
        };
      }

      if (doc && (doc.username || doc.useremail || doc.userphone)) {
        return {
          username: (doc.username && String(doc.username).trim()) || fallbackName,
          useremail: (doc.useremail && String(doc.useremail).trim()) || fallbackEmail,
          userphone: (doc.userphone && String(doc.userphone).trim()) || fallbackPhone
        };
      }

      return {
        username: fallbackName,
        useremail: fallbackEmail,
        userphone: fallbackPhone
      };
    },

    saveUserInfo(info = {}) {
      if (!this.config.userInfo) this.config.userInfo = {};
      const uName = info.username ? String(info.username).trim() : null;
      const uEmail = info.useremail ? String(info.useremail).trim() : null;
      const uPhone = info.userphone ? String(info.userphone).trim() : null;

      this.config.userInfo.username = uName;
      this.config.userInfo.useremail = uEmail;
      this.config.userInfo.userphone = uPhone;
      this.config.username = uName;
      this.config.useremail = uEmail;
      this.config.userphone = uPhone;

      if (uName) localStorage.setItem('DQD_USER_NAME', uName);
      else localStorage.removeItem('DQD_USER_NAME');

      if (uEmail) localStorage.setItem('DQD_USER_EMAIL', uEmail);
      else localStorage.removeItem('DQD_USER_EMAIL');

      if (uPhone) localStorage.setItem('DQD_USER_PHONE', uPhone);
      else localStorage.removeItem('DQD_USER_PHONE');

      try {
        localStorage.setItem('DQD_CONFIG_OVERRIDE', JSON.stringify(this.config));
      } catch (e) {}
    },

    deepMerge(target, source) {
      const output = Object.assign({}, target);
      if (this.isObject(target) && this.isObject(source)) {
        Object.keys(source).forEach(key => {
          if (this.isObject(source[key])) {
            if (!(key in target)) Object.assign(output, { [key]: source[key] });
            else output[key] = this.deepMerge(target[key], source[key]);
          } else {
            Object.assign(output, { [key]: source[key] });
          }
        });
      }
      return output;
    },

    isObject(item) {
      return item && typeof item === 'object' && !Array.isArray(item);
    },

    // Apply branding settings live to CSS custom properties and UI
    applyBranding() {
      const profile = this.getActiveProfile();
      const b = Object.assign({}, (profile && profile.branding) || {}, this.config.branding || {});
      const root = document.documentElement;

      const isDark = root.getAttribute('data-theme') === 'dark';
      if (b.primaryColor) root.style.setProperty('--primary-color', b.primaryColor);
      if (b.secondaryColor) root.style.setProperty('--secondary-color', b.secondaryColor);
      if (b.accentColor) root.style.setProperty('--accent-color', b.accentColor);
      if (!isDark) {
        if (b.backgroundColor) root.style.setProperty('--bg-color', b.backgroundColor);
        if (b.textColor) root.style.setProperty('--text-color', b.textColor);
      } else {
        root.style.removeProperty('--bg-color');
        root.style.removeProperty('--text-color');
      }
      if (b.fontFamily) root.style.setProperty('--font-family', b.fontFamily);

      // App name in header & sidebar
      const appNameEl = document.getElementById('sidebar-app-name');
      if (appNameEl) appNameEl.textContent = this.config.appName || 'Data Workspace Documenter';
      document.title = (this.config.appName || 'Data Workspace Documenter') + ' - ' + ((profile && profile.editionTag) || 'Portable Windows Edition');

      // Update sidebar edition tag
      const brandTagEl = document.getElementById('sidebar-brand-tag');
      if (brandTagEl) brandTagEl.textContent = (profile && profile.editionTag) || 'Windows Portable';

      // Synchronize navbar dropdown
      const profileSelect = document.getElementById('team-profile-select');
      if (profileSelect && profileSelect.value !== this.getActiveProfileKey()) {
        profileSelect.value = this.getActiveProfileKey();
      }

      // Helper to resolve default logo/favicon paths to inline data URI in single-file mode
      const resolveInlineAsset = (p) => {
        if (window.DQD_INLINE_LOGO_DATA_URL) {
          const clean = String(p || '').trim();
          if (!clean || clean === './assets/logo.png' || clean === 'assets/logo.png') {
            return window.DQD_INLINE_LOGO_DATA_URL;
          }
        }
        return p;
      };

      // Logo visibility and path
      const logoEl = document.getElementById('sidebar-logo-img');
      if (logoEl) {
        if (b.showLogo === false) {
          logoEl.style.display = 'none';
        } else {
          logoEl.style.display = 'block';
          const logoSrc = resolveInlineAsset(b.logoPath || 'assets/logo.png');
          if (logoSrc) logoEl.src = logoSrc;
        }
      }

      // Favicon from config (matching logo coming from config)
      const faviconHref = resolveInlineAsset(b.faviconPath || b.logoPath || 'assets/logo.png');
      let faviconEl = document.getElementById('app-favicon');
      if (!faviconEl) {
        faviconEl = document.querySelector("link[rel*='icon']");
      }
      if (!faviconEl) {
        faviconEl = document.createElement('link');
        faviconEl.id = 'app-favicon';
        faviconEl.rel = 'icon';
        document.head.appendChild(faviconEl);
      }
      if (faviconHref) {
        faviconEl.href = faviconHref;
        if (faviconHref.endsWith('.png') || faviconHref.startsWith('data:image/png')) {
          faviconEl.type = 'image/png';
        } else if (faviconHref.endsWith('.ico') || faviconHref.startsWith('data:image/x-icon')) {
          faviconEl.type = 'image/x-icon';
        } else if (faviconHref.endsWith('.svg') || faviconHref.startsWith('data:image/svg+xml')) {
          faviconEl.type = 'image/svg+xml';
        }
      }

      // Feature toggles in navigation
      const navScorecards = document.getElementById('nav-scorecards');
      if (navScorecards) {
        navScorecards.style.display = this.config.features.qualityScorecards ? 'flex' : 'none';
      }
      const navDbt = document.getElementById('nav-dbt-import');
      if (navDbt) {
        navDbt.style.display = this.config.features.dbtImport ? 'flex' : 'none';
      }
      const navSearch = document.getElementById('nav-file-search');
      if (navSearch) {
        navSearch.style.display = this.config.features.filesystemSearch ? 'flex' : 'none';
      }
      const navApprovals = document.getElementById('nav-approvals');
      if (navApprovals) {
        navApprovals.style.display = this.config.features.approvals ? 'flex' : 'none';
      }
      const navAudit = document.getElementById('nav-audit');
      if (navAudit) {
        navAudit.style.display = this.config.features.auditTrail ? 'flex' : 'none';
      }
    },

    // ====================================================================
    // SMART AUTOCOMPLETE & MEMORY DICTIONARY (.txt)
    // ====================================================================

    initVocabulary() {
      try {
        const stored = localStorage.getItem('DQD_VOCABULARY');
        if (stored) {
          const parsed = JSON.parse(stored);
          this.vocabulary = Object.assign({}, window.DQD_DEFAULT_VOCABULARY || {}, parsed);
        } else {
          this.vocabulary = JSON.parse(JSON.stringify(window.DQD_DEFAULT_VOCABULARY || {}));
        }
      } catch (e) {
        this.vocabulary = JSON.parse(JSON.stringify(window.DQD_DEFAULT_VOCABULARY || {}));
      }
    },

    saveVocabulary() {
      try {
        localStorage.setItem('DQD_VOCABULARY', JSON.stringify(this.vocabulary));
      } catch (e) {}
    },

    renderDatalists() {
      const container = document.getElementById('dqd-datalists-container');
      if (!container) return;

      const mapping = {
        'dl-teams': this.vocabulary.teams || [],
        'dl-usernames': this.vocabulary.usernames || [],
        'dl-domains': this.vocabulary.domains || [],
        'dl-owners': this.vocabulary.owners || [],
        'dl-reviewers': this.vocabulary.reviewers || [],
        'dl-frequencies': this.vocabulary.frequencies || [],
        'dl-systems': this.vocabulary.systems || [],
        'dl-catalogs': this.vocabulary.catalogs || [],
        'dl-schemas': this.vocabulary.schemas || [],
        'dl-tables': this.vocabulary.tables || [],
        'dl-data-types': this.vocabulary.dataTypes || [],
        'dl-trino-types': this.vocabulary.dataTypes || [],
        'dl-transform-rules': this.vocabulary.transformRules || [],
        'dl-dialects': this.vocabulary.dialects || [],
        'dl-environments': this.vocabulary.environments || [],
        'dl-expected-results': this.vocabulary.expectedResults || [],
        'dl-thresholds': this.vocabulary.thresholds || []
      };

      let html = '';
      for (const [id, values] of Object.entries(mapping)) {
        html += `<datalist id="${id}">`;
        values.forEach(v => {
          html += `<option value="${this.escapeHtml(v)}"></option>`;
        });
        html += `</datalist>`;
      }
      container.innerHTML = html;
    },

    learnUniqueValuesFromDoc(doc) {
      if (!doc) return;
      let newCount = 0;
      const addUnique = (category, val) => {
        if (!val || typeof val !== 'string') return;
        const trimmed = val.trim();
        if (!trimmed) return;
        if (!this.vocabulary[category]) this.vocabulary[category] = [];
        if (!this.vocabulary[category].includes(trimmed)) {
          this.vocabulary[category].push(trimmed);
          newCount++;
        }
      };

      addUnique('teams', doc.team);
      if (Array.isArray(doc.usernames)) {
        doc.usernames.forEach(u => addUnique('usernames', u));
      }
      addUnique('domains', doc.businessDomain);
      addUnique('owners', doc.owner);
      addUnique('reviewers', doc.reviewer);
      addUnique('frequencies', doc.executionFrequency);
      addUnique('expectedResults', doc.expectedResult);
      addUnique('thresholds', doc.threshold);
      addUnique('dialects', doc.sqlDialect);

      if (doc.dataSource) {
        if (doc.dataSource.system) addUnique('systems', doc.dataSource.system);
        addUnique('catalogs', doc.dataSource.catalog);
        addUnique('schemas', doc.dataSource.schema);
        (doc.dataSource.tables || []).forEach(t => addUnique('tables', t));
        (doc.dataSource.tableEntries || []).forEach(e => {
          if (e.catalog) addUnique('catalogs', e.catalog);
          if (e.schema) addUnique('schemas', e.schema);
          if (e.table) addUnique('tables', e.table);
        });
        (doc.dataSource.mappings || []).forEach(m => {
          addUnique('dataTypes', m.dataType);
          addUnique('transformRules', m.rule);
        });
      }

      (doc.rules || []).forEach(r => {
        addUnique('expectedResults', r.expectedResult);
        addUnique('thresholds', r.threshold);
        addUnique('dialects', r.dialect);
      });

      if (newCount > 0) {
        this.saveVocabulary();
        this.renderDatalists();
        this.showToast(`Smart Autocomplete learned ${newCount} new unique value(s)`, 'info');
      }
    },

    exportVocabularyTxt() {
      let text = `# ====================================================================\n# Data Quality Documenter - Smart Autocomplete Vocabulary Dictionary\n# ====================================================================\n# Automatically memorized unique inputs across your data quality documents.\n\n`;
      for (const [category, values] of Object.entries(this.vocabulary)) {
        text += `[${category}]\n`;
        values.forEach(v => {
          text += `${v}\n`;
        });
        text += `\n`;
      }
      this.downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8;' }), 'autocomplete_vocabulary.txt');
      this.showToast('Autocomplete vocabulary exported as .txt', 'success');
    },

    async importVocabularyTxt(file) {
      try {
        const text = await file.text();
        const lines = text.split(/\r?\n/);
        let currentCat = '';
        let count = 0;

        lines.forEach(line => {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('#')) return;

          const matchCat = trimmed.match(/^\[([A-Za-z0-9_]+)\]$/);
          if (matchCat) {
            currentCat = matchCat[1];
            if (!this.vocabulary[currentCat]) this.vocabulary[currentCat] = [];
          } else if (currentCat) {
            if (!this.vocabulary[currentCat].includes(trimmed)) {
              this.vocabulary[currentCat].push(trimmed);
              count++;
            }
          }
        });

        this.saveVocabulary();
        this.renderDatalists();
        this.showToast(`Imported ${count} new unique autocomplete value(s) from .txt`, 'success');
        if (this.currentView === 'settings') this.navigateTo('settings');
      } catch (err) {
        this.showToast('Error importing vocabulary .txt: ' + err.message, 'error');
      }
    },

    getTotalVocabularyTermsCount() {
      let count = 0;
      if (this.vocabulary) {
        Object.values(this.vocabulary).forEach(arr => {
          if (Array.isArray(arr)) count += arr.length;
        });
      }
      return count;
    },

    getAllUserStatistics() {
      const userMap = {};
      const projectsById = {};
      (this.projects || []).forEach(p => {
        if (p && p.id) projectsById[p.id] = p;
      });

      const getOrCreateUser = (rawName) => {
        if (!rawName || !String(rawName).trim()) return null;
        const trimmed = String(rawName).trim();
        const key = trimmed.toLowerCase();
        // Ignore generic placeholder strings
        if (key === 'author' || key === 'user' || key === 'unassigned' || key === 'n/a' || key === 'none' || key === 'null' || key === 'undefined') {
          return null;
        }
        if (!userMap[key]) {
          userMap[key] = {
            key,
            username: trimmed,
            teams: new Set(),
            documents: [],
            roles: new Set(),
            _projectCounts: {},
            modeCounts: { spec: 0, breakdown: 0, hybrid: 0 },
            latestActivity: ''
          };
        } else {
          // If the new name has uppercase/title case and existing is all lowercase, improve display name
          if (trimmed !== trimmed.toLowerCase() && userMap[key].username === userMap[key].username.toLowerCase()) {
            userMap[key].username = trimmed;
          }
        }
        return userMap[key];
      };

      const walkBreakdownOwners = (items, docUserKeys) => {
        if (!Array.isArray(items)) return;
        items.forEach(item => {
          if (!item || typeof item !== 'object') return;
          if (item.owner) {
            const uEntry = getOrCreateUser(item.owner);
            if (uEntry) {
              uEntry.roles.add('Action Owner');
              docUserKeys.add(uEntry.key);
            }
          }
          if (Array.isArray(item.children) && item.children.length > 0) {
            walkBreakdownOwners(item.children, docUserKeys);
          }
        });
      };

      (this.documents || []).forEach(doc => {
        const docUserKeys = new Set();

        // 1. Assigned usernames
        if (Array.isArray(doc.usernames)) {
          doc.usernames.forEach(u => {
            const uEntry = getOrCreateUser(u);
            if (uEntry) {
              uEntry.roles.add('Assignee');
              docUserKeys.add(uEntry.key);
            }
          });
        }

        // 2. Owner
        if (doc.owner) {
          const uEntry = getOrCreateUser(doc.owner);
          if (uEntry) {
            uEntry.roles.add('Owner');
            docUserKeys.add(uEntry.key);
          }
        }

        // 3. Author / CreatedBy
        if (doc.author) {
          const uEntry = getOrCreateUser(doc.author);
          if (uEntry) {
            uEntry.roles.add('Author');
            docUserKeys.add(uEntry.key);
          }
        }

        // 4. Reviewer
        if (doc.reviewer) {
          const uEntry = getOrCreateUser(doc.reviewer);
          if (uEntry) {
            uEntry.roles.add('Reviewer');
            docUserKeys.add(uEntry.key);
          }
        }

        // 5. Approvals reviewers
        if (Array.isArray(doc.approvals)) {
          doc.approvals.forEach(a => {
            if (a.reviewer) {
              const uEntry = getOrCreateUser(a.reviewer);
              if (uEntry) {
                uEntry.roles.add('Approver');
                docUserKeys.add(uEntry.key);
              }
            }
          });
        }

        // 6. Version history authors
        if (Array.isArray(doc.versionHistory)) {
          doc.versionHistory.forEach(v => {
            if (v.author) {
              const uEntry = getOrCreateUser(v.author);
              if (uEntry) {
                uEntry.roles.add('Revision Author');
                docUserKeys.add(uEntry.key);
              }
            }
          });
        }

        // 7. Issues owners
        if (Array.isArray(doc.issues)) {
          doc.issues.forEach(i => {
            if (i.owner) {
              const uEntry = getOrCreateUser(i.owner);
              if (uEntry) {
                uEntry.roles.add('Remediation Owner');
                docUserKeys.add(uEntry.key);
              }
            }
          });
        }

        // 8. Breakdown action item owners
        if (doc.breakdown && Array.isArray(doc.breakdown.items)) {
          walkBreakdownOwners(doc.breakdown.items, docUserKeys);
        }

        const docMode = (doc.docMode === 'breakdown' || doc.docMode === 'hybrid') ? doc.docMode : 'spec';
        const docTs = String(doc.updatedAt || doc.createdAt || '');
        const docProj = doc.projectId ? projectsById[doc.projectId] : null;

        // Link document, team, mode & project to each unique user involved in this document
        docUserKeys.forEach(key => {
          const uEntry = userMap[key];
          if (uEntry) {
            if (doc.team && String(doc.team).trim()) {
              uEntry.teams.add(String(doc.team).trim());
            }
            if (!uEntry.documents.some(d => d.id === doc.id)) {
              uEntry.documents.push(doc);
              uEntry.modeCounts[docMode] = (uEntry.modeCounts[docMode] || 0) + 1;
              if (docTs && docTs > uEntry.latestActivity) {
                uEntry.latestActivity = docTs;
              }
              if (docProj) {
                uEntry._projectCounts[docProj.id] = (uEntry._projectCounts[docProj.id] || 0) + 1;
              }
            }
          }
        });
      });

      // Finalize sorted related projects array for each user
      Object.values(userMap).forEach(uEntry => {
        uEntry.projects = Object.keys(uEntry._projectCounts)
          .map(pid => {
            const p = projectsById[pid];
            if (!p) return null;
            return {
              id: p.id,
              name: p.name || 'Untitled Project',
              icon: p.icon || '📁',
              iconImage: p.iconImage || '',
              color: p.color || '#5B5CE6',
              docCount: uEntry._projectCounts[pid]
            };
          })
          .filter(Boolean)
          .sort((a, b) => b.docCount - a.docCount || a.name.localeCompare(b.name));
        delete uEntry._projectCounts;
      });

      return userMap;
    },

    getUserRolesInDocument(username, doc) {
      if (!doc) return [];
      const normUser = String(username || '').trim().toLowerCase();
      const roles = new Set();

      if (doc.owner && String(doc.owner).trim().toLowerCase() === normUser) {
        roles.add('Owner');
      }
      if (doc.author && String(doc.author).trim().toLowerCase() === normUser) {
        roles.add('Author');
      }
      if (doc.reviewer && String(doc.reviewer).trim().toLowerCase() === normUser) {
        roles.add('Reviewer');
      }
      if (Array.isArray(doc.usernames) && doc.usernames.some(u => String(u || '').trim().toLowerCase() === normUser)) {
        roles.add('Assignee');
      }
      if (Array.isArray(doc.approvals) && doc.approvals.some(a => String(a.reviewer || '').trim().toLowerCase() === normUser)) {
        roles.add('Approver');
      }
      if (Array.isArray(doc.versionHistory) && doc.versionHistory.some(v => String(v.author || '').trim().toLowerCase() === normUser)) {
        roles.add('Revision Author');
      }
      if (Array.isArray(doc.issues) && doc.issues.some(i => String(i.owner || '').trim().toLowerCase() === normUser)) {
        roles.add('Remediation Owner');
      }
      const hasBrkOwner = (items) => Array.isArray(items) && items.some(it =>
        (it && String(it.owner || '').trim().toLowerCase() === normUser) || hasBrkOwner(it?.children)
      );
      if (doc.breakdown && hasBrkOwner(doc.breakdown.items)) {
        roles.add('Action Owner');
      }

      return roles.size > 0 ? Array.from(roles) : ['Contributor'];
    },

    getAllTeams() {
      const teams = new Set();
      this.documents.forEach(doc => {
        if (doc.team && String(doc.team).trim()) {
          teams.add(String(doc.team).trim());
        }
      });
      return Array.from(teams);
    },

    // ====================================================================
    // 2. LOCAL PERSISTENCE (IndexedDB & Fallback)
    // ====================================================================

    initDatabase() {
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) {
          console.warn('IndexedDB unavailable. Using memory/localStorage fallback.');
          resolve();
          return;
        }

        const request = window.indexedDB.open('DQD_Database_v1', 5);

        request.onupgradeneeded = (e) => {
          const db = e.target.result;
          const stores = ['documents', 'rules', 'templates', 'executions', 'issues', 'audit', 'settings', 'sql_assertions', 'breakdowns', 'projects'];
          stores.forEach(s => {
            if (!db.objectStoreNames.contains(s)) {
              if (s === 'audit') {
                db.createObjectStore(s, { keyPath: 'id', autoIncrement: true });
              } else {
                db.createObjectStore(s, { keyPath: 'id' });
              }
            }
          });
        };

        request.onsuccess = (e) => {
          this.db = e.target.result;
          resolve();
        };

        request.onerror = (e) => {
          console.warn('IndexedDB open error. Proceeding with fallback.', e);
          resolve();
        };
      });
    },

    // IndexedDB Operations Helper
    dbPut(storeName, item) {
      return new Promise((resolve, reject) => {
        if (!this.db) {
          this.fallbackPut(storeName, item);
          resolve(item);
          return;
        }
        try {
          const tx = this.db.transaction(storeName, 'readwrite');
          const store = tx.objectStore(storeName);
          const req = store.put(item);
          req.onsuccess = () => resolve(item);
          req.onerror = (e) => reject(e);
        } catch (e) {
          this.fallbackPut(storeName, item);
          resolve(item);
        }
      });
    },

    dbGetAll(storeName) {
      return new Promise((resolve) => {
        if (!this.db) {
          resolve(this.fallbackGetAll(storeName));
          return;
        }
        try {
          const tx = this.db.transaction(storeName, 'readonly');
          const store = tx.objectStore(storeName);
          const req = store.getAll();
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => resolve(this.fallbackGetAll(storeName));
        } catch (e) {
          resolve(this.fallbackGetAll(storeName));
        }
      });
    },

    dbDelete(storeName, id) {
      return new Promise((resolve, reject) => {
        if (!this.db) {
          this.fallbackDelete(storeName, id);
          resolve();
          return;
        }
        try {
          const tx = this.db.transaction(storeName, 'readwrite');
          const store = tx.objectStore(storeName);
          const req = store.delete(id);
          req.onsuccess = () => resolve();
          req.onerror = (e) => reject(e);
        } catch (e) {
          this.fallbackDelete(storeName, id);
          resolve();
        }
      });
    },

    dbClear(storeName) {
      return new Promise((resolve, reject) => {
        if (!this.db) {
          try { localStorage.removeItem('DQD_STORE_' + storeName); } catch (_) {}
          resolve();
          return;
        }
        try {
          const tx = this.db.transaction(storeName, 'readwrite');
          const store = tx.objectStore(storeName);
          const req = store.clear();
          req.onsuccess = () => resolve();
          req.onerror = (e) => reject(e);
        } catch (e) {
          try { localStorage.removeItem('DQD_STORE_' + storeName); } catch (_) {}
          resolve();
        }
      });
    },

    // Fallback store in localStorage
    fallbackGetAll(storeName) {
      try {
        const raw = localStorage.getItem('DQD_STORE_' + storeName);
        return raw ? JSON.parse(raw) : [];
      } catch (e) {
        return [];
      }
    },

    fallbackPut(storeName, item) {
      try {
        const all = this.fallbackGetAll(storeName);
        const idx = all.findIndex(x => x.id === item.id);
        if (idx >= 0) all[idx] = item;
        else all.push(item);
        localStorage.setItem('DQD_STORE_' + storeName, JSON.stringify(all));
      } catch (e) {}
    },

    fallbackDelete(storeName, id) {
      try {
        const all = this.fallbackGetAll(storeName);
        const filtered = all.filter(x => x.id !== id);
        localStorage.setItem('DQD_STORE_' + storeName, JSON.stringify(filtered));
      } catch (e) {}
    },

    // Seed initial templates, sample document, and rules
    async loadInitialData() {
      // 1. Documents (Clean slate: delete all generated and sample documents, keep templates intact)
      const purgeKey = 'DQD_PURGE_ALL_DOCS_V3';
      if (!localStorage.getItem(purgeKey)) {
        const existingDocs = await this.dbGetAll('documents');
        for (const d of existingDocs) {
          if (d && d.id) await this.dbDelete('documents', d.id);
        }
        localStorage.removeItem('DQD_STORE_documents');

        const existingExecs = await this.dbGetAll('executions');
        for (const ex of existingExecs) {
          if (ex && ex.id) await this.dbDelete('executions', ex.id);
        }
        localStorage.removeItem('DQD_STORE_executions');
        this.executions = [];

        const existingIssues = await this.dbGetAll('issues');
        for (const iss of existingIssues) {
          if (iss && iss.id) await this.dbDelete('issues', iss.id);
        }
        localStorage.removeItem('DQD_STORE_issues');
        this.issues = [];

        localStorage.setItem(purgeKey, 'true');
        this.documents = [];
      } else {
        this.documents = await this.dbGetAll('documents');
      }

      // If user removed DQD_DEFAULT_DOC, ensure no sample document remains
      if (!window.DQD_DEFAULT_DOC) {
        this.documents = this.documents.filter(d => !d.id.startsWith('DOC-202610-001') && !d.id.startsWith('DOC-20261012-TRINO'));
      }

      // Sanitize documents: eliminate placeholder 'Author' from version history or author fields
      this.documents.forEach(d => {
        if (d && Array.isArray(d.versionHistory)) {
          d.versionHistory.forEach(v => {
            if (v && v.author && String(v.author).trim().toLowerCase() === 'author') {
              v.author = d.owner || (Array.isArray(d.usernames) && d.usernames[0]) || '';
            }
          });
        }
        if (d && d.author && String(d.author).trim().toLowerCase() === 'author') {
          d.author = d.owner || (Array.isArray(d.usernames) && d.usernames[0]) || '';
        }
      });

      // 2. Templates (Clean slate: remove all default templates, keep user-created custom templates)
      this.templates = await this.dbGetAll('templates');
      try {
        this.projects = (await this.dbGetAll('projects')) || [];
      } catch (e) {
        this.projects = [];
      }
      const cleanTplKey = 'DQD_REMOVED_DEFAULT_TEMPLATES_V2';
      if (!localStorage.getItem(cleanTplKey)) {
        const customTemplates = [];
        for (const tpl of this.templates) {
          const isCustom = tpl.isCustom || (tpl.id && tpl.id.startsWith('tpl-custom-'));
          if (!isCustom) {
            await this.dbDelete('templates', tpl.id);
          } else {
            customTemplates.push(tpl);
          }
        }
        this.templates = customTemplates;
        localStorage.setItem(cleanTplKey, 'true');
      } else {
        this.templates = this.templates.filter(tpl => tpl.isCustom || (tpl.id && tpl.id.startsWith('tpl-custom-')));
      }

      // 3. Rules Catalog
      this.rules = await this.dbGetAll('rules');
      if (this.rules.length === 0) {
        // Seed standard rules
        const defaultRules = [
          {
            id: "RULE-COMP-001",
            name: "Mandatory Customer Identifier",
            dimension: "Completeness",
            severity: "Critical",
            description: "Ensures CUSTOMER_ID is never NULL in customer master.",
            sql: "SELECT COUNT(*) FROM DIM_CUSTOMER WHERE CUSTOMER_ID IS NULL;",
            expectedResult: "0 rows returned",
            threshold: "0",
            owner: "Ahmed Hassan",
            dialect: "Snowflake"
          },
          {
            id: "RULE-UNIQ-001",
            name: "Unique Transaction UUID",
            dimension: "Uniqueness",
            severity: "Critical",
            description: "Checks that each financial transaction record has a distinct UUID.",
            sql: "SELECT TRANSACTION_ID, COUNT(*) FROM FACT_TRANSACTIONS GROUP BY TRANSACTION_ID HAVING COUNT(*) > 1;",
            expectedResult: "0 duplicates found",
            threshold: "0",
            owner: "Tarek Mostafa",
            dialect: "PostgreSQL"
          },
          {
            id: "RULE-VAL-001",
            name: "Email RFC-5322 Syntax Validity",
            dimension: "Validity",
            severity: "High",
            description: "Validates email syntax against RFC standard pattern.",
            sql: "SELECT CUSTOMER_ID, EMAIL FROM DIM_CUSTOMER WHERE EMAIL IS NOT NULL AND EMAIL NOT RLIKE '^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\\.[a-zA-Z0-9-.]+$';",
            expectedResult: "0 rows",
            threshold: "0",
            owner: "Ahmed Hassan",
            dialect: "Snowflake"
          },
          {
            id: "RULE-ACC-001",
            name: "Order Balance Total Accuracy",
            dimension: "Accuracy",
            severity: "Critical",
            description: "Verifies ORDER_TOTAL equals SUM(LINE_ITEM_TOTAL) + TAX - DISCOUNT.",
            sql: "SELECT ORDER_ID FROM FACT_ORDERS WHERE ABS(ORDER_TOTAL - (SUBTOTAL + TAX - DISCOUNT)) > 0.01;",
            expectedResult: "0 rows with balance discrepancy",
            threshold: "0.01",
            owner: "Elena Rostova",
            dialect: "PostgreSQL"
          },
          {
            id: "RULE-REC-001",
            name: "Gross Daily Revenue Reconciliation",
            dimension: "Reconciliation",
            severity: "Critical",
            description: "Reconciles Stripe gateway settlement against ERP GL balances.",
            sql: "WITH src AS (SELECT SUM(AMT) AS s_tot FROM STRIPE_CHARGES WHERE DATE = CURRENT_DATE - 1),\ntgt AS (SELECT SUM(AMT) AS t_tot FROM GL_POSTINGS WHERE DATE = CURRENT_DATE - 1)\nSELECT (s_tot - t_tot) AS variance FROM src CROSS JOIN tgt WHERE ABS(s_tot - t_tot) > 1.00;",
            expectedResult: "Variance < $1.00",
            threshold: "1.00",
            owner: "Elena Rostova",
            dialect: "PostgreSQL"
          },
          {
            id: "RULE-FRESH-001",
            name: "Warehouse Inventory Snapshot Freshness",
            dimension: "Freshness",
            severity: "High",
            description: "Ensures snapshot update timestamp arrived within 2 hours.",
            sql: "SELECT MAX(SNAPSHOT_TIME) AS latest_sync FROM FACT_INVENTORY HAVING TIMESTAMPDIFF(MINUTE, MAX(SNAPSHOT_TIME), CURRENT_TIMESTAMP()) > 120;",
            expectedResult: "Lag minutes <= 120",
            threshold: "120",
            owner: "Liam O'Connor",
            dialect: "ANSI SQL"
          }
        ];
        for (const r of defaultRules) {
          await this.dbPut('rules', r);
        }
        this.rules = defaultRules;
      }

      // 4. Executions & Issues
      this.executions = await this.dbGetAll('executions');
      if (this.executions.length === 0 && this.documents.length > 0 && this.documents[0].executions) {
        this.executions = this.documents[0].executions;
        for (const ex of this.executions) {
          await this.dbPut('executions', ex);
        }
      }

      this.issues = await this.dbGetAll('issues');
      if (this.issues.length === 0 && this.documents.length > 0 && this.documents[0].issues) {
        this.issues = this.documents[0].issues;
        for (const iss of this.issues) {
          await this.dbPut('issues', iss);
        }
      }

      // 5. Audit logs
      this.auditLogs = await this.dbGetAll('audit');
      if (this.auditLogs.length === 0 && localStorage.getItem('DQD_AUDIT_CLEARED') !== '1') {
        await this.logAudit('System Initialized', 'Local workspace initialized with standard schema and rules', 'System');
      }

      // 6. SQL Assertion Library (by default not have anything)
      this.sqlAssertions = await this.dbGetAll('sql_assertions');
      if (this.sqlAssertions.length === 0) {
        const diskQueries = await this.fetchJsonOrDefault('sql_assertions.json', []);
        if (Array.isArray(diskQueries) && diskQueries.length > 0) {
          for (const q of diskQueries) {
            await this.dbPut('sql_assertions', q);
          }
          this.sqlAssertions = diskQueries;
        } else {
          this.sqlAssertions = []; // Empty by default
        }
      }

      // 6b. Universal Breakdowns Studio -> Auto-migrate into Unified Documents
      this.breakdowns = await this.dbGetAll('breakdowns');
      if (!Array.isArray(this.breakdowns)) this.breakdowns = [];
      if (typeof this.migrateLegacyBreakdownsToDocuments === 'function') {
        await this.migrateLegacyBreakdownsToDocuments();
      }

      // 7. Universal Header Search Keywords Catalog
      let defaultKeywords = window.DQD_SEARCH_KEYWORDS || window.DQD_DEFAULT_SEARCH_KEYWORDS || [];
      if (defaultKeywords.length === 0) {
        defaultKeywords = await this.fetchJsonOrDefault('search_keywords.json', []);
      }
      this.searchKeywords = defaultKeywords;
    },

    async fetchJsonOrDefault(path, defaultVal) {
      if (window.DQD_SINGLE_FILE_MODE) {
        return defaultVal;
      }
      try {
        const resp = await fetch(path);
        if (resp.ok) {
          return await resp.json();
        }
      } catch (e) {
        console.warn('Could not fetch ' + path + ', using default fallback.', e);
      }
      return defaultVal;
    },

    // Audit Logging Helper
    async logAudit(action, details, actor = 'Data Quality Engineer', targetId = '') {
      const entry = {
        timestamp: new Date().toISOString(),
        action,
        details,
        actor,
        targetId
      };
      await this.dbPut('audit', entry);
      this.auditLogs.unshift(entry);
    },

    // ====================================================================
    // DROPDOWN POSITIONING SYSTEM
    // ====================================================================

    closeAllEditorDropdowns() {
      document.querySelectorAll('.editor-dropdown.open').forEach(dd => {
        dd.classList.remove('open', 'dropup');
        dd.querySelector('.dropdown-toggle')?.setAttribute('aria-expanded', 'false');
        const tr = dd.closest('tr');
        if (tr) tr.style.zIndex = '';
        const tableCont = dd.closest('#documents-table-container');
        if (tableCont) tableCont.classList.remove('dropdown-open-active');
      });
    },

    toggleEditorDropdown(dd, e) {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      const toggleBtn = dd.querySelector('.dropdown-toggle');
      const menu = dd.querySelector('.dropdown-menu');
      if (!toggleBtn || !menu) return;

      const isAlreadyOpen = dd.classList.contains('open');
      this.closeAllEditorDropdowns();

      if (!isAlreadyOpen) {
        // Check if button is near bottom of viewport to decide dropup vs dropdown
        const rect = toggleBtn.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        // If less than 280px below and more room above, open as dropup
        if (spaceBelow < 280 && rect.top > spaceBelow) {
          dd.classList.add('dropup');
        } else {
          dd.classList.remove('dropup');
        }

        // Elevate parent row and table container
        const tr = dd.closest('tr');
        if (tr) tr.style.zIndex = '100';
        const tableCont = dd.closest('#documents-table-container');
        if (tableCont) tableCont.classList.add('dropdown-open-active');

        dd.classList.add('open');
        toggleBtn.setAttribute('aria-expanded', 'true');
      }
    },

    // ====================================================================
    // 3. NAVIGATION & VIEW SWITCHING
    // ====================================================================

    navigateTo(viewName, params = {}) {
      this.closeAllEditorDropdowns();
      this.currentView = viewName;

      // Update sidebar active class & ensure parent section is expanded
      document.querySelectorAll('.nav-item').forEach(el => {
        const isActive = el.dataset.view === viewName;
        el.classList.toggle('active', isActive);
        if (isActive) {
          const parentSection = el.closest('.nav-section-group');
          if (parentSection && parentSection.classList.contains('collapsed')) {
            parentSection.classList.remove('collapsed');
            if (typeof this.saveSidebarSectionStates === 'function') {
              this.saveSidebarSectionStates();
            }
          }
        }
      });

      // Update Topbar Title
      const profile = this.getActiveProfile();
      const titleMap = {
        'dashboard': ['Dashboard', profile.subtitle || 'Quality Metrics & Workspace Overview'],
        'how-to-use': ['How To Use', 'Multi-Discipline Engineering Guides & Platform Manual'],
        'documents': ['Document Library', `Manage ${profile.name} Documents & Specifications`],
        'projects': ['Projects & Collections', 'Organize Documents, Breakdowns, Tags & Selective Project Packs'],
        'action-tracker': ['Action Tracker', 'Cross-Document Breakdown Actions, Owners & Reference Dates'],
        'users': ['User & Team Directory', 'Explore Documents by Assigned Team Members and Author Attribution'],
        'editor': [this.currentDoc && this.currentDoc.id ? 'Edit Document' : 'Create New Document', `Author ${profile.label} Specification, Mappings & Logic`],
        'breakdown-studio': ['Breakdown Generator', 'Universal Modular Breakdown Studio — Build, Edit, Import & Export PDF Breakdowns'],
        'templates': ['Document Templates', `Standardized Templates for ${profile.label}`],
        'sql-library': ['SQL Library & Workbench', `${profile.name} Queries Across Supported Dialects`],
        'file-search': ['Local File & Filesystem Search', 'Search Saved Documents & Local System Folders'],
        'pdf-import': ['PDF Import & Auto Field Mapping', 'Extract Text & Heuristic Recognition into Fields'],
        'dbt-import': ['dbt Artifacts Import', 'Parse manifest.json, run_results & catalog.json'],
        'scorecards': ['Workspace Analytics', 'Documents, Projects, Breakdown Actions, Tables & SQL Usage'],
        'analytics': ['Workspace Analytics', 'Documents, Projects, Breakdown Actions, Tables & SQL Usage'],
        'approvals': ['Approvals & Governance', 'Review Workflow, Sign-Offs & Change Controls'],
        'audit': ['Audit History', 'Local Browser Activity Log & Change Trails'],
        'settings': ['Settings & Configuration', 'Branding, Field Requirements & Portable Export']
      };

      const titleInfo = titleMap[viewName] || [(profile ? `${profile.name} Documenter` : (this.config.appName || 'Data Workspace Documenter')), ''];
      document.getElementById('current-view-title').textContent = titleInfo[0];
      document.getElementById('current-view-subtitle').textContent = titleInfo[1];

      // Render view content
      const container = document.getElementById('main-content-view');
      container.scrollTop = 0;

      switch (viewName) {
        case 'dashboard':
          this.renderDashboard(container);
          break;
        case 'how-to-use':
          this.renderHowToUse(container, params);
          break;
        case 'documents':
          this.renderDocuments(container);
          break;
        case 'projects':
          this.renderProjects?.(container);
          break;
        case 'action-tracker':
          this.renderActionTracker?.(container);
          break;
        case 'users':
          this.renderUserDirectory(container);
          break;
        case 'editor':
          this.renderEditor(container, params);
          break;
        case 'breakdown-studio':
          if (params && params.legacyStandalone && typeof this.renderBreakdownStudio === 'function') {
            this.renderBreakdownStudio(container, params);
          } else if (params && params.subView === 'library') {
            this.activeDocModeFilter = 'breakdown';
            this.currentView = 'documents';
            this.renderDocuments(container);
          } else {
            const mode = (params && params.createMode) || 'wbs';
            if (params && params.subView === 'studio' && this.currentDoc && (this.currentDoc.docMode === 'breakdown' || this.currentDoc.docMode === 'hybrid')) {
              this.currentEditorTab = this.currentEditorTab || 'tab-breakdown';
            } else if (typeof this.createUnifiedDocument === 'function') {
              this.currentDoc = this.createUnifiedDocument('breakdown', mode);
              this.currentEditorTab = 'tab-breakdown';
            }
            this.currentView = 'editor';
            document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
            document.getElementById('nav-editor')?.classList.add('active');
            this.renderEditor(container, { docMode: 'breakdown', createMode: mode, activeTab: 'tab-breakdown' });
          }
          break;
        case 'templates':
          this.renderTemplates(container);
          break;
        case 'sql-library':
          this.renderSqlLibrary(container);
          break;
        case 'rules':
        case 'executions':
        case 'issues':
          this.currentView = 'dashboard';
          this.renderDashboard(container);
          break;
        case 'file-search':
          this.renderFileSearch(container);
          break;
        case 'pdf-import':
          this.renderPdfImport(container);
          break;
        case 'dbt-import':
          this.renderDbtImport(container);
          break;
        case 'scorecards':
        case 'analytics':
          this.renderScorecards(container);
          break;
        case 'approvals':
          this.renderApprovals(container);
          break;
        case 'audit':
          this.renderAudit(container);
          break;
        case 'settings':
          this.renderSettings(container);
          break;
        default:
          container.innerHTML = `<div class="card"><div class="card-body">View "${viewName}" not found.</div></div>`;
      }
    },

    updateSidebarBadges() {
      const docCount = document.getElementById('badge-doc-count');
      if (docCount) docCount.textContent = this.documents.length;

      const projBadge = document.getElementById('badge-projects-count');
      if (projBadge) projBadge.textContent = Array.isArray(this.projects) ? this.projects.length : 0;

      const actionsBadge = document.getElementById('badge-actions-count');
      if (actionsBadge) {
        const actionTotal = typeof this.collectAllBreakdownActions === 'function'
          ? this.collectAllBreakdownActions().length
          : 0;
        actionsBadge.textContent = actionTotal;
      }

      const usersBadge = document.getElementById('badge-users-count');
      if (usersBadge) usersBadge.textContent = Object.keys(this.getAllUserStatistics()).length;

      const sqlBadge = document.getElementById('badge-sql-library-count');
      if (sqlBadge) {
        sqlBadge.textContent = this.sqlAssertions ? this.sqlAssertions.length : 0;
      }

      const brkBadge = document.getElementById('badge-breakdowns-count');
      if (brkBadge) {
        brkBadge.textContent = Array.isArray(this.breakdowns) ? this.breakdowns.length : 0;
      }

      const bellBadge = document.getElementById('badge-audit-bell');
      if (bellBadge) {
        const recentCount = Array.isArray(this.auditLogs) ? Math.min(99, this.auditLogs.length) : 0;
        bellBadge.textContent = recentCount;
        bellBadge.style.display = recentCount > 0 ? 'inline-flex' : 'none';
      }

      const uInfo = typeof this.getUserInfo === 'function' ? this.getUserInfo() : {};
      const displayName = (uInfo && uInfo.username) ? uInfo.username : 'Workspace';
      const userNameEl = document.getElementById('topbar-user-name');
      if (userNameEl) userNameEl.textContent = displayName;
      const avatarEl = document.getElementById('topbar-user-initial');
      if (avatarEl) avatarEl.textContent = displayName.trim().charAt(0).toUpperCase() || 'W';
    },

    // ====================================================================
    // 4. ATTACH GLOBAL EVENTS
    // ====================================================================

    attachGlobalEvents() {
      // Sidebar Toggle & Collapse System
      this.initSidebarToggle();
      this.initSidebarSectionCollapsing();

      // Sidebar navigation clicks
      document.querySelectorAll('.nav-item').forEach(el => {
        el.addEventListener('click', (e) => {
          e.preventDefault();
          const view = el.dataset.view;
          if (view === 'editor') {
            this.currentDoc = null; // New document
            this.currentEditorTab = 'tab-meta';
          }
          // On mobile viewports, automatically close the drawer after selecting a view
          document.getElementById('app-container')?.classList.remove('sidebar-mobile-open');
          this.navigateTo(view);
        });
      });

      // Team Profile Workspace Switcher
      const profileSelect = document.getElementById('team-profile-select');
      if (profileSelect) {
        profileSelect.addEventListener('change', (e) => {
          this.switchTeamProfile(e.target.value, true);
        });
      }

      // Quick new document
      document.getElementById('btn-quick-new-doc').addEventListener('click', () => {
        this.currentDoc = null;
        this.currentEditorTab = 'tab-meta';
        this.navigateTo('editor');
      });

      // Quick backup
      document.getElementById('btn-quick-backup').addEventListener('click', () => {
        this.exportCompleteBackup();
      });

      // Quick Import .dldoc / JSON file
      const btnQuickImport = document.getElementById('btn-quick-import-dldoc') || document.getElementById('btn-quick-import-dqdoc');
      const inputQuickImport = document.getElementById('input-quick-import-file');
      if (btnQuickImport && inputQuickImport) {
        btnQuickImport.addEventListener('click', () => {
          inputQuickImport.click();
        });
        inputQuickImport.addEventListener('change', (e) => {
          if (e.target.files && e.target.files[0]) {
            this.importDocumentDataFile(e.target.files[0]);
            inputQuickImport.value = '';
          }
        });
      }

      // Real-Time Global search bar with live dropdown
      const searchInput = document.getElementById('global-search-input');
      const searchDropdown = document.getElementById('global-search-dropdown');
      if (searchInput && searchDropdown) {
        searchInput.addEventListener('input', () => {
          const q = searchInput.value.trim();
          this.renderGlobalSearchDropdown(q, searchDropdown);
        });
        searchInput.addEventListener('focus', () => {
          const q = searchInput.value.trim();
          if (q.length >= 2) this.renderGlobalSearchDropdown(q, searchDropdown);
        });
        searchInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            searchDropdown.style.display = 'none';
            const q = searchInput.value.trim();
            if (q) {
              if (typeof this.openDeepSearchModal === 'function') this.openDeepSearchModal(q);
              else this.showFullSearchResultsModal(q);
            }
          } else if (e.key === 'Escape') {
            searchDropdown.style.display = 'none';
          }
        });
        document.addEventListener('click', (e) => {
          if (!e.target.closest('.navbar-search')) {
            searchDropdown.style.display = 'none';
          }
        });
      }

      // Global outside-click and Escape listeners for action dropdowns
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.editor-dropdown')) {
          this.closeAllEditorDropdowns();
        }
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          this.closeAllEditorDropdowns();
        } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'F' || e.key === 'f')) {
          e.preventDefault();
          this.openDeepSearchModal?.('');
        }
      });

      // Global screenshot paste listener (Ctrl+V) when in document editor
      window.addEventListener('paste', (e) => {
        if (this.currentView === 'editor' && e.clipboardData && e.clipboardData.items) {
          const items = e.clipboardData.items;
          for (let i = 0; i < items.length; i++) {
            if (items[i].type.indexOf('image') !== -1) {
              const file = items[i].getAsFile();
              if (file) {
                this.handleScreenshotFile(file, `clipboard_screenshot_${Date.now()}.png`);
                break;
              }
            }
          }
        }
      });

      // Modal close button & backdrop
      document.getElementById('modal-btn-close').addEventListener('click', () => this.closeModal());
      document.getElementById('app-modal').addEventListener('click', (e) => {
        if (e.target.id === 'app-modal') this.closeModal();
      });

      // Theme Toggle (Light / Dark)
      const savedTheme = localStorage.getItem('dqd_theme') || 'light';
      document.documentElement.setAttribute('data-theme', savedTheme);
      document.getElementById('btn-toggle-theme')?.addEventListener('click', () => {
        const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        const next = cur === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        try { localStorage.setItem('dqd_theme', next); } catch (e) {}
        if (next === 'light') {
          this.applyBranding();
        } else {
          document.documentElement.style.removeProperty('--bg-color');
          document.documentElement.style.removeProperty('--text-color');
        }
        this.showToast(`Switched to ${next === 'dark' ? 'Dark' : 'Light'} mode`, 'info');
      });

      // Topbar Notification Bell, Profile Pill & Sidebar Promo Quick Guide
      document.getElementById('btn-topbar-notifications')?.addEventListener('click', () => this.navigateTo('audit'));
      document.getElementById('btn-topbar-profile')?.addEventListener('click', () => this.navigateTo('settings'));
      document.getElementById('btn-sidebar-quick-guide')?.addEventListener('click', () => this.navigateTo('how-to-use'));

      // Delegated click handlers (replaces legacy inline onclick attributes)
      document.addEventListener('click', (e) => {
        const ssThumb = e.target.closest('.screenshot-thumb-box[data-action="view-screenshot"]');
        if (ssThumb && ssThumb.dataset.id) {
          this.viewScreenshotModal(ssThumb.dataset.id);
          return;
        }
      });

      // Enhancements hook (Command Palette, Ctrl+S, Ctrl+Z, Esc, Autosave)
      if (typeof this.initWorkspaceEnhancements === 'function') {
        this.initWorkspaceEnhancements();
      }
    },

    initSidebarToggle() {
      const btnToggle = document.getElementById('btn-toggle-sidebar');
      const btnCollapse = document.getElementById('btn-collapse-sidebar');
      const btnExpandRail = document.getElementById('btn-expand-sidebar-rail');
      const backdrop = document.getElementById('sidebar-backdrop');
      const appContainer = document.getElementById('app-container');
      const sidebar = document.getElementById('sidebar');

      // Populate tooltip attributes on any nav items that might lack them
      document.querySelectorAll('.nav-item').forEach(item => {
        if (!item.getAttribute('data-tooltip')) {
          const textSpan = item.querySelector('span:not(.nav-icon):not(.nav-badge)');
          if (textSpan) {
            item.setAttribute('data-tooltip', textSpan.textContent.trim());
          }
        }
      });

      // Restore saved collapsed state for desktop viewports
      const isSavedCollapsed = localStorage.getItem('dqd_sidebar_collapsed') === 'true';
      if (isSavedCollapsed && window.innerWidth > 900) {
        appContainer?.classList.add('sidebar-collapsed');
        sidebar?.classList.add('collapsed');
        this.updateSidebarToggleTitles(true);
      } else {
        this.updateSidebarToggleTitles(false);
      }

      const handleToggle = () => {
        this.toggleSidebar();
      };

      btnToggle?.addEventListener('click', handleToggle);
      btnCollapse?.addEventListener('click', handleToggle);
      btnExpandRail?.addEventListener('click', handleToggle);

      // Close mobile drawer when clicking the backdrop
      backdrop?.addEventListener('click', () => {
        appContainer?.classList.remove('sidebar-mobile-open');
      });

      // Keyboard shortcut: Ctrl + B or Cmd + B to toggle navigation sidebar
      window.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
          const activeTag = document.activeElement?.tagName;
          if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && !document.activeElement?.isContentEditable) {
            e.preventDefault();
            this.toggleSidebar();
          }
        }
      });
    },

    updateSidebarToggleTitles(isCollapsed) {
      const btnToggle = document.getElementById('btn-toggle-sidebar');
      const btnCollapse = document.getElementById('btn-collapse-sidebar');
      const btnExpandRail = document.getElementById('btn-expand-sidebar-rail');
      const title = isCollapsed ? 'Expand Sidebar (Ctrl+B)' : 'Collapse Sidebar (Ctrl+B)';
      if (btnToggle) btnToggle.title = title;
      if (btnCollapse) btnCollapse.title = title;
      if (btnExpandRail) btnExpandRail.title = title;
    },

    toggleSidebar() {
      const appContainer = document.getElementById('app-container');
      const sidebar = document.getElementById('sidebar');
      if (!appContainer || !sidebar) return;

      if (window.innerWidth <= 900) {
        // Mobile / Small Screen: Toggle off-canvas drawer
        appContainer.classList.toggle('sidebar-mobile-open');
      } else {
        // Desktop: Toggle between full width (260px) and collapsed icon rail (72px)
        const isCollapsed = appContainer.classList.toggle('sidebar-collapsed');
        sidebar.classList.toggle('collapsed', isCollapsed);
        localStorage.setItem('dqd_sidebar_collapsed', isCollapsed ? 'true' : 'false');
        this.updateSidebarToggleTitles(isCollapsed);
      }
    },

    initSidebarSectionCollapsing() {
      // Default: Only 'core' is opened; 'rules', 'discovery', and 'governance' are collapsed by default
      const defaultCollapsed = ['rules', 'discovery', 'governance'];
      let collapsedSections = null;
      try {
        const stored = localStorage.getItem('dqd_sidebar_sections_collapsed');
        if (stored !== null) collapsedSections = JSON.parse(stored);
      } catch (err) {
        collapsedSections = null;
      }

      if (!Array.isArray(collapsedSections)) {
        collapsedSections = defaultCollapsed;
      }

      const sectionGroups = document.querySelectorAll('.nav-section-group');
      sectionGroups.forEach(group => {
        const secId = group.dataset.sectionId;
        const header = group.querySelector('.nav-section-header');

        // Apply collapsed state (unless the active view lives within this section)
        if (secId) {
          const shouldCollapse = collapsedSections.includes(secId);
          const hasActiveItem = group.querySelector('.nav-item.active');
          if (shouldCollapse && !hasActiveItem) {
            group.classList.add('collapsed');
          } else {
            group.classList.remove('collapsed');
          }
        }

        if (header) {
          header.addEventListener('click', (e) => {
            e.preventDefault();
            group.classList.toggle('collapsed');
            this.saveSidebarSectionStates();
          });
        }
      });
    },

    saveSidebarSectionStates() {
      const collapsedIds = [];
      document.querySelectorAll('.nav-section-group.collapsed').forEach(group => {
        if (group.dataset.sectionId) {
          collapsedIds.push(group.dataset.sectionId);
        }
      });
      try {
        localStorage.setItem('dqd_sidebar_sections_collapsed', JSON.stringify(collapsedIds));
      } catch (err) {
        console.warn('Could not save sidebar section states', err);
      }
    },

    // ====================================================================
    // 5. VIEW: DASHBOARD
    // ====================================================================

    renderDashboard(container) {
      const profile = this.getActiveProfile();
      const profileKey = this.getActiveProfileKey() || 'data_analysis';
      const profileName = profile ? profile.name : 'Data Analysis';

      const docCount = this.documents.length;
      const brkCount = Array.isArray(this.breakdowns) ? this.breakdowns.length : 0;
      const sqlCount = Array.isArray(this.sqlAssertions) ? this.sqlAssertions.length : 0;
      const userCount = (() => {
        const set = new Set();
        (this.documents || []).forEach(d => {
          if (d && d.owner && String(d.owner).trim()) set.add(String(d.owner).trim().toLowerCase());
          if (d && Array.isArray(d.usernames)) {
            d.usernames.forEach(u => { if (u && String(u).trim()) set.add(String(u).trim().toLowerCase()); });
          }
        });
        return set.size;
      })();

      const hubTemplates = [
        {
          id: 'analytics_report',
          title: 'Analytics Report',
          desc: 'Comprehensive data analysis report with insights and charts.',
          icon: '📊',
          color: 'indigo',
          used: 'Template',
          docType: 'Data Analysis Report',
          profile: 'data_analysis',
          validationType: 'KPI & Metric Analysis',
          defaultTitle: 'Q4 Analytics Report',
          defaultDesc: 'Detailed analysis of performance metrics with key insights and recommendations.'
        },
        {
          id: 'quality_spec',
          title: 'Quality Specification',
          desc: 'Data quality rules, thresholds and validation specification.',
          icon: '🛡️',
          color: 'emerald',
          used: 'Template',
          docType: 'Data Quality Validation Rules',
          profile: 'data_quality',
          validationType: 'Model Validation',
          defaultTitle: 'Data Quality Spec - Customers',
          defaultDesc: 'Completeness, uniqueness, and freshness validation rules for core tables.'
        },
        {
          id: 'business_report',
          title: 'Business Report',
          desc: 'Business intelligence report with executive KPI metrics.',
          icon: '📄',
          color: 'amber',
          used: 'Template',
          docType: 'Executive BI Summary',
          profile: 'data_analysis',
          validationType: 'Business Report',
          defaultTitle: 'Business Intelligence Overview',
          defaultDesc: 'Executive summary covering domain KPIs, trends, and operational actions.'
        },
        {
          id: 'governance_policy',
          title: 'Governance Policy',
          desc: 'Data governance, ownership and compliance specification.',
          icon: '📋',
          color: 'blue',
          used: 'Template',
          docType: 'Governance & Compliance Policy',
          profile: 'data_modelling',
          validationType: 'Governance Policy',
          defaultTitle: 'Data Governance Policy',
          defaultDesc: 'Lineage ownership, retention rules, PII masking, and sign-off controls.'
        },
        {
          id: 'breakdown_doc',
          title: 'Breakdown Document',
          desc: 'Modular WBS, pipeline or KPI breakdown with editable PDF.',
          icon: '🧩',
          color: 'violet',
          used: `${brkCount} saved`,
          isBreakdown: true,
          breakdownMode: profileKey === 'data_engineering' ? 'pipeline' : (profileKey === 'data_analysis' ? 'kpi_rca' : 'wbs'),
          profile: profileKey,
          defaultTitle: 'Initiative Work Breakdown',
          defaultDesc: 'Hierarchical breakdown with owners, action types, dates, and editable PDF export.'
        },
        {
          id: 'analysis_summary',
          title: 'Analysis Summary',
          desc: 'Quick analysis summary with SQL evidence & key findings.',
          icon: '📈',
          color: 'emerald',
          used: 'Template',
          docType: 'Analysis Summary',
          profile: 'data_analysis',
          validationType: 'Ad-hoc Analysis',
          defaultTitle: 'KPI Variance Summary',
          defaultDesc: 'Concise findings with query snippets, root-cause drivers, and caveats.'
        },
        {
          id: 'validation_report',
          title: 'Validation Report',
          desc: 'Data validation test results, SQL checks & sign-offs.',
          icon: '✅',
          color: 'amber',
          used: 'Template',
          docType: 'Test Execution Summary',
          profile: 'data_quality',
          validationType: 'Table Validation',
          defaultTitle: 'Table Validation Report',
          defaultDesc: 'Reconciliation results, defect thresholds, and remediation notes.'
        },
        {
          id: 'custom_doc',
          title: 'Custom Document',
          desc: 'Start cleanly from scratch with custom configuration.',
          icon: '⋯',
          color: 'slate',
          used: 'Blank',
          docType: 'Custom Technical Specification',
          profile: profileKey,
          validationType: 'Model Validation',
          defaultTitle: '',
          defaultDesc: ''
        }
      ];

      // Include Custom Reusable Templates (#8) saved by user
      const customHubTemplates = (Array.isArray(this.templates) ? this.templates : [])
        .filter(t => t && t.isCustom)
        .map(t => ({
          id: t.id,
          title: t.name || 'Custom Template',
          desc: t.description || 'Reusable custom workspace template.',
          icon: t.icon || '⭐',
          color: t.color || 'indigo',
          used: 'Custom',
          docType: t.documentType || 'Custom Technical Specification',
          profile: t.teamProfile || profileKey,
          validationType: t.validationType || '',
          isCustom: true,
          isBreakdown: t.docMode === 'breakdown',
          breakdownMode: t.breakdownMode || 'wbs',
          customTemplateRef: t,
          defaultTitle: '',
          defaultDesc: t.description || ''
        }));
      hubTemplates.push(...customHubTemplates);

      // Reorder Document Templates based on active profile type
      const profileTemplateOrder = {
        data_analysis: ['analytics_report', 'analysis_summary', 'business_report', 'breakdown_doc', 'quality_spec', 'validation_report', 'governance_policy', 'custom_doc'],
        data_quality: ['quality_spec', 'validation_report', 'breakdown_doc', 'governance_policy', 'analytics_report', 'analysis_summary', 'business_report', 'custom_doc'],
        data_engineering: ['breakdown_doc', 'quality_spec', 'validation_report', 'governance_policy', 'analytics_report', 'analysis_summary', 'business_report', 'custom_doc'],
        data_modelling: ['governance_policy', 'quality_spec', 'breakdown_doc', 'validation_report', 'analytics_report', 'business_report', 'analysis_summary', 'custom_doc']
      };
      const orderList = profileTemplateOrder[profileKey] || profileTemplateOrder.data_analysis;
      hubTemplates.sort((a, b) => {
        const ia = orderList.indexOf(a.id);
        const ib = orderList.indexOf(b.id);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1 && ib === -1) return (b.isCustom && b.profile === profileKey && ia >= 1) ? 1 : -1;
        if (ia === -1 && ib !== -1) return (a.isCustom && a.profile === profileKey && ib >= 1) ? -1 : 1;
        const am = a.profile === profileKey ? 0 : 1;
        const bm = b.profile === profileKey ? 0 : 1;
        return am - bm;
      });

      if (this._hubLastProfileKey !== profileKey) {
        this._hubLastProfileKey = profileKey;
        this._hubSelectedTplId = hubTemplates[0].id;
      }

      let selectedTplId = this._hubSelectedTplId || hubTemplates[0].id;
      if (!hubTemplates.some(t => t.id === selectedTplId)) selectedTplId = hubTemplates[0].id;
      let activeHubTab = this._hubActiveTab || 'templates';
      if (activeHubTab === 'metrics') activeHubTab = 'templates';
      let hubViewMode = this._hubViewMode || 'cards';
      let inspectorTab = this._hubInspectorTab || 'configure';
      const inspectorOpen = Boolean(this._hubInspectorOpen);

      // Migrate legacy single _hubDraftSource string into repeatable array
      if (!Array.isArray(this._hubDraftSources) || this._hubDraftSources.length === 0) {
        this._hubDraftSources = this._hubDraftSource ? [String(this._hubDraftSource)] : [''];
      }
      const syncHubDraftSourcesFromDom = () => {
        const inputs = document.querySelectorAll('.hub-cfg-source-input');
        if (inputs && inputs.length > 0) {
          this._hubDraftSources = Array.from(inputs).map(inp => inp.value);
          this._hubDraftSource = this._hubDraftSources[0] || '';
        }
      };

      const getSelectedTpl = () => hubTemplates.find(t => t.id === selectedTplId) || hubTemplates[0];

      const renderStatusPill = (status) => {
        const s = (status || 'Draft').toLowerCase();
        if (s === 'approved' || s === 'ready' || s === 'done') return '<span class="hub-status-pill is-ready">Ready</span>';
        if (s.includes('review')) return '<span class="hub-status-pill is-review">In Review</span>';
        return '<span class="hub-status-pill is-draft">Draft</span>';
      };

      const renderTypePill = (doc) => {
        const rawT = String(doc.validationType || doc.documentType || 'Spec');
        let cls = 'c-indigo';
        let label = rawT.split(' ')[0] || 'Doc';
        if (/quality|validation|table/i.test(rawT)) { cls = 'c-emerald'; label = 'Quality'; }
        else if (/report|summary|bi/i.test(rawT)) { cls = 'c-blue'; label = 'Report'; }
        else if (/analysis|kpi/i.test(rawT)) { cls = 'c-indigo'; label = 'Analytics'; }
        return `<span class="hub-icon-box ${cls}" style="width:auto;height:auto;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;">${this.escapeHtml(label)}</span>`;
      };

      const formatRelativeDate = (iso) => {
        if (!iso) return 'Just now';
        const diffMs = Date.now() - new Date(iso).getTime();
        const mins = Math.floor(diffMs / 60000);
        if (mins < 2) return 'Just now';
        if (mins < 60) return `${mins}m ago`;
        const hrs = Math.floor(mins / 60);
        if (hrs < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
        const days = Math.floor(hrs / 24);
        if (days === 1) return 'Yesterday';
        if (days < 7) return `${days} days ago`;
        return new Date(iso).toLocaleDateString();
      };

      const sortedDocs = [...this.documents].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

      const renderRecentTableHtml = (docsList) => {
        if (!docsList || docsList.length === 0) {
          return `
            <div style="padding: 26px 18px; text-align: center; color: var(--text-muted); font-size: 13px;">
              No documents yet — select a template above and click <strong>Generate Document →</strong> to create your first one.
            </div>
          `;
        }
        return `
          <div class="table-responsive">
            <table class="table-custom hub-recent-table" style="margin: 0;">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Last Modified</th>
                  <th>Status</th>
                  <th style="text-align: right;">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${docsList.slice(0, 6).map(doc => `
                  <tr>
                    <td>
                      <div style="display:flex;align-items:center;gap:10px;">
                        <span class="hub-icon-box c-indigo" style="width:30px;height:30px;border-radius:8px;font-size:14px;">📄</span>
                        <div>
                          <div style="font-weight:700;font-size:13px;color:var(--text-color);">${this.escapeHtml(doc.title || 'Untitled Document')}</div>
                          <div style="font-size:11px;color:var(--text-light);">${this.escapeHtml(doc.id)}</div>
                        </div>
                      </div>
                    </td>
                    <td>${renderTypePill(doc)}</td>
                    <td style="font-size:12px;color:var(--text-muted);">${formatRelativeDate(doc.updatedAt)}</td>
                    <td>${renderStatusPill(doc.status)}</td>
                    <td style="text-align:right;white-space:nowrap;">
                      <button type="button" class="btn btn-outline btn-sm btn-action-edit-doc" data-id="${this.escapeHtml(doc.id)}" title="Edit">✏️ Edit</button>
                      <button type="button" class="btn btn-outline btn-sm btn-dash-quick-view" data-id="${this.escapeHtml(doc.id)}" title="Preview">👁️</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;
      };

      const renderBreakdownsTabHtml = () => {
        const list = Array.isArray(this.breakdowns) ? [...this.breakdowns].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')) : [];
        if (list.length === 0) {
          return `
            <div class="hub-recent-card" style="padding: 28px; text-align: center;">
              <div style="font-size: 32px; margin-bottom: 8px;">🧩</div>
              <div style="font-weight: 700; margin-bottom: 4px;">No breakdowns saved yet</div>
              <div style="font-size: 12.5px; color: var(--text-muted); margin-bottom: 14px;">Launch the Universal Modular Breakdown Studio to build, drag-and-drop, and export/import editable PDFs.</div>
              <button type="button" class="btn btn-primary btn-sm" id="hub-open-brk-studio">Open Breakdown Generator →</button>
            </div>
          `;
        }
        return `
          <div class="hub-recent-card">
            <div class="hub-recent-header">
              <span class="hub-recent-title">🧩 Saved Breakdowns (${list.length})</span>
              <button type="button" class="hub-link-btn" id="hub-open-brk-studio">Open Studio →</button>
            </div>
            <div class="table-responsive">
              <table class="table-custom" style="margin: 0;">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Mode</th>
                    <th>Items</th>
                    <th>Updated</th>
                    <th style="text-align:right;">Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${list.slice(0, 6).map(b => `
                    <tr>
                      <td>
                        <div style="font-weight:700;font-size:13px;">${this.escapeHtml(b.title || 'Untitled Breakdown')}</div>
                        <div style="font-size:11px;color:var(--text-light);">${this.escapeHtml(b.id)} • v${this.escapeHtml(b.version || '1.0')}</div>
                      </td>
                      <td><span class="badge badge-info">${this.escapeHtml(b.mode || 'custom')}</span></td>
                      <td>${(b.items || []).length} items</td>
                      <td style="font-size:12px;color:var(--text-muted);">${formatRelativeDate(b.updatedAt)}</td>
                      <td style="text-align:right;">
                        <button type="button" class="btn btn-primary btn-sm btn-hub-open-brk" data-id="${this.escapeHtml(b.id)}">Open →</button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
      };

      const tpl = getSelectedTpl();
      const draftTitle = this._hubDraftTitle !== undefined ? this._hubDraftTitle : '';
      const draftDesc = this._hubDraftDesc !== undefined ? this._hubDraftDesc : '';

      const renderInspectorBody = () => {
        const cur = getSelectedTpl();
        if (inspectorTab === 'preview') {
          return `
            <div class="hub-preview-card">
              <div style="font-weight:800;color:var(--text-color);font-size:13px;">${this.escapeHtml(draftTitle || cur.title)}</div>
              <div style="line-height:1.45;">${this.escapeHtml(draftDesc || cur.desc)}</div>
              <div style="border-top:1px dashed var(--surface-border-strong);padding-top:8px;margin-top:4px;font-size:11.5px;">
                <strong>Included Sections:</strong>
                <ul style="margin:6px 0 0 16px;padding:0;line-height:1.6;">
                  ${cur.isBreakdown
                    ? '<li>Executive Summary &amp; Scope</li><li>Draggable Hierarchy Tree / Table</li><li>Technical Tables &amp; Snippets</li><li>Rich Notes &amp; Editable PDF</li>'
                    : '<li>1. Overview &amp; Metadata</li><li>2. Data Sources</li><li>3–5. SQL Workbench, Screenshots &amp; Governance</li><li>6. Rich Text Notes (Last Section)</li>'}
                </ul>
              </div>
            </div>
          `;
        }
        if (inspectorTab === 'output') {
          return `
            <div class="hub-preview-card">
              <div style="font-weight:700;color:var(--text-color);font-size:12.5px;">Supported Offline Exports</div>
              <div style="display:flex;flex-direction:column;gap:6px;margin-top:4px;">
                <div>📄 <strong>Enterprise PDF</strong> ${cur.isBreakdown ? '(Lossless Editable)' : '(Auto-TOC &amp; Notes)'}</div>
                <div>📘 <strong>Word (.docx)</strong> &amp; 🌐 <strong>Printable HTML</strong></div>
                <div>📝 <strong>Notion Markdown</strong> &amp; 🏢 <strong>Confluence Wiki</strong></div>
                <div>📦 <strong>${cur.isBreakdown ? '.dlbreakdown JSON' : '.dldoc Package'}</strong></div>
              </div>
              <div style="font-size:11px;color:var(--text-light);margin-top:6px;">
                100% browser-native — zero files leave your machine.
              </div>
            </div>
          `;
        }
        return `
          <div style="display:flex;flex-direction:column;gap:12px;">
            <div class="hub-insp-section-title">${cur.isBreakdown ? 'Breakdown Details' : 'Document Details'}</div>
            <div class="form-group" style="margin-bottom:0;">
              <label class="form-label required" style="font-size:12px;">Title</label>
              <input type="text" id="hub-cfg-title" class="form-control form-control-sm" value="${this.escapeHtml(draftTitle)}" placeholder="e.g. Q4 Analytics Report">
            </div>
            <div class="form-group" style="margin-bottom:0;">
              <label class="form-label" style="font-size:12px;">Description</label>
              <textarea id="hub-cfg-desc" class="form-control form-control-sm" rows="3" placeholder="Brief summary of scope, goals, or findings...">${this.escapeHtml(draftDesc)}</textarea>
            </div>
            <div class="hub-insp-section-title" style="margin-top:2px;">Settings</div>
            <div class="form-group" style="margin-bottom:0;">
              <div class="hub-table-path-header">
                <label class="form-label" style="font-size:12px;margin:0;" for="hub-cfg-source">Target Table Path</label>
                <button type="button" id="hub-btn-add-table-path" class="btn btn-outline btn-xs hub-btn-add-path" title="Add Target Table Path" aria-label="Add Target Table Path">+</button>
              </div>
              <div id="hub-cfg-sources-list" class="hub-table-paths-list">
                ${(this._hubDraftSources || ['']).map((srcVal, sIdx, arr) => `
                  <div class="hub-table-path-row" data-idx="${sIdx}">
                    <input type="text" ${sIdx === 0 ? 'id="hub-cfg-source" ' : ''}class="form-control form-control-sm hub-cfg-source-input" data-idx="${sIdx}" list="dl-tables" value="${this.escapeHtml(srcVal)}" placeholder="e.g. hive.raw.table_name">
                    ${arr.length > 1 ? `<button type="button" class="btn btn-outline btn-xs hub-btn-del-path" data-idx="${sIdx}" title="Remove table path" aria-label="Remove table path">✕</button>` : ''}
                  </div>
                `).join('')}
              </div>
            </div>
            <div class="form-group" style="margin-bottom:0;">
              <label class="form-label" style="font-size:12px;">Discipline Profile</label>
              <select id="hub-cfg-profile" class="form-control form-control-sm">
                <option value="data_analysis" ${cur.profile === 'data_analysis' ? 'selected' : ''}>📈 Data Analysis</option>
                <option value="data_quality" ${cur.profile === 'data_quality' ? 'selected' : ''}>🛡️ Data Quality</option>
                <option value="data_engineering" ${cur.profile === 'data_engineering' ? 'selected' : ''}>⚙️ Data Engineering</option>
                <option value="data_modelling" ${cur.profile === 'data_modelling' ? 'selected' : ''}>📐 Data Modelling</option>
              </select>
            </div>
            <div class="hub-insp-section-title" style="margin-top:2px;">Optional Options</div>
            <div>
              <label class="hub-check-row"><input type="checkbox" id="hub-opt-summary" checked> Include Executive Summary</label>
              <label class="hub-check-row"><input type="checkbox" id="hub-opt-notes" checked> Include Rich Notes Section</label>
              <label class="hub-check-row"><input type="checkbox" id="hub-opt-sql"> Pre-open Technical / SQL Section</label>
            </div>
          </div>
        `;
      };

      container.innerHTML = `
        <div class="hub-layout ${inspectorOpen ? '' : 'inspector-closed'}">
          <!-- Main Center Canvas -->
          <div class="hub-main">
            <div class="hub-breadcrumb">
              <span>🏠 Home</span>
              <span>›</span>
              <strong>Document Generator</strong>
            </div>

            <!-- Wavy Lavender Hero Banner -->
            <div class="hub-hero-banner">
              <svg class="hub-hero-wave" viewBox="0 0 900 180" preserveAspectRatio="none" aria-hidden="true">
                <path d="M520,180 C620,60 760,150 900,40 L900,180 Z" fill="rgba(124,111,247,0.16)"></path>
                <path d="M600,180 C690,100 810,165 900,90 L900,180 Z" fill="rgba(91,92,230,0.14)"></path>
                <circle cx="835" cy="48" r="34" fill="rgba(167,139,250,0.16)"></circle>
              </svg>
              <div class="hub-hero-left">
                <div class="hub-hero-wand" aria-hidden="true">🪄</div>
                <div>
                  <h2 class="hub-hero-title">Document Generator</h2>
                  <p class="hub-hero-subtitle">Create professional ${this.escapeHtml(profileName)} specs &amp; breakdowns with ease — 100% offline.</p>
                </div>
              </div>
              <div class="hub-hero-tagline">Turn data into<br>insights ✨</div>
            </div>

            <!-- Tabs & View Mode Toggle -->
            <div class="hub-tabs-row">
              <div class="hub-tabs-list">
                <button type="button" class="hub-tab-btn ${activeHubTab === 'templates' ? 'active' : ''}" data-hub-tab="templates">⊞ Templates</button>
                <button type="button" class="hub-tab-btn ${activeHubTab === 'recent' ? 'active' : ''}" data-hub-tab="recent">🕒 Recent (${docCount})</button>
                <button type="button" class="hub-tab-btn ${activeHubTab === 'breakdowns' ? 'active' : ''}" data-hub-tab="breakdowns">🧩 Breakdowns (${brkCount})</button>
              </div>
              <div class="hub-tabs-actions">
                <div class="hub-view-switcher">
                  <button type="button" class="hub-view-sw-btn ${hubViewMode === 'cards' ? 'active' : ''}" data-hub-view="cards">⊞ Cards</button>
                  <button type="button" class="hub-view-sw-btn ${hubViewMode === 'list' ? 'active' : ''}" data-hub-view="list">☰ List</button>
                </div>
                <button type="button" id="hub-btn-toggle-inspector" class="hub-inspector-toggle-btn ${inspectorOpen ? 'active' : ''}" aria-expanded="${inspectorOpen ? 'true' : 'false'}" title="${inspectorOpen ? 'Hide configuration panel' : 'Open configuration panel'}">
                  <span>⚙️</span>
                  <span>${inspectorOpen ? 'Hide Panel' : 'Configure'}</span>
                </button>
              </div>
            </div>

            <!-- Dynamic Tab Content -->
            ${activeHubTab === 'templates' ? `
              <div class="hub-section-heading">Document Templates</div>
              <div class="hub-tpl-grid ${hubViewMode === 'list' ? 'is-list-mode' : ''}">
                ${hubTemplates.map(t => `
                  <button type="button" class="hub-tpl-card ${t.id === selectedTplId ? 'is-selected' : ''}" data-tpl-id="${t.id}">
                    <span class="hub-tpl-check">✓</span>
                    <span class="hub-icon-box c-${t.color}">${t.icon}</span>
                    <div style="flex:1;min-width:0;">
                      <div class="hub-tpl-title">${this.escapeHtml(t.title)}</div>
                      <div class="hub-tpl-desc">${this.escapeHtml(t.desc)}</div>
                    </div>
                    <div class="hub-tpl-footer">
                      <span>🕒 ${this.escapeHtml(t.used)}</span>
                      <span class="hub-tpl-arrow">→</span>
                    </div>
                  </button>
                `).join('')}
              </div>
            ` : activeHubTab === 'breakdowns' ? renderBreakdownsTabHtml() : ''}

            <!-- Compact KPI Strip (always visible on Templates tab) -->
            ${activeHubTab === 'templates' ? `
              <div class="hub-kpi-strip">
                <div class="hub-kpi-mini" id="dash-tile-docs">
                  <span class="hub-icon-box c-indigo" style="width:36px;height:36px;font-size:17px;">📑</span>
                  <div><div class="hub-kpi-mini-val">${docCount}</div><div class="hub-kpi-mini-lbl">Documents</div></div>
                </div>
                <div class="hub-kpi-mini" id="dash-tile-breakdowns">
                  <span class="hub-icon-box c-violet" style="width:36px;height:36px;font-size:17px;">🧩</span>
                  <div><div class="hub-kpi-mini-val">${brkCount}</div><div class="hub-kpi-mini-lbl">Breakdowns</div></div>
                </div>
                <div class="hub-kpi-mini" id="dash-tile-sql">
                  <span class="hub-icon-box c-emerald" style="width:36px;height:36px;font-size:17px;">💾</span>
                  <div><div class="hub-kpi-mini-val">${sqlCount}</div><div class="hub-kpi-mini-lbl">SQL Library</div></div>
                </div>
                <div class="hub-kpi-mini" id="dash-tile-users">
                  <span class="hub-icon-box c-amber" style="width:36px;height:36px;font-size:17px;">👥</span>
                  <div><div class="hub-kpi-mini-val">${userCount}</div><div class="hub-kpi-mini-lbl">Team Members</div></div>
                </div>
              </div>
            ` : ''}

            <!-- Recent Documents Table -->
            ${activeHubTab !== 'breakdowns' ? `
              <div class="hub-recent-card">
                <div class="hub-recent-header">
                  <span class="hub-recent-title">🕒 Recent Documents</span>
                  <button type="button" class="hub-link-btn" id="dash-btn-view-all-docs">View all →</button>
                </div>
                ${renderRecentTableHtml(sortedDocs)}
              </div>
            ` : ''}
          </div>

          <!-- Right Inspector Panel (Toggleable, Closed by Default) -->
          ${inspectorOpen ? `
            <aside class="hub-inspector" id="hub-inspector-panel">
                <div class="hub-inspector-head">
                <span class="hub-icon-box c-${tpl.color}">${tpl.icon}</span>
                <div style="flex:1;min-width:0;">
                  <div class="hub-inspector-title" id="hub-insp-title">${this.escapeHtml(tpl.title)}</div>
                  <div class="hub-inspector-sub" id="hub-insp-sub">${this.escapeHtml(tpl.desc)}</div>
                </div>
                ${tpl.isCustom ? `<button type="button" id="hub-btn-del-custom-tpl" class="hub-inspector-close-btn" title="Delete custom template" aria-label="Delete custom template" style="color:#ef4444;">🗑️</button>` : ''}
                <button type="button" id="hub-btn-close-inspector" class="hub-inspector-close-btn" title="Close panel" aria-label="Close panel">✕</button>
              </div>

              <div class="hub-inspector-tabs">
                <button type="button" class="hub-insp-tab ${inspectorTab === 'configure' ? 'active' : ''}" data-insp-tab="configure">⚙️ Configure</button>
                <button type="button" class="hub-insp-tab ${inspectorTab === 'preview' ? 'active' : ''}" data-insp-tab="preview">👁️ Preview</button>
                <button type="button" class="hub-insp-tab ${inspectorTab === 'output' ? 'active' : ''}" data-insp-tab="output">⬇️ Output</button>
              </div>

              <div id="hub-insp-body">
                ${renderInspectorBody()}
              </div>

              <button type="button" class="hub-generate-btn" id="hub-btn-generate">
                <span>✨</span>
                <span>${tpl.isBreakdown ? 'Open Breakdown Studio →' : 'Generate Document →'}</span>
              </button>
            </aside>
          ` : ''}
        </div>
      `;

      const saveHubDrafts = () => {
        const tInp = document.getElementById('hub-cfg-title');
        const dInp = document.getElementById('hub-cfg-desc');
        if (tInp) this._hubDraftTitle = tInp.value;
        if (dInp) this._hubDraftDesc = dInp.value;
        syncHubDraftSourcesFromDom();
      };

      // Toggle & close Inspector panel
      document.getElementById('hub-btn-toggle-inspector')?.addEventListener('click', () => {
        saveHubDrafts();
        this._hubInspectorOpen = !inspectorOpen;
        this.renderDashboard(container);
      });
      document.getElementById('hub-btn-close-inspector')?.addEventListener('click', () => {
        saveHubDrafts();
        this._hubInspectorOpen = false;
        this.renderDashboard(container);
      });
      document.getElementById('hub-btn-del-custom-tpl')?.addEventListener('click', async () => {
        const cur = getSelectedTpl();
        if (cur && cur.isCustom && typeof this.deleteCustomHubTemplate === 'function') {
          this._hubInspectorOpen = false;
          this._hubSelectedTplId = null;
          await this.deleteCustomHubTemplate(cur.id);
        }
      });

      // Bind template card selection (also opens configuration panel)
      container.querySelectorAll('.hub-tpl-card').forEach(card => {
        card.addEventListener('click', () => {
          this._hubSelectedTplId = card.dataset.tplId;
          const nextTpl = hubTemplates.find(t => t.id === this._hubSelectedTplId) || hubTemplates[0];
          this._hubDraftTitle = '';
          this._hubDraftDesc = '';
          this._hubDraftSources = [''];
          this._hubDraftSource = '';
          this._hubInspectorOpen = true;
          this.renderDashboard(container);
        });
      });

      // Bind Hub underline tabs
      container.querySelectorAll('.hub-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          this._hubActiveTab = btn.dataset.hubTab;
          this.renderDashboard(container);
        });
      });

      // Bind Cards / List view toggle
      container.querySelectorAll('.hub-view-sw-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          this._hubViewMode = btn.dataset.hubView;
          this.renderDashboard(container);
        });
      });

      // Bind Inspector tabs
      container.querySelectorAll('.hub-insp-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          saveHubDrafts();
          this._hubInspectorTab = btn.dataset.inspTab;
          this.renderDashboard(container);
        });
      });

      // Track live draft typing
      document.getElementById('hub-cfg-title')?.addEventListener('input', (e) => { this._hubDraftTitle = e.target.value; });
      document.getElementById('hub-cfg-desc')?.addEventListener('input', (e) => { this._hubDraftDesc = e.target.value; });

      // Repeatable Target Table Path inputs with '+' add button
      const renderHubSourceInputs = (focusLast = false) => {
        const listEl = document.getElementById('hub-cfg-sources-list');
        if (!listEl) return;
        const sources = Array.isArray(this._hubDraftSources) && this._hubDraftSources.length > 0 ? this._hubDraftSources : [''];
        listEl.innerHTML = sources.map((srcVal, sIdx, arr) => `
          <div class="hub-table-path-row" data-idx="${sIdx}">
            <input type="text" ${sIdx === 0 ? 'id="hub-cfg-source" ' : ''}class="form-control form-control-sm hub-cfg-source-input" data-idx="${sIdx}" list="dl-tables" value="${this.escapeHtml(srcVal)}" placeholder="e.g. hive.raw.table_name">
            ${arr.length > 1 ? `<button type="button" class="btn btn-outline btn-xs hub-btn-del-path" data-idx="${sIdx}" title="Remove table path" aria-label="Remove table path">✕</button>` : ''}
          </div>
        `).join('');
        bindHubSourceInputEvents();
        if (focusLast) {
          const inputs = listEl.querySelectorAll('.hub-cfg-source-input');
          inputs[inputs.length - 1]?.focus();
        }
      };
      const bindHubSourceInputEvents = () => {
        document.querySelectorAll('.hub-cfg-source-input').forEach(inp => {
          inp.addEventListener('input', () => syncHubDraftSourcesFromDom());
          inp.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              syncHubDraftSourcesFromDom();
              this._hubDraftSources.push('');
              renderHubSourceInputs(true);
            }
          });
        });
        document.querySelectorAll('.hub-btn-del-path').forEach(btn => {
          btn.addEventListener('click', () => {
            syncHubDraftSourcesFromDom();
            const idx = Number(btn.dataset.idx);
            if (this._hubDraftSources.length > 1) {
              this._hubDraftSources.splice(idx, 1);
            } else {
              this._hubDraftSources = [''];
            }
            this._hubDraftSource = this._hubDraftSources[0] || '';
            renderHubSourceInputs(false);
          });
        });
      };
      bindHubSourceInputEvents();
      document.getElementById('hub-btn-add-table-path')?.addEventListener('click', () => {
        syncHubDraftSourcesFromDom();
        this._hubDraftSources.push('');
        renderHubSourceInputs(true);
      });

      // Generate Document / Launch Unified Studio CTA (always starts blank unless user entered values)
      document.getElementById('hub-btn-generate')?.addEventListener('click', () => {
        syncHubDraftSourcesFromDom();
        const cur = getSelectedTpl();
        const titleVal = (document.getElementById('hub-cfg-title')?.value ?? this._hubDraftTitle ?? '').trim();
        const descVal = (document.getElementById('hub-cfg-desc')?.value ?? this._hubDraftDesc ?? '').trim();
        const sourceValues = (Array.isArray(this._hubDraftSources) ? this._hubDraftSources : [])
          .map(v => String(v || '').trim())
          .filter(Boolean);
        const hubParsedEntries = [];
        sourceValues.forEach(sv => {
          sv.split(/[\n,;]+/).map(s => this.parseFullTablePath(s)).filter(Boolean).forEach(p => {
            hubParsedEntries.push({ id: `tbl-${Date.now()}-${hubParsedEntries.length}`, ...p });
          });
        });
        const profVal = document.getElementById('hub-cfg-profile')?.value || cur.profile || profileKey;
        const openSql = Boolean(document.getElementById('hub-opt-sql')?.checked);

        if (cur.isCustom && cur.customTemplateRef && typeof this.applyCustomTemplateToNewDoc === 'function') {
          this.currentDoc = this.applyCustomTemplateToNewDoc(cur.customTemplateRef, {
            title: titleVal,
            executiveSummary: descVal,
            teamProfile: profVal,
            extraTableEntries: hubParsedEntries
          });
          this.currentEditorTab = this.currentDoc.docMode === 'breakdown' ? 'tab-breakdown' : (openSql ? 'tab-sql' : 'tab-meta');
          this.navigateTo('editor', { activeTab: this.currentEditorTab });
          return;
        }

        if (cur.isBreakdown) {
          if (typeof this.createUnifiedDocument === 'function') {
            this.currentDoc = this.createUnifiedDocument('breakdown', cur.breakdownMode || 'custom', {
              title: titleVal,
              executiveSummary: descVal,
              teamProfile: profVal
            });
            if (hubParsedEntries.length > 0 && this.currentDoc.dataSource) {
              this.currentDoc.dataSource.tableEntries = hubParsedEntries;
              this.syncLegacyDataSourceFields(this.currentDoc);
              if (typeof this.syncUnifiedBreakdownIntoDoc === 'function') {
                this.syncUnifiedBreakdownIntoDoc(this.currentDoc);
              }
            }
            this.currentEditorTab = 'tab-breakdown';
            this.navigateTo('editor', { activeTab: 'tab-breakdown' });
          } else {
            this.navigateTo('breakdown-studio');
          }
          return;
        }

        const now = new Date().toISOString();
        const genId = 'DOC-' + now.slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);
        const hubFirstEntry = hubParsedEntries[0] || {};
        this.currentDoc = {
          id: genId,
          title: titleVal,
          teamProfile: profVal,
          teamAttributes: {},
          validationType: cur.validationType || '',
          team: '',
          usernames: [],
          activeSections: ['executive_scope'],
          dynamicInputs: [],
          validatedModels: [],
          validatedTables: [],
          screenshots: [],
          documentType: cur.docType || '',
          businessDomain: '',
          owner: '',
          reviewer: '',
          status: 'Draft',
          priority: 'Medium',
          executionFrequency: '',
          version: '1.0',
          createdAt: now,
          updatedAt: now,
          executiveSummary: descVal,
          businessObjective: '',
          dataSource: {
            system: '',
            catalog: hubFirstEntry.catalog || '',
            schema: hubFirstEntry.schema || '',
            tables: hubParsedEntries.map(e => e.table).filter(Boolean),
            tableEntries: hubParsedEntries,
            dependencies: '',
            mappings: []
          },
          sqlDialect: 'Trino',
          sqlQuery: '',
          sqlNotes: '',
          sqlQueries: [],
          expectedResult: '',
          actualResult: '',
          threshold: '',
          remediation: '',
          rules: [],
          executions: [],
          issues: [],
          approvals: [],
          notes: '',
          versionHistory: []
        };
        this.currentEditorTab = openSql ? 'tab-sql' : 'tab-meta';
        this.navigateTo('editor', { activeTab: this.currentEditorTab });
      });

      // Recent Documents row actions
      container.querySelectorAll('.btn-action-edit-doc').forEach(btn => {
        btn.addEventListener('click', () => {
          const doc = this.documents.find(d => d.id === btn.dataset.id);
          if (doc) {
            this.currentDoc = JSON.parse(JSON.stringify(doc));
            this.currentDoc._originalId = doc.id;
            this.currentEditorTab = 'tab-meta';
            this.navigateTo('editor');
          }
        });
      });
      container.querySelectorAll('.btn-dash-quick-view').forEach(btn => {
        btn.addEventListener('click', () => this.showQuickDocModal(btn.dataset.id));
      });

      // Breakdowns tab actions
      document.getElementById('hub-open-brk-studio')?.addEventListener('click', () => this.navigateTo('breakdown-studio'));
      container.querySelectorAll('.btn-hub-open-brk').forEach(btn => {
        btn.addEventListener('click', () => {
          if (typeof this.openBreakdownInStudio === 'function') this.openBreakdownInStudio(btn.dataset.id, 'studio');
        });
      });

      // KPI tiles & view all navigation
      document.getElementById('dash-tile-docs')?.addEventListener('click', () => this.navigateTo('documents'));
      document.getElementById('dash-tile-breakdowns')?.addEventListener('click', () => this.navigateTo('breakdown-studio'));
      document.getElementById('dash-tile-sql')?.addEventListener('click', () => this.navigateTo('sql-library'));
      document.getElementById('dash-tile-users')?.addEventListener('click', () => this.navigateTo('users'));
      document.getElementById('dash-btn-view-all-docs')?.addEventListener('click', () => this.navigateTo('documents'));
    },
    showQuickDocModal(docId) {
      const doc = this.documents.find(d => d.id === docId);
      if (!doc) return;

      const mappingCount = doc.mappings ? doc.mappings.length : 0;
      const ruleCount = doc.rules ? doc.rules.length : 0;
      const statusBadge = this.getStatusBadge(doc.status);

      const modalHtml = `
        <div style="display: flex; flex-direction: column; gap: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid var(--surface-border);">
            <div>
              <h3 style="font-size: 18px; font-weight: 800; color: var(--text-color); margin-bottom: 4px;">${this.escapeHtml(doc.title || 'Untitled Document')}</h3>
              <div style="font-size: 12px; color: var(--text-muted); display: flex; gap: 8px;">
                <span style="font-family: monospace; background: var(--surface-alt); padding: 1px 5px; border-radius: 3px;">${doc.id}</span>
                <span>•</span>
                <span>Version ${doc.version || '1.0'}</span>
              </div>
            </div>
            <div>${statusBadge}</div>
          </div>

          <div class="grid-cols-3" style="gap: 12px;">
            <div style="padding: 10px; background: var(--surface-alt); border-radius: var(--border-radius-sm); border: 1px solid var(--surface-border);">
              <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: var(--text-muted);">Business Domain</div>
              <div style="font-weight: 700; margin-top: 2px;">${this.escapeHtml(doc.businessDomain || 'General')}</div>
            </div>
            <div style="padding: 10px; background: var(--surface-alt); border-radius: var(--border-radius-sm); border: 1px solid var(--surface-border);">
              <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: var(--text-muted);">Author</div>
              <div style="font-weight: 700; margin-top: 2px;">${this.escapeHtml(doc.author || 'Unassigned')}</div>
            </div>
            <div style="padding: 10px; background: var(--surface-alt); border-radius: var(--border-radius-sm); border: 1px solid var(--surface-border);">
              <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: var(--text-muted);">Complexity</div>
              <div style="font-weight: 700; margin-top: 2px;">${mappingCount} Fields • ${ruleCount} Rules</div>
            </div>
          </div>

          <div>
            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--text-muted); margin-bottom: 6px;">Purpose & Description</div>
            <div style="padding: 12px; background: var(--surface-alt); border-radius: var(--border-radius-sm); border: 1px solid var(--surface-border); font-size: 13px; color: var(--text-color); line-height: 1.5;">
              ${this.escapeHtml(doc.description || 'No description provided for this specification.')}
            </div>
          </div>
        </div>
      `;

      this.openModal(`Specification Quick View: ${doc.id}`, modalHtml, [
        {
          label: '✏️ Edit in Designer',
          class: 'btn-primary',
          action: () => {
            this.closeModal();
            this.currentDoc = JSON.parse(JSON.stringify(doc));
            this.currentDoc._originalId = doc.id;
            this.currentEditorTab = 'tab-meta';
            this.navigateTo('editor');
          }
        },
        {
          label: 'Close',
          class: 'btn-outline',
          action: () => this.closeModal()
        }
      ], { size: 'lg' });
    },

    // ====================================================================
    // 5B. VIEW: USER & TEAM DIRECTORY
    // ====================================================================

    _getUserAvatarColor(name) {
      const palette = ['#5B5CE6', '#0EA5E9', '#10B981', '#8B5CF6', '#EC4899', '#F59E0B', '#14B8A6', '#2563EB'];
      const s = String(name || '');
      let hash = 0;
      for (let i = 0; i < s.length; i++) hash = ((hash << 5) - hash) + s.charCodeAt(i);
      return palette[Math.abs(hash) % palette.length];
    },

    _getUserRoleBadgeClass(role) {
      const r = String(role || '').toLowerCase();
      if (r === 'owner') return 'udir-role-owner';
      if (r === 'author' || r === 'revision author') return 'udir-role-author';
      if (r === 'reviewer' || r === 'approver') return 'udir-role-reviewer';
      if (r === 'action owner' || r === 'remediation owner') return 'udir-role-action';
      return 'udir-role-assignee';
    },

    _getUserInitials(name) {
      const parts = String(name || '').trim().split(/[\s._-]+/).filter(Boolean);
      if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
      return String(name || '?').trim().slice(0, 2).toUpperCase();
    },

    _renderUserProjectChipHtml(proj) {
      const color = proj.color || '#5B5CE6';
      const avatar = this.renderProjectAvatarHtml
        ? this.renderProjectAvatarHtml(proj, 'xs')
        : `<span class="prj-avatar prj-avatar-xs" style="--prj-color:${this.escapeHtml(color)};">${this.escapeHtml(proj.icon || '📁')}</span>`;
      return `
        <button type="button" class="udir-project-chip btn-udir-open-project" data-project-id="${this.escapeHtml(proj.id)}" style="--prj-color:${this.escapeHtml(color)};" title="Open project: ${this.escapeHtml(proj.name)} (${proj.docCount} doc${proj.docCount === 1 ? '' : 's'})">
          ${avatar}
          <span class="udir-project-chip-name">${this.escapeHtml(proj.name)}</span>
          <span class="udir-project-chip-cnt">${proj.docCount}</span>
        </button>
      `;
    },

    renderUserDirectory(container) {
      container = container || document.getElementById('main-content-view');
      if (!container) return;

      const allUsersMap = this.getAllUserStatistics();
      const allUsers = Object.values(allUsersMap);
      const allTeams = this.getAllTeams().sort((a, b) => a.localeCompare(b));
      const allRoles = Array.from(new Set(allUsers.flatMap(u => Array.from(u.roles)))).sort((a, b) => a.localeCompare(b));
      const linkedProjectsMap = {};
      allUsers.forEach(u => {
        (u.projects || []).forEach(p => {
          linkedProjectsMap[p.id] = p;
        });
      });
      const linkedProjects = Object.values(linkedProjectsMap).sort((a, b) => a.name.localeCompare(b.name));

      const st = this._userDirState || {
        search: '',
        team: '',
        projectId: '',
        role: '',
        sort: 'docs_desc',
        view: 'cards'
      };
      this._userDirState = st;

      let filtered = allUsers.filter(u => {
        if (st.team && !u.teams.has(st.team)) return false;
        if (st.role && !u.roles.has(st.role)) return false;
        if (st.projectId === '__none__' && (u.projects || []).length > 0) return false;
        if (st.projectId && st.projectId !== '__none__' && !(u.projects || []).some(p => p.id === st.projectId)) return false;
        if (st.search) {
          const q = st.search.toLowerCase();
          const hay = [
            u.username,
            Array.from(u.teams).join(' '),
            Array.from(u.roles).join(' '),
            (u.projects || []).map(p => p.name).join(' ')
          ].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      filtered.sort((a, b) => {
        if (st.sort === 'name_asc') return a.username.localeCompare(b.username, undefined, { sensitivity: 'base' });
        if (st.sort === 'projects_desc') return (b.projects.length - a.projects.length) || (b.documents.length - a.documents.length) || a.username.localeCompare(b.username);
        if (st.sort === 'recent') return String(b.latestActivity || '').localeCompare(String(a.latestActivity || '')) || (b.documents.length - a.documents.length);
        return (b.documents.length - a.documents.length) || (b.projects.length - a.projects.length) || a.username.localeCompare(b.username);
      });

      const hasFilters = Boolean(st.search || st.team || st.projectId || st.role);

      container.innerHTML = `
        <div class="udir-page">
          <!-- Modern Header -->
          <div class="udir-header">
            <div>
              <h2 class="udir-title">User Directory &amp; Author Attribution</h2>
              <div class="udir-subtitle">Explore contributors, teams, attribution roles, and linked projects across your workspace</div>
            </div>
            <div class="udir-stat-badges">
              <span class="udir-stat-pill"><strong>${allUsers.length}</strong> Contributor${allUsers.length === 1 ? '' : 's'}</span>
              <span class="udir-stat-pill"><strong>${allTeams.length}</strong> Team${allTeams.length === 1 ? '' : 's'}</span>
              <span class="udir-stat-pill"><strong>${linkedProjects.length}</strong> Linked Project${linkedProjects.length === 1 ? '' : 's'}</span>
              <span class="udir-stat-pill"><strong>${(this.documents || []).length}</strong> Doc${(this.documents || []).length === 1 ? '' : 's'}</span>
            </div>
          </div>

          <!-- Filter & View Toolbar -->
          <div class="card udir-toolbar-card">
            <div class="card-body udir-toolbar">
              <div class="udir-search-wrap">
                <span class="udir-search-ico">🔍</span>
                <input type="text" id="user-dir-filter" class="form-control form-control-sm" value="${this.escapeHtml(st.search)}" placeholder="Search contributor, team, role, or project...">
                ${st.search ? `<button type="button" class="udir-search-clear" id="btn-udir-search-clear" title="Clear search">×</button>` : ''}
              </div>
              <select id="udir-filter-team" class="form-control form-control-sm udir-select">
                <option value="">All Teams</option>
                ${allTeams.map(t => `<option value="${this.escapeHtml(t)}" ${st.team === t ? 'selected' : ''}>${this.escapeHtml(t)}</option>`).join('')}
              </select>
              <select id="udir-filter-project" class="form-control form-control-sm udir-select">
                <option value="">All Projects</option>
                <option value="__none__" ${st.projectId === '__none__' ? 'selected' : ''}>No Project Assigned</option>
                ${linkedProjects.map(p => `<option value="${this.escapeHtml(p.id)}" ${st.projectId === p.id ? 'selected' : ''}>${this.escapeHtml(p.icon || '📁')} ${this.escapeHtml(p.name)}</option>`).join('')}
              </select>
              <select id="udir-filter-role" class="form-control form-control-sm udir-select">
                <option value="">All Roles</option>
                ${allRoles.map(r => `<option value="${this.escapeHtml(r)}" ${st.role === r ? 'selected' : ''}>${this.escapeHtml(r)}</option>`).join('')}
              </select>
              <select id="udir-sort" class="form-control form-control-sm udir-select">
                <option value="docs_desc" ${st.sort === 'docs_desc' ? 'selected' : ''}>Most Documents</option>
                <option value="name_asc" ${st.sort === 'name_asc' ? 'selected' : ''}>Name (A–Z)</option>
                <option value="projects_desc" ${st.sort === 'projects_desc' ? 'selected' : ''}>Most Projects</option>
                <option value="recent" ${st.sort === 'recent' ? 'selected' : ''}>Recent Activity</option>
              </select>
              <div class="udir-view-toggle" role="group" aria-label="View layout">
                <button type="button" class="udir-view-btn ${st.view === 'cards' ? 'active' : ''}" data-view="cards" title="Card Grid">▦ Cards</button>
                <button type="button" class="udir-view-btn ${st.view === 'table' ? 'active' : ''}" data-view="table" title="Table View">☰ Table</button>
              </div>
              ${hasFilters ? `<button type="button" class="btn btn-outline btn-sm" id="btn-udir-reset">Reset</button>` : ''}
            </div>
          </div>

          <!-- Content -->
          ${allUsers.length === 0 ? `
            <div class="card udir-empty-card">
              <div class="card-body">
                <div style="font-size:40px;margin-bottom:10px;">👥</div>
                <h3 style="margin:0 0 6px;color:var(--text-color);">No Contributors Yet</h3>
                <p style="margin:0 auto;max-width:460px;font-size:13px;color:var(--text-muted);">Assign owners, authors, reviewers, assignees, or breakdown action owners to any document to build your team directory automatically.</p>
              </div>
            </div>
          ` : filtered.length === 0 ? `
            <div class="card udir-empty-card">
              <div class="card-body">
                <div style="font-size:34px;margin-bottom:8px;">🔎</div>
                <h3 style="margin:0 0 6px;color:var(--text-color);">No matching contributors</h3>
                <p style="margin:0 auto 14px;font-size:13px;color:var(--text-muted);">Adjust your search or clear filters to view all ${allUsers.length} contributor(s).</p>
                <button type="button" class="btn btn-outline btn-sm" id="btn-udir-empty-reset">Clear Filters</button>
              </div>
            </div>
          ` : st.view === 'cards' ? `
            <div class="udir-grid">
              ${filtered.map(u => {
                const avatarBg = this._getUserAvatarColor(u.username);
                const initials = this._getUserInitials(u.username);
                const teamsArr = Array.from(u.teams);
                const rolesArr = Array.from(u.roles);
                const projs = u.projects || [];
                const modeParts = [];
                if (u.modeCounts.spec > 0) modeParts.push(`${u.modeCounts.spec} Spec`);
                if (u.modeCounts.breakdown > 0) modeParts.push(`${u.modeCounts.breakdown} Breakdown`);
                if (u.modeCounts.hybrid > 0) modeParts.push(`${u.modeCounts.hybrid} Hybrid`);
                const lastDate = u.latestActivity ? new Date(u.latestActivity).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';

                return `
                  <article class="udir-card">
                    <div class="udir-card-top">
                      <div class="udir-card-identity">
                        <div class="udir-avatar" style="background:${avatarBg};">${this.escapeHtml(initials)}</div>
                        <div style="min-width:0;">
                          <h3 class="udir-name">${this.escapeHtml(u.username)}</h3>
                          <div class="udir-teams">
                            ${teamsArr.length > 0
                              ? teamsArr.map(t => `<span class="udir-team-chip">${this.escapeHtml(t)}</span>`).join('')
                              : '<span class="udir-muted-text">No team assigned</span>'}
                          </div>
                        </div>
                      </div>
                      <span class="udir-doc-count-pill" title="Total related documents">${u.documents.length} doc${u.documents.length === 1 ? '' : 's'}</span>
                    </div>

                    <div class="udir-card-block">
                      <div class="udir-block-label">Attribution Roles</div>
                      <div class="udir-pill-wrap">
                        ${rolesArr.map(r => `<span class="udir-role-pill ${this._getUserRoleBadgeClass(r)}">${this.escapeHtml(r)}</span>`).join('')}
                      </div>
                    </div>

                    <div class="udir-card-block">
                      <div class="udir-block-label">Related Projects (${projs.length})</div>
                      ${projs.length > 0 ? `
                        <div class="udir-pill-wrap">
                          ${projs.slice(0, 5).map(p => this._renderUserProjectChipHtml(p)).join('')}
                          ${projs.length > 5 ? `<span class="udir-more-pill">+${projs.length - 5} more</span>` : ''}
                        </div>
                      ` : `<span class="udir-muted-text">No project assigned to related docs</span>`}
                    </div>

                    <div class="udir-card-footer">
                      <div class="udir-card-meta">
                        ${modeParts.length > 0 ? `<span>${modeParts.join(' · ')}</span>` : ''}
                        ${lastDate ? `<span>${modeParts.length > 0 ? ' • ' : ''}Active ${this.escapeHtml(lastDate)}</span>` : ''}
                      </div>
                      <button type="button" class="btn btn-primary btn-sm btn-view-user-docs" data-user="${this.escapeHtml(u.key)}">
                        View Docs →
                      </button>
                    </div>
                  </article>
                `;
              }).join('')}
            </div>
          ` : `
            <div class="card">
              <div class="card-body" style="padding:0;">
                <div class="table-responsive">
                  <table class="table-custom udir-table" id="table-user-directory">
                    <thead>
                      <tr>
                        <th>Contributor</th>
                        <th>Team(s)</th>
                        <th>Attribution Roles</th>
                        <th>Related Projects</th>
                        <th style="width:110px;">Documents</th>
                        <th style="width:130px;text-align:right;">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${filtered.map(u => {
                        const avatarBg = this._getUserAvatarColor(u.username);
                        const initials = this._getUserInitials(u.username);
                        const teamsArr = Array.from(u.teams);
                        const rolesArr = Array.from(u.roles);
                        const projs = u.projects || [];
                        return `
                          <tr class="user-dir-row">
                            <td>
                              <div style="display:flex;align-items:center;gap:10px;">
                                <div class="udir-avatar udir-avatar-sm" style="background:${avatarBg};">${this.escapeHtml(initials)}</div>
                                <div>
                                  <strong style="color:var(--text-color);">${this.escapeHtml(u.username)}</strong>
                                  ${u.latestActivity ? `<div style="font-size:11px;color:var(--text-muted);">Active ${this.escapeHtml(new Date(u.latestActivity).toLocaleDateString())}</div>` : ''}
                                </div>
                              </div>
                            </td>
                            <td>
                              ${teamsArr.length > 0
                                ? `<div class="udir-pill-wrap">${teamsArr.map(t => `<span class="udir-team-chip">${this.escapeHtml(t)}</span>`).join('')}</div>`
                                : '<span class="udir-muted-text">—</span>'}
                            </td>
                            <td>
                              <div class="udir-pill-wrap">
                                ${rolesArr.map(r => `<span class="udir-role-pill ${this._getUserRoleBadgeClass(r)}">${this.escapeHtml(r)}</span>`).join('')}
                              </div>
                            </td>
                            <td>
                              ${projs.length > 0
                                ? `<div class="udir-pill-wrap">${projs.map(p => this._renderUserProjectChipHtml(p)).join('')}</div>`
                                : '<span class="udir-muted-text">—</span>'}
                            </td>
                            <td>
                              <strong style="font-size:14px;color:var(--primary-color);">${u.documents.length}</strong>
                              <span style="font-size:11px;color:var(--text-muted);">doc${u.documents.length === 1 ? '' : 's'}</span>
                            </td>
                            <td style="text-align:right;">
                              <button type="button" class="btn btn-primary btn-sm btn-view-user-docs" data-user="${this.escapeHtml(u.key)}">View Docs →</button>
                            </td>
                          </tr>
                        `;
                      }).join('')}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          `}
        </div>
      `;

      const refresh = () => this.renderUserDirectory(container);

      const filterInput = container.querySelector('#user-dir-filter');
      if (filterInput) {
        let timer = null;
        filterInput.addEventListener('input', (e) => {
          st.search = e.target.value;
          clearTimeout(timer);
          timer = setTimeout(() => {
            refresh();
            const restored = container.querySelector('#user-dir-filter');
            if (restored) {
              restored.focus();
              restored.setSelectionRange(restored.value.length, restored.value.length);
            }
          }, 120);
        });
      }
      container.querySelector('#btn-udir-search-clear')?.addEventListener('click', () => {
        st.search = '';
        refresh();
        container.querySelector('#user-dir-filter')?.focus();
      });
      container.querySelector('#udir-filter-team')?.addEventListener('change', (e) => { st.team = e.target.value; refresh(); });
      container.querySelector('#udir-filter-project')?.addEventListener('change', (e) => { st.projectId = e.target.value; refresh(); });
      container.querySelector('#udir-filter-role')?.addEventListener('change', (e) => { st.role = e.target.value; refresh(); });
      container.querySelector('#udir-sort')?.addEventListener('change', (e) => { st.sort = e.target.value; refresh(); });
      container.querySelectorAll('.udir-view-btn').forEach(btn => {
        btn.addEventListener('click', () => { st.view = btn.dataset.view || 'cards'; refresh(); });
      });

      const resetAll = () => {
        this._userDirState = { search: '', team: '', projectId: '', role: '', sort: 'docs_desc', view: st.view };
        refresh();
      };
      container.querySelector('#btn-udir-reset')?.addEventListener('click', resetAll);
      container.querySelector('#btn-udir-empty-reset')?.addEventListener('click', resetAll);

      container.querySelectorAll('.btn-udir-open-project').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const pid = btn.dataset.projectId;
          if (!pid) return;
          this._activeProjectId = pid;
          this.navigateTo('projects');
        });
      });

      container.querySelectorAll('.btn-view-user-docs').forEach(b => {
        b.addEventListener('click', (e) => {
          this.showUserDocumentsModal(e.currentTarget.dataset.user);
        });
      });
    },

    showUserDocumentsModal(userIdentifier) {
      const allUsersMap = this.getAllUserStatistics();
      const key = String(userIdentifier || '').trim().toLowerCase();
      const uData = allUsersMap[key] || Object.values(allUsersMap).find(u => u.username.toLowerCase() === key || u.key === key);
      if (!uData || !uData.documents || uData.documents.length === 0) {
        this.showToast(`No documents found for user "${userIdentifier}"`, 'info');
        return;
      }

      const displayName = uData.username;
      const avatarBg = this._getUserAvatarColor(displayName);
      const initials = this._getUserInitials(displayName);
      const rolesArr = Array.from(uData.roles);
      const teamsArr = Array.from(uData.teams);
      const projs = uData.projects || [];
      const projMap = {};
      (this.projects || []).forEach(p => { if (p && p.id) projMap[p.id] = p; });
      let activeProjFilter = '';

      const renderRows = (projId) => {
        const docs = uData.documents.filter(d => !projId || (projId === '__none__' ? !d.projectId : d.projectId === projId));
        if (docs.length === 0) {
          return `<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--text-muted);">No documents match this project filter.</td></tr>`;
        }
        return docs.map(doc => {
          const docRoles = this.getUserRolesInDocument(displayName, doc);
          const pr = doc.projectId ? projMap[doc.projectId] : null;
          const prAvatar = pr && this.renderProjectAvatarHtml
            ? this.renderProjectAvatarHtml(pr, 'xs')
            : (pr ? `<span>${this.escapeHtml(pr.icon || '📁')}</span>` : '');
          return `
            <tr>
              <td>
                <strong style="color:var(--text-color);">${this.escapeHtml(doc.title || 'Untitled Document')}</strong>
                <div style="font-size:11px;color:var(--text-muted);">${this.escapeHtml(doc.id)} &bull; v${this.escapeHtml(doc.version || '1.0')} &bull; ${this.escapeHtml(doc.docMode || 'spec')}</div>
              </td>
              <td>
                ${pr
                  ? `<span class="doc-project-pill" style="border-color:${this.escapeHtml(pr.color || '#5B5CE6')}55;background:${this.escapeHtml(pr.color || '#5B5CE6')}14;">${prAvatar} ${this.escapeHtml(pr.name)}</span>`
                  : '<span class="udir-muted-text">—</span>'}
              </td>
              <td>${doc.team ? `<span class="udir-team-chip">${this.escapeHtml(doc.team)}</span>` : '<span class="udir-muted-text">—</span>'}</td>
              <td>
                <div class="udir-pill-wrap">
                  ${docRoles.map(r => `<span class="udir-role-pill ${this._getUserRoleBadgeClass(r)}">${this.escapeHtml(r)}</span>`).join('')}
                </div>
              </td>
              <td>${this.getStatusBadge(doc.status)}</td>
              <td style="text-align:right;">
                <button type="button" class="btn btn-outline btn-sm btn-user-open-doc" data-id="${this.escapeHtml(doc.id)}">Open →</button>
              </td>
            </tr>
          `;
        }).join('');
      };

      const hasUnassigned = uData.documents.some(d => !d.projectId);
      const modalHtml = `
        <div class="udir-modal-wrap">
          <div class="udir-modal-hero">
            <div class="udir-avatar udir-avatar-lg" style="background:${avatarBg};">${this.escapeHtml(initials)}</div>
            <div style="flex:1;min-width:0;">
              <div style="font-size:1.1rem;font-weight:800;color:var(--text-color);">${this.escapeHtml(displayName)}</div>
              <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">
                ${uData.documents.length} document${uData.documents.length === 1 ? '' : 's'}
                ${teamsArr.length > 0 ? ` &bull; Team: ${this.escapeHtml(teamsArr.join(', '))}` : ''}
                &bull; ${projs.length} project${projs.length === 1 ? '' : 's'}
              </div>
              <div class="udir-pill-wrap" style="margin-top:8px;">
                ${rolesArr.map(r => `<span class="udir-role-pill ${this._getUserRoleBadgeClass(r)}">${this.escapeHtml(r)}</span>`).join('')}
              </div>
            </div>
          </div>

          ${projs.length > 0 ? `
            <div class="udir-modal-proj-filters" id="udir-modal-proj-filters">
              <button type="button" class="udir-filter-chip active" data-proj-filter="">All (${uData.documents.length})</button>
              ${projs.map(p => `
                <button type="button" class="udir-filter-chip" data-proj-filter="${this.escapeHtml(p.id)}" style="--prj-color:${this.escapeHtml(p.color)};">
                  ${this.renderProjectAvatarHtml ? this.renderProjectAvatarHtml(p, 'xs') : this.escapeHtml(p.icon || '📁')}
                  <span>${this.escapeHtml(p.name)}</span>
                  <strong>${p.docCount}</strong>
                </button>
              `).join('')}
              ${hasUnassigned ? `<button type="button" class="udir-filter-chip" data-proj-filter="__none__">No Project</button>` : ''}
            </div>
          ` : ''}

          <div style="max-height:56vh;overflow-y:auto;" class="table-responsive">
            <table class="table-custom">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Project</th>
                  <th>Team</th>
                  <th>Roles</th>
                  <th>Status</th>
                  <th style="text-align:right;">Action</th>
                </tr>
              </thead>
              <tbody id="udir-modal-tbody">
                ${renderRows('')}
              </tbody>
            </table>
          </div>
        </div>
      `;

      this.openModal(`Contributor Profile — ${displayName}`, modalHtml, [
        { label: 'Close', class: 'btn-outline', action: () => this.closeModal() }
      ], { size: 'lg' });

      const bindOpenButtons = () => {
        document.querySelectorAll('#udir-modal-tbody .btn-user-open-doc').forEach(btn => {
          btn.addEventListener('click', (e) => {
            const docId = e.currentTarget.dataset.id;
            const targetDoc = this.documents.find(d => d.id === docId);
            if (targetDoc) {
              this.closeModal();
              this.currentDoc = JSON.parse(JSON.stringify(targetDoc));
              this.currentDoc._originalId = targetDoc.id;
              this.currentEditorTab = targetDoc.docMode === 'breakdown' ? 'tab-breakdown' : 'tab-meta';
              this.navigateTo('editor', { activeTab: this.currentEditorTab });
            }
          });
        });
      };

      document.querySelectorAll('#udir-modal-proj-filters .udir-filter-chip').forEach(chip => {
        chip.addEventListener('click', () => {
          activeProjFilter = chip.dataset.projFilter || '';
          document.querySelectorAll('#udir-modal-proj-filters .udir-filter-chip').forEach(c => c.classList.toggle('active', c === chip));
          const tbody = document.getElementById('udir-modal-tbody');
          if (tbody) {
            tbody.innerHTML = renderRows(activeProjFilter);
            bindOpenButtons();
          }
        });
      });

      bindOpenButtons();
    },

    // ====================================================================
    // REAL-TIME UNIVERSAL KEYWORD SEARCH & DOWNLOAD SYSTEM
    // ====================================================================

    performUnifiedSearch(query) {
      if (!query || query.trim().length < 2) return [];
      const q = query.toLowerCase().trim();
      const results = [];
      const seenIds = new Set();

      // 1. Search through search_keywords.json pool (All System Features, Templates, Files & Samples)
      const keywordsPool = (Array.isArray(this.searchKeywords) && this.searchKeywords.length > 0)
        ? this.searchKeywords
        : (window.DQD_DEFAULT_SEARCH_KEYWORDS || []);

      keywordsPool.forEach(item => {
        let score = 0;
        const titleMatch = (item.title || '').toLowerCase().includes(q);
        const descMatch = (item.description || '').toLowerCase().includes(q);
        const catMatch = (item.category || '').toLowerCase().includes(q);
        const pathMatch = (item.filePath || '').toLowerCase().includes(q);
        const kwMatch = (item.keywords || []).some(k => (k || '').toLowerCase().includes(q));

        if (titleMatch) score += 12;
        if (kwMatch) score += 10;
        if (pathMatch) score += 8;
        if (descMatch) score += 4;
        if (catMatch) score += 2;

        if (score > 0) {
          results.push({
            id: item.id,
            title: item.title,
            category: item.category || 'System Features',
            description: item.description || '',
            filePath: item.filePath || '',
            fileType: item.fileType || '',
            keywords: item.keywords || [],
            viewAction: item.viewAction || null,
            downloadAction: item.downloadAction || null,
            score,
            source: 'keywords'
          });
          seenIds.add(item.id);
        }
      });

      // 2. Search through Saved Documents (Real user specifications)
      (this.documents || []).forEach(doc => {
        let score = 0;
        const titleMatch = (doc.title || '').toLowerCase().includes(q);
        const idMatch = (doc.id || '').toLowerCase().includes(q);
        const typeMatch = (doc.validationType || '').toLowerCase().includes(q);
        const teamMatch = (doc.team || '').toLowerCase().includes(q);
        const userMatch = (doc.usernames || []).some(u => (u || '').toLowerCase().includes(q));
        const domainMatch = (doc.businessDomain || '').toLowerCase().includes(q);
        const notesMatch = (doc.notes || '').toLowerCase().includes(q);

        if (titleMatch) score += 14;
        if (idMatch) score += 10;
        if (notesMatch) score += 8;
        if (typeMatch || teamMatch || userMatch || domainMatch) score += 6;

        if (score > 0) {
          const itemId = `doc-${doc.id}`;
          if (!seenIds.has(itemId)) {
            results.push({
              id: itemId,
              title: doc.title || 'Untitled Specification',
              category: 'Saved Documents',
              description: `${doc.id} • ${doc.validationType || 'Model Validation'} ${doc.team ? '• Team: ' + doc.team : ''} ${doc.owner ? '• Owner: ' + doc.owner : ''}`,
              filePath: `documents/${doc.id}.dldoc`,
              fileType: 'dldoc',
              keywords: [doc.id, doc.validationType || '', doc.team || '', doc.owner || ''],
              viewAction: { type: 'open_doc', target: doc.id, label: 'Open in Editor' },
              downloadAction: { type: 'download_doc', target: doc.id, filename: `${doc.title || doc.id}.dldoc`, label: 'Download .dldoc' },
              score,
              source: 'documents',
              rawDoc: doc
            });
            seenIds.add(itemId);
          }
        }

        // Search SQL queries inside this document
        (doc.sqlQueries || []).forEach((qObj, idx) => {
          if ((qObj.query || '').toLowerCase().includes(q) || (qObj.title || '').toLowerCase().includes(q)) {
            const qId = `doc-query-${doc.id}-${idx}`;
            if (!seenIds.has(qId)) {
              results.push({
                id: qId,
                title: `Query: ${qObj.title || 'Validation Query'} (${qObj.dialect || 'Trino'})`,
                category: 'SQL Queries in Documents',
                description: `in Document "${doc.title || doc.id}": ${(qObj.query || '').slice(0, 100).replace(/\n/g, ' ')}...`,
                filePath: '',
                fileType: 'sql',
                keywords: [qObj.title || '', qObj.dialect || '', doc.title || ''],
                viewAction: { type: 'open_doc_tab', target: doc.id, tab: 'tab-sql', label: 'View in Editor' },
                downloadAction: { type: 'download_raw_sql', content: qObj.query || '', filename: `${(qObj.title || 'query').replace(/[^a-zA-Z0-9_-]/g, '_')}.sql`, label: 'Download SQL' },
                score: 5,
                source: 'doc-queries'
              });
              seenIds.add(qId);
            }
          }
        });
      });

      // 3. Search through SQL Assertions Library
      (this.sqlAssertions || []).forEach(assert => {
        let score = 0;
        const titleMatch = (assert.title || '').toLowerCase().includes(q);
        const docTitleMatch = (assert.documentTitle || '').toLowerCase().includes(q);
        const queryMatch = (assert.query || '').toLowerCase().includes(q);
        const dialectMatch = (assert.dialect || '').toLowerCase().includes(q);

        if (titleMatch) score += 10;
        if (docTitleMatch) score += 6;
        if (queryMatch) score += 5;
        if (dialectMatch) score += 3;

        if (score > 0) {
          const aId = `assert-${assert.id}`;
          if (!seenIds.has(aId)) {
            results.push({
              id: aId,
              title: assert.title || 'Assertion Query',
              category: 'SQL Assertions Library',
              description: `Doc: ${assert.documentTitle || 'Untitled'} (${assert.dialect || 'Trino'}) • ${(assert.query || '').slice(0, 90).replace(/\n/g, ' ')}...`,
              filePath: 'sql_assertions.json',
              fileType: 'sql',
              keywords: [assert.title || '', assert.documentTitle || '', assert.dialect || ''],
              viewAction: { type: 'navigate', target: 'sql-library', label: 'Open Workbench' },
              downloadAction: { type: 'download_raw_sql', content: assert.query || '', filename: `${(assert.title || 'assertion').replace(/[^a-zA-Z0-9_-]/g, '_')}.sql`, label: 'Download SQL' },
              score,
              source: 'sql_assertions'
            });
            seenIds.add(aId);
          }
        }
      });

      // 4. Search through Saved Breakdowns
      (this.breakdowns || []).forEach(brk => {
        let score = 0;
        const itemText = (brk.items || []).map(it => `${it.title || ''} ${it.owner || ''} ${it.actionType || ''} ${it.actionDate || ''} ${it.details || ''} ${it.tag || ''}`).join(' ').toLowerCase();
        const richNotesText = (brk.richNotes || []).map(n => `${n.title || ''} ${n.html || ''}`).join(' ').toLowerCase();
        if ((brk.title || '').toLowerCase().includes(q)) score += 14;
        if ((brk.id || '').toLowerCase().includes(q)) score += 10;
        if ((brk.summary || '').toLowerCase().includes(q) || (brk.notes || '').toLowerCase().includes(q) || richNotesText.includes(q) || itemText.includes(q)) score += 7;
        if ((brk.mode || '').toLowerCase().includes(q) || (brk.domain || '').toLowerCase().includes(q) || (brk.owner || '').toLowerCase().includes(q)) score += 5;

        if (score > 0) {
          const bId = `brk-${brk.id}`;
          if (!seenIds.has(bId)) {
            results.push({
              id: bId,
              title: brk.title || 'Untitled Breakdown',
              category: 'Breakdowns',
              description: `${brk.id} • Mode: ${brk.mode || 'custom'} • ${(brk.items || []).length} items • v${brk.version || '1.0'}`,
              filePath: `${brk.id}.dlbreakdown`,
              fileType: 'dlbreakdown',
              keywords: [brk.id, brk.mode || '', brk.domain || '', brk.owner || ''],
              viewAction: { type: 'open_breakdown', target: brk.id, label: 'Open in Studio' },
              score,
              source: 'breakdowns'
            });
            seenIds.add(bId);
          }
        }
      });

      return results.sort((a, b) => b.score - a.score);
    },

    renderGlobalSearchDropdown(query, container) {
      if (!query || query.trim().length < 2) {
        container.style.display = 'none';
        return;
      }

      const results = this.performUnifiedSearch(query);

      if (results.length === 0) {
        container.innerHTML = `
          <div style="padding: 16px; font-size: 13px; color: var(--text-muted); text-align: center;">
            <div style="font-size: 20px; margin-bottom: 6px;">🔍</div>
            No features, templates, files, or documents matching "<strong>${this.escapeHtml(query)}</strong>"
            <div style="font-size: 11px; margin-top: 6px; color: var(--text-muted);">Try searching for: <em>reconciliation, dbt, sql, metadata, rules, vocabulary</em></div>
          </div>
        `;
        container.style.display = 'block';
        return;
      }

      const highlight = (text) => {
        if (!text) return '';
        const safeQ = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp('(' + safeQ + ')', 'gi');
        return this.escapeHtml(text).replace(regex, '<mark>$1</mark>');
      };

      // Group by category
      const categories = {};
      results.forEach(item => {
        const cat = item.category || 'System Features';
        if (!categories[cat]) categories[cat] = [];
        categories[cat].push(item);
      });

      let html = `
        <div style="padding: 6px 10px; font-size: 11px; color: var(--text-muted); font-weight: 700; border-bottom: 1px solid var(--surface-border); display: flex; justify-content: space-between; align-items: center;">
          <span>SEARCH RESULTS (${results.length} found)</span>
          <span style="font-size: 10px; color: var(--primary-color);">Keyword-indexed</span>
        </div>
      `;

      // Render top items per category
      let renderedCount = 0;
      const categoryIcons = {
        'System Features': '⚡',
        'Document Templates': '📋',
        'Files & Datasets': '📁',
        'Saved Documents': '📑',
        'SQL Assertions Library': '💾',
        'SQL Queries in Documents': '💾',
        'Breakdowns': '🧩'
      };

      for (const [catName, items] of Object.entries(categories)) {
        if (renderedCount >= 14) break;
        const icon = categoryIcons[catName] || '📌';
        html += `<div class="search-popover-header"><span>${icon} ${this.escapeHtml(catName)}</span> <span style="font-size: 10px; opacity: 0.8;">(${items.length})</span></div>`;

        items.slice(0, 4).forEach(item => {
          renderedCount++;
          const viewLabel = item.viewAction ? (item.viewAction.label || 'View') : 'View';
          const downloadLabel = item.downloadAction ? (item.downloadAction.label || 'Download') : '';

          html += `
            <div class="search-popover-item" data-id="${this.escapeHtml(item.id)}">
              <div class="search-item-info">
                <div class="search-item-title">
                  <span>${highlight(item.title)}</span>
                </div>
                <div class="search-item-meta">${highlight(item.description)}</div>
                ${item.filePath ? `<div style="font-size: 10px; color: var(--primary-color); margin-top: 2px; font-family: monospace;">📁 ${this.escapeHtml(item.filePath)}</div>` : ''}
              </div>
              <div class="search-item-actions">
                ${item.viewAction ? `
                  <button type="button" class="search-btn-action search-btn-primary btn-do-view" title="${this.escapeHtml(viewLabel)}" data-id="${this.escapeHtml(item.id)}">
                    <span>👁️</span> <span>${this.escapeHtml(viewLabel)}</span>
                  </button>
                ` : ''}
                ${item.downloadAction ? `
                  <button type="button" class="search-btn-action search-btn-download btn-do-download" title="${this.escapeHtml(downloadLabel)}" data-id="${this.escapeHtml(item.id)}">
                    <span>📥</span> <span>Download</span>
                  </button>
                ` : ''}
              </div>
            </div>
          `;
        });
      }

      if (results.length > renderedCount) {
        html += `
          <div id="btn-show-all-search-results" style="padding: 10px; text-align: center; font-size: 12px; font-weight: 700; color: var(--primary-color); cursor: pointer; border-top: 1px solid var(--surface-border); background: var(--surface-alt); border-radius: 0 0 6px 6px;">
            🔍 Press Enter or Click Here to view all ${results.length} results &rarr;
          </div>
        `;
      }

      container.innerHTML = html;
      container.style.display = 'block';

      // Attach View Actions
      container.querySelectorAll('.btn-do-view').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          container.style.display = 'none';
          const itemId = btn.dataset.id;
          const targetItem = results.find(r => r.id === itemId);
          if (targetItem && targetItem.viewAction) {
            this.handleSearchResultAction('view', targetItem.viewAction, targetItem);
          }
        });
      });

      // Attach Download Actions
      container.querySelectorAll('.btn-do-download').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const itemId = btn.dataset.id;
          const targetItem = results.find(r => r.id === itemId);
          if (targetItem && targetItem.downloadAction) {
            this.handleSearchResultAction('download', targetItem.downloadAction, targetItem);
          }
        });
      });

      // Clicking on the item row itself triggers View
      container.querySelectorAll('.search-popover-item').forEach(row => {
        row.addEventListener('click', (e) => {
          if (e.target.closest('.search-item-actions')) return;
          container.style.display = 'none';
          const itemId = row.dataset.id;
          const targetItem = results.find(r => r.id === itemId);
          if (targetItem && targetItem.viewAction) {
            this.handleSearchResultAction('view', targetItem.viewAction, targetItem);
          }
        });
      });

      const showAllBtn = container.querySelector('#btn-show-all-search-results');
      if (showAllBtn) {
        showAllBtn.addEventListener('click', () => {
          container.style.display = 'none';
          this.showFullSearchResultsModal(query);
        });
      }
    },

    handleSearchResultAction(actionType, actionObj, item) {
      if (!actionObj) return;

      if (actionType === 'view') {
        const type = actionObj.type;
        const target = actionObj.target;
        if (type === 'navigate') {
          this.navigateTo(target);
        } else if (type === 'use_template') {
          const tpl = (this.templates || []).find(t => t.id === target);
          if (tpl) {
            this.currentDoc = null;
            this.navigateTo('editor', { template: tpl });
            this.showToast(`Loaded "${tpl.name}" into Editor`, 'info');
          } else {
            this.navigateTo('templates');
          }
        } else if (type === 'preview_file') {
          const downloadUrl = (item.downloadAction && item.downloadAction.url) ? item.downloadAction.url : target;
          this.previewFileModal(target, item.fileType, item.title, downloadUrl);
        } else if (type === 'open_doc') {
          const targetDoc = (this.documents || []).find(d => d.id === target);
          if (targetDoc) {
            this.currentDoc = JSON.parse(JSON.stringify(targetDoc));
            this.currentDoc._originalId = targetDoc.id;
            this.currentEditorTab = 'tab-meta';
            this.navigateTo('editor');
            this.showToast(`Opened "${targetDoc.title || targetDoc.id}" in Editor`, 'info');
          }
        } else if (type === 'open_doc_tab') {
          const targetDoc = (this.documents || []).find(d => d.id === target);
          if (targetDoc) {
            this.currentDoc = JSON.parse(JSON.stringify(targetDoc));
            this.currentDoc._originalId = targetDoc.id;
            this.currentEditorTab = actionObj.tab || 'tab-sql';
            this.navigateTo('editor', { activeTab: actionObj.tab || 'tab-sql' });
          }
        } else if (type === 'open_breakdown') {
          if (typeof this.openBreakdownInStudio === 'function') {
            this.openBreakdownInStudio(target, 'studio');
          }
        }
      } else if (actionType === 'download') {
        const type = actionObj.type;
        if (type === 'download_file') {
          this.downloadFileFromUrl(actionObj.url, actionObj.filename);
        } else if (type === 'export_template_json') {
          const tpl = (this.templates || []).find(t => t.id === actionObj.target);
          if (tpl) {
            this.downloadJson(tpl, actionObj.filename || `${tpl.id}.json`);
            this.showToast(`Downloaded template "${tpl.name}"`, 'success');
          } else {
            this.downloadJson(this.templates || [], 'templates_catalog.json');
          }
        } else if (type === 'download_doc') {
          const targetDoc = (this.documents || []).find(d => d.id === actionObj.target);
          if (targetDoc) {
            this.downloadBlob(new Blob([JSON.stringify(targetDoc, null, 2)], { type: 'application/json' }), actionObj.filename || `${targetDoc.id}.dldoc`);
            this.showToast(`Downloaded "${targetDoc.title || targetDoc.id}.dldoc"`, 'success');
          }
        } else if (type === 'download_raw_sql') {
          this.downloadBlob(new Blob([actionObj.content || ''], { type: 'text/sql' }), actionObj.filename || 'query.sql');
          this.showToast(`Downloaded "${actionObj.filename || 'query.sql'}"`, 'success');
        } else if (type === 'backup') {
          this.exportCompleteBackup();
        }
      }
    },

    async downloadFileFromUrl(url, filename) {
      const resolvedFilename = filename || url.split('/').pop() || 'download';
      try {
        const resp = await fetch(url);
        if (resp.ok) {
          const blob = await resp.blob();
          this.downloadBlob(blob, resolvedFilename);
          this.showToast(`Downloaded ${resolvedFilename}`, 'success');
          return;
        }
      } catch (e) {
        // Fallback for file:// or offline protocol
      }
      const a = document.createElement('a');
      a.href = url;
      a.download = resolvedFilename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => document.body.removeChild(a), 100);
      this.showToast(`Downloading ${resolvedFilename}...`, 'info');
    },

    async previewFileModal(filePath, fileType, title, downloadUrl) {
      let content = '';
      try {
        const resp = await fetch(filePath);
        if (resp.ok) {
          content = await resp.text();
        } else {
          content = `Could not fetch file preview directly (${resp.statusText}). You can download the file directly below.`;
        }
      } catch (e) {
        content = `File preview unavailable via offline protocol. Please use the Download button below.`;
      }

      let formattedHtml = '';
      const fType = (fileType || filePath.split('.').pop() || '').toLowerCase();
      if (fType === 'json') {
        try {
          const parsed = JSON.parse(content);
          formattedHtml = `<pre style="max-height: 420px; overflow: auto; background: #1e1e1e; color: #d4d4d4; padding: 12px; border-radius: 6px; font-size: 11px; font-family: Consolas, monospace; line-height: 1.4;"><code>${this.escapeHtml(JSON.stringify(parsed, null, 2))}</code></pre>`;
        } catch (e) {
          formattedHtml = `<pre style="max-height: 420px; overflow: auto; background: #1e1e1e; color: #d4d4d4; padding: 12px; border-radius: 6px; font-size: 11px; font-family: Consolas, monospace; line-height: 1.4;"><code>${this.escapeHtml(content)}</code></pre>`;
        }
      } else {
        formattedHtml = `<pre style="max-height: 420px; overflow: auto; background: #f8f9fa; color: #212529; border: 1px solid #dee2e6; padding: 12px; border-radius: 6px; font-size: 11px; font-family: Consolas, monospace; line-height: 1.4;"><code>${this.escapeHtml(content)}</code></pre>`;
      }

      const buttons = [
        { label: 'Close', class: 'btn-outline', action: () => this.closeModal() }
      ];
      if (downloadUrl || filePath) {
        const dUrl = downloadUrl || filePath;
        const fname = dUrl.split('/').pop();
        buttons.push({
          label: `📥 Download ${fname}`,
          class: 'btn-primary',
          action: () => {
            this.downloadFileFromUrl(dUrl, fname);
          }
        });
      }

      this.openModal(title || filePath, `
        <div style="margin-bottom: 10px; font-size: 12px; color: var(--text-muted); display: flex; gap: 14px; flex-wrap: wrap;">
          <span><strong>File Path:</strong> <code>${this.escapeHtml(filePath)}</code></span>
          <span><strong>Format:</strong> ${fType.toUpperCase()}</span>
        </div>
        ${formattedHtml}
      `, buttons);
    },

    showFullSearchResultsModal(query) {
      const results = this.performUnifiedSearch(query);

      const highlight = (text) => {
        if (!text) return '';
        const safeQ = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp('(' + safeQ + ')', 'gi');
        return this.escapeHtml(text).replace(regex, '<mark>$1</mark>');
      };

      const categories = {};
      results.forEach(item => {
        const cat = item.category || 'System Features';
        if (!categories[cat]) categories[cat] = [];
        categories[cat].push(item);
      });

      const modalHtml = `
        <div style="margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid var(--surface-border); padding-bottom: 10px;">
          <div>
            <div style="font-size: 14px; font-weight: 700; color: var(--text-color);">
              Found ${results.length} matching item(s) for "<strong>${this.escapeHtml(query)}</strong>"
            </div>
            <div style="font-size: 12px; color: var(--text-muted);">
              Direct access and downloads across all system features, templates, files, saved documents, and SQL queries.
            </div>
          </div>
        </div>

        <div style="display: flex; gap: 6px; margin-bottom: 14px; flex-wrap: wrap;" id="search-modal-filter-pills">
          <button type="button" class="btn btn-primary btn-sm pill-filter active" data-cat="all">All (${results.length})</button>
          ${Object.entries(categories).map(([cName, cItems]) => `
            <button type="button" class="btn btn-outline btn-sm pill-filter" data-cat="${this.escapeHtml(cName)}">
              ${this.escapeHtml(cName)} (${cItems.length})
            </button>
          `).join('')}
        </div>

        <div id="search-modal-results-list" style="max-height: 480px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px;">
          ${results.map(item => `
            <div class="search-modal-result-card card" data-cat="${this.escapeHtml(item.category)}" style="margin-bottom: 0; padding: 12px; display: flex; align-items: center; justify-content: space-between; gap: 14px;">
              <div style="flex: 1; min-width: 0;">
                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                  <span class="badge badge-info" style="font-size: 10px;">${this.escapeHtml(item.category)}</span>
                  <span style="font-weight: 700; font-size: 13px; color: var(--text-color);">${highlight(item.title)}</span>
                </div>
                <div style="font-size: 12px; color: var(--text-muted); line-height: 1.4;">${highlight(item.description)}</div>
                ${item.filePath ? `
                  <div style="font-size: 11px; color: var(--primary-color); margin-top: 4px; font-family: monospace;">
                    📁 ${this.escapeHtml(item.filePath)}
                  </div>
                ` : ''}
              </div>
              <div style="display: flex; gap: 8px; flex-shrink: 0; align-items: center;">
                ${item.viewAction ? `
                  <button type="button" class="btn btn-primary btn-sm btn-modal-view" data-id="${this.escapeHtml(item.id)}">
                    <span>👁️</span> ${this.escapeHtml(item.viewAction.label || 'View')}
                  </button>
                ` : ''}
                ${item.downloadAction ? `
                  <button type="button" class="btn btn-success btn-sm btn-modal-download" data-id="${this.escapeHtml(item.id)}" style="background: #10B981; border-color: #10B981; color: #fff;">
                    <span>📥</span> ${this.escapeHtml(item.downloadAction.label || 'Download')}
                  </button>
                ` : ''}
              </div>
            </div>
          `).join('')}
        </div>
      `;

      this.openModal(`Universal Search: "${query}"`, modalHtml, [
        { label: 'Close', class: 'btn-outline', action: () => this.closeModal() }
      ]);

      const modalContainer = document.getElementById('modal-body-content');
      if (modalContainer) {
        // Category pill filters
        modalContainer.querySelectorAll('.pill-filter').forEach(pill => {
          pill.addEventListener('click', () => {
            modalContainer.querySelectorAll('.pill-filter').forEach(p => {
              p.classList.remove('active');
              p.classList.remove('btn-primary');
              p.classList.add('btn-outline');
            });
            pill.classList.add('active');
            pill.classList.remove('btn-outline');
            pill.classList.add('btn-primary');

            const selectedCat = pill.dataset.cat;
            modalContainer.querySelectorAll('.search-modal-result-card').forEach(card => {
              if (selectedCat === 'all' || card.dataset.cat === selectedCat) {
                card.style.display = 'flex';
              } else {
                card.style.display = 'none';
              }
            });
          });
        });

        // View button in modal
        modalContainer.querySelectorAll('.btn-modal-view').forEach(btn => {
          btn.addEventListener('click', () => {
            const itemId = btn.dataset.id;
            const targetItem = results.find(r => r.id === itemId);
            if (targetItem && targetItem.viewAction) {
              this.closeModal();
              this.handleSearchResultAction('view', targetItem.viewAction, targetItem);
            }
          });
        });

        // Download button in modal
        modalContainer.querySelectorAll('.btn-modal-download').forEach(btn => {
          btn.addEventListener('click', () => {
            const itemId = btn.dataset.id;
            const targetItem = results.find(r => r.id === itemId);
            if (targetItem && targetItem.downloadAction) {
              this.handleSearchResultAction('download', targetItem.downloadAction, targetItem);
            }
          });
        });
      }
    },

    // ====================================================================
    // 6. VIEW: DOCUMENTS LIST & MANAGEMENT
    // ====================================================================

    renderDocuments(container) {
      const allTeams = this.getAllTeams();
      const allUsersMap = this.getAllUserStatistics();
      const allUsers = Object.keys(allUsersMap).sort();

      container.innerHTML = `
        <div class="card">
          <!-- Quick Filter Chips Bar -->
          <div class="filter-chips-bar" id="doc-filter-chips-bar">
            <!-- Dynamically populated in updateDocumentsTable -->
          </div>

          <div class="card-header" style="flex-wrap: wrap; gap: 10px;">
            <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap; flex: 1;">
              <input type="text" id="doc-filter-search" class="form-control form-control-sm" style="width: 240px;" placeholder="Filter by title, ID, SQL, author...">
              <select id="doc-filter-profile" class="form-control form-control-sm" style="width: 170px;">
                <option value="">All Profiles (${Object.keys(this.config.teamProfiles || {}).length})</option>
                ${Object.keys(this.config.teamProfiles || {}).map(k => {
                  const p = this.config.teamProfiles[k];
                  return `<option value="${k}" ${this.activeDocProfileFilter === k ? 'selected' : ''}>${this.escapeHtml(p.label || p.name)}</option>`;
                }).join('')}
              </select>
              <select id="doc-filter-status" class="form-control form-control-sm" style="width: 140px;">
                <option value="">All Statuses</option>
                <option value="Draft">Draft</option>
                <option value="In Review">In Review</option>
                <option value="Approved">Approved</option>
                <option value="Changes Requested">Changes Requested</option>
                <option value="Archived">Archived</option>
              </select>
              <select id="doc-filter-team" class="form-control form-control-sm" style="width: 170px;">
                <option value="">All Teams (${allTeams.length})</option>
                ${allTeams.map(t => `<option value="${this.escapeHtml(t)}">${this.escapeHtml(t)}</option>`).join('')}
              </select>
              <select id="doc-filter-user" class="form-control form-control-sm" style="width: 160px;">
                <option value="">All Authors (${allUsers.length})</option>
                ${allUsers.map(u => `<option value="${this.escapeHtml(u)}">${this.escapeHtml(u)}</option>`).join('')}
              </select>
              <select id="doc-filter-project" class="form-control form-control-sm" style="width: 160px;">
                <option value="">All Projects (${(this.projects || []).length})</option>
                ${(this.projects || []).map(p => `<option value="${this.escapeHtml(p.id)}" ${this.activeDocProjectFilter === p.id ? 'selected' : ''}>${this.escapeHtml(p.icon || '📁')} ${this.escapeHtml(p.name)}</option>`).join('')}
              </select>
              <select id="doc-filter-tag" class="form-control form-control-sm" style="width: 135px;">
                <option value="">All Tags</option>
                ${(this.getAllUniqueTags ? this.getAllUniqueTags() : []).map(t => `<option value="${this.escapeHtml(t)}" ${this.activeDocTagFilter === t ? 'selected' : ''}>#${this.escapeHtml(t)}</option>`).join('')}
              </select>
              <button type="button" id="doc-filter-pinned" class="btn btn-outline btn-sm ${this.activeDocPinnedOnly ? 'active' : ''}" title="Show pinned documents only">★ Pinned</button>
            </div>
            <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
              <!-- Package & Import Dropdown -->
              <div class="dropdown editor-dropdown" id="dropdown-doc-lib-package">
                <button type="button" class="btn btn-outline btn-sm dropdown-toggle" id="btn-dropdown-doc-lib-package" aria-haspopup="true" aria-expanded="false" title="Package & Import options">
                  <span>📦 Package & Import</span>
                  <span class="dropdown-caret">▾</span>
                </button>
                <div class="dropdown-menu dropdown-menu-right">
                  <div class="dropdown-header">Workspace Package (.dqpack)</div>
                  <button type="button" class="dropdown-item" id="btn-batch-export-pack" title="Export entire workspace package (.dqpack)">
                    <span class="dropdown-item-icon">📦</span>
                    <div class="dropdown-item-content">
                      <span class="dropdown-item-title">Batch Pack Export</span>
                      <span class="dropdown-item-desc">Export entire workspace into .dqpack</span>
                    </div>
                  </button>
                  <button type="button" class="dropdown-item" id="btn-batch-import-pack" title="Import complete workspace package (.dqpack)">
                    <span class="dropdown-item-icon">📥</span>
                    <div class="dropdown-item-content">
                      <span class="dropdown-item-title">Batch Pack Import</span>
                      <span class="dropdown-item-desc">Import complete workspace from .dqpack</span>
                    </div>
                  </button>
                  <div class="dropdown-divider"></div>
                  <div class="dropdown-header">Single Document Import</div>
                  <button type="button" class="dropdown-item" id="btn-import-doc-dldoc" title="Import portable .dldoc file">
                    <span class="dropdown-item-icon">📄</span>
                    <div class="dropdown-item-content">
                      <span class="dropdown-item-title">Import .dldoc Document</span>
                      <span class="dropdown-item-desc">Import single .dldoc file into library</span>
                    </div>
                  </button>
                </div>
              </div>

              <input type="file" id="input-doc-lib-import-pdf" accept=".pdf" style="display: none;">
              <button type="button" class="btn btn-outline btn-sm" id="btn-doc-lib-import-pdf" title="Import Editable PDF (Spec, Hybrid, Breakdown, or External)">
                📥 Import PDF
              </button>
              <button type="button" class="btn btn-outline btn-sm" id="btn-doc-lib-new-breakdown" title="Create a new Breakdown Document in Unified Studio">
                🧩 New Breakdown
              </button>
              <!-- Primary Create Document Button -->
              <button class="btn btn-primary btn-sm" id="btn-create-doc-from-list" title="Create a new specification document">
                ➕ Create Document
              </button>
            </div>
          </div>
          <div class="card-body" style="padding: 0;">
            <div id="documents-table-container">
              <!-- Rendered via updateDocumentsTable -->
            </div>
          </div>
        </div>
      `;

      this.updateDocumentsTable();

      const libPdfInp = document.getElementById('input-doc-lib-import-pdf');
      document.getElementById('btn-doc-lib-import-pdf')?.addEventListener('click', () => libPdfInp?.click());
      libPdfInp?.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) this.importUnifiedPdfFile?.(e.target.files[0]);
        e.target.value = '';
      });
      document.getElementById('btn-doc-lib-new-breakdown')?.addEventListener('click', () => {
        if (typeof this.createUnifiedDocument === 'function') {
          this.currentDoc = this.createUnifiedDocument('breakdown', 'wbs');
          this.currentEditorTab = 'tab-breakdown';
          this.navigateTo('editor', { activeTab: 'tab-breakdown' });
        }
      });

      // Bind header package & import dropdown
      const pkgDropdown = document.getElementById('dropdown-doc-lib-package');
      if (pkgDropdown) {
        const toggleBtn = pkgDropdown.querySelector('.dropdown-toggle');
        toggleBtn?.addEventListener('click', (e) => {
          this.toggleEditorDropdown(pkgDropdown, e);
        });
        pkgDropdown.querySelectorAll('.dropdown-item').forEach(item => {
          item.addEventListener('click', () => {
            this.closeAllEditorDropdowns();
          });
        });
      }

      document.getElementById('doc-filter-search')?.addEventListener('input', () => this.updateDocumentsTable());
      document.getElementById('doc-filter-profile')?.addEventListener('change', (e) => {
        this.activeDocProfileFilter = e.target.value;
        this.updateDocumentsTable();
      });
      document.getElementById('doc-filter-status')?.addEventListener('change', () => this.updateDocumentsTable());
      document.getElementById('doc-filter-team')?.addEventListener('change', (e) => {
        this.activeDocTeamFilter = e.target.value;
        this.updateDocumentsTable();
      });
      document.getElementById('doc-filter-user')?.addEventListener('change', (e) => {
        this.activeDocUserFilter = e.target.value;
        this.updateDocumentsTable();
      });
      document.getElementById('doc-filter-project')?.addEventListener('change', (e) => {
        this.activeDocProjectFilter = e.target.value;
        this.updateDocumentsTable();
      });
      document.getElementById('doc-filter-tag')?.addEventListener('change', (e) => {
        this.activeDocTagFilter = e.target.value;
        this.updateDocumentsTable();
      });
      document.getElementById('doc-filter-pinned')?.addEventListener('click', (e) => {
        this.activeDocPinnedOnly = !this.activeDocPinnedOnly;
        e.currentTarget.classList.toggle('active', this.activeDocPinnedOnly);
        this.updateDocumentsTable();
      });

      document.getElementById('btn-create-doc-from-list')?.addEventListener('click', () => {
        this.currentDoc = null;
        this.navigateTo('editor');
      });
      (document.getElementById('btn-import-doc-dldoc') || document.getElementById('btn-import-doc-dqdoc'))?.addEventListener('click', () => {
        document.getElementById('input-quick-import-file')?.click();
      });
      document.getElementById('btn-batch-export-pack')?.addEventListener('click', () => this.exportBatchWorkspacePack());
      document.getElementById('btn-batch-import-pack')?.addEventListener('click', () => {
        document.getElementById('input-batch-pack-file')?.click();
      });
      document.getElementById('input-batch-pack-file')?.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) this.handleBatchPackImportFile(file);
      });
    },

    updateDocumentsTable() {
      const search = (document.getElementById('doc-filter-search')?.value || '').toLowerCase();
      const statusFilter = document.getElementById('doc-filter-status')?.value || '';
      const teamFilter = this.activeDocTeamFilter || '';
      const userFilter = this.activeDocUserFilter || '';
      const profileFilter = this.activeDocProfileFilter || '';
      const valTypeFilter = this.activeDocValTypeFilter || '';

      // Update Filter Chips Bar dynamically based on active profile and existing documents
      const chipsBar = document.getElementById('doc-filter-chips-bar');
      if (chipsBar) {
        const activeProfile = this.getActiveProfile();
        const profileSubtypes = (activeProfile && Array.isArray(activeProfile.subtypes))
          ? activeProfile.subtypes.map(s => s.name)
          : [];
        const existingDocTypes = Array.from(new Set((this.documents || []).map(d => d.validationType || d.documentType).filter(Boolean)));
        const allTypes = Array.from(new Set([...profileSubtypes, ...existingDocTypes]));

        // If active filter is obsolete/unmatched, gracefully reset to All Documents
        if (this.activeDocValTypeFilter && !allTypes.includes(this.activeDocValTypeFilter)) {
          this.activeDocValTypeFilter = '';
        }

        const modeCounts = { spec: 0, breakdown: 0, hybrid: 0 };
        (this.documents || []).forEach(d => {
          const m = d.docMode || (this.computeDocMode ? this.computeDocMode(d) : 'spec');
          if (modeCounts[m] !== undefined) modeCounts[m]++;
        });
        const modeChips = [
          { key: '', label: 'All Mode', count: this.documents.length },
          { key: 'spec', label: '📄 Specs', count: modeCounts.spec },
          { key: 'breakdown', label: '🧩 Breakdowns', count: modeCounts.breakdown },
          { key: 'hybrid', label: '⚡ Hybrid', count: modeCounts.hybrid }
        ];
        const valTypes = [
          { key: '', label: 'All Documents', count: this.documents.length },
          ...allTypes.map(t => ({
            key: t,
            label: t,
            count: this.documents.filter(d => (d.validationType || d.documentType) === t).length
          }))
        ];

        chipsBar.innerHTML = modeChips.map(mc => `
          <button type="button" class="filter-chip doc-mode-chip ${(this.activeDocModeFilter || '') === mc.key ? 'active' : ''}" data-docmode="${mc.key}">
            <span>${mc.label}</span>
            <span class="filter-chip-count">${mc.count}</span>
          </button>
        `).join('') + '<span class="filter-chips-divider"></span>' + valTypes.map(vt => `
          <button type="button" class="filter-chip doc-type-chip ${(this.activeDocValTypeFilter || '') === vt.key ? 'active' : ''}" data-valtype="${this.escapeHtml(vt.key)}">
            <span>${vt.label}</span>
            <span class="filter-chip-count">${vt.count}</span>
          </button>
        `).join('');

        chipsBar.querySelectorAll('.doc-mode-chip').forEach(btn => {
          btn.addEventListener('click', () => {
            this.activeDocModeFilter = btn.dataset.docmode;
            this.updateDocumentsTable();
          });
        });
        chipsBar.querySelectorAll('.doc-type-chip').forEach(btn => {
          btn.addEventListener('click', () => {
            this.activeDocValTypeFilter = btn.dataset.valtype;
            this.updateDocumentsTable();
          });
        });
      }

      const filtered = this.documents.filter(doc => {
        const docMode = doc.docMode || (this.computeDocMode ? this.computeDocMode(doc) : 'spec');
        const matchesMode = !this.activeDocModeFilter || docMode === this.activeDocModeFilter;
        const docValType = doc.validationType || doc.documentType || '';
        const matchesValType = !this.activeDocValTypeFilter || docValType === this.activeDocValTypeFilter;
        const matchesStatus = !statusFilter || doc.status === statusFilter;
        const matchesTeam = !teamFilter || (doc.team && doc.team.toLowerCase() === teamFilter.toLowerCase());
        const matchesUser = !userFilter || (doc.usernames && doc.usernames.some(u => (u || '').toLowerCase() === userFilter.toLowerCase())) || ((doc.owner || '').toLowerCase() === userFilter.toLowerCase());
        const matchesProfile = !profileFilter || (doc.teamProfile === profileFilter);
        const matchesProject = !this.activeDocProjectFilter || (doc.projectId === this.activeDocProjectFilter);
        const matchesTag = !this.activeDocTagFilter || (Array.isArray(doc.tags) && doc.tags.includes(this.activeDocTagFilter));
        const matchesPinned = !this.activeDocPinnedOnly || Boolean(doc.pinned);
        
        const matchesSearch = !search || 
          (doc.title && doc.title.toLowerCase().includes(search)) ||
          (doc.id && doc.id.toLowerCase().includes(search)) ||
          (docValType.toLowerCase().includes(search)) ||
          (doc.teamProfile && doc.teamProfile.toLowerCase().includes(search)) ||
          (doc.team && doc.team.toLowerCase().includes(search)) ||
          (doc.usernames && doc.usernames.some(u => (u || '').toLowerCase().includes(search))) ||
          (doc.businessDomain && doc.businessDomain.toLowerCase().includes(search)) ||
          (Array.isArray(doc.tags) && doc.tags.some(t => t.toLowerCase().includes(search))) ||
          (doc.sqlQueries && doc.sqlQueries.some(q => (q.query || '').toLowerCase().includes(search)));

        return matchesMode && matchesValType && matchesStatus && matchesTeam && matchesUser && matchesProfile && matchesProject && matchesTag && matchesPinned && matchesSearch;
      });

      const container = document.getElementById('documents-table-container');
      if (!container) return;

      if (filtered.length === 0) {
        container.innerHTML = `
          <div style="padding: 40px; text-align: center; color: var(--text-muted);">
            <div style="font-size: 28px; margin-bottom: 8px;">📑</div>
            <div style="font-weight: 600;">No documents match the active filter criteria.</div>
            <div style="font-size: 12px; margin-top: 4px;">Try selecting "All Documents", clearing filters, or switching profiles.</div>
          </div>
        `;
        return;
      }

      container.innerHTML = `
        <div class="table-responsive">
          <table class="table-custom">
            <thead>
              <tr>
                <th>Document</th>
                <th>Validation Type & Profile</th>
                <th>Team & Users</th>
                <th>Status</th>
                <th>Version</th>
                <th>Last Updated</th>
                <th style="text-align: right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map(doc => {
                const pInfo = this.config.teamProfiles && this.config.teamProfiles[doc.teamProfile];
                const pLabel = pInfo ? (pInfo.label || pInfo.name) : '';
                return `
                <tr>
                  <td>
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                      ${doc.pinned ? `<span title="Pinned" style="color:#f59e0b;">★</span>` : ''}
                      <strong>${this.escapeHtml(doc.title || 'Untitled')}</strong>
                      ${this.getDocModeBadgeHtml ? this.getDocModeBadgeHtml(doc) : ''}
                      ${(() => { const pr = this.getProjectById ? this.getProjectById(doc.projectId) : null; return pr ? `<span class="doc-project-pill" style="border-color:${this.escapeHtml(pr.color || '#5B5CE6')}55;background:${this.escapeHtml(pr.color || '#5B5CE6')}14;">${this.renderProjectAvatarHtml ? this.renderProjectAvatarHtml(pr, 'xs') : this.escapeHtml(pr.icon || '📁')} ${this.escapeHtml(pr.name)}</span>` : ''; })()}
                    </div>
                    <div style="font-size: 11px; color: var(--text-muted);">${doc.id}${(doc.breakdown && Array.isArray(doc.breakdown.items) && doc.breakdown.items.length > 0 && (doc.docMode === 'breakdown' || doc.docMode === 'hybrid')) ? ` • ${doc.breakdown.items.length} breakdown items` : ''}${(Array.isArray(doc.tags) && doc.tags.length > 0) ? ` • ${doc.tags.map(t => `<span class="doc-tag-pill">#${this.escapeHtml(t)}</span>`).join(' ')}` : ''}</div>
                  </td>
                  <td>
                    <span class="badge badge-info">${this.escapeHtml(doc.validationType || doc.documentType || 'Specification')}</span>
                    ${pLabel ? `<div style="font-size: 10.5px; color: var(--primary-color); font-weight: 600; margin-top: 3px;">🏛️ ${this.escapeHtml(pLabel)}</div>` : ''}
                  </td>
                  <td>
                    <div><strong>${this.escapeHtml(doc.team || 'General')}</strong></div>
                    <div style="font-size: 11px; color: var(--text-muted);">${(doc.usernames && doc.usernames.length > 0) ? doc.usernames.map(u => this.escapeHtml(u)).join(', ') : (doc.owner || 'Unassigned')}</div>
                  </td>
                  <td>${this.getStatusBadge(doc.status)}</td>
                  <td><span style="font-family: monospace; font-weight: 600;">v${doc.version || '1.0'}</span></td>
                  <td>${doc.updatedAt ? new Date(doc.updatedAt).toLocaleDateString() : 'N/A'}</td>
                  <td style="text-align: right; white-space: nowrap;">
                    <div class="row-action-btns" style="display: inline-flex; gap: 6px; align-items: center; justify-content: flex-end;">
                      <!-- Actions Dropdown -->
                      <div class="dropdown editor-dropdown table-action-dropdown">
                        <button type="button" class="btn btn-outline btn-sm dropdown-toggle" aria-haspopup="true" aria-expanded="false" title="More document actions">
                          <span>⚙️ Actions</span>
                          <span class="dropdown-caret">▾</span>
                        </button>
                        <div class="dropdown-menu dropdown-menu-right">
                          <div class="dropdown-header">Document Actions</div>
                          <button type="button" class="dropdown-item btn-doc-action-share" data-id="${doc.id}" title="Share to Slack / Teams / Email">
                            <span class="dropdown-item-icon">💬</span>
                            <div class="dropdown-item-content">
                              <span class="dropdown-item-title">Share Markdown</span>
                              <span class="dropdown-item-desc">Copy summary for Slack / Teams / Email</span>
                            </div>
                          </button>
                          <button type="button" class="dropdown-item btn-doc-action-clone" data-id="${doc.id}" title="Clone Document">
                            <span class="dropdown-item-icon">📑</span>
                            <div class="dropdown-item-content">
                              <span class="dropdown-item-title">Clone Document</span>
                              <span class="dropdown-item-desc">Duplicate into a new document</span>
                            </div>
                          </button>
                          <div class="dropdown-divider"></div>
                          <button type="button" class="dropdown-item dropdown-item-danger btn-doc-action-delete" data-id="${doc.id}" title="Delete Document">
                            <span class="dropdown-item-icon">🗑️</span>
                            <div class="dropdown-item-content">
                              <span class="dropdown-item-title">Delete Document</span>
                              <span class="dropdown-item-desc">Permanently remove from library</span>
                            </div>
                          </button>
                        </div>
                      </div>

                      <!-- Export Dropdown -->
                      <div class="dropdown editor-dropdown table-action-dropdown">
                        <button type="button" class="btn btn-outline btn-sm dropdown-toggle" aria-haspopup="true" aria-expanded="false" title="Export document">
                          <span>📄 Export</span>
                          <span class="dropdown-caret">▾</span>
                        </button>
                        <div class="dropdown-menu dropdown-menu-right">
                          <div class="dropdown-header">Export & Distribution</div>
                          <button type="button" class="dropdown-item btn-doc-action-pdf" data-id="${doc.id}" title="Generate PDF Report (Only)">
                            <span class="dropdown-item-icon">📄</span>
                            <div class="dropdown-item-content">
                              <span class="dropdown-item-title">Generate PDF Report (Only)</span>
                              <span class="dropdown-item-desc">Official PDF document</span>
                            </div>
                          </button>
                          <button type="button" class="dropdown-item btn-doc-action-dldoc" data-id="${doc.id}" title="Generate .dldoc file (Only)">
                            <span class="dropdown-item-icon">📦</span>
                            <div class="dropdown-item-content">
                              <span class="dropdown-item-title">Generate .dldoc Data (Only)</span>
                              <span class="dropdown-item-desc">Portable metadata file</span>
                            </div>
                          </button>
                          <button type="button" class="dropdown-item btn-doc-action-both" data-id="${doc.id}" title="Generate Both (PDF + .dldoc files)">
                            <span class="dropdown-item-icon">📑</span>
                            <div class="dropdown-item-content">
                              <span class="dropdown-item-title">Both (PDF + .dldoc)</span>
                              <span class="dropdown-item-desc">Complete dual export package</span>
                            </div>
                          </button>
                          <div class="dropdown-divider"></div>
                          <button type="button" class="dropdown-item btn-doc-action-export" data-id="${doc.id}" title="Export JSON">
                            <span class="dropdown-item-icon">💾</span>
                            <div class="dropdown-item-content">
                              <span class="dropdown-item-title">Download Raw JSON</span>
                              <span class="dropdown-item-desc">Underlying JSON specification</span>
                            </div>
                          </button>
                        </div>
                      </div>

                      <!-- Presentation Mode Quick Button -->
                      <button type="button" class="btn btn-outline btn-sm btn-doc-action-present" data-id="${doc.id}" title="Presentation / Walkthrough Mode">
                        📽️
                      </button>

                      <!-- Primary Edit Button -->
                      <button class="btn btn-primary btn-sm btn-doc-action-edit" data-id="${doc.id}" title="Edit Document">
                        ✏️ Edit
                      </button>
                    </div>
                  </td>
                </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;

      // Bind table action dropdowns
      container.querySelectorAll('.table-action-dropdown').forEach(dd => {
        const toggleBtn = dd.querySelector('.dropdown-toggle');
        if (toggleBtn) {
          toggleBtn.addEventListener('click', (e) => {
            this.toggleEditorDropdown(dd, e);
          });
        }
      });

      // Auto-close table dropdown when an item inside is clicked
      container.querySelectorAll('.table-action-dropdown .dropdown-item').forEach(item => {
        item.addEventListener('click', () => {
          this.closeAllEditorDropdowns();
        });
      });

      // Action Handlers
      container.querySelectorAll('.btn-doc-action-present').forEach(btn => {
        btn.addEventListener('click', () => {
          const doc = this.documents.find(d => d.id === btn.dataset.id);
          if (doc) this.openPresentationMode?.(doc);
        });
      });

      container.querySelectorAll('.btn-doc-action-edit').forEach(btn => {
        btn.addEventListener('click', () => {
          const doc = this.documents.find(d => d.id === btn.dataset.id);
          if (doc) {
            this.currentDoc = JSON.parse(JSON.stringify(doc));
            this.currentDoc._originalId = doc.id;
            this.currentEditorTab = 'tab-meta';
            this.navigateTo('editor');
          }
        });
      });

      container.querySelectorAll('.btn-doc-action-share').forEach(btn => {
        btn.addEventListener('click', () => {
          const doc = this.documents.find(d => d.id === btn.dataset.id);
          if (doc) this.showShareMarkdownModal(doc);
        });
      });

      container.querySelectorAll('.btn-doc-action-clone').forEach(btn => {
        btn.addEventListener('click', () => this.showCloneModal(btn.dataset.id));
      });

      container.querySelectorAll('.btn-doc-action-pdf').forEach(btn => {
        btn.addEventListener('click', () => {
          const doc = this.documents.find(d => d.id === btn.dataset.id);
          if (doc) this.generatePdfReport(doc);
        });
      });

      container.querySelectorAll('.btn-doc-action-dldoc, .btn-doc-action-dqdoc').forEach(btn => {
        btn.addEventListener('click', () => {
          const doc = this.documents.find(d => d.id === btn.dataset.id);
          if (doc) this.generateDldocOnly(doc);
        });
      });

      container.querySelectorAll('.btn-doc-action-both').forEach(btn => {
        btn.addEventListener('click', () => {
          const doc = this.documents.find(d => d.id === btn.dataset.id);
          if (doc) this.generateDocumentDualFiles(doc);
        });
      });

      container.querySelectorAll('.btn-doc-action-export').forEach(btn => {
        btn.addEventListener('click', () => {
          const doc = this.documents.find(d => d.id === btn.dataset.id);
          if (doc) this.downloadJson(doc, `dqd-doc-${doc.id}.json`);
        });
      });

      container.querySelectorAll('.btn-doc-action-delete').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          await this.deleteDocument(btn.dataset.id);
        });
      });
    },

    getEditorTabsList(docProfileKey, doc) {
      const d = doc || this.currentDoc;
      const mods = (d && Array.isArray(d.enabledModules) && d.enabledModules.length > 0)
        ? d.enabledModules
        : ['meta', 'sources', 'sql', 'screenshots', 'governance', 'notes'];
      const raw = [
        { key: 'tab-meta', mod: 'meta', title: 'Overview & Metadata', shortTitle: 'Overview', desc: 'Identity, taxonomy & domain', icon: '📄' },
        { key: 'tab-breakdown', mod: 'breakdown', title: 'Breakdown Structure', shortTitle: 'Breakdown', desc: 'Draggable hierarchy, actions & RAID', icon: '🌳' },
        { key: 'tab-sources', mod: 'sources', title: 'Data Sources', shortTitle: 'Sources', desc: 'Target table paths & dependencies', icon: '🗄️' },
        {
          key: 'tab-sql',
          mod: 'sql',
          title: docProfileKey === 'data_analysis' ? 'Analytical Queries' : docProfileKey === 'data_engineering' ? 'Transformation SQL' : docProfileKey === 'data_modelling' ? 'DDL & Schema Queries' : 'SQL Query & Workbench',
          shortTitle: 'SQL Workbench',
          desc: 'Queries & runtime notes',
          icon: '⚡'
        },
        { key: 'tab-screenshots', mod: 'screenshots', title: 'Screenshots & Evidence', shortTitle: 'Evidence', desc: 'Execution proofs & captures', icon: '📷' },
        { key: 'tab-governance', mod: 'governance', title: 'Versions & Approvals', shortTitle: 'Governance', desc: 'Peer sign-offs & audit history', icon: '✅' },
        { key: 'tab-notes', mod: 'notes', title: 'Notes', shortTitle: 'Notes', desc: 'Documentation notes & rich text editor', icon: '📝' }
      ];
      const visible = raw.filter(t => mods.includes(t.mod));
      return visible.map((t, i) => {
        const cleanTitle = String(t.title || '').replace(/^\d+\.\s*/, '');
        return Object.assign({}, t, { num: i + 1, title: `${i + 1}. ${cleanTitle}` });
      });
    },

    getTabStatus(doc, tabKey) {
      if (!doc) return { isComplete: false, isWarning: false, label: '' };
      switch (tabKey) {
        case 'tab-meta': {
          const hasTitle = Boolean(doc.title && doc.title.trim());
          const hasId = Boolean(doc.id && doc.id.trim());
          if (hasTitle && hasId) return { isComplete: true, isWarning: false, label: 'Ready' };
          return { isComplete: false, isWarning: true, label: !hasTitle ? 'Title needed' : 'ID needed' };
        }
        case 'tab-sources': {
          const entries = this.normalizeDocTableEntries ? this.normalizeDocTableEntries(doc) : (doc.dataSource?.tableEntries || []);
          const tblCount = entries.length || (Array.isArray(doc.dataSource?.tables) ? doc.dataSource.tables.filter(Boolean).length : 0);
          if (tblCount > 0) {
            return { isComplete: true, isWarning: false, label: `${tblCount} table${tblCount === 1 ? '' : 's'}` };
          }
          return { isComplete: false, isWarning: false, label: 'Optional' };
        }
        case 'tab-sql': {
          const hasSql = Boolean(doc.sqlQuery && doc.sqlQuery.trim());
          if (hasSql) return { isComplete: true, isWarning: false, label: doc.sqlDialect || 'Trino' };
          return { isComplete: false, isWarning: false, label: 'No SQL' };
        }
        case 'tab-screenshots': {
          const count = (doc.screenshots || []).length;
          return { isComplete: count > 0, isWarning: false, label: count > 0 ? `${count} proofs` : 'None' };
        }
        case 'tab-governance': {
          const hasVersion = Boolean(doc.version);
          return { isComplete: hasVersion, isWarning: false, label: `v${doc.version || '1.0'}` };
        }
        case 'tab-breakdown': {
          const cnt = (doc.breakdown && Array.isArray(doc.breakdown.items)) ? doc.breakdown.items.length : 0;
          return { isComplete: cnt > 0, isWarning: false, label: cnt > 0 ? `${cnt} items` : 'Empty' };
        }
        case 'tab-notes': {
          const stripped = (doc.notes || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
          const hasNotes = Boolean(stripped);
          return { isComplete: hasNotes, isWarning: false, label: hasNotes ? 'Documented' : 'Optional' };
        }
        default:
          return { isComplete: false, isWarning: false, label: '' };
      }
    },

    renderEditorStepperRailHtml(doc, activeTab, docProfileKey) {
      const tabs = this.getEditorTabsList(docProfileKey);
      const isCollapsed = localStorage.getItem('dqd_editor_stepper_collapsed') === 'true';

      let completedCount = 0;
      tabs.forEach(t => {
        const status = this.getTabStatus(doc, t.key);
        if (status.isComplete) completedCount++;
      });
      const percent = Math.round((completedCount / tabs.length) * 100);

      return `
        <aside class="editor-stepper-rail studio-outline-rail ${isCollapsed ? 'collapsed' : ''}" id="editor-stepper-rail" aria-label="Document Outline">
          <div class="editor-stepper-header">
            <div class="editor-stepper-title-box">
              <div class="stepper-title-text">
                <span class="stepper-title-eyebrow">OUTLINE</span>
                <span class="stepper-title-sub" id="stepper-completion-sub">${completedCount} / ${tabs.length} ready</span>
              </div>
            </div>
            <button type="button" class="btn-rail-collapse" id="btn-collapse-stepper-rail" title="${isCollapsed ? 'Expand Outline' : 'Collapse Outline'}" aria-label="Toggle Outline">
              <span class="rail-collapse-icon">◀</span>
            </button>
          </div>

          <nav class="editor-stepper-nav" aria-label="Document Sections">
            ${tabs.map(t => {
              const isActive = t.key === activeTab;
              const status = this.getTabStatus(doc, t.key);
              const showBadge = status.label && !['Optional', 'None', 'No SQL', 'No runs', 'Clean', '0 rules', 'Empty'].includes(status.label);

              let orbClass = '';
              let orbContent = `${t.num}`;
              if (status.isComplete) {
                orbClass = 'is-complete';
                orbContent = '✓';
              } else if (status.isWarning) {
                orbClass = 'is-warning';
                orbContent = '!';
              }

              return `
                <button type="button" class="stepper-step-item ${isActive ? 'active' : ''}" data-tab="${t.key}" title="${this.escapeHtml(t.title)}">
                  <span class="stepper-step-orb ${orbClass}">${orbContent}</span>
                  <span class="stepper-step-label">${this.escapeHtml(t.shortTitle || t.title)}</span>
                  ${showBadge ? `<span class="stepper-status-pill ${status.isComplete ? 'ready' : (status.isWarning ? 'warn' : '')}">${this.escapeHtml(status.label)}</span>` : ''}
                </button>
              `;
            }).join('')}
          </nav>

          <div class="editor-stepper-footer">
            <div class="stepper-progress-bar-bg">
              <div class="stepper-progress-bar-fill" id="stepper-progress-fill" style="width: ${percent}%;"></div>
            </div>
            <div class="stepper-progress-label">
              <span class="stepper-progress-percent" id="stepper-progress-percent">${percent}% Ready</span>
            </div>
            <button type="button" class="btn-rail-customize" id="btn-rail-customize-sections" title="Show or hide document sections">
              ＋ Customize sections
            </button>
          </div>
        </aside>
      `;
    },

    renderStepperPaneFooterHtml(currentTabKey, profileKey) {
      const tabs = this.getEditorTabsList(profileKey);
      const curIdx = tabs.findIndex(t => t.key === currentTabKey);
      if (curIdx === -1) return '';

      const prevTab = curIdx > 0 ? tabs[curIdx - 1] : null;
      const nextTab = curIdx < tabs.length - 1 ? tabs[curIdx + 1] : null;

      return `
        <div class="stepper-pane-footer">
          <div>
            ${prevTab ? `
              <button type="button" class="btn btn-outline btn-sm btn-stepper-nav-step" data-tab="${prevTab.key}">
                <span>◀</span> Previous: ${this.escapeHtml(prevTab.shortTitle || prevTab.title)}
              </button>
            ` : `
              <button type="button" class="btn btn-outline btn-sm" disabled style="opacity: 0.4;">
                <span>◀</span> Previous
              </button>
            `}
          </div>

          <div class="stepper-nav-step-counter">
            <span>Step <strong>${curIdx + 1}</strong> of <strong>${tabs.length}</strong></span>
          </div>

          <div style="display: flex; gap: 8px;">
            ${nextTab ? `
              <button type="button" class="btn btn-primary btn-sm btn-stepper-nav-step" data-tab="${nextTab.key}">
                Next: ${this.escapeHtml(nextTab.shortTitle || nextTab.title)} <span>▶</span>
              </button>
            ` : `
              <button type="button" class="btn btn-success btn-sm" id="btn-stepper-finish-save" style="background: #10B981; border-color: #10B981; color: #fff; font-weight: 700;">
                <span>💾</span> Save & Finalize Document
              </button>
            `}
          </div>
        </div>
      `;
    },

    updateStepperRailState() {
      if (!this.currentDoc) return;
      const docProfileKey = (this.currentDoc && this.currentDoc.teamProfile) || this.getActiveProfileKey() || 'data_quality';
      const tabs = this.getEditorTabsList(docProfileKey);
      let completeCount = 0;
      tabs.forEach((tab, index) => {
        const status = this.getTabStatus(this.currentDoc, tab.key);
        if (status.isComplete) completeCount++;
        const item = document.querySelector(`.stepper-step-item[data-tab="${tab.key}"]`);
        if (item) {
          const orb = item.querySelector('.stepper-step-orb');
          if (orb) {
            orb.className = `stepper-step-orb ${status.isComplete ? 'is-complete' : (status.isWarning ? 'is-warning' : '')}`;
            orb.textContent = status.isComplete ? '✓' : (index + 1);
          }
          const statusPill = item.querySelector('.stepper-status-pill');
          if (statusPill) {
            statusPill.className = `stepper-status-pill ${status.isComplete ? 'is-complete' : (status.isWarning ? 'is-warning' : 'is-empty')}`;
            statusPill.textContent = status.label;
          }
        }
      });
      const pct = Math.round((completeCount / tabs.length) * 100);
      const countEl = document.getElementById('stepper-completion-sub');
      if (countEl) countEl.textContent = `${completeCount} of ${tabs.length} Ready`;
      const pctEl = document.getElementById('stepper-progress-percent');
      if (pctEl) pctEl.textContent = `${pct}% Ready`;
      const barEl = document.getElementById('stepper-progress-fill');
      if (barEl) barEl.style.width = `${pct}%`;
    },

    switchEditorTab(tabKey) {
      if (!tabKey) return;
      this.syncDocFromForm();
      this.currentEditorTab = tabKey;

      // Update stepper items
      document.querySelectorAll('.stepper-step-item').forEach(item => {
        if (item.dataset.tab === tabKey) {
          item.classList.add('active');
        } else {
          item.classList.remove('active');
        }
      });

      // Update tab buttons (if present)
      document.querySelectorAll('.tab-btn').forEach(btn => {
        if (btn.dataset.tab === tabKey) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });

      // Update tab panes
      document.querySelectorAll('.tab-pane').forEach(pane => {
        if (pane.id === tabKey) {
          pane.classList.add('active');
        } else {
          pane.classList.remove('active');
        }
      });

      // Refresh stepper completion indicators
      this.updateStepperRailState();

      // Scroll workspace content to top smoothly
      const workspaceContent = document.getElementById('editor-workspace-content');
      if (workspaceContent) {
        workspaceContent.scrollTo({ top: 0, behavior: 'smooth' });
      }
      const layout = document.getElementById('editor-workspace-layout');
      if (layout) {
        const topOffset = layout.getBoundingClientRect().top;
        if (topOffset < 20) {
          window.scrollTo({ top: Math.max(0, window.scrollY + topOffset - 20), behavior: 'smooth' });
        }
      }
    },

    // ====================================================================
    // 7. VIEW: DOCUMENT EDITOR (CREATE / EDIT)
    // ====================================================================

    renderEditor(container, params = {}) {
      if (params.activeTab) {
        this.currentEditorTab = params.activeTab;
      }
      const activeTab = this.currentEditorTab || 'tab-meta';
      const docProfileKey = (this.currentDoc && this.currentDoc.teamProfile) || this.getActiveProfileKey() || 'data_quality';
      const profile = (this.config && this.config.teamProfiles && this.config.teamProfiles[docProfileKey]) || this.getActiveProfile();
      const profileAttrs = this.getProfileAttributes(docProfileKey);
      const defaultType = (profile.subtypes && profile.subtypes[0] && profile.subtypes[0].name) || "Model Validation";
      const defaultDocType = (profile.documentTypes && profile.documentTypes[0]) || "Data Quality Validation Rules";

      if (!this.currentDoc) {
        // Create clean blank document structure (no demo/default values)
        const now = new Date().toISOString();
        const genId = 'DOC-' + now.slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);
        this.currentDoc = {
          id: genId,
          title: "",
          teamProfile: docProfileKey,
          teamAttributes: {},
          validationType: "",
          team: "",
          usernames: [],
          activeSections: [],
          dynamicInputs: [],
          validatedModels: [],
          validatedTables: [],
          screenshots: [],
          documentType: "",
          businessDomain: "",
          owner: "",
          reviewer: "",
          status: "Draft",
          priority: "Medium",
          executionFrequency: "",
          version: "1.0",
          createdAt: now,
          updatedAt: now,
          executiveSummary: "",
          businessObjective: "",
          userInfo: {
            username: null,
            useremail: null,
            userphone: null
          },
          username: null,
          useremail: null,
          userphone: null,
          dataSource: {
            system: "",
            catalog: "",
            schema: "",
            tables: [],
            domain: "",
            dataOwner: "",
            technicalOwner: "",
            dependencies: "",
            mappings: []
          },
          sqlDialect: "Trino",
          sqlQuery: "",
          sqlNotes: "",
          sqlQueries: [],
          expectedResult: "",
          actualResult: "",
          threshold: "",
          remediation: "",
          rules: [],
          executions: [],
          issues: [],
          approvals: [],
          notes: "",
          versionHistory: []
        };

        // If template was selected
        if (params.template) {
          this.applyTemplateToDoc(params.template);
        }
      } else if (this.currentDoc && this.currentDoc.id && !this.currentDoc._originalId) {
        this.currentDoc._originalId = this.currentDoc.id;
      }

      if (this.currentDoc && typeof this.ensureUnifiedDocStructure === 'function') {
        this.ensureUnifiedDocStructure(this.currentDoc);
      }
      if (this.currentDoc) {
        if (!this.currentDoc.teamProfile) this.currentDoc.teamProfile = docProfileKey;
        if (!this.currentDoc.teamAttributes || typeof this.currentDoc.teamAttributes !== 'object') {
          this.currentDoc.teamAttributes = {};
        }
        if (!this.currentDoc.validationType) this.currentDoc.validationType = defaultType;
        if (this.currentDoc.team === undefined) this.currentDoc.team = "";
        
        const fallbackAuthor = this.getUserInfo();
        if (!this.currentDoc.userInfo || typeof this.currentDoc.userInfo !== 'object') {
          this.currentDoc.userInfo = {
            username: fallbackAuthor.username || null,
            useremail: fallbackAuthor.useremail || null,
            userphone: fallbackAuthor.userphone || null
          };
        }
        if (!this.currentDoc.owner && fallbackAuthor.username) {
          this.currentDoc.owner = fallbackAuthor.username;
        }
        if (!Array.isArray(this.currentDoc.usernames) || this.currentDoc.usernames.length === 0) {
          this.currentDoc.usernames = this.currentDoc.owner ? [this.currentDoc.owner] : (fallbackAuthor.username ? [fallbackAuthor.username] : []);
        }
        if (!Array.isArray(this.currentDoc.activeSections)) {
          this.currentDoc.activeSections = this.detectActiveSections(this.currentDoc);
        }
        if (!Array.isArray(this.currentDoc.dynamicInputs)) this.currentDoc.dynamicInputs = [];
        if (!Array.isArray(this.currentDoc.validatedModels)) this.currentDoc.validatedModels = [];
        if (!Array.isArray(this.currentDoc.validatedTables)) this.currentDoc.validatedTables = [];
        if (!Array.isArray(this.currentDoc.screenshots)) this.currentDoc.screenshots = [];
        if (!Array.isArray(this.currentDoc.sqlQueries)) {
          this.currentDoc.sqlQueries = [];
        }
        if (typeof this.currentDoc.notes !== 'string') {
          this.currentDoc.notes = "";
        }
      }

      const doc = this.currentDoc;
      const docUser = this.getUserInfo(doc);
      const isStepperCollapsed = localStorage.getItem('dqd_editor_stepper_collapsed') === 'true';

      container.innerHTML = `
        <!-- Single Clean Unified Studio Header Bar -->
        <div class="editor-action-header studio-header-bar" id="unified-modular-bar">
          <div class="editor-action-header-left studio-header-left">
            <button class="btn btn-outline btn-sm btn-editor-back" id="editor-btn-cancel" title="Return to documents list">
              &larr;
            </button>
            <div class="inline-doc-id-box studio-id-chip" title="Click to edit Document ID inline">
              <input type="text" id="doc-input-id" value="${this.escapeHtml(doc.id || '')}" 
                placeholder="DOC-YYYYMMDD-XXXX" 
                spellcheck="false" autocomplete="off">
            </div>
            <span class="badge ${doc.status === 'Approved' ? 'badge-passed' : 'badge-status-draft'}">${this.escapeHtml(doc.status || 'Draft')}</span>
            <span class="studio-version-chip">v${this.escapeHtml(doc.version || '1.0')}</span>
          </div>
          <div class="studio-header-center">
            ${typeof this.renderStudioControlsHtml === 'function' ? this.renderStudioControlsHtml(doc) : ''}
          </div>
          <div class="editor-action-btns studio-header-right">
            <!-- Actions Dropdown -->
            <div class="dropdown editor-dropdown" id="dropdown-editor-actions">
              <button type="button" class="btn btn-outline btn-sm dropdown-toggle" id="btn-dropdown-editor-actions" aria-haspopup="true" aria-expanded="false" title="Document operations & utilities">
                <span>⚙️ Actions</span>
                <span class="dropdown-caret">▾</span>
              </button>
              <div class="dropdown-menu dropdown-menu-right" id="menu-editor-actions">
                <div class="dropdown-header">Document Actions</div>
                <button type="button" class="dropdown-item" id="editor-btn-share-markdown" title="Export formatted Slack / Microsoft Teams / Email Markdown">
                  <span class="dropdown-item-icon">💬</span>
                  <div class="dropdown-item-content">
                    <span class="dropdown-item-title">Share Markdown</span>
                    <span class="dropdown-item-desc">Copy summary for Slack, Teams or Email</span>
                  </div>
                </button>
                <button type="button" class="dropdown-item" id="editor-btn-save-as-template" title="Save this document structure as a reusable Dashboard template">
                  <span class="dropdown-item-icon">⭐</span>
                  <div class="dropdown-item-content">
                    <span class="dropdown-item-title">Save as Template</span>
                    <span class="dropdown-item-desc">Reuse sections, tables &amp; SQL from Dashboard</span>
                  </div>
                </button>
                <button type="button" class="dropdown-item" id="editor-btn-clone" title="Clone as a new independent document">
                  <span class="dropdown-item-icon">📑</span>
                  <div class="dropdown-item-content">
                    <span class="dropdown-item-title">Clone Document</span>
                    <span class="dropdown-item-desc">Duplicate into a new document</span>
                  </div>
                </button>
                <button type="button" class="dropdown-item" id="editor-btn-snapshot" title="Create a version snapshot">
                  <span class="dropdown-item-icon">📌</span>
                  <div class="dropdown-item-content">
                    <span class="dropdown-item-title">New Version Snapshot</span>
                    <span class="dropdown-item-desc">Increment version & tag changelog entry</span>
                  </div>
                </button>
                ${(this.documents.some(d => d.id === doc.id) || doc._originalId) ? `
                  <div class="dropdown-divider"></div>
                  <button type="button" class="dropdown-item dropdown-item-danger" id="editor-btn-delete" title="Permanently delete this document">
                    <span class="dropdown-item-icon">🗑️</span>
                    <div class="dropdown-item-content">
                      <span class="dropdown-item-title">Delete Document</span>
                      <span class="dropdown-item-desc">Permanently remove this document</span>
                    </div>
                  </button>
                ` : ''}
              </div>
            </div>

            <!-- Export Dropdown -->
            <div class="dropdown editor-dropdown" id="dropdown-editor-export">
              <button type="button" class="btn btn-outline btn-sm dropdown-toggle" id="btn-dropdown-editor-export" aria-haspopup="true" aria-expanded="false" title="Export & generation options">
                <span>📄 Export</span>
                <span class="dropdown-caret">▾</span>
              </button>
              <div class="dropdown-menu dropdown-menu-right" id="menu-editor-export">
                <div class="dropdown-header">Export & Distribution</div>
                <button type="button" class="dropdown-item" id="editor-btn-pdf-theme" title="Customize PDF cover layout, accent color, logo & watermark">
                  <span class="dropdown-item-icon">🎨</span>
                  <div class="dropdown-item-content">
                    <span class="dropdown-item-title">PDF Branding &amp; Cover Theme</span>
                    <span class="dropdown-item-desc">Layout, accent palette, watermark &amp; logo</span>
                  </div>
                </button>
                <button type="button" class="dropdown-item" id="editor-btn-export-pack" title="Export as Notion Markdown, Confluence Wiki, Word (.docx), or Printable HTML">
                  <span class="dropdown-item-icon">📦</span>
                  <div class="dropdown-item-content">
                    <span class="dropdown-item-title">Smart Export Pack</span>
                    <span class="dropdown-item-desc">Word (.docx), Notion, Confluence &amp; HTML</span>
                  </div>
                </button>
                <button type="button" class="dropdown-item" id="editor-btn-preview-pdf" title="Preview rendered PDF report inside the app before downloading">
                  <span class="dropdown-item-icon">👁️</span>
                  <div class="dropdown-item-content">
                    <span class="dropdown-item-title">Preview PDF Live</span>
                    <span class="dropdown-item-desc">Inspect rendered pages before saving</span>
                  </div>
                </button>
                <button type="button" class="dropdown-item" id="editor-btn-compare-doc" title="Compare this document side-by-side against another saved document">
                  <span class="dropdown-item-icon">⚖️</span>
                  <div class="dropdown-item-content">
                    <span class="dropdown-item-title">Compare Documents</span>
                    <span class="dropdown-item-desc">Diff rules, SQL queries & metadata</span>
                  </div>
                </button>
                <div class="dropdown-divider"></div>
                <button type="button" class="dropdown-item" id="editor-btn-pdf-only" title="Generate and download official PDF Report only (without .dldoc file)">
                  <span class="dropdown-item-icon">📄</span>
                  <div class="dropdown-item-content">
                    <span class="dropdown-item-title">Generate PDF Report (Only)</span>
                    <span class="dropdown-item-desc">Official PDF document for stakeholders</span>
                  </div>
                  ${(this.config.pdf?.generationMode !== 'dldoc_only' && !this.config.pdf?.onlyGenerateDldoc && this.config.pdf?.generationMode !== 'both') ? '<span class="dropdown-badge">Default</span>' : ''}
                </button>
                <button type="button" class="dropdown-item" id="editor-btn-dldoc-only" title="Generate and download portable .dldoc data file only (without PDF report)">
                  <span class="dropdown-item-icon">📦</span>
                  <div class="dropdown-item-content">
                    <span class="dropdown-item-title">Generate .dldoc Data (Only)</span>
                    <span class="dropdown-item-desc">Portable metadata file for backup & import</span>
                  </div>
                  ${(this.config.pdf?.generationMode === 'dldoc_only' || this.config.pdf?.onlyGenerateDldoc) ? '<span class="dropdown-badge">Default</span>' : ''}
                </button>
                <button type="button" class="dropdown-item" id="editor-btn-pdf" title="Generate both PDF Report and .dldoc data file">
                  <span class="dropdown-item-icon">📑</span>
                  <div class="dropdown-item-content">
                    <span class="dropdown-item-title">Both (PDF + .dldoc)</span>
                    <span class="dropdown-item-desc">Full package with document and data file</span>
                  </div>
                  ${this.config.pdf?.generationMode === 'both' ? '<span class="dropdown-badge">Default</span>' : ''}
                </button>
              </div>
            </div>

            <!-- Pin & Presentation Mode Controls -->
            <button type="button" class="btn btn-outline btn-sm ${doc.pinned ? 'active' : ''}" id="editor-btn-pin-doc" title="${doc.pinned ? 'Unpin document' : 'Pin document'}">
              ${doc.pinned ? '★' : '☆'}
            </button>
            <button type="button" class="btn btn-outline btn-sm" id="editor-btn-present-mode" title="Launch Stakeholder Presentation Mode">
              📽️ Present
            </button>

            <!-- Split-Screen Live Preview Toggle -->
            <button type="button" class="btn btn-outline btn-sm ${this._editorSplitPreview ? 'active' : ''}" id="editor-btn-split-preview" title="Toggle live side-by-side preview">
              ◫ Preview
            </button>

            <!-- Primary Save Button -->
            <button class="btn btn-primary btn-sm" id="editor-btn-save" title="Save document to local storage (Ctrl+S)">
              💾 Save Document <kbd class="editor-save-kbd">Ctrl+S</kbd>
            </button>
          </div>
        </div>

        <!-- Stepper Rail & Main Content Layout -->
        <div class="editor-workspace-layout ${isStepperCollapsed ? 'stepper-collapsed' : ''} ${this._editorSplitPreview ? 'split-preview-active' : ''}" id="editor-workspace-layout">
          ${this.renderEditorStepperRailHtml(doc, activeTab, docProfileKey)}
          <main class="editor-workspace-content" id="editor-workspace-content">

        <!-- TAB: UNIFIED BREAKDOWN STRUCTURE (Optional Modular Block) -->
        <div class="tab-pane ${activeTab === 'tab-breakdown' ? 'active' : ''}" id="tab-breakdown">
          ${typeof this.renderUnifiedBreakdownTabHtml === 'function' ? this.renderUnifiedBreakdownTabHtml(doc) : ''}
        </div>

        <!-- TAB 1: METADATA & SPECIFICATION -->
        <div class="tab-pane ${activeTab === 'tab-meta' ? 'active' : ''}" id="tab-meta">
          ${this.renderTabAddonsBarHtml('tab-meta', '1. Overview & Metadata', doc)}

          <!-- CARD 1: PRIMARY DOCUMENT IDENTITY & CORE GOVERNANCE -->
          <div class="card" style="margin-bottom: 20px; border-top: 4px solid var(--primary-color);">
            <div class="card-header" style="justify-content: space-between; align-items: center; background: var(--surface-alt); padding: 12px 20px;">
              <div style="display: flex; align-items: center; gap: 10px;">
                <span style="font-size: 18px;">📄</span>
                <div>
                  <span class="card-title" style="font-size: 15px; font-weight: 700; margin: 0;">1. Document Identity & Governance</span>
                  <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">Primary identifiers, document classification, tracking codes, and operational governance</div>
                </div>
              </div>
              <div style="display: flex; align-items: center; gap: 8px;">
                <span class="badge badge-info" id="badge-doc-active-type" style="font-size: 11px; font-weight: 700;">${this.escapeHtml(doc.validationType || 'Model Validation')}</span>
                <span class="badge ${doc.status === 'Approved' ? 'badge-passed' : 'badge-status-draft'}" style="font-size: 11px;">${this.escapeHtml(doc.status || 'Draft')}</span>
              </div>
            </div>
            <div class="card-body" style="padding: 20px;">
              <!-- Prominent Title Input with Hero Style -->
              <div class="form-group" style="margin-bottom: 20px;">
                <label for="doc-input-title" class="form-label required" style="font-size: 13px; font-weight: 700; display: flex; align-items: center; gap: 6px;">
                  <span>Document Title</span>
                  <span style="font-size: 11px; font-weight: 400; color: var(--text-muted);">(Clear, descriptive title for this specification or quality contract)</span>
                </label>
                <input type="text" id="doc-input-title" class="form-control" style="font-size: 15px; font-weight: 600; padding: 10px 14px; border: 1.5px solid var(--surface-border-strong);" value="${this.escapeHtml(doc.title || '')}" placeholder="e.g. ${this.escapeHtml(profile.label || 'Data')} Quality Specification & Verification Contract">
              </div>

              <!-- Primary Metadata Grid -->
              <div class="grid-cols-3" style="margin-bottom: 16px;">
                <div class="form-group">
                  <label for="doc-input-id-meta" class="form-label required" style="font-weight: 600; font-size: 12px;">Document ID / Code</label>
                  <input type="text" id="doc-input-id-meta" class="form-control" style="font-family: 'Consolas', 'Courier New', monospace; font-weight: 700; background: var(--surface-alt);" value="${this.escapeHtml(doc.id || '')}" placeholder="e.g. DOC-20261011-7927" spellcheck="false" autocomplete="off">
                  <div class="form-text">Unique tracking identifier (synced across header & exports).</div>
                </div>
                <div class="form-group">
                  <label for="doc-input-type" class="form-label required" style="font-weight: 600; font-size: 12px;">Document Classification</label>
                  <select id="doc-input-type" class="form-control" style="font-weight: 600;">
                    ${(profile.documentTypes || [
                      "Data Quality Validation Rules",
                      "Data Quality Assessment",
                      "Technical Documentation"
                    ]).map(dt => `
                      <option value="${this.escapeHtml(dt)}" ${doc.documentType === dt ? 'selected' : ''}>${this.escapeHtml(dt)}</option>
                    `).join('')}
                    ${(!profile.documentTypes?.includes(doc.documentType) && doc.documentType) ? `
                      <option value="${this.escapeHtml(doc.documentType)}" selected>${this.escapeHtml(doc.documentType)}</option>
                    ` : ''}
                  </select>
                  <div class="form-text">Standard enterprise taxonomy category.</div>
                </div>
                <div class="form-group">
                  <label for="doc-input-domain" class="form-label" style="font-weight: 600; font-size: 12px;">Business Domain</label>
                  <input type="text" id="doc-input-domain" class="form-control" list="dl-domains" value="${this.escapeHtml(doc.businessDomain || '')}" placeholder="e.g. Finance, Customer, Supply Chain, Operations">
                  <div class="form-text">Functional business area owning the underlying data.</div>
                </div>
              </div>

              <!-- Operational Governance Grid -->
              <div class="grid-cols-3">
                <div class="form-group" style="margin-bottom: 0;">
                  <label for="doc-input-status" class="form-label" style="font-weight: 600; font-size: 12px;">Governance Status</label>
                  <select id="doc-input-status" class="form-control" style="font-weight: 600;">
                    <option value="Draft" ${doc.status === 'Draft' ? 'selected' : ''}>📝 Draft</option>
                    <option value="In Review" ${doc.status === 'In Review' ? 'selected' : ''}>👀 In Review</option>
                    <option value="Changes Requested" ${doc.status === 'Changes Requested' ? 'selected' : ''}>🔄 Changes Requested</option>
                    <option value="Approved" ${doc.status === 'Approved' ? 'selected' : ''}>✅ Approved</option>
                    <option value="Rejected" ${doc.status === 'Rejected' ? 'selected' : ''}>❌ Rejected</option>
                    <option value="Archived" ${doc.status === 'Archived' ? 'selected' : ''}>📦 Archived</option>
                  </select>
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                  <label for="doc-input-priority" class="form-label" style="font-weight: 600; font-size: 12px;">Priority / SLA Tier</label>
                  <select id="doc-input-priority" class="form-control" style="font-weight: 600;">
                    <option value="Critical" ${doc.priority === 'Critical' ? 'selected' : ''}>🔥 Critical (P1)</option>
                    <option value="High" ${doc.priority === 'High' ? 'selected' : ''}>⚡ High (P2)</option>
                    <option value="Medium" ${doc.priority === 'Medium' ? 'selected' : ''}>🔹 Medium (P3)</option>
                    <option value="Low" ${doc.priority === 'Low' ? 'selected' : ''}>⚪ Low (P4)</option>
                  </select>
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                  <label for="doc-input-frequency" class="form-label" style="font-weight: 600; font-size: 12px;">Execution Cadence</label>
                  <input type="text" id="doc-input-frequency" class="form-control" list="dl-frequencies" value="${this.escapeHtml(doc.executionFrequency || '')}" placeholder="e.g. Daily at 04:00 UTC, Real-Time Microbatch">
                </div>
              </div>

              <!-- Project / Folder & Tags Row -->
              <div class="grid-cols-2" style="margin-top: 16px; padding-top: 14px; border-top: 1px dashed var(--surface-border);">
                <div class="form-group" style="margin-bottom: 0;">
                  <label for="doc-input-project" class="form-label" style="font-weight: 600; font-size: 12px;">Project / Folder</label>
                  <select id="doc-input-project" class="form-control">
                    <option value="">No Project (Unassigned)</option>
                    ${(this.projects || []).map(p => `<option value="${this.escapeHtml(p.id)}" ${doc.projectId === p.id ? 'selected' : ''}>${this.escapeHtml(p.icon || '📁')} ${this.escapeHtml(p.name)}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                  <label for="doc-input-tags" class="form-label" style="font-weight: 600; font-size: 12px;">Tags (comma separated)</label>
                  <input type="text" id="doc-input-tags" class="form-control" value="${this.escapeHtml((Array.isArray(doc.tags) ? doc.tags : []).join(', '))}" placeholder="e.g. finance, migration, q1">
                </div>
              </div>
            </div>
          </div>

          <!-- CARD 2: DISCIPLINE WORKSPACE & SPECIFICATION SUBTYPE -->
          <div class="card" style="margin-bottom: 20px;">
            <div class="card-header" style="justify-content: space-between; align-items: center; background: var(--surface-alt); padding: 12px 20px;">
              <div style="display: flex; align-items: center; gap: 10px;">
                <span style="font-size: 18px;">🎯</span>
                <div>
                  <span class="card-title" style="font-size: 15px; font-weight: 700; margin: 0;">2. Discipline Workspace & Specification Subtype</span>
                  <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">Tailor the documentation environment and validation cards to your professional specialty</div>
                </div>
              </div>
              <span class="badge badge-info" style="font-size: 11px;">Active: ${this.escapeHtml(profile.label || profile.name)}</span>
            </div>
            <div class="card-body" style="padding: 20px;">
              <!-- Discipline Workspace Selector -->
              <div style="margin-bottom: 20px; padding: 14px 16px; background: var(--surface-alt); border-radius: var(--border-radius-md); border: 1px solid var(--surface-border-strong);">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                  <label for="doc-input-team-profile" class="form-label required" style="font-size: 13px; font-weight: 700; margin: 0; color: var(--primary-color);">
                    Professional Discipline Workspace
                  </label>
                  <span class="badge badge-primary" style="font-size: 11px;">${this.escapeHtml(profile.editionTag || profile.name)}</span>
                </div>
                <select id="doc-input-team-profile" class="form-control" style="font-weight: 600; font-size: 13px;">
                  ${Object.keys((this.config && this.config.teamProfiles) || {}).map(k => {
                    const p = this.config.teamProfiles[k];
                    return `<option value="${k}" ${k === docProfileKey ? 'selected' : ''}>${this.escapeHtml(p.label || p.name)} — ${this.escapeHtml(p.editionTag || p.roleTitle)}</option>`;
                  }).join('')}
                </select>
                <div class="form-text" style="margin-top: 6px;">Changing discipline workspace dynamically configures specification subtypes, recommended dynamic fields, and specialized technical attributes.</div>
              </div>

              <!-- Primary Specification Subtype Selector -->
              <div>
                <label class="form-label required" style="font-size: 13px; font-weight: 700; margin-bottom: 10px; display: block;">
                  Select Specification Subtype (${this.escapeHtml(profile.label || 'Team Profile')})
                </label>
                <div class="val-type-grid" style="margin-bottom: 0;">
                  ${(profile.subtypes || []).map(st => `
                    <div class="val-type-card ${doc.validationType === st.name || doc.validationType === st.id ? 'active' : ''}" data-type="${this.escapeHtml(st.name)}">
                      <span class="val-type-icon">${st.icon || '📄'}</span>
                      <span class="val-type-title">${this.escapeHtml(st.name)}</span>
                      <span class="val-type-desc">${this.escapeHtml(st.desc || '')}</span>
                    </div>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>

          <!-- CARD 3: TEAM ATTRIBUTION (CORE & COLLABORATORS) -->
          <div class="card" style="margin-bottom: 20px;">
            <div class="card-header" style="justify-content: space-between; align-items: center; background: var(--surface-alt); padding: 12px 20px;">
              <div style="display: flex; align-items: center; gap: 10px;">
                <span style="font-size: 18px;">👥</span>
                <div>
                  <span class="card-title" style="font-size: 15px; font-weight: 700; margin: 0;">3. Team Attribution & Ownership</span>
                  <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">Responsible squad, primary accountable lead author, and team ownership</div>
                </div>
              </div>
              ${this.isAddonActive(doc, 'collaborators') ? `
                <button type="button" class="btn-remove-addon-card" data-tab="tab-meta" data-addon-id="collaborators" title="Remove collaborators and return to Addons Wheel">
                  <span>🎡</span> Hide Collaborators
                </button>
              ` : ''}
            </div>
            <div class="card-body" style="padding: 20px;">
              <div class="grid-cols-2" style="${this.isAddonActive(doc, 'collaborators') ? 'margin-bottom: 16px;' : 'margin-bottom: 0;'}">
                <div class="form-group" style="margin-bottom: 0;">
                  <label for="doc-input-team" class="form-label required" style="font-weight: 600; font-size: 12px;">Responsible Squad / Team</label>
                  <input type="text" id="doc-input-team" class="form-control" list="dl-teams" value="${this.escapeHtml(doc.team || profile.name || '')}" placeholder="e.g. Analytics Engineering, Finance BI, Risk Data Platform">
                  <div class="form-text">Primary team or pod accountable for this specification.</div>
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                  <label for="doc-input-owner" class="form-label" style="font-weight: 600; font-size: 12px;">Lead Author / Data Steward</label>
                  <input type="text" id="doc-input-owner" class="form-control" list="dl-owners" value="${this.escapeHtml(doc.owner || docUser.username || '')}" placeholder="e.g. ${this.escapeHtml(docUser.username || 'Ahmed Hassan')}">
                  <div class="form-text">Primary individual author or accountable point of contact.</div>
                </div>
              </div>

              ${this.isAddonActive(doc, 'collaborators') ? `
                <div class="grid-cols-2" style="border-top: 1px dashed var(--surface-border-strong); padding-top: 16px; margin-top: 16px;">
                  <div class="form-group" style="margin-bottom: 0;">
                    <label class="form-label" style="font-weight: 600; font-size: 12px;">Multi-User Assignment & Collaborators</label>
                    <div class="user-chips-container" id="doc-user-chips-box">
                      ${(doc.usernames || []).map(u => `
                        <span class="user-chip">
                          <span>${this.escapeHtml(u)}</span>
                          <button type="button" class="user-chip-remove" data-user="${this.escapeHtml(u)}">&times;</button>
                        </span>
                      `).join('')}
                      <input type="text" class="user-chips-input" id="doc-input-new-user" list="dl-usernames" placeholder="Type username & hit Enter/comma...">
                      <button type="button" class="btn btn-outline btn-sm" id="btn-add-doc-user" style="padding: 2px 8px; font-size: 11px;">+ Add</button>
                    </div>
                    <div class="form-text">Add multiple owners, engineers, or consumers. Type username and hit Enter.</div>
                  </div>
                  <div class="form-group" style="margin-bottom: 0;">
                    <label for="doc-input-reviewer" class="form-label" style="font-weight: 600; font-size: 12px;">Designated Peer Reviewer</label>
                    <input type="text" id="doc-input-reviewer" class="form-control" list="dl-reviewers" value="${this.escapeHtml(doc.reviewer || '')}" placeholder="e.g. Omar Farouk">
                    <div class="form-text">Quality engineer or lead assigned to approve this specification.</div>
                  </div>
                </div>
              ` : ''}
            </div>
          </div>

          <!-- CARD 4: EXECUTIVE SCOPE & OBJECTIVES (ADDON) -->
          ${this.isAddonActive(doc, 'executive_scope') ? `
            <div class="card addon-section-card" id="addon-card-executive_scope" style="margin-bottom: 20px;">
              <div class="card-header" style="justify-content: space-between; align-items: center; background: var(--surface-alt); padding: 12px 20px;">
                <div style="display: flex; align-items: center; gap: 10px;">
                  <span style="font-size: 18px;">💡</span>
                  <div>
                    <span class="card-title" style="font-size: 15px; font-weight: 700; margin: 0;">4. Executive Scope & Business Objective</span>
                    <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">High-level business context, intent, operational impact, and regulatory justification</div>
                  </div>
                </div>
                <button type="button" class="btn-remove-addon-card" data-tab="tab-meta" data-addon-id="executive_scope" title="Remove section and return to Addons Wheel">
                  <span>🎡</span> Remove from Tab
                </button>
              </div>
              <div class="card-body" style="padding: 20px;">
                <div class="grid-cols-2" style="gap: 16px;">
                  <div class="form-group" style="margin-bottom: 0;">
                    <label for="doc-input-summary" class="form-label" style="font-weight: 600; font-size: 12px;">Executive Summary</label>
                    <textarea id="doc-input-summary" class="form-control" rows="3" placeholder="Brief summary describing the scope, business background, and intent of this quality document...">${this.escapeHtml(doc.executiveSummary || '')}</textarea>
                    <div class="form-text">High-level narrative printed in executive briefings and report summaries.</div>
                  </div>
                  <div class="form-group" style="margin-bottom: 0;">
                    <label for="doc-input-objective" class="form-label" style="font-weight: 600; font-size: 12px;">Business Objective & Compliance Value</label>
                    <textarea id="doc-input-objective" class="form-control" rows="3" placeholder="Why is this data quality check critical for business operations, financial reporting, and compliance?">${this.escapeHtml(doc.businessObjective || '')}</textarea>
                    <div class="form-text">Explains financial, regulatory, or operational risk if validation fails.</div>
                  </div>
                </div>
              </div>
            </div>
          ` : ''}

          <!-- CARD 5: DISCIPLINE TECHNICAL SPECIFICATION ATTRIBUTES (ADDON) -->
          ${this.isAddonActive(doc, 'discipline_attrs') ? `
            <div class="card addon-section-card" id="addon-card-discipline_attrs" style="margin-bottom: 20px; border: 1px solid var(--surface-border-strong);">
              <div class="card-header" style="background: var(--surface-alt); padding: 12px 20px; justify-content: space-between; align-items: center;">
                <div style="display: flex; align-items: center; gap: 10px;">
                  <span style="font-size: 18px;">🛠️</span>
                  <div>
                    <span class="card-title" style="font-size: 15px; font-weight: 700; color: var(--primary-color); margin: 0;">
                      5. ${this.escapeHtml(profile.label)} — Technical Specification Attributes
                    </span>
                    <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">
                      Specialized metadata fields specific to <strong>${this.escapeHtml(profile.label)}</strong>. Embedded into .dldoc files and printed in Section 2 of PDF reports.
                    </div>
                  </div>
                </div>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span class="badge badge-info" style="font-size: 11px;">${profileAttrs.length} Attributes</span>
                  <button type="button" class="btn-remove-addon-card" data-tab="tab-meta" data-addon-id="discipline_attrs" title="Remove section and return to Addons Wheel">
                    <span>🎡</span> Remove from Tab
                  </button>
                </div>
              </div>
              <div class="card-body" style="padding: 20px;">
                <div class="grid-cols-2" style="gap: 16px;">
                  ${profileAttrs.map(attr => {
                    const val = (doc.teamAttributes && doc.teamAttributes[attr.key] !== undefined) ? doc.teamAttributes[attr.key] : '';
                    if (attr.type === 'textarea') {
                      return `
                        <div class="form-group" style="grid-column: 1 / -1; margin-bottom: 0;">
                          <label class="form-label" style="font-weight: 600; font-size: 12px; color: var(--text-color);">${this.escapeHtml(attr.label)}</label>
                          <textarea class="form-control team-profile-attr-input" data-attr-key="${attr.key}" rows="${attr.rows || 2}" placeholder="${this.escapeHtml(attr.placeholder || '')}">${this.escapeHtml(val)}</textarea>
                        </div>
                      `;
                    }
                    return `
                      <div class="form-group" style="margin-bottom: 0;">
                        <label class="form-label" style="font-weight: 600; font-size: 12px; color: var(--text-color);">${this.escapeHtml(attr.label)}</label>
                        <input type="text" class="form-control team-profile-attr-input" data-attr-key="${attr.key}" value="${this.escapeHtml(val)}" placeholder="${this.escapeHtml(attr.placeholder || '')}">
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            </div>
          ` : ''}

          <!-- CARD 6: DYNAMIC VALIDATION INPUTS (ADDON) -->
          ${this.isAddonActive(doc, 'dynamic_inputs') ? `
            <div class="dynamic-fields-section addon-section-card" id="addon-card-dynamic_inputs" style="margin-bottom: 20px;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
                <div style="display: flex; align-items: center; gap: 10px;">
                  <span style="font-size: 18px;">⚡</span>
                  <div>
                    <strong style="font-size: 14px; color: var(--primary-color);">6. Dynamic Inputs for <span id="lbl-dyn-val-type">${this.escapeHtml(doc.validationType || 'Specification')}</span></strong>
                    <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">Recommended dynamic attributes tailored for ${this.escapeHtml(profile.label)}</div>
                  </div>
                </div>
                <button type="button" class="btn-remove-addon-card" data-tab="tab-meta" data-addon-id="dynamic_inputs" title="Remove section and return to Addons Wheel">
                  <span>🎡</span> Remove from Tab
                </button>
              </div>

              <!-- Suggested Quick-Add Pills based on active type -->
              <div style="margin-bottom: 14px;" id="suggested-pills-container">
                <span style="font-size: 11px; font-weight: 700; color: var(--text-muted); margin-right: 6px;">RECOMMENDED INPUTS:</span>
                ${this.getSuggestedInputsForType(doc.validationType || (profile.subtypes && profile.subtypes[0] && profile.subtypes[0].name) || 'Specification').map(s => `
                  <button type="button" class="dynamic-field-pill btn-quick-add-field" data-name="${this.escapeHtml(s)}">+ ${this.escapeHtml(s)}</button>
                `).join('')}
              </div>

              <!-- Search & Add Bar -->
              <div style="display: flex; gap: 8px; margin-bottom: 14px;">
                <input type="text" id="txt-search-add-field" class="form-control form-control-sm" placeholder="🔍 Search or type any custom field name to add (e.g. Warehouse Cluster, SLA, Grain)...">
                <button type="button" class="btn btn-secondary btn-sm" id="btn-add-dynamic-field">➕ Add Input Field</button>
              </div>

              <!-- Container of Active Dynamic Fields -->
              <div id="container-dynamic-fields">
                ${(doc.dynamicInputs || []).map((f, fIdx) => `
                  <div class="dynamic-field-card" data-id="${f.id || `f-${fIdx}`}">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                      <strong class="dynamic-field-label" style="font-size: 12px; color: var(--text-color);">${this.escapeHtml(f.label || 'Field')}</strong>
                      <button type="button" class="btn btn-outline btn-sm btn-remove-dynamic-field" data-id="${f.id || `f-${fIdx}`}" style="color: #ef4444; padding: 1px 6px; font-size: 11px;" title="Remove field">&times;</button>
                    </div>
                    <input type="text" class="form-control form-control-sm dynamic-field-input" value="${this.escapeHtml(f.value || '')}" placeholder="Enter ${this.escapeHtml(f.label)}...">
                  </div>
                `).join('')}
                ${(!doc.dynamicInputs || doc.dynamicInputs.length === 0) ? `
                  <div id="empty-dynamic-fields-note" style="font-size: 12px; color: var(--text-muted); font-style: italic; text-align: center; padding: 10px;">No dynamic inputs added yet. Click any recommended input above or type a custom field name to add.</div>
                ` : ''}
              </div>
            </div>
          ` : ''}

          <!-- CARD 7A: COMPOSITE MULTI-VALIDATION (MODELS) (ADDON) -->
          ${this.isAddonActive(doc, 'validated_models') ? `
            <div id="addon-card-validated_models" class="addon-section-card" style="margin-bottom: 20px;">
              <div class="card" style="border: 1px solid var(--surface-border-strong);">
                <div class="card-header" style="background: var(--surface-alt); padding: 12px 20px; justify-content: space-between; align-items: center;">
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 16px;">🧩</span>
                    <span class="card-title" style="font-size: 14px; font-weight: 700;">7A. Validated Models (${(doc.validatedModels || []).length})</span>
                  </div>
                  <div style="display: flex; gap: 8px; align-items: center;">
                    <button type="button" class="btn btn-outline btn-sm" id="btn-add-validated-model">➕ Add Validated Model</button>
                    <button type="button" class="btn-remove-addon-card" data-tab="tab-meta" data-addon-id="validated_models" title="Remove section and return to Addons Wheel"><span>🎡</span> Remove</button>
                  </div>
                </div>
                <div class="card-body" id="container-validated-models" style="padding: 16px;">
                  ${(doc.validatedModels || []).map((m, mIdx) => `
                    <div class="card val-model-card" data-idx="${mIdx}" style="margin-bottom: 12px; padding: 14px; border: 1px solid var(--surface-border);">
                      <div style="display: flex; justify-content: space-between; margin-bottom: 10px; align-items: center;">
                        <strong>Model #${mIdx + 1}</strong>
                        <button type="button" class="btn btn-outline btn-sm btn-delete-val-model" data-idx="${mIdx}" style="color: #ef4444; padding: 1px 8px;">&times; Remove</button>
                      </div>
                      <div class="grid-cols-3">
                        <div>
                          <label class="form-label" style="font-size: 11.5px; font-weight: 600;">Model Name</label>
                          <input type="text" class="form-control form-control-sm val-model-name" value="${this.escapeHtml(m.modelName || '')}" placeholder="e.g. stg_orders / fct_monthly_sales">
                        </div>
                        <div>
                          <label class="form-label" style="font-size: 11.5px; font-weight: 600;">Primary Key / Grain</label>
                          <input type="text" class="form-control form-control-sm val-model-grain" value="${this.escapeHtml(m.grain || '')}" placeholder="e.g. order_id, line_item_id">
                        </div>
                        <div>
                          <label class="form-label" style="font-size: 11.5px; font-weight: 600;">Materialization</label>
                          <select class="form-control form-control-sm val-model-mat">
                            <option value="Table" ${m.materialization === 'Table' ? 'selected' : ''}>Table</option>
                            <option value="View" ${m.materialization === 'View' ? 'selected' : ''}>View</option>
                            <option value="Incremental" ${m.materialization === 'Incremental' ? 'selected' : ''}>Incremental</option>
                            <option value="Ephemeral" ${m.materialization === 'Ephemeral' ? 'selected' : ''}>Ephemeral</option>
                          </select>
                        </div>
                      </div>
                      <div style="margin-top: 10px;">
                        <label class="form-label" style="font-size: 11.5px; font-weight: 600;">Lineage & Upstream Sources</label>
                        <input type="text" class="form-control form-control-sm val-model-sources" value="${this.escapeHtml(m.upstreamSources || '')}" placeholder="e.g. source('raw', 'orders'), ref('stg_customers')">
                      </div>
                    </div>
                  `).join('')}
                  ${(!doc.validatedModels || doc.validatedModels.length === 0) ? `
                    <div style="font-size: 12px; color: var(--text-muted); font-style: italic; text-align: center; padding: 12px;">No multiple models added yet. Click "+ Add Validated Model" to audit multiple models in this single document.</div>
                  ` : ''}
                </div>
              </div>
            </div>
          ` : ''}

          <!-- CARD 7B: COMPOSITE MULTI-VALIDATION (PHYSICAL TABLES) (ADDON) -->
          ${this.isAddonActive(doc, 'validated_tables') ? `
            <div id="addon-card-validated_tables" class="addon-section-card" style="margin-bottom: 20px;">
              <div class="card" style="border: 1px solid var(--surface-border-strong);">
                <div class="card-header" style="background: var(--surface-alt); padding: 12px 20px; justify-content: space-between; align-items: center;">
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="font-size: 16px;">🗄️</span>
                    <span class="card-title" style="font-size: 14px; font-weight: 700;">7B. Validated Physical Tables (${(doc.validatedTables || []).length})</span>
                  </div>
                  <div style="display: flex; gap: 8px; align-items: center;">
                    <button type="button" class="btn btn-outline btn-sm" id="btn-add-validated-table">➕ Add Validated Table</button>
                    <button type="button" class="btn-remove-addon-card" data-tab="tab-meta" data-addon-id="validated_tables" title="Remove section and return to Addons Wheel"><span>🎡</span> Remove</button>
                  </div>
                </div>
                <div class="card-body" id="container-validated-tables" style="padding: 16px;">
                  ${(doc.validatedTables || []).map((t, tIdx) => `
                    <div class="card val-table-card" data-idx="${tIdx}" style="margin-bottom: 12px; padding: 14px; border: 1px solid var(--surface-border);">
                      <div style="display: flex; justify-content: space-between; margin-bottom: 10px; align-items: center;">
                        <strong>Physical Table #${tIdx + 1}</strong>
                        <button type="button" class="btn btn-outline btn-sm btn-delete-val-table" data-idx="${tIdx}" style="color: #ef4444; padding: 1px 8px;">&times; Remove</button>
                      </div>
                      <div class="grid-cols-3">
                        <div>
                          <label class="form-label" style="font-size: 11.5px; font-weight: 600;">Table / View Name</label>
                          <input type="text" class="form-control form-control-sm val-table-name" value="${this.escapeHtml(t.tableName || '')}" placeholder="e.g. prod_dwh.fact_transactions">
                        </div>
                        <div>
                          <label class="form-label" style="font-size: 11.5px; font-weight: 600;">Catalog & Schema</label>
                          <input type="text" class="form-control form-control-sm val-table-schema" value="${this.escapeHtml(t.schema || '')}" placeholder="e.g. iceberg_prod.finance">
                        </div>
                        <div>
                          <label class="form-label" style="font-size: 11.5px; font-weight: 600;">Storage Format</label>
                          <select class="form-control form-control-sm val-table-format">
                            <option value="Parquet" ${t.storageFormat === 'Parquet' ? 'selected' : ''}>Parquet</option>
                            <option value="Iceberg" ${t.storageFormat === 'Iceberg' ? 'selected' : ''}>Iceberg</option>
                            <option value="Delta Lake" ${t.storageFormat === 'Delta Lake' ? 'selected' : ''}>Delta Lake</option>
                            <option value="ORC" ${t.storageFormat === 'ORC' ? 'selected' : ''}>ORC</option>
                            <option value="CSV / Text" ${t.storageFormat === 'CSV / Text' ? 'selected' : ''}>CSV / Text</option>
                          </select>
                        </div>
                      </div>
                      <div class="grid-cols-2" style="margin-top: 10px;">
                        <div>
                          <label class="form-label" style="font-size: 11.5px; font-weight: 600;">Partitioning & Cluster Keys</label>
                          <input type="text" class="form-control form-control-sm val-table-partitions" value="${this.escapeHtml(t.partitionKeys || '')}" placeholder="e.g. partition by day(event_date), cluster by country">
                        </div>
                        <div>
                          <label class="form-label" style="font-size: 11.5px; font-weight: 600;">Volume / Row Count</label>
                          <input type="text" class="form-control form-control-sm val-table-volume" value="${this.escapeHtml(t.volume || '')}" placeholder="e.g. ~45,000,000 rows (daily +200k)">
                        </div>
                      </div>
                    </div>
                  `).join('')}
                  ${(!doc.validatedTables || doc.validatedTables.length === 0) ? `
                    <div style="font-size: 12px; color: var(--text-muted); font-style: italic; text-align: center; padding: 12px;">No multiple tables added yet. Click "+ Add Validated Table" to validate multiple tables in this document.</div>
                  ` : ''}
                </div>
              </div>
            </div>
          ` : ''}

          <!-- CARD 8: AUTHOR CONTACT CREDENTIALS (ADDON) -->
          ${this.isAddonActive(doc, 'author_contact') ? `
            <div class="card addon-section-card" id="addon-card-author_contact" style="margin-bottom: 20px; border: 1px dashed var(--surface-border-strong); background: var(--surface-alt);">
              <div class="card-header" style="padding: 12px 20px; justify-content: space-between; align-items: center; background: transparent; border-bottom: 1px dashed var(--surface-border-strong);">
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span style="font-size: 16px;">👤</span>
                  <span class="card-title" style="font-size: 13px; font-weight: 700; color: var(--primary-color);">8. Document Author & Contact Info (${docUser.username ? 'Author: ' + this.escapeHtml(docUser.username) : 'Optional'})</span>
                </div>
                <button type="button" class="btn-remove-addon-card" data-tab="tab-meta" data-addon-id="author_contact" title="Remove section and return to Addons Wheel">
                  <span>🎡</span> Remove
                </button>
              </div>
              <div class="card-body" style="padding: 16px 20px;">
                <div class="grid-cols-3">
                  <div class="form-group" style="margin-bottom: 0;">
                    <label for="doc-input-username" class="form-label" style="font-size: 11.5px; font-weight: 600;">Author Username / Name</label>
                    <input type="text" id="doc-input-username" class="form-control form-control-sm" value="${this.escapeHtml(docUser.username || '')}" placeholder="e.g. ${this.escapeHtml(docUser.username || 'Jane Doe')}">
                  </div>
                  <div class="form-group" style="margin-bottom: 0;">
                    <label for="doc-input-useremail" class="form-label" style="font-size: 11.5px; font-weight: 600;">Author Corporate Email</label>
                    <input type="email" id="doc-input-useremail" class="form-control form-control-sm" value="${this.escapeHtml(docUser.useremail || '')}" placeholder="e.g. ${this.escapeHtml(docUser.useremail || 'analyst@company.com')}">
                  </div>
                  <div class="form-group" style="margin-bottom: 0;">
                    <label for="doc-input-userphone" class="form-label" style="font-size: 11.5px; font-weight: 600;">Author Phone / Contact</label>
                    <input type="tel" id="doc-input-userphone" class="form-control form-control-sm" value="${this.escapeHtml(docUser.userphone || '')}" placeholder="e.g. +20 10 1234 5678">
                  </div>
                </div>
              </div>
            </div>
          ` : ''}
          ${this.renderStepperPaneFooterHtml('tab-meta', docProfileKey)}
        </div>

        <!-- TAB 2: DATA SOURCES -->
        <div class="tab-pane ${activeTab === 'tab-sources' ? 'active' : ''}" id="tab-sources">
          ${this.renderTabAddonsBarHtml('tab-sources', '2. Data Sources', doc)}
          
          <div class="card" style="margin-bottom: 20px;">
            <div class="card-header" style="justify-content: space-between; align-items: center; background: var(--surface-alt); padding: 12px 20px;">
              <div style="display: flex; align-items: center; gap: 10px;">
                <span style="font-size: 18px;">🗄️</span>
                <div>
                  <span class="card-title" style="font-size: 15px; font-weight: 700; margin: 0;">1. Data Source Specification</span>
                  <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">Add one or more target table paths (e.g. <code>hive.raw.table_name</code>)</div>
                </div>
              </div>
              <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                <button type="button" id="btn-pull-tables-from-sql" class="btn btn-outline btn-xs" title="Extract table paths referenced in SQL queries">⚡ Pull from SQL</button>
                <button type="button" id="btn-src-table-impact" class="btn btn-outline btn-xs" title="Search where a table is used across all documents">🔍 Impact</button>
                <span class="badge badge-info" id="src-table-count-badge">${(this.normalizeDocTableEntries(doc) || []).length} table${(this.normalizeDocTableEntries(doc) || []).length === 1 ? '' : 's'}</span>
                <button type="button" id="btn-add-src-table-header" class="btn btn-outline btn-xs" title="Add Target Table Path" aria-label="Add Target Table Path">+</button>
              </div>
            </div>
            <div class="card-body">
              <div class="src-quick-add-row">
                <div class="form-group" style="margin-bottom: 0; flex: 1; min-width: 0;">
                  <label class="form-label required" for="doc-input-src-tables">Target Table Path</label>
                  <input type="text" id="doc-input-src-tables" class="form-control" list="dl-tables" value="" placeholder="e.g. hive.raw.table_name">
                </div>
                <div class="src-quick-add-actions">
                  <button type="button" id="btn-add-src-table-path" class="btn btn-primary btn-sm" title="Add Target Table Path">＋ Add Path</button>
                </div>
              </div>
              <div class="form-hint" style="font-size: 11px; color: var(--text-muted); margin-top: 6px;">
                Enter <code>catalog.schema.table</code>, <code>schema.table</code>, or a table name. Paste multiple paths separated by commas or newlines.
              </div>

              <div id="src-table-paths-list" class="src-table-paths-list">
                ${this.renderDataSourceTableEntriesHtml(doc)}
              </div>

              ${this.isAddonActive(doc, 'pipeline_dependencies') ? `
                <div class="addon-section-card" id="addon-card-pipeline_dependencies" style="margin-top: 14px; background: var(--surface-alt); border: 1px dashed var(--accent-color); border-radius: var(--border-radius-sm); padding: 12px 16px;">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                    <div style="display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 700; color: var(--accent-color);">
                      <span>🔄</span>
                      <span>Upstream Pipeline & Orchestration Dependencies</span>
                    </div>
                    <button type="button" class="btn-remove-addon-card" data-tab="tab-sources" data-addon-id="pipeline_dependencies" title="Remove and return to Addons Wheel">
                      <span>🎡</span> Remove
                    </button>
                  </div>
                  <div class="form-group" style="margin-bottom: 0;">
                    <label class="form-label">Pipeline Dependencies</label>
                    <input type="text" id="doc-input-src-dependencies" class="form-control" value="${this.escapeHtml(doc.dataSource?.dependencies || '')}" placeholder="e.g. Airflow DAG: etl_customer_sync">
                  </div>
                </div>
              ` : ''}
            </div>
          </div>

          <!-- Interactive Table Lineage & Dependency Graph (#1) -->
          <div class="card" id="card-lineage-graph" style="margin-bottom: 20px;">
            <div class="card-header lineage-card-header">
              <div style="display: flex; align-items: center; gap: 10px;">
                <span style="font-size: 18px;">🕸️</span>
                <div>
                  <span class="card-title" style="font-size: 15px; font-weight: 700; margin: 0;">2. Table Lineage &amp; Dependency Graph</span>
                  <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">Auto-generated from target table paths, SQL clauses &amp; breakdown stages — click any table node for impact search</div>
                </div>
              </div>
              <div class="lineage-toolbar">
                <span class="badge badge-info" id="lineage-node-count">0 nodes</span>
                <button type="button" class="btn btn-outline btn-xs" id="btn-lineage-zoom-out" title="Zoom out">−</button>
                <span id="lineage-zoom-label" style="font-size: 11px; min-width: 34px; text-align: center;">100%</span>
                <button type="button" class="btn btn-outline btn-xs" id="btn-lineage-zoom-in" title="Zoom in">+</button>
                <button type="button" class="btn btn-outline btn-xs" id="btn-lineage-zoom-reset" title="Reset zoom">100%</button>
                <button type="button" class="btn btn-outline btn-xs" id="btn-lineage-refresh" title="Refresh graph">↻</button>
                <button type="button" class="btn btn-outline btn-xs" id="btn-lineage-export-svg" title="Export SVG diagram">⬇ SVG</button>
              </div>
            </div>
            <div class="card-body">
              <div id="lineage-svg-viewport" class="lineage-svg-viewport"></div>
            </div>
          </div>
          ${this.renderStepperPaneFooterHtml('tab-sources', docProfileKey)}
        </div>

        <!-- TAB 3: SQL QUERY & WORKBENCH -->
        <div class="tab-pane ${activeTab === 'tab-sql' ? 'active' : ''}" id="tab-sql">
          ${this.renderTabAddonsBarHtml('tab-sql', docProfileKey === 'data_analysis' ? '3. Analytical Queries' : docProfileKey === 'data_engineering' ? '3. Transformation SQL' : docProfileKey === 'data_modelling' ? '3. DDL & Schema Queries' : '3. SQL Query & Workbench', doc)}
          
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 10px;">
            <div style="display: flex; align-items: center; gap: 10px;">
              <span class="card-title" style="margin: 0; font-size: 16px; font-weight: 700; color: var(--primary-color);">${docProfileKey === 'data_analysis' ? 'Analytical Queries & Business Computations' : docProfileKey === 'data_engineering' ? 'Transformation, Ingestion & Operational SQL' : docProfileKey === 'data_modelling' ? 'DDL, Schema Definitions & Modeling Queries' : 'SQL Assertions & Verification Queries'}</span>
              <span class="badge badge-info" id="badge-sql-query-count">${(doc.sqlQueries || []).length} ${(doc.sqlQueries || []).length === 1 ? 'Query' : 'Queries'}</span>
            </div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
              <button type="button" class="btn btn-outline btn-sm" id="btn-extract-sql-to-sources" title="Parse FROM/JOIN/INTO/CREATE TABLE and sync to Data Sources">⚡ Extract Tables → Sources</button>
              <button type="button" class="btn btn-outline btn-sm" id="btn-open-sql-diff" title="Compare SQL queries side-by-side">⚖️ Diff SQL</button>
              <button type="button" class="btn btn-outline btn-sm" id="btn-copy-all-sql-queries" title="Copy all SQL queries combined into clipboard">📑 Copy All</button>
              <button type="button" class="btn btn-primary btn-sm" id="btn-add-new-sql-query" title="Add another SQL query to this document">➕ Add SQL Query</button>
            </div>
          </div>

          <div id="container-sql-query-cards">
            ${this.renderEditorSqlQueriesCardsHtml()}
          </div>

          <div class="grid-cols-2">
            <div class="card">
              <div class="card-header"><span class="card-title">Expected Result & Threshold</span></div>
              <div class="card-body">
                <div class="form-group">
                  <label class="form-label required">Expected Assertion Result</label>
                  <input type="text" id="doc-input-expected-result" class="form-control" list="dl-expected-results" value="${this.escapeHtml(doc.expectedResult || '')}" placeholder="e.g. 0 rows returned (Zero defect records)">
                </div>
                <div class="form-group" style="${!this.isAddonActive(doc, 'actual_result') ? 'margin-bottom: 0;' : ''}">
                  <label class="form-label">Acceptable Defect Threshold</label>
                  <input type="text" id="doc-input-threshold" class="form-control" list="dl-thresholds" value="${this.escapeHtml(doc.threshold || '0')}" placeholder="e.g. 0 or < 0.01%">
                </div>
                ${this.isAddonActive(doc, 'actual_result') ? `
                  <div class="addon-section-card" id="addon-card-actual_result" style="margin-top: 14px; background: var(--surface-alt); border: 1px dashed var(--accent-color); border-radius: var(--border-radius-sm); padding: 10px 14px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                      <span style="font-size: 12px; font-weight: 700; color: var(--accent-color);">📊 Actual Test Result (Latest Execution)</span>
                      <button type="button" class="btn-remove-addon-card" data-tab="tab-sql" data-addon-id="actual_result" title="Remove and return to Addons Wheel"><span>🎡</span> Remove</button>
                    </div>
                    <div class="form-group" style="margin-bottom: 0;">
                      <input type="text" id="doc-input-actual-result" class="form-control" value="${this.escapeHtml(doc.actualResult || '')}" placeholder="e.g. 0 defects detected (100% pass)">
                    </div>
                  </div>
                ` : ''}
              </div>
            </div>

            ${(this.isAddonActive(doc, 'sql_notes') || this.isAddonActive(doc, 'remediation_protocol')) ? `
              <div class="card addon-section-card" id="addon-card-notes_remediation">
                <div class="card-header" style="justify-content: space-between; background: var(--surface-alt); padding: 12px 20px;">
                  <span class="card-title">Runtime Notes & Remediation SOP</span>
                </div>
                <div class="card-body">
                  ${this.isAddonActive(doc, 'sql_notes') ? `
                    <div class="form-group">
                      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                        <label class="form-label" style="margin-bottom: 0;">SQL Execution Notes</label>
                        <button type="button" class="btn-remove-addon-card" data-tab="tab-sql" data-addon-id="sql_notes" title="Remove notes"><span>🎡</span> Remove</button>
                      </div>
                      <textarea id="doc-input-sql-notes" class="form-control" rows="3" placeholder="Context on execution filters, index requirements, or runtime constraints...">${this.escapeHtml(doc.sqlNotes || '')}</textarea>
                    </div>
                  ` : ''}
                  ${this.isAddonActive(doc, 'remediation_protocol') ? `
                    <div class="form-group" style="margin-bottom: 0;">
                      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                        <label class="form-label" style="margin-bottom: 0;">Remediation Protocol</label>
                        <button type="button" class="btn-remove-addon-card" data-tab="tab-sql" data-addon-id="remediation_protocol" title="Remove remediation"><span>🎡</span> Remove</button>
                      </div>
                      <textarea id="doc-input-remediation" class="form-control" rows="2" placeholder="Actionable steps when this check fails...">${this.escapeHtml(doc.remediation || '')}</textarea>
                    </div>
                  ` : ''}
                </div>
              </div>
            ` : `
              <div class="card" style="border: 2px dashed var(--surface-border); background: var(--surface); display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 24px;">
                <div style="font-size: 28px; margin-bottom: 8px;">🎡</div>
                <div style="font-weight: 600; font-size: 14px; margin-bottom: 4px; color: var(--text-color);">Optional SQL Addons Available</div>
                <div style="font-size: 12px; color: var(--text-muted); max-width: 280px; margin-bottom: 12px;">Add Runtime Notes, Incident Remediation SOP, or Recorded Test Results anytime.</div>
                <button type="button" class="btn btn-outline btn-sm btn-addons-wheel-trigger" data-tab="tab-sql">
                  <span class="wheel-icon-spin">🎡</span> Open Addons Wheel
                </button>
              </div>
            `}
          </div>
          ${this.renderStepperPaneFooterHtml('tab-sql', docProfileKey)}
        </div>

        <!-- TAB 4: SCREENSHOTS & EVIDENCE -->
        <div class="tab-pane ${activeTab === 'tab-screenshots' ? 'active' : ''}" id="tab-screenshots">
          ${this.renderTabAddonsBarHtml('tab-screenshots', '4. Screenshots & Evidence', doc)}
          
          <div class="card">
            <div class="card-header" style="justify-content: space-between; align-items: center; background: var(--surface-alt); padding: 12px 20px; flex-wrap: wrap; gap: 8px;">
              <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                <div>
                  <span class="card-title">📸 Screenshot Images & Evidence</span>
                  <span style="font-size: 12px; color: var(--text-muted); margin-left: 8px;">Attach terminal execution outputs, query proof, or validation charts</span>
                </div>
                ${this.isAddonActive(doc, 'technical_captions') ? `
                  <span class="badge badge-info" style="font-size: 11px; display: inline-flex; align-items: center; gap: 4px;">
                    ✍️ Captions
                    <button type="button" class="btn-remove-addon-card" data-tab="tab-screenshots" data-addon-id="technical_captions" title="Remove Technical Captions" style="background:none; border:none; color:inherit; cursor:pointer; font-size:12px; padding:0 2px;">&times;</button>
                  </span>
                ` : ''}
                ${this.isAddonActive(doc, 'placement_config') ? `
                  <span class="badge badge-info" style="font-size: 11px; display: inline-flex; align-items: center; gap: 4px;">
                    🏷️ Placement Config
                    <button type="button" class="btn-remove-addon-card" data-tab="tab-screenshots" data-addon-id="placement_config" title="Remove Layout & Placement Config" style="background:none; border:none; color:inherit; cursor:pointer; font-size:12px; padding:0 2px;">&times;</button>
                  </span>
                ` : ''}
              </div>
              <span class="badge badge-info" id="badge-tab-ss-count-header">${(doc.screenshots || []).length} Screenshot(s)</span>
            </div>
            <div class="card-body">
              <!-- Dropzone -->
              <div class="screenshot-dropzone" id="ss-dropzone">
                <div style="font-size: 32px; margin-bottom: 8px;">📸</div>
                <div style="font-weight: 700; font-size: 15px; margin-bottom: 4px;">Drag & Drop Screenshot Images Here, or Click to Browse</div>
                <div style="font-size: 12px; color: var(--text-muted); margin-bottom: 12px;">Supports PNG, JPG, JPEG, WebP. You can also press <kbd style="background: #e2e8f0; padding: 2px 6px; border-radius: 4px;">Ctrl+V</kbd> anywhere in the editor to paste screenshots directly!</div>
                <input type="file" id="ss-file-input" accept="image/*" multiple style="display: none;">
                <button type="button" class="btn btn-primary btn-sm" id="btn-browse-ss">📁 Browse Images</button>
              </div>

              <!-- List of screenshot cards -->
              <div id="container-screenshot-cards">
                ${this.renderScreenshotCardsHtml()}
              </div>
            </div>
          </div>
          ${this.renderStepperPaneFooterHtml('tab-screenshots', docProfileKey)}
        </div>

        <!-- TAB 5: GOVERNANCE & APPROVALS -->
        <div class="tab-pane ${activeTab === 'tab-governance' ? 'active' : ''}" id="tab-governance">
          ${this.renderTabAddonsBarHtml('tab-governance', '5. Versions & Approvals', doc)}
          
          <div class="grid-cols-2">
            ${this.isAddonActive(doc, 'version_snapshotting') ? `
              <div class="card addon-section-card" id="addon-card-version_snapshotting">
                <div class="card-header" style="justify-content: space-between; align-items: center; background: var(--surface-alt); padding: 12px 20px;">
                  <span class="card-title">Document Revision History</span>
                  <div style="display: flex; gap: 8px; align-items: center;">
                    <button class="btn btn-outline btn-sm" id="btn-add-version-snapshot">Create Version Snapshot</button>
                    <button type="button" class="btn-remove-addon-card" data-tab="tab-governance" data-addon-id="version_snapshotting" title="Remove and return to Addons Wheel"><span>🎡</span> Remove</button>
                  </div>
                </div>
                <div class="card-body" id="container-doc-version-history">
                  ${(doc.versionHistory || []).map(v => `
                    <div style="border-left: 3px solid var(--secondary-color); padding-left: 12px; margin-bottom: 16px;">
                      <div style="display: flex; justify-content: space-between;">
                        <strong>Version ${v.version}</strong>
                        <span style="font-size: 11px; color: var(--text-muted);">${new Date(v.createdAt).toLocaleDateString()} by ${this.escapeHtml(v.author || 'Author')}</span>
                      </div>
                      <div style="font-size: 13px; margin-top: 4px;">${this.escapeHtml(v.summary || 'No summary entered.')}</div>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : `
              <div class="card" style="border: 2px dashed var(--surface-border); background: var(--surface); text-align: center; padding: 24px;">
                <div style="font-size: 28px; margin-bottom: 8px;">📌</div>
                <div style="font-weight: 600; font-size: 14px; margin-bottom: 4px;">Revision History Addon Available</div>
                <div style="font-size: 12px; color: var(--text-muted); margin-bottom: 12px;">Track immutable version snapshots and author changelog summaries.</div>
                <button type="button" class="btn btn-outline btn-sm btn-addons-wheel-trigger" data-tab="tab-governance">
                  <span class="wheel-icon-spin">🎡</span> Open Addons Wheel
                </button>
              </div>
            `}

            ${this.isAddonActive(doc, 'formal_signoffs') ? `
              <div class="card addon-section-card" id="addon-card-formal_signoffs">
                <div class="card-header" style="justify-content: space-between; align-items: center; background: var(--surface-alt); padding: 12px 20px;">
                  <span class="card-title">Governance Sign-Offs</span>
                  <div style="display: flex; gap: 8px; align-items: center;">
                    <button class="btn btn-primary btn-sm" id="btn-add-approval-record">✅ Record Sign-Off</button>
                    <button type="button" class="btn-remove-addon-card" data-tab="tab-governance" data-addon-id="formal_signoffs" title="Remove and return to Addons Wheel"><span>🎡</span> Remove</button>
                  </div>
                </div>
                <div class="card-body" id="container-doc-approvals">
                  ${(doc.approvals || []).length === 0 ? '<div style="color: var(--text-muted);">No formal sign-offs recorded yet.</div>' : (doc.approvals || []).map(app => `
                    <div style="background: var(--surface-alt); padding: 12px; border-radius: var(--border-radius-sm); margin-bottom: 12px; border: 1px solid var(--surface-border);">
                      <div style="display: flex; justify-content: space-between;">
                        <strong>${this.escapeHtml(app.reviewer || 'Reviewer')}</strong>
                        <span class="badge ${app.status === 'Approved' ? 'badge-passed' : 'badge-status-in-review'}">${app.status}</span>
                      </div>
                      <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">${new Date(app.timestamp).toLocaleString()}</div>
                      <div style="font-size: 13px; margin-top: 6px;">${this.escapeHtml(app.comments || '')}</div>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : `
              <div class="card" style="border: 2px dashed var(--surface-border); background: var(--surface); text-align: center; padding: 24px;">
                <div style="font-size: 28px; margin-bottom: 8px;">✅</div>
                <div style="font-weight: 600; font-size: 14px; margin-bottom: 4px;">Formal Sign-Offs Addon Available</div>
                <div style="font-size: 12px; color: var(--text-muted); margin-bottom: 12px;">Capture multi-stakeholder peer reviews, audit approvals, and sign-offs.</div>
                <button type="button" class="btn btn-outline btn-sm btn-addons-wheel-trigger" data-tab="tab-governance">
                  <span class="wheel-icon-spin">🎡</span> Open Addons Wheel
                </button>
              </div>
            `}
          </div>
          ${this.renderStepperPaneFooterHtml('tab-governance', docProfileKey)}
        </div>

        <!-- TAB 9: NOTES (LAST SECTION) -->
        <div class="tab-pane ${activeTab === 'tab-notes' ? 'active' : ''}" id="tab-notes">
          <div class="card notes-editor-card">
            <div class="card-header" style="justify-content: space-between; align-items: center; background: var(--surface-alt); padding: 12px 20px;">
              <div style="display: flex; align-items: center; gap: 10px;">
                <span style="font-size: 20px;">📝</span>
                <div>
                  <span class="card-title" style="font-size: 15px; font-weight: 700; margin: 0;">9. Documentation Notes</span>
                  <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">
                    Rich text editor for operational guidelines, handover instructions, technical caveats, and unstructured notes
                  </div>
                </div>
              </div>
              <div style="display: flex; align-items: center; gap: 8px;">
                <span class="badge badge-info" id="notes-badge-status" style="font-size: 11px;">Drafting</span>
                <button type="button" class="btn btn-outline btn-sm" id="btn-notes-clear-all" title="Clear all editor notes" style="color: var(--text-muted);">
                  <span>🗑️</span> Clear
                </button>
              </div>
            </div>

            <div class="card-body" style="padding: 20px;">
              <div class="notes-editor-wrapper">
                <!-- Rich Text Toolbar -->
                <div class="notes-editor-toolbar" id="notes-editor-toolbar">
                  <!-- Group 1: Block Style / Heading Dropdown -->
                  <div class="notes-toolbar-group">
                    <select class="notes-tool-select" id="notes-format-block-select" title="Text Style & Headings">
                      <option value="p">Paragraph (Normal)</option>
                      <option value="h1">Heading 1</option>
                      <option value="h2">Heading 2</option>
                      <option value="h3">Heading 3</option>
                      <option value="blockquote">Quote Block</option>
                      <option value="pre">Code Block</option>
                    </select>
                  </div>

                  <!-- Group 2: Inline Styles -->
                  <div class="notes-toolbar-group">
                    <button type="button" class="notes-tool-btn" data-command="bold" title="Bold (Ctrl+B)">
                      <strong>B</strong>
                    </button>
                    <button type="button" class="notes-tool-btn" data-command="italic" title="Italic (Ctrl+I)">
                      <em>I</em>
                    </button>
                    <button type="button" class="notes-tool-btn" data-command="underline" title="Underline (Ctrl+U)">
                      <u>U</u>
                    </button>
                    <button type="button" class="notes-tool-btn" data-command="strikeThrough" title="Strikethrough">
                      <s>S</s>
                    </button>
                    <button type="button" class="notes-tool-btn" id="btn-notes-inline-code" title="Inline Code">
                      <code>&lt;&gt;</code>
                    </button>
                  </div>

                  <!-- Group 3: Colors -->
                  <div class="notes-toolbar-group">
                    <label class="notes-tool-btn notes-color-input-wrapper" title="Text Color">
                      <span style="font-weight: 700; color: #1F4E79;">A</span>
                      <input type="color" id="notes-input-fore-color" value="#1F4E79">
                    </label>
                    <label class="notes-tool-btn notes-color-input-wrapper" title="Highlight Color">
                      <span style="background: #fef08a; padding: 0 4px; border-radius: 2px; font-weight: 700;">H</span>
                      <input type="color" id="notes-input-bg-color" value="#fef08a">
                    </label>
                  </div>

                  <!-- Group 4: Text Alignment -->
                  <div class="notes-toolbar-group">
                    <button type="button" class="notes-tool-btn" data-command="justifyLeft" title="Align Left">
                      <span>⬅️</span>
                    </button>
                    <button type="button" class="notes-tool-btn" data-command="justifyCenter" title="Align Center">
                      <span>↔️</span>
                    </button>
                    <button type="button" class="notes-tool-btn" data-command="justifyRight" title="Align Right">
                      <span>➡️</span>
                    </button>
                  </div>

                  <!-- Group 5: Lists & Indent -->
                  <div class="notes-toolbar-group">
                    <button type="button" class="notes-tool-btn" data-command="insertUnorderedList" title="Bullet List">
                      <span>•≡</span>
                    </button>
                    <button type="button" class="notes-tool-btn" data-command="insertOrderedList" title="Numbered List">
                      <span>1≡</span>
                    </button>
                    <button type="button" class="notes-tool-btn" data-command="outdent" title="Decrease Indent">
                      <span>⇤</span>
                    </button>
                    <button type="button" class="notes-tool-btn" data-command="indent" title="Increase Indent">
                      <span>⇥</span>
                    </button>
                  </div>

                  <!-- Group 6: Rich Elements (Table, Link, Divider) -->
                  <div class="notes-toolbar-group">
                    <button type="button" class="notes-tool-btn" id="btn-notes-insert-table" title="Insert Table (3x3)">
                      <span>⊞ Table</span>
                    </button>
                    <button type="button" class="notes-tool-btn" id="btn-notes-insert-link" title="Insert Web / Docs Link">
                      <span>🔗 Link</span>
                    </button>
                    <button type="button" class="notes-tool-btn" data-command="insertHorizontalRule" title="Insert Horizontal Rule / Divider">
                      <span>―</span>
                    </button>
                  </div>

                  <!-- Group 7: Callouts -->
                  <div class="notes-toolbar-group">
                    <select class="notes-tool-select" id="notes-callout-select" title="Insert Alert / Callout Box">
                      <option value="">+ Callout Box...</option>
                      <option value="info">ℹ️ Info Callout</option>
                      <option value="warning">⚠️ Warning Callout</option>
                      <option value="success">✅ Success Callout</option>
                      <option value="danger">🔥 Critical Alert</option>
                    </select>
                  </div>

                  <!-- Group 8: Clear & History -->
                  <div class="notes-toolbar-group">
                    <button type="button" class="notes-tool-btn" data-command="removeFormat" title="Clear Formatting">
                      <span>Tx</span>
                    </button>
                    <button type="button" class="notes-tool-btn" data-command="undo" title="Undo (Ctrl+Z)">
                      <span>↶</span>
                    </button>
                    <button type="button" class="notes-tool-btn" data-command="redo" title="Redo (Ctrl+Y)">
                      <span>↷</span>
                    </button>
                  </div>
                </div>

                <!-- Rich Text Editable Container -->
                <div id="doc-notes-editor" 
                     class="notes-content-editable" 
                     contenteditable="true" 
                     role="textbox"
                     aria-multiline="true"
                     data-placeholder="Enter technical notes, implementation guidelines, domain context, data pipeline quirks, or operational observations here..."></div>

                <!-- Footer with Stats & Quick Starter Templates -->
                <div class="notes-editor-footer">
                  <div style="display: flex; gap: 14px; align-items: center;">
                    <span class="notes-stat-pill" id="notes-word-count">📊 0 words</span>
                    <span class="notes-stat-pill" id="notes-char-count">🔤 0 characters</span>
                  </div>

                  <div class="notes-templates-bar">
                    <span style="font-weight: 600; font-size: 11px;">Insert Starter:</span>
                    <button type="button" class="btn-note-template" data-tpl="handover">📋 Handover Runbook</button>
                    <button type="button" class="btn-note-template" data-tpl="caveats">⚠️ Pipeline Caveats</button>
                    <button type="button" class="btn-note-template" data-tpl="rca">🔍 Root Cause Analysis</button>
                    <button type="button" class="btn-note-template" data-tpl="audit">🛡️ Audit Observations</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
          ${this.renderStepperPaneFooterHtml('tab-notes', docProfileKey)}
        </div>
      </main>
      <aside class="studio-split-preview-pane" id="studio-split-preview-pane" aria-label="Live Document Preview"></aside>
    </div>
  `;

      // Stepper Rail Step Clicking
      container.querySelectorAll('.stepper-step-item').forEach(item => {
        item.addEventListener('click', (e) => {
          const tabKey = item.dataset.tab;
          if (tabKey) {
            this.switchEditorTab(tabKey);
          }
        });
      });

      // Stepper Pane Footer Previous / Next Navigation
      container.querySelectorAll('.btn-stepper-nav-step').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const targetTab = btn.dataset.targetTab || btn.dataset.tab;
          if (targetTab) {
            this.switchEditorTab(targetTab);
          }
        });
      });

      // Stepper Pane Finish & Save Button
      container.querySelectorAll('#btn-stepper-finish-save').forEach(btn => {
        btn.addEventListener('click', () => {
          this.syncDocFromForm();
          const saveBtn = document.getElementById('editor-btn-save');
          if (saveBtn) {
            saveBtn.click();
          } else {
            this.saveCurrentDocument();
          }
        });
      });

      // Stepper Rail Collapse / Expand Toggle
      const collapseBtn = document.getElementById('btn-collapse-stepper-rail');
      if (collapseBtn) {
        collapseBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const layout = document.getElementById('editor-workspace-layout');
          const rail = document.getElementById('editor-stepper-rail');
          if (layout && rail) {
            const willCollapse = !rail.classList.contains('collapsed');
            rail.classList.toggle('collapsed', willCollapse);
            layout.classList.toggle('stepper-collapsed', willCollapse);
            collapseBtn.title = willCollapse ? 'Expand Stepper Rail' : 'Collapse Stepper Rail';
            localStorage.setItem('dqd_editor_stepper_collapsed', willCollapse ? 'true' : 'false');
          }
        });
      }

      // Attach Legacy / Standalone Tab Buttons
      container.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const tabKey = btn.dataset.tab;
          if (tabKey) {
            this.switchEditorTab(tabKey);
          }
        });
      });

      // Live updates to stepper completion state & split preview on form inputs
      container.addEventListener('change', () => {
        this.syncDocFromForm();
        this.updateStepperRailState();
        this.scheduleLiveSplitPreviewRefresh?.();
      });
      container.addEventListener('input', () => {
        this.scheduleLiveSplitPreviewRefresh?.();
      });

      // Pro Studio Features hooks (#1, #2, #3, #5, #6, #8, #9)
      this.refreshLineageGraphCard?.(container);
      if (this._editorSplitPreview) this.refreshLiveSplitPreview?.();
      document.getElementById('btn-pull-tables-from-sql')?.addEventListener('click', () => {
        this.syncSqlTablesToDataSources?.(this.currentDoc);
      });
      document.getElementById('btn-src-table-impact')?.addEventListener('click', () => {
        this.openTableImpactModal?.('');
      });
      document.getElementById('btn-extract-sql-to-sources')?.addEventListener('click', () => {
        this.syncSqlTablesToDataSources?.(this.currentDoc);
      });
      document.getElementById('btn-open-sql-diff')?.addEventListener('click', () => {
        this.openSqlDiffModal?.(0);
      });

      // SQL Queries Management
      this.bindEditorSqlQueries();

      // Notes Rich Text Editor (Section 9 - Last Section)
      this.bindNotesEditor(container);

      // Data Source Tables Auto-Detection (Catalog.Schema.Table)
      this.bindDataSourceTableParser(container);

      // Unified Modular Studio (Blocks bar, presets, PDF import & embedded Breakdown workspace)
      if (typeof this.bindUnifiedBreakdownTabEvents === 'function') {
        this.bindUnifiedBreakdownTabEvents(container);
      }

      // Action bar dropdowns
      container.querySelectorAll('.editor-dropdown').forEach(dd => {
        const toggleBtn = dd.querySelector('.dropdown-toggle');
        if (toggleBtn) {
          toggleBtn.addEventListener('click', (e) => {
            this.toggleEditorDropdown(dd, e);
          });
        }
      });

      // Auto-close dropdown when any item inside is clicked
      container.querySelectorAll('.editor-dropdown .dropdown-item').forEach(item => {
        item.addEventListener('click', () => {
          this.closeAllEditorDropdowns();
        });
      });

      // Action bar buttons
      document.getElementById('editor-btn-save').addEventListener('click', () => this.saveCurrentDocument());
      document.getElementById('editor-btn-cancel').addEventListener('click', () => this.navigateTo('documents'));
      document.getElementById('editor-btn-delete')?.addEventListener('click', async () => {
        const docId = (this.currentDoc && (this.currentDoc.id || this.currentDoc._originalId));
        if (docId) {
          await this.deleteDocument(docId);
        }
      });
      document.getElementById('editor-btn-pin-doc')?.addEventListener('click', async (e) => {
        if (!this.currentDoc) return;
        const isPinned = await this.toggleDocumentPin?.(this.currentDoc.id);
        e.currentTarget.textContent = isPinned ? '★' : '☆';
        e.currentTarget.classList.toggle('active', Boolean(isPinned));
      });
      document.getElementById('editor-btn-present-mode')?.addEventListener('click', () => {
        this.syncDocFromForm();
        this.openPresentationMode?.(this.currentDoc);
      });
      document.getElementById('editor-btn-pdf-theme')?.addEventListener('click', () => {
        this.openPdfThemeStudioModal?.();
      });
      document.getElementById('editor-btn-save-as-template')?.addEventListener('click', () => {
        this.syncDocFromForm();
        this.openSaveAsTemplateModal?.(this.currentDoc);
      });
      document.getElementById('editor-btn-export-pack')?.addEventListener('click', () => {
        this.syncDocFromForm();
        this.openSmartExportPackModal?.(this.currentDoc);
      });
      document.getElementById('editor-btn-split-preview')?.addEventListener('click', () => {
        this.syncDocFromForm();
        this.toggleEditorSplitPreview?.();
      });
      document.getElementById('editor-btn-share-markdown')?.addEventListener('click', () => {
        this.syncDocFromForm();
        this.showShareMarkdownModal(this.currentDoc);
      });
      document.getElementById('editor-btn-clone').addEventListener('click', () => {
        this.syncDocFromForm();
        if (this.currentDoc.id) this.showCloneModal(this.currentDoc.id);
      });
      document.getElementById('editor-btn-snapshot').addEventListener('click', () => this.promptCreateVersionSnapshot());
      (document.getElementById('editor-btn-dldoc-only') || document.getElementById('editor-btn-export-dldoc') || document.getElementById('editor-btn-export-dqdoc'))?.addEventListener('click', () => {
        this.generateDldocOnly(this.currentDoc);
      });

      document.getElementById('editor-btn-preview-pdf')?.addEventListener('click', () => {
        this.syncDocFromForm();
        if (typeof this.previewDocumentPdf === 'function') this.previewDocumentPdf(this.currentDoc);
        else this.generatePdfReport(this.currentDoc);
      });

      document.getElementById('editor-btn-compare-doc')?.addEventListener('click', () => {
        this.syncDocFromForm();
        if (typeof this.openDocumentCompareModal === 'function') this.openDocumentCompareModal(this.currentDoc);
      });

      document.getElementById('editor-btn-pdf-only')?.addEventListener('click', () => {
        this.syncDocFromForm();
        this.generatePdfReport(this.currentDoc);
      });

      document.getElementById('editor-btn-pdf')?.addEventListener('click', () => {
        this.syncDocFromForm();
        this.generateDocumentDualFiles(this.currentDoc);
      });

      // Discipline Workspace / Team Profile Change
      document.getElementById('doc-input-team-profile')?.addEventListener('change', (e) => {
        const newProfileKey = e.target.value;
        this.syncDocFromForm();
        this.currentDoc.teamProfile = newProfileKey;
        const newProfile = (this.config && this.config.teamProfiles && this.config.teamProfiles[newProfileKey]);
        if (newProfile) {
          if (newProfile.subtypes && newProfile.subtypes[0]) {
            this.currentDoc.validationType = newProfile.subtypes[0].name;
          }
          if (newProfile.documentTypes && newProfile.documentTypes[0]) {
            this.currentDoc.documentType = newProfile.documentTypes[0];
          }
        }
        this.renderEditor(container, { activeTab: 'tab-meta' });
      });

      // Validation Type Card Selection
      container.querySelectorAll('.val-type-card').forEach(card => {
        card.addEventListener('click', () => {
          this.syncDocFromForm();
          const selectedType = card.dataset.type;
          doc.validationType = selectedType;
          container.querySelectorAll('.val-type-card').forEach(c => c.classList.remove('active'));
          card.classList.add('active');

          const badgeActive = document.getElementById('badge-doc-active-type');
          if (badgeActive) badgeActive.textContent = selectedType;
          const lblDyn = document.getElementById('lbl-dyn-val-type');
          if (lblDyn) lblDyn.textContent = selectedType;

          // Update recommended dynamic input pills
          const pillsBox = document.getElementById('suggested-pills-container');
          if (pillsBox) {
            const suggestions = this.getSuggestedInputsForType(selectedType);
            pillsBox.innerHTML = `<span style="font-size: 11px; font-weight: 700; color: var(--text-muted); margin-right: 6px;">RECOMMENDED INPUTS:</span>` +
              suggestions.map(s => `<button type="button" class="dynamic-field-pill btn-quick-add-field" data-name="${this.escapeHtml(s)}">+ ${this.escapeHtml(s)}</button>`).join(' ');
            
            pillsBox.querySelectorAll('.btn-quick-add-field').forEach(b => {
              b.onclick = () => addDynamicField(b.dataset.name);
            });
          }

          // Composite models & tables remain controlled by Addons Wheel
        });
      });

      // Multi-User Chips management
      const chipsBox = document.getElementById('doc-user-chips-box');

      const focusUserInput = () => {
        const doFocus = () => {
          const inp = document.getElementById('doc-input-new-user');
          if (inp) {
            inp.focus();
            const len = inp.value.length;
            try { inp.setSelectionRange(len, len); } catch (e) {}
          }
        };
        doFocus();
        setTimeout(doFocus, 25);
      };

      const addUserChip = (username) => {
        const u = (username || '').trim();
        if (!u) {
          const inp = document.getElementById('doc-input-new-user');
          if (inp) inp.value = '';
          focusUserInput();
          return;
        }
        if (!Array.isArray(doc.usernames)) doc.usernames = [];
        const parts = u.split(/[,;\n]+/).map(p => p.trim()).filter(Boolean);
        let addedAny = false;
        parts.forEach(name => {
          if (name && !doc.usernames.includes(name)) {
            doc.usernames.push(name);
            if (!doc.owner) doc.owner = name;
            addedAny = true;
          }
        });
        if (addedAny) {
          this.learnUniqueValuesFromDoc(doc);
        }
        renderUserChips(true);
      };

      const renderUserChips = (autoFocus = false) => {
        if (!chipsBox) return;
        const chipsHtml = (doc.usernames || []).map(u => `
          <span class="user-chip">
            <span>${this.escapeHtml(u)}</span>
            <button type="button" class="user-chip-remove" data-user="${this.escapeHtml(u)}">&times;</button>
          </span>
        `).join('') + `
          <input type="text" class="user-chips-input" id="doc-input-new-user" list="dl-usernames" placeholder="Type username & hit Enter/comma...">
          <button type="button" class="btn btn-outline btn-sm" id="btn-add-doc-user" style="padding: 2px 8px; font-size: 11px;">+ Add</button>
        `;
        chipsBox.innerHTML = chipsHtml;
        bindUserChipsEvents();
        if (autoFocus) {
          focusUserInput();
        }
      };

      const bindUserChipsEvents = () => {
        if (!chipsBox) return;
        chipsBox.querySelectorAll('.user-chip-remove').forEach(b => {
          b.onclick = (e) => {
            e.stopPropagation();
            const uToRemove = e.currentTarget.dataset.user;
            doc.usernames = (doc.usernames || []).filter(u => u !== uToRemove);
            renderUserChips(true);
          };
        });
        const inp = document.getElementById('doc-input-new-user');
        const btn = document.getElementById('btn-add-doc-user');
        if (inp) {
          inp.onkeydown = (e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              addUserChip(inp.value.replace(/,/g, ''));
            }
          };
        }
        if (btn) {
          btn.onmousedown = (e) => {
            // Prevent button from stealing focus from the input
            e.preventDefault();
          };
          btn.onclick = (e) => {
            e.preventDefault();
            const currentInp = document.getElementById('doc-input-new-user');
            addUserChip(currentInp ? currentInp.value : '');
            focusUserInput();
          };
        }
        chipsBox.onclick = (e) => {
          if (e.target === chipsBox) {
            focusUserInput();
          }
        };
      };
      bindUserChipsEvents();

      // Dynamic Fields Management
      const dynFieldsContainer = document.getElementById('container-dynamic-fields');
      const searchAddFieldInput = document.getElementById('txt-search-add-field');
      const btnAddDynamicField = document.getElementById('btn-add-dynamic-field');

      const addDynamicField = (label) => {
        const lbl = (label || '').trim();
        if (!lbl) return;
        if (!Array.isArray(doc.dynamicInputs)) doc.dynamicInputs = [];
        const fId = 'f-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
        doc.dynamicInputs.push({ id: fId, label: lbl, value: '' });
        renderDynamicFields();
        if (searchAddFieldInput) searchAddFieldInput.value = '';
      };

      const renderDynamicFields = () => {
        if (!dynFieldsContainer) return;
        if (!doc.dynamicInputs || doc.dynamicInputs.length === 0) {
          dynFieldsContainer.innerHTML = `<div id="empty-dynamic-fields-note" style="font-size: 12px; color: var(--text-muted); font-style: italic; text-align: center; padding: 10px;">No dynamic inputs added yet. Click any recommended input above or type a custom field name to add.</div>`;
          return;
        }
        dynFieldsContainer.innerHTML = doc.dynamicInputs.map((f, idx) => `
          <div class="dynamic-field-card" data-id="${f.id || `f-${idx}`}">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
              <strong class="dynamic-field-label" style="font-size: 12px; color: var(--text-color);">${this.escapeHtml(f.label || 'Field')}</strong>
              <button type="button" class="btn btn-outline btn-sm btn-remove-dynamic-field" data-id="${f.id || `f-${idx}`}" style="color: #ef4444; padding: 1px 6px; font-size: 11px;" title="Remove field">&times;</button>
            </div>
            <input type="text" class="form-control form-control-sm dynamic-field-input" value="${this.escapeHtml(f.value || '')}" placeholder="Enter ${this.escapeHtml(f.label)}...">
          </div>
        `).join('');
        bindDynamicFieldsEvents();
      };

      const bindDynamicFieldsEvents = () => {
        if (!dynFieldsContainer) return;
        dynFieldsContainer.querySelectorAll('.btn-remove-dynamic-field').forEach(b => {
          b.onclick = (e) => {
            const fId = e.currentTarget.dataset.id;
            doc.dynamicInputs = (doc.dynamicInputs || []).filter(f => f.id !== fId);
            renderDynamicFields();
          };
        });
      };
      bindDynamicFieldsEvents();

      if (btnAddDynamicField && searchAddFieldInput) {
        btnAddDynamicField.onclick = () => addDynamicField(searchAddFieldInput.value);
        searchAddFieldInput.onkeydown = (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            addDynamicField(searchAddFieldInput.value);
          }
        };
      }

      container.querySelectorAll('.btn-quick-add-field').forEach(b => {
        b.onclick = () => addDynamicField(b.dataset.name);
      });

      // Validated Models Management
      const modelsContainer = document.getElementById('container-validated-models');
      const btnAddValModel = document.getElementById('btn-add-validated-model');

      const renderValModels = () => {
        if (!modelsContainer) return;
        if (!doc.validatedModels || doc.validatedModels.length === 0) {
          modelsContainer.innerHTML = `<div style="font-size: 12px; color: var(--text-muted); font-style: italic; text-align: center; padding: 10px;">No multiple models added yet. Click "+ Add Validated Model" to audit multiple models in this single document.</div>`;
          return;
        }
        modelsContainer.innerHTML = doc.validatedModels.map((m, mIdx) => `
          <div class="card val-model-card" data-idx="${mIdx}" style="margin-bottom: 10px; padding: 12px; border: 1px solid var(--surface-border);">
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <strong>Model #${mIdx + 1}</strong>
              <button type="button" class="btn btn-outline btn-sm btn-delete-val-model" data-idx="${mIdx}" style="color: #ef4444; padding: 1px 6px;">&times; Remove</button>
            </div>
            <div class="grid-cols-3">
              <div>
                <label class="form-label" style="font-size: 11px;">Model Name</label>
                <input type="text" class="form-control form-control-sm val-model-name" value="${this.escapeHtml(m.modelName || '')}" placeholder="e.g. stg_orders / fct_monthly_sales">
              </div>
              <div>
                <label class="form-label" style="font-size: 11px;">Primary Key / Grain</label>
                <input type="text" class="form-control form-control-sm val-model-grain" value="${this.escapeHtml(m.grain || '')}" placeholder="e.g. order_id, line_item_id">
              </div>
              <div>
                <label class="form-label" style="font-size: 11px;">Materialization</label>
                <select class="form-control form-control-sm val-model-mat">
                  <option value="Table" ${m.materialization === 'Table' ? 'selected' : ''}>Table</option>
                  <option value="View" ${m.materialization === 'View' ? 'selected' : ''}>View</option>
                  <option value="Incremental" ${m.materialization === 'Incremental' ? 'selected' : ''}>Incremental</option>
                  <option value="Ephemeral" ${m.materialization === 'Ephemeral' ? 'selected' : ''}>Ephemeral</option>
                </select>
              </div>
            </div>
            <div style="margin-top: 8px;">
              <label class="form-label" style="font-size: 11px;">Lineage & Upstream Sources</label>
              <input type="text" class="form-control form-control-sm val-model-sources" value="${this.escapeHtml(m.upstreamSources || '')}" placeholder="e.g. source('raw', 'orders'), ref('stg_customers')">
            </div>
          </div>
        `).join('');
        bindValModelsEvents();
      };

      const bindValModelsEvents = () => {
        if (!modelsContainer) return;
        modelsContainer.querySelectorAll('.btn-delete-val-model').forEach(b => {
          b.onclick = (e) => {
            const idx = parseInt(e.currentTarget.dataset.idx, 10);
            if (doc.validatedModels) {
              doc.validatedModels.splice(idx, 1);
              renderValModels();
            }
          };
        });
      };
      bindValModelsEvents();

      if (btnAddValModel) {
        btnAddValModel.onclick = () => {
          this.syncDocFromForm();
          if (!Array.isArray(doc.validatedModels)) doc.validatedModels = [];
          doc.validatedModels.push({
            id: 'M-' + (doc.validatedModels.length + 1),
            modelName: '',
            upstreamSources: '',
            grain: '',
            materialization: 'Table',
            notes: ''
          });
          renderValModels();
        };
      }

      // Validated Tables Management
      const tablesContainer = document.getElementById('container-validated-tables');
      const btnAddValTable = document.getElementById('btn-add-validated-table');

      const renderValTables = () => {
        if (!tablesContainer) return;
        if (!doc.validatedTables || doc.validatedTables.length === 0) {
          tablesContainer.innerHTML = `<div style="font-size: 12px; color: var(--text-muted); font-style: italic; text-align: center; padding: 10px;">No multiple tables added yet. Click "+ Add Validated Table" to validate multiple tables in this document.</div>`;
          return;
        }
        tablesContainer.innerHTML = doc.validatedTables.map((t, tIdx) => `
          <div class="card val-table-card" data-idx="${tIdx}" style="margin-bottom: 10px; padding: 12px; border: 1px solid var(--surface-border);">
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <strong>Physical Table #${tIdx + 1}</strong>
              <button type="button" class="btn btn-outline btn-sm btn-delete-val-table" data-idx="${tIdx}" style="color: #ef4444; padding: 1px 6px;">&times; Remove</button>
            </div>
            <div class="grid-cols-3">
              <div>
                <label class="form-label" style="font-size: 11px;">Table / View Name</label>
                <input type="text" class="form-control form-control-sm val-table-name" value="${this.escapeHtml(t.tableName || '')}" placeholder="e.g. prod_dwh.fact_transactions">
              </div>
              <div>
                <label class="form-label" style="font-size: 11px;">Catalog & Schema</label>
                <input type="text" class="form-control form-control-sm val-table-schema" value="${this.escapeHtml(t.schema || '')}" placeholder="e.g. iceberg_prod.finance">
              </div>
              <div>
                <label class="form-label" style="font-size: 11px;">Storage Format</label>
                <select class="form-control form-control-sm val-table-format">
                  <option value="Parquet" ${t.storageFormat === 'Parquet' ? 'selected' : ''}>Parquet</option>
                  <option value="Iceberg" ${t.storageFormat === 'Iceberg' ? 'selected' : ''}>Iceberg</option>
                  <option value="Delta Lake" ${t.storageFormat === 'Delta Lake' ? 'selected' : ''}>Delta Lake</option>
                  <option value="ORC" ${t.storageFormat === 'ORC' ? 'selected' : ''}>ORC</option>
                  <option value="CSV / Text" ${t.storageFormat === 'CSV / Text' ? 'selected' : ''}>CSV / Text</option>
                </select>
              </div>
            </div>
            <div class="grid-cols-2" style="margin-top: 8px;">
              <div>
                <label class="form-label" style="font-size: 11px;">Partitioning & Cluster Keys</label>
                <input type="text" class="form-control form-control-sm val-table-partitions" value="${this.escapeHtml(t.partitionKeys || '')}" placeholder="e.g. partition by day(event_date), cluster by country">
              </div>
              <div>
                <label class="form-label" style="font-size: 11px;">Volume / Row Count</label>
                <input type="text" class="form-control form-control-sm val-table-volume" value="${this.escapeHtml(t.volume || '')}" placeholder="e.g. ~45,000,000 rows (daily +200k)">
              </div>
            </div>
          </div>
        `).join('');
        bindValTablesEvents();
      };

      const bindValTablesEvents = () => {
        if (!tablesContainer) return;
        tablesContainer.querySelectorAll('.btn-delete-val-table').forEach(b => {
          b.onclick = (e) => {
            const idx = parseInt(e.currentTarget.dataset.idx, 10);
            if (doc.validatedTables) {
              doc.validatedTables.splice(idx, 1);
              renderValTables();
            }
          };
        });
      };
      bindValTablesEvents();

      if (btnAddValTable) {
        btnAddValTable.onclick = () => {
          this.syncDocFromForm();
          if (!Array.isArray(doc.validatedTables)) doc.validatedTables = [];
          doc.validatedTables.push({
            id: 'T-' + (doc.validatedTables.length + 1),
            tableName: '',
            catalog: '',
            schema: '',
            storageFormat: 'Parquet',
            partitionKeys: '',
            volume: '',
            notes: ''
          });
          renderValTables();
        };
      }

      // Screenshots events
      this.bindScreenshotEvents();

      // Real-time synchronization of inline Document ID
      const idHeader = document.getElementById('doc-input-id');
      const idMeta = document.getElementById('doc-input-id-meta');
      if (idHeader) {
        idHeader.addEventListener('input', (e) => {
          const val = e.target.value.trim();
          if (this.currentDoc) this.currentDoc.id = val;
          if (idMeta && idMeta.value !== e.target.value) {
            idMeta.value = e.target.value;
          }
        });
        idHeader.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            idHeader.blur();
          }
        });
      }
      if (idMeta) {
        idMeta.addEventListener('input', (e) => {
          const val = e.target.value.trim();
          if (this.currentDoc) this.currentDoc.id = val;
          if (idHeader && idHeader.value !== e.target.value) {
            idHeader.value = e.target.value;
          }
        });
      }

      // Governance Buttons
      document.getElementById('btn-add-version-snapshot')?.addEventListener('click', () => {
        this.syncDocFromForm();
        this.promptCreateVersionSnapshot();
      });
      document.getElementById('btn-add-approval-record')?.addEventListener('click', () => {
        this.syncDocFromForm();
        this.showApprovalModal();
      });

      // Addons Wheel trigger buttons (header bar in each tab & empty state cards)
      container.querySelectorAll('.btn-addons-wheel-trigger').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          const tabKey = btn.dataset.tab;
          if (tabKey) {
            this.showAddonsWheelModal(tabKey);
          }
        });
      });

      // Remove addon section buttons (cards header)
      container.querySelectorAll('.btn-remove-addon-card').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const tabKey = btn.dataset.tab;
          const addonId = btn.dataset.addonId;
          const card = btn.closest('.addon-section-card') || btn.closest('.card');
          if (card) {
            card.classList.add('addon-section-exit');
            setTimeout(() => {
              this.toggleAddonSection(tabKey, addonId, false);
            }, 250);
          } else {
            this.toggleAddonSection(tabKey, addonId, false);
          }
        });
      });
    },

    // Synchronize form values to this.currentDoc
    syncDocFromForm() {
      if (!this.currentDoc) return;
      const doc = this.currentDoc;

      const idVal = (document.getElementById('doc-input-id')?.value || document.getElementById('doc-input-id-meta')?.value || '').trim();
      if (idVal) {
        doc.id = idVal;
      }

      // Validation Type & Team & Users & Team Profile
      const teamProfileSelectEl = document.getElementById('doc-input-team-profile');
      if (teamProfileSelectEl && teamProfileSelectEl.value) {
        doc.teamProfile = teamProfileSelectEl.value;
      } else if (!doc.teamProfile) {
        doc.teamProfile = this.getActiveProfileKey();
      }

      // Discipline Technical Specification Attributes
      doc.teamAttributes = doc.teamAttributes || {};
      const teamAttrInputs = document.querySelectorAll('.team-profile-attr-input');
      teamAttrInputs.forEach(input => {
        const key = input.dataset.attrKey;
        if (key) {
          doc.teamAttributes[key] = input.value.trim();
        }
      });

      const activeTypeCard = document.querySelector('.val-type-card.active');
      if (activeTypeCard) doc.validationType = activeTypeCard.dataset.type;
      doc.team = (document.getElementById('doc-input-team')?.value || '').trim();
      if (!Array.isArray(doc.usernames)) doc.usernames = [];
      if (doc.usernames.length > 0 && !doc.owner) doc.owner = doc.usernames[0];

      // Dynamic Inputs
      const dynamicCards = document.querySelectorAll('.dynamic-field-card');
      if (dynamicCards.length > 0) {
        doc.dynamicInputs = [];
        dynamicCards.forEach((card, idx) => {
          const id = card.dataset.id || `f-${idx}`;
          const label = card.querySelector('.dynamic-field-label')?.textContent || '';
          const value = card.querySelector('.dynamic-field-input')?.value || '';
          doc.dynamicInputs.push({ id, label, value });
        });
      }

      // Validated Models
      const modelCards = document.querySelectorAll('.val-model-card');
      if (modelCards.length > 0) {
        doc.validatedModels = [];
        modelCards.forEach((card, idx) => {
          doc.validatedModels.push({
            id: `M-${idx + 1}`,
            modelName: card.querySelector('.val-model-name')?.value || '',
            upstreamSources: card.querySelector('.val-model-sources')?.value || '',
            grain: card.querySelector('.val-model-grain')?.value || '',
            materialization: card.querySelector('.val-model-mat')?.value || 'Table',
            notes: ''
          });
        });
      }

      // Validated Tables
      const tableCards = document.querySelectorAll('.val-table-card');
      if (tableCards.length > 0) {
        doc.validatedTables = [];
        tableCards.forEach((card, idx) => {
          doc.validatedTables.push({
            id: `T-${idx + 1}`,
            tableName: card.querySelector('.val-table-name')?.value || '',
            schema: card.querySelector('.val-table-schema')?.value || '',
            storageFormat: card.querySelector('.val-table-format')?.value || 'Parquet',
            partitionKeys: card.querySelector('.val-table-partitions')?.value || '',
            volume: card.querySelector('.val-table-volume')?.value || '',
            notes: ''
          });
        });
      }

      // Screenshots
      const ssCards = document.querySelectorAll('.screenshot-card');
      if (ssCards.length > 0 && Array.isArray(doc.screenshots)) {
        ssCards.forEach(card => {
          const ssId = card.dataset.id;
          const ssObj = doc.screenshots.find(s => s.id === ssId);
          if (ssObj) {
            ssObj.caption = card.querySelector('.ss-caption')?.value || '';
            ssObj.relatedQueryId = card.querySelector('.ss-query-select')?.value || 'none';
            ssObj.placement = card.querySelector('.ss-placement-select')?.value || 'under_query';
          }
        });
      }

      if (document.getElementById('doc-input-title')) doc.title = document.getElementById('doc-input-title').value;
      if (document.getElementById('doc-input-type')) doc.documentType = document.getElementById('doc-input-type').value;
      if (document.getElementById('doc-input-domain')) doc.businessDomain = document.getElementById('doc-input-domain').value;
      if (document.getElementById('doc-input-owner')) doc.owner = document.getElementById('doc-input-owner').value;
      if (document.getElementById('doc-input-reviewer')) doc.reviewer = document.getElementById('doc-input-reviewer').value;
      if (document.getElementById('doc-input-status')) doc.status = document.getElementById('doc-input-status').value;
      if (document.getElementById('doc-input-priority')) doc.priority = document.getElementById('doc-input-priority').value;
      if (document.getElementById('doc-input-frequency')) doc.executionFrequency = document.getElementById('doc-input-frequency').value;
      if (document.getElementById('doc-input-project')) doc.projectId = document.getElementById('doc-input-project').value;
      if (document.getElementById('doc-input-tags')) {
        const rawTags = document.getElementById('doc-input-tags').value;
        doc.tags = typeof this.normalizeDocTags === 'function'
          ? this.normalizeDocTags(rawTags)
          : rawTags.split(/[,;]+/).map(t => t.trim().toLowerCase()).filter(Boolean);
      }
      if (document.getElementById('doc-input-summary')) doc.executiveSummary = document.getElementById('doc-input-summary').value;
      if (document.getElementById('doc-input-objective')) doc.businessObjective = document.getElementById('doc-input-objective').value;

      // Author / User contact details (can be null or string)
      const uNameEl = document.getElementById('doc-input-username');
      const uEmailEl = document.getElementById('doc-input-useremail');
      const uPhoneEl = document.getElementById('doc-input-userphone');
      if (uNameEl || uEmailEl || uPhoneEl) {
        const uName = uNameEl ? uNameEl.value.trim() : (doc.userInfo?.username || '');
        const uEmail = uEmailEl ? uEmailEl.value.trim() : (doc.userInfo?.useremail || '');
        const uPhone = uPhoneEl ? uPhoneEl.value.trim() : (doc.userInfo?.userphone || '');
        doc.userInfo = {
          username: uName || null,
          useremail: uEmail || null,
          userphone: uPhone || null
        };
        doc.username = doc.userInfo.username;
        doc.useremail = doc.userInfo.useremail;
        doc.userphone = doc.userInfo.userphone;
      }

      doc.dataSource = doc.dataSource || {};
      const listEl = document.getElementById('src-table-paths-list');
      if (listEl) {
        const entryRows = listEl.querySelectorAll('.src-table-entry-row');
        const nextEntries = [];
        entryRows.forEach((row, idx) => {
          const catInp = row.querySelector('.src-tbl-catalog');
          const schInp = row.querySelector('.src-tbl-schema');
          const tblInp = row.querySelector('.src-tbl-name');
          let catalog = (catInp?.value || '').trim();
          let schema = (schInp?.value || '').trim();
          let table = (tblInp?.value || '').trim();
          if (table.includes('.')) {
            const parsed = this.parseFullTablePath(table);
            if (parsed) {
              if (parsed.catalog) catalog = parsed.catalog;
              if (parsed.schema) schema = parsed.schema;
              table = parsed.table;
              if (catInp) catInp.value = catalog;
              if (schInp) schInp.value = schema;
              if (tblInp) tblInp.value = table;
            }
          }
          if (catalog || schema || table) {
            nextEntries.push({
              id: row.dataset.entryId || `tbl-${Date.now()}-${idx}`,
              catalog,
              schema,
              table
            });
          }
        });
        doc.dataSource.tableEntries = nextEntries;
      }

      const tablesInput = document.getElementById('doc-input-src-tables');
      if (tablesInput && tablesInput.value.trim()) {
        const tokens = tablesInput.value.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
        if (!Array.isArray(doc.dataSource.tableEntries)) doc.dataSource.tableEntries = [];
        tokens.forEach((tok, idx) => {
          const parsed = this.parseFullTablePath(tok);
          if (parsed) {
            doc.dataSource.tableEntries.push({
              id: `tbl-${Date.now()}-${doc.dataSource.tableEntries.length + idx}`,
              catalog: parsed.catalog,
              schema: parsed.schema,
              table: parsed.table
            });
          }
        });
        tablesInput.value = '';
      }

      this.syncLegacyDataSourceFields(doc);
      if (document.getElementById('doc-input-src-dependencies')) doc.dataSource.dependencies = document.getElementById('doc-input-src-dependencies').value;

      // SQL Queries (Multiple Queries Supported)
      const oldQuery = doc.sqlQuery;
      const queryCards = document.querySelectorAll('.sql-query-card');
      if (queryCards && queryCards.length > 0) {
        doc.sqlQueries = [];
        queryCards.forEach((card, idx) => {
          const title = card.querySelector('.sql-q-title')?.value || `Query ${idx + 1}`;
          const dialect = card.querySelector('.sql-q-dialect')?.value || doc.sqlDialect || 'Snowflake';
          const query = card.querySelector('.sql-q-textarea')?.value || '';
          const notes = card.querySelector('.sql-q-notes')?.value || '';
          doc.sqlQueries.push({
            id: `Q-${idx + 1}`,
            title,
            dialect,
            query,
            notes
          });
        });
        doc.sqlQuery = doc.sqlQueries[0]?.query || '';
        doc.sqlDialect = doc.sqlQueries[0]?.dialect || 'Snowflake';
        doc.sqlNotes = doc.sqlQueries[0]?.notes || '';
      }

      if (document.getElementById('doc-input-sql-notes')) doc.sqlNotes = document.getElementById('doc-input-sql-notes').value;
      if (document.getElementById('doc-input-expected-result')) doc.expectedResult = document.getElementById('doc-input-expected-result').value;
      if (document.getElementById('doc-input-actual-result')) doc.actualResult = document.getElementById('doc-input-actual-result').value;
      if (document.getElementById('doc-input-threshold')) doc.threshold = document.getElementById('doc-input-threshold').value;
      if (document.getElementById('doc-input-remediation')) doc.remediation = document.getElementById('doc-input-remediation').value;
      const notesEl = document.getElementById('doc-notes-editor');
      if (notesEl) {
        doc.notes = typeof this.sanitizeRichHtml === 'function' ? this.sanitizeRichHtml(notesEl.innerHTML) : notesEl.innerHTML;
      }

      // Auto-reapproval check: If document was Approved and user altered SQL query, revert to Draft
      if (doc.status === 'Approved' && oldQuery && oldQuery !== doc.sqlQuery) {
        doc.status = 'Draft';
        this.showToast('SQL query changed on Approved document. Status reverted to Draft for re-approval.', 'warning');
        this.logAudit('Status Invalidated', `Document ${doc.id} SQL changed; status reverted to Draft for re-approval`, 'System', doc.id);
      }

      doc.updatedAt = new Date().toISOString();
      if (typeof this.syncUnifiedBreakdownIntoDoc === 'function') this.syncUnifiedBreakdownIntoDoc(doc);
    },

    async saveCurrentDocument() {
      this.syncDocFromForm();
      const doc = this.currentDoc;

      if (!doc.id || !doc.id.trim()) {
        this.showToast('Please specify a Document ID / Code (e.g. DOC-20261011-7927)', 'error');
        return;
      }

      if (!doc.title) {
        this.showToast('Please enter a Document Title', 'error');
        return;
      }

      // Check required fields if Approved or Final
      if (doc.status === 'Approved' || doc.status === 'Final') {
        const missing = this.getMissingRequiredFields(doc);
        if (missing.length > 0) {
          if (this.config.allowPublicationWithMissingFields === false) {
            this.showToast(`Cannot approve: Missing required fields: ${missing.join(', ')}`, 'error');
            return;
          } else {
            // Publication with missing records is explicitly permitted
            this.showToast(`Document saved as ${doc.status} (${missing.length} recommended field(s) omitted)`, 'info');
          }
        }
      }

      // Handle ID rename if document was previously saved under another ID
      const oldId = this.currentDoc._originalId;
      const newId = doc.id.trim();
      doc.id = newId;

      if (oldId && oldId !== newId) {
        const existing = this.documents.find(d => d.id === newId && d.id !== oldId);
        if (existing) {
          this.showToast(`A document with ID "${newId}" already exists. Please choose a unique ID.`, 'error');
          return;
        }

        // Delete old document record from indexedDB
        await this.dbDelete('documents', oldId);
        const oldIdx = this.documents.findIndex(d => d.id === oldId);
        if (oldIdx >= 0) {
          this.documents.splice(oldIdx, 1);
        }
        await this.logAudit('Document Renamed', `Document ID changed from ${oldId} to ${newId}`, 'User', newId);
        this.currentDoc._originalId = newId;
      } else if (!oldId) {
        this.currentDoc._originalId = newId;
      }

      await this.dbPut('documents', doc);

      // Update in memory list
      const idx = this.documents.findIndex(d => d.id === doc.id);
      if (idx >= 0) this.documents[idx] = doc;
      else this.documents.unshift(doc);

      await this.logAudit('Document Saved', `Saved document "${doc.title}" (ID: ${doc.id})`, 'User', doc.id);

      // Store user queries from template/document into SQL Assertion Library with Document Title as title
      await this.storeQueriesFromDocument(doc);

      this.updateSidebarBadges();

      // Learn new unique values into Smart Autocomplete
      this.learnUniqueValuesFromDoc(doc);

      if (typeof this.syncBreakdownsMirrorFromDocuments === 'function') this.syncBreakdownsMirrorFromDocuments();
      if (typeof this.clearWorkspaceDirty === 'function') this.clearWorkspaceDirty('doc');
      this.showToast('Document saved successfully!', 'success');
    },

    // ====================================================================
    // ADDONS WHEEL & MINIMUM INPUTS ENGINE
    // ====================================================================

    detectActiveSections(doc) {
      if (!doc) return [];
      if (Array.isArray(doc.activeSections)) return doc.activeSections;
      const active = [];
      // Smart detection for existing documents with populated fields
      if (doc.executiveSummary || doc.businessObjective) active.push('executive_scope');
      if (doc.teamAttributes && Object.keys(doc.teamAttributes).some(k => doc.teamAttributes[k])) active.push('discipline_attrs');
      if ((doc.usernames && doc.usernames.length > 1) || (doc.reviewer && doc.reviewer.trim())) active.push('collaborators');
      if (Array.isArray(doc.dynamicInputs) && doc.dynamicInputs.length > 0) active.push('dynamic_inputs');
      if (Array.isArray(doc.validatedModels) && doc.validatedModels.length > 0) active.push('validated_models');
      if (Array.isArray(doc.validatedTables) && doc.validatedTables.length > 0) active.push('validated_tables');
      if (doc.userphone || (doc.userInfo && doc.userInfo.userphone)) active.push('author_contact');

      // Tab 2
      if (doc.dataSource?.dependencies) active.push('pipeline_dependencies');

      // Tab 3 (SQL)
      if (doc.sqlQueries && doc.sqlQueries.length > 1) active.push('secondary_queries');
      if (doc.actualResult) active.push('actual_result');
      if (doc.sqlNotes) active.push('sql_notes');
      if (doc.remediation) active.push('remediation_protocol');

      // Tab 5
      if (doc.screenshots && doc.screenshots.some(s => s.caption)) active.push('technical_captions');
      if (doc.screenshots && doc.screenshots.some(s => s.placement && s.placement !== 'under_query')) active.push('placement_config');

      // Tab 6
      if (doc.executions && doc.executions.length > 0) active.push('detailed_run_log');

      // Tab 7
      if (doc.issues && doc.issues.length > 0) active.push('rca_deepdive');

      // Tab 8
      if (doc.versionHistory && doc.versionHistory.length > 1) active.push('version_snapshotting');
      if (doc.approvals && doc.approvals.length > 0) active.push('formal_signoffs');

      return active;
    },

    isAddonActive(doc, addonId) {
      if (!doc) return false;
      if (!Array.isArray(doc.activeSections)) {
        doc.activeSections = this.detectActiveSections(doc);
      }
      return doc.activeSections.includes(addonId);
    },

    getTabAddons(tabKey, docProfileKey) {
      const pKey = docProfileKey || this.getActiveProfileKey() || 'data_quality';
      const profile = (this.config && this.config.teamProfiles && this.config.teamProfiles[pKey]) || this.getActiveProfile();
      const profileLabel = profile ? (profile.label || profile.name) : 'Discipline';

      const registry = {
        'tab-meta': [
          {
            id: 'executive_scope',
            title: '4. Executive Scope & Business Objective',
            shortTitle: 'Executive Scope',
            icon: '💡',
            category: 'Governance & Value',
            badge: 'Strategic Context',
            desc: 'Executive summary, operational background, business intent, and compliance justification'
          },
          {
            id: 'discipline_attrs',
            title: `5. ${profileLabel} — Technical Specification Attributes`,
            shortTitle: 'Technical Attributes',
            icon: '🛠️',
            category: 'Technical Architecture',
            badge: `${profileLabel} Specific`,
            desc: `Specialized metadata fields and discipline architecture attributes for ${profileLabel}`
          },
          {
            id: 'collaborators',
            title: 'Multi-User Assignment & Designated Reviewer',
            shortTitle: 'Collaborators & Reviewer',
            icon: '👥',
            category: 'Attribution & Review',
            badge: 'Governance Pod',
            desc: 'Multi-user assignment chips, collaborators, and designated governance peer reviewer'
          },
          {
            id: 'dynamic_inputs',
            title: '6. Dynamic Validation Inputs & Quick Pills',
            shortTitle: 'Dynamic Inputs',
            icon: '⚡',
            category: 'Custom Metadata',
            badge: 'Recommended & Custom',
            desc: 'Recommended quick-add input pills and flexible custom specification attributes'
          },
          {
            id: 'validated_models',
            title: '7A. Validated Models Specification Matrix',
            shortTitle: 'Validated Models',
            icon: '🧩',
            category: 'Model Lineage',
            badge: 'Composite Models',
            desc: 'Audit multiple dbt or SQL models (grains, materialization, and upstream lineage)'
          },
          {
            id: 'validated_tables',
            title: '7B. Validated Physical Storage Tables Matrix',
            shortTitle: 'Physical Tables',
            icon: '🗄️',
            category: 'Storage Engineering',
            badge: 'Composite Tables',
            desc: 'Physical storage tables, catalogs, schemas, partitions, formats, and row volumes'
          },
          {
            id: 'author_contact',
            title: '8. Document Author Corporate Contact Info',
            shortTitle: 'Author Sign-Off',
            icon: '👤',
            category: 'Attribution & Audit',
            badge: 'Author Sign-Off',
            desc: 'Author corporate email, phone, and sign-off contact credentials for official exports'
          }
        ],
        'tab-sources': [
          {
            id: 'pipeline_dependencies',
            title: 'Upstream Pipeline & Orchestration Dependencies',
            shortTitle: 'Pipeline Dependencies',
            icon: '🔄',
            category: 'DataOps & Lineage',
            badge: 'DAG & Lineage',
            desc: 'Airflow DAG, Kafka streaming topic, dbt pipeline, or CDC ingestion connector'
          }
        ],
        'tab-sql': [
          {
            id: 'secondary_queries',
            title: 'Secondary & Multi-Query Assertions',
            shortTitle: 'Multi-Query',
            icon: '➕',
            category: 'Advanced SQL',
            badge: 'Multiple Queries',
            desc: 'Add Query 2, Query 3, and composite SQL assertions in a single quality document'
          },
          {
            id: 'actual_result',
            title: 'Actual Test Result Tracker',
            shortTitle: 'Actual Test Result',
            icon: '📊',
            category: 'Execution Auditing',
            badge: 'Verification Proof',
            desc: 'Track latest recorded actual test result and scanned volume from workbench executions'
          },
          {
            id: 'sql_notes',
            title: 'SQL Execution Runtime Notes',
            shortTitle: 'Runtime Notes',
            icon: '📝',
            category: 'Runbook & Tuning',
            badge: 'Execution Hints',
            desc: 'Execution filters, index requirements, cluster sizing, and runtime constraints'
          },
          {
            id: 'remediation_protocol',
            title: 'Remediation Protocol & Runbook Guide',
            shortTitle: 'Remediation SOP',
            icon: '🚨',
            category: 'Incident Response',
            badge: 'Runbook Action',
            desc: 'Actionable standard operating procedures and mitigation runbook when this check fails'
          }
        ],
        'tab-screenshots': [
          {
            id: 'placement_config',
            title: 'Evidence Placement & PDF Layout Config',
            shortTitle: 'Layout & Placement',
            icon: '🏷️',
            category: 'Report Layout',
            badge: 'PDF Layout',
            desc: 'Configure screenshot placement (Under query, Appendix, or Full-page exhibit)'
          },
          {
            id: 'technical_captions',
            title: 'Technical Captions & Audit Notes',
            shortTitle: 'Captions & Notes',
            icon: '✍️',
            category: 'Evidence Context',
            badge: 'Captions',
            desc: 'Attach technical captions and terminal output notes for each screenshot evidence'
          }
        ],
        'tab-notes': [],
        'tab-governance': [
          {
            id: 'version_snapshotting',
            title: 'Document Revision History & Version Snapshots',
            shortTitle: 'Version Snapshots',
            icon: '📌',
            category: 'Version Control',
            badge: 'Revisions',
            desc: 'Create immutable version snapshots with detailed author changelog summaries'
          },
          {
            id: 'formal_signoffs',
            title: 'Governance Sign-Offs & Formal Approvals',
            shortTitle: 'Sign-Off Records',
            icon: '✅',
            category: 'Audit Compliance',
            badge: 'Sign-Offs',
            desc: 'Formal peer reviews, sign-off status, and stakeholder approval timestamps'
          }
        ]
      };

      return registry[tabKey] || [];
    },

    renderTabAddonsBarHtml(tabKey, tabTitle, doc) {
      const pKey = (doc && doc.teamProfile) || this.getActiveProfileKey() || 'data_quality';
      const addons = this.getTabAddons(tabKey, pKey);
      if (addons.length <= 1) return '';

      const activeAddons = addons.filter(a => this.isAddonActive(doc, a.id));
      const addedCount = activeAddons.length;
      const totalCount = addons.length;
      const availableCount = totalCount - addedCount;

      return `
        <div class="tab-addons-bar" id="addons-bar-${tabKey}">
          <div class="tab-addons-info">
            <div class="tab-addons-icon-orb">🎡</div>
            <div class="tab-addons-meta">
              <span class="tab-addons-title">
                <span>${this.escapeHtml(tabTitle)}</span>
                <span class="badge ${addedCount > 0 ? 'badge-passed' : 'badge-info'}" style="font-size: 11px;">
                  ${addedCount > 0 ? `${addedCount} of ${totalCount} Addons Active` : 'Minimal Inputs Mode'}
                </span>
              </span>
              <span class="tab-addons-desc">
                ${availableCount > 0
                  ? `${availableCount} optional section${availableCount > 1 ? 's' : ''} available on the Addons Wheel`
                  : 'All available addons are active on this tab'}
              </span>
            </div>
          </div>
          <button type="button" class="btn-addons-wheel-trigger" data-tab="${tabKey}" title="Open Addons Wheel to attach or dismiss optional sections">
            <span class="wheel-icon">🎡</span>
            <span>Addons Wheel</span>
            <span class="wheel-count-badge" id="badge-wheel-count-${tabKey}">${addedCount}/${totalCount}</span>
          </button>
        </div>
      `;
    },

    updateTabWheelCount(tabKey) {
      const doc = this.currentDoc;
      if (!doc) return;
      const pKey = doc.teamProfile || this.getActiveProfileKey() || 'data_quality';
      const addons = this.getTabAddons(tabKey, pKey);
      if (addons.length === 0) return;

      if (!Array.isArray(doc.activeSections)) {
        doc.activeSections = this.detectActiveSections(doc);
      }

      const activeAddons = addons.filter(a => this.isAddonActive(doc, a.id));
      const addedCount = activeAddons.length;
      const totalCount = addons.length;
      const availableCount = totalCount - addedCount;

      // 1. Update tab banner trigger badge on the active editor tab
      const tabBadge = document.getElementById(`badge-wheel-count-${tabKey}`);
      if (tabBadge) {
        tabBadge.textContent = `${addedCount}/${totalCount}`;
        tabBadge.classList.toggle('has-active', addedCount > 0);
      }

      // 2. Update tab bar addons status pill & description
      const bar = document.getElementById(`addons-bar-${tabKey}`);
      if (bar) {
        const statusPill = bar.querySelector('.tab-addons-title .badge');
        if (statusPill) {
          statusPill.className = `badge ${addedCount > 0 ? 'badge-passed' : 'badge-info'}`;
          statusPill.textContent = addedCount > 0 ? `${addedCount} of ${totalCount} Addons Active` : 'Minimal Inputs Mode';
        }
        const descEl = bar.querySelector('.tab-addons-desc');
        if (descEl) {
          descEl.textContent = availableCount > 0
            ? `${availableCount} optional section${availableCount > 1 ? 's' : ''} available on the Addons Wheel`
            : 'All available addons are active on this tab';
        }
      }

      // 3. Update tab header button pill
      const tabBtn = document.querySelector(`.tab-btn[data-tab="${tabKey}"]`);
      if (tabBtn) {
        let addonDot = tabBtn.querySelector('.tab-addon-count-pill');
        if (addedCount > 0) {
          if (!addonDot) {
            addonDot = document.createElement('span');
            addonDot.className = 'tab-addon-count-pill';
            tabBtn.appendChild(addonDot);
          }
          addonDot.textContent = `+${addedCount}`;
          addonDot.title = `${addedCount} active optional addon(s)`;
        } else if (addonDot) {
          addonDot.remove();
        }
      }
    },

    showAddonsWheelModal(tabKey) {
      this.syncDocFromForm();
      const doc = this.currentDoc;
      if (!doc) return;
      const pKey = doc.teamProfile || this.getActiveProfileKey() || 'data_quality';
      const profile = (this.config && this.config.teamProfiles && this.config.teamProfiles[pKey]) || this.getActiveProfile();
      const addons = this.getTabAddons(tabKey, pKey);
      if (addons.length === 0) {
        this.showToast('No optional addons available for this tab.', 'info');
        return;
      }

      // Existing modal cleanup
      document.getElementById('modal-addons-wheel-overlay')?.remove();

      const activeAddons = addons.filter(a => this.isAddonActive(doc, a.id));
      const addedCount = activeAddons.length;
      const totalCount = addons.length;
      const availableCount = totalCount - addedCount;

      const overlay = document.createElement('div');
      overlay.className = 'addons-wheel-overlay';
      overlay.id = 'modal-addons-wheel-overlay';

      const tabNames = {
        'tab-meta': '1. Overview & Metadata',
        'tab-sources': '2. Data Sources',
        'tab-sql': '3. SQL Query & Workbench',
        'tab-screenshots': '4. Screenshots & Evidence',
        'tab-governance': '5. Versions & Approvals',
        'tab-notes': '6. Notes'
      };
      const tabTitle = tabNames[tabKey] || 'Active Tab';

      overlay.innerHTML = `
        <div class="addons-wheel-modal">
          <div class="addons-wheel-header">
            <div class="addons-wheel-header-title">
              <span style="font-size: 24px;">🎡</span>
              <div>
                <h3>Addons Wheel — ${this.escapeHtml(tabTitle)}</h3>
                <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">
                  Profile: <strong>${this.escapeHtml(profile.label || profile.name)}</strong> • Track and attach optional inputs & sections
                </div>
              </div>
            </div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <button type="button" class="btn btn-primary btn-sm" id="btn-done-addons-wheel" style="font-size: 12px; font-weight: 700; padding: 5px 12px;">✓ Apply & Close</button>
              <button type="button" class="addons-wheel-close" id="btn-close-addons-wheel" title="Close modal">&times;</button>
            </div>
          </div>

          <div class="addons-wheel-body">
            <!-- Left: Interactive Rotary Disc Stage -->
            <div class="addons-wheel-disc-container">
              <div style="font-size: 12px; font-weight: 700; color: var(--primary-color); margin-bottom: 4px; display: flex; align-items: center; gap: 6px;">
                <span>🎯 Interactive Rotary Hub</span>
              </div>
              <div style="font-size: 11px; color: var(--text-muted); text-align: center; margin-bottom: 8px;">
                Click any spoke or button to add/remove section
              </div>

              <div class="addons-wheel-stage">
                <div class="addons-wheel-disc" id="addons-rotary-disc">
                  ${addons.map((a, idx) => {
                    const angle = (360 / addons.length) * idx;
                    const isAdded = this.isAddonActive(doc, a.id);
                    return `
                      <div class="addons-wheel-spoke ${isAdded ? 'is-added' : 'is-available'}" 
                        data-addon-id="${a.id}" 
                        data-angle="${angle}"
                        style="--spoke-angle: ${angle}deg;"
                        title="${this.escapeHtml(a.shortTitle || a.title)} (${isAdded ? 'Added' : 'Click to Add'})">
                        ${a.icon || '✨'}
                      </div>
                    `;
                  }).join('')}
                </div>

                <div class="addons-wheel-hub">
                  <span style="font-size: 22px;">🎡</span>
                  <strong style="font-size: 13px; margin-top: 2px;" id="hub-live-count">${addedCount}/${totalCount}</strong>
                  <span style="font-size: 9.5px; opacity: 0.85; letter-spacing: 0.5px;">ACTIVE</span>
                </div>
              </div>

              <div class="addons-wheel-controls">
                <button type="button" class="btn btn-outline btn-sm" id="btn-spin-wheel-prev" title="Rotate counter-clockwise">↺ Rotate</button>
                <button type="button" class="btn btn-outline btn-sm" id="btn-spin-wheel-reset" title="Reset rotation">⟲ Reset</button>
                <button type="button" class="btn btn-outline btn-sm" id="btn-spin-wheel-next" title="Rotate clockwise">Rotate ↻</button>
              </div>
            </div>

            <!-- Right: Addons Deck List -->
            <div class="addons-deck">
              <div class="addons-deck-search-bar">
                <input type="text" id="addons-search-input" class="form-control form-control-sm" placeholder="🔍 Search available attributes & sections...">
                <div style="display: flex; gap: 6px;">
                  <button type="button" class="btn btn-outline btn-sm btn-wheel-filter active" data-filter="all">All (${totalCount})</button>
                  <button type="button" class="btn btn-outline btn-sm btn-wheel-filter" data-filter="available">Available (${availableCount})</button>
                  <button type="button" class="btn btn-outline btn-sm btn-wheel-filter" data-filter="active">Active (${addedCount})</button>
                </div>
              </div>

              <div class="addons-deck-cards-list" id="addons-deck-list">
                ${addons.map(a => {
                  const isAdded = this.isAddonActive(doc, a.id);
                  return `
                    <div class="addon-deck-card ${isAdded ? 'is-added' : ''}" data-addon-id="${a.id}" data-status="${isAdded ? 'active' : 'available'}">
                      <div class="addon-deck-card-content">
                        <div class="addon-deck-card-icon">${a.icon || '✨'}</div>
                        <div class="addon-deck-card-text">
                          <div class="addon-deck-card-title">
                            <span>${this.escapeHtml(a.title)}</span>
                            <span class="badge badge-info" style="font-size: 10px;">${this.escapeHtml(a.badge || a.category || 'Addon')}</span>
                            ${isAdded ? '<span class="badge-active-on-tab">✓ Active on Tab</span>' : ''}
                          </div>
                          <div class="addon-deck-card-desc">${this.escapeHtml(a.desc)}</div>
                        </div>
                      </div>
                      <div class="addon-deck-card-action">
                        ${isAdded ? `
                          <button type="button" class="btn-deck-remove" data-addon-id="${a.id}" title="Remove this section from tab">
                            <span>✕</span> Remove
                          </button>
                        ` : `
                          <button type="button" class="btn-deck-add" data-addon-id="${a.id}" title="Add this section to tab">
                            <span>➕</span> Add Section
                          </button>
                        `}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          </div>
        </div>
      `;

      document.body.appendChild(overlay);

      // Event Handlers for the Addons Wheel Modal
      let hasChanged = false;
      let lastAddedId = null;

      const closeModal = () => {
        overlay.classList.add('fade-out');
        setTimeout(() => {
          overlay.remove();
          if (hasChanged) {
            const container = document.getElementById('main-content-view');
            if (container && this.currentView === 'editor') {
              this.renderEditor(container, { activeTab: tabKey });
              if (lastAddedId) {
                setTimeout(() => {
                  const addedEl = document.getElementById(`addon-card-${lastAddedId}`) || document.getElementById(`section-${lastAddedId}`);
                  if (addedEl) {
                    addedEl.classList.add('addon-section-entrance');
                    addedEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }
                }, 80);
              }
            }
          }
        }, 200);
      };

      overlay.querySelector('#btn-close-addons-wheel')?.addEventListener('click', closeModal);
      overlay.querySelector('#btn-done-addons-wheel')?.addEventListener('click', closeModal);
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeModal();
      });

      // Filter buttons
      overlay.querySelectorAll('.btn-wheel-filter').forEach(btn => {
        btn.addEventListener('click', () => {
          overlay.querySelectorAll('.btn-wheel-filter').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          const filter = btn.dataset.filter;
          const searchVal = (overlay.querySelector('#addons-search-input')?.value || '').toLowerCase().trim();
          filterAddonsList(filter, searchVal);
        });
      });

      // Search input live filter
      const searchInp = overlay.querySelector('#addons-search-input');
      const filterAddonsList = (filter, searchVal) => {
        overlay.querySelectorAll('.addon-deck-card').forEach(card => {
          const status = card.dataset.status;
          const text = card.textContent.toLowerCase();
          const matchesFilter = filter === 'all' || status === filter;
          const matchesSearch = !searchVal || text.includes(searchVal);
          card.style.display = (matchesFilter && matchesSearch) ? 'flex' : 'none';
        });
      };

      if (searchInp) {
        searchInp.addEventListener('input', (e) => {
          const activeFilter = overlay.querySelector('.btn-wheel-filter.active')?.dataset.filter || 'all';
          filterAddonsList(activeFilter, e.target.value.toLowerCase().trim());
        });
      }

      // Disc Rotation
      let currentDiscAngle = 0;
      const rotaryDisc = overlay.querySelector('#addons-rotary-disc');
      const applyDiscRotation = (delta) => {
        currentDiscAngle += delta;
        if (rotaryDisc) {
          rotaryDisc.style.transform = `rotate(${currentDiscAngle}deg)`;
          rotaryDisc.style.setProperty('--disc-rot', `${currentDiscAngle}deg`);
        }
      };

      overlay.querySelector('#btn-spin-wheel-prev')?.addEventListener('click', () => applyDiscRotation(-45));
      overlay.querySelector('#btn-spin-wheel-next')?.addEventListener('click', () => applyDiscRotation(45));
      overlay.querySelector('#btn-spin-wheel-reset')?.addEventListener('click', () => {
        currentDiscAngle = 0;
        if (rotaryDisc) {
          rotaryDisc.style.transform = 'rotate(0deg)';
          rotaryDisc.style.setProperty('--disc-rot', '0deg');
        }
      });

      // Interactive in-place toggle inside the modal
      const toggleModalAddon = (addonId, forceState) => {
        if (!Array.isArray(doc.activeSections)) {
          doc.activeSections = this.detectActiveSections(doc);
        }
        const isCurrentlyActive = doc.activeSections.includes(addonId);
        const shouldBeActive = forceState !== undefined ? forceState : !isCurrentlyActive;

        if (shouldBeActive && !isCurrentlyActive) {
          doc.activeSections.push(addonId);
          lastAddedId = addonId;
        } else if (!shouldBeActive && isCurrentlyActive) {
          doc.activeSections = doc.activeSections.filter(id => id !== addonId);
        }

        hasChanged = true;

        const currentActive = addons.filter(a => doc.activeSections.includes(a.id));
        const newAddedCount = currentActive.length;
        const newAvailableCount = totalCount - newAddedCount;

        // 1. Update Hub live count
        const liveCountEl = overlay.querySelector('#hub-live-count');
        if (liveCountEl) liveCountEl.textContent = `${newAddedCount}/${totalCount}`;

        // 2. Update Rotary Spoke
        const spoke = overlay.querySelector(`.addons-wheel-spoke[data-addon-id="${addonId}"]`);
        if (spoke) {
          spoke.classList.toggle('is-added', shouldBeActive);
          spoke.classList.toggle('is-available', !shouldBeActive);
          const targetAddon = addons.find(a => a.id === addonId);
          spoke.title = `${this.escapeHtml(targetAddon?.shortTitle || targetAddon?.title || addonId)} (${shouldBeActive ? 'Added' : 'Click to Add'})`;
        }

        // 3. Update Card in Deck
        const card = overlay.querySelector(`.addon-deck-card[data-addon-id="${addonId}"]`);
        if (card) {
          card.classList.toggle('is-added', shouldBeActive);
          card.dataset.status = shouldBeActive ? 'active' : 'available';

          const titleEl = card.querySelector('.addon-deck-card-title');
          if (titleEl) {
            let activeBadge = titleEl.querySelector('.badge-active-on-tab');
            if (shouldBeActive && !activeBadge) {
              const b = document.createElement('span');
              b.className = 'badge-active-on-tab';
              b.textContent = 'Active on Tab';
              titleEl.appendChild(b);
            } else if (!shouldBeActive && activeBadge) {
              activeBadge.remove();
            }
          }

          const actionEl = card.querySelector('.addon-deck-card-action');
          if (actionEl) {
            actionEl.innerHTML = shouldBeActive ? `
              <button type="button" class="btn-deck-remove" data-addon-id="${addonId}" title="Remove this section from tab">
                <span>✕</span> Remove
              </button>
            ` : `
              <button type="button" class="btn-deck-add" data-addon-id="${addonId}" title="Add this section to tab">
                <span>➕</span> Add Section
              </button>
            `;
            // Attach listener to newly swapped button
            actionEl.querySelector('.btn-deck-add')?.addEventListener('click', () => toggleModalAddon(addonId, true));
            actionEl.querySelector('.btn-deck-remove')?.addEventListener('click', () => toggleModalAddon(addonId, false));
          }
        }

        // 4. Update Filter Pills count
        overlay.querySelectorAll('.btn-wheel-filter').forEach(fBtn => {
          const f = fBtn.dataset.filter;
          if (f === 'all') fBtn.textContent = `All (${totalCount})`;
          if (f === 'available') fBtn.textContent = `Available (${newAvailableCount})`;
          if (f === 'active') fBtn.textContent = `Active (${newAddedCount})`;
        });

        // 5. Update background tab banner badge immediately!
        this.updateTabWheelCount(tabKey);

        const targetAddon = addons.find(a => a.id === addonId);
        const name = targetAddon ? (targetAddon.shortTitle || targetAddon.title) : addonId;
        if (shouldBeActive) {
          this.showToast(`✨ Added "${name}" to tab!`, 'success');
        } else {
          this.showToast(`Removed "${name}" from tab. Still available on wheel.`, 'info');
        }
      };

      // Spoke click: toggles addon and highlights card in deck
      overlay.querySelectorAll('.addons-wheel-spoke').forEach(spoke => {
        spoke.addEventListener('click', () => {
          const addonId = spoke.dataset.addonId;
          toggleModalAddon(addonId);
          const card = overlay.querySelector(`.addon-deck-card[data-addon-id="${addonId}"]`);
          if (card) {
            card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            card.style.borderColor = 'var(--accent-color)';
            card.style.boxShadow = '0 0 15px rgba(0, 166, 166, 0.4)';
            setTimeout(() => {
              card.style.borderColor = '';
              card.style.boxShadow = '';
            }, 1200);
          }
        });
      });


      // Add / Remove buttons initial attachment
      overlay.querySelectorAll('.btn-deck-add').forEach(btn => {
        btn.addEventListener('click', () => toggleModalAddon(btn.dataset.addonId, true));
      });

      overlay.querySelectorAll('.btn-deck-remove').forEach(btn => {
        btn.addEventListener('click', () => toggleModalAddon(btn.dataset.addonId, false));
      });
    },

    toggleAddonSection(tabKey, addonId, forceState) {
      this.syncDocFromForm();
      const doc = this.currentDoc;
      if (!doc) return;

      if (!Array.isArray(doc.activeSections)) {
        doc.activeSections = this.detectActiveSections(doc);
      }

      const isCurrentlyActive = doc.activeSections.includes(addonId);
      const shouldBeActive = forceState !== undefined ? forceState : !isCurrentlyActive;

      if (shouldBeActive && !isCurrentlyActive) {
        doc.activeSections.push(addonId);
      } else if (!shouldBeActive && isCurrentlyActive) {
        doc.activeSections = doc.activeSections.filter(id => id !== addonId);
      }

      const pKey = doc.teamProfile || this.getActiveProfileKey() || 'data_quality';
      const addons = this.getTabAddons(tabKey, pKey);
      const targetAddon = addons.find(a => a.id === addonId);
      const title = targetAddon ? (targetAddon.shortTitle || targetAddon.title) : addonId;

      // Re-render editor staying on the active tab
      const container = document.getElementById('main-content-view');
      if (container && this.currentView === 'editor') {
        this.renderEditor(container, { activeTab: tabKey });
      }

      this.updateTabWheelCount(tabKey);

      if (shouldBeActive) {
        setTimeout(() => {
          const addedEl = document.getElementById(`addon-card-${addonId}`) || document.getElementById(`section-${addonId}`);
          if (addedEl) {
            addedEl.classList.add('addon-section-entrance');
            addedEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 50);
        this.showToast(`✨ Added "${title}" to tab!`, 'success');
      } else {
        this.showToast(`Removed "${title}" from tab. Still available on Addons Wheel.`, 'info');
      }
    },

    async storeQueriesFromDocument(doc) {
      if (!doc) return;
      const docTitle = (doc.title || '').trim() || 'Untitled Document';
      const queries = (doc.sqlQueries && doc.sqlQueries.length > 0)
        ? doc.sqlQueries
        : (doc.sqlQuery ? [{ id: 'Q-1', title: 'Primary Assertion', dialect: doc.sqlDialect || 'Trino', query: doc.sqlQuery, notes: doc.sqlNotes || '' }] : []);

      let storedCount = 0;
      for (let idx = 0; idx < queries.length; idx++) {
        const q = queries[idx];
        const queryText = (q.query || '').trim();
        if (!queryText) continue;

        // Title of the query is the Document Title
        const queryTitle = queries.length > 1
          ? `${docTitle} - ${q.title || `Query ${idx + 1}`}`
          : docTitle;

        const assertionItem = {
          id: `SQL-${doc.id}-${q.id || (idx + 1)}`,
          title: queryTitle,
          documentTitle: docTitle,
          documentId: doc.id,
          queryIndex: idx + 1,
          queryTitle: q.title || `Query ${idx + 1}`,
          dialect: q.dialect || doc.sqlDialect || 'Trino',
          sql: queryText,
          notes: q.notes || doc.sqlNotes || '',
          expectedResult: doc.expectedResult || '',
          threshold: doc.threshold || '0',
          createdAt: doc.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        await this.dbPut('sql_assertions', assertionItem);

        const existingIdx = this.sqlAssertions.findIndex(a => a.id === assertionItem.id);
        if (existingIdx >= 0) {
          this.sqlAssertions[existingIdx] = assertionItem;
        } else {
          this.sqlAssertions.unshift(assertionItem);
        }
        storedCount++;
      }

      if (storedCount > 0) {
        await this.syncSqlAssertionsToFile();
        this.updateSidebarBadges();
      }
    },

    async syncSqlAssertionsToFile() {
      // Offline zero-backend mode: SQL assertions are persisted in IndexedDB and localStorage.
      return true;
    },

    updateEditorMappingsTable() {
      const tbody = document.getElementById('tbody-source-mappings');
      if (!tbody) return;
      const mappings = this.currentDoc?.dataSource?.mappings || [];
      tbody.innerHTML = mappings.map((m, idx) => `
        <tr>
          <td><input type="text" class="form-control form-control-sm map-src-col" value="${this.escapeHtml(m.sourceCol || '')}" placeholder="SRC_COL"></td>
          <td><input type="text" class="form-control form-control-sm map-tgt-col" value="${this.escapeHtml(m.targetCol || '')}" placeholder="TGT_COL"></td>
          <td><input type="text" class="form-control form-control-sm map-data-type" list="dl-data-types" value="${this.escapeHtml(m.dataType || '')}" placeholder="VARCHAR(50)"></td>
          <td><input type="text" class="form-control form-control-sm map-rule" list="dl-transform-rules" value="${this.escapeHtml(m.rule || '')}" placeholder="TRIM(SRC_COL)"></td>
          <td>
            <select class="form-control form-control-sm map-nullable">
              <option value="NO" ${m.nullable === 'NO' ? 'selected' : ''}>NO</option>
              <option value="YES" ${m.nullable === 'YES' ? 'selected' : ''}>YES</option>
            </select>
          </td>
          <td><input type="text" class="form-control form-control-sm map-desc" value="${this.escapeHtml(m.description || '')}" placeholder="Column description"></td>
          <td><button class="btn btn-outline btn-sm btn-delete-mapping-row" style="color: red;">&times;</button></td>
        </tr>
      `).join('');

      tbody.querySelectorAll('.btn-delete-mapping-row').forEach(b => {
        b.addEventListener('click', (e) => {
          e.target.closest('tr').remove();
          this.updateMappingsCountBadge();
        });
      });

      this.updateMappingsCountBadge();
    },

    updateMappingsCountBadge() {
      const badge = document.getElementById('mappings-row-count-badge');
      if (badge) {
        const rows = document.querySelectorAll('#tbody-source-mappings tr').length;
        badge.textContent = `(${rows} mapped)`;
      }
    },

    normalizeMappingRecord(raw) {
      if (!raw || typeof raw !== 'object') return null;

      const findVal = (patterns) => {
        const keys = Object.keys(raw);
        for (const pattern of patterns) {
          const matchedKey = keys.find(k => k.trim().toLowerCase().replace(/[\s_\-\?:]/g, '') === pattern);
          if (matchedKey && raw[matchedKey] !== undefined && raw[matchedKey] !== null) {
            return String(raw[matchedKey]).trim();
          }
        }
        return '';
      };

      const sourceCol = findVal(['sourcecol', 'sourcecolumn', 'source', 'src', 'srccol', 'sourcefield', 'sourceattribute']);
      const targetCol = findVal(['targetcol', 'targetcolumn', 'target', 'tgt', 'tgtcol', 'targetfield', 'targetattribute', 'destination', 'destcol']);

      // Require at least one column name
      if (!sourceCol && !targetCol) return null;

      const dataType = findVal(['datatype', 'type', 'targetdatatype', 'targettype', 'columntype', 'dataformat']) || 'VARCHAR(50)';
      const rule = findVal(['transformationlogic', 'transformation', 'rule', 'transform', 'transformlogic', 'logic', 'formula', 'mappingrule']) || '';

      const nullableRaw = findVal(['nullable', 'isnullable', 'null', 'allowsnul', 'allownull']);
      let nullable = 'NO';
      if (nullableRaw) {
        const lower = nullableRaw.toLowerCase();
        if (lower === 'yes' || lower === 'true' || lower === '1' || lower === 'y') {
          nullable = 'YES';
        }
      }

      const description = findVal(['description', 'desc', 'comment', 'comments', 'notes', 'definition', 'businessdefinition']) || '';

      return {
        sourceCol,
        targetCol,
        dataType,
        rule,
        nullable,
        description
      };
    },

    showMappingStructureModal() {
      const modalBox = document.getElementById('modal-dialog-box');
      if (modalBox) modalBox.style.maxWidth = '840px';

      this.openModal('Expected Structure: Source-to-Target Column Mappings', `
        <div style="font-size: 13px; line-height: 1.6;">
          <p style="margin-bottom: 12px; color: var(--text-color);">
            You can upload your column mappings from a <strong>JSON file</strong> (<code>.json</code>), an <strong>Excel workbook</strong> (<code>.xlsx</code>, <code>.xls</code>), or a <strong>CSV file</strong> (<code>.csv</code>).
          </p>

          <div class="tabs-header" style="margin-bottom: 16px;">
            <button class="tab-btn active" id="struct-tab-btn-headers">1. Required Columns & Aliases</button>
            <button class="tab-btn" id="struct-tab-btn-json">2. JSON Format</button>
            <button class="tab-btn" id="struct-tab-btn-excel">3. Excel / CSV Format</button>
          </div>

          <!-- PANE 1: TABLE HEADERS -->
          <div id="struct-pane-headers" class="tab-pane active" style="display: block;">
            <div class="table-responsive">
              <table class="table-custom" style="font-size: 12px; margin-bottom: 10px;">
              <thead>
                <tr>
                  <th style="width: 130px;">Field Name</th>
                  <th>Accepted Column Headers (Flexible)</th>
                  <th style="width: 80px;">Status</th>
                  <th>Default / Recommended Values</th>
                  <th>Example</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><code>sourceCol</code></td>
                  <td><strong>Source Column</strong>, <code>source_column</code>, <code>source</code>, <code>src</code>, <code>src_col</code></td>
                  <td><span class="badge badge-danger">Required</span></td>
                  <td>Source system attribute / column name</td>
                  <td><code>SRC_CUST_ID</code></td>
                </tr>
                <tr>
                  <td><code>targetCol</code></td>
                  <td><strong>Target Column</strong>, <code>target_column</code>, <code>target</code>, <code>tgt</code>, <code>destination</code></td>
                  <td><span class="badge badge-danger">Required</span></td>
                  <td>Warehouse / Lakehouse target column name</td>
                  <td><code>customer_id</code></td>
                </tr>
                <tr>
                  <td><code>dataType</code></td>
                  <td><strong>Data Type</strong>, <code>data_type</code>, <code>type</code>, <code>columntype</code></td>
                  <td><span class="badge badge-info">Optional</span></td>
                  <td>SQL data type (defaults to <code>VARCHAR(50)</code>)</td>
                  <td><code>VARCHAR(50)</code></td>
                </tr>
                <tr>
                  <td><code>rule</code></td>
                  <td><strong>Transformation Logic</strong>, <code>transformation</code>, <code>rule</code>, <code>logic</code></td>
                  <td><span class="badge badge-info">Optional</span></td>
                  <td>SQL transformation expression or business logic</td>
                  <td><code>TRIM(UPPER(SRC_CUST_ID))</code></td>
                </tr>
                <tr>
                  <td><code>nullable</code></td>
                  <td><strong>Nullable?</strong>, <code>nullable</code>, <code>is_nullable</code></td>
                  <td><span class="badge badge-info">Optional</span></td>
                  <td><code>YES</code> or <code>NO</code> (defaults to <code>NO</code>)</td>
                  <td><code>NO</code></td>
                </tr>
                <tr>
                  <td><code>description</code></td>
                  <td><strong>Description</strong>, <code>description</code>, <code>desc</code>, <code>comments</code>, <code>notes</code></td>
                  <td><span class="badge badge-info">Optional</span></td>
                  <td>Business meaning or technical documentation</td>
                  <td><code>Unique surrogate customer key</code></td>
                </tr>
              </tbody>
            </table>
            </div>
            <div style="font-size: 11px; color: var(--text-muted); background: var(--surface-alt); padding: 8px 12px; border-radius: var(--border-radius-sm);">
              ⚡ <strong>Smart Normalizer:</strong> Column headers are case-insensitive and ignore spaces, underscores, and question marks (e.g., <code>"Source Column"</code>, <code>"source_column"</code>, and <code>"sourceCol"</code> are all recognized automatically).
            </div>
          </div>

          <!-- PANE 2: JSON -->
          <div id="struct-pane-json" class="tab-pane" style="display: none;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <span style="font-weight: 600; font-size: 12px; color: var(--text-muted);">JSON Array of Objects:</span>
              <button class="btn btn-outline btn-sm" id="btn-struct-copy-json">📋 Copy JSON</button>
            </div>
            <pre style="background: #1e293b; color: #f8fafc; padding: 12px; border-radius: var(--border-radius-sm); font-size: 12px; max-height: 220px; overflow-y: auto; font-family: 'Consolas', monospace; margin: 0;">[
  {
    "sourceCol": "SRC_CUST_ID",
    "targetCol": "customer_id",
    "dataType": "VARCHAR(50)",
    "rule": "TRIM(UPPER(SRC_CUST_ID))",
    "nullable": "NO",
    "description": "Primary unique identifier for customer record"
  },
  {
    "sourceCol": "FIRST_NM",
    "targetCol": "first_name",
    "dataType": "VARCHAR(100)",
    "rule": "INITCAP(TRIM(FIRST_NM))",
    "nullable": "YES",
    "description": "Customer given first name"
  },
  {
    "sourceCol": "EMAIL_ADDR",
    "targetCol": "email_address",
    "dataType": "VARCHAR(255)",
    "rule": "LOWER(TRIM(EMAIL_ADDR))",
    "nullable": "YES",
    "description": "Validated customer contact email address"
  }
]</pre>
          </div>

          <!-- PANE 3: EXCEL / CSV -->
          <div id="struct-pane-excel" class="tab-pane" style="display: none;">
            <p style="margin-bottom: 8px; color: var(--text-muted);">The first row of your worksheet or CSV must contain the column headers:</p>
            <div class="table-responsive">
              <table class="table-custom" style="font-size: 12px; margin-bottom: 8px;">
              <thead>
                <tr>
                  <th>Source Column</th>
                  <th>Target Column</th>
                  <th>Data Type</th>
                  <th>Transformation Logic</th>
                  <th>Nullable?</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><code>SRC_CUST_ID</code></td>
                  <td><code>customer_id</code></td>
                  <td><code>VARCHAR(50)</code></td>
                  <td><code>TRIM(UPPER(SRC_CUST_ID))</code></td>
                  <td><code>NO</code></td>
                  <td>Primary customer identifier</td>
                </tr>
                <tr>
                  <td><code>FIRST_NM</code></td>
                  <td><code>first_name</code></td>
                  <td><code>VARCHAR(100)</code></td>
                  <td><code>INITCAP(TRIM(FIRST_NM))</code></td>
                  <td><code>YES</code></td>
                  <td>Customer first name</td>
                </tr>
                <tr>
                  <td><code>EMAIL_ADDR</code></td>
                  <td><code>email_address</code></td>
                  <td><code>VARCHAR(255)</code></td>
                  <td><code>LOWER(TRIM(EMAIL_ADDR))</code></td>
                  <td><code>YES</code></td>
                  <td>Standardized contact email</td>
                </tr>
              </tbody>
            </table>
            </div>
          </div>

          <!-- TEMPLATE DOWNLOAD FOOTER -->
          <div style="margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--surface-border); display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
            <span style="font-weight: 700; font-size: 12px; color: var(--text-color);">Download Ready-to-Use Templates:</span>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <button class="btn btn-outline btn-sm" id="btn-dl-tpl-json">📥 Sample JSON</button>
              <button class="btn btn-outline btn-sm" id="btn-dl-tpl-xlsx">📊 Sample Excel (.xlsx)</button>
              <button class="btn btn-outline btn-sm" id="btn-dl-tpl-csv">📄 Sample CSV</button>
            </div>
          </div>
        </div>
      `, [
        { label: 'Close', class: 'btn-outline', action: () => {
          if (modalBox) modalBox.style.maxWidth = '';
          this.closeModal();
        }},
        { label: 'Upload File Now 📤', class: 'btn-primary', action: () => this.showImportMappingsModal() }
      ]);

      // Tab switcher inside modal
      const tabHeaders = document.getElementById('struct-tab-btn-headers');
      const tabJson = document.getElementById('struct-tab-btn-json');
      const tabExcel = document.getElementById('struct-tab-btn-excel');
      const paneHeaders = document.getElementById('struct-pane-headers');
      const paneJson = document.getElementById('struct-pane-json');
      const paneExcel = document.getElementById('struct-pane-excel');

      const switchTab = (activeBtn, activePane) => {
        [tabHeaders, tabJson, tabExcel].forEach(b => b.classList.remove('active'));
        [paneHeaders, paneJson, paneExcel].forEach(p => p.style.display = 'none');
        activeBtn.classList.add('active');
        activePane.style.display = 'block';
      };

      tabHeaders?.addEventListener('click', () => switchTab(tabHeaders, paneHeaders));
      tabJson?.addEventListener('click', () => switchTab(tabJson, paneJson));
      tabExcel?.addEventListener('click', () => switchTab(tabExcel, paneExcel));

      // Copy JSON button
      document.getElementById('btn-struct-copy-json')?.addEventListener('click', () => {
        const jsonCode = `[
  {
    "sourceCol": "SRC_CUST_ID",
    "targetCol": "customer_id",
    "dataType": "VARCHAR(50)",
    "rule": "TRIM(UPPER(SRC_CUST_ID))",
    "nullable": "NO",
    "description": "Primary unique identifier for customer record"
  },
  {
    "sourceCol": "FIRST_NM",
    "targetCol": "first_name",
    "dataType": "VARCHAR(100)",
    "rule": "INITCAP(TRIM(FIRST_NM))",
    "nullable": "YES",
    "description": "Customer given first name"
  },
  {
    "sourceCol": "EMAIL_ADDR",
    "targetCol": "email_address",
    "dataType": "VARCHAR(255)",
    "rule": "LOWER(TRIM(EMAIL_ADDR))",
    "nullable": "YES",
    "description": "Validated customer contact email address"
  }
]`;
        navigator.clipboard.writeText(jsonCode).then(() => {
          this.showToast('Sample JSON copied to clipboard', 'success');
        });
      });

      // Download buttons
      document.getElementById('btn-dl-tpl-json')?.addEventListener('click', () => this.downloadSampleMappingsJson());
      document.getElementById('btn-dl-tpl-xlsx')?.addEventListener('click', () => this.downloadSampleMappingsExcel());
      document.getElementById('btn-dl-tpl-csv')?.addEventListener('click', () => this.downloadSampleMappingsCsv());
    },

    showImportMappingsModal() {
      const modalBox = document.getElementById('modal-dialog-box');
      if (modalBox) modalBox.style.maxWidth = '780px';
      this._pendingMappingImports = null;

      this.openModal('Upload Source-to-Target Column Mappings', `
        <div style="font-size: 13px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; background: rgba(37, 99, 235, 0.06); padding: 10px 14px; border-radius: var(--border-radius-sm); border: 1px solid rgba(37, 99, 235, 0.2); flex-wrap: wrap; gap: 8px;">
            <div>
              <strong>Accepted Formats:</strong> JSON (<code>.json</code>), Excel (<code>.xlsx</code>, <code>.xls</code>), CSV (<code>.csv</code>)
            </div>
            <button class="btn btn-outline btn-sm" id="btn-modal-open-structure" style="font-size: 11px;">📋 View Structure & Templates</button>
          </div>

          <div class="form-group" style="margin-bottom: 16px;">
            <label class="form-label required">Select File from Computer</label>
            <input type="file" id="input-mapping-file" class="form-control" accept=".json,.xlsx,.xls,.csv" style="padding: 7px 10px;">
            <div class="form-text">Upload a JSON array, Excel sheet, or CSV export. Files are processed entirely locally and offline in your browser.</div>
          </div>

          <div class="form-group" style="margin-bottom: 16px;">
            <label class="form-label">Import Mode</label>
            <div style="display: flex; gap: 20px; align-items: center; margin-top: 6px; flex-wrap: wrap;">
              <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-weight: normal; margin: 0;">
                <input type="radio" name="mapping-import-mode" value="append" checked>
                <span><strong>Append</strong> to current mappings (keep existing rows, add new)</span>
              </label>
              <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-weight: normal; margin: 0;">
                <input type="radio" name="mapping-import-mode" value="replace">
                <span><strong>Replace</strong> all current mappings (overwrite existing)</span>
              </label>
            </div>
          </div>

          <!-- Live Preview Area -->
          <div id="mapping-import-preview-box" style="display: none; margin-top: 16px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <span style="font-weight: 700; font-size: 13px;" id="mapping-preview-title">Parsed Mappings Preview</span>
              <span class="badge badge-info" id="mapping-preview-badge">0 valid rows</span>
            </div>
            <div class="table-responsive" style="max-height: 200px; overflow: auto; border: 1px solid var(--surface-border); border-radius: var(--border-radius-sm);">
              <table class="table-custom" style="font-size: 11px; margin: 0;">
                <thead>
                  <tr>
                    <th>Source Column</th>
                    <th>Target Column</th>
                    <th>Data Type</th>
                    <th>Transformation Logic</th>
                    <th>Nullable?</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody id="tbody-mapping-import-preview"></tbody>
              </table>
            </div>
          </div>
        </div>
      `, [
        { label: 'Cancel', class: 'btn-outline', action: () => {
          if (modalBox) modalBox.style.maxWidth = '';
          this.closeModal();
        }},
        { label: 'Confirm Import', class: 'btn-primary', id: 'btn-confirm-mapping-import', action: () => {
          if (!this._pendingMappingImports || this._pendingMappingImports.length === 0) {
            this.showToast('Please select a valid JSON, Excel, or CSV file first', 'warning');
            return;
          }
          this.syncDocFromForm();
          const mode = document.querySelector('input[name="mapping-import-mode"]:checked')?.value || 'append';
          
          if (!this.currentDoc.dataSource) {
            this.currentDoc.dataSource = {};
          }

          if (mode === 'replace') {
            this.currentDoc.dataSource.mappings = [...this._pendingMappingImports];
          } else {
            const existing = this.currentDoc.dataSource.mappings || [];
            this.currentDoc.dataSource.mappings = [...existing, ...this._pendingMappingImports];
          }

          this.updateEditorMappingsTable();
          if (modalBox) modalBox.style.maxWidth = '';
          this.closeModal();
          this.showToast(`Successfully imported ${this._pendingMappingImports.length} column mappings (${mode === 'replace' ? 'replaced' : 'appended'})`, 'success');
          this._pendingMappingImports = null;
        }}
      ]);

      document.getElementById('btn-modal-open-structure')?.addEventListener('click', () => {
        this.showMappingStructureModal();
      });

      const fileInput = document.getElementById('input-mapping-file');
      fileInput?.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');
        const isJson = file.name.endsWith('.json');

        const reader = new FileReader();

        if (isExcel) {
          reader.readAsArrayBuffer(file);
          reader.onload = (evt) => {
            try {
              if (!window.XLSX) {
                this.showToast('SheetJS (xlsx) library not loaded', 'error');
                return;
              }
              const data = new Uint8Array(evt.target.result);
              const workbook = XLSX.read(data, { type: 'array' });
              const sheetName = workbook.SheetNames[0];
              const rawRecords = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
              this.handleParsedMappingRecords(rawRecords);
            } catch (err) {
              this.showToast('Error reading Excel file: ' + err.message, 'error');
            }
          };
        } else if (isJson) {
          reader.readAsText(file);
          reader.onload = (evt) => {
            try {
              let parsed = JSON.parse(evt.target.result);
              let rawRecords = [];
              if (Array.isArray(parsed)) {
                rawRecords = parsed;
              } else if (parsed.mappings && Array.isArray(parsed.mappings)) {
                rawRecords = parsed.mappings;
              } else if (parsed.columns && Array.isArray(parsed.columns)) {
                rawRecords = parsed.columns;
              } else if (parsed.dataSource && parsed.dataSource.mappings && Array.isArray(parsed.dataSource.mappings)) {
                rawRecords = parsed.dataSource.mappings;
              } else if (typeof parsed === 'object') {
                rawRecords = Object.values(parsed).filter(v => typeof v === 'object');
              }
              this.handleParsedMappingRecords(rawRecords);
            } catch (err) {
              this.showToast('Invalid JSON file format: ' + err.message, 'error');
            }
          };
        } else {
          // CSV
          reader.readAsText(file);
          reader.onload = (evt) => {
            try {
              if (window.XLSX) {
                const workbook = XLSX.read(evt.target.result, { type: 'string' });
                const sheetName = workbook.SheetNames[0];
                const rawRecords = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
                this.handleParsedMappingRecords(rawRecords);
              } else {
                const rawRecords = this.parseCsvText(evt.target.result);
                this.handleParsedMappingRecords(rawRecords);
              }
            } catch (err) {
              this.showToast('Error parsing CSV file: ' + err.message, 'error');
            }
          };
        }
      });
    },

    handleParsedMappingRecords(rawRecords) {
      if (!Array.isArray(rawRecords) || rawRecords.length === 0) {
        this.showToast('No records found in uploaded file', 'warning');
        return;
      }

      const normalized = rawRecords
        .map(rec => this.normalizeMappingRecord(rec))
        .filter(Boolean);

      if (normalized.length === 0) {
        this.showToast('No matching mapping columns found. Please check expected headers.', 'error');
        return;
      }

      this._pendingMappingImports = normalized;

      const previewBox = document.getElementById('mapping-import-preview-box');
      const previewBadge = document.getElementById('mapping-preview-badge');
      const tbody = document.getElementById('tbody-mapping-import-preview');
      const confirmBtn = document.getElementById('btn-confirm-mapping-import');

      if (previewBox && tbody) {
        previewBox.style.display = 'block';
        if (previewBadge) previewBadge.textContent = `${normalized.length} valid rows detected`;
        if (confirmBtn) confirmBtn.textContent = `Confirm Import (${normalized.length} Rows)`;

        const sampleRows = normalized.slice(0, 5);
        tbody.innerHTML = sampleRows.map(m => `
          <tr>
            <td><strong>${this.escapeHtml(m.sourceCol || '')}</strong></td>
            <td><strong>${this.escapeHtml(m.targetCol || '')}</strong></td>
            <td><code>${this.escapeHtml(m.dataType || '')}</code></td>
            <td>${this.escapeHtml(m.rule || '')}</td>
            <td><span class="badge ${m.nullable === 'YES' ? 'badge-warning' : 'badge-info'}">${this.escapeHtml(m.nullable || 'NO')}</span></td>
            <td>${this.escapeHtml(m.description || '')}</td>
          </tr>
        `).join('') + (normalized.length > 5 ? `<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 8px;">... and ${normalized.length - 5} more rows</td></tr>` : '');
      }
    },

    exportMappingsToExcel() {
      this.syncDocFromForm();
      const mappings = this.currentDoc?.dataSource?.mappings || [];
      if (mappings.length === 0) {
        this.showToast('No column mappings to export', 'warning');
        return;
      }
      if (!window.XLSX) {
        this.showToast('Excel library not loaded', 'error');
        return;
      }
      const data = mappings.map(m => ({
        'Source Column': m.sourceCol,
        'Target Column': m.targetCol,
        'Data Type': m.dataType,
        'Transformation Logic': m.rule,
        'Nullable?': m.nullable,
        'Description': m.description
      }));
      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'ColumnMappings');
      const filename = `${this.currentDoc?.id || 'document'}_mappings.xlsx`;
      XLSX.writeFile(wb, filename);
      this.showToast('Column mappings exported to Excel', 'success');
    },

    downloadSampleMappingsJson() {
      const sample = [
        {
          sourceCol: "SRC_CUST_ID",
          targetCol: "customer_id",
          dataType: "VARCHAR(50)",
          rule: "TRIM(UPPER(SRC_CUST_ID))",
          nullable: "NO",
          description: "Primary unique identifier for customer record"
        },
        {
          sourceCol: "FIRST_NM",
          targetCol: "first_name",
          dataType: "VARCHAR(100)",
          rule: "INITCAP(TRIM(FIRST_NM))",
          nullable: "YES",
          description: "Customer given first name"
        },
        {
          sourceCol: "LAST_NM",
          targetCol: "last_name",
          dataType: "VARCHAR(100)",
          rule: "INITCAP(TRIM(LAST_NM))",
          nullable: "NO",
          description: "Customer family last name"
        },
        {
          sourceCol: "EMAIL_ADDR",
          targetCol: "email_address",
          dataType: "VARCHAR(255)",
          rule: "LOWER(TRIM(EMAIL_ADDR))",
          nullable: "YES",
          description: "Standardized customer email address"
        },
        {
          sourceCol: "SIGNUP_DT",
          targetCol: "registration_timestamp",
          dataType: "TIMESTAMP_NTZ",
          rule: "TO_TIMESTAMP_NTZ(SIGNUP_DT, 'YYYY-MM-DD HH24:MI:SS')",
          nullable: "NO",
          description: "Account registration datetime in UTC"
        }
      ];
      const blob = new Blob([JSON.stringify(sample, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'dqd_mappings_template.json';
      a.click();
    },

    downloadSampleMappingsExcel() {
      if (!window.XLSX) {
        this.showToast('Excel library not loaded', 'error');
        return;
      }
      const sample = [
        {
          "Source Column": "SRC_CUST_ID",
          "Target Column": "customer_id",
          "Data Type": "VARCHAR(50)",
          "Transformation Logic": "TRIM(UPPER(SRC_CUST_ID))",
          "Nullable?": "NO",
          "Description": "Primary unique identifier for customer record"
        },
        {
          "Source Column": "FIRST_NM",
          "Target Column": "first_name",
          "Data Type": "VARCHAR(100)",
          "Transformation Logic": "INITCAP(TRIM(FIRST_NM))",
          "Nullable?": "YES",
          "Description": "Customer given first name"
        },
        {
          "Source Column": "LAST_NM",
          "Target Column": "last_name",
          "Data Type": "VARCHAR(100)",
          "Transformation Logic": "INITCAP(TRIM(LAST_NM))",
          "Nullable?": "NO",
          "Description": "Customer family last name"
        },
        {
          "Source Column": "EMAIL_ADDR",
          "Target Column": "email_address",
          "Data Type": "VARCHAR(255)",
          "Transformation Logic": "LOWER(TRIM(EMAIL_ADDR))",
          "Nullable?": "YES",
          "Description": "Standardized customer email address"
        },
        {
          "Source Column": "SIGNUP_DT",
          "Target Column": "registration_timestamp",
          "Data Type": "TIMESTAMP_NTZ",
          "Transformation Logic": "TO_TIMESTAMP_NTZ(SIGNUP_DT, 'YYYY-MM-DD HH24:MI:SS')",
          "Nullable?": "NO",
          "Description": "Account registration datetime in UTC"
        }
      ];
      const ws = XLSX.utils.json_to_sheet(sample);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'ColumnMappings');
      XLSX.writeFile(wb, 'dqd_mappings_template.xlsx');
    },

    downloadSampleMappingsCsv() {
      const csv = `"Source Column","Target Column","Data Type","Transformation Logic","Nullable?","Description"
"SRC_CUST_ID","customer_id","VARCHAR(50)","TRIM(UPPER(SRC_CUST_ID))","NO","Primary unique identifier for customer record"
"FIRST_NM","first_name","VARCHAR(100)","INITCAP(TRIM(FIRST_NM))","YES","Customer given first name"
"LAST_NM","last_name","VARCHAR(100)","INITCAP(TRIM(LAST_NM))","NO","Customer family last name"
"EMAIL_ADDR","email_address","VARCHAR(255)","LOWER(TRIM(EMAIL_ADDR))","YES","Standardized customer email address"
"SIGNUP_DT","registration_timestamp","TIMESTAMP_NTZ","TO_TIMESTAMP_NTZ(SIGNUP_DT, 'YYYY-MM-DD HH24:MI:SS')","NO","Account registration datetime in UTC"`;
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'dqd_mappings_template.csv';
      a.click();
    },

    renderEditorSqlQueriesCardsHtml() {
      const doc = this.currentDoc;
      if (!doc || !Array.isArray(doc.sqlQueries)) {
        if (doc) doc.sqlQueries = [];
      }
      if (!doc || doc.sqlQueries.length === 0) {
        return `<div class="brk-empty-optional" style="text-align:center; padding:24px;">No SQL queries added yet. Click <strong>"➕ Add SQL Query"</strong> to add one.</div>`;
      }

      return doc.sqlQueries.map((q, idx) => `
        <div class="card sql-query-card" data-idx="${idx}" style="margin-bottom: 20px; border: 1px solid var(--surface-border-strong); box-shadow: var(--shadow-sm);">
          <div class="card-header" style="flex-wrap: wrap; gap: 10px; background: var(--surface-alt);">
            <div style="display: flex; align-items: center; gap: 10px; flex: 1; min-width: 280px; flex-wrap: wrap;">
              <span class="badge badge-info" style="font-size: 11px; font-weight: 700;">Query #${idx + 1}</span>
              <input type="text" class="form-control form-control-sm sql-q-title" value="${this.escapeHtml(q.title || `Query ${idx + 1}`)}" placeholder="e.g. Primary Assertion / Defect Extraction" style="font-weight: 700; width: 280px;" title="Click to rename query">
              <select class="form-control form-control-sm sql-q-dialect" style="width: 140px;" title="Select SQL dialect">
                <option value="Snowflake" ${q.dialect === 'Snowflake' ? 'selected' : ''}>Snowflake</option>
                <option value="Trino" ${q.dialect === 'Trino' ? 'selected' : ''}>Trino</option>
                <option value="BigQuery" ${q.dialect === 'BigQuery' ? 'selected' : ''}>BigQuery</option>
                <option value="Databricks" ${q.dialect === 'Databricks' ? 'selected' : ''}>Databricks</option>
                <option value="PostgreSQL" ${q.dialect === 'PostgreSQL' ? 'selected' : ''}>PostgreSQL</option>
                <option value="MySQL" ${q.dialect === 'MySQL' ? 'selected' : ''}>MySQL</option>
                <option value="SQL Server" ${q.dialect === 'SQL Server' ? 'selected' : ''}>SQL Server</option>
                <option value="ANSI SQL" ${q.dialect === 'ANSI SQL' ? 'selected' : ''}>ANSI SQL</option>
              </select>
            </div>
            <div style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
              <button class="btn btn-outline btn-sm btn-format-query-sql" data-idx="${idx}" title="Beautify & capitalize SQL keywords">🎨 Format</button>
              <button class="btn btn-outline btn-sm btn-lint-query-sql" data-idx="${idx}" title="Run dialect-aware SQL linter">🔎 Lint</button>
              <button class="btn btn-outline btn-sm btn-diff-query-sql" data-idx="${idx}" title="Compare this query side-by-side">⚖️ Diff</button>
              <button class="btn btn-outline btn-sm btn-toggle-syntax-preview" data-idx="${idx}" title="Toggle syntax-highlighted preview">👁️ Syntax</button>
              <button class="btn btn-outline btn-sm btn-copy-query-sql" data-idx="${idx}" title="Copy this SQL query">📋 Copy</button>
              <button class="btn btn-outline btn-sm btn-find-query-sql" data-idx="${idx}" title="Search in this SQL query">🔍 Find</button>
              ${doc.sqlQueries.length > 1 ? `<button class="btn btn-outline btn-sm btn-delete-query-card" data-idx="${idx}" style="color: #ef4444;" title="Remove this query">🗑️ Remove</button>` : ''}
            </div>
          </div>
          <div class="card-body" style="padding: 0;">
            <div class="sql-editor-container">
              <div class="sql-editor-toolbar">
                <div class="sql-toolbar-left">
                  <span>Dialect: <strong class="sql-lbl-dialect-card">${this.escapeHtml(q.dialect || 'Snowflake')}</strong></span>
                  <span style="opacity: 0.5;">|</span>
                  <span class="sql-lbl-stats-card">0 lines</span>
                </div>
                <div class="sql-toolbar-right">
                  <span style="font-size: 11px; opacity: 0.8;">Exact SQL Preserved. No execution.</span>
                </div>
              </div>
              <div class="sql-editor-body">
                <div class="sql-line-numbers sql-line-numbers-card" data-idx="${idx}">1</div>
                <textarea class="sql-input-area sql-q-textarea" data-idx="${idx}" spellcheck="false" placeholder="-- Enter SQL validation assertion here...&#10;SELECT * FROM table WHERE condition;">${this.escapeHtml(q.query || '')}</textarea>
              </div>
              <div class="sql-syntax-preview sql-syntax-preview-card" data-idx="${idx}"></div>
            </div>
            <div class="sql-extracted-bar" data-idx="${idx}" style="display: none;"></div>
            <div class="sql-lint-results" data-idx="${idx}" style="display: none;"></div>
            <div style="padding: 10px 16px; background: var(--surface-color); border-top: 1px solid var(--surface-border);">
              <div class="form-group" style="margin-bottom: 0;">
                <label class="form-label" style="font-size: 11px;">Query Notes & Execution Purpose</label>
                <input type="text" class="form-control form-control-sm sql-q-notes" value="${this.escapeHtml(q.notes || '')}" placeholder="e.g. Primary count assertion, or defect sample query for investigation">
              </div>
            </div>
          </div>
        </div>
      `).join('');
    },

    updateEditorSqlQueriesView() {
      const container = document.getElementById('container-sql-query-cards');
      if (!container) return;
      container.innerHTML = this.renderEditorSqlQueriesCardsHtml();
      
      const badge = document.getElementById('badge-sql-query-count');
      if (badge && this.currentDoc?.sqlQueries) {
        const count = this.currentDoc.sqlQueries.length;
        badge.textContent = `${count} ${count === 1 ? 'Query' : 'Queries'}`;
      }

      this.bindEditorSqlQueries();
    },

    bindEditorSqlQueries() {
      const container = document.getElementById('container-sql-query-cards');
      if (!container) return;

      // Wire up each query card
      container.querySelectorAll('.sql-query-card').forEach(card => {
        const idx = parseInt(card.dataset.idx, 10);
        const textarea = card.querySelector('.sql-q-textarea');
        const lineNumbers = card.querySelector('.sql-line-numbers-card');
        const stats = card.querySelector('.sql-lbl-stats-card');
        const dialectSelect = card.querySelector('.sql-q-dialect');
        const dialectLabel = card.querySelector('.sql-lbl-dialect-card');

        if (textarea && lineNumbers && stats) {
          const updateLines = () => {
            const lines = (textarea.value.match(/\n/g) || []).length + 1;
            let numStr = '';
            for (let i = 1; i <= lines; i++) numStr += i + '\n';
            lineNumbers.textContent = numStr;
            stats.textContent = lines + ' line' + (lines > 1 ? 's' : '');
            this.renderSqlCardExtractedPreview?.(card, textarea.value);
          };
          textarea.addEventListener('input', updateLines);
          updateLines();
        }

        if (dialectSelect && dialectLabel) {
          dialectSelect.addEventListener('change', (e) => {
            dialectLabel.textContent = e.target.value;
          });
        }
      });

      // Copy query
      container.querySelectorAll('.btn-copy-query-sql').forEach(b => {
        b.onclick = (e) => {
          const idx = parseInt(e.currentTarget.dataset.idx, 10);
          const card = container.querySelector(`.sql-query-card[data-idx="${idx}"]`);
          const text = card?.querySelector('.sql-q-textarea')?.value || '';
          navigator.clipboard.writeText(text).then(() => {
            this.showToast(`Query #${idx + 1} copied to clipboard`, 'success');
          });
        };
      });

      // Format / Beautify query
      container.querySelectorAll('.btn-format-query-sql').forEach(b => {
        b.onclick = (e) => {
          const idx = parseInt(e.currentTarget.dataset.idx, 10);
          const card = container.querySelector(`.sql-query-card[data-idx="${idx}"]`);
          const textarea = card?.querySelector('.sql-q-textarea');
          if (textarea) {
            textarea.value = typeof this.formatSqlAdvanced === 'function'
              ? this.formatSqlAdvanced(textarea.value)
              : this.beautifyTrinoSql(textarea.value);
            textarea.dispatchEvent(new Event('input'));
            const preview = card?.querySelector('.sql-syntax-preview');
            if (preview && preview.classList.contains('active')) {
              preview.innerHTML = this.highlightTrinoSql(textarea.value);
            }
            this.showToast(`Query #${idx + 1} formatted & capitalized`, 'success');
          }
        };
      });

      // Dialect Linter (#3)
      container.querySelectorAll('.btn-lint-query-sql').forEach(b => {
        b.onclick = (e) => {
          const idx = parseInt(e.currentTarget.dataset.idx, 10);
          const card = container.querySelector(`.sql-query-card[data-idx="${idx}"]`);
          const textarea = card?.querySelector('.sql-q-textarea');
          const dialect = card?.querySelector('.sql-q-dialect')?.value || 'Trino';
          const out = card?.querySelector('.sql-lint-results');
          if (!textarea || !out || typeof this.lintSqlQuery !== 'function') return;
          const issues = this.lintSqlQuery(textarea.value, dialect);
          out.innerHTML = this.renderSqlLintResultsHtml(issues);
          out.style.display = 'flex';
        };
      });

      // Diff SQL (#3)
      container.querySelectorAll('.btn-diff-query-sql').forEach(b => {
        b.onclick = (e) => {
          const idx = parseInt(e.currentTarget.dataset.idx, 10);
          this.openSqlDiffModal?.(idx);
        };
      });

      // Toggle Syntax Highlight Preview
      container.querySelectorAll('.btn-toggle-syntax-preview').forEach(b => {
        b.onclick = (e) => {
          const idx = parseInt(e.currentTarget.dataset.idx, 10);
          const card = container.querySelector(`.sql-query-card[data-idx="${idx}"]`);
          const preview = card?.querySelector('.sql-syntax-preview');
          const textarea = card?.querySelector('.sql-q-textarea');
          if (preview && textarea) {
            if (preview.classList.contains('active')) {
              preview.classList.remove('active');
              b.classList.remove('btn-primary');
              b.classList.add('btn-outline');
            } else {
              preview.innerHTML = this.highlightTrinoSql(textarea.value);
              preview.classList.add('active');
              b.classList.remove('btn-outline');
              b.classList.add('btn-primary');
            }
          }
        };
      });

      // Find in query
      container.querySelectorAll('.btn-find-query-sql').forEach(b => {
        b.onclick = async (e) => {
          const idx = parseInt(e.currentTarget.dataset.idx, 10);
          const card = container.querySelector(`.sql-query-card[data-idx="${idx}"]`);
          const textarea = card?.querySelector('.sql-q-textarea');
          if (!textarea) return;
          const query = await this.showPromptModal('Search term in SQL query:', '', 'Find in SQL', 'Enter keyword...');
          if (query) {
            const pos = textarea.value.toLowerCase().indexOf(query.toLowerCase());
            if (pos >= 0) {
              textarea.focus();
              textarea.setSelectionRange(pos, pos + query.length);
              this.showToast(`Found "${query}" at position ${pos}`, 'info');
            } else {
              this.showToast(`"${query}" not found in query`, 'warning');
            }
          }
        };
      });

      // Delete query
      container.querySelectorAll('.btn-delete-query-card').forEach(b => {
        b.onclick = (e) => {
          this.syncDocFromForm();
          const idx = parseInt(e.currentTarget.dataset.idx, 10);
          if (this.currentDoc?.sqlQueries && this.currentDoc.sqlQueries.length > 1) {
            this.currentDoc.sqlQueries.splice(idx, 1);
            this.updateEditorSqlQueriesView();
            this.showToast('SQL query removed', 'info');
          }
        };
      });

      // Global buttons inside Step 4
      const addBtn = document.getElementById('btn-add-new-sql-query');
      if (addBtn) {
        addBtn.onclick = () => {
          this.syncDocFromForm();
          if (!this.currentDoc.sqlQueries) this.currentDoc.sqlQueries = [];
          const num = this.currentDoc.sqlQueries.length + 1;
          this.currentDoc.sqlQueries.push({
            id: `Q-${num}`,
            title: `Query ${num}: Validation Assertion`,
            dialect: this.currentDoc.sqlQueries[0]?.dialect || 'Snowflake',
            query: '',
            notes: ''
          });
          this.updateEditorSqlQueriesView();
          this.showToast(`Added Query #${num}`, 'success');
        };
      }

      const copyAllBtn = document.getElementById('btn-copy-all-sql-queries');
      if (copyAllBtn) {
        copyAllBtn.onclick = () => {
          this.syncDocFromForm();
          const queries = this.currentDoc?.sqlQueries || [];
          if (queries.length === 0) {
            this.showToast('No queries to copy', 'warning');
            return;
          }
          const allSql = queries.map((q, idx) => `/* ========================================================
   QUERY ${idx + 1}: ${q.title || `Query ${idx + 1}`}
   Dialect: ${q.dialect || 'SQL'}
   ${q.notes ? `Note: ${q.notes}` : ''}
   ======================================================== */
${q.query || '-- No SQL specified'}
`).join('\n\n');
          navigator.clipboard.writeText(allSql).then(() => {
            this.showToast('All SQL queries copied to clipboard', 'success');
          });
        };
      }
    },

    bindNotesEditor(container) {
      const editor = document.getElementById('doc-notes-editor');
      if (!editor) return;

      const wordCountEl = document.getElementById('notes-word-count');
      const charCountEl = document.getElementById('notes-char-count');
      const statusBadge = document.getElementById('notes-badge-status');

      const updateStats = () => {
        const text = (editor.innerText || editor.textContent || '').replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
        const charCount = text.length;
        const words = text ? text.split(/\s+/).filter(Boolean) : [];
        const wordCount = words.length;

        if (wordCountEl) wordCountEl.textContent = `📊 ${wordCount} word${wordCount === 1 ? '' : 's'}`;
        if (charCountEl) charCountEl.textContent = `🔤 ${charCount} char${charCount === 1 ? '' : 's'}`;
        if (statusBadge) {
          statusBadge.textContent = wordCount > 0 ? 'Documented' : 'Drafting';
          statusBadge.className = `badge ${wordCount > 0 ? 'badge-passed' : 'badge-info'}`;
        }
        editor.setAttribute('data-empty', charCount === 0 ? 'true' : 'false');
      };

      const rawNotes = (this.currentDoc && typeof this.currentDoc.notes === 'string') ? this.currentDoc.notes : '';
      editor.innerHTML = typeof this.sanitizeRichHtml === 'function' ? this.sanitizeRichHtml(rawNotes) : rawNotes;
      updateStats();

      // Listen for typing and input
      editor.addEventListener('input', () => {
        updateStats();
        if (this.currentDoc) {
          this.currentDoc.notes = editor.innerHTML;
        }
        this.updateStepperRailState();
      });

      // Insert HTML at cursor
      const insertHtmlAtCursor = (html) => {
        editor.focus();
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0) {
          let range = sel.getRangeAt(0);
          if (!editor.contains(range.commonAncestorContainer)) {
            range = document.createRange();
            range.selectNodeContents(editor);
            range.collapse(false);
            sel.removeAllRanges();
            sel.addRange(range);
          }
          range.deleteContents();
          const temp = document.createElement('div');
          temp.innerHTML = html;
          const frag = document.createDocumentFragment();
          let node, lastNode;
          while ((node = temp.firstChild)) {
            lastNode = frag.appendChild(node);
          }
          range.insertNode(frag);
          if (lastNode) {
            range = range.cloneRange();
            range.setStartAfter(lastNode);
            range.collapse(true);
            sel.removeAllRanges();
            sel.addRange(range);
          }
        } else {
          editor.innerHTML += html;
        }
        editor.dispatchEvent(new Event('input', { bubbles: true }));
      };

      // Toolbar Command Buttons
      container.querySelectorAll('.notes-tool-btn[data-command]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          const cmd = btn.dataset.command;
          if (cmd) {
            document.execCommand(cmd, false, null);
            editor.focus();
            editor.dispatchEvent(new Event('input', { bubbles: true }));
          }
        });
      });

      // Block Format Dropdown
      const formatSelect = document.getElementById('notes-format-block-select');
      if (formatSelect) {
        formatSelect.addEventListener('change', (e) => {
          const val = e.target.value;
          if (val) {
            if (val === 'p' || val === 'h1' || val === 'h2' || val === 'h3' || val === 'blockquote' || val === 'pre') {
              document.execCommand('formatBlock', false, `<${val}>`);
            }
            editor.focus();
            editor.dispatchEvent(new Event('input', { bubbles: true }));
          }
        });
      }

      // Foreground Color Picker
      const foreColorInp = document.getElementById('notes-input-fore-color');
      if (foreColorInp) {
        foreColorInp.addEventListener('input', (e) => {
          document.execCommand('foreColor', false, e.target.value);
          editor.focus();
          editor.dispatchEvent(new Event('input', { bubbles: true }));
        });
      }

      // Background Highlight Color Picker
      const bgColorInp = document.getElementById('notes-input-bg-color');
      if (bgColorInp) {
        bgColorInp.addEventListener('input', (e) => {
          document.execCommand('hiliteColor', false, e.target.value);
          editor.focus();
          editor.dispatchEvent(new Event('input', { bubbles: true }));
        });
      }

      // Inline Code Button
      document.getElementById('btn-notes-inline-code')?.addEventListener('click', (e) => {
        e.preventDefault();
        const sel = window.getSelection();
        const selectedText = sel ? sel.toString() : '';
        if (selectedText) {
          insertHtmlAtCursor(`<code>${this.escapeHtml(selectedText)}</code>`);
        } else {
          insertHtmlAtCursor(`<code>code_identifier</code>`);
        }
      });

      // Insert Table Button (3x3 with headers)
      document.getElementById('btn-notes-insert-table')?.addEventListener('click', (e) => {
        e.preventDefault();
        const tableHtml = `<table><thead><tr><th>Item / Parameter</th><th>Specification / Value</th><th>Status / Verification</th></tr></thead><tbody><tr><td>Data Grain &amp; Freshness</td><td>Daily 06:00 UTC batch</td><td>Verified PASS</td></tr><tr><td>Partition Key</td><td>event_date (YYYY-MM-DD)</td><td>Active Index</td></tr></tbody></table><p><br></p>`;
        insertHtmlAtCursor(tableHtml);
      });

      // Insert Link Button
      document.getElementById('btn-notes-insert-link')?.addEventListener('click', async (e) => {
        e.preventDefault();
        const url = await this.showPromptModal('Enter link URL (e.g. https://wiki.enterprise.com/runbook):', '', 'Insert Link', 'https://...');
        if (url && url.trim()) {
          const sel = window.getSelection();
          const selectedText = sel ? sel.toString() : '';
          const label = selectedText || (await this.showPromptModal('Enter link text:', url.trim(), 'Link Label')) || url.trim();
          insertHtmlAtCursor(`<a href="${this.escapeHtml(url.trim())}" target="_blank" rel="noopener noreferrer">${this.escapeHtml(label)}</a> `);
        }
      });

      // Callouts Select
      const calloutSelect = document.getElementById('notes-callout-select');
      if (calloutSelect) {
        calloutSelect.addEventListener('change', (e) => {
          const type = e.target.value;
          if (!type) return;

          const configs = {
            info: { icon: 'ℹ️', label: 'Technical Note', text: 'Document any design assumptions, pipeline quirks, or operational conditions here.' },
            warning: { icon: '⚠️', label: 'Operational Caveat', text: 'Important alert: upstream delays or edge-case anomalies to be aware of.' },
            success: { icon: '✅', label: 'Audit Verification', text: 'Confirmation of data reconciliation and stakeholder compliance sign-off.' },
            danger: { icon: '🔥', label: 'Critical Alert', text: 'Immediate remediation step if validation failure threshold is exceeded.' }
          };

          const cfg = configs[type] || configs.info;
          const calloutHtml = `<div class="note-callout note-callout-${type}"><strong>${cfg.icon} ${cfg.label}:</strong> ${cfg.text}</div><p><br></p>`;
          insertHtmlAtCursor(calloutHtml);
          calloutSelect.value = '';
        });
      }

      // Starter Templates Buttons
      container.querySelectorAll('.btn-note-template').forEach(btn => {
        btn.addEventListener('click', () => {
          const tplKey = btn.dataset.tpl;
          let tplHtml = '';

          if (tplKey === 'handover') {
            tplHtml = `<h3>📋 Operational Handover Runbook</h3><p><strong>Primary On-Call Contact:</strong> Data Quality Engineering Team (#dq-ops-support)<br><strong>Handover Date:</strong> ${new Date().toLocaleDateString()}</p><div class="note-callout note-callout-info"><strong>ℹ️ Key Service SLA:</strong> Nightly SLA execution cut-off is 05:00 UTC. Upstream Trino query duration should not exceed 180 seconds.</div><ul><li><strong>Pipeline Schedule:</strong> Triggered via Airflow DAG <code>dag_dq_daily_verification</code>.</li><li><strong>Threshold Violation:</strong> If defect count &gt; 0, trigger alert to PagerDuty and halt downstream Mart ingestion.</li><li><strong>Backfill Procedure:</strong> Re-run staging backfill task with partition parameter <code>--date YYYY-MM-DD</code>.</li></ul><p><br></p>`;
          } else if (tplKey === 'caveats') {
            tplHtml = `<h3>⚠️ Known Pipeline Caveats &amp; Data Quirks</h3><div class="note-callout note-callout-warning"><strong>⚠️ Historical Schema Variance:</strong> Records prior to Q3 2024 use legacy customer key formats without ISO prefix.</div><ul><li><strong>Nullability Note:</strong> <code>account_tier</code> can legitimately be NULL for guest checkout sessions.</li><li><strong>Timezone Handling:</strong> All raw source timestamps are stored in UTC; business reporting models convert to EST.</li><li><strong>Partition Pruning:</strong> Ensure all audit queries include <code>event_date &gt;= CURRENT_DATE - INTERVAL '30' DAY</code> to prevent full table scans.</li></ul><p><br></p>`;
          } else if (tplKey === 'rca') {
            tplHtml = `<h3>🔍 Root Cause Analysis (RCA) Incident Record</h3><p><strong>Incident Ref:</strong> INC-${Math.floor(10000 + Math.random() * 90000)} &bull; <strong>Severity:</strong> Medium (P2)</p><blockquote><strong>Summary of Issue:</strong> Intermittent duplication detected in staging customer dimension table due to concurrent Kafka consumer rebalances.</blockquote><p><strong>Remediation Actions Taken:</strong></p><ol><li>Applied idempotent merge pattern on surrogate key <code>customer_sk</code>.</li><li>Added Trino uniqueness validation assertion rule to pre-load check gate.</li><li>Backfilled impacted date partitions.</li></ol><p><br></p>`;
          } else if (tplKey === 'audit') {
            tplHtml = `<h3>🛡️ Governance &amp; Regulatory Audit Observations</h3><p><strong>Compliance Standard:</strong> Enterprise Data Quality &amp; BCBS 239 Governance Framework</p><div class="note-callout note-callout-success"><strong>✅ Audit Status: Verified:</strong> 100% of Critical Data Elements (CDEs) mapped to validation rules with zero active defect breaches.</div><ul><li>Source-to-target lineage fully documented across Trino and Lakehouse catalog.</li><li>PII masking policy active on sensitive customer identity columns.</li><li>Automated test execution logs archived for 365-day statutory compliance audit retention.</li></ul><p><br></p>`;
          }

          if (tplHtml) {
            insertHtmlAtCursor(tplHtml);
            this.showToast('Inserted starter template into Notes', 'info');
          }
        });
      });

      // Clear Notes Button
      document.getElementById('btn-notes-clear-all')?.addEventListener('click', async () => {
        if (await this.showConfirmModal('Are you sure you want to clear all documentation notes?', 'Clear Notes', 'Clear All', true)) {
          editor.innerHTML = '';
          updateStats();
          if (this.currentDoc) {
            this.currentDoc.notes = '';
          }
          this.updateStepperRailState();
          this.showToast('Notes cleared', 'info');
        }
      });
    },

    parseFullTablePath(rawInput) {
      if (!rawInput || typeof rawInput !== 'string') return null;
      const cleanTok = rawInput.replace(/[`"[\]]/g, '').trim();
      if (!cleanTok) return null;
      if (cleanTok.includes('.')) {
        const parts = cleanTok.split('.').map(p => p.trim().replace(/[`"[\]]/g, '')).filter(Boolean);
        if (parts.length >= 3) {
          return { catalog: parts[0], schema: parts[1], table: parts.slice(2).join('.') };
        }
        if (parts.length === 2) {
          return { catalog: '', schema: parts[0], table: parts[1] };
        }
        return parts.length === 1 ? { catalog: '', schema: '', table: parts[0] } : null;
      }
      return { catalog: '', schema: '', table: cleanTok };
    },

    formatFullTablePath(entry) {
      if (!entry) return '';
      return [entry.catalog, entry.schema, entry.table]
        .map(v => String(v || '').trim())
        .filter(Boolean)
        .join('.');
    },

    normalizeDocTableEntries(doc) {
      if (!doc || typeof doc !== 'object') return [];
      doc.dataSource = doc.dataSource || {};
      if (Array.isArray(doc.dataSource.tableEntries)) {
        return doc.dataSource.tableEntries;
      }
      const entries = [];
      const legacyCat = String(doc.dataSource.catalog || '').trim();
      const legacySch = String(doc.dataSource.schema || '').trim();
      const legacyTables = Array.isArray(doc.dataSource.tables) ? doc.dataSource.tables : [];
      legacyTables.forEach((raw, idx) => {
        const parsed = this.parseFullTablePath(String(raw || ''));
        if (!parsed) return;
        entries.push({
          id: `tbl-${idx + 1}`,
          catalog: parsed.catalog || legacyCat,
          schema: parsed.schema || legacySch,
          table: parsed.table
        });
      });
      if (entries.length === 0 && (legacyCat || legacySch)) {
        entries.push({ id: 'tbl-1', catalog: legacyCat, schema: legacySch, table: '' });
      }
      doc.dataSource.tableEntries = entries;
      return entries;
    },

    syncLegacyDataSourceFields(doc) {
      if (!doc || typeof doc !== 'object') return;
      doc.dataSource = doc.dataSource || {};
      const entries = Array.isArray(doc.dataSource.tableEntries) ? doc.dataSource.tableEntries : [];
      const first = entries[0] || {};
      doc.dataSource.catalog = first.catalog || '';
      doc.dataSource.schema = first.schema || '';
      doc.dataSource.tables = entries.map(e => String(e.table || '').trim()).filter(Boolean);
    },

    renderDataSourceTableEntriesHtml(doc) {
      const entries = this.normalizeDocTableEntries(doc);
      if (!entries.length) {
        return `<div class="src-table-empty">No target table paths added yet. Enter a <strong>Target Table Path</strong> like <code>hive.raw.table_name</code> above and click <strong>＋ Add Path</strong> (or <strong>+</strong>).</div>`;
      }
      return entries.map((entry, idx) => {
        const fullPath = this.formatFullTablePath(entry);
        return `
          <div class="src-table-entry-row" data-idx="${idx}" data-entry-id="${this.escapeHtml(entry.id || `tbl-${idx + 1}`)}">
            <div class="src-table-entry-field">
              <label class="form-label">Database / Catalog</label>
              <input type="text" class="form-control form-control-sm src-tbl-catalog" list="dl-catalogs" value="${this.escapeHtml(entry.catalog || '')}" placeholder="e.g. hive">
            </div>
            <div class="src-table-entry-field">
              <label class="form-label">Schema</label>
              <input type="text" class="form-control form-control-sm src-tbl-schema" list="dl-schemas" value="${this.escapeHtml(entry.schema || '')}" placeholder="e.g. raw">
            </div>
            <div class="src-table-entry-field">
              <label class="form-label">Table / View</label>
              <input type="text" class="form-control form-control-sm src-tbl-name" list="dl-tables" value="${this.escapeHtml(entry.table || '')}" placeholder="e.g. table_name">
            </div>
            <div class="src-table-entry-meta">
              <span class="src-full-path-pill ${fullPath ? 'is-clickable' : ''}" ${fullPath ? `data-impact-path="${this.escapeHtml(fullPath)}" role="button" tabindex="0"` : ''} title="${this.escapeHtml(fullPath ? `${fullPath} — Click to check cross-document impact` : 'Incomplete path')}">${this.escapeHtml(fullPath || '—')}</span>
              <button type="button" class="btn btn-outline btn-sm btn-remove-src-table" data-idx="${idx}" title="Remove table path">✕</button>
            </div>
          </div>
        `;
      }).join('');
    },

    renderDataSourceTableEntries(container) {
      const root = container || document;
      const listEl = root.querySelector('#src-table-paths-list') || document.getElementById('src-table-paths-list');
      if (!listEl || !this.currentDoc) return;
      listEl.innerHTML = this.renderDataSourceTableEntriesHtml(this.currentDoc);

      const badge = document.getElementById('src-table-count-badge');
      const count = (this.currentDoc.dataSource?.tableEntries || []).length;
      if (badge) badge.textContent = `${count} table${count === 1 ? '' : 's'}`;

      const updateRowPill = (row) => {
        const entry = {
          catalog: row.querySelector('.src-tbl-catalog')?.value || '',
          schema: row.querySelector('.src-tbl-schema')?.value || '',
          table: row.querySelector('.src-tbl-name')?.value || ''
        };
        const idx = Number(row.dataset.idx);
        if (this.currentDoc?.dataSource?.tableEntries && this.currentDoc.dataSource.tableEntries[idx]) {
          Object.assign(this.currentDoc.dataSource.tableEntries[idx], entry);
          this.syncLegacyDataSourceFields(this.currentDoc);
        }
        const pill = row.querySelector('.src-full-path-pill');
        if (pill) {
          const fp = this.formatFullTablePath(entry);
          pill.textContent = fp || '—';
          pill.title = fp ? `${fp} — Click to check cross-document impact` : 'Incomplete path';
          if (fp) {
            pill.dataset.impactPath = fp;
            pill.classList.add('is-clickable');
          } else {
            delete pill.dataset.impactPath;
            pill.classList.remove('is-clickable');
          }
        }
        this.updateStepperRailState();
        this.refreshLineageGraphCard?.(root);
      };

      listEl.querySelectorAll('.src-table-entry-row').forEach(row => {
        const catInp = row.querySelector('.src-tbl-catalog');
        const schInp = row.querySelector('.src-tbl-schema');
        const tblInp = row.querySelector('.src-tbl-name');
        catInp?.addEventListener('input', () => updateRowPill(row));
        schInp?.addEventListener('input', () => updateRowPill(row));
        const handleTableInput = (autoFlash) => {
          const raw = tblInp?.value || '';
          if (raw.includes('.') && autoFlash) {
            const parsed = this.parseFullTablePath(raw);
            if (parsed) {
              if (parsed.catalog && catInp) {
                catInp.value = parsed.catalog;
                catInp.classList.remove('input-auto-detected');
                void catInp.offsetWidth;
                catInp.classList.add('input-auto-detected');
              }
              if (parsed.schema && schInp) {
                schInp.value = parsed.schema;
                schInp.classList.remove('input-auto-detected');
                void schInp.offsetWidth;
                schInp.classList.add('input-auto-detected');
              }
              tblInp.value = parsed.table;
            }
          }
          updateRowPill(row);
        };
        tblInp?.addEventListener('input', () => handleTableInput(false));
        tblInp?.addEventListener('blur', () => handleTableInput(true));
        tblInp?.addEventListener('change', () => handleTableInput(true));
        tblInp?.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            handleTableInput(true);
          }
        });
        row.querySelector('.btn-remove-src-table')?.addEventListener('click', () => {
          const idx = Number(row.dataset.idx);
          if (Array.isArray(this.currentDoc?.dataSource?.tableEntries)) {
            this.currentDoc.dataSource.tableEntries.splice(idx, 1);
            this.syncLegacyDataSourceFields(this.currentDoc);
            this.renderDataSourceTableEntries(root);
            this.updateStepperRailState();
          }
        });
      });
    },

    addDataSourceTablePathsFromInput(rawVal, container) {
      if (!this.currentDoc) return 0;
      const entries = this.normalizeDocTableEntries(this.currentDoc);
      const tokens = String(rawVal || '').split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
      if (tokens.length === 0) return 0;

      let added = 0;
      tokens.forEach((tok, idx) => {
        const parsed = this.parseFullTablePath(tok);
        if (!parsed) return;
        entries.push({
          id: `tbl-${Date.now()}-${entries.length + idx}`,
          catalog: parsed.catalog,
          schema: parsed.schema,
          table: parsed.table
        });
        added++;
      });

      if (added > 0) {
        this.syncLegacyDataSourceFields(this.currentDoc);
        this.renderDataSourceTableEntries(container);
        this.updateStepperRailState();
        this.showToast(`Added ${added} table path${added === 1 ? '' : 's'}`, 'success');
      }
      return added;
    },

    parseDottedTableName(rawInput) {
      if (!rawInput || typeof rawInput !== 'string') return null;
      const trimmed = rawInput.trim();
      if (!trimmed.includes('.')) return null;

      const tokens = trimmed.split(',').map(s => s.trim()).filter(Boolean);
      if (tokens.length === 0) return null;

      let detectedCatalog = '';
      let detectedSchema = '';
      const cleanTables = [];
      let hadDots = false;

      tokens.forEach(tok => {
        const parsed = this.parseFullTablePath(tok);
        if (!parsed) return;
        if (tok.includes('.')) {
          hadDots = true;
          if (!detectedCatalog && parsed.catalog) detectedCatalog = parsed.catalog;
          if (!detectedSchema && parsed.schema) detectedSchema = parsed.schema;
        }
        cleanTables.push(parsed.table);
      });

      if (!hadDots) return null;

      return {
        catalog: detectedCatalog,
        schema: detectedSchema,
        cleanTables: cleanTables.join(', ')
      };
    },

    applyTableAutoDetection(tableInput, isSilent = false) {
      if (!tableInput) return;
      const rawVal = tableInput.value.trim();
      if (!rawVal) return;
      const added = this.addDataSourceTablePathsFromInput(rawVal);
      if (added > 0) {
        tableInput.value = '';
      } else if (!isSilent) {
        this.showToast('Enter a table path such as hive.raw.table_name', 'warning');
      }
    },

    bindDataSourceTableParser(container) {
      const root = container || document;
      this.renderDataSourceTableEntries(root);

      const tableInput = root.querySelector('#doc-input-src-tables') || document.getElementById('doc-input-src-tables');
      const addBtn = root.querySelector('#btn-add-src-table-path') || document.getElementById('btn-add-src-table-path');
      const headerAddBtn = root.querySelector('#btn-add-src-table-header') || document.getElementById('btn-add-src-table-header');

      const handleAddAction = () => {
        if (!this.currentDoc) return;
        const val = (tableInput?.value || '').trim();
        if (val) {
          if (this.addDataSourceTablePathsFromInput(val, root) > 0 && tableInput) {
            tableInput.value = '';
            tableInput.focus();
          }
          return;
        }
        const entries = this.normalizeDocTableEntries(this.currentDoc);
        entries.push({ id: `tbl-${Date.now()}-${entries.length}`, catalog: '', schema: '', table: '' });
        this.syncLegacyDataSourceFields(this.currentDoc);
        this.renderDataSourceTableEntries(root);
        this.updateStepperRailState();
        const rows = (root.querySelector('#src-table-paths-list') || document.getElementById('src-table-paths-list'))?.querySelectorAll('.src-tbl-name');
        rows?.[rows.length - 1]?.focus();
      };

      addBtn?.addEventListener('click', handleAddAction);
      headerAddBtn?.addEventListener('click', handleAddAction);

      if (!tableInput) return;

      tableInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const val = tableInput.value.trim();
          if (val && this.addDataSourceTablePathsFromInput(val, root) > 0) {
            tableInput.value = '';
          }
        }
      });

      tableInput.addEventListener('paste', () => {
        setTimeout(() => {
          const val = tableInput.value;
          if (/[\n,;]+/.test(val)) {
            if (this.addDataSourceTablePathsFromInput(val, root) > 0) {
              tableInput.value = '';
            }
          }
        }, 15);
      });
    },

    updateEditorGovernanceView() {
      const vContainer = document.getElementById('container-doc-version-history');
      if (vContainer) {
        const history = this.currentDoc?.versionHistory || [];
        vContainer.innerHTML = history.length === 0 ? '<div style="color: var(--text-muted);">No snapshot versions created yet.</div>' : history.map(v => `
          <div style="border-left: 3px solid var(--secondary-color); padding-left: 12px; margin-bottom: 16px;">
            <div style="display: flex; justify-content: space-between;">
              <strong>Version ${v.version}</strong>
              <span style="font-size: 11px; color: var(--text-muted);">${new Date(v.createdAt).toLocaleDateString()} by ${this.escapeHtml(v.author || 'Author')}</span>
            </div>
            <div style="font-size: 13px; margin-top: 4px;">${this.escapeHtml(v.summary || 'No summary entered.')}</div>
          </div>
        `).join('');
      }

      const aContainer = document.getElementById('container-doc-approvals');
      if (aContainer) {
        const approvals = this.currentDoc?.approvals || [];
        aContainer.innerHTML = approvals.length === 0 ? '<div style="color: var(--text-muted);">No formal sign-offs recorded yet.</div>' : approvals.map(app => `
          <div style="background: var(--surface-alt); padding: 12px; border-radius: var(--border-radius-sm); margin-bottom: 12px; border: 1px solid var(--surface-border);">
            <div style="display: flex; justify-content: space-between;">
              <strong>${this.escapeHtml(app.reviewer || 'Reviewer')}</strong>
              <span class="badge ${app.status === 'Approved' ? 'badge-passed' : 'badge-status-in-review'}">${app.status}</span>
            </div>
            <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">${new Date(app.timestamp).toLocaleString()}</div>
            <div style="font-size: 13px; margin-top: 6px;">${this.escapeHtml(app.comments || '')}</div>
          </div>
        `).join('');
      }
    },

    getMissingRequiredFields(doc) {
      const profile = this.getActiveProfile();
      const required = (profile && profile.requiredFields) || this.config.requiredFields || [];
      const missing = [];

      required.forEach(field => {
        switch (field) {
          case 'rule_name':
          case 'analysis_title':
          case 'pipeline_name':
          case 'model_name':
            if (!doc.title) missing.push('Document Title');
            break;
          case 'rule_description':
          case 'business_objective':
            if (!doc.executiveSummary && !doc.businessObjective) missing.push('Executive Summary / Objective');
            break;
          case 'validation_type':
          case 'model_type':
            if (!doc.documentType && !doc.validationType) missing.push('Document / Specification Type');
            break;
          case 'data_source':
          case 'source_system':
          case 'target_schema': {
            const hasEntries = Array.isArray(doc.dataSource?.tableEntries) && doc.dataSource.tableEntries.some(e => e.table || e.schema || e.catalog);
            const hasTables = Array.isArray(doc.dataSource?.tables) && doc.dataSource.tables.length > 0;
            if (!hasEntries && !hasTables) missing.push('Target Table Path(s)');
            break;
          }
          case 'sql_query':
            const hasAnySql = (doc.sqlQueries && doc.sqlQueries.some(q => q.query && q.query.trim())) || (doc.sqlQuery && doc.sqlQuery.trim());
            if (!hasAnySql) missing.push('SQL / Code Query');
            break;
          case 'expected_result':
          case 'metric_formula':
          case 'surrogate_key_strategy':
            if (!doc.expectedResult && !doc.businessObjective) missing.push('Expected Criteria / Metric Formula');
            break;
        }
      });

      return missing;
    },

    // ====================================================================
    // 8. DOCUMENT DELETION, CLONING & VERSION SNAPSHOTS
    // ====================================================================

    async deleteDocument(docId, options = {}) {
      if (!docId) return false;
      const doc = (this.documents || []).find(d => d.id === docId) || (this.currentDoc && this.currentDoc.id === docId ? this.currentDoc : null);
      const docTitle = doc ? (doc.title || doc.id) : docId;

      if (!options.silent) {
        const confirmed = await this.showConfirmModal(`Are you sure you want to permanently delete document "${docTitle}" (${docId})?\n\nThis cannot be undone.`, 'Delete Document', 'Delete', true);
        if (!confirmed) return false;
      }

      try {
        await this.dbDelete('documents', docId);
        try { await this.dbDelete('breakdowns', docId); } catch (e) {}
        this.documents = (this.documents || []).filter(d => d.id !== docId);
        if (typeof this.syncBreakdownsMirrorFromDocuments === 'function') this.syncBreakdownsMirrorFromDocuments();
        await this.logAudit('Document Deleted', `Deleted document: ${docTitle} [${docId}]`, (this.currentUser && this.currentUser.username) || 'User', docId);
        this.updateSidebarBadges();

        // If currently editing this deleted document, reset and navigate to documents list
        if (this.currentDoc && (this.currentDoc.id === docId || this.currentDoc._originalId === docId)) {
          this.currentDoc = null;
          this.navigateTo('documents');
        } else if (this.currentView === 'documents') {
          this.updateDocumentsTable();
        } else if (this.currentView === 'dashboard') {
          const mainContainer = document.getElementById('view-dashboard') || document.getElementById('app-main');
          if (mainContainer) this.renderDashboard(mainContainer);
        }

        this.showToast(`Document "${docTitle}" deleted successfully`, 'success');
        return true;
      } catch (err) {
        console.error('Failed to delete document:', err);
        this.showToast(`Failed to delete document: ${err.message}`, 'error');
        return false;
      }
    },

    showCloneModal(docId) {
      const source = this.documents.find(d => d.id === docId);
      if (!source) return;

      const newId = 'DOC-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);

      this.openModal('Clone Document', `
        <div class="form-group">
          <label class="form-label">New Document ID</label>
          <input type="text" id="clone-input-id" class="form-control" value="${newId}" readonly>
        </div>
        <div class="form-group">
          <label class="form-label">New Document Title</label>
          <input type="text" id="clone-input-title" class="form-control" value="Clone of ${this.escapeHtml(source.title)}">
        </div>
        <div style="margin-top: 14px;">
          <label class="form-label">Select Components to Clone:</label>
          <div style="display: flex; flex-direction: column; gap: 8px; margin-top: 6px;">
            <label><input type="checkbox" id="clone-chk-meta" checked> Copy Metadata & Executive Summary</label>
            <label><input type="checkbox" id="clone-chk-sources" checked> Copy Data Sources</label>
            <label><input type="checkbox" id="clone-chk-sql" checked> Copy SQL Queries & Comments</label>
            <label><input type="checkbox" id="clone-chk-approvals"> Copy Approvals (Unchecked: resets to Draft)</label>
          </div>
        </div>
      `, [
        { label: 'Cancel', class: 'btn-outline', action: () => this.closeModal() },
        { label: 'Create Clone', class: 'btn-primary', action: async () => {
          const now = new Date().toISOString();
          const cloned = {
            id: document.getElementById('clone-input-id').value,
            title: document.getElementById('clone-input-title').value,
            teamProfile: source.teamProfile || this.getActiveProfileKey() || 'data_quality',
            teamAttributes: source.teamAttributes ? JSON.parse(JSON.stringify(source.teamAttributes)) : {},
            validationType: source.validationType || source.documentType || 'Model Validation',
            team: source.team || '',
            usernames: Array.isArray(source.usernames) ? [...source.usernames] : (source.owner ? [source.owner] : []),
            userInfo: source.userInfo ? JSON.parse(JSON.stringify(source.userInfo)) : null,
            models: Array.isArray(source.models) ? [...source.models] : [],
            tables: Array.isArray(source.tables) ? [...source.tables] : [],
            documentType: source.documentType,
            businessDomain: source.businessDomain,
            owner: source.owner,
            reviewer: '',
            status: document.getElementById('clone-chk-approvals').checked ? source.status : 'Draft',
            priority: source.priority,
            executionFrequency: source.executionFrequency,
            version: '1.0',
            createdAt: now,
            updatedAt: now,
            executiveSummary: document.getElementById('clone-chk-meta').checked ? source.executiveSummary : '',
            businessObjective: document.getElementById('clone-chk-meta').checked ? source.businessObjective : '',
            dataSource: document.getElementById('clone-chk-sources').checked ? JSON.parse(JSON.stringify(source.dataSource || {})) : {},
            sqlDialect: source.sqlDialect,
            sqlQuery: document.getElementById('clone-chk-sql').checked ? source.sqlQuery : '',
            sqlNotes: document.getElementById('clone-chk-sql').checked ? source.sqlNotes : '',
            sqlQueries: document.getElementById('clone-chk-sql').checked ? JSON.parse(JSON.stringify(source.sqlQueries || [])) : [],
            expectedResult: source.expectedResult,
            actualResult: '',
            threshold: source.threshold,
            remediation: source.remediation,
            rules: [],
            executions: [],
            issues: [],
            approvals: document.getElementById('clone-chk-approvals').checked ? JSON.parse(JSON.stringify(source.approvals || [])) : [],
            screenshots: Array.isArray(source.screenshots) ? JSON.parse(JSON.stringify(source.screenshots)) : [],
            notes: source.notes || '',
            versionHistory: [
              {
                version: '1.0',
                createdAt: now,
                author: (this.currentUser && this.currentUser.username) || 'User',
                summary: `Cloned from ${source.id}`
              }
            ]
          };

          await this.dbPut('documents', cloned);
          this.documents.unshift(cloned);
          await this.logAudit('Document Cloned', `Cloned document ${source.id} into new document ${cloned.id}`, (this.currentUser && this.currentUser.username) || 'User', cloned.id);
          this.closeModal();
          this.updateSidebarBadges();
          this.currentDoc = cloned;
          this.navigateTo('editor');
          this.showToast('Document cloned successfully', 'success');
        }}
      ]);
    },

    promptCreateVersionSnapshot() {
      this.syncDocFromForm();
      const currentVer = parseFloat(this.currentDoc.version || '1.0');
      const nextVer = (currentVer + 0.1).toFixed(1);

      this.openModal('Create Version Snapshot', `
        <div class="form-group">
          <label class="form-label">New Version Number</label>
          <input type="text" id="ver-input-num" class="form-control" value="${nextVer}">
        </div>
        <div class="form-group">
          <label class="form-label">Author Name</label>
          <input type="text" id="ver-input-author" class="form-control" value="${this.escapeHtml(this.currentDoc.owner || (Array.isArray(this.currentDoc.usernames) && this.currentDoc.usernames[0]) || '')}" placeholder="e.g. Ahmed Hassan">
        </div>
        <div class="form-group">
          <label class="form-label">Change Summary Notes</label>
          <textarea id="ver-input-summary" class="form-control" rows="3" placeholder="Describe the updates in this version..."></textarea>
        </div>
      `, [
        { label: 'Cancel', class: 'btn-outline', action: () => this.closeModal() },
        { label: 'Save Version Snapshot', class: 'btn-primary', action: async () => {
          const vNum = document.getElementById('ver-input-num').value.trim();
          const author = document.getElementById('ver-input-author').value.trim();
          const summary = document.getElementById('ver-input-summary').value.trim();

          this.currentDoc.version = vNum;
          this.currentDoc.versionHistory = this.currentDoc.versionHistory || [];
          this.currentDoc.versionHistory.push({
            version: vNum,
            createdAt: new Date().toISOString(),
            author,
            summary
          });

          await this.saveCurrentDocument();
          this.closeModal();
          this.updateEditorGovernanceView();
          this.showToast(`Snapshot version ${vNum} created`, 'success');
        }}
      ]);
    },

    // ====================================================================
    // 9. VIEW: TEMPLATES
    // ====================================================================

    renderTemplates(container) {
      container = container || document.getElementById('main-content-view');
      if (!container) return;

      const activeFilter = this.activeTplProfileFilter || 'all';
      const searchQuery = (this._tplSearchQuery || '').toLowerCase().trim();

      const filteredTemplates = this.templates.filter(tpl => {
        // 1. Team discipline filter
        if (activeFilter !== 'all') {
          const profileKey = tpl.teamProfile || 'data_quality';
          if (profileKey !== activeFilter) return false;
        }

        // 2. Search option: template name, description, SQL dialect, query content
        if (searchQuery) {
          const name = (tpl.name || '').toLowerCase();
          const desc = (tpl.description || '').toLowerCase();
          const dialect = (tpl.sqlDialect || '').toLowerCase();
          const category = (tpl.category || '').toLowerCase();

          // Query content can be in tpl.sqlQuery, tpl.sqlQueries, or tpl.rules
          let queryContent = (tpl.sqlQuery || '').toLowerCase();
          if (Array.isArray(tpl.sqlQueries)) {
            queryContent += ' ' + tpl.sqlQueries.map(q => q.query || '').join(' ').toLowerCase();
          }
          if (Array.isArray(tpl.rules)) {
            queryContent += ' ' + tpl.rules.map(r => r.sql || '').join(' ').toLowerCase();
          }

          const matches = name.includes(searchQuery) ||
                          desc.includes(searchQuery) ||
                          dialect.includes(searchQuery) ||
                          category.includes(searchQuery) ||
                          queryContent.includes(searchQuery);
          if (!matches) return false;
        }

        return true;
      });

      if (activeFilter === 'all') {
        const activeProf = this.getActiveProfileKey();
        filteredTemplates.sort((a, b) => {
          const am = (a.teamProfile || 'data_quality') === activeProf ? 0 : 1;
          const bm = (b.teamProfile || 'data_quality') === activeProf ? 0 : 1;
          return am - bm;
        });
      }

      container.innerHTML = `
        <div class="card">
          <div class="card-header" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
            <div>
              <span class="card-title">Standardized Technical Documentation Templates</span>
              <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">Technical documentation templates with Trino SQL validation queries and blueprints</div>
            </div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <button class="btn btn-outline btn-sm" id="btn-export-templates">Export Templates JSON</button>
              <button class="btn btn-primary btn-sm" id="btn-new-custom-template">➕ Create New Template</button>
            </div>
          </div>
          <div class="card-body">
            <!-- Search Option Bar -->
            <div style="display: flex; gap: 10px; margin-bottom: 16px; align-items: center; flex-wrap: wrap;">
              <div style="position: relative; flex: 1; min-width: 280px;">
                <span style="position: absolute; left: 12px; top: 50%; transform: translateY(-50%); font-size: 14px; opacity: 0.6; pointer-events: none;">🔍</span>
                <input type="text" id="tpl-search-input" class="form-control" style="padding-left: 36px;" placeholder="Search by template name, description, SQL dialect (e.g. Trino), query content..." value="${this.escapeHtml(this._tplSearchQuery || '')}">
              </div>
              ${this._tplSearchQuery ? `<button class="btn btn-outline btn-sm" id="btn-clear-tpl-search">✕ Clear Search</button>` : ''}
            </div>

            <!-- Team Profile Filter Buttons -->
            <div style="display: flex; gap: 8px; margin-bottom: 20px; flex-wrap: wrap; border-bottom: 1px solid var(--surface-border); padding-bottom: 14px;">
              <button class="btn btn-sm ${activeFilter === 'all' ? 'btn-primary' : 'btn-outline'} btn-tpl-filter" data-filter="all">All Disciplines (${this.templates.length})</button>
              <button class="btn btn-sm ${activeFilter === 'data_quality' ? 'btn-primary' : 'btn-outline'} btn-tpl-filter" data-filter="data_quality">🛡️ Data Quality</button>
              <button class="btn btn-sm ${activeFilter === 'data_analysis' ? 'btn-primary' : 'btn-outline'} btn-tpl-filter" data-filter="data_analysis">📈 Data Analysis</button>
              <button class="btn btn-sm ${activeFilter === 'data_engineering' ? 'btn-primary' : 'btn-outline'} btn-tpl-filter" data-filter="data_engineering">⚙️ Data Engineering</button>
              <button class="btn btn-sm ${activeFilter === 'data_modelling' ? 'btn-primary' : 'btn-outline'} btn-filter-tpl btn-tpl-filter" data-filter="data_modelling">📐 Data Modelling</button>
            </div>

            <div class="grid-cols-3" id="tpl-grid-container">
              ${filteredTemplates.map(tpl => {
                const profileKey = tpl.teamProfile || 'data_quality';
                const profileObj = this.config.teamProfiles && this.config.teamProfiles[profileKey];
                const badgeLabel = profileObj ? profileObj.name : (tpl.category || 'General');
                let badgeClass = 'badge-info';
                if (profileKey === 'data_quality') badgeClass = 'badge-info';
                else if (profileKey === 'data_analysis') badgeClass = 'badge-warning';
                else if (profileKey === 'data_engineering') badgeClass = 'badge-passed';
                else if (profileKey === 'data_modelling') badgeClass = 'badge-status-draft';

                const querySnippet = tpl.sqlQuery || (tpl.sqlQueries && tpl.sqlQueries[0]?.query) || (tpl.rules && tpl.rules[0]?.sql) || '';

                return `
                <div class="card" style="margin-bottom: 0; display: flex; flex-direction: column; justify-content: space-between; border: 1px solid var(--surface-border-strong);">
                  <div class="card-body">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                      <span class="badge ${badgeClass}">${badgeLabel}</span>
                      <span class="badge badge-outline" style="font-family: monospace; font-size: 11px;">${this.escapeHtml(tpl.sqlDialect || 'Trino')}</span>
                    </div>
                    <h3 style="font-size: 15px; font-weight: 700; margin-bottom: 6px; color: var(--text-color);">${this.escapeHtml(tpl.name)}</h3>
                    <p style="font-size: 12px; color: var(--text-muted); margin-bottom: 12px; line-height: 1.4;">${this.escapeHtml(tpl.description || 'No description provided.')}</p>
                    
                    ${querySnippet ? `
                      <div style="margin-top: 8px; margin-bottom: 8px;">
                        <div style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: var(--text-muted); margin-bottom: 4px;">Template SQL Query:</div>
                        <pre style="background: #0f172a; color: #38bdf8; padding: 8px 10px; border-radius: var(--border-radius-sm); font-size: 11px; font-family: 'Consolas', monospace; max-height: 80px; overflow: hidden; margin: 0; white-space: pre-wrap; word-break: break-all; border: 1px solid rgba(255,255,255,0.08);">${this.escapeHtml(querySnippet.slice(0, 160))}${querySnippet.length > 160 ? '...' : ''}</pre>
                      </div>
                    ` : ''}

                    <div style="font-size: 11px; color: var(--text-muted); margin-top: 8px;">
                      <strong>Rules:</strong> ${(tpl.rules || []).length} validation assertion(s)
                    </div>
                  </div>
                  <div class="card-footer" style="justify-content: space-between; gap: 6px; padding: 10px 14px;">
                    <div style="display: flex; gap: 6px;">
                      <button class="btn btn-outline btn-sm btn-tpl-preview" data-id="${tpl.id}" title="Preview Template Details">Preview</button>
                      <button class="btn btn-outline btn-sm btn-tpl-delete" data-id="${tpl.id}" title="Delete Template" style="color: #ef4444; border-color: rgba(239, 68, 68, 0.4);">&times;</button>
                    </div>
                    <button class="btn btn-primary btn-sm btn-tpl-use" data-id="${tpl.id}">Use Template</button>
                  </div>
                </div>
                `;
              }).join('')}
            </div>

            ${filteredTemplates.length === 0 ? (
              this.templates.length === 0 ? `
                <div style="text-align: center; padding: 48px 24px; color: var(--text-muted); background: var(--surface-alt); border-radius: var(--border-radius-md); border: 2px dashed var(--surface-border-strong);">
                  <span style="font-size: 44px; display: block; margin-bottom: 12px;">📋</span>
                  <h3 style="font-size: 16px; font-weight: 700; color: var(--text-color); margin-bottom: 6px;">No Templates Found</h3>
                  <p style="font-size: 13px; max-width: 460px; margin: 0 auto 18px auto;">Default templates have been removed. Click below to create your first standardized template with default Trino SQL validation queries.</p>
                  <button class="btn btn-primary" id="btn-empty-create-template">➕ Create New Template</button>
                </div>
              ` : `
                <div style="text-align: center; padding: 40px; color: var(--text-muted); background: var(--surface-alt); border-radius: var(--border-radius-md);">
                  <span style="font-size: 32px;">🔍</span>
                  <h4 style="font-weight: 600; color: var(--text-color); margin: 8px 0 4px 0;">No matching templates</h4>
                  <p style="font-size: 12px;">No templates matched your search or discipline filter.</p>
                  <button class="btn btn-outline btn-sm" id="btn-reset-tpl-search" style="margin-top: 10px;">Reset Filters</button>
                </div>
              `
            ) : ''}
          </div>
        </div>
      `;

      // Search input live filtering
      const searchInput = container.querySelector('#tpl-search-input');
      if (searchInput) {
        searchInput.addEventListener('input', (e) => {
          this._tplSearchQuery = e.target.value;
          this.renderTemplates(container);
          const reInput = container.querySelector('#tpl-search-input');
          if (reInput) {
            reInput.focus();
            reInput.setSelectionRange(reInput.value.length, reInput.value.length);
          }
        });
      }

      // Clear search button
      const btnClearSearch = container.querySelector('#btn-clear-tpl-search');
      if (btnClearSearch) {
        btnClearSearch.addEventListener('click', () => {
          this._tplSearchQuery = '';
          this.renderTemplates(container);
        });
      }

      // Reset filters button in empty search state
      const btnResetSearch = container.querySelector('#btn-reset-tpl-search');
      if (btnResetSearch) {
        btnResetSearch.addEventListener('click', () => {
          this._tplSearchQuery = '';
          this.activeTplProfileFilter = 'all';
          this.renderTemplates(container);
        });
      }

      // Empty state create template button
      const btnEmptyCreate = container.querySelector('#btn-empty-create-template');
      if (btnEmptyCreate) {
        btnEmptyCreate.addEventListener('click', () => {
          this.showNewTemplateModal();
        });
      }

      // Filter button clicks
      container.querySelectorAll('.btn-tpl-filter').forEach(btn => {
        btn.addEventListener('click', () => {
          this.activeTplProfileFilter = btn.dataset.filter;
          this.renderTemplates(container);
        });
      });

      // Use template button
      container.querySelectorAll('.btn-tpl-use').forEach(btn => {
        btn.addEventListener('click', () => {
          const tpl = this.templates.find(t => t.id === btn.dataset.id);
          if (tpl) {
            this.currentDoc = null;
            this.navigateTo('editor', { template: tpl });
          }
        });
      });

      // Preview template button
      container.querySelectorAll('.btn-tpl-preview').forEach(btn => {
        btn.addEventListener('click', () => {
          const tpl = this.templates.find(t => t.id === btn.dataset.id);
          if (tpl) {
            const queryToShow = tpl.sqlQuery || (tpl.sqlQueries && tpl.sqlQueries[0]?.query) || (tpl.rules && tpl.rules[0]?.sql) || '-- No SQL query defined for this template';
            this.openModal(tpl.name, `
              <div style="margin-bottom: 12px;">
                <div style="display: flex; gap: 8px; align-items: center; margin-bottom: 8px;">
                  <span class="badge badge-info">${this.escapeHtml(tpl.category || 'General')}</span>
                  <span class="badge badge-outline" style="font-family: monospace;">Dialect: ${this.escapeHtml(tpl.sqlDialect || 'Trino')}</span>
                </div>
                <p><strong>Description:</strong> ${this.escapeHtml(tpl.description || 'N/A')}</p>
                ${tpl.executiveSummary ? `<p><strong>Executive Summary:</strong> ${this.escapeHtml(tpl.executiveSummary)}</p>` : ''}
                ${tpl.businessObjective ? `<p><strong>Business Objective:</strong> ${this.escapeHtml(tpl.businessObjective)}</p>` : ''}
              </div>
              <div style="margin-top: 14px;">
                <strong>Template SQL Validation Query (${this.escapeHtml(tpl.sqlDialect || 'Trino')}):</strong>
                <div class="sql-highlighted-box" style="margin-top: 6px; max-height: 250px; overflow: auto; background: #0f172a; padding: 12px; border-radius: 6px; font-family: 'Consolas', monospace; font-size: 12px; color: #38bdf8;">${this.highlightSql(queryToShow)}</div>
              </div>
            `, [
              { label: 'Close', class: 'btn-outline', action: () => this.closeModal() },
              { label: 'Use This Template', class: 'btn-primary', action: () => {
                this.closeModal();
                this.currentDoc = null;
                this.navigateTo('editor', { template: tpl });
              }}
            ]);
          }
        });
      });

      // Delete template button
      container.querySelectorAll('.btn-tpl-delete').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const tplId = btn.dataset.id;
          const tpl = this.templates.find(t => t.id === tplId);
          if (!tpl) return;
          if (await this.showConfirmModal(`Are you sure you want to delete template "${tpl.name}"?`, 'Delete Template', 'Delete', true)) {
            await this.dbDelete('templates', tplId);
            this.templates = this.templates.filter(t => t.id !== tplId);
            this.renderTemplates(container);
            this.showToast(`Template "${tpl.name}" deleted`, 'info');
          }
        });
      });

      document.getElementById('btn-export-templates')?.addEventListener('click', () => {
        this.downloadJson(this.templates, 'dqd-templates-catalog.json');
      });

      document.getElementById('btn-new-custom-template')?.addEventListener('click', () => {
        this.showNewTemplateModal();
      });
    },

    applyTemplateToDoc(tpl) {
      this.currentDoc.documentType = tpl.documentType || tpl.name;
      this.currentDoc.title = `${tpl.name} - ${new Date().toISOString().slice(0, 10)}`;
      this.currentDoc.validationType = tpl.validationType || "Model Validation";
      this.currentDoc.team = tpl.team || "";
      this.currentDoc.usernames = Array.isArray(tpl.usernames) ? JSON.parse(JSON.stringify(tpl.usernames)) : (tpl.owner ? [tpl.owner] : []);
      this.currentDoc.owner = tpl.owner || (this.currentDoc.usernames[0] || "");
      this.currentDoc.reviewer = tpl.reviewer || "";
      this.currentDoc.status = tpl.status || "Draft";
      this.currentDoc.priority = tpl.priority || "Medium";
      this.currentDoc.executionFrequency = tpl.executionFrequency || "Daily";
      this.currentDoc.businessDomain = tpl.businessDomain || "";
      this.currentDoc.executiveSummary = tpl.executiveSummary || "";
      this.currentDoc.businessObjective = tpl.businessObjective || "";
      this.currentDoc.dataSource = JSON.parse(JSON.stringify(tpl.dataSource || {}));

      // Validated models
      const rawModels = tpl.validatedModels || [];
      this.currentDoc.validatedModels = rawModels.map((m, idx) => ({
        id: m.id || `M-${idx + 1}`,
        modelName: m.modelName || m.name || "",
        upstreamSources: m.upstreamSources || m.lineage || "",
        grain: m.grain || "",
        materialization: m.materialization || "Table",
        notes: m.notes || ""
      }));

      // Validated tables
      const rawTables = tpl.validatedTables || [];
      this.currentDoc.validatedTables = rawTables.map((t, idx) => ({
        id: t.id || `T-${idx + 1}`,
        tableName: t.tableName || t.name || "",
        schema: t.schema || (t.tableName && t.tableName.includes('.') ? t.tableName.split('.').slice(0, -1).join('.') : ""),
        storageFormat: t.storageFormat || t.format || "Parquet",
        partitionKeys: t.partitionKeys || t.partitionBy || "",
        volume: t.volume || "",
        notes: t.notes || ""
      }));

      // Dynamic inputs
      const rawDyn = tpl.dynamicInputs || tpl.dynamicFields || [];
      this.currentDoc.dynamicInputs = rawDyn.map((f, idx) => ({
        id: f.id || f.key || `f-${idx}`,
        label: f.label || "Field",
        value: f.value || ""
      }));

      // Rules
      this.currentDoc.rules = JSON.parse(JSON.stringify(tpl.rules || []));
      this.currentDoc.sqlDialect = tpl.sqlDialect || "Trino";

      // SQL Queries
      if (tpl.sqlQueries && Array.isArray(tpl.sqlQueries) && tpl.sqlQueries.length > 0) {
        this.currentDoc.sqlQueries = JSON.parse(JSON.stringify(tpl.sqlQueries));
      } else if (tpl.rules && tpl.rules.length > 0) {
        this.currentDoc.sqlQueries = tpl.rules.filter(r => r.sql).map((r, idx) => ({
          id: `Q-${idx + 1}`,
          title: r.name || `Query ${idx + 1}`,
          dialect: r.dialect || tpl.sqlDialect || "Trino",
          query: r.sql || "",
          notes: r.description || ""
        }));
      }

      if (this.currentDoc.sqlQueries && this.currentDoc.sqlQueries.length > 0) {
        this.currentDoc.sqlQuery = this.currentDoc.sqlQueries[0].query || "";
        this.currentDoc.sqlDialect = this.currentDoc.sqlQueries[0].dialect || tpl.sqlDialect || "Trino";
        this.currentDoc.sqlNotes = this.currentDoc.sqlQueries[0].notes || "";
      } else if (tpl.sqlQuery) {
        this.currentDoc.sqlQuery = tpl.sqlQuery;
        this.currentDoc.sqlDialect = tpl.sqlDialect || "Trino";
        this.currentDoc.sqlNotes = tpl.sqlNotes || "";
        this.currentDoc.sqlQueries = [{
          id: 'Q-1',
          title: `${tpl.name} Query`,
          dialect: tpl.sqlDialect || "Trino",
          query: tpl.sqlQuery,
          notes: tpl.description || ""
        }];
      } else {
        this.currentDoc.sqlQuery = "";
        this.currentDoc.sqlNotes = "";
      }

      this.currentDoc.expectedResult = tpl.expectedResult || (tpl.rules && tpl.rules[0]?.expectedResult) || "";
      this.currentDoc.actualResult = tpl.actualResult || "";
      this.currentDoc.threshold = tpl.threshold || (tpl.rules && tpl.rules[0]?.threshold) || "0";
      this.currentDoc.remediation = tpl.remediation || "";
      this.currentDoc.executions = JSON.parse(JSON.stringify(tpl.executions || []));
      this.currentDoc.issues = JSON.parse(JSON.stringify(tpl.issues || []));
    },

    showNewTemplateModal() {
      const activeProf = this.activeTeamProfile || 'data_quality';
      this.openModal('Create New Template', `
        <div class="form-group">
          <label class="form-label required">Template Name</label>
          <input type="text" id="tpl-in-name" class="form-control" placeholder="e.g. Bronze to Silver Trino Reconciler">
        </div>
        <div class="grid-cols-2">
          <div class="form-group">
            <label class="form-label">Category</label>
            <input type="text" id="tpl-in-category" class="form-control" placeholder="e.g. Validation, Pipeline, Reconciliation">
          </div>
          <div class="form-group">
            <label class="form-label">Team Discipline</label>
            <select id="tpl-in-team-profile" class="form-control">
              <option value="data_quality" ${activeProf === 'data_quality' ? 'selected' : ''}>🛡️ Data Quality</option>
              <option value="data_analysis" ${activeProf === 'data_analysis' ? 'selected' : ''}>📈 Data Analysis</option>
              <option value="data_engineering" ${activeProf === 'data_engineering' ? 'selected' : ''}>⚙️ Data Engineering</option>
              <option value="data_modelling" ${activeProf === 'data_modelling' ? 'selected' : ''}>📐 Data Modelling</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Description</label>
          <textarea id="tpl-in-desc" class="form-control" rows="2" placeholder="Brief summary of what this template documents and validates..."></textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Default SQL Dialect</label>
          <select id="tpl-in-dialect" class="form-control">
            <option value="Trino" selected>Trino (Default)</option>
            <option value="Snowflake">Snowflake</option>
            <option value="PostgreSQL">PostgreSQL</option>
            <option value="MySQL">MySQL</option>
            <option value="BigQuery">BigQuery</option>
            <option value="Databricks">Databricks</option>
            <option value="ANSI SQL">ANSI SQL</option>
          </select>
        </div>

        <!-- SQL Query Editor -->
        <div class="form-group" style="margin-top: 14px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <label class="form-label" style="margin-bottom: 0;">Template SQL Query</label>
            <div style="display: flex; gap: 6px; align-items: center;">
              <span class="badge badge-info" id="tpl-sql-dialect-badge">Trino</span>
              <button type="button" class="btn btn-outline btn-sm" id="btn-tpl-sample-sql" style="padding: 2px 8px; font-size: 11px;">Sample Query</button>
              <button type="button" class="btn btn-outline btn-sm" id="btn-tpl-clear-sql" style="padding: 2px 8px; font-size: 11px;">Clear</button>
            </div>
          </div>
          <div style="border: 1px solid var(--surface-border-strong); border-radius: var(--border-radius-sm); overflow: hidden; background: #0f172a;">
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 12px; background: #1e293b; border-bottom: 1px solid rgba(255,255,255,0.08); font-size: 11px; color: #94a3b8;">
              <span>💻 SQL Query Editor</span>
              <span id="tpl-sql-line-count">Lines: 1</span>
            </div>
            <textarea id="tpl-in-sql" class="form-control" style="background: #0f172a; color: #38bdf8; font-family: 'Consolas', 'Courier New', monospace; font-size: 13px; line-height: 1.5; border: none; border-radius: 0; padding: 12px; min-height: 160px; resize: vertical;" placeholder="-- Enter Trino template SQL query here...&#10;SELECT&#10;    customer_id,&#10;    COUNT(*) AS count&#10;FROM lakehouse_raw.customer_orders&#10;GROUP BY customer_id&#10;HAVING COUNT(*) > 1;" spellcheck="false"></textarea>
          </div>
        </div>
      `, [
        { label: 'Cancel', class: 'btn-outline', action: () => this.closeModal() },
        { label: 'Save Template', class: 'btn-primary', action: async () => {
          const name = document.getElementById('tpl-in-name')?.value.trim();
          if (!name) { this.showToast('Template Name is required', 'warning'); return; }
          const dialect = document.getElementById('tpl-in-dialect')?.value || 'Trino';
          const sqlQuery = document.getElementById('tpl-in-sql')?.value.trim() || '';
          const teamProfile = document.getElementById('tpl-in-team-profile')?.value || 'data_quality';
          const desc = document.getElementById('tpl-in-desc')?.value.trim() || '';
          const category = document.getElementById('tpl-in-category')?.value.trim() || 'Custom';

          const tpl = {
            id: 'tpl-custom-' + Date.now(),
            name,
            category,
            teamProfile,
            description: desc,
            sqlDialect: dialect,
            sqlQuery: sqlQuery,
            sqlQueries: sqlQuery ? [{
              id: 'Q-1',
              title: `${name} Query`,
              dialect: dialect,
              query: sqlQuery,
              notes: desc
            }] : [],
            rules: sqlQuery ? [{
              id: `RULE-TPL-${Date.now().toString().slice(-4)}`,
              name: `${name} Assertion`,
              dimension: 'Completeness',
              severity: 'Critical',
              description: desc || `${name} Validation Rule`,
              sql: sqlQuery,
              expectedResult: '0 rows returned',
              threshold: '0',
              dialect: dialect
            }] : [],
            dataSource: { tables: [], mappings: [] },
            isCustom: true,
            createdAt: new Date().toISOString()
          };

          await this.dbPut('templates', tpl);
          this.templates.unshift(tpl);
          this.closeModal();
          this.renderTemplates(document.getElementById('main-content-view'));
          this.showToast(`Template "${name}" created successfully`, 'success');
        }}
      ]);

      // Wire interactive controls inside the modal
      const dialectSelect = document.getElementById('tpl-in-dialect');
      const dialectBadge = document.getElementById('tpl-sql-dialect-badge');
      const sqlTextarea = document.getElementById('tpl-in-sql');
      const lineCountSpan = document.getElementById('tpl-sql-line-count');
      const btnSample = document.getElementById('btn-tpl-sample-sql');
      const btnClear = document.getElementById('btn-tpl-clear-sql');

      if (dialectSelect && dialectBadge) {
        dialectSelect.addEventListener('change', () => {
          dialectBadge.textContent = dialectSelect.value;
        });
      }

      if (sqlTextarea && lineCountSpan) {
        const updateLines = () => {
          const lines = sqlTextarea.value.split('\n').length;
          lineCountSpan.textContent = `Lines: ${lines}`;
        };
        sqlTextarea.addEventListener('input', updateLines);
        updateLines();
      }

      if (btnSample && sqlTextarea) {
        btnSample.addEventListener('click', () => {
          sqlTextarea.value = `-- Trino SQL Data Quality Validation Query
SELECT 
    order_id,
    customer_id,
    total_amount,
    created_at
FROM hive.production_lakehouse.orders
WHERE order_id IS NULL 
   OR total_amount < 0
   OR created_at > CURRENT_TIMESTAMP;`;
          if (lineCountSpan) {
            lineCountSpan.textContent = `Lines: ${sqlTextarea.value.split('\n').length}`;
          }
        });
      }

      if (btnClear && sqlTextarea) {
        btnClear.addEventListener('click', () => {
          sqlTextarea.value = '';
          if (lineCountSpan) lineCountSpan.textContent = 'Lines: 1';
        });
      }
    },

    // Modal SQL Editor Interactive Controls Helper
    initModalSqlEditorControls(cfg) {
      if (!cfg || !cfg.textareaId) return;
      const textarea = document.getElementById(cfg.textareaId);
      if (!textarea) return;
      const linesEl = cfg.linesId ? document.getElementById(cfg.linesId) : null;
      const statsEl = cfg.statsId ? document.getElementById(cfg.statsId) : null;
      const dialectSel = cfg.dialectSelectId ? document.getElementById(cfg.dialectSelectId) : null;
      const dialectBadge = cfg.dialectBadgeId ? document.getElementById(cfg.dialectBadgeId) : null;
      const formatBtn = cfg.formatBtnId ? document.getElementById(cfg.formatBtnId) : null;
      const syntaxBtn = cfg.syntaxBtnId ? document.getElementById(cfg.syntaxBtnId) : null;
      const copyBtn = cfg.copyBtnId ? document.getElementById(cfg.copyBtnId) : null;
      const clearBtn = cfg.clearBtnId ? document.getElementById(cfg.clearBtnId) : null;
      const previewEl = cfg.previewId ? document.getElementById(cfg.previewId) : null;
      const snippetSel = cfg.snippetSelectId ? document.getElementById(cfg.snippetSelectId) : null;
      const updateMeta = () => {
        const val = textarea.value || "";
        const lineCount = Math.max(1, val.split("\n").length);
        if (linesEl) linesEl.textContent = Array.from({ length: lineCount }, (_, i) => i + 1).join("\n");
        if (statsEl) statsEl.textContent = lineCount + " lines • " + val.length + " chars";
        if (previewEl && previewEl.style.display !== "none" && typeof this.highlightTrinoSql === "function") {
          previewEl.innerHTML = "<code>" + this.highlightTrinoSql(val) + "</code>";
        }
      };
      textarea.addEventListener("input", updateMeta);
      textarea.addEventListener("scroll", () => { if (linesEl) linesEl.scrollTop = textarea.scrollTop; });
      if (dialectSel && dialectBadge) {
        dialectBadge.textContent = dialectSel.value || "ANSI SQL";
        dialectSel.addEventListener("change", () => { dialectBadge.textContent = dialectSel.value || "ANSI SQL"; });
      }
      if (formatBtn) {
        formatBtn.addEventListener("click", () => {
          if (typeof this.beautifyTrinoSql === "function") {
            textarea.value = this.beautifyTrinoSql(textarea.value);
            updateMeta();
            this.showToast("SQL formatted", "success");
          }
        });
      }
      if (syntaxBtn && previewEl) {
        syntaxBtn.addEventListener("click", () => {
          const show = previewEl.style.display === "none" || !previewEl.style.display;
          previewEl.style.display = show ? "block" : "none";
          textarea.style.display = show ? "none" : "block";
          if (show && typeof this.highlightTrinoSql === "function") {
            previewEl.innerHTML = "<code>" + this.highlightTrinoSql(textarea.value) + "</code>";
          }
        });
      }
      if (copyBtn) {
        copyBtn.addEventListener("click", () => {
          navigator.clipboard?.writeText(textarea.value || "").then(() => this.showToast("SQL copied to clipboard!", "success"));
        });
      }
      if (clearBtn) {
        clearBtn.addEventListener("click", () => { textarea.value = ""; updateMeta(); });
      }
      if (snippetSel) {
        snippetSel.addEventListener("change", () => {
          if (!snippetSel.value) return;
          textarea.value = (textarea.value ? textarea.value + "\n\n" : "") + snippetSel.value;
          snippetSel.value = "";
          updateMeta();
        });
      }
      updateMeta();
    },

    sanitizeCsv(val) {
      if (!val) return '';
      let s = String(val);
      // Protect against CSV formula injection: =, +, -, @, tab, cr
      if (/^[=\+\-@\t\r]/.test(s)) {
        s = "'" + s;
      }
      return s;
    },

    parseCsvText(text) {
      const lines = text.split(/\r?\n/).filter(Boolean);
      if (lines.length < 2) return [];
      const headers = lines[0].split(',').map(h => h.trim().replace(/^["']|["']$/g, ''));
      const results = [];

      for (let i = 1; i < lines.length; i++) {
        // Simple regex to handle quoted commas
        const regex = /(?:^|,)(?:"([^"]*(?:""[^"]*)*)"|([^",]*))/g;
        const row = [];
        let match;
        while ((match = regex.exec(lines[i])) !== null) {
          if (match.index === regex.lastIndex) regex.lastIndex++;
          let val = match[1] !== undefined ? match[1].replace(/""/g, '"') : match[2];
          row.push(val);
        }
        if (row.length >= headers.length) {
          const obj = {};
          headers.forEach((h, idx) => { obj[h] = row[idx] || ''; });
          results.push(obj);
        }
      }
      return results;
    },

    // ====================================================================
    // 11. VIEW: SQL LIBRARY
    // ====================================================================

    getSqlDialectColor(dialect) {
      const d = String(dialect || '').toLowerCase();
      if (d.includes('trino') || d.includes('presto')) return '#5B5CE6';
      if (d.includes('snowflake')) return '#0EA5E9';
      if (d.includes('bigquery')) return '#2563EB';
      if (d.includes('databricks') || d.includes('spark')) return '#EA580C';
      if (d.includes('postgres')) return '#3B82F6';
      if (d.includes('mysql') || d.includes('maria')) return '#0D9488';
      if (d.includes('sql server') || d.includes('mssql') || d.includes('tsql')) return '#7C3AED';
      return '#64748B';
    },

    _getFilteredSqlAssertions() {
      const st = this._sqlLibState || { search: '', dialect: '', sort: 'newest', layout: 'grid', expandedIds: {} };
      const q = String(st.search || '').toLowerCase().trim();
      const dialect = String(st.dialect || '');
      const list = (this.sqlAssertions || []).filter(a => {
        const matchesDialect = !dialect || (a.dialect || 'Trino') === dialect;
        if (!matchesDialect) return false;
        if (!q) return true;
        return (
          (a.title && a.title.toLowerCase().includes(q)) ||
          (a.documentTitle && a.documentTitle.toLowerCase().includes(q)) ||
          (a.dialect && a.dialect.toLowerCase().includes(q)) ||
          (a.documentId && a.documentId.toLowerCase().includes(q)) ||
          (a.sql && a.sql.toLowerCase().includes(q)) ||
          (a.notes && a.notes.toLowerCase().includes(q)) ||
          (a.expectedResult && a.expectedResult.toLowerCase().includes(q))
        );
      });

      const lineCount = (a) => String(a.sql || '').split('\n').length;
      list.sort((a, b) => {
        const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
        if (pinDiff !== 0) return pinDiff;
        if (st.sort === 'title') return String(a.title || '').localeCompare(String(b.title || ''));
        if (st.sort === 'dialect') return String(a.dialect || '').localeCompare(String(b.dialect || '')) || String(a.title || '').localeCompare(String(b.title || ''));
        if (st.sort === 'lines') return lineCount(b) - lineCount(a);
        return new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime();
      });
      return list;
    },

    renderSqlLibrary(container) {
      container = container || document.getElementById('main-content-view');
      if (!container) return;

      const assertions = this.sqlAssertions || [];
      this._sqlLibState = this._sqlLibState || { search: '', dialect: '', sort: 'newest', layout: 'grid', expandedIds: {} };
      const st = this._sqlLibState;

      // Dialect counts
      const dialectCounts = {};
      const allTableSet = new Set();
      assertions.forEach(a => {
        const d = a.dialect || 'Trino';
        dialectCounts[d] = (dialectCounts[d] || 0) + 1;
        if (typeof this.extractTablesAndColumnsFromSql === 'function' && a.sql) {
          const ext = this.extractTablesAndColumnsFromSql(a.sql);
          if (Array.isArray(ext?.tables)) ext.tables.forEach(t => allTableSet.add(t.toLowerCase()));
        }
      });
      const dialectList = Object.entries(dialectCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      const filtered = this._getFilteredSqlAssertions();

      container.innerHTML = `
        <div class="sql-lib-page">
          <!-- Modern Header -->
          <div class="sql-lib-header">
            <div>
              <h2 class="sql-lib-title">SQL Library</h2>
              <div class="sql-lib-stats">
                <span class="badge badge-info" id="badge-lib-total-count">${assertions.length} ${assertions.length === 1 ? 'Query' : 'Queries'}</span>
                <span class="badge badge-neutral">${dialectList.length} ${dialectList.length === 1 ? 'Dialect' : 'Dialects'}</span>
                ${allTableSet.size > 0 ? `<span class="badge badge-neutral">${allTableSet.size} ${allTableSet.size === 1 ? 'Table' : 'Tables'} Referenced</span>` : ''}
                <span class="sql-lib-subtitle">Reusable queries with syntax highlighting, table extraction &amp; linting</span>
              </div>
            </div>
            <div class="sql-lib-header-actions">
              <input type="file" id="input-import-sql-assertions" accept=".json" style="display: none;">
              <button type="button" class="btn btn-outline btn-sm" id="btn-import-sql-assertions" title="Import queries from a JSON file">📥 Import JSON</button>
              ${assertions.length > 0 ? `<button type="button" class="btn btn-outline btn-sm" id="btn-export-sql-assertions" title="Export queries to sql_assertions.json">💾 Export JSON</button>` : ''}
              ${assertions.length > 0 ? `<button type="button" class="btn btn-outline btn-sm" id="btn-clear-all-sql-assertions" style="color: #dc2626; border-color: rgba(220,38,38,0.35);" title="Clear all stored queries">🗑️ Clear All</button>` : ''}
              <button type="button" class="btn btn-primary btn-sm" id="btn-add-sql-assertion-top">➕ Add Query</button>
            </div>
          </div>

          ${assertions.length === 0 ? `
            <div class="card sql-lib-empty-card">
              <div class="card-body">
                <div class="sql-lib-empty-icon">💾</div>
                <h3>No SQL Queries Stored Yet</h3>
                <p>Save reusable SQL queries across Trino, Snowflake, BigQuery, Databricks, PostgreSQL, MySQL, and SQL Server. Every query automatically detects referenced tables and supports syntax highlighting, pinning, duplication, and dialect linting.</p>
                <div style="display: flex; justify-content: center; gap: 10px; flex-wrap: wrap;">
                  <button type="button" class="btn btn-outline btn-sm" id="btn-empty-import-assertions">📥 Import sql_assertions.json</button>
                  <button type="button" class="btn btn-primary btn-sm" id="btn-empty-add-assertion">➕ Add First Query</button>
                </div>
              </div>
            </div>
          ` : `
            <!-- Toolbar Card -->
            <div class="card sql-lib-toolbar-card">
              <div class="card-body sql-lib-toolbar">
                <div class="sql-lib-search-row">
                  <div class="sql-lib-search-wrap">
                    <span class="sql-lib-search-ico" aria-hidden="true">🔍</span>
                    <input type="text" id="txt-search-sql-lib" class="form-control form-control-sm" value="${this.escapeHtml(st.search)}" placeholder="Search by title, SQL code, table name, note, or dialect...">
                    ${st.search ? `<button type="button" class="sql-lib-search-clear" id="btn-clear-sql-search" title="Clear search">&times;</button>` : ''}
                  </div>
                  <select id="sel-sort-sql-lib" class="form-control form-control-sm sql-lib-sort-select" title="Sort queries">
                    <option value="newest" ${st.sort === 'newest' ? 'selected' : ''}>Newest Updated</option>
                    <option value="title" ${st.sort === 'title' ? 'selected' : ''}>Title (A–Z)</option>
                    <option value="dialect" ${st.sort === 'dialect' ? 'selected' : ''}>Dialect</option>
                    <option value="lines" ${st.sort === 'lines' ? 'selected' : ''}>Most Lines</option>
                  </select>
                  <div class="sql-layout-toggle" role="group" aria-label="Card Layout">
                    <button type="button" class="sql-layout-btn ${st.layout !== 'wide' ? 'active' : ''}" data-layout="grid" title="2-column grid">▦ Grid</button>
                    <button type="button" class="sql-layout-btn ${st.layout === 'wide' ? 'active' : ''}" data-layout="wide" title="Full-width cards">☰ Wide</button>
                  </div>
                </div>

                <div class="sql-lib-filter-row">
                  <div class="sql-dialect-pills">
                    <button type="button" class="sql-dialect-pill ${!st.dialect ? 'active' : ''}" data-dialect="">All <span class="sql-pill-cnt">${assertions.length}</span></button>
                    ${dialectList.map(([d, cnt]) => `
                      <button type="button" class="sql-dialect-pill ${st.dialect === d ? 'active' : ''}" data-dialect="${this.escapeHtml(d)}" style="--pill-accent:${this.getSqlDialectColor(d)};">
                        <span class="sql-pill-dot"></span>${this.escapeHtml(d)} <span class="sql-pill-cnt">${cnt}</span>
                      </button>
                    `).join('')}
                  </div>
                  <span class="sql-lib-showing" id="sql-lib-showing-count">Showing ${filtered.length} of ${assertions.length}</span>
                </div>
              </div>
            </div>

            <!-- Queries Grid -->
            <div class="sql-lib-grid ${st.layout === 'wide' ? 'is-wide' : ''}" id="grid-sql-assertion-cards">
              ${this.renderSqlAssertionCardsHtml(filtered)}
            </div>
          `}
        </div>
      `;

      this.bindSqlLibraryEvents(container);
    },

    renderSqlAssertionCardsHtml(items) {
      if (!items || items.length === 0) {
        return `
          <div class="sql-lib-no-match">
            <div style="font-size: 28px; margin-bottom: 6px;">🔎</div>
            <div style="font-weight: 700; color: var(--text-color); margin-bottom: 4px;">No matching SQL queries</div>
            <div style="font-size: 12.5px; color: var(--text-muted);">Try adjusting your search keywords or selecting a different dialect filter above.</div>
          </div>
        `;
      }

      const expandedMap = (this._sqlLibState && this._sqlLibState.expandedIds) || {};

      return items.map(item => {
        const dialect = item.dialect || 'Trino';
        const dColor = this.getSqlDialectColor(dialect);
        const sqlText = String(item.sql || '').replace(/\r\n/g, '\n');
        const lines = sqlText ? sqlText.split('\n') : [''];
        const lineCount = lines.length;
        const isLong = lineCount > 7;
        const isExpanded = Boolean(expandedMap[item.id]);
        const gutterHtml = lines.map((_, i) => `<span>${i + 1}</span>`).join('');
        const highlighted = typeof this.highlightSql === 'function' ? this.highlightSql(sqlText) : this.escapeHtml(sqlText);
        const updatedLabel = item.updatedAt ? new Date(item.updatedAt).toLocaleDateString() : '';

        let tables = [];
        if (typeof this.extractTablesAndColumnsFromSql === 'function' && sqlText.trim()) {
          const ext = this.extractTablesAndColumnsFromSql(sqlText);
          if (Array.isArray(ext?.tables)) tables = ext.tables;
        }
        const shownTables = tables.slice(0, 4);
        const extraTables = tables.length - shownTables.length;

        return `
          <article class="sql-lib-card ${item.pinned ? 'is-pinned' : ''}" data-id="${this.escapeHtml(item.id)}" style="--dialect-color: ${dColor};">
            <div class="sql-lib-card-head">
              <div class="sql-lib-card-head-left">
                <h3 class="sql-lib-card-title" title="${this.escapeHtml(item.title || item.documentTitle || 'Untitled Query')}">
                  ${this.escapeHtml(item.title || item.documentTitle || 'Untitled Query')}
                </h3>
                <div class="sql-lib-meta">
                  <span class="sql-dialect-badge" style="--dialect-color:${dColor};">
                    <span class="sql-pill-dot"></span>${this.escapeHtml(dialect)}
                  </span>
                  <span class="sql-meta-chip">${lineCount} ${lineCount === 1 ? 'line' : 'lines'}</span>
                  ${item.documentId ? `<button type="button" class="sql-lib-doc-chip" data-doc-id="${this.escapeHtml(item.documentId)}" title="Open linked document">${this.escapeHtml(item.documentId)}</button>` : ''}
                  ${updatedLabel ? `<span class="sql-meta-date">Updated ${this.escapeHtml(updatedLabel)}</span>` : ''}
                </div>
              </div>
              <button type="button" class="sql-pin-btn btn-pin-sql-assertion ${item.pinned ? 'active' : ''}" data-id="${this.escapeHtml(item.id)}" title="${item.pinned ? 'Unpin query' : 'Pin query to top'}">${item.pinned ? '★' : '☆'}</button>
            </div>

            ${shownTables.length > 0 ? `
              <div class="sql-lib-table-row">
                <span class="sql-table-row-label">Tables</span>
                ${shownTables.map(t => `<button type="button" class="sql-lib-table-chip" data-table="${this.escapeHtml(t)}" title="Run Table Impact Search for ${this.escapeHtml(t)}">${this.escapeHtml(t)}</button>`).join('')}
                ${extraTables > 0 ? `<span class="sql-meta-chip">+${extraTables} more</span>` : ''}
              </div>
            ` : ''}

            <div class="sql-lib-code-wrap ${isExpanded ? 'is-expanded' : ''} ${isLong && !isExpanded ? 'is-truncated' : ''}">
              <div class="sql-lib-code-head">
                <span class="sql-code-lang">${this.escapeHtml(dialect.toUpperCase())}</span>
                <div class="sql-code-head-actions">
                  ${isLong ? `<button type="button" class="sql-code-head-btn btn-expand-sql-assertion" data-id="${this.escapeHtml(item.id)}">${isExpanded ? 'Collapse' : `Expand (${lineCount} lines)`}</button>` : ''}
                  <button type="button" class="sql-code-head-btn btn-copy-sql-inline" data-id="${this.escapeHtml(item.id)}">Copy</button>
                </div>
              </div>
              <div class="sql-lib-code-body">
                <div class="sql-lib-gutter" aria-hidden="true">${gutterHtml}</div>
                <pre class="sql-lib-code-pre"><code>${highlighted}</code></pre>
              </div>
            </div>

            ${(item.notes || item.expectedResult) ? `
              <div class="sql-lib-callouts">
                ${item.notes ? `<div class="sql-lib-callout is-note"><strong>Note:</strong> ${this.escapeHtml(item.notes)}</div>` : ''}
                ${item.expectedResult ? `<div class="sql-lib-callout is-expected"><strong>Expected:</strong> ${this.escapeHtml(item.expectedResult)}</div>` : ''}
              </div>
            ` : ''}

            <div class="sql-lib-card-footer">
              <div class="sql-lib-footer-left">
                <button type="button" class="btn btn-primary btn-xs btn-copy-sql-assertion" data-id="${this.escapeHtml(item.id)}" title="Copy SQL to clipboard">📋 Copy SQL</button>
                <button type="button" class="btn btn-outline btn-xs btn-view-sql-assertion" data-id="${this.escapeHtml(item.id)}" title="Open full query view & lint check">👁️ Full View</button>
                <button type="button" class="btn btn-outline btn-xs btn-edit-sql-assertion" data-id="${this.escapeHtml(item.id)}" title="Edit query">✏️ Edit</button>
                <button type="button" class="btn btn-outline btn-xs btn-dup-sql-assertion" data-id="${this.escapeHtml(item.id)}" title="Duplicate query">⧉ Duplicate</button>
              </div>
              <button type="button" class="btn btn-outline btn-xs btn-delete-sql-assertion sql-btn-danger" data-id="${this.escapeHtml(item.id)}" title="Delete query">🗑️</button>
            </div>
          </article>
        `;
      }).join('');
    },

    bindSqlLibraryCardActions(grid, container) {
      if (!grid) return;

      const copyWithFeedback = (btn, item, copiedText) => {
        if (!item || !item.sql) return;
        navigator.clipboard?.writeText(item.sql).then(() => {
          const orig = btn.innerHTML;
          btn.innerHTML = copiedText;
          btn.classList.add('is-copied');
          setTimeout(() => {
            btn.innerHTML = orig;
            btn.classList.remove('is-copied');
          }, 1400);
          this.showToast(`SQL query for "${item.title || 'Untitled'}" copied!`, 'success');
        });
      };

      grid.querySelectorAll('.btn-copy-sql-assertion').forEach(btn => {
        btn.addEventListener('click', () => {
          const item = (this.sqlAssertions || []).find(a => a.id === btn.dataset.id);
          copyWithFeedback(btn, item, '✓ Copied!');
        });
      });

      grid.querySelectorAll('.btn-copy-sql-inline').forEach(btn => {
        btn.addEventListener('click', () => {
          const item = (this.sqlAssertions || []).find(a => a.id === btn.dataset.id);
          copyWithFeedback(btn, item, 'Copied');
        });
      });

      grid.querySelectorAll('.btn-pin-sql-assertion').forEach(btn => {
        btn.addEventListener('click', async () => {
          const item = (this.sqlAssertions || []).find(a => a.id === btn.dataset.id);
          if (!item) return;
          item.pinned = !item.pinned;
          await this.dbPut('sql_assertions', item);
          const refreshed = this._getFilteredSqlAssertions();
          grid.innerHTML = this.renderSqlAssertionCardsHtml(refreshed);
          this.bindSqlLibraryCardActions(grid, container);
          this.showToast(item.pinned ? 'Pinned query to top' : 'Unpinned query', 'info');
        });
      });

      grid.querySelectorAll('.btn-expand-sql-assertion').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.id;
          this._sqlLibState = this._sqlLibState || { search: '', dialect: '', sort: 'newest', layout: 'grid', expandedIds: {} };
          this._sqlLibState.expandedIds[id] = !this._sqlLibState.expandedIds[id];
          const refreshed = this._getFilteredSqlAssertions();
          grid.innerHTML = this.renderSqlAssertionCardsHtml(refreshed);
          this.bindSqlLibraryCardActions(grid, container);
        });
      });

      grid.querySelectorAll('.btn-view-sql-assertion').forEach(btn => {
        btn.addEventListener('click', () => this.showViewSqlAssertionModal(btn.dataset.id));
      });

      grid.querySelectorAll('.btn-edit-sql-assertion').forEach(btn => {
        btn.addEventListener('click', () => this.showEditSqlAssertionModal(btn.dataset.id));
      });

      grid.querySelectorAll('.btn-dup-sql-assertion').forEach(btn => {
        btn.addEventListener('click', async () => {
          const item = (this.sqlAssertions || []).find(a => a.id === btn.dataset.id);
          if (!item) return;
          const clone = Object.assign({}, item, {
            id: 'SQL-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
            title: `${item.title || 'Untitled Query'} (Copy)`,
            pinned: false,
            updatedAt: new Date().toISOString()
          });
          await this.dbPut('sql_assertions', clone);
          this.sqlAssertions.unshift(clone);
          this.updateSidebarBadges();
          this.renderSqlLibrary(container);
          this.showToast(`Duplicated "${item.title || 'Query'}"`, 'success');
        });
      });

      grid.querySelectorAll('.btn-delete-sql-assertion').forEach(btn => {
        btn.addEventListener('click', async () => {
          const item = (this.sqlAssertions || []).find(a => a.id === btn.dataset.id);
          if (item && (await this.showConfirmModal(`Delete query "${item.title || 'Untitled'}" from library?`, 'Delete SQL Query', 'Delete', true))) {
            await this.deleteSqlAssertion(item.id);
          }
        });
      });

      grid.querySelectorAll('.sql-lib-table-chip').forEach(chip => {
        chip.addEventListener('click', () => {
          const tbl = chip.dataset.table || '';
          if (typeof this.openTableImpactModal === 'function') this.openTableImpactModal(tbl);
          else if (typeof this.openDeepSearchModal === 'function') this.openDeepSearchModal(tbl);
        });
      });

      grid.querySelectorAll('.sql-lib-doc-chip').forEach(chip => {
        chip.addEventListener('click', () => {
          const docId = chip.dataset.docId;
          const doc = (this.documents || []).find(d => d.id === docId);
          if (doc) {
            this.currentDoc = doc;
            this.currentEditorTab = 'tab-sql';
            this.navigateTo('editor', { activeTab: 'tab-sql' });
          } else {
            this.showToast(`Linked document "${docId}" not found in workspace`, 'warning');
          }
        });
      });
    },

    showViewSqlAssertionModal(id) {
      const item = (this.sqlAssertions || []).find(a => a.id === id);
      if (!item) return;
      const dialect = item.dialect || 'Trino';
      const dColor = this.getSqlDialectColor(dialect);
      const sqlText = String(item.sql || '').replace(/\r\n/g, '\n');
      const lines = sqlText.split('\n');
      const gutterHtml = lines.map((_, i) => `<span>${i + 1}</span>`).join('');
      const highlighted = typeof this.highlightSql === 'function' ? this.highlightSql(sqlText) : this.escapeHtml(sqlText);
      const ext = typeof this.extractTablesAndColumnsFromSql === 'function' ? this.extractTablesAndColumnsFromSql(sqlText) : { tables: [] };
      const lintIssues = typeof this.lintSqlQuery === 'function' ? this.lintSqlQuery(sqlText, dialect) : [];

      const html = `
        <div style="display:flex;flex-direction:column;gap:14px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="sql-dialect-badge" style="--dialect-color:${dColor};"><span class="sql-pill-dot"></span>${this.escapeHtml(dialect)}</span>
            <span class="sql-meta-chip">${lines.length} ${lines.length === 1 ? 'line' : 'lines'}</span>
            ${item.documentId ? `<span class="sql-meta-chip">Doc: ${this.escapeHtml(item.documentId)}</span>` : ''}
            ${item.updatedAt ? `<span class="sql-meta-date">Updated ${new Date(item.updatedAt).toLocaleString()}</span>` : ''}
          </div>
          ${Array.isArray(ext.tables) && ext.tables.length > 0 ? `
            <div class="sql-lib-table-row">
              <span class="sql-table-row-label">Detected Tables</span>
              ${ext.tables.map(t => `<span class="sql-lib-table-chip" style="cursor:default;">${this.escapeHtml(t)}</span>`).join('')}
            </div>
          ` : ''}
          <div class="sql-lib-code-wrap is-expanded">
            <div class="sql-lib-code-head">
              <span class="sql-code-lang">${this.escapeHtml(dialect.toUpperCase())} • FULL QUERY</span>
            </div>
            <div class="sql-lib-code-body" style="max-height:360px;">
              <div class="sql-lib-gutter" aria-hidden="true">${gutterHtml}</div>
              <pre class="sql-lib-code-pre"><code>${highlighted}</code></pre>
            </div>
          </div>
          ${item.notes ? `<div class="sql-lib-callout is-note"><strong>Note:</strong> ${this.escapeHtml(item.notes)}</div>` : ''}
          ${item.expectedResult ? `<div class="sql-lib-callout is-expected"><strong>Expected Result:</strong> ${this.escapeHtml(item.expectedResult)}</div>` : ''}
          ${typeof this.renderSqlLintResultsHtml === 'function' ? `
            <div>
              <div style="font-size:11.5px;font-weight:700;color:var(--text-muted);text-transform:uppercase;margin-bottom:6px;">Dialect Lint Check (${lintIssues.length})</div>
              ${this.renderSqlLintResultsHtml(lintIssues)}
            </div>
          ` : ''}
        </div>
      `;

      this.openModal(item.title || item.documentTitle || 'SQL Query View', html, [
        { label: '📋 Copy SQL', class: 'btn-primary', action: () => {
          navigator.clipboard?.writeText(sqlText).then(() => this.showToast('SQL copied to clipboard!', 'success'));
        }},
        { label: '✏️ Edit', class: 'btn-outline', action: () => { this.closeModal(); this.showEditSqlAssertionModal(item.id); } },
        { label: 'Close', class: 'btn-outline', action: () => this.closeModal() }
      ], { size: 'xl' });
    },

    bindSqlLibraryEvents(container) {
      const grid = container.querySelector('#grid-sql-assertion-cards');
      const showingEl = container.querySelector('#sql-lib-showing-count');
      this._sqlLibState = this._sqlLibState || { search: '', dialect: '', sort: 'newest', layout: 'grid', expandedIds: {} };
      const st = this._sqlLibState;

      const refreshGrid = () => {
        if (!grid) return;
        const filtered = this._getFilteredSqlAssertions();
        grid.classList.toggle('is-wide', st.layout === 'wide');
        grid.innerHTML = this.renderSqlAssertionCardsHtml(filtered);
        if (showingEl) showingEl.textContent = `Showing ${filtered.length} of ${(this.sqlAssertions || []).length}`;
        this.bindSqlLibraryCardActions(grid, container);
      };

      // Initial card binding
      this.bindSqlLibraryCardActions(grid, container);

      // Search input (does NOT re-bind toolbar buttons!)
      const searchInput = container.querySelector('#txt-search-sql-lib');
      if (searchInput) {
        searchInput.addEventListener('input', (e) => {
          st.search = e.target.value;
          refreshGrid();
        });
      }

      container.querySelector('#btn-clear-sql-search')?.addEventListener('click', () => {
        st.search = '';
        this.renderSqlLibrary(container);
      });

      // Dialect filter pills
      container.querySelectorAll('.sql-dialect-pill').forEach(pill => {
        pill.addEventListener('click', () => {
          st.dialect = pill.dataset.dialect || '';
          container.querySelectorAll('.sql-dialect-pill').forEach(p => p.classList.toggle('active', p === pill));
          refreshGrid();
        });
      });

      // Sort dropdown
      container.querySelector('#sel-sort-sql-lib')?.addEventListener('change', (e) => {
        st.sort = e.target.value || 'newest';
        refreshGrid();
      });

      // Grid / Wide layout toggle
      container.querySelectorAll('.sql-layout-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          st.layout = btn.dataset.layout || 'grid';
          container.querySelectorAll('.sql-layout-btn').forEach(b => b.classList.toggle('active', b === btn));
          refreshGrid();
        });
      });

      // Top & empty-state actions
      [
        container.querySelector('#btn-add-sql-assertion-top'),
        container.querySelector('#btn-empty-add-assertion')
      ].filter(Boolean).forEach(btn => btn.addEventListener('click', () => this.showAddSqlAssertionModal()));

      container.querySelector('#btn-export-sql-assertions')?.addEventListener('click', () => this.exportSqlAssertionsJson());

      container.querySelector('#btn-clear-all-sql-assertions')?.addEventListener('click', async () => {
        if (await this.showConfirmModal('Are you sure you want to delete all queries in the SQL Library?', 'Clear SQL Library', 'Delete All', true)) {
          await this.clearAllSqlAssertions();
        }
      });

      const importInput = container.querySelector('#input-import-sql-assertions');
      [
        container.querySelector('#btn-import-sql-assertions'),
        container.querySelector('#btn-empty-import-assertions')
      ].filter(Boolean).forEach(b => b.addEventListener('click', () => importInput?.click()));

      if (importInput) {
        importInput.addEventListener('change', (e) => {
          const file = e.target.files[0];
          if (file) this.importSqlAssertionsFromJson(file);
        });
      }
    },

    showAddSqlAssertionModal() {
      this.openModal('Add SQL Assertion Query', `
        <div class="form-group">
          <label class="form-label required">Document Title / Query Name</label>
          <input type="text" id="lib-in-title" class="form-control" placeholder="e.g. Customer Master Table Data Quality Specification">
        </div>
        <div class="grid-cols-2">
          <div class="form-group">
            <label class="form-label">SQL Dialect</label>
            <select id="lib-in-dialect" class="form-control">
              <option value="Trino" selected>Trino</option>
              <option value="Snowflake">Snowflake</option>
              <option value="PostgreSQL">PostgreSQL</option>
              <option value="BigQuery">BigQuery</option>
              <option value="Databricks SQL">Databricks SQL</option>
              <option value="MySQL">MySQL</option>
              <option value="ANSI SQL">ANSI SQL</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Associated Document ID</label>
            <input type="text" id="lib-in-docid" class="form-control" placeholder="e.g. DOC-20261011-001">
          </div>
        </div>
        <div class="form-group" style="margin-bottom: 14px;">
          <label class="form-label required" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <span style="font-weight: 700;">SQL Assertion Query</span>
            <span style="font-size: 11px; color: var(--text-muted); font-weight: 500;">Tab key indents 2 spaces • Exact assertion logic preserved</span>
          </label>
          <div class="sql-editor-container" style="border: 1px solid #1E293B; border-radius: 8px; overflow: hidden; background: #0F172A; box-shadow: 0 4px 14px rgba(0,0,0,0.35);">
            <div class="sql-editor-toolbar" style="display: flex; align-items: center; justify-content: space-between; padding: 6px 12px; background: #1E293B; border-bottom: 1px solid #334155; flex-wrap: wrap; gap: 8px;">
              <div class="sql-toolbar-left" style="display: flex; align-items: center; gap: 8px; font-family: monospace; font-size: 11px; color: #94A3B8;">
                <span class="terminal-dot red" style="display:inline-block; width:10px; height:10px; border-radius:50%; background:#EF4444;"></span>
                <span class="terminal-dot yellow" style="display:inline-block; width:10px; height:10px; border-radius:50%; background:#F59E0B;"></span>
                <span class="terminal-dot green" style="display:inline-block; width:10px; height:10px; border-radius:50%; background:#10B981;"></span>
                <span class="badge" id="lib-in-sql-dialect-badge" style="background: #334155; color: #38BDF8; font-weight: 600; padding: 2px 7px; border-radius: 4px; font-size: 10.5px;">Trino</span>
                <span id="lib-in-sql-stats" style="color: #CBD5E1;">1 line</span>
              </div>
              <div class="sql-toolbar-right" style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                <select id="lib-in-sql-snippet-select" class="form-control form-control-sm" style="padding: 2px 8px; font-size: 11px; height: 26px; width: 180px; background: #334155 !important; color: #FFFFFF !important; border: 1px solid #64748B !important; font-weight: 500;">
                  <option value="">⚡ Insert Assertion Template...</option>
                  <option value="null_check">Null / Missing Value Check</option>
                  <option value="duplicate_check">Duplicate Primary Key Check</option>
                  <option value="range_check">Boundary & Range Check</option>
                  <option value="referential_check">Foreign Key Orphan Check</option>
                  <option value="date_freshness_check">Date & Freshness Lag Check</option>
                  <option value="regex_format_check">Pattern / Regex Format Check</option>
                  <option value="exec_verify_query">Verification Assertion Query</option>
                  <option value="exec_defect_audit">Defect Rate & Volume Audit</option>
                </select>
                <button type="button" class="btn btn-sm sql-btn-format" id="btn-format-lib-sql" style="background: #0284C7 !important; color: #FFFFFF !important; border: 1px solid #38BDF8 !important; font-weight: 700 !important; padding: 2px 10px; font-size: 11px; height: 26px; box-shadow: 0 1px 3px rgba(2, 132, 199, 0.4);" title="Beautify & capitalize SQL keywords">🎨 Format</button>
                <button type="button" class="btn btn-sm sql-btn-syntax" id="btn-toggle-lib-syntax" style="background: #7C3AED !important; color: #FFFFFF !important; border: 1px solid #A78BFA !important; font-weight: 700 !important; padding: 2px 10px; font-size: 11px; height: 26px; box-shadow: 0 1px 3px rgba(124, 58, 237, 0.4);" title="Toggle syntax-highlighted preview">👁️ Syntax</button>
                <button type="button" class="btn btn-sm sql-btn-copy" id="btn-copy-lib-sql" style="background: #059669 !important; color: #FFFFFF !important; border: 1px solid #34D399 !important; font-weight: 700 !important; padding: 2px 10px; font-size: 11px; height: 26px; box-shadow: 0 1px 3px rgba(5, 150, 105, 0.4);" title="Copy query to clipboard">📋 Copy</button>
                <button type="button" class="btn btn-sm sql-btn-clear" id="btn-clear-lib-sql" style="background: #DC2626 !important; color: #FFFFFF !important; border: 1px solid #F87171 !important; font-weight: 700 !important; padding: 2px 10px; font-size: 11px; height: 26px; box-shadow: 0 1px 3px rgba(220, 38, 38, 0.4);" title="Clear editor content">🧹 Clear</button>
              </div>
            </div>
            <div class="sql-editor-body" style="position: relative; display: flex; min-height: 180px; max-height: 300px; overflow: auto; background: #0F172A; font-family: 'Consolas', 'Fira Code', 'Courier New', monospace; font-size: 12.5px; line-height: 1.6;">
              <div id="lib-in-sql-lines" class="sql-line-numbers" style="padding: 10px 8px; background: #090D16; color: #64748B; text-align: right; user-select: none; border-right: 1px solid #1E293B; min-width: 40px; white-space: pre-line; font-size: 12px;">1</div>
              <textarea id="lib-in-sql" class="sql-input-area" spellcheck="false" style="flex: 1; padding: 10px 12px; background: transparent; color: #F8FAFC; border: none; outline: none; font-family: inherit; font-size: inherit; line-height: inherit; resize: none; white-space: pre; overflow-wrap: normal; overflow-x: auto;" placeholder="-- Enter SQL validation assertion here...&#10;SELECT *&#10;FROM target_table&#10;WHERE column_name IS NULL;"></textarea>
            </div>
            <div id="lib-in-sql-preview" class="sql-syntax-preview" style="max-height: 250px; font-size: 12px; padding: 10px 14px;"></div>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Execution Notes / Context</label>
          <input type="text" id="lib-in-notes" class="form-control" placeholder="e.g. Daily partition uniqueness check">
        </div>
        <div class="form-group">
          <label class="form-label">Expected Result</label>
          <input type="text" id="lib-in-expected" class="form-control" placeholder="e.g. 0 rows returned (Zero duplicates)">
        </div>
      `, [
        { label: 'Cancel', class: 'btn-outline', action: () => this.closeModal() },
        { label: 'Save Assertion', class: 'btn-primary', action: async () => {
          const title = (document.getElementById('lib-in-title')?.value || '').trim();
          const sql = (document.getElementById('lib-in-sql')?.value || '').trim();
          if (!title) { this.showToast('Title is required', 'warning'); return; }
          if (!sql) { this.showToast('SQL query is required', 'warning'); return; }

          const now = new Date().toISOString();
          const item = {
            id: 'SQL-MANUAL-' + Date.now(),
            title,
            documentTitle: title,
            documentId: (document.getElementById('lib-in-docid')?.value || '').trim(),
            dialect: document.getElementById('lib-in-dialect')?.value || 'Trino',
            sql,
            notes: (document.getElementById('lib-in-notes')?.value || '').trim(),
            expectedResult: (document.getElementById('lib-in-expected')?.value || '').trim(),
            createdAt: now,
            updatedAt: now
          };

          await this.dbPut('sql_assertions', item);
          if (!this.sqlAssertions) this.sqlAssertions = [];
          this.sqlAssertions.unshift(item);
          await this.syncSqlAssertionsToFile();
          this.closeModal();
          this.updateSidebarBadges();
          this.renderSqlLibrary(document.getElementById('main-content-view'));
          this.showToast('SQL assertion query saved to library', 'success');
        }}
      ], { size: 'lg' });

      // Initialize the modal SQL Editor controls
      this.initModalSqlEditorControls({
        textareaId: 'lib-in-sql',
        linesId: 'lib-in-sql-lines',
        statsId: 'lib-in-sql-stats',
        dialectSelectId: 'lib-in-dialect',
        dialectBadgeId: 'lib-in-sql-dialect-badge',
        formatBtnId: 'btn-format-lib-sql',
        syntaxBtnId: 'btn-toggle-lib-syntax',
        copyBtnId: 'btn-copy-lib-sql',
        clearBtnId: 'btn-clear-lib-sql',
        previewId: 'lib-in-sql-preview',
        snippetSelectId: 'lib-in-sql-snippet-select'
      });
    },

    showEditSqlAssertionModal(id) {
      const item = (this.sqlAssertions || []).find(a => a.id === id);
      if (!item) return;

      this.openModal('Edit SQL Assertion Query', `
        <div class="form-group">
          <label class="form-label required">Document Title / Query Name</label>
          <input type="text" id="lib-edit-title" class="form-control" value="${this.escapeHtml(item.title || '')}">
        </div>
        <div class="grid-cols-2">
          <div class="form-group">
            <label class="form-label">SQL Dialect</label>
            <select id="lib-edit-dialect" class="form-control">
              <option value="Trino" ${item.dialect === 'Trino' ? 'selected' : ''}>Trino</option>
              <option value="Snowflake" ${item.dialect === 'Snowflake' ? 'selected' : ''}>Snowflake</option>
              <option value="PostgreSQL" ${item.dialect === 'PostgreSQL' ? 'selected' : ''}>PostgreSQL</option>
              <option value="BigQuery" ${item.dialect === 'BigQuery' ? 'selected' : ''}>BigQuery</option>
              <option value="Databricks SQL" ${item.dialect === 'Databricks SQL' ? 'selected' : ''}>Databricks SQL</option>
              <option value="MySQL" ${item.dialect === 'MySQL' ? 'selected' : ''}>MySQL</option>
              <option value="ANSI SQL" ${item.dialect === 'ANSI SQL' ? 'selected' : ''}>ANSI SQL</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Associated Document ID</label>
            <input type="text" id="lib-edit-docid" class="form-control" value="${this.escapeHtml(item.documentId || '')}">
          </div>
        </div>
        <div class="form-group" style="margin-bottom: 14px;">
          <label class="form-label required" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <span style="font-weight: 700;">SQL Assertion Query</span>
            <span style="font-size: 11px; color: var(--text-muted); font-weight: 500;">Tab key indents 2 spaces • Exact query preserved</span>
          </label>
          <div class="sql-editor-container" style="border: 1px solid #1E293B; border-radius: 8px; overflow: hidden; background: #0F172A; box-shadow: 0 4px 14px rgba(0,0,0,0.35);">
            <div class="sql-editor-toolbar" style="display: flex; align-items: center; justify-content: space-between; padding: 6px 12px; background: #1E293B; border-bottom: 1px solid #334155; flex-wrap: wrap; gap: 8px;">
              <div class="sql-toolbar-left" style="display: flex; align-items: center; gap: 8px; font-family: monospace; font-size: 11px; color: #94A3B8;">
                <span class="terminal-dot red" style="display:inline-block; width:10px; height:10px; border-radius:50%; background:#EF4444;"></span>
                <span class="terminal-dot yellow" style="display:inline-block; width:10px; height:10px; border-radius:50%; background:#F59E0B;"></span>
                <span class="terminal-dot green" style="display:inline-block; width:10px; height:10px; border-radius:50%; background:#10B981;"></span>
                <span class="badge" id="lib-edit-sql-dialect-badge" style="background: #334155; color: #38BDF8; font-weight: 600; padding: 2px 7px; border-radius: 4px; font-size: 10.5px;">${this.escapeHtml(item.dialect || 'Trino')}</span>
                <span id="lib-edit-sql-stats" style="color: #CBD5E1;">1 line</span>
              </div>
              <div class="sql-toolbar-right" style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                <select id="lib-edit-sql-snippet-select" class="form-control form-control-sm" style="padding: 2px 8px; font-size: 11px; height: 26px; width: 180px; background: #334155 !important; color: #FFFFFF !important; border: 1px solid #64748B !important; font-weight: 500;">
                  <option value="">⚡ Insert Assertion Template...</option>
                  <option value="null_check">Null / Missing Value Check</option>
                  <option value="duplicate_check">Duplicate Primary Key Check</option>
                  <option value="range_check">Boundary & Range Check</option>
                  <option value="referential_check">Foreign Key Orphan Check</option>
                  <option value="date_freshness_check">Date & Freshness Lag Check</option>
                  <option value="regex_format_check">Pattern / Regex Format Check</option>
                  <option value="exec_verify_query">Verification Assertion Query</option>
                  <option value="exec_defect_audit">Defect Rate & Volume Audit</option>
                </select>
                <button type="button" class="btn btn-sm sql-btn-format" id="btn-format-lib-edit-sql" style="background: #0284C7 !important; color: #FFFFFF !important; border: 1px solid #38BDF8 !important; font-weight: 700 !important; padding: 2px 10px; font-size: 11px; height: 26px; box-shadow: 0 1px 3px rgba(2, 132, 199, 0.4);" title="Beautify & capitalize SQL keywords">🎨 Format</button>
                <button type="button" class="btn btn-sm sql-btn-syntax" id="btn-toggle-lib-edit-syntax" style="background: #7C3AED !important; color: #FFFFFF !important; border: 1px solid #A78BFA !important; font-weight: 700 !important; padding: 2px 10px; font-size: 11px; height: 26px; box-shadow: 0 1px 3px rgba(124, 58, 237, 0.4);" title="Toggle syntax-highlighted preview">👁️ Syntax</button>
                <button type="button" class="btn btn-sm sql-btn-copy" id="btn-copy-lib-edit-sql" style="background: #059669 !important; color: #FFFFFF !important; border: 1px solid #34D399 !important; font-weight: 700 !important; padding: 2px 10px; font-size: 11px; height: 26px; box-shadow: 0 1px 3px rgba(5, 150, 105, 0.4);" title="Copy query to clipboard">📋 Copy</button>
                <button type="button" class="btn btn-sm sql-btn-clear" id="btn-clear-lib-edit-sql" style="background: #DC2626 !important; color: #FFFFFF !important; border: 1px solid #F87171 !important; font-weight: 700 !important; padding: 2px 10px; font-size: 11px; height: 26px; box-shadow: 0 1px 3px rgba(220, 38, 38, 0.4);" title="Clear editor content">🧹 Clear</button>
              </div>
            </div>
            <div class="sql-editor-body" style="position: relative; display: flex; min-height: 180px; max-height: 300px; overflow: auto; background: #0F172A; font-family: 'Consolas', 'Fira Code', 'Courier New', monospace; font-size: 12.5px; line-height: 1.6;">
              <div id="lib-edit-sql-lines" class="sql-line-numbers" style="padding: 10px 8px; background: #090D16; color: #64748B; text-align: right; user-select: none; border-right: 1px solid #1E293B; min-width: 40px; white-space: pre-line; font-size: 12px;">1</div>
              <textarea id="lib-edit-sql" class="sql-input-area" spellcheck="false" style="flex: 1; padding: 10px 12px; background: transparent; color: #F8FAFC; border: none; outline: none; font-family: inherit; font-size: inherit; line-height: inherit; resize: none; white-space: pre; overflow-wrap: normal; overflow-x: auto;" placeholder="SELECT * FROM table WHERE ...">${this.escapeHtml(item.sql || '')}</textarea>
            </div>
            <div id="lib-edit-sql-preview" class="sql-syntax-preview" style="max-height: 250px; font-size: 12px; padding: 10px 14px;"></div>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Execution Notes / Context</label>
          <input type="text" id="lib-edit-notes" class="form-control" value="${this.escapeHtml(item.notes || '')}">
        </div>
        <div class="form-group">
          <label class="form-label">Expected Result</label>
          <input type="text" id="lib-edit-expected" class="form-control" value="${this.escapeHtml(item.expectedResult || '')}">
        </div>
      `, [
        { label: 'Cancel', class: 'btn-outline', action: () => this.closeModal() },
        { label: 'Update Query', class: 'btn-primary', action: async () => {
          const title = (document.getElementById('lib-edit-title')?.value || '').trim();
          const sql = (document.getElementById('lib-edit-sql')?.value || '').trim();
          if (!title) { this.showToast('Title is required', 'warning'); return; }
          if (!sql) { this.showToast('SQL query is required', 'warning'); return; }

          item.title = title;
          item.documentTitle = title;
          item.documentId = (document.getElementById('lib-edit-docid')?.value || '').trim();
          item.dialect = document.getElementById('lib-edit-dialect')?.value || 'Trino';
          item.sql = sql;
          item.notes = (document.getElementById('lib-edit-notes')?.value || '').trim();
          item.expectedResult = (document.getElementById('lib-edit-expected')?.value || '').trim();
          item.updatedAt = new Date().toISOString();

          await this.dbPut('sql_assertions', item);
          await this.syncSqlAssertionsToFile();
          this.closeModal();
          this.renderSqlLibrary(document.getElementById('main-content-view'));
          this.showToast('SQL assertion updated successfully', 'success');
        }}
      ], { size: 'lg' });

      // Initialize the modal SQL Editor controls
      this.initModalSqlEditorControls({
        textareaId: 'lib-edit-sql',
        linesId: 'lib-edit-sql-lines',
        statsId: 'lib-edit-sql-stats',
        dialectSelectId: 'lib-edit-dialect',
        dialectBadgeId: 'lib-edit-sql-dialect-badge',
        formatBtnId: 'btn-format-lib-edit-sql',
        syntaxBtnId: 'btn-toggle-lib-edit-syntax',
        copyBtnId: 'btn-copy-lib-edit-sql',
        clearBtnId: 'btn-clear-lib-edit-sql',
        previewId: 'lib-edit-sql-preview',
        snippetSelectId: 'lib-edit-sql-snippet-select'
      });
    },

    async deleteSqlAssertion(id) {
      await this.dbDelete('sql_assertions', id);
      this.sqlAssertions = (this.sqlAssertions || []).filter(a => a.id !== id);
      await this.syncSqlAssertionsToFile();
      this.updateSidebarBadges();
      this.renderSqlLibrary(document.getElementById('main-content-view'));
      this.showToast('SQL query removed from library', 'info');
    },

    async clearAllSqlAssertions() {
      for (const a of (this.sqlAssertions || [])) {
        await this.dbDelete('sql_assertions', a.id);
      }
      this.sqlAssertions = [];
      await this.syncSqlAssertionsToFile();
      this.updateSidebarBadges();
      this.renderSqlLibrary(document.getElementById('main-content-view'));
      this.showToast('SQL Assertion Library cleared', 'info');
    },

    exportSqlAssertionsJson() {
      const data = this.sqlAssertions || [];
      this.downloadJson(data, 'sql_assertions.json');
      this.showToast(`Exported ${data.length} assertion queries to sql_assertions.json`, 'success');
    },

    importSqlAssertionsFromJson(file) {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const parsed = JSON.parse(e.target.result);
          if (!Array.isArray(parsed)) {
            throw new Error('Expected JSON array of queries');
          }
          let count = 0;
          for (const item of parsed) {
            if (item.sql || item.query) {
              const assertion = {
                id: item.id || `SQL-IMP-${Date.now()}-${count}`,
                title: item.title || item.documentTitle || item.name || `Imported Assertion ${count + 1}`,
                documentTitle: item.documentTitle || item.title || 'Imported Document',
                documentId: item.documentId || '',
                dialect: item.dialect || 'Trino',
                sql: (item.sql || item.query || '').trim(),
                notes: item.notes || '',
                expectedResult: item.expectedResult || '',
                threshold: item.threshold || '0',
                createdAt: item.createdAt || new Date().toISOString(),
                updatedAt: new Date().toISOString()
              };
              await this.dbPut('sql_assertions', assertion);
              const idx = (this.sqlAssertions || []).findIndex(x => x.id === assertion.id);
              if (idx >= 0) this.sqlAssertions[idx] = assertion;
              else this.sqlAssertions.push(assertion);
              count++;
            }
          }
          await this.syncSqlAssertionsToFile();
          this.updateSidebarBadges();
          this.renderSqlLibrary(document.getElementById('main-content-view'));
          this.showToast(`Successfully imported ${count} queries into SQL library`, 'success');
        } catch (err) {
          this.showToast('Failed to parse sql_assertions.json: ' + err.message, 'error');
        }
      };
      reader.readAsText(file);
    },

    // ====================================================================
    // 14. VIEW: LOCAL FILE & FILESYSTEM SEARCH
    // ====================================================================

    renderFileSearch(container) {
      container.innerHTML = `
        <div class="tabs-header">
          <button class="tab-btn active" data-tab="tab-search-internal">A. Internal Document Search</button>
          <button class="tab-btn" data-tab="tab-search-filesystem">B. Local Folder & Filesystem Search</button>
        </div>

        <!-- TAB A: INTERNAL SEARCH -->
        <div class="tab-pane active" id="tab-search-internal">
          <div class="card">
            <div class="card-header"><span class="card-title">Search Saved Workspace Data</span></div>
            <div class="card-body">
              <div style="display: flex; gap: 12px; margin-bottom: 20px;">
                <input type="text" id="internal-search-input" class="form-control" style="flex: 1;" placeholder="Search across documents, SQL, rules, comments, notes, issues...">
                <button class="btn btn-primary" id="btn-run-internal-search">Search Workspace</button>
              </div>
              <div id="internal-search-results"></div>
            </div>
          </div>
        </div>

        <!-- TAB B: LOCAL FILESYSTEM SEARCH -->
        <div class="tab-pane" id="tab-search-filesystem">
          <div class="card">
            <div class="card-header">
              <span class="card-title">Search Local Windows Folders & Files</span>
            </div>
            <div class="card-body">
              <div class="alert-banner alert-info">
                <span>ℹ️</span>
                <div>
                  <strong>Browser Security Sandbox Notice:</strong> Web browsers cannot silently access your entire Windows hard drive. You must explicitly select the project folder or files to search using the button below. Searches run 100% locally on your machine.
                </div>
              </div>

              <div class="grid-cols-2" style="margin-bottom: 16px;">
                <div>
                  <label class="form-label">Search Query / Keyword</label>
                  <input type="text" id="fs-search-query" class="form-control" placeholder="e.g. SELECT, CUSTOMER_ID, validation_rule...">
                </div>
                <div>
                  <label class="form-label">Search Mode</label>
                  <div style="display: flex; gap: 14px; margin-top: 8px;">
                    <label><input type="radio" name="fs-mode" value="content" checked> Content & Filename</label>
                    <label><input type="radio" name="fs-mode" value="filename"> Filename Only</label>
                    <label><input type="checkbox" id="fs-chk-case"> Case Sensitive</label>
                  </div>
                </div>
              </div>

              <div style="display: flex; gap: 12px; align-items: center; margin-bottom: 20px;">
                <button class="btn btn-primary" id="btn-fs-select-folder">📂 Select Folder to Search</button>
                <input type="file" id="fs-folder-fallback-input" webkitdirectory directory multiple style="display: none;">
                <button class="btn btn-outline" id="btn-fs-select-files">📄 Or Select Files</button>
                <input type="file" id="fs-files-input" multiple style="display: none;">
                <button class="btn btn-danger btn-sm" id="btn-fs-cancel" style="display: none;">Cancel Search</button>
                <span id="fs-search-status" style="font-size: 12px; color: var(--text-muted);">Ready</span>
              </div>

              <!-- Progress bar -->
              <div id="fs-progress-container" style="display: none; margin-bottom: 16px;">
                <div style="background: var(--surface-border); border-radius: 4px; height: 8px; overflow: hidden;">
                  <div id="fs-progress-bar" style="background: var(--secondary-color); width: 0%; height: 100%; transition: width 0.1s;"></div>
                </div>
              </div>

              <div id="fs-search-results"></div>
            </div>
          </div>
        </div>
      `;

      // Tabs switching
      container.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          container.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
          container.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
          btn.classList.add('active');
          document.getElementById(btn.dataset.tab).classList.add('active');
        });
      });

      // Internal Search Handler
      const runInternalSearch = () => {
        const q = (document.getElementById('internal-search-input').value || '').toLowerCase().trim();
        const resultsEl = document.getElementById('internal-search-results');
        if (!q) {
          resultsEl.innerHTML = '';
          return;
        }

        const matches = [];

        // Search documents (realtime across metadata, teams, users, SQL Trino queries, and mappings)
        this.documents.forEach(d => {
          let foundIn = [];
          if ((d.title || '').toLowerCase().includes(q)) foundIn.push('Title');
          if ((d.id || '').toLowerCase().includes(q)) foundIn.push('Doc ID');
          if ((d.validationType || '').toLowerCase().includes(q)) foundIn.push('Validation Type');
          if ((d.team || '').toLowerCase().includes(q)) foundIn.push('Team');
          if ((d.usernames || []).some(u => (u || '').toLowerCase().includes(q))) foundIn.push('Usernames');
          if ((d.sqlQuery || '').toLowerCase().includes(q)) foundIn.push('SQL Query');
          if ((d.sqlQueries || []).some(sq => (sq.query || '').toLowerCase().includes(q) || (sq.title || '').toLowerCase().includes(q))) foundIn.push('Trino Query');
          if ((d.executiveSummary || '').toLowerCase().includes(q)) foundIn.push('Summary');
          if ((d.businessObjective || '').toLowerCase().includes(q)) foundIn.push('Objective');
          if ((d.notes || '').toLowerCase().includes(q)) foundIn.push('Notes');
          if (foundIn.length > 0) {
            matches.push({ type: 'Document', title: d.title || d.id, id: d.id, foundIn: foundIn.join(', '), doc: d });
          }
        });

        // Search rules
        this.rules.forEach(r => {
          let foundIn = [];
          if ((r.name || '').toLowerCase().includes(q)) foundIn.push('Rule Name');
          if ((r.sql || '').toLowerCase().includes(q)) foundIn.push('Rule SQL');
          if (foundIn.length > 0) {
            matches.push({ type: 'Rule', title: r.name, id: r.id, foundIn: foundIn.join(', '), rule: r });
          }
        });

        if (matches.length === 0) {
          resultsEl.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 24px;">No matches found for "${this.escapeHtml(q)}".</div>`;
          return;
        }

        resultsEl.innerHTML = `
          <div style="font-weight: 700; margin-bottom: 12px;">Found ${matches.length} result(s):</div>
          <div style="display: flex; flex-direction: column; gap: 10px;">
            ${matches.map(m => `
              <div class="card" style="margin-bottom: 0; padding: 12px;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                  <div>
                    <span class="badge ${m.type === 'Document' ? 'badge-passed' : 'badge-info'}" style="margin-right: 8px;">${m.type}</span>
                    <strong>${this.escapeHtml(m.title)}</strong> (${m.id})
                    <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">Matched in: ${m.foundIn}</div>
                  </div>
                  <button class="btn btn-outline btn-sm btn-open-search-match" data-type="${m.type}" data-id="${m.id}">Open</button>
                </div>
              </div>
            `).join('')}
          </div>
        `;

        resultsEl.querySelectorAll('.btn-open-search-match').forEach(b => {
          b.addEventListener('click', () => {
            if (b.dataset.type === 'Document') {
              const doc = this.documents.find(d => d.id === b.dataset.id);
              if (doc) {
                this.currentDoc = doc;
                this.navigateTo('editor');
              }
            } else {
              this.navigateTo('rules');
            }
          });
        });
      };

      const internalSearchInput = document.getElementById('internal-search-input');
      if (internalSearchInput) {
        internalSearchInput.addEventListener('input', runInternalSearch);
      }
      document.getElementById('btn-run-internal-search').addEventListener('click', runInternalSearch);
      document.getElementById('internal-search-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') runInternalSearch();
      });

      // Filesystem search handler
      const folderFallback = document.getElementById('fs-folder-fallback-input');
      const filesInput = document.getElementById('fs-files-input');

      document.getElementById('btn-fs-select-folder').addEventListener('click', async () => {
        if (window.showDirectoryPicker) {
          try {
            const dirHandle = await window.showDirectoryPicker();
            this.searchDirectoryHandle(dirHandle);
          } catch (e) {
            if (e.name !== 'AbortError') {
              // fallback
              folderFallback.click();
            }
          }
        } else {
          folderFallback.click();
        }
      });

      folderFallback.addEventListener('change', (e) => {
        this.searchFileList(Array.from(e.target.files));
      });

      document.getElementById('btn-fs-select-files').addEventListener('click', () => {
        filesInput.click();
      });

      filesInput.addEventListener('change', (e) => {
        this.searchFileList(Array.from(e.target.files));
      });
    },

    async searchFileList(files) {
      const q = document.getElementById('fs-search-query').value;
      if (!q) {
        this.showToast('Please enter a search query', 'error');
        return;
      }

      const isCase = document.getElementById('fs-chk-case').checked;
      const mode = document.querySelector('input[name="fs-mode"]:checked').value;
      const statusEl = document.getElementById('fs-search-status');
      const resultsEl = document.getElementById('fs-search-results');
      const progBar = document.getElementById('fs-progress-bar');
      const progContainer = document.getElementById('fs-progress-container');

      progContainer.style.display = 'block';
      progBar.style.width = '0%';
      statusEl.textContent = `Scanning ${files.length} files...`;

      const matches = [];
      const queryCmp = isCase ? q : q.toLowerCase();

      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        progBar.style.width = `${Math.round(((i + 1) / files.length) * 100)}%`;

        const filenameCmp = isCase ? f.name : f.name.toLowerCase();
        let nameMatch = filenameCmp.includes(queryCmp);

        if (mode === 'filename') {
          if (nameMatch) matches.push({ name: f.name, path: f.webkitRelativePath || f.name, snippet: 'Matched filename' });
          continue;
        }

        // Content search: read text if supported extension
        const ext = f.name.split('.').pop().toLowerCase();
        const textExts = ['sql', 'txt', 'md', 'csv', 'json', 'yaml', 'yml', 'html'];

        if (textExts.includes(ext) && f.size < (this.config.limits.maxFileSizeMB * 1024 * 1024)) {
          try {
            const text = await f.text();
            const textCmp = isCase ? text : text.toLowerCase();
            const pos = textCmp.indexOf(queryCmp);
            if (pos >= 0) {
              const start = Math.max(0, pos - 40);
              const end = Math.min(text.length, pos + q.length + 40);
              const snippet = '...' + text.slice(start, end).replace(/\n/g, ' ') + '...';
              matches.push({ name: f.name, path: f.webkitRelativePath || f.name, snippet });
            }
          } catch (e) {}
        } else if (nameMatch) {
          matches.push({ name: f.name, path: f.webkitRelativePath || f.name, snippet: 'Filename matched' });
        }
      }

      progContainer.style.display = 'none';
      statusEl.textContent = `Search finished. Found ${matches.length} matches.`;

      if (matches.length === 0) {
        resultsEl.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 24px;">No files matched query "${this.escapeHtml(q)}".</div>`;
        return;
      }

      resultsEl.innerHTML = `
        <div style="font-weight: 700; margin-bottom: 12px;">Matched Files (${matches.length}):</div>
        <div style="display: flex; flex-direction: column; gap: 8px;">
          ${matches.map(m => `
            <div class="card" style="margin-bottom: 0; padding: 10px 14px;">
              <strong>📄 ${this.escapeHtml(m.path)}</strong>
              <div style="font-size: 12px; font-family: monospace; color: var(--text-muted); margin-top: 4px; background: var(--surface-alt); padding: 6px; border-radius: 4px;">
                ${this.escapeHtml(m.snippet)}
              </div>
            </div>
          `).join('')}
        </div>
      `;
    },

    async searchDirectoryHandle(dirHandle) {
      const files = [];
      async function collect(handle, path = '') {
        for await (const entry of handle.values()) {
          if (entry.kind === 'file') {
            const file = await entry.getFile();
            file.customPath = path + '/' + file.name;
            files.push(file);
          } else if (entry.kind === 'directory') {
            await collect(entry, path + '/' + entry.name);
          }
        }
      }
      await collect(dirHandle, dirHandle.name);
      this.searchFileList(files);
    },

    // ====================================================================
    // 15. VIEW: PDF IMPORT & AUTOMATIC FIELD MAPPING
    // ====================================================================

    renderPdfImport(container) {
      container.innerHTML = `
        <div class="card">
          <div class="card-header"><span class="card-title">Extract & Auto-Map Legacy PDF Reports</span></div>
          <div class="card-body">
            <div class="alert-banner alert-info">
              <span>ℹ️</span>
              <div>
                <strong>Local Browser Extraction:</strong> Uses locally bundled PDF.js. Your PDF is processed directly inside your browser. No files are uploaded to any external server.
              </div>
            </div>

            <div style="border: 2px dashed var(--surface-border-strong); border-radius: var(--border-radius-md); padding: 36px; text-align: center; background: var(--surface-alt); margin-bottom: 24px;" id="pdf-drop-zone">
              <span style="font-size: 40px;">📄</span>
              <h3 style="font-size: 16px; margin: 10px 0 6px 0;">Drop previous PDF report here</h3>
              <p style="font-size: 12px; color: var(--text-muted); margin-bottom: 16px;">Or browse from your computer</p>
              <button class="btn btn-primary btn-sm" id="btn-browse-pdf">Browse PDF File</button>
              <input type="file" id="pdf-file-input" accept=".pdf" style="display: none;">
            </div>

            <div id="pdf-extraction-progress" style="display: none; text-align: center; padding: 20px;">
              <span style="font-size: 24px;">⏳</span>
              <div style="margin-top: 8px;">Extracting text and analyzing data quality fields...</div>
            </div>

            <div id="pdf-mapping-review" style="display: none;">
              <h3 style="font-size: 16px; font-weight: 700; margin-bottom: 12px;">Heuristic Field Mapping Review</h3>
              <p style="font-size: 12px; color: var(--text-muted); margin-bottom: 16px;">Review and refine extracted values before creating document:</p>
              
              <div class="table-responsive">
                <table class="table-custom" style="margin-bottom: 20px;">
                  <thead>
                    <tr>
                      <th>Target Field</th>
                      <th>Extracted Value</th>
                      <th>Confidence</th>
                    </tr>
                  </thead>
                  <tbody id="tbody-pdf-mapping-fields"></tbody>
                </table>
              </div>

              <div style="display: flex; justify-content: flex-end; gap: 12px;">
                <button class="btn btn-outline" id="btn-cancel-pdf-import">Cancel</button>
                <button class="btn btn-primary" id="btn-confirm-pdf-import">Create Document from Extracted Data</button>
              </div>
            </div>
          </div>
        </div>
      `;

      const fileInput = document.getElementById('pdf-file-input');
      const btnBrowse = document.getElementById('btn-browse-pdf');
      const dropZone = document.getElementById('pdf-drop-zone');

      btnBrowse.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', (e) => {
        if (e.target.files[0]) this.processPdfFile(e.target.files[0]);
      });

      dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.style.borderColor = 'var(--secondary-color)'; });
      dropZone.addEventListener('dragleave', () => { dropZone.style.borderColor = 'var(--surface-border-strong)'; });
      dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.style.borderColor = 'var(--surface-border-strong)';
        if (e.dataTransfer.files[0]) this.processPdfFile(e.dataTransfer.files[0]);
      });
    },

    async processPdfFile(file) {
      if (!window.pdfjsLib) {
        this.showToast('PDF.js library is not loaded', 'error');
        return;
      }

      const progressEl = document.getElementById('pdf-extraction-progress');
      const reviewEl = document.getElementById('pdf-mapping-review');
      progressEl.style.display = 'block';

      try {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        let fullText = '';

        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          const pageText = content.items.map(item => item.str).join(' ');
          fullText += pageText + '\n';
        }

        progressEl.style.display = 'none';

        if (!fullText.trim()) {
          this.showToast('No extractable text found in this PDF (it may be a scanned image). Please use manual entry.', 'error');
          return;
        }

        // Heuristic extraction
        const extracted = this.extractFieldsFromPdfText(fullText, file.name);
        this.displayPdfMappingReview(extracted);
      } catch (err) {
        progressEl.style.display = 'none';
        this.showToast('Error parsing PDF: ' + err.message, 'error');
      }
    },

    extractFieldsFromPdfText(text, filename) {
      const result = {
        title: '',
        documentType: 'Data Quality Validation Rules',
        domain: '',
        system: '',
        table: '',
        sql: '',
        expected: '',
        actual: '',
        owner: ''
      };

      // Heuristic Title
      const titleMatch = text.match(/(?:Title|Specification|Document|Audit):\s*([^\n\r]+)/i);
      result.title = titleMatch ? titleMatch[1].trim() : filename.replace(/\.pdf$/i, '');

      // Domain
      const domainMatch = text.match(/(?:Domain|Business Domain):\s*([^\n\r]+)/i);
      if (domainMatch) result.domain = domainMatch[1].trim();

      // System / Source
      const srcMatch = text.match(/(?:Source System|Database|Source):\s*([^\n\r]+)/i);
      if (srcMatch) result.system = srcMatch[1].trim();

      // Table
      const tableMatch = text.match(/(?:Target Table|Table|View):\s*([^\n\r]+)/i);
      if (tableMatch) result.table = tableMatch[1].trim();

      // Owner
      const ownerMatch = text.match(/(?:Owner|Author|Engineer):\s*([^\n\r]+)/i);
      if (ownerMatch) result.owner = ownerMatch[1].trim();

      // Expected Result
      const expMatch = text.match(/(?:Expected Result|Expected):\s*([^\n\r]+)/i);
      if (expMatch) result.expected = expMatch[1].trim();

      // SQL Query detection
      const sqlMatch = text.match(/(SELECT\s+[\s\S]+?(?:;|FROM\s+[A-Za-z0-9_.]+(?:\s+WHERE[\s\S]+?)?))/i);
      if (sqlMatch) {
        result.sql = sqlMatch[1].trim();
      }

      return result;
    },

    displayPdfMappingReview(data) {
      const reviewEl = document.getElementById('pdf-mapping-review');
      const tbody = document.getElementById('tbody-pdf-mapping-fields');
      reviewEl.style.display = 'block';

      const fields = [
        { key: 'title', label: 'Document Title', val: data.title, conf: data.title ? 'High' : 'Low' },
        { key: 'domain', label: 'Business Domain', val: data.domain, conf: data.domain ? 'High' : 'Low' },
        { key: 'system', label: 'Source System', val: data.system, conf: data.system ? 'Medium' : 'Low' },
        { key: 'table', label: 'Target Table', val: data.table, conf: data.table ? 'Medium' : 'Low' },
        { key: 'owner', label: 'Data Owner', val: data.owner, conf: data.owner ? 'Medium' : 'Low' },
        { key: 'expected', label: 'Expected Result', val: data.expected, conf: data.expected ? 'High' : 'Low' },
        { key: 'sql', label: 'SQL Query', val: data.sql, conf: data.sql ? 'High' : 'Low', isArea: true }
      ];

      tbody.innerHTML = fields.map(f => `
        <tr>
          <td style="width: 20%;"><strong>${f.label}</strong></td>
          <td>
            ${f.isArea ? `
              <textarea class="form-control form-control-sm" id="pdf-map-${f.key}" rows="3" style="font-family: monospace;">${this.escapeHtml(f.val)}</textarea>
            ` : `
              <input type="text" class="form-control form-control-sm" id="pdf-map-${f.key}" value="${this.escapeHtml(f.val)}">
            `}
          </td>
          <td style="width: 15%;">
            <span class="badge ${f.conf === 'High' ? 'badge-passed' : f.conf === 'Medium' ? 'badge-warning' : 'badge-status-draft'}">${f.conf}</span>
          </td>
        </tr>
      `).join('');

      document.getElementById('btn-confirm-pdf-import').onclick = () => {
        const now = new Date().toISOString();
        const newDoc = {
          id: 'DOC-PDF-' + Math.floor(1000 + Math.random() * 9000),
          title: document.getElementById('pdf-map-title').value.trim() || 'Extracted Document',
          documentType: 'Data Quality Validation Rules',
          businessDomain: document.getElementById('pdf-map-domain').value.trim(),
          owner: document.getElementById('pdf-map-owner').value.trim(),
          status: 'Draft',
          version: '1.0',
          createdAt: now,
          updatedAt: now,
          executiveSummary: 'Imported from legacy PDF document.',
          dataSource: {
            system: document.getElementById('pdf-map-system').value.trim(),
            tables: [document.getElementById('pdf-map-table').value.trim()].filter(Boolean),
            mappings: []
          },
          sqlDialect: 'Snowflake',
          sqlQuery: document.getElementById('pdf-map-sql').value.trim(),
          expectedResult: document.getElementById('pdf-map-expected').value.trim(),
          rules: [],
          executions: [],
          issues: [],
          approvals: []
        };

        this.currentDoc = newDoc;
        this.navigateTo('editor');
        this.showToast('Document created from PDF extraction', 'success');
      };

      document.getElementById('btn-cancel-pdf-import').onclick = () => {
        reviewEl.style.display = 'none';
      };
    },

    // ====================================================================
    // 16. VIEW: DBT ARTIFACTS IMPORT
    // ====================================================================

    renderDbtImport(container) {
      container.innerHTML = `
        <div class="card">
          <div class="card-header"><span class="card-title">dbt Core / Cloud Artifacts Local Parser</span></div>
          <div class="card-body">
            <div class="alert-banner alert-info">
              <span>ℹ️</span>
              <div>
                Select your dbt output JSON files (e.g., from <code>target/manifest.json</code>, <code>run_results.json</code>, or <code>catalog.json</code>). They will be parsed entirely inside your browser.
              </div>
            </div>

            <div class="grid-cols-3" style="margin-bottom: 20px;">
              <div>
                <label class="form-label">manifest.json (Models & Tests)</label>
                <input type="file" id="dbt-manifest-input" class="form-control" accept=".json">
              </div>
              <div>
                <label class="form-label">run_results.json (Execution Results)</label>
                <input type="file" id="dbt-run-results-input" class="form-control" accept=".json">
              </div>
              <div>
                <label class="form-label">catalog.json (Columns & Schemas)</label>
                <input type="file" id="dbt-catalog-input" class="form-control" accept=".json">
              </div>
            </div>

            <div style="display: flex; gap: 10px; margin-bottom: 24px;">
              <button class="btn btn-outline btn-sm" id="btn-load-sample-dbt">Load Sample dbt Files</button>
            </div>

            <div id="dbt-parsed-results" style="display: none;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                <h3 style="font-size: 15px; font-weight: 700;">Discovered dbt Models & Tests</h3>
                <button class="btn btn-primary btn-sm" id="btn-convert-selected-dbt">Convert Selected to DQD Documents & Rules</button>
              </div>

              <div class="table-responsive" style="max-height: 400px; overflow: auto; border: 1px solid var(--surface-border); border-radius: var(--border-radius-sm);">
                <table class="table-custom">
                  <thead>
                    <tr>
                      <th><input type="checkbox" id="chk-dbt-all" checked></th>
                      <th>Type</th>
                      <th>Name</th>
                      <th>Description</th>
                      <th>Test Status</th>
                      <th>Failures</th>
                    </tr>
                  </thead>
                  <tbody id="tbody-dbt-parsed-rows"></tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      `;

      let manifestData = null;
      let runResultsData = null;
      let catalogData = null;

      const triggerParse = () => {
        if (!manifestData) return;
        this.parseDbtArtifacts(manifestData, runResultsData, catalogData);
      };

      document.getElementById('dbt-manifest-input').addEventListener('change', async (e) => {
        if (e.target.files[0]) {
          manifestData = JSON.parse(await e.target.files[0].text());
          triggerParse();
        }
      });
      document.getElementById('dbt-run-results-input').addEventListener('change', async (e) => {
        if (e.target.files[0]) {
          runResultsData = JSON.parse(await e.target.files[0].text());
          triggerParse();
        }
      });
      document.getElementById('dbt-catalog-input').addEventListener('change', async (e) => {
        if (e.target.files[0]) {
          catalogData = JSON.parse(await e.target.files[0].text());
          triggerParse();
        }
      });

      document.getElementById('btn-load-sample-dbt').addEventListener('click', async () => {
        manifestData = await this.fetchJsonOrDefault('samples/dbt_manifest_sample.json', null);
        runResultsData = await this.fetchJsonOrDefault('samples/dbt_run_results_sample.json', null);
        catalogData = await this.fetchJsonOrDefault('samples/dbt_catalog_sample.json', null);
        triggerParse();
        this.showToast('Sample dbt artifacts loaded', 'info');
      });
    },

    parseDbtArtifacts(manifest, runResults, catalog) {
      const resultsContainer = document.getElementById('dbt-parsed-results');
      const tbody = document.getElementById('tbody-dbt-parsed-rows');
      resultsContainer.style.display = 'block';

      const items = [];
      const nodes = manifest.nodes || {};

      // Map run results by unique_id
      const runMap = {};
      if (runResults && runResults.results) {
        runResults.results.forEach(r => { runMap[r.unique_id] = r; });
      }

      for (const [id, node] of Object.entries(nodes)) {
        if (node.resource_type === 'model' || node.resource_type === 'test') {
          const run = runMap[id];
          items.push({
            id,
            type: node.resource_type,
            name: node.name,
            description: node.description || '',
            sql: node.compiled_code || node.raw_code || '',
            status: run ? run.status.toUpperCase() : 'NOT RUN',
            failures: run ? (run.failures || 0) : 0,
            node
          });
        }
      }

      this._dbtItems = items;

      tbody.innerHTML = items.map((it, idx) => `
        <tr>
          <td><input type="checkbox" class="chk-dbt-item" data-idx="${idx}" checked></td>
          <td><span class="badge ${it.type === 'model' ? 'badge-info' : 'badge-status-in-review'}">${it.type}</span></td>
          <td><strong>${this.escapeHtml(it.name)}</strong></td>
          <td>${this.escapeHtml(it.description || '')}</td>
          <td>${this.getStatusBadge(it.status)}</td>
          <td>${it.failures}</td>
        </tr>
      `).join('');

      document.getElementById('chk-dbt-all').addEventListener('change', (e) => {
        document.querySelectorAll('.chk-dbt-item').forEach(c => { c.checked = e.target.checked; });
      });

      document.getElementById('btn-convert-selected-dbt').onclick = async () => {
        const checked = document.querySelectorAll('.chk-dbt-item:checked');
        let docCreated = 0;
        let rulesCreated = 0;

        for (const chk of checked) {
          const item = this._dbtItems[parseInt(chk.dataset.idx, 10)];
          if (item.type === 'model') {
            const doc = {
              id: 'DOC-DBT-' + item.name.toUpperCase(),
              title: `dbt Model: ${item.name}`,
              documentType: 'dbt Documentation',
              businessDomain: item.node.meta?.domain || 'Analytics',
              owner: item.node.meta?.owner || 'Analytics Engineering',
              status: 'Approved',
              version: '1.0',
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              executiveSummary: item.description || `dbt model documentation for ${item.name}.`,
              dataSource: {
                system: 'dbt / Data Warehouse',
                catalog: item.node.database || '',
                schema: item.node.schema || '',
                tables: [item.name],
                mappings: []
              },
              sqlDialect: 'Snowflake',
              sqlQuery: item.sql,
              expectedResult: 'Model compiled and built without error',
              rules: [],
              executions: []
            };
            await this.dbPut('documents', doc);
            this.documents.unshift(doc);
            docCreated++;
          } else if (item.type === 'test') {
            const rule = {
              id: 'RULE-DBT-' + item.name.toUpperCase().slice(0, 24),
              name: item.name,
              dimension: item.name.includes('unique') ? 'Uniqueness' : item.name.includes('not_null') ? 'Completeness' : 'Validity',
              severity: 'High',
              description: item.description || `dbt test assertion: ${item.name}`,
              sql: item.sql,
              expectedResult: '0 rows failed',
              threshold: '0',
              dialect: 'Snowflake'
            };
            await this.dbPut('rules', rule);
            this.rules.unshift(rule);
            rulesCreated++;
          }
        }

        this.updateSidebarBadges();
        this.showToast(`Converted ${docCreated} models into documents and ${rulesCreated} tests into rules!`, 'success');
      };
    },

    // ====================================================================
    // 17. VIEW: QUALITY SCORECARDS
    // ====================================================================

    renderScorecards(container) {
      container = container || document.getElementById('main-content-view');
      if (!container) return;

      // Destroy prior Chart.js instances to prevent canvas reuse errors
      if (Array.isArray(this._analyticsCharts)) {
        this._analyticsCharts.forEach(ch => {
          try { ch.destroy(); } catch (_) {}
        });
      }
      this._analyticsCharts = [];

      const docs = Array.isArray(this.documents) ? this.documents : [];
      const projects = Array.isArray(this.projects) ? this.projects : [];
      const sqlItems = Array.isArray(this.sqlAssertions) ? this.sqlAssertions : [];
      const actions = typeof this.collectAllBreakdownActions === 'function' ? this.collectAllBreakdownActions() : [];

      const modeCounts = { spec: 0, breakdown: 0, hybrid: 0 };
      const statusCounts = {};
      const tagSet = new Set();
      const projectCounts = {};
      const projectNameById = {};
      projects.forEach(p => {
        if (p && p.id) {
          projectNameById[p.id] = p.name || 'Project';
          projectCounts[p.id] = 0;
        }
        if (Array.isArray(p?.tags)) p.tags.forEach(t => { if (t) tagSet.add(String(t).trim()); });
      });

      const tableUsage = new Map();
      const addTable = (rawPath, docId) => {
        const clean = String(rawPath || '').trim();
        if (!clean) return;
        const key = clean.toLowerCase();
        if (!tableUsage.has(key)) tableUsage.set(key, { path: clean, docs: new Set() });
        tableUsage.get(key).docs.add(docId);
      };

      docs.forEach(doc => {
        const mode = (doc.docMode || 'spec').toLowerCase();
        if (mode === 'breakdown') modeCounts.breakdown++;
        else if (mode === 'hybrid') modeCounts.hybrid++;
        else modeCounts.spec++;

        const st = String(doc.status || 'Draft').trim() || 'Draft';
        statusCounts[st] = (statusCounts[st] || 0) + 1;

        if (Array.isArray(doc.tags)) doc.tags.forEach(t => { if (t) tagSet.add(String(t).trim()); });

        if (doc.projectId && projectCounts[doc.projectId] !== undefined) projectCounts[doc.projectId]++;
        else projectCounts['__unassigned__'] = (projectCounts['__unassigned__'] || 0) + 1;

        if (doc.dataSource && typeof doc.dataSource === 'object') {
          if (Array.isArray(doc.dataSource.tableEntries)) {
            doc.dataSource.tableEntries.forEach(s => {
              if (typeof s === 'string') addTable(s, doc.id);
              else if (s) {
                const p = s.fullPath || [s.catalog || s.database, s.schema, s.table].map(v => String(v || '').trim()).filter(Boolean).join('.');
                addTable(p, doc.id);
              }
            });
          }
          if (Array.isArray(doc.dataSource.tables)) {
            const cat = String(doc.dataSource.catalog || doc.dataSource.database || '').trim();
            const sch = String(doc.dataSource.schema || '').trim();
            doc.dataSource.tables.forEach(t => {
              const raw = String(t || '').trim();
              if (!raw) return;
              const p = raw.includes('.') ? raw : [cat, sch, raw].filter(Boolean).join('.');
              addTable(p, doc.id);
            });
          }
        }
        if (Array.isArray(doc.sources)) {
          doc.sources.forEach(s => {
            if (typeof s === 'string') addTable(s, doc.id);
            else if (s) {
              const p = s.fullPath || [s.catalog || s.database, s.schema, s.table].filter(Boolean).join('.');
              addTable(p, doc.id);
            }
          });
        }
        if (doc.source) {
          const s = doc.source;
          if (typeof s === 'string') addTable(s, doc.id);
          else {
            const p = s.fullPath || [s.catalog || s.database, s.schema, s.table].filter(Boolean).join('.');
            addTable(p, doc.id);
          }
        }
        if (Array.isArray(doc.breakdown?.technicalContext?.tables)) {
          doc.breakdown.technicalContext.tables.forEach(t => {
            if (typeof t === 'string') addTable(t, doc.id);
            else if (t) {
              const p = t.fullPath || [t.catalog || t.database, t.schema, t.table].filter(Boolean).join('.');
              addTable(p, doc.id);
            }
          });
        }
      });

      const datedActions = actions.filter(a => a.dateInfo && a.dateInfo.hasDate).length;
      const assignedActions = actions.filter(a => Boolean(a.owner)).length;

      const topTables = Array.from(tableUsage.values())
        .map(entry => ({ path: entry.path, count: entry.docs.size }))
        .sort((a, b) => b.count - a.count || a.path.localeCompare(b.path))
        .slice(0, 10);

      const ownerMap = new Map();
      const actionTypeMap = new Map();
      actions.forEach(a => {
        const owner = a.owner || 'Unassigned';
        if (!ownerMap.has(owner)) ownerMap.set(owner, { owner, total: 0, dated: 0 });
        const rec = ownerMap.get(owner);
        rec.total++;
        if (a.dateInfo && a.dateInfo.hasDate) rec.dated++;

        if (a.actionType) {
          actionTypeMap.set(a.actionType, (actionTypeMap.get(a.actionType) || 0) + 1);
        }
      });
      const topOwners = Array.from(ownerMap.values()).sort((a, b) => b.total - a.total || a.owner.localeCompare(b.owner)).slice(0, 8);
      const topTypes = Array.from(actionTypeMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10);

      const projectLabels = [];
      const projectData = [];
      projects.forEach(p => {
        projectLabels.push(p.name || 'Project');
        projectData.push(projectCounts[p.id] || 0);
      });
      if ((projectCounts['__unassigned__'] || 0) > 0 || projectLabels.length === 0) {
        projectLabels.push('Unassigned');
        projectData.push(projectCounts['__unassigned__'] || 0);
      }

      container.innerHTML = `
        <div class="grid-cols-4" style="margin-bottom: 20px;">
          <div class="metric-tile">
            <div class="metric-icon-box" style="background: rgba(91,92,230,0.12); color: var(--primary-color);">📄</div>
            <div>
              <div class="metric-value">${docs.length}</div>
              <div class="metric-label">Total Documents</div>
              <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">${modeCounts.spec} Spec · ${modeCounts.breakdown} Breakdown · ${modeCounts.hybrid} Hybrid</div>
            </div>
          </div>
          <div class="metric-tile">
            <div class="metric-icon-box" style="background: rgba(16,185,129,0.12); color: var(--status-passed);">📁</div>
            <div>
              <div class="metric-value">${projects.length}</div>
              <div class="metric-label">Projects</div>
              <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">${tagSet.size} unique tag(s)</div>
            </div>
          </div>
          <div class="metric-tile">
            <div class="metric-icon-box" style="background: rgba(245,158,11,0.14); color: #d97706;">📅</div>
            <div style="flex:1;">
              <div class="metric-value">${actions.length}</div>
              <div class="metric-label">Breakdown Actions</div>
              <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px; display: flex; align-items: center; justify-content: space-between; gap: 6px;">
                <span>${datedActions} with date · ${assignedActions} assigned</span>
              </div>
              <button type="button" class="btn btn-outline btn-sm" id="btn-analytics-open-actions" style="margin-top:6px;padding:2px 8px;font-size:11px;">Open Tracker →</button>
            </div>
          </div>
          <div class="metric-tile">
            <div class="metric-icon-box" style="background: rgba(14,165,233,0.12); color: #0284c7;">🗄️</div>
            <div>
              <div class="metric-value">${tableUsage.size}</div>
              <div class="metric-label">Referenced Tables</div>
              <div style="font-size: 11px; color: var(--text-muted); margin-top: 2px;">${sqlItems.length} saved SQL quer${sqlItems.length === 1 ? 'y' : 'ies'}</div>
            </div>
          </div>
        </div>

        <div class="grid-cols-2" style="margin-bottom: 20px;">
          <div class="card">
            <div class="card-header" style="justify-content:space-between;">
              <span class="card-title">Documents by Type / Mode</span>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${Object.entries(statusCounts).map(([st, cnt]) => `<span class="badge badge-neutral" style="font-size:10.5px;">${this.escapeHtml(st)}: ${cnt}</span>`).join('')}
              </div>
            </div>
            <div class="card-body" style="height: 290px; display: flex; align-items: center; justify-content: center;">
              ${docs.length === 0 ? '<div style="color:var(--text-muted);font-size:0.9rem;">No documents yet. Create one in Document Studio to see analytics.</div>' : '<canvas id="chart-docs-mode"></canvas>'}
            </div>
          </div>

          <div class="card">
            <div class="card-header"><span class="card-title">Documents by Project</span></div>
            <div class="card-body" style="height: 290px; display: flex; align-items: center; justify-content: center;">
              ${docs.length === 0 ? '<div style="color:var(--text-muted);font-size:0.9rem;">No documents assigned to projects yet.</div>' : '<canvas id="chart-docs-project"></canvas>'}
            </div>
          </div>
        </div>

        <div class="grid-cols-2">
          <div class="card">
            <div class="card-header" style="justify-content:space-between;">
              <span class="card-title">Top Referenced Tables</span>
              <span style="font-size:11px;color:var(--text-muted);">Click a table to run Impact Search</span>
            </div>
            <div class="card-body">
              ${topTables.length === 0 ? '<div style="color:var(--text-muted);font-size:0.88rem;">No table paths referenced yet. Add Target Table Paths inside any document or breakdown.</div>' : `
                <div class="analytics-rank-list">
                  ${topTables.map(t => `
                    <div class="analytics-rank-row">
                      <button type="button" class="analytics-table-btn" data-table-path="${this.escapeHtml(t.path)}">${this.escapeHtml(t.path)}</button>
                      <span class="badge badge-info">${t.count} doc${t.count === 1 ? '' : 's'}</span>
                    </div>
                  `).join('')}
                </div>
              `}
            </div>
          </div>

          <div class="card">
            <div class="card-header" style="justify-content:space-between;">
              <span class="card-title">Breakdown Workload by Owner &amp; Action Type</span>
              <button type="button" class="btn btn-outline btn-sm" id="btn-analytics-workload-tracker">Open Action Tracker</button>
            </div>
            <div class="card-body">
              ${topOwners.length === 0 ? '<div style="color:var(--text-muted);font-size:0.88rem;">No breakdown items logged yet.</div>' : `
                <div class="analytics-rank-list" style="margin-bottom:14px;">
                  ${topOwners.map(o => `
                    <div class="analytics-rank-row">
                      <span style="font-weight:700;font-size:0.86rem;">${this.escapeHtml(o.owner)}</span>
                      <div style="display:flex;gap:6px;align-items:center;">
                        <span class="badge badge-neutral">${o.total} item${o.total === 1 ? '' : 's'}</span>
                        <span class="badge badge-info">${o.dated} dated</span>
                      </div>
                    </div>
                  `).join('')}
                </div>
              `}
              ${topTypes.length > 0 ? `
                <div style="border-top:1px solid var(--surface-border);padding-top:12px;">
                  <div style="font-size:0.75rem;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:8px;">Top Action Types</div>
                  <div style="display:flex;flex-wrap:wrap;gap:6px;">
                    ${topTypes.map(([t, cnt]) => `<span class="badge badge-info">${this.escapeHtml(t)}: <strong>${cnt}</strong></span>`).join('')}
                  </div>
                </div>
              ` : ''}
            </div>
          </div>
        </div>
      `;

      container.querySelector('#btn-analytics-open-actions')?.addEventListener('click', () => this.navigateTo('action-tracker'));
      container.querySelector('#btn-analytics-workload-tracker')?.addEventListener('click', () => this.navigateTo('action-tracker'));
      container.querySelectorAll('.analytics-table-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const tablePath = btn.dataset.tablePath || '';
          if (typeof this.openTableImpactModal === 'function') this.openTableImpactModal(tablePath);
          else if (typeof this.openDeepSearchModal === 'function') this.openDeepSearchModal(tablePath);
        });
      });

      if (window.Chart && docs.length > 0) {
        const ctxMode = document.getElementById('chart-docs-mode');
        if (ctxMode) {
          this._analyticsCharts.push(new Chart(ctxMode, {
            type: 'doughnut',
            data: {
              labels: ['Spec', 'Breakdown', 'Hybrid'],
              datasets: [{
                data: [modeCounts.spec, modeCounts.breakdown, modeCounts.hybrid],
                backgroundColor: ['#5B5CE6', '#0EA5E9', '#10B981']
              }]
            },
            options: { responsive: true, maintainAspectRatio: false }
          }));
        }

        const ctxProj = document.getElementById('chart-docs-project');
        if (ctxProj) {
          this._analyticsCharts.push(new Chart(ctxProj, {
            type: 'bar',
            data: {
              labels: projectLabels,
              datasets: [{
                label: 'Documents',
                data: projectData,
                backgroundColor: this.config?.pdfBranding?.accentColor || '#5B5CE6',
                borderRadius: 6
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
            }
          }));
        }
      }
    },

    // ====================================================================
    // 18. VIEW: APPROVALS & GOVERNANCE
    // ====================================================================

    renderApprovals(container) {
      container.innerHTML = `
        <div class="card">
          <div class="card-header"><span class="card-title">Approval Workflow & Sign-Off Management</span></div>
          <div class="card-body table-responsive" style="padding: 0;">
            <table class="table-custom">
              <thead>
                <tr>
                  <th>Document ID</th>
                  <th>Title</th>
                  <th>Domain</th>
                  <th>Author</th>
                  <th>Current Status</th>
                  <th>Assigned Reviewer</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${this.documents.map(doc => `
                  <tr>
                    <td><strong>${doc.id}</strong></td>
                    <td>${this.escapeHtml(doc.title)}</td>
                    <td>${this.escapeHtml(doc.businessDomain || 'N/A')}</td>
                    <td>${this.escapeHtml(doc.owner || 'N/A')}</td>
                    <td>${this.getStatusBadge(doc.status)}</td>
                    <td>${this.escapeHtml(doc.reviewer || 'Unassigned')}</td>
                    <td>
                      <button class="btn btn-outline btn-sm btn-action-signoff" data-id="${doc.id}">Sign-Off</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;

      container.querySelectorAll('.btn-action-signoff').forEach(b => {
        b.addEventListener('click', () => {
          const doc = this.documents.find(d => d.id === b.dataset.id);
          if (doc) {
            this.currentDoc = doc;
            this.showApprovalModal();
          }
        });
      });
    },

    showApprovalModal() {
      this.openModal('Record Governance Sign-Off', `
        <div class="form-group">
          <label class="form-label required">Reviewer Name & Title</label>
          <input type="text" id="app-in-reviewer" class="form-control" value="${this.escapeHtml(this.currentDoc.reviewer || 'Lead Data Architect')}">
        </div>
        <div class="form-group">
          <label class="form-label required">Approval Decision</label>
          <select id="app-in-status" class="form-control">
            <option value="Approved">Approved</option>
            <option value="Changes Requested">Changes Requested</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Review Comments & Justification</label>
          <textarea id="app-in-comments" class="form-control" rows="3" placeholder="State compliance with data standards or required remediation items..."></textarea>
        </div>
      `, [
        { label: 'Cancel', class: 'btn-outline', action: () => this.closeModal() },
        { label: 'Record Decision', class: 'btn-primary', action: async () => {
          const reviewer = document.getElementById('app-in-reviewer').value.trim();
          const status = document.getElementById('app-in-status').value;
          const comments = document.getElementById('app-in-comments').value.trim();

          const record = {
            status,
            reviewer,
            comments,
            timestamp: new Date().toISOString()
          };

          this.currentDoc.status = status;
          this.currentDoc.reviewer = reviewer;
          this.currentDoc.approvals = this.currentDoc.approvals || [];
          this.currentDoc.approvals.unshift(record);

          await this.saveCurrentDocument();
          await this.logAudit(`Sign-Off: ${status}`, `Reviewer ${reviewer} marked ${this.currentDoc.id} as ${status}`, reviewer, this.currentDoc.id);

          this.closeModal();
          if (this.currentView === 'editor') {
            this.updateEditorGovernanceView();
          } else {
            this.navigateTo(this.currentView);
          }
          this.showToast(`Sign-off recorded: ${status}`, 'success');
        }}
      ]);
    },

    // ====================================================================
    // 19. VIEW: AUDIT HISTORY
    // ====================================================================

    async clearAuditLogs(container) {
      if (!Array.isArray(this.auditLogs) || this.auditLogs.length === 0) {
        this.showToast('Local Audit Trail is already empty', 'info');
        return;
      }
      const confirmed = await this.showConfirmModal(
        'Empty all local audit trail entries? This permanently clears local activity logs in this browser.',
        'Empty Local Audit Trail',
        'Empty Audit Trail',
        true
      );
      if (!confirmed) return;
      await this.dbClear('audit');
      this.auditLogs = [];
      try { localStorage.setItem('DQD_AUDIT_CLEARED', '1'); } catch (_) {}
      this.updateSidebarBadges();
      this.renderAudit(container || document.getElementById('main-content-view'));
      this.showToast('Local Audit Trail emptied', 'success');
    },

    renderAudit(container) {
      container = container || document.getElementById('main-content-view');
      const logs = Array.isArray(this.auditLogs) ? this.auditLogs : [];
      container.innerHTML = `
        <div class="card">
          <div class="card-header" style="display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap;">
            <span class="card-title">Local Audit Trail (${logs.length})</span>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <button type="button" class="btn btn-outline btn-sm" id="btn-export-audit" ${logs.length === 0 ? 'disabled' : ''}>Export Audit Log (CSV)</button>
              <button type="button" class="btn btn-outline btn-sm" id="btn-clear-audit" style="color: #dc2626; border-color: rgba(220, 38, 38, 0.4);" ${logs.length === 0 ? 'disabled' : ''}>🗑️ Empty Audit Trail</button>
            </div>
          </div>
          <div class="card-body">
            <div class="alert-banner alert-warning" style="margin-bottom: 16px;">
              <span>⚠️</span>
              <div>
                <strong>Local Environment Notice:</strong> This audit trail is recorded locally inside your browser's IndexedDB storage. It is suitable for personal traceability and local compliance records, but is not a centralized tamper-proof server audit log.
              </div>
            </div>

            <div class="table-responsive">
              <table class="table-custom">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Action</th>
                    <th>Details</th>
                    <th>Actor</th>
                    <th>Target ID</th>
                  </tr>
                </thead>
              <tbody>
                ${logs.length === 0 ? `
                  <tr>
                    <td colspan="5" style="text-align: center; color: var(--text-muted); padding: 32px 16px;">
                      No audit trail entries recorded.
                    </td>
                  </tr>
                ` : logs.map(a => `
                  <tr>
                    <td>${new Date(a.timestamp).toLocaleString()}</td>
                    <td><strong>${this.escapeHtml(a.action)}</strong></td>
                    <td>${this.escapeHtml(a.details)}</td>
                    <td>${this.escapeHtml(a.actor)}</td>
                    <td><span style="font-family: monospace;">${this.escapeHtml(a.targetId || 'N/A')}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      `;

      document.getElementById('btn-export-audit')?.addEventListener('click', () => {
        let csv = 'timestamp,action,details,actor,target_id\n';
        logs.forEach(a => {
          csv += `"${a.timestamp}","${this.sanitizeCsv(a.action)}","${this.sanitizeCsv(a.details)}","${this.sanitizeCsv(a.actor)}","${this.sanitizeCsv(a.targetId || '')}"\n`;
        });
        this.downloadBlob(new Blob([csv], { type: 'text/csv' }), 'dqd-audit-log.csv');
      });
      document.getElementById('btn-clear-audit')?.addEventListener('click', () => this.clearAuditLogs(container));
    },

    // ====================================================================
    // 19B. VIEW: HOW TO USE - MULTI-DISCIPLINE ENGINEERING GUIDE
    // ====================================================================

    renderHowToUse(container, params = {}) {
      container = container || document.getElementById('main-content-view');
      if (!container) return;

      const currentProfileKey = this.getActiveProfileKey();
      const activeTab = params.activeTab || this._howToUseActiveTab || currentProfileKey || 'data_quality';
      this._howToUseActiveTab = activeTab;

      const profile = this.getActiveProfile();
      const allProfiles = (this.config && this.config.teamProfiles) || {};
      const activeProfileData = allProfiles[activeTab] || allProfiles['data_quality'] || {};

      // Discipline definitions with specific clear step-by-step workflows
      const disciplineDetails = {
        data_quality: {
          icon: '🛡️',
          name: 'Data Quality Engineering',
          roleTitle: 'Data Quality Engineer / Data Steward',
          editionTag: 'Data Quality Edition',
          themeColor: '#5B5CE6',
          badgeClass: 'badge-info',
          mission: 'Standardizes quality specifications, target table documentation, multi-dialect SQL checks, interactive lineage diagrams, structured remediation breakdowns, and executive sign-off PDFs — 100% offline.',
          workflowSteps: [
            {
              step: '01',
              phase: 'Phase 1: Document Studio Setup',
              title: 'Choose Spec, Breakdown, or Hybrid Mode',
              icon: '📋',
              location: 'Document Studio -> Details & Metadata',
              actionTarget: 'editor',
              actionLabel: '✨ Open Document Studio',
              items: [
                'Start from a profile-ordered template on the <strong>Dashboard</strong> or create a blank <strong>Spec</strong>, <strong>Breakdown</strong>, or <strong>Hybrid</strong> document.',
                'Fill title, owner, reviewer, business domain, status, and tags — assign the document to a <strong>Project</strong> folder for clean grouping.',
                'Toggle the Dashboard Inspector panel whenever you need quick-launch configuration (closed by default for a clean canvas).'
              ],
              tip: 'Save any finished document as a Custom Template to reuse its structure from the Dashboard template grid.'
            },
            {
              step: '02',
              phase: 'Phase 2: Multi-Table Sources & Lineage',
              title: 'Add Target Table Paths & Explore Lineage DAG',
              icon: '🗺️',
              location: 'Document Studio -> Data Sources',
              actionTarget: 'editor',
              actionLabel: '🗄️ Open Data Sources',
              items: [
                'Click <strong>+ Add Table Path</strong> to record one or more full paths (e.g. <code>hive.raw.orders</code> or <code>iceberg.prod.customers</code>).',
                'Dotted paths are automatically parsed into catalog, schema, and table tokens for search and lineage.',
                'Open the interactive <strong>Table Lineage DAG</strong> to inspect upstream/downstream relationships, zoom, export SVG, or jump to <strong>Table Impact Search</strong>.'
              ],
              tip: 'Click any table path pill to instantly see every document, breakdown, and SQL query referencing that table.'
            },
            {
              step: '03',
              phase: 'Phase 3: SQL Workbench & Linter',
              title: 'Author, Extract, Lint & Diff SQL Checks',
              icon: '💾',
              location: 'Document Studio -> SQL / SQL Library',
              actionTarget: 'sql-library',
              actionLabel: '💾 Open SQL Library',
              items: [
                'Write multi-dialect SQL queries (Trino, Snowflake, BigQuery, Databricks, PostgreSQL, SQL Server, MySQL).',
                'Use the <strong>SQL Table Auto-Extractor</strong> to strip comments/strings, skip CTEs, and sync discovered tables back to Data Sources.',
                'Run the built-in <strong>Formatter & Dialect Linter</strong>, compare revisions with <strong>Side-by-Side LCS SQL Diff</strong>, and store reusable queries in the <strong>SQL Library</strong>.'
              ],
              tip: 'The SQL Library stays pinned in the SQL & Queries sidebar section for quick reuse across every project.'
            },
            {
              step: '04',
              phase: 'Phase 4: Breakdown & Timeline',
              title: 'Track Checklists, Owners & Target Dates',
              icon: '🧩',
              location: 'Document Studio -> Breakdown Tab',
              actionTarget: 'action-tracker',
              actionLabel: '📅 Open Action Tracker',
              items: [
                'Add hierarchical checklist items and sub-items with <code>owner</code>, <code>actionType</code>, and <code>actionDate</code>.',
                'Switch between <strong>Tree</strong>, <strong>Table</strong>, and <strong>Visual Timeline / Gantt Roadmap</strong> views (group by Hierarchy, Owner, or Action Type).',
                'Manage every breakdown item across all documents from the <strong>Cross-Document Action Tracker</strong>.'
              ],
              tip: 'Structure Analytics inside Breakdown is optional and OFF by default — toggle it on whenever you want rollup charts.'
            },
            {
              step: '05',
              phase: 'Phase 5: Rich Notes, Preview & Review',
              title: 'Document Findings & Present to Stakeholders',
              icon: '📽️',
              location: 'Document Studio -> Notes / Present',
              actionTarget: 'scorecards',
              actionLabel: '📊 Open Analytics',
              items: [
                'Use the sanitized <strong>Rich Text Notes</strong> section (always the final tab) to capture findings, caveats, and sign-off context.',
                'Toggle <strong>Split-Screen Live Preview</strong> to see formatted A4 output side-by-side while editing.',
                'Launch <strong>Presentation Mode</strong> for a full-screen slide walkthrough with keyboard navigation and dark/light slide themes.'
              ],
              tip: 'Press Ctrl+Shift+F anytime to run Deep Full-Text & Regex Search across SQL, Notes, Tables, Breakdowns, and Projects.'
            },
            {
              step: '06',
              phase: 'Phase 6: Branded Export & Backup',
              title: 'Export Editable PDF, Smart Packs & .dqpack v3.0',
              icon: '📦',
              location: 'Header -> Export / Settings -> PDF Studio',
              actionTarget: 'settings',
              actionLabel: '⚙️ PDF Branding Studio',
              items: [
                'Customize cover layout, accent color, watermark, header/footer, and logo in the <strong>Custom PDF Branding & Cover Theme Studio</strong>.',
                'Export lossless editable PDFs (<code>DQD_DOC_V2:</code> metadata) or use <strong>Smart Export Pack</strong> for Notion Markdown, Confluence Wiki, Word (<code>.docx</code>), and HTML.',
                'Export single projects (<code>.dqproj.json</code> / <code>.zip</code>) or full workspace backups (<code>.dqpack</code> v3.0 / JSON v2.0).'
              ],
              tip: 'Re-importing any exported PDF restores every section, table path, SQL snippet, note, and breakdown item losslessly.'
            }
          ]
        },

        data_analysis: {
          icon: '📈',
          name: 'Data Analysis & BI',
          roleTitle: 'Data Analyst / Analytics Engineer / BI Developer',
          editionTag: 'Analytics Edition',
          themeColor: '#4472C4',
          badgeClass: 'badge-primary',
          mission: 'Eliminates metric ambiguity and streamlines analytical briefs, cohort studies, executive summaries, SQL benchmarking, and stakeholder presentation decks — all in one offline workspace.',
          workflowSteps: [
            {
              step: '01',
              phase: 'Phase 1: Brief & Project Grouping',
              title: 'Create Analytics Report & Organize in Projects',
              icon: '📊',
              location: 'Dashboard / Projects',
              actionTarget: 'projects',
              actionLabel: '📁 Open Projects',
              items: [
                'With the <strong>Data Analysis</strong> profile active, Analytics templates automatically surface first on the Dashboard.',
                'Create a new <strong>Spec</strong>, <strong>Breakdown</strong>, or <strong>Hybrid</strong> brief and assign it to a Project folder with tags and Pin status.',
                'Record stakeholder owner, business domain, target review date, and executive scope.'
              ],
              tip: 'Use Selective Project Export (.dqproj.json / .zip) to hand off a complete set of related reports to stakeholders.'
            },
            {
              step: '02',
              phase: 'Phase 2: Source Table Documentation',
              title: 'Capture Multi-Table Paths & Impact Links',
              icon: '🗄️',
              location: 'Document Studio -> Data Sources',
              actionTarget: 'editor',
              actionLabel: '✨ Open Document Studio',
              items: [
                'Add every warehouse table feeding the analysis using the multi-row <strong>Target Table Path</strong> builder.',
                'Visualize table relationships in the interactive <strong>Table Lineage DAG</strong> (exportable as SVG or embedded in PDF).',
                'Click any table pill to verify which other briefs or dashboards depend on the same dataset.'
              ],
              tip: 'Paste a full SQL query and run Table Auto-Extractor to populate Data Sources automatically.'
            },
            {
              step: '03',
              phase: 'Phase 3: Analytical SQL & Comparison',
              title: 'Benchmark Queries & Diff Revisions',
              icon: '💾',
              location: 'Document Studio -> SQL / SQL Library',
              actionTarget: 'sql-library',
              actionLabel: '💾 Open SQL Library',
              items: [
                'Store validated cohort, funnel, and KPI queries inside the document and promote reusable templates to the <strong>SQL Library</strong>.',
                'Run the <strong>SQL Formatter & Dialect Linter</strong> to ensure clean, dialect-compliant queries before sharing.',
                'Use <strong>Side-by-Side LCS SQL Diff</strong> to compare metric query revisions and spot logic changes instantly.'
              ],
              tip: 'Use Deep Regex Search (Ctrl+Shift+F) to locate any metric formula or SQL snippet across your entire workspace.'
            },
            {
              step: '04',
              phase: 'Phase 4: Action Plan & Roadmap',
              title: 'Break Down Follow-Ups & Deadlines',
              icon: '📅',
              location: 'Document Studio -> Breakdown Tab',
              actionTarget: 'action-tracker',
              actionLabel: '📅 Open Action Tracker',
              items: [
                'Attach follow-up recommendations and dashboard tasks as hierarchical breakdown items with owners and dates.',
                'Switch to the <strong>Visual Timeline / Gantt Roadmap</strong> view grouped by Owner or Action Type.',
                'Review follow-up items, owners, and reference dates inside the <strong>Cross-Document Action Tracker</strong>.'
              ],
              tip: 'Action dates in the Action Tracker are informational metadata and can be edited inside each document\'s Breakdown tab.'
            },
            {
              step: '05',
              phase: 'Phase 5: Narrative Notes & Walkthrough',
              title: 'Author Executive Notes & Present Live',
              icon: '📽️',
              location: 'Document Studio -> Notes / Presentation Mode',
              actionTarget: 'scorecards',
              actionLabel: '📊 Open Analytics',
              items: [
                'Summarize key takeaways, caveats, and recommendations in the formatted <strong>Notes</strong> rich text editor.',
                'Preview live A4 layout in <strong>Split-Screen Preview</strong> while refining wording and tables.',
                'Launch <strong>Presentation Mode</strong> for crisp stakeholder review meetings with keyboard slide navigation.'
              ],
              tip: 'Presentation Mode includes a dark/light slide toggle and one-click SQL copy during live demos.'
            },
            {
              step: '06',
              phase: 'Phase 6: Multi-Format Delivery',
              title: 'Export Branded PDF, Notion, Confluence or Word',
              icon: '📦',
              location: 'Header -> Smart Export / PDF Studio',
              actionTarget: 'settings',
              actionLabel: '⚙️ PDF Branding Studio',
              items: [
                'Generate styled vector PDFs branded with your cover layout, accent palette, watermark, and logo.',
                'Use <strong>Smart Export Pack</strong> to generate Notion Markdown (with Mermaid), Confluence Wiki markup, Word <code>.docx</code>, or standalone HTML.',
                'Track total documents, top referenced tables, and project coverage in <strong>Workspace Analytics</strong>.'
              ],
              tip: 'Exported Notion Markdown automatically preserves collapsible <details> sections and Mermaid lineage diagrams.'
            }
          ]
        },

        data_engineering: {
          icon: '⚙️',
          name: 'Data Engineering & Pipelines',
          roleTitle: 'Data Engineer / DataOps Engineer / Platform Architect',
          editionTag: 'DataOps Edition',
          themeColor: '#EA580C',
          badgeClass: 'badge-warning',
          mission: 'Documents pipelines, lakehouse tables, migrations, WBS execution plans, lineage DAGs, SQL diffs, and operational runbooks with lossless PDF round-trips.',
          workflowSteps: [
            {
              step: '01',
              phase: 'Phase 1: Breakdown-First Planning',
              title: 'Launch Modular Breakdown or Hybrid Spec',
              icon: '🧩',
              location: 'Document Studio -> Breakdown Mode',
              actionTarget: 'editor',
              actionLabel: '✨ Open Document Studio',
              items: [
                'With the <strong>Data Engineering</strong> profile active, Breakdown templates appear first on the Dashboard.',
                'Use <strong>Drag-and-Drop Tree View</strong>, <strong>Table View</strong>, or <strong>Timeline / Gantt View</strong> to organize migration milestones, tasks, and owners.',
                'Keep related runbooks, specs, and checklists bundled inside a single <strong>Project</strong>.'
              ],
              tip: 'Use Ctrl+Z inside Breakdown Studio to undo structural edits, and Tab / Shift+Tab to indent/outdent items fast.'
            },
            {
              step: '02',
              phase: 'Phase 2: Multi-Table Lineage & Impact',
              title: 'Map Lakehouse Tables & Dependency DAGs',
              icon: '🧊',
              location: 'Document Studio -> Data Sources',
              actionTarget: 'editor',
              actionLabel: '🗄️ Open Data Sources',
              items: [
                'Record multiple full table paths (e.g. <code>iceberg.bronze.events</code>, <code>iceberg.silver.events_clean</code>) with the <code>+</code> button.',
                'Inspect upstream/downstream impact in the interactive <strong>Table Lineage DAG</strong> and export crisp SVG diagrams.',
                'Run <strong>Table Impact Search</strong> before breaking schema changes to locate every affected doc and SQL snippet.'
              ],
              tip: 'Dotted paths automatically populate reusable catalog/schema/table autocomplete memory.'
            },
            {
              step: '03',
              phase: 'Phase 3: Multi-Dialect SQL & Diffing',
              title: 'Extract Tables, Lint & Compare SQL',
              icon: '💾',
              location: 'Document Studio -> SQL / SQL Library',
              actionTarget: 'sql-library',
              actionLabel: '💾 Open SQL Library',
              items: [
                'Paste DDL, <code>MERGE INTO</code>, or transformation queries in Trino, Spark/Databricks, Snowflake, BigQuery, Postgres, or SQL Server.',
                'Run the <strong>SQL Table Auto-Extractor</strong> to discover referenced tables without CTE false positives.',
                'Lint syntax conventions, format queries, and review changes with the <strong>Side-by-Side LCS SQL Diff</strong>.'
              ],
              tip: 'Save standardized compaction, backfill, and reconciliation snippets into the SQL Library.'
            },
            {
              step: '04',
              phase: 'Phase 4: Execution Agenda',
              title: 'Coordinate Owners & Target Rollout Dates',
              icon: '📅',
              location: 'Sidebar -> Action Tracker',
              actionTarget: 'action-tracker',
              actionLabel: '📅 Open Action Tracker',
              items: [
                'Review every rollout step across all projects inside the <strong>Cross-Document Action Tracker</strong>.',
                'Filter by <strong>With Date</strong>, <strong>No Date</strong>, <strong>Assigned</strong>, <strong>Project</strong>, <strong>Owner</strong>, or <strong>Action Type</strong>.',
                'Adjust target dates inline or click <strong>Open →</strong> to jump straight to that item inside Document Studio.'
              ],
              tip: 'Export filtered actions to formula-safe CSV to share status snapshots in standups.'
            },
            {
              step: '05',
              phase: 'Phase 5: Runbook Notes & Review',
              title: 'Attach Operational Notes & Review Slides',
              icon: '📝',
              location: 'Document Studio -> Notes / Present',
              actionTarget: 'scorecards',
              actionLabel: '📊 Open Analytics',
              items: [
                'Document rollback commands, alert channels, and SLA assumptions inside the sanitized <strong>Notes</strong> editor.',
                'Verify final PDF layout in real time using <strong>Split-Screen Preview</strong>.',
                'Walk architecture reviewers through milestones and SQL snippets via <strong>Presentation Mode</strong>.'
              ],
              tip: 'Use Workspace Analytics to spot the most-referenced tables and highest-load action owners.'
            },
            {
              step: '06',
              phase: 'Phase 6: Portable Backup & Export',
              title: 'Ship Editable PDFs, .docx & .dqpack v3.0',
              icon: '📦',
              location: 'Header -> Export / Settings',
              actionTarget: 'settings',
              actionLabel: '⚙️ Open Settings',
              items: [
                'Export vector PDFs embedding lossless <code>DQD_DOC_V2:</code> JSON so teammates can re-import and edit anytime.',
                'Bundle an entire initiative into a <code>.dqproj.json</code> or <code>.zip</code> project archive.',
                'Back up the full workspace (documents, projects, SQL Library, templates, PDF branding, vocabulary) with <code>.dqpack</code> v3.0.'
              ],
              tip: 'Commit .dldoc or .dqproj.json files alongside your pipelines in Git for version-controlled documentation.'
            }
          ]
        },

        data_modelling: {
          icon: '📐',
          name: 'Data Architecture & Modelling',
          roleTitle: 'Data Architect / Enterprise Modeler / Governance Lead',
          editionTag: 'Modelling Edition',
          themeColor: '#8B5CF6',
          badgeClass: 'badge-secondary',
          mission: 'Standardizes enterprise models, governance policies, table lineage graphs, DDL reviews, cross-project impact checks, and branded architecture sign-off PDFs.',
          workflowSteps: [
            {
              step: '01',
              phase: 'Phase 1: Governance & Templates',
              title: 'Start from Governance & Architecture Templates',
              icon: '⭐',
              location: 'Dashboard -> Templates',
              actionTarget: 'templates',
              actionLabel: '📋 Browse Templates',
              items: [
                'With the <strong>Data Modelling</strong> profile active, Governance Policy & Architecture templates lead the Dashboard.',
                'Organize domain models and policy docs inside color-coded <strong>Projects</strong> with tags.',
                'Create reusable architectural templates via <strong>Save as Template</strong> so every team follows one standard.'
              ],
              tip: 'Pin core enterprise specs with ★ inside the Document Library for instant team reference.'
            },
            {
              step: '02',
              phase: 'Phase 2: Entity Paths & Lineage DAG',
              title: 'Register Tables & Visualize Architecture Graphs',
              icon: '🗺️',
              location: 'Document Studio -> Data Sources',
              actionTarget: 'editor',
              actionLabel: '✨ Open Document Studio',
              items: [
                'Add every catalog/schema/table entity using the multi-row <strong>Target Table Path</strong> builder.',
                'Generate an interactive <strong>Table Lineage DAG</strong> to validate upstream/downstream relationships and export as SVG.',
                'Use <strong>Table Impact Search</strong> to audit everywhere a conformed dimension or core fact is referenced.'
              ],
              tip: 'Top Referenced Tables on the Workspace Analytics view highlights your most critical enterprise entities.'
            },
            {
              step: '03',
              phase: 'Phase 3: DDL Workbench & Diff',
              title: 'Store Certified DDL & Compare Versions',
              icon: '💾',
              location: 'Document Studio -> SQL / SQL Library',
              actionTarget: 'sql-library',
              actionLabel: '💾 Open SQL Library',
              items: [
                'Store canonical DDL and semantic definitions across Snowflake, BigQuery, Trino, Databricks, Postgres, or SQL Server.',
                'Check style & dialect compliance with the built-in <strong>SQL Formatter & Linter</strong>.',
                'Use <strong>Side-by-Side LCS SQL Diff</strong> during architecture review board sessions.'
              ],
              tip: 'Run Table Auto-Extractor on complex view SQL to keep documented sources synchronized automatically.'
            },
            {
              step: '04',
              phase: 'Phase 4: Implementation Breakdown',
              title: 'Plan Delivery Milestones & Reviews',
              icon: '📅',
              location: 'Document Studio -> Breakdown / Action Tracker',
              actionTarget: 'action-tracker',
              actionLabel: '📅 Open Action Tracker',
              items: [
                'Capture schema review checkpoints, migrations, and stakeholder approvals as structured breakdown items.',
                'Visualize timelines in <strong>Gantt / Timeline View</strong> grouped by Hierarchy, Owner, or Action Type.',
                'Track open actions across all modelling initiatives inside the <strong>Action Tracker</strong>.'
              ],
              tip: 'Filter Action Tracker by Project to focus architecture review meetings on one domain at a time.'
            },
            {
              step: '05',
              phase: 'Phase 5: Rich Notes & Review Mode',
              title: 'Capture Decisions & Present Cleanly',
              icon: '📽️',
              location: 'Document Studio -> Notes / Presentation Mode',
              actionTarget: 'scorecards',
              actionLabel: '📊 Open Analytics',
              items: [
                'Document grain definitions, SCD policies, surrogate keys, and ADR rationale in the <strong>Notes</strong> rich text editor.',
                'Use <strong>Split-Screen Live Preview</strong> to inspect page breaks and layout while authoring.',
                'Run <strong>Presentation Mode</strong> to walk leadership through architecture specs slide by slide.'
              ],
              tip: 'Rich Text Notes are XSS-sanitized automatically before saving or exporting.'
            },
            {
              step: '06',
              phase: 'Phase 6: Branded PDF & Export Pack',
              title: 'Publish Branded Specs & Full Backups',
              icon: '📜',
              location: 'Settings -> PDF Studio / Smart Export',
              actionTarget: 'settings',
              actionLabel: '⚙️ PDF Branding Studio',
              items: [
                'Apply corporate accent colors, cover layouts (Executive / Minimal / Compact), watermarks (DRAFT/APPROVED), and custom logos.',
                'Export to <strong>PDF</strong> (editable round-trip), <strong>Notion Markdown</strong>, <strong>Confluence Wiki</strong>, <strong>Word (.docx)</strong>, or <strong>HTML</strong>.',
                'Archive your workspace losslessly with <strong>.dqpack v3.0</strong> or <strong>Full JSON Backup v2.0</strong>.'
              ],
              tip: 'Every backup preserves Projects, Templates, SQL Library, PDF Branding, and learned autocomplete vocabulary.'
            }
          ]
        }
      };

      const currentDiscipline = disciplineDetails[activeTab];
      const isUniversalTab = activeTab === 'universal';

      // Build HTML
      let html = `
        <div class="how-container">
          <!-- Hero Banner -->
          <div class="how-hero">
            <div class="how-hero-header">
              <div>
                <div class="how-hero-tag">📖 Multi-Discipline Engineering Manual</div>
                <h1 class="how-hero-title">How To Use Data Workspace Documenter</h1>
                <p class="how-hero-desc">
                  This offline, single-file-capable suite adapts Dashboard templates and workflows to <strong>4 specialized data disciplines</strong> while unifying Specifications, Breakdowns, Projects, Lineage, SQL, Analytics, Action Tracking, and Branded PDF Exports.
                </p>
              </div>

              <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 8px;">
                <div class="how-active-pill" title="Currently Active Discipline in App Settings">
                  <span class="how-active-dot"></span>
                  <span>Active Workspace: <strong>${this.escapeHtml(profile.label || profile.name)}</strong></span>
                </div>
                <span style="font-size: 11px; color: var(--text-muted);">100% Offline • Single-File Portable</span>
              </div>
            </div>

            <div class="how-hero-controls">
              <div class="how-search-box">
                <span class="how-search-icon">🔍</span>
                <input type="text" id="how-guide-search" placeholder="Filter guide (e.g. Lineage, Timeline, Regex, Presentation, docx, dqpack, PDF)..." value="${this.escapeHtml(this._howToUseSearchQuery || '')}">
              </div>

              <div class="how-quick-links">
                <span style="font-size: 12px; font-weight: 700; color: var(--text-muted); margin-right: 4px;">Quick Switch:</span>
                <span class="how-quick-pill" data-target-tab="data_quality">🛡️ Quality</span>
                <span class="how-quick-pill" data-target-tab="data_analysis">📈 Analysis</span>
                <span class="how-quick-pill" data-target-tab="data_engineering">⚙️ Engineering</span>
                <span class="how-quick-pill" data-target-tab="data_modelling">📐 Modelling</span>
                <span class="how-quick-pill" data-target-tab="universal">🌐 Universal</span>
              </div>
            </div>
          </div>

          <!-- Interactive Discipline Tabs Bar -->
          <div class="how-tabs-bar" role="tablist">
            <button class="how-tab-btn ${activeTab === 'data_quality' ? 'active' : ''}" data-tab="data_quality">
              <span>🛡️</span>
              <span>Data Quality</span>
              <span class="how-tab-badge">Quality Edition</span>
            </button>
            <button class="how-tab-btn ${activeTab === 'data_analysis' ? 'active' : ''}" data-tab="data_analysis">
              <span>📈</span>
              <span>Data Analysis</span>
              <span class="how-tab-badge">Analytics Edition</span>
            </button>
            <button class="how-tab-btn ${activeTab === 'data_engineering' ? 'active' : ''}" data-tab="data_engineering">
              <span>⚙️</span>
              <span>Data Engineering</span>
              <span class="how-tab-badge">DataOps Edition</span>
            </button>
            <button class="how-tab-btn ${activeTab === 'data_modelling' ? 'active' : ''}" data-tab="data_modelling">
              <span>📐</span>
              <span>Data Modelling</span>
              <span class="how-tab-badge">Modelling Edition</span>
            </button>
            <button class="how-tab-btn ${activeTab === 'universal' ? 'active' : ''}" data-tab="universal">
              <span>🌐</span>
              <span>Universal Workflows</span>
              <span class="how-tab-badge">Platform Core</span>
            </button>
          </div>
      `;

      if (!isUniversalTab && currentDiscipline) {
        const subtypes = (activeProfileData.subtypes) || [];
        const isCurrentActive = currentProfileKey === activeTab;

        html += `
          <!-- Discipline Banner -->
          <div class="how-profile-banner profile-${activeTab}">
            <div class="how-profile-meta">
              <div class="how-profile-icon">${currentDiscipline.icon}</div>
              <div>
                <div class="how-profile-name">
                  <span>${this.escapeHtml(currentDiscipline.name)}</span>
                  <span class="badge ${currentDiscipline.badgeClass}">${this.escapeHtml(currentDiscipline.editionTag)}</span>
                </div>
                <div class="how-profile-role">Primary Role: <strong>${this.escapeHtml(currentDiscipline.roleTitle)}</strong></div>
                <div style="font-size: 13px; color: var(--text-color); margin-top: 6px; max-width: 780px; line-height: 1.5;">
                  ${this.escapeHtml(currentDiscipline.mission)}
                </div>
              </div>
            </div>

            <div class="how-profile-actions">
              <button class="btn ${isCurrentActive ? 'btn-outline' : 'btn-primary'} btn-sm btn-how-switch-workspace" data-profile="${activeTab}">
                <span>${isCurrentActive ? '✓ Currently Active Workspace' : '⚡ Switch Workspace to This Discipline'}</span>
              </button>
              <button class="btn btn-outline btn-sm btn-how-new-doc" data-profile="${activeTab}">
                <span>➕ Create ${this.escapeHtml(currentDiscipline.name)} Document</span>
              </button>
              <button class="btn btn-outline btn-sm btn-how-view-templates" data-profile="${activeTab}">
                <span>📋 Templates</span>
              </button>
            </div>
          </div>

          <div class="card">
            <div class="card-header" style="justify-content: space-between;">
              <span class="card-title">📑 Supported Document Subtypes (${subtypes.length})</span>
              <span style="font-size: 11px; color: var(--text-muted);">Choose when creating a new specification</span>
            </div>
            <div class="card-body">
              <div class="how-subtypes-grid">
                ${subtypes.map(st => `
                  <div class="how-subtype-card">
                    <div class="how-subtype-header">
                      <span class="how-subtype-icon">${st.icon || '📄'}</span>
                      <span class="how-subtype-title">${this.escapeHtml(st.name || st.id)}</span>
                    </div>
                    <div class="how-subtype-desc">${this.escapeHtml(st.desc || '')}</div>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-header" style="justify-content: space-between;">
              <div>
                <span class="card-title">🚀 Step-by-Step End-to-End Workflow</span>
                <div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">
                  Complete execution guide from blank specification to certified executive deliverable
                </div>
              </div>
              <span class="badge badge-info" style="font-size: 11px;">6 Clear Execution Steps</span>
            </div>
            <div class="card-body">
              <div class="how-workflow-stepper">
                ${currentDiscipline.workflowSteps.map(ws => `
                  <div class="how-step-card" style="--step-accent: ${currentDiscipline.themeColor};">
                    <div class="how-step-top">
                      <div class="how-step-identity">
                        <div class="how-step-num">${ws.step}</div>
                        <div class="how-step-meta">
                          <span class="how-step-phase">${this.escapeHtml(ws.phase)}</span>
                          <span class="how-step-title">
                            <span>${ws.icon}</span>
                            <span>${this.escapeHtml(ws.title)}</span>
                          </span>
                        </div>
                      </div>
                      <div class="how-step-location">
                        <span>${this.escapeHtml(ws.location)}</span>
                      </div>
                    </div>
                    <ul class="how-step-checklist">
                      ${ws.items.map(item => `<li>${item}</li>`).join('')}
                    </ul>
                    <div class="how-step-footer">
                      <div class="how-step-tip">
                        <span>💡</span>
                        <span><strong>Pro-Tip:</strong> ${this.escapeHtml(ws.tip)}</span>
                      </div>
                      <button class="btn btn-outline btn-sm btn-how-jump" data-target="${ws.actionTarget}">
                        <span>${ws.actionLabel}</span>
                      </button>
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        `;
      } else {
        html += `
          <div class="card">
            <div class="card-header">
              <span class="card-title">🌐 Platform Core Architecture &amp; Pro Suite</span>
            </div>
            <div class="card-body">
              <div class="grid-cols-3" style="gap: 16px;">
                <div class="how-subtype-card">
                  <div class="how-subtype-header">
                    <span class="how-subtype-icon">✨</span>
                    <span class="how-subtype-title">Unified Studio</span>
                  </div>
                  <div class="how-subtype-desc">
                    Author Specifications, Breakdowns, and Hybrid documents in one streamlined studio with multi-table paths, live Split-Screen Preview, Rich Text Notes, and Custom Reusable Templates.
                  </div>
                </div>
                <div class="how-subtype-card">
                  <div class="how-subtype-header">
                    <span class="how-subtype-icon">📁</span>
                    <span class="how-subtype-title">Projects, Tags &amp; Packs</span>
                  </div>
                  <div class="how-subtype-desc">
                    Group documents and breakdowns into color-coded Projects with tags and Pinned filters. Export/re-import selective <code>.dqproj.json</code> or <code>.zip</code> project packs anytime.
                  </div>
                </div>
                <div class="how-subtype-card">
                  <div class="how-subtype-header">
                    <span class="how-subtype-icon">📅</span>
                    <span class="how-subtype-title">Action Tracker &amp; Analytics</span>
                  </div>
                  <div class="how-subtype-desc">
                    Track every breakdown item across all documents with urgency filters, inline date editing, CSV export, Chart.js Workspace Analytics, and Top Referenced Tables.
                  </div>
                </div>
                <div class="how-subtype-card">
                  <div class="how-subtype-header">
                    <span class="how-subtype-icon">🗺️</span>
                    <span class="how-subtype-title">Lineage DAG &amp; SQL Suite</span>
                  </div>
                  <div class="how-subtype-desc">
                    Interactive SVG Table Lineage graph, SQL Table Auto-Extractor (CTE-safe), Formatter, Multi-Dialect Linter, Side-by-Side LCS SQL Diff, and Cross-Document Table Impact Search.
                  </div>
                </div>
                <div class="how-subtype-card">
                  <div class="how-subtype-header">
                    <span class="how-subtype-icon">📽️</span>
                    <span class="how-subtype-title">Presentation &amp; Smart Export</span>
                  </div>
                  <div class="how-subtype-desc">
                    Full-screen Stakeholder Review slide deck with Tree/Timeline toggle and dark/light slides. Smart Export Pack creates Notion Markdown (with Mermaid), Confluence Wiki, Word <code>.docx</code>, and HTML.
                  </div>
                </div>
                <div class="how-subtype-card">
                  <div class="how-subtype-header">
                    <span class="how-subtype-icon">🎨</span>
                    <span class="how-subtype-title">PDF Branding &amp; Lossless Round-Trip</span>
                  </div>
                  <div class="how-subtype-desc">
                    Customize cover layout, accent color, watermark, header/footer, and logo. All exported PDFs embed lossless <code>DQD_DOC_V2:</code> metadata for instant re-import and editing.
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <span class="card-title">⌨️ Keyboard Shortcuts &amp; Backup Portability</span>
            </div>
            <div class="card-body">
              <div class="grid-cols-2" style="gap: 16px;">
                <div class="table-responsive">
                  <table class="table-custom">
                    <thead>
                      <tr>
                        <th>Shortcut</th>
                        <th>Action</th>
                        <th>Description</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td><code>Ctrl + K</code></td>
                        <td>Command Palette</td>
                        <td>Quick launch views, docs, projects, SQL queries &amp; actions</td>
                      </tr>
                      <tr>
                        <td><code>Ctrl + Shift + F</code></td>
                        <td>Deep Regex Search</td>
                        <td>Full-text search across SQL, Notes, Tables, Breakdowns &amp; Projects with <code>&lt;mark&gt;</code> snippets</td>
                      </tr>
                      <tr>
                        <td><code>Ctrl + S</code></td>
                        <td>Save Document</td>
                        <td>Saves current Document or Breakdown immediately</td>
                      </tr>
                      <tr>
                        <td><code>Ctrl + Z</code></td>
                        <td>Undo Breakdown Edit</td>
                        <td>Steps backward through Breakdown Studio edit history</td>
                      </tr>
                      <tr>
                        <td><code>Ctrl + B</code></td>
                        <td>Toggle Sidebar</td>
                        <td>Expands or collapses the left navigation drawer</td>
                      </tr>
                      <tr>
                        <td><code>← / → / Space</code></td>
                        <td>Presentation Slides</td>
                        <td>Navigate Stakeholder Review Mode slides (<code>Esc</code> to exit)</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div>
                  <div class="how-callout" style="margin-bottom: 12px;">
                    <span class="how-callout-icon">📦</span>
                    <div>
                      <strong>Lossless Backup (.dqpack v3.0 &amp; JSON v2.0)</strong><br>
                      Full workspace exports capture <strong>Documents</strong>, <strong>Projects</strong>, <strong>SQL Library</strong>, <strong>Custom Templates</strong>, <strong>Breakdowns</strong>, <strong>PDF Branding</strong>, and <strong>Autocomplete Vocabulary</strong> — backward-compatible with older v2.x packs.
                    </div>
                  </div>
                  <div class="how-callout" style="margin-bottom: 12px;">
                    <span class="how-callout-icon">🔒</span>
                    <div>
                      <strong>100% Offline &amp; XSS-Protected</strong><br>
                      All libraries (jsPDF, pdf.js, SheetJS, Chart.js) run locally inside your browser with IndexedDB storage. Rich notes use allowlist sanitization and CSV exports guard against formula injection.
                    </div>
                  </div>
                  <div class="how-callout">
                    <span class="how-callout-icon">📄</span>
                    <div>
                      <strong>Single-File Portable Build</strong><br>
                      Run <code>node build-single-file.js</code> to generate <code>Data-Workspace-Documenter.html</code> — the entire workspace in one offline HTML file.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        `;
      }

      html += `</div>`;
      container.innerHTML = html;

      // ====================================================================
      // ATTACH EVENT LISTENERS FOR HOW TO USE PAGE
      // ====================================================================

      // Tab switcher clicks
      container.querySelectorAll('.how-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const tab = btn.dataset.tab;
          this._howToUseActiveTab = tab;
          this.renderHowToUse(container, { activeTab: tab });
        });
      });

      // Quick links clicks in hero
      container.querySelectorAll('.how-quick-pill').forEach(pill => {
        pill.addEventListener('click', () => {
          const targetTab = pill.dataset.targetTab;
          this._howToUseActiveTab = targetTab;
          this.renderHowToUse(container, { activeTab: targetTab });
        });
      });

      // Search input handler
      const searchInput = container.querySelector('#how-guide-search');
      if (searchInput) {
        searchInput.addEventListener('input', (e) => {
          const val = e.target.value;
          this._howToUseSearchQuery = val;
          const query = val.toLowerCase().trim();

          const stepCards = container.querySelectorAll('.how-step-card');
          const subtypeCards = container.querySelectorAll('.how-subtype-card');

          if (!query) {
            stepCards.forEach(c => c.style.display = '');
            subtypeCards.forEach(c => c.style.display = '');
            return;
          }

          stepCards.forEach(c => {
            const text = (c.textContent || '').toLowerCase();
            c.style.display = text.includes(query) ? '' : 'none';
          });

          subtypeCards.forEach(c => {
            const text = (c.textContent || '').toLowerCase();
            c.style.display = text.includes(query) ? '' : 'none';
          });
        });
      }

      // Switch workspace action button
      container.querySelectorAll('.btn-how-switch-workspace').forEach(btn => {
        btn.addEventListener('click', () => {
          const profileKey = btn.dataset.profile;
          if (profileKey) {
            this.switchTeamProfile(profileKey, false);
            this.renderHowToUse(container, { activeTab: profileKey });
          }
        });
      });

      // New document for profile button
      container.querySelectorAll('.btn-how-new-doc').forEach(btn => {
        btn.addEventListener('click', () => {
          const profileKey = btn.dataset.profile;
          if (profileKey && profileKey !== this.getActiveProfileKey()) {
            this.switchTeamProfile(profileKey, false);
          }
          this.currentDoc = null;
          this.currentEditorTab = 'tab-meta';
          this.navigateTo('editor');
        });
      });

      // View templates for profile button
      container.querySelectorAll('.btn-how-view-templates').forEach(btn => {
        btn.addEventListener('click', () => {
          const profileKey = btn.dataset.profile;
          this.activeTplProfileFilter = profileKey || 'all';
          this.navigateTo('templates');
        });
      });

      // Step jump buttons
      container.querySelectorAll('.btn-how-jump').forEach(btn => {
        btn.addEventListener('click', () => {
          const target = btn.dataset.target;
          if (target) {
            if (target === 'editor') {
              this.currentDoc = null;
              this.currentEditorTab = 'tab-meta';
            }
            this.navigateTo(target);
          }
        });
      });
    },

    // ====================================================================
    // 20. VIEW: SETTINGS & PORTABILITY
    // ====================================================================

    renderSettings(container) {
      const cfg = this.config;
      const profile = this.getActiveProfile();
      const currentProfileKey = this.getActiveProfileKey();
      const b = Object.assign({}, (profile && profile.branding) || {}, cfg.branding || {});
      const p = cfg.pdf || {};
      const cfgUser = this.getUserInfo();

      container.innerHTML = `
        <!-- Active Team Workspace Profile Card -->
        <div class="card" style="margin-bottom: 20px;">
          <div class="card-header" style="justify-content: space-between;">
            <div style="display: flex; align-items: center; gap: 10px;">
              <span style="font-size: 20px;">🏢</span>
              <span class="card-title">Active Team Profile Workspace</span>
            </div>
            <span class="badge badge-info" id="set-lbl-active-edition">${this.escapeHtml(profile.editionTag || 'Team Edition')}</span>
          </div>
          <div class="card-body">
            <div class="grid-cols-2" style="align-items: center; gap: 20px;">
              <div>
                <label class="form-label" style="font-size: 13px; font-weight: 700;">Select Active Team Discipline</label>
                <select id="set-sel-team-profile" class="form-control" style="font-weight: 700; font-size: 14px; padding: 10px 14px;">
                  <option value="data_quality" ${currentProfileKey === 'data_quality' ? 'selected' : ''}>🛡️ Data Quality Engineering</option>
                  <option value="data_analysis" ${currentProfileKey === 'data_analysis' ? 'selected' : ''}>📈 Data Analysis & Business Intelligence</option>
                  <option value="data_engineering" ${currentProfileKey === 'data_engineering' ? 'selected' : ''}>⚙️ Data Engineering & Pipelines</option>
                  <option value="data_modelling" ${currentProfileKey === 'data_modelling' ? 'selected' : ''}>📐 Data Architecture & Modelling</option>
                </select>
                <div class="form-text" style="margin-top: 6px;">Switches document templates, validation subtypes, suggested dynamic pills, and workflow nomenclature across the platform.</div>
              </div>
              <div style="background: var(--surface-alt); padding: 16px 20px; border-radius: var(--border-radius-md); border: 1px solid var(--surface-border);">
                <div style="font-size: 11px; text-transform: uppercase; font-weight: 700; color: var(--text-muted); margin-bottom: 4px;">ACTIVE DISCIPLINE ROLE:</div>
                <div style="font-size: 16px; font-weight: 700; color: var(--primary-color);" id="set-lbl-role-title">${this.escapeHtml(profile.roleTitle)}</div>
                <div style="font-size: 12px; color: var(--text-muted); margin-top: 4px;" id="set-lbl-profile-sub">${this.escapeHtml(profile.subtitle || '')}</div>
                <div style="margin-top: 10px; display: flex; gap: 6px; flex-wrap: wrap;" id="set-box-profile-subtypes">
                  ${(profile.subtypes || []).map(st => `<span class="badge badge-outline">${st.icon || '📄'} ${this.escapeHtml(st.name)}</span>`).join('')}
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Default Author & Sign-Off Attribution Details Card -->
        <div class="card" style="margin-bottom: 20px;">
          <div class="card-header" style="justify-content: space-between;">
            <div style="display: flex; align-items: center; gap: 10px;">
              <span style="font-size: 20px;">👤</span>
              <span class="card-title">Default Document Author & Sign-Off Details</span>
            </div>
            <span class="badge badge-outline">Global Defaults</span>
          </div>
          <div class="card-body">
            <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 14px;">
              Configure default author attribution for this workspace. Values can be null/empty or custom strings. When provided, they are stamped at the end of generated PDF documents and exported with <code>.dldoc</code> files.
            </p>
            <div class="grid-cols-3">
              <div class="form-group">
                <label class="form-label">Username / Author Name</label>
                <input type="text" id="set-in-username" class="form-control" value="${this.escapeHtml(cfgUser.username || '')}" placeholder="e.g. jdoe or Jane Doe">
              </div>
              <div class="form-group">
                <label class="form-label">User Email</label>
                <input type="email" id="set-in-useremail" class="form-control" value="${this.escapeHtml(cfgUser.useremail || '')}" placeholder="e.g. analyst@company.com">
              </div>
              <div class="form-group">
                <label class="form-label">User Phone</label>
                <input type="tel" id="set-in-userphone" class="form-control" value="${this.escapeHtml(cfgUser.userphone || '')}" placeholder="e.g. +20 10 1234 5678">
              </div>
            </div>
            <div style="display: flex; gap: 10px; align-items: center; margin-top: 4px;">
              <button class="btn btn-secondary btn-sm" id="btn-save-user-info">Save Author Details</button>
              <button class="btn btn-outline btn-sm" id="btn-clear-user-info">Clear (Set to Null)</button>
            </div>
          </div>
        </div>

        <!-- Custom PDF Branding & Cover Theme Studio Card -->
        ${typeof this.renderPdfThemeStudioHtml === 'function' ? `
          <div class="card" id="card-pdf-theme-studio" style="margin-bottom: 20px;">
            <div class="card-header" style="justify-content: space-between;">
              <div style="display: flex; align-items: center; gap: 10px;">
                <span style="font-size: 20px;">🎨</span>
                <span class="card-title">Custom PDF Branding &amp; Cover Theme Studio</span>
              </div>
              <span class="badge badge-info">Live Preview</span>
            </div>
            <div class="card-body">
              ${this.renderPdfThemeStudioHtml()}
            </div>
          </div>
        ` : ''}

        <div class="grid-cols-2">
          <!-- Branding Configuration -->
          <div class="card">
            <div class="card-header"><span class="card-title">Branding & Colors</span></div>
            <div class="card-body">
              <div class="form-group">
                <label class="form-label">Application Name</label>
                <input type="text" id="set-in-appname" class="form-control" value="${this.escapeHtml(cfg.appName || '')}">
              </div>

              <div class="grid-cols-3">
                <div class="form-group">
                  <label class="form-label">Primary Color</label>
                  <input type="color" id="set-in-color-primary" class="form-control" style="height: 38px; padding: 2px;" value="${b.primaryColor || '#1F4E79'}">
                </div>
                <div class="form-group">
                  <label class="form-label">Secondary Color</label>
                  <input type="color" id="set-in-color-secondary" class="form-control" style="height: 38px; padding: 2px;" value="${b.secondaryColor || '#4472C4'}">
                </div>
                <div class="form-group">
                  <label class="form-label">Accent Color</label>
                  <input type="color" id="set-in-color-accent" class="form-control" style="height: 38px; padding: 2px;" value="${b.accentColor || '#00A6A6'}">
                </div>
              </div>

              <div class="grid-cols-2">
                <div class="form-group">
                  <label class="form-label">Background Color</label>
                  <input type="color" id="set-in-color-bg" class="form-control" style="height: 38px; padding: 2px;" value="${b.backgroundColor || '#F5F7FA'}">
                </div>
                <div class="form-group">
                  <label class="form-label">Text Color</label>
                  <input type="color" id="set-in-color-text" class="form-control" style="height: 38px; padding: 2px;" value="${b.textColor || '#1F2937'}">
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">Font Family</label>
                <input type="text" id="set-in-font" class="form-control" value="${this.escapeHtml(b.fontFamily || 'Segoe UI, Arial, sans-serif')}">
              </div>

              <div class="form-group">
                <label class="form-label">PDF Header / Footer Text</label>
                <input type="text" id="set-in-footer" class="form-control" value="${this.escapeHtml(b.footerText || '')}">
              </div>

              <div class="form-group">
                <label class="form-label">Logo & Favicon Image Path</label>
                <input type="text" id="set-in-logo-path" class="form-control" value="${this.escapeHtml(b.logoPath || './assets/logo.png')}" placeholder="./assets/logo.png">
              </div>

              <div class="grid-cols-2" style="margin-top: 12px; border-top: 1px solid var(--surface-border); padding-top: 12px;">
                <div class="form-group">
                  <label class="form-label">PDF Paper Size</label>
                  <select id="set-sel-pdf-size" class="form-control">
                    <option value="a4" ${p.paperSize === 'a4' || !p.paperSize ? 'selected' : ''}>A4 (Standard)</option>
                    <option value="letter" ${p.paperSize === 'letter' ? 'selected' : ''}>US Letter</option>
                    <option value="legal" ${p.paperSize === 'legal' ? 'selected' : ''}>US Legal</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">PDF Page Orientation</label>
                  <select id="set-sel-pdf-orient" class="form-control">
                    <option value="portrait" ${p.orientation !== 'landscape' ? 'selected' : ''}>Portrait</option>
                    <option value="landscape" ${p.orientation === 'landscape' ? 'selected' : ''}>Landscape</option>
                  </select>
                </div>
              </div>

              <div class="form-group">
                <label><input type="checkbox" id="set-chk-logo" ${b.showLogo !== false ? 'checked' : ''}> Show Logo in Sidebar & PDF</label>
              </div>
              <div class="form-group">
                <label><input type="checkbox" id="set-chk-pdf-rev" ${p.includeRevisionHistory !== false ? 'checked' : ''}> Include Document Revision History in PDF</label>
              </div>
              <div class="form-group">
                <label class="form-label">Default Document Generation Action</label>
                <select id="set-sel-generation-mode" class="form-control">
                  <option value="dldoc_only" ${(p.generationMode === 'dldoc_only' || p.onlyGenerateDldoc) ? 'selected' : ''}>📦 Generate .dldoc File (Only)</option>
                  <option value="pdf_only" ${(p.generationMode === 'pdf_only' || (p.onlyGeneratePdf && p.generationMode !== 'dldoc_only' && !p.onlyGenerateDldoc && p.generationMode !== 'both')) ? 'selected' : ''}>📄 Generate PDF Report (Only)</option>
                  <option value="both" ${(p.generationMode === 'both' || (!p.generationMode && !p.onlyGeneratePdf && !p.onlyGenerateDldoc)) ? 'selected' : ''}>📦 Both Files (PDF + .dldoc)</option>
                </select>
                <span style="font-size: 11px; color: var(--text-muted); display: block; margin-top: 4px;">Choose the primary generation style highlighted in the Document Editor and Document Library.</span>
              </div>
              <div class="form-group">
                <label><input type="checkbox" id="set-chk-allow-incomplete-pub" ${this.config.allowPublicationWithMissingFields !== false ? 'checked' : ''}> Allow publication & approval with missing/incomplete records</label>
              </div>

              <button class="btn btn-primary btn-sm" id="btn-save-branding">Apply Branding & PDF Settings</button>
            </div>
          </div>

          <!-- Portable Config Import & Export (.env & JSON) -->
          <div class="card">
            <div class="card-header"><span class="card-title">Portability & Configuration Transfer</span></div>
            <div class="card-body">
              <div class="alert-banner alert-info">
                <span>💡</span>
                <div>
                  <strong>Moving to another Windows PC:</strong><br>
                  1. Export your Complete Backup JSON below.<br>
                  2. Copy the <code>Data-Quality-Documenter/</code> folder to the other PC.<br>
                  3. Open <code>index.html</code> in Edge or Chrome and click "Restore Backup".
                </div>
              </div>

              <div style="display: flex; flex-direction: column; gap: 10px; margin-bottom: 20px;">
                <button class="btn btn-outline" id="btn-export-env">📄 Export Configuration (.env file)</button>
                <button class="btn btn-outline" id="btn-export-config-json">💾 Export Configuration (JSON)</button>
                <div style="border-top: 1px solid var(--surface-border); margin: 6px 0;"></div>
                <label class="btn btn-outline" style="cursor: pointer; text-align: center;">
                  📥 Import Configuration (.env / JSON)
                  <input type="file" id="set-import-config-file" accept=".env,.json,.txt" style="display: none;">
                </label>
              </div>

              <div style="border-top: 2px solid var(--surface-border); padding-top: 16px;">
                <h4 style="font-weight: 700; margin-bottom: 8px;">Full Workspace Backup & Restore</h4>
                <div style="display: flex; gap: 10px;">
                  <button class="btn btn-secondary" id="btn-full-backup">💾 Download Backup</button>
                  <label class="btn btn-outline" style="cursor: pointer;">
                    📥 Restore Backup
                    <input type="file" id="set-restore-backup-file" accept=".json" style="display: none;">
                  </label>
                </div>
              </div>

              <div class="danger-zone-box">
                <div class="danger-zone-title">Danger Zone</div>
                <p class="danger-zone-desc">Reset only configuration preferences, or permanently erase the entire local workspace (all documents, breakdowns, projects, SQL queries, templates, PDF branding, audit logs &amp; settings).</p>
                <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                  <button type="button" class="btn btn-outline btn-sm" id="btn-reset-defaults" style="color: #dc2626; border-color: rgba(220,38,38,0.4);">Reset Configuration to Default config.js</button>
                  <button type="button" class="btn btn-danger btn-sm" id="btn-reset-entire-project">⚠️ Reset Entire Project</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Smart Autocomplete & Memory Dictionary (.txt) -->
        <div class="card" style="margin-top: 24px;">
          <div class="card-header" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
            <div>
              <span class="card-title">🧠 Smart Autocomplete & Unique Input Memory (.txt)</span>
              <p style="font-size: 0.85rem; color: var(--text-muted); margin-top: 4px;">
                Automatically captures and remembers every new unique value you type across form fields. Use these values as instant auto-complete suggestions, or export/import them via text file.
              </p>
            </div>
            <div style="display: flex; gap: 8px;">
              <button class="btn btn-primary btn-sm" id="btn-export-vocab-txt">📥 Export Vocabulary (.txt)</button>
              <label class="btn btn-outline btn-sm" style="cursor: pointer;">
                📤 Import Vocabulary (.txt)
                <input type="file" id="set-import-vocab-file" accept=".txt" style="display: none;">
              </label>
              <button class="btn btn-outline btn-sm" id="btn-reset-vocab">🔄 Reset to Defaults</button>
            </div>
          </div>
          <div class="card-body">
            <div style="display: flex; gap: 20px; align-items: flex-start; flex-wrap: wrap;">
              <div style="background: var(--surface-bg); padding: 16px 20px; border-radius: var(--border-radius); border: 1px solid var(--surface-border); min-width: 180px; text-align: center;">
                <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">Learned Terms</div>
                <div style="font-size: 2rem; font-weight: 800; color: var(--primary); margin: 6px 0;">${this.getTotalVocabularyTermsCount()}</div>
                <div style="font-size: 0.8rem; color: var(--text-muted);">across 15 categories</div>
              </div>
              <div style="flex: 1; min-width: 280px;">
                <h5 style="font-weight: 700; margin-bottom: 8px; font-size: 0.9rem;">Auto-Learned Categories</h5>
                <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                  ${Object.entries(this.vocabulary || {}).map(([cat, list]) => `
                    <span class="badge badge-info" style="font-size: 0.8rem; padding: 6px 10px;">
                      <strong>${cat}</strong>: ${(list || []).length}
                    </span>
                  `).join('')}
                </div>
                <p style="font-size: 0.85rem; color: var(--text-muted); margin-top: 12px; line-height: 1.4;">
                  💡 <em>Whenever you save a Document, new unique entries in Domain, Owner, Reviewer, Frequency, Systems, Catalogs, Schemas, Tables, Data Types, and Transform Rules are automatically memorized.</em>
                </p>
              </div>
            </div>
          </div>
        </div>
      `;

      // Event handlers
      this.bindPdfThemeStudioEvents?.(container.querySelector('#card-pdf-theme-studio') || container);
      document.getElementById('set-sel-team-profile')?.addEventListener('change', (e) => {
        this.switchTeamProfile(e.target.value, false);
        this.renderSettings(container);
      });

      document.getElementById('btn-save-user-info')?.addEventListener('click', () => {
        const uName = document.getElementById('set-in-username')?.value.trim() || null;
        const uEmail = document.getElementById('set-in-useremail')?.value.trim() || null;
        const uPhone = document.getElementById('set-in-userphone')?.value.trim() || null;
        this.saveUserInfo({ username: uName, useremail: uEmail, userphone: uPhone });
        this.showToast('Author details saved successfully', 'success');
      });

      document.getElementById('btn-clear-user-info')?.addEventListener('click', () => {
        const inName = document.getElementById('set-in-username');
        const inEmail = document.getElementById('set-in-useremail');
        const inPhone = document.getElementById('set-in-userphone');
        if (inName) inName.value = '';
        if (inEmail) inEmail.value = '';
        if (inPhone) inPhone.value = '';
        this.saveUserInfo({ username: null, useremail: null, userphone: null });
        this.showToast('Author details cleared (set to null)', 'info');
      });

      document.getElementById('btn-save-branding')?.addEventListener('click', () => {
        this.config.appName = document.getElementById('set-in-appname').value.trim();
        this.config.branding = this.config.branding || {};
        this.config.branding.primaryColor = document.getElementById('set-in-color-primary').value;
        this.config.branding.secondaryColor = document.getElementById('set-in-color-secondary').value;
        this.config.branding.accentColor = document.getElementById('set-in-color-accent').value;
        this.config.branding.backgroundColor = document.getElementById('set-in-color-bg').value;
        this.config.branding.textColor = document.getElementById('set-in-color-text').value;
        this.config.branding.fontFamily = document.getElementById('set-in-font').value.trim();
        this.config.branding.footerText = document.getElementById('set-in-footer').value.trim();
        this.config.branding.showLogo = document.getElementById('set-chk-logo').checked;
        const customLogo = document.getElementById('set-in-logo-path')?.value.trim();
        if (customLogo) {
          this.config.branding.logoPath = customLogo;
          this.config.branding.faviconPath = customLogo;
        }

        this.config.pdf = this.config.pdf || {};
        const selPdfSize = document.getElementById('set-sel-pdf-size');
        if (selPdfSize) this.config.pdf.paperSize = selPdfSize.value;
        const selPdfOrient = document.getElementById('set-sel-pdf-orient');
        if (selPdfOrient) this.config.pdf.orientation = selPdfOrient.value;
        const chkPdfRev = document.getElementById('set-chk-pdf-rev');
        if (chkPdfRev) this.config.pdf.includeRevisionHistory = chkPdfRev.checked;
        const selGenMode = document.getElementById('set-sel-generation-mode');
        if (selGenMode) {
          this.config.pdf.generationMode = selGenMode.value;
          this.config.pdf.onlyGenerateDldoc = (selGenMode.value === 'dldoc_only');
          this.config.pdf.onlyGeneratePdf = (selGenMode.value === 'pdf_only');
        }
        const chkAllowIncPub = document.getElementById('set-chk-allow-incomplete-pub');
        if (chkAllowIncPub) this.config.allowPublicationWithMissingFields = chkAllowIncPub.checked;

        // Also sync Author Info fields if present
        const uName = document.getElementById('set-in-username')?.value.trim() || null;
        const uEmail = document.getElementById('set-in-useremail')?.value.trim() || null;
        const uPhone = document.getElementById('set-in-userphone')?.value.trim() || null;
        this.saveUserInfo({ username: uName, useremail: uEmail, userphone: uPhone });

        // Also keep the active profile branding in sync with customized branding
        const profile = this.getActiveProfile();
        if (profile && profile.branding) {
          Object.assign(profile.branding, this.config.branding);
        }

        localStorage.setItem('DQD_CONFIG_OVERRIDE', JSON.stringify(this.config));
        this.applyBranding();
        this.showToast('Branding, Author & PDF configuration saved successfully', 'success');
      });

      document.getElementById('btn-export-env')?.addEventListener('click', () => this.exportConfigToEnv());
      document.getElementById('btn-export-config-json')?.addEventListener('click', () => {
        this.downloadJson(this.config, 'dqd-config.json');
      });

      document.getElementById('set-import-config-file')?.addEventListener('change', async (e) => {
        if (e.target.files[0]) this.importConfigFile(e.target.files[0]);
      });

      document.getElementById('btn-full-backup')?.addEventListener('click', () => this.exportCompleteBackup());
      document.getElementById('set-restore-backup-file')?.addEventListener('change', async (e) => {
        if (e.target.files[0]) this.restoreCompleteBackup(e.target.files[0]);
      });

      // Vocabulary handlers
      document.getElementById('btn-export-vocab-txt')?.addEventListener('click', () => this.exportVocabularyTxt());
      document.getElementById('set-import-vocab-file')?.addEventListener('change', async (e) => {
        if (e.target.files[0]) this.importVocabularyTxt(e.target.files[0]);
      });
      document.getElementById('btn-reset-vocab')?.addEventListener('click', async () => {
        if (await this.showConfirmModal('Reset vocabulary dictionary to defaults?', 'Reset Vocabulary', 'Reset', true)) {
          localStorage.removeItem('DQD_VOCABULARY');
          this.initVocabulary();
          this.renderDatalists();
          this.navigateTo('settings');
          this.showToast('Vocabulary reset to defaults', 'info');
        }
      });

      document.getElementById('btn-reset-defaults')?.addEventListener('click', async () => {
        if (await this.showConfirmModal('Reset all custom settings to default config.js values?', 'Reset Settings', 'Reset', true)) {
          localStorage.removeItem('DQD_CONFIG_OVERRIDE');
          this.initConfig();
          this.applyBranding();
          this.navigateTo('settings');
          this.showToast('Settings reset to defaults', 'info');
        }
      });

      document.getElementById('btn-reset-entire-project')?.addEventListener('click', () => {
        this.openResetEntireProjectModal();
      });
    },

    openResetEntireProjectModal() {
      const randName = `dqd_reset_gate_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      const modalHtml = `
        <div class="bs-alert-warning" role="alert">
          <div class="bs-alert-warning-head">
            <span aria-hidden="true">⚠️</span>
            <strong>Irreversible Action — Full Workspace Reset</strong>
          </div>
          <p style="margin: 6px 0 8px; font-size: 13px; line-height: 1.5;">
            You are about to permanently delete <strong>all local project data</strong> stored in this browser. This cannot be undone — download a full backup first if you need to keep anything.
          </p>
          <ul class="bs-alert-warning-list">
            <li>All Documents, Breakdowns &amp; Hybrid specs</li>
            <li>All Projects, Tags &amp; Pinned items</li>
            <li>All SQL Library queries &amp; Custom Templates</li>
            <li>Custom PDF Branding, Cover Theme &amp; Settings</li>
            <li>Autocomplete Vocabulary &amp; Local Audit Trail</li>
          </ul>
        </div>

        <form id="form-reset-project-confirm" autocomplete="off" onsubmit="return false;" style="margin-top: 14px;">
          <label class="form-label" for="input-reset-project-key" style="display: block; margin-bottom: 6px;">
            Type the confirmation key <code class="reset-key-code">resetallnow</code> to unlock reset:
          </label>
          <input
            type="text"
            id="input-reset-project-key"
            class="form-control reset-key-input"
            name="${randName}"
            placeholder="Type resetallnow"
            autocomplete="off"
            aria-autocomplete="none"
            autocorrect="off"
            autocapitalize="off"
            spellcheck="false"
            data-lpignore="true"
            data-1p-ignore="true"
            data-bwignore="true"
            data-form-type="other"
            readonly
          >
          <div id="reset-key-feedback" class="reset-key-feedback is-invalid">
            Enter exact key "resetallnow" (case-sensitive) to confirm.
          </div>
        </form>
      `;

      this.openModal('⚠️ Warning: Reset Entire Project', modalHtml, [
        { label: 'Cancel', class: 'btn-outline', action: () => this.closeModal() },
        {
          id: 'btn-confirm-reset-entire-project',
          label: '⚠️ Reset Entire Project',
          class: 'btn-danger',
          action: async () => {
            const inp = document.getElementById('input-reset-project-key');
            if (!inp || inp.value !== 'resetallnow') {
              this.showToast('Please enter the exact confirmation key: resetallnow', 'warning');
              return;
            }
            await this.executeFullProjectReset();
          }
        }
      ]);

      const input = document.getElementById('input-reset-project-key');
      const feedback = document.getElementById('reset-key-feedback');
      const confirmBtn = document.getElementById('btn-confirm-reset-entire-project');
      if (confirmBtn) confirmBtn.disabled = true;

      const unlockInput = () => {
        if (input && input.hasAttribute('readonly')) input.readOnly = false;
      };

      const syncValidation = () => {
        const val = input ? input.value : '';
        const matched = val === 'resetallnow';
        if (confirmBtn) confirmBtn.disabled = !matched;
        if (input) {
          input.classList.toggle('is-valid', matched);
          input.classList.toggle('is-mismatch', val.length > 0 && !matched);
        }
        if (feedback) {
          feedback.classList.toggle('is-valid', matched);
          feedback.classList.toggle('is-invalid', !matched);
          feedback.textContent = matched
            ? '✓ Key verified — click "Reset Entire Project" to wipe all data.'
            : 'Enter exact key "resetallnow" (case-sensitive) to confirm.';
        }
      };

      if (input) {
        input.addEventListener('pointerdown', unlockInput);
        input.addEventListener('mousedown', unlockInput);
        input.addEventListener('focus', unlockInput);
        input.addEventListener('keydown', (e) => {
          unlockInput();
          if (e.key === 'Enter') {
            e.preventDefault();
            if (input.value === 'resetallnow') {
              this.executeFullProjectReset();
            }
          }
        });
        input.addEventListener('input', syncValidation);
      }
      syncValidation();
    },

    async executeFullProjectReset() {
      const stores = ['documents', 'rules', 'templates', 'executions', 'issues', 'audit', 'settings', 'sql_assertions', 'breakdowns', 'projects'];
      for (const storeName of stores) {
        try { await this.dbClear(storeName); } catch (_) {}
      }

      // Close active DB connection and delete database cleanly (with timeout fallback)
      try {
        if (this.db && typeof this.db.close === 'function') {
          this.db.close();
          this.db = null;
        }
      } catch (_) {}

      if (window.indexedDB && typeof window.indexedDB.deleteDatabase === 'function') {
        await new Promise((resolve) => {
          let done = false;
          const finish = () => { if (!done) { done = true; resolve(); } };
          try {
            const req = window.indexedDB.deleteDatabase('DQD_Database_v1');
            req.onsuccess = finish;
            req.onerror = finish;
            req.onblocked = () => setTimeout(finish, 300);
            setTimeout(finish, 800);
          } catch (_) {
            finish();
          }
        });
      }

      // Remove all DQD_* and dqd_* localStorage keys + sessionStorage
      try {
        const toRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && /^dqd_/i.test(k)) toRemove.push(k);
        }
        toRemove.forEach(k => localStorage.removeItem(k));
      } catch (_) {}
      try { sessionStorage.clear(); } catch (_) {}

      // Reset in-memory state immediately
      this.documents = [];
      this.projects = [];
      this.sqlAssertions = [];
      this.templates = [];
      this.breakdowns = [];
      this.auditLogs = [];
      this.rules = [];
      this.executions = [];
      this.issues = [];
      this.currentDoc = null;
      this.currentBreakdown = null;
      document.documentElement.setAttribute('data-theme', 'light');

      this.closeModal();
      this.showToast('Entire project reset to clean defaults. Reloading...', 'success');
      setTimeout(() => window.location.reload(), 180);
    },

    exportConfigToEnv() {
      const b = this.config.branding || {};
      const u = this.getUserInfo();
      const envText = `# ====================================================================
# Data Quality Documenter - Exported Configuration (.env format)
# ====================================================================

# Active Team Profile Selection (data_quality | data_analysis | data_engineering | data_modelling)
ACTIVE_TEAM_PROFILE="${this.getActiveProfileKey() || 'data_quality'}"

# Application Information
APP_NAME="${this.config.appName || 'Data Workspace Documenter'}"

# User / Author Information (Optional: can be blank/null; if provided, shown at end of generated documents)
USER_NAME="${u.username || ''}"
USER_EMAIL="${u.useremail || ''}"
USER_PHONE="${u.userphone || ''}"

# Branding and Colors
BRANDING_LOGO_PATH="${b.logoPath || './assets/logo.png'}"
BRANDING_FAVICON_PATH="${b.faviconPath || b.logoPath || './assets/logo.png'}"
BRANDING_PRIMARY_COLOR="${b.primaryColor || '#1F4E79'}"
BRANDING_SECONDARY_COLOR="${b.secondaryColor || '#4472C4'}"
BRANDING_ACCENT_COLOR="${b.accentColor || '#00A6A6'}"
BRANDING_BACKGROUND_COLOR="${b.backgroundColor || '#F5F7FA'}"
BRANDING_TEXT_COLOR="${b.textColor || '#1F2937'}"
BRANDING_FONT_FAMILY="${b.fontFamily || 'Segoe UI, Arial, sans-serif'}"
BRANDING_FOOTER_TEXT="${b.footerText || ''}"
BRANDING_SHOW_LOGO=${b.showLogo !== false}
FEATURE_QUALITY_SCORECARDS=${this.config.features?.qualityScorecards !== false}
FEATURE_DBT_IMPORT=${this.config.features?.dbtImport !== false}
FEATURE_FILESYSTEM_SEARCH=${this.config.features?.filesystemSearch !== false}
`;
      this.downloadBlob(new Blob([envText], { type: 'text/plain' }), 'config.env');
    },

    async importConfigFile(file) {
      const text = await file.text();
      try {
        if (file.name.endsWith('.json')) {
          const parsed = JSON.parse(text);
          this.config = this.deepMerge(this.config, parsed);
          if (parsed.userInfo) {
            this.saveUserInfo(parsed.userInfo);
          } else if (parsed.username || parsed.useremail || parsed.userphone) {
            this.saveUserInfo({ username: parsed.username, useremail: parsed.useremail, userphone: parsed.userphone });
          }
        } else {
          // Parse .env
          const lines = text.split(/\r?\n/);
          lines.forEach(l => {
            const m = l.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$/);
            if (m) {
              const k = m[1];
              let val = m[2].trim().replace(/^["']|["']$/g, '');
              if (val === 'true') val = true;
              else if (val === 'false') val = false;

              if (k === 'ACTIVE_TEAM_PROFILE') {
                this.switchTeamProfile(val, false);
              } else if (k === 'USER_NAME') {
                this.saveUserInfo({ username: val || null });
              } else if (k === 'USER_EMAIL') {
                this.saveUserInfo({ useremail: val || null });
              } else if (k === 'USER_PHONE') {
                this.saveUserInfo({ userphone: val || null });
              } else if (k === 'APP_NAME') this.config.appName = val;
              else if (k === 'BRANDING_LOGO_PATH') this.config.branding.logoPath = val;
              else if (k === 'BRANDING_FAVICON_PATH') this.config.branding.faviconPath = val;
              else if (k === 'BRANDING_PRIMARY_COLOR') this.config.branding.primaryColor = val;
              else if (k === 'BRANDING_SECONDARY_COLOR') this.config.branding.secondaryColor = val;
              else if (k === 'BRANDING_ACCENT_COLOR') this.config.branding.accentColor = val;
              else if (k === 'BRANDING_BACKGROUND_COLOR') this.config.branding.backgroundColor = val;
              else if (k === 'BRANDING_TEXT_COLOR') this.config.branding.textColor = val;
              else if (k === 'BRANDING_FOOTER_TEXT') this.config.branding.footerText = val;
              else if (k === 'FEATURE_QUALITY_SCORECARDS') this.config.features.qualityScorecards = val;
            }
          });
        }

        localStorage.setItem('DQD_CONFIG_OVERRIDE', JSON.stringify(this.config));
        this.applyBranding();
        this.navigateTo('settings');
        this.showToast('Configuration imported successfully', 'success');
      } catch (e) {
        this.showToast('Error parsing configuration: ' + e.message, 'error');
      }
    },

    // Full Workspace Backup & Restore (v2.0)
    async exportCompleteBackup() {
      const backup = {
        app: "Data Workspace Documenter",
        version: "2.0",
        exportedAt: new Date().toISOString(),
        config: this.config,
        documents: this.documents || [],
        projects: this.projects || [],
        sqlAssertions: this.sqlAssertions || [],
        templates: this.templates || [],
        breakdowns: this.breakdowns || [],
        vocabulary: this.vocabulary || null,
        audit: this.auditLogs || []
      };

      const filename = `dqd-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
      this.downloadJson(backup, filename);
      this.showToast(`Complete backup downloaded (${backup.documents.length} docs, ${backup.projects.length} projects, ${backup.sqlAssertions.length} SQL queries)`, 'success');
    },

    async restoreCompleteBackup(file) {
      try {
        const text = await file.text();
        const data = JSON.parse(text);

        if (!data || (!data.documents && !data.projects && !data.sqlAssertions && !data.templates && !data.rules)) {
          this.showToast('Invalid backup file structure.', 'error');
          return;
        }

        const docCnt = (data.documents || []).length;
        const projCnt = (data.projects || []).length;
        const sqlCnt = (data.sqlAssertions || []).length;
        const tplCnt = (data.templates || []).length;
        if (!(await this.showConfirmModal(`Restore backup containing ${docCnt} documents, ${projCnt} projects, ${sqlCnt} SQL queries, and ${tplCnt} templates? This will merge with existing records.`, 'Restore Backup', 'Restore', false))) {
          return;
        }

        const mergeStore = async (storeName, arr, targetKey) => {
          if (!Array.isArray(arr)) return;
          if (!Array.isArray(this[targetKey])) this[targetKey] = [];
          for (const item of arr) {
            await this.dbPut(storeName, item);
            const idx = this[targetKey].findIndex(x => x.id === item.id);
            if (idx >= 0) this[targetKey][idx] = item;
            else this[targetKey].push(item);
          }
        };

        await mergeStore('documents', data.documents, 'documents');
        if (Array.isArray(data.documents)) data.documents.forEach(d => this.learnUniqueValuesFromDoc?.(d));
        await mergeStore('projects', data.projects, 'projects');
        await mergeStore('sql_assertions', data.sqlAssertions, 'sqlAssertions');
        await mergeStore('templates', data.templates, 'templates');
        await mergeStore('breakdowns', data.breakdowns, 'breakdowns');
        if (Array.isArray(data.rules)) await mergeStore('rules', data.rules, 'rules');

        if (data.vocabulary && typeof data.vocabulary === 'object') {
          this.vocabulary = this.vocabulary || {};
          Object.entries(data.vocabulary).forEach(([cat, vals]) => {
            if (!Array.isArray(vals)) return;
            const existing = new Set(Array.isArray(this.vocabulary[cat]) ? this.vocabulary[cat] : []);
            vals.forEach(v => { if (v) existing.add(v); });
            this.vocabulary[cat] = Array.from(existing);
          });
          this.saveVocabulary?.();
        }

        if (data.config) {
          this.config = data.config;
          localStorage.setItem('DQD_CONFIG_OVERRIDE', JSON.stringify(this.config));
          this.applyBranding();
        }

        await this.logAudit('Backup Restored', `Restored backup file ${file.name} (${docCnt} docs, ${projCnt} projects, ${sqlCnt} SQL)`, 'User');
        this.renderDatalists?.();
        this.updateSidebarBadges();
        this.navigateTo('dashboard');
        this.showToast('Workspace restored successfully!', 'success');
      } catch (e) {
        this.showToast('Error restoring backup: ' + e.message, 'error');
      }
    },

    // ====================================================================
    // 21. PROFESSIONAL PDF GENERATION (A4 SEARCHABLE REPORT)
    // ====================================================================

    getProfileAttributes(profileKey) {
      const key = profileKey || this.getActiveProfileKey() || 'data_quality';
      if (this.config && this.config.teamProfiles && this.config.teamProfiles[key] && Array.isArray(this.config.teamProfiles[key].profileAttributes)) {
        return this.config.teamProfiles[key].profileAttributes;
      }
      if (window.DQD_CONFIG && window.DQD_CONFIG.teamProfiles && window.DQD_CONFIG.teamProfiles[key] && Array.isArray(window.DQD_CONFIG.teamProfiles[key].profileAttributes)) {
        return window.DQD_CONFIG.teamProfiles[key].profileAttributes;
      }
      return [];
    },

    getSuggestedInputsForType(type) {
      switch (type) {
        // Data Quality Subtypes
        case 'Model Validation':
          return [
            'Target dbt Model Name',
            'Model Lineage & Upstream Sources',
            'Grain / Unique Primary Key',
            'Materialization (View/Table/Incremental)',
            'Incremental Partition Strategy',
            'Transformation Business Logic',
            'Upstream Airflow DAG'
          ];
        case 'Table Validation':
          return [
            'Trino Catalog / Database',
            'Physical Schema Name',
            'Physical Table / View Name',
            'Storage Format (Parquet/Iceberg/Delta)',
            'Partition Columns & Cluster Keys',
            'Expected Row Count & Volume',
            'Data Retention Policy',
            'SLA Delivery Deadline'
          ];
        case 'Model and Table Validation':
          return [
            'Target Model Name',
            'Target Physical Storage Table',
            'Model-to-Storage Latency',
            'Reconciliation Tolerance ($ or %)',
            'Grain / Primary Key Alignment',
            'Partition Key Mapping'
          ];
        case 'Issue Investigation':
          return [
            'Incident Severity (P1-Critical to P4-Low)',
            'Incident Trigger & Detection Method',
            'Impacted Downstream Systems & Reports',
            'Root Cause Category (5-Whys)',
            'Immediate Short-Term Containment',
            'Remediation & Prevention Steps',
            'Incident Lead / Commander',
            'Target Resolution Date'
          ];

        // Data Analysis Subtypes
        case 'Metric & KPI Definition':
        case 'Metric Definition':
          return [
            'Metric Calculation Formula',
            'Target Stakeholder & Decision Maker',
            'Time Horizon & Date Granularity',
            'Dimension Slices & Segmentations',
            'BI Dashboard URL / Report ID',
            'Excluded Outlier Rules',
            'Primary Business Owner'
          ];
        case 'Ad-Hoc Analysis Brief':
        case 'Ad-Hoc Analysis':
          return [
            'Core Business Question & Hypothesis',
            'Target Executive Stakeholder',
            'Analysis Methodology & Data Cuts',
            'Sample Size & Statistical Confidence',
            'Key Strategic Findings',
            'Actionable Business Recommendations'
          ];
        case 'Cohort & Funnel Study':
        case 'Cohort & Funnel':
          return [
            'Cohort Definition & Registration Window',
            'Activation Milestone Event',
            'Funnel Conversion Stages',
            'Time Granularity (Weekly/Monthly)',
            'Drop-off Threshold & Retention Benchmark',
            'Target User Segment'
          ];
        case 'A/B Test Evaluation':
        case 'Experimentation / AB':
          return [
            'Null & Alternative Hypothesis',
            'Minimum Detectable Effect (MDE)',
            'Statistical Significance (P-Value / Alpha)',
            'Control vs Variant Allocation Split',
            'Primary North Star Metric',
            'Guardrail Metrics & Business Impact'
          ];

        // Data Engineering Subtypes
        case 'Batch ETL / ELT Pipeline':
        case 'Batch Pipeline':
          return [
            'Airflow DAG / Task Identifier',
            'Compute Engine (Spark/dbt/Trino)',
            'Execution Schedule (Cron / Sensor)',
            'Delivery SLA & Max Allowed Latency',
            'Worker Memory & CPU Sizing',
            'Upstream Data Pipeline Dependency',
            'On-Call PagerDuty Escalation'
          ];
        case 'CDC & Ingestion Feed':
        case 'CDC Ingestion':
          return [
            'Debezium / Kafka Connector Name',
            'Source Database Commit Log',
            'Target Lakehouse / Kafka Topic',
            'Delivery SLA & Max Latency (< 120s)',
            'Dead-Letter Queue (DLQ) S3 Path',
            'Idempotency & Deduplication Strategy',
            'Schema Evolution Policy'
          ];
        case 'Lakehouse Table Architecture':
        case 'Lakehouse Storage':
          return [
            'Table Format (Iceberg / Delta / Hudi)',
            'Partition Spec & Hidden Partitioning',
            'Compaction & Small File Rewrite Frequency',
            'Snapshot Retention & Purge SLA',
            'Sorting & Clustering Keys',
            'Branching & Time-Travel Retention'
          ];
        case 'Backfill & Disaster Recovery':
        case 'Backfill & Recovery':
          return [
            'Historical Partition Date Range',
            'Idempotent Partition Replacement Query',
            'Worker Concurrency & Throttling',
            'Post-Backfill Verification Query',
            'Disaster Recovery Rollback Runbook'
          ];

        // Data Modelling Subtypes
        case 'Dimensional Star Schema':
        case 'Dimensional Model':
          return [
            'Model Type (Star/Snowflake/Vault/3NF)',
            'Grain & Natural Business Keys',
            'Surrogate Key Strategy (Hash/UUID/Identity)',
            'Fact Table Type (Transactional/Snapshot)',
            'Slowly Changing Dimension (SCD Type 1/2/3/6)',
            'Conformed Dimension Hierarchy',
            'Degenerate Dimensions & Flags'
          ];
        case 'Data Vault 2.0 Architecture':
        case 'Data Vault':
          return [
            'Hub Business Keys & Hash Collision Code',
            'Link Transactional Relationships',
            'Satellite Context Tracking Strategy',
            'Hash Diff Algorithm (MD5/SHA256)',
            'Load Date & Record Source Standard',
            'Multi-Source Concurrency Keys'
          ];
        case 'Logical & Relational (3NF)':
        case 'Logical ERD':
          return [
            'Normalization Level (3NF / BCNF)',
            'Primary & Foreign Key Relationships',
            'Cardinality Constraints (1:1, 1:N, M:N)',
            'Nullability & Domain Value Enums',
            'Referential Integrity Cascades',
            'Physical Schema Storage Engine'
          ];
        case 'Semantic Layer & Bus Matrix':
        case 'Semantic Layer':
          return [
            'Enterprise Bus Matrix Subject Area',
            'Certified Metrics Hierarchy',
            'Conformed Hierarchies & Rollups',
            'Semantic Cache & Pre-Aggregation Strategy',
            'BI Semantic Model / PowerBI Dataset Link'
          ];

        default:
          const activeProfile = this.getActiveProfile();
          if (activeProfile && activeProfile.suggestedInputs && activeProfile.suggestedInputs.length > 0) {
            return activeProfile.suggestedInputs;
          }
          return [
            'Data Owner',
            'SLA Threshold',
            'Pipeline Dependency'
          ];
      }
    },

    showQuickPasteColumnsModal() {
      const modalContent = `
        <div style="margin-bottom: 14px;">
          <label class="form-label"><strong>Paste Column Names</strong> (separated by commas, pipes, spaces, tabs, or newlines)</label>
          <textarea id="txt-quick-paste-cols" class="form-control" rows="6" placeholder="e.g.&#10;customer_id, customer_name, email | phone_number&#9;signup_date   is_active&#10;&#10;Or paste full column lists directly from SQL DDL, Trino DESCRIBE, or Excel."></textarea>
          <div class="form-text">Parser automatically normalizes delimiters: commas (,), pipes (|), spaces ( ), tabs (\t), and newlines.</div>
        </div>

        <div class="grid-cols-2" style="margin-bottom: 14px;">
          <div>
            <label class="form-label">Default Data Type</label>
            <select id="sel-paste-col-type" class="form-control form-control-sm">
              <option value="VARCHAR(255)">VARCHAR(255)</option>
              <option value="BIGINT">BIGINT</option>
              <option value="INTEGER">INTEGER</option>
              <option value="TIMESTAMP">TIMESTAMP</option>
              <option value="DATE">DATE</option>
              <option value="NUMERIC(18,2)">NUMERIC(18,2)</option>
              <option value="BOOLEAN">BOOLEAN</option>
              <option value="DOUBLE">DOUBLE</option>
            </select>
          </div>
          <div>
            <label class="form-label">Import Mode</label>
            <div style="display: flex; gap: 14px; margin-top: 8px;">
              <label><input type="radio" name="paste-mode" value="append" checked> Append</label>
              <label><input type="radio" name="paste-mode" value="replace"> Replace Existing</label>
            </div>
          </div>
        </div>

        <div style="background: var(--surface-alt); padding: 10px 14px; border-radius: var(--border-radius-sm); border: 1px solid var(--surface-border); margin-bottom: 14px;">
          <div style="font-size: 11px; font-weight: 700; color: var(--text-muted); margin-bottom: 4px;">LIVE COLUMN PREVIEW:</div>
          <div id="paste-cols-preview-box" style="font-size: 12px; color: var(--text-muted); min-height: 24px;">Type or paste text above to see parsed columns preview...</div>
        </div>
      `;

      this.openModal('📋 Quick Paste Column Structure', modalContent, [
        {
          label: 'Cancel',
          className: 'btn-outline',
          onClick: () => this.closeModal()
        },
        {
          label: '➕ Ingest Columns into Mapping',
          className: 'btn-primary',
          onClick: () => {
            const raw = document.getElementById('txt-quick-paste-cols')?.value || '';
            const cols = this.parseColumnDelimiters(raw);
            if (cols.length === 0) {
              this.showToast('Please paste at least one column name', 'warning');
              return;
            }
            const defaultType = document.getElementById('sel-paste-col-type')?.value || 'VARCHAR(255)';
            const mode = document.querySelector('input[name="paste-mode"]:checked')?.value || 'append';

            if (!this.currentDoc.dataSource) this.currentDoc.dataSource = {};
            if (!Array.isArray(this.currentDoc.dataSource.mappings) || mode === 'replace') {
              this.currentDoc.dataSource.mappings = [];
            }

            cols.forEach(col => {
              this.currentDoc.dataSource.mappings.push({
                sourceCol: col,
                targetCol: col,
                dataType: defaultType,
                rule: 'Direct 1:1 Mapping',
                nullable: 'YES',
                description: ''
              });
            });

            this.updateEditorMappingsTable();
            this.closeModal();
            this.showToast(`Successfully added ${cols.length} column(s) to mappings!`, 'success');
          }
        }
      ]);

      // Bind live preview
      const txt = document.getElementById('txt-quick-paste-cols');
      const prev = document.getElementById('paste-cols-preview-box');
      if (txt && prev) {
        txt.addEventListener('input', () => {
          const cols = this.parseColumnDelimiters(txt.value);
          if (cols.length === 0) {
            prev.innerHTML = '<span style="color: var(--text-muted);">No columns detected yet.</span>';
          } else {
            prev.innerHTML = `<strong>${cols.length} Columns Detected:</strong><br>` + 
              cols.map(c => `<span class="parsed-col-pill">${this.escapeHtml(c)}</span>`).join(' ');
          }
        });
      }
    },

    parseColumnDelimiters(rawText) {
      if (!rawText || typeof rawText !== 'string') return [];
      const chunks = rawText.split(/[,|\t\n\r]+/).map(s => s.trim()).filter(Boolean);
      const cols = [];
      chunks.forEach(chunk => {
        const words = chunk.split(/\s+/).map(w => w.trim()).filter(Boolean);
        words.forEach(w => {
          const clean = w.replace(/^["'`\[]+|["'`\],;]+$/g, '').trim();
          if (clean && !cols.includes(clean)) {
            cols.push(clean);
          }
        });
      });
      return cols;
    },

    renderScreenshotCardsHtml() {
      const doc = this.currentDoc;
      if (!doc.screenshots || doc.screenshots.length === 0) {
        return `<div style="text-align: center; color: var(--text-muted); padding: 24px; font-style: italic;">No screenshots added yet. Upload files or paste screenshots with Ctrl+V.</div>`;
      }

      const queries = doc.sqlQueries || [];
      const hasCaptions = this.isAddonActive(doc, 'technical_captions');
      const hasPlacement = this.isAddonActive(doc, 'placement_config');

      return doc.screenshots.map((ss, idx) => `
        <div class="screenshot-card" data-id="${ss.id}" data-idx="${idx}" draggable="true">
          <div class="screenshot-drag-handle" title="Drag to reorder">☰</div>
          <div class="screenshot-thumb-box" data-action="view-screenshot" data-id="${this.escapeHtml(ss.id)}" title="Click to view full size">
            <img src="${ss.dataUrl}" alt="${this.escapeHtml(ss.caption || 'Screenshot')}" class="screenshot-thumb-img">
          </div>
          <div>
            <label class="form-label" style="font-size: 11px; margin-bottom: 2px;">Evidence Name / Caption</label>
            ${hasCaptions ? `
              <input type="text" class="form-control form-control-sm ss-caption" value="${this.escapeHtml(ss.caption || '')}" placeholder="e.g. Trino Query 1 Terminal Output showing 0 failures">
            ` : `
              <div style="font-weight: 600; font-size: 12px; color: var(--text-color);">${this.escapeHtml(ss.caption || ss.name || `Evidence #${idx + 1}`)}</div>
            `}
            <div style="font-size: 10px; color: var(--text-muted); margin-top: 3px;">${this.escapeHtml(ss.name || 'image.png')}</div>
          </div>
          <div>
            <label class="form-label" style="font-size: 11px; margin-bottom: 2px;">Link to SQL Query</label>
            <select class="form-control form-control-sm ss-query-select">
              <option value="none" ${ss.relatedQueryId === 'none' ? 'selected' : ''}>General / None</option>
              <option value="all" ${ss.relatedQueryId === 'all' ? 'selected' : ''}>All Queries</option>
              ${queries.map((q, qIdx) => `
                <option value="${q.id || `Q-${qIdx+1}`}" ${ss.relatedQueryId === (q.id || `Q-${qIdx+1}`) ? 'selected' : ''}>${this.escapeHtml(q.title || `Query ${qIdx+1}`)}</option>
              `).join('')}
            </select>
          </div>
          ${hasPlacement ? `
            <div>
              <label class="form-label" style="font-size: 11px; margin-bottom: 2px;">PDF Placement</label>
              <select class="form-control form-control-sm ss-placement-select">
                <option value="under_query" ${ss.placement === 'under_query' ? 'selected' : ''}>Under Query</option>
                <option value="executive_summary" ${ss.placement === 'executive_summary' ? 'selected' : ''}>In Exec Summary</option>
                <option value="data_sources" ${ss.placement === 'data_sources' ? 'selected' : ''}>Next to Mappings</option>
                <option value="executions" ${ss.placement === 'executions' ? 'selected' : ''}>Under Executions</option>
                <option value="appendix" ${ss.placement === 'appendix' ? 'selected' : ''}>Appendix at End</option>
              </select>
            </div>
          ` : `
            <div style="font-size: 11px; color: var(--text-muted); display: flex; align-items: center;">
              <span>Placement: Under Query (Default)</span>
            </div>
          `}
          <div style="display: flex; flex-direction: column; gap: 4px; align-items: flex-end;">
            <div style="display: flex; gap: 2px;">
              <button type="button" class="btn btn-outline btn-sm btn-ss-move-up" data-idx="${idx}" title="Move up" style="padding: 2px 6px;">▲</button>
              <button type="button" class="btn btn-outline btn-sm btn-ss-move-down" data-idx="${idx}" title="Move down" style="padding: 2px 6px;">▼</button>
            </div>
            <button type="button" class="btn btn-outline btn-sm btn-delete-ss" data-idx="${idx}" style="color: #ef4444; padding: 2px 6px;" title="Delete screenshot">🗑️</button>
          </div>
        </div>
      `).join('');
    },

    bindScreenshotEvents() {
      const dropzone = document.getElementById('ss-dropzone');
      const fileInput = document.getElementById('ss-file-input');
      const btnBrowse = document.getElementById('btn-browse-ss');
      const container = document.getElementById('container-screenshot-cards');

      if (btnBrowse && fileInput) {
        btnBrowse.onclick = () => fileInput.click();
      }

      if (dropzone && fileInput) {
        dropzone.ondragover = (e) => {
          e.preventDefault();
          dropzone.classList.add('drag-active');
        };
        dropzone.ondragleave = () => {
          dropzone.classList.remove('drag-active');
        };
        dropzone.ondrop = (e) => {
          e.preventDefault();
          dropzone.classList.remove('drag-active');
          if (e.dataTransfer && e.dataTransfer.files) {
            Array.from(e.dataTransfer.files).forEach(f => this.handleScreenshotFile(f));
          }
        };
        fileInput.onchange = (e) => {
          if (e.target.files) {
            Array.from(e.target.files).forEach(f => this.handleScreenshotFile(f));
            fileInput.value = '';
          }
        };
      }

      if (container) {
        container.querySelectorAll('.btn-ss-move-up').forEach(b => {
          b.onclick = (e) => {
            const idx = parseInt(e.currentTarget.dataset.idx, 10);
            if (idx > 0 && this.currentDoc?.screenshots) {
              const temp = this.currentDoc.screenshots[idx];
              this.currentDoc.screenshots[idx] = this.currentDoc.screenshots[idx - 1];
              this.currentDoc.screenshots[idx - 1] = temp;
              this.updateScreenshotCardsView();
            }
          };
        });
        container.querySelectorAll('.btn-ss-move-down').forEach(b => {
          b.onclick = (e) => {
            const idx = parseInt(e.currentTarget.dataset.idx, 10);
            if (this.currentDoc?.screenshots && idx < this.currentDoc.screenshots.length - 1) {
              const temp = this.currentDoc.screenshots[idx];
              this.currentDoc.screenshots[idx] = this.currentDoc.screenshots[idx + 1];
              this.currentDoc.screenshots[idx + 1] = temp;
              this.updateScreenshotCardsView();
            }
          };
        });
        container.querySelectorAll('.btn-delete-ss').forEach(b => {
          b.onclick = (e) => {
            const idx = parseInt(e.currentTarget.dataset.idx, 10);
            if (this.currentDoc?.screenshots) {
              this.currentDoc.screenshots.splice(idx, 1);
              this.updateScreenshotCardsView();
              this.showToast('Screenshot removed', 'info');
            }
          };
        });

        // HTML5 Drag and Drop reordering
        let draggedIdx = null;
        container.querySelectorAll('.screenshot-card').forEach(card => {
          card.ondragstart = (e) => {
            draggedIdx = parseInt(card.dataset.idx, 10);
            card.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
          };
          card.ondragend = () => {
            card.classList.remove('dragging');
          };
          card.ondragover = (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
          };
          card.ondrop = (e) => {
            e.preventDefault();
            const targetIdx = parseInt(card.dataset.idx, 10);
            if (draggedIdx !== null && targetIdx !== null && draggedIdx !== targetIdx && this.currentDoc?.screenshots) {
              const movedItem = this.currentDoc.screenshots.splice(draggedIdx, 1)[0];
              this.currentDoc.screenshots.splice(targetIdx, 0, movedItem);
              this.updateScreenshotCardsView();
            }
          };
        });
      }
    },

    updateScreenshotCardsView() {
      const container = document.getElementById('container-screenshot-cards');
      if (container) {
        container.innerHTML = this.renderScreenshotCardsHtml();
        this.bindScreenshotEvents();
      }
      const badge = document.getElementById('badge-tab-ss-count');
      if (badge && this.currentDoc?.screenshots) {
        badge.textContent = `${this.currentDoc.screenshots.length}`;
      }
      const badgeHeader = document.getElementById('badge-tab-ss-count-header');
      if (badgeHeader && this.currentDoc?.screenshots) {
        badgeHeader.textContent = `${this.currentDoc.screenshots.length} Screenshot(s)`;
      }
    },

    handleScreenshotFile(file, fallbackName = null) {
      if (!file || !file.type.startsWith('image/')) {
        this.showToast('Only image files (PNG, JPG, WebP) can be added as screenshots', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        if (!this.currentDoc) return;
        if (!Array.isArray(this.currentDoc.screenshots)) this.currentDoc.screenshots = [];
        const ssId = 'SS-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
        this.currentDoc.screenshots.push({
          id: ssId,
          dataUrl: e.target.result,
          name: file.name || fallbackName || `screenshot_${Date.now()}.png`,
          caption: file.name ? file.name.replace(/\.[^/.]+$/, "") : "Query Assertion Evidence",
          relatedQueryId: (this.currentDoc.sqlQueries && this.currentDoc.sqlQueries[0]?.id) || 'none',
          placement: 'under_query',
          order: this.currentDoc.screenshots.length
        });
        this.updateScreenshotCardsView();
        // Update Tab 5 header button label
        const tabBtnSs = document.querySelector('.tab-btn[data-tab="tab-screenshots"]');
        if (tabBtnSs) {
          tabBtnSs.textContent = `5. Screenshots & Evidence (${this.currentDoc.screenshots.length})`;
        }
        this.showToast(`📸 Screenshot attached! Total: ${this.currentDoc.screenshots.length}`, 'success');
      };
      reader.readAsDataURL(file);
    },

    viewScreenshotModal(ssId) {
      const ss = (this.currentDoc?.screenshots || []).find(s => s.id === ssId);
      if (!ss) return;
      this.openModal(ss.caption || 'Screenshot Preview', `
        <div style="text-align: center;">
          <img src="${ss.dataUrl}" style="max-width: 100%; max-height: 70vh; border-radius: 6px; box-shadow: var(--shadow-md);">
          <div style="margin-top: 10px; font-size: 13px; color: var(--text-muted);">${this.escapeHtml(ss.caption || '')}</div>
        </div>
      `, [
        { label: 'Close', className: 'btn-outline', onClick: () => this.closeModal() }
      ]);
    },

    // ====================================================================
    htmlToPlainText(html) {
      if (!html) return '';
      const div = document.createElement('div');
      div.innerHTML = html;
      return (div.innerText || div.textContent || '').trim();
    },

    htmlToMarkdown(html) {
      if (!html) return '';
      let md = html
        .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '\n# $1\n')
        .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '\n## $1\n')
        .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '\n### $1\n')
        .replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**')
        .replace(/<b[^>]*>(.*?)<\/b>/gi, '**$1**')
        .replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*')
        .replace(/<i[^>]*>(.*?)<\/i>/gi, '*$1*')
        .replace(/<s[^>]*>(.*?)<\/s>/gi, '~~$1~~')
        .replace(/<code[^>]*>(.*?)<\/code>/gi, '`$1`')
        .replace(/<blockquote[^>]*>(.*?)<\/blockquote>/gi, '\n> $1\n')
        .replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n')
        .replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      return md;
    },

    // renderNotesHtmlToPdf() is provided by pdf-report.js
    // ====================================================================

    showShareMarkdownModal(doc) {
      if (!doc) doc = this.currentDoc;
      if (!doc) return;

      const usernames = (doc.usernames && doc.usernames.length > 0) ? doc.usernames : (doc.owner ? [doc.owner] : ['Unassigned']);
      const queries = doc.sqlQueries || [];
      const valType = doc.validationType || doc.documentType || 'Model Validation';
      const statusEmoji = doc.status === 'Approved' ? '✅' : (doc.status === 'In Review' ? '⏳' : '📝');
      const slackStatus = doc.status === 'Approved' ? ':white_check_mark: *Approved*' : (doc.status === 'In Review' ? ':hourglass_flowing_sand: *In Review*' : ':pencil2: *Draft*');

      const notesPlain = this.htmlToPlainText(doc.notes);
      const notesMd = this.htmlToMarkdown(doc.notes);
      const hasNotes = Boolean(notesPlain);

      // 1. Slack Markdown
      const slackMd = `:page_facing_up: *[DQ Validation] ${doc.title || 'Untitled'}* (${doc.id || 'N/A'})\n` +
        `*Validation Type:* \`${valType}\` | *Status:* ${slackStatus} | *Version:* \`v${doc.version || '1.0'}\`\n` +
        `*Team:* *${doc.team || 'General'}* | *Owners:* ${usernames.map(u => `@${u}`).join(', ')}\n` +
        `*Domain:* ${doc.businessDomain || 'Data Platform'}\n\n` +
        `> *Executive Summary:*\n> ${(doc.executiveSummary || 'No executive summary provided.').replace(/\n/g, '\n> ')}\n\n` +
        `:bar_chart: *Assertion Criteria & Results:*\n` +
        `• *Expected Result:* \`${doc.expectedResult || '0 defect records'}\`\n` +
        `• *Acceptable Threshold:* \`${doc.threshold || '0'}\`\n` +
        `• *Actual Result:* \`${doc.actualResult || 'Verified PASSED'}\`\n` +
        `• *Visual Evidence:* ${doc.screenshots?.length || 0} screenshot(s) attached\n\n` +
        `:mag: *SQL Assertions (${queries.length} Queries):*\n` +
        queries.map((q, i) => `*#${i+1} ${q.title || 'Query'} (${q.dialect || 'Trino'}):*\n\`\`\`sql\n${(q.query || '').trim()}\n\`\`\``).join('\n') + '\n\n' +
        `:shield: *Remediation Protocol:*\n${doc.remediation || 'Standard runbook execution applies.'}` +
        (hasNotes ? `\n\n:memo: *Documentation Notes:*\n${notesMd}` : '');

      // 2. Microsoft Teams Markdown
      const teamsMd = `### 📑 Data Quality Validation Report: ${doc.title || 'Untitled'}\n\n` +
        `| Attribute | Details |\n` +
        `| :--- | :--- |\n` +
        `| **Document ID** | \`${doc.id || 'N/A'}\` |\n` +
        `| **Validation Type** | **${valType}** |\n` +
        `| **Approval Status** | ${statusEmoji} **${doc.status || 'Draft'}** |\n` +
        `| **Team / Tribe** | **${doc.team || 'General'}** |\n` +
        `| **Assigned Owners** | ${usernames.join(', ')} |\n` +
        `| **Domain** | ${doc.businessDomain || 'Enterprise Lakehouse'} |\n` +
        `| **Specification Version** | \`v${doc.version || '1.0'}\` |\n\n` +
        `#### 🎯 Executive Summary\n` +
        `${doc.executiveSummary || 'Data quality validation specification.'}\n\n` +
        `#### 📊 Assertion Criteria & Thresholds\n` +
        `- **Expected Result:** \`${doc.expectedResult || '0 defect records'}\`\n` +
        `- **Acceptable Threshold:** \`${doc.threshold || '0'}\`\n` +
        `- **Actual Result:** \`${doc.actualResult || 'Verified'}\`\n` +
        `- **Evidence Screenshots:** ${doc.screenshots?.length || 0} image(s) embedded in portable .dldoc & PDF\n\n` +
        `#### 💾 Verification SQL Queries\n` +
        queries.map((q, i) => `##### ${i+1}. ${q.title || 'Query'} (${q.dialect || 'Trino'})\n\`\`\`sql\n${(q.query || '').trim()}\n\`\`\``).join('\n\n') + '\n\n' +
        `#### 🛠️ Remediation Protocol\n` +
        `${doc.remediation || 'Refer to enterprise data operations runbook.'}` +
        (hasNotes ? `\n\n#### 📝 Documentation Notes\n${notesMd}` : '');

      // 3. Email / Plain Text
      const emailText = `DATA QUALITY VALIDATION SPECIFICATION\n` +
        `========================================\n` +
        `Document: ${doc.title || 'Untitled'} (${doc.id || 'N/A'})\n` +
        `Validation Type: ${valType}\n` +
        `Status: ${doc.status || 'Draft'} (Version: v${doc.version || '1.0'})\n` +
        `Team: ${doc.team || 'General'}\n` +
        `Owners: ${usernames.join(', ')}\n` +
        `Domain: ${doc.businessDomain || 'Data Platform'}\n` +
        `Date: ${new Date().toLocaleDateString()}\n\n` +
        `EXECUTIVE SUMMARY:\n` +
        `${doc.executiveSummary || 'N/A'}\n\n` +
        `EXPECTED RESULTS & THRESHOLDS:\n` +
        `- Expected Result: ${doc.expectedResult || '0 defect rows'}\n` +
        `- Defect Threshold: ${doc.threshold || '0'}\n` +
        `- Actual Result: ${doc.actualResult || 'PASSED'}\n` +
        `- Attached Screenshots: ${doc.screenshots?.length || 0}\n\n` +
        `SQL QUERIES (${queries.length}):\n` +
        queries.map((q, i) => `[Query ${i+1}] ${q.title} (${q.dialect || 'Trino'})\n${q.query}\n`).join('\n') + '\n\n' +
        `REMEDIATION PROTOCOL:\n` +
        `${doc.remediation || 'N/A'}\n` +
        (hasNotes ? `\nDOCUMENTATION NOTES:\n${notesPlain}\n` : '');

      const modalHtml = `
        <div>
          <!-- Subtabs for formats -->
          <div style="display: flex; gap: 8px; border-bottom: 2px solid var(--surface-border); margin-bottom: 16px; padding-bottom: 8px;">
            <button class="btn btn-primary btn-sm btn-subtab-format active" data-fmt="slack">💬 Slack Markdown</button>
            <button class="btn btn-outline btn-sm btn-subtab-format" data-fmt="teams">👥 Microsoft Teams</button>
            <button class="btn btn-outline btn-sm btn-subtab-format" data-fmt="email">✉️ Email / Plain Text</button>
          </div>

          <!-- Format 1: Slack -->
          <div id="box-share-slack" class="share-fmt-box">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <span style="font-size: 12px; font-weight: 600; color: var(--text-muted);">Formatted with Slack mrkdwn bolding, blockquotes, code fences, and emojis:</span>
              <button class="btn btn-primary btn-sm" id="btn-copy-slack">📋 Copy Slack Markdown</button>
            </div>
            <pre class="markdown-preview-box" id="pre-share-slack">${this.escapeHtml(slackMd)}</pre>
          </div>

          <!-- Format 2: Teams -->
          <div id="box-share-teams" class="share-fmt-box" style="display: none;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <span style="font-size: 12px; font-weight: 600; color: var(--text-muted);">Formatted with Microsoft Teams tables, headers, and bullet structures:</span>
              <button class="btn btn-primary btn-sm" id="btn-copy-teams">📋 Copy Teams Markdown</button>
            </div>
            <pre class="markdown-preview-box" id="pre-share-teams">${this.escapeHtml(teamsMd)}</pre>
          </div>

          <!-- Format 3: Email -->
          <div id="box-share-email" class="share-fmt-box" style="display: none;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
              <span style="font-size: 12px; font-weight: 600; color: var(--text-muted);">Clean ASCII text layout ready for email bodies:</span>
              <button class="btn btn-primary btn-sm" id="btn-copy-email">📋 Copy Email Text</button>
            </div>
            <pre class="markdown-preview-box" id="pre-share-email">${this.escapeHtml(emailText)}</pre>
          </div>
        </div>
      `;

      this.openModal('💬 Share & Export Formatted Report', modalHtml, [
        { label: 'Close', className: 'btn-outline', onClick: () => this.closeModal() }
      ]);

      // Wire Tab toggling
      const modalEl = document.getElementById('modal-body-content');
      if (modalEl) {
        modalEl.querySelectorAll('.btn-subtab-format').forEach(btn => {
          btn.onclick = () => {
            modalEl.querySelectorAll('.btn-subtab-format').forEach(b => {
              b.classList.remove('btn-primary', 'active');
              b.classList.add('btn-outline');
            });
            btn.classList.remove('btn-outline');
            btn.classList.add('btn-primary', 'active');

            const fmt = btn.dataset.fmt;
            modalEl.querySelectorAll('.share-fmt-box').forEach(b => b.style.display = 'none');
            const target = modalEl.querySelector('#box-share-' + fmt);
            if (target) target.style.display = 'block';
          };
        });

        // Copy buttons
        modalEl.querySelector('#btn-copy-slack').onclick = () => {
          navigator.clipboard.writeText(slackMd).then(() => this.showToast('Slack Markdown copied to clipboard!', 'success'));
        };
        modalEl.querySelector('#btn-copy-teams').onclick = () => {
          navigator.clipboard.writeText(teamsMd).then(() => this.showToast('Microsoft Teams Markdown copied to clipboard!', 'success'));
        };
        modalEl.querySelector('#btn-copy-email').onclick = () => {
          navigator.clipboard.writeText(emailText).then(() => this.showToast('Email text copied to clipboard!', 'success'));
        };
      }
    },

    // ====================================================================
    // BATCH EXPORT & IMPORT PROJECT PACKAGER
    // ====================================================================

    exportBatchWorkspacePack() {
      const allUsersMap = this.getAllUserStatistics();
      const allTeams = this.getAllTeams();
      const pdfBranding = (this.config && this.config.pdfBranding) ? this.config.pdfBranding : null;

      const pack = {
        format: "DQD_WORKSPACE_PACKAGE",
        version: "3.0",
        exportedAt: new Date().toISOString(),
        metadata: {
          totalDocuments: (this.documents || []).length,
          totalProjects: (this.projects || []).length,
          totalSqlAssertions: (this.sqlAssertions || []).length,
          totalTemplates: (this.templates || []).length,
          totalBreakdowns: (this.breakdowns || []).length,
          hasPdfBranding: Boolean(pdfBranding),
          teams: allTeams,
          usernames: Object.keys(allUsersMap)
        },
        documents: this.documents || [],
        projects: this.projects || [],
        sqlAssertions: this.sqlAssertions || [],
        templates: this.templates || [],
        breakdowns: this.breakdowns || [],
        pdfBranding,
        vocabulary: this.vocabulary || null
      };

      const filename = `DQD-WORKSPACE-PACK-${new Date().toISOString().slice(0, 10)}.dqpack`;
      const blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' });
      this.downloadBlob(blob, filename);
      this.showToast(`Exported workspace pack v3.0: ${pack.documents.length} docs, ${pack.projects.length} projects, ${pack.sqlAssertions.length} SQL queries, ${pack.templates.length} templates`, 'success');
    },

    handleBatchPackImportFile(file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const pack = JSON.parse(e.target.result);
          if (!pack || (!Array.isArray(pack.documents) && !Array.isArray(pack.projects) && !Array.isArray(pack.sqlAssertions) && !Array.isArray(pack.templates))) {
            throw new Error('Invalid workspace package format. Must contain documents, projects, sqlAssertions, or templates.');
          }

          const docCount = Array.isArray(pack.documents) ? pack.documents.length : 0;
          const projCount = Array.isArray(pack.projects) ? pack.projects.length : 0;
          const sqlCount = Array.isArray(pack.sqlAssertions) ? pack.sqlAssertions.length : 0;
          const tplCount = Array.isArray(pack.templates) ? pack.templates.length : 0;
          const extras = [];
          if (pack.pdfBranding) extras.push('PDF Branding');
          if (pack.vocabulary) extras.push('Vocabulary');

          const modalHtml = `
            <div>
              <div style="font-size: 14px; margin-bottom: 12px;">
                Found valid <strong>DQD Workspace Package (v${this.escapeHtml(pack.version || '2.0')})</strong> containing:
              </div>
              <div class="grid-cols-4" style="margin-bottom: 14px; gap: 10px;">
                <div style="background: var(--surface-alt); padding: 10px; border-radius: 6px; text-align: center;">
                  <div style="font-size: 19px; font-weight: 700; color: var(--primary-color);">${docCount}</div>
                  <div style="font-size: 11px; color: var(--text-muted);">Documents</div>
                </div>
                <div style="background: var(--surface-alt); padding: 10px; border-radius: 6px; text-align: center;">
                  <div style="font-size: 19px; font-weight: 700; color: var(--status-passed);">${projCount}</div>
                  <div style="font-size: 11px; color: var(--text-muted);">Projects</div>
                </div>
                <div style="background: var(--surface-alt); padding: 10px; border-radius: 6px; text-align: center;">
                  <div style="font-size: 19px; font-weight: 700; color: #0284c7;">${sqlCount}</div>
                  <div style="font-size: 11px; color: var(--text-muted);">SQL Library</div>
                </div>
                <div style="background: var(--surface-alt); padding: 10px; border-radius: 6px; text-align: center;">
                  <div style="font-size: 19px; font-weight: 700; color: #d97706;">${tplCount}</div>
                  <div style="font-size: 11px; color: var(--text-muted);">Templates</div>
                </div>
              </div>
              ${extras.length > 0 ? `<div style="margin-bottom:14px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12px;color:var(--text-muted);">Also includes: ${extras.map(x => `<span class="badge badge-info">${this.escapeHtml(x)}</span>`).join('')}</div>` : ''}
              <div style="font-size: 13px; font-weight: 600; margin-bottom: 8px;">Select Import Mode:</div>
              <div style="display: flex; flex-direction: column; gap: 8px;">
                <label style="display: flex; align-items: flex-start; gap: 10px; cursor: pointer;">
                  <input type="radio" name="pack-import-mode" value="merge" checked style="margin-top: 3px;">
                  <div>
                    <strong>Merge with Current Workspace (Recommended)</strong>
                    <div style="font-size: 11px; color: var(--text-muted);">Adds new items and updates matching IDs without deleting existing workspace records.</div>
                  </div>
                </label>
                <label style="display: flex; align-items: flex-start; gap: 10px; cursor: pointer;">
                  <input type="radio" name="pack-import-mode" value="replace" style="margin-top: 3px;">
                  <div>
                    <strong>Replace Workspace Entirely</strong>
                    <div style="font-size: 11px; color: #ef4444;">Deletes current documents, projects, SQL Library, templates, and breakdowns, replacing them with this package.</div>
                  </div>
                </label>
              </div>
            </div>
          `;

          this.openModal('📦 Import Workspace Batch Package', modalHtml, [
            {
              label: 'Proceed with Import',
              className: 'btn-primary',
              onClick: async () => {
                const mode = document.querySelector('input[name="pack-import-mode"]:checked')?.value || 'merge';
                this.closeModal();

                if (mode === 'replace') {
                  for (const [store, key] of [
                    ['documents', 'documents'],
                    ['projects', 'projects'],
                    ['sql_assertions', 'sqlAssertions'],
                    ['templates', 'templates'],
                    ['breakdowns', 'breakdowns']
                  ]) {
                    await this.dbClear(store);
                    this[key] = [];
                  }
                }

                const mergeArr = async (store, arr, key) => {
                  if (!Array.isArray(arr)) return;
                  if (!Array.isArray(this[key])) this[key] = [];
                  for (const item of arr) {
                    await this.dbPut(store, item);
                    const idx = this[key].findIndex(x => x.id === item.id);
                    if (idx >= 0) this[key][idx] = item;
                    else this[key].push(item);
                  }
                };

                await mergeArr('documents', pack.documents, 'documents');
                if (Array.isArray(pack.documents)) pack.documents.forEach(doc => this.learnUniqueValuesFromDoc?.(doc));
                await mergeArr('projects', pack.projects, 'projects');
                await mergeArr('sql_assertions', pack.sqlAssertions, 'sqlAssertions');
                await mergeArr('templates', pack.templates, 'templates');
                await mergeArr('breakdowns', pack.breakdowns, 'breakdowns');
                if (Array.isArray(pack.rules)) await mergeArr('rules', pack.rules, 'rules');

                if (pack.vocabulary && typeof pack.vocabulary === 'object') {
                  this.vocabulary = this.vocabulary || {};
                  Object.entries(pack.vocabulary).forEach(([cat, vals]) => {
                    if (!Array.isArray(vals)) return;
                    const existing = new Set(Array.isArray(this.vocabulary[cat]) ? this.vocabulary[cat] : []);
                    vals.forEach(v => { if (v) existing.add(v); });
                    this.vocabulary[cat] = Array.from(existing);
                  });
                  this.saveVocabulary?.();
                }

                if (pack.pdfBranding && typeof pack.pdfBranding === 'object') {
                  if (typeof this.savePdfBrandingConfig === 'function') {
                    this.savePdfBrandingConfig(pack.pdfBranding, { silent: true });
                  } else {
                    this.config = this.config || {};
                    this.config.pdfBranding = pack.pdfBranding;
                    localStorage.setItem('DQD_CONFIG_OVERRIDE', JSON.stringify(this.config));
                  }
                }

                this.renderDatalists();
                this.updateSidebarBadges();
                if (this.currentView === 'documents') this.updateDocumentsTable();
                else if (this.currentView === 'projects' || this.currentView === 'dashboard' || this.currentView === 'scorecards' || this.currentView === 'action-tracker') {
                  this.navigateTo(this.currentView);
                }
                this.showToast(`Imported package (${docCount} docs, ${projCount} projects, ${sqlCount} SQL, ${tplCount} templates)!`, 'success');
              }
            },
            { label: 'Cancel', className: 'btn-outline', onClick: () => this.closeModal() }
          ]);
        } catch (err) {
          console.error('Batch import error:', err);
          this.showToast('Failed to import package: ' + err.message, 'error');
        }
      };
      reader.readAsText(file);
    },

    // ====================================================================
    // TRINO SQL BEAUTIFIER & SYNTAX HIGHLIGHTING
    // ====================================================================

    beautifyTrinoSql(sql) {
      if (!sql) return '';
      const keywords = [
        'SELECT', 'DISTINCT', 'FROM', 'WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 
        'LIMIT', 'JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'FULL OUTER JOIN',
        'CROSS JOIN', 'ON', 'WITH', 'AS', 'UNION ALL', 'UNION', 'INTERSECT', 'EXCEPT',
        'INSERT INTO', 'CREATE TABLE', 'DROP TABLE', 'ALTER TABLE', 'VALUES',
        'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'AND', 'OR', 'NOT', 'IN', 'EXISTS',
        'BETWEEN', 'LIKE', 'ILIKE', 'IS NULL', 'IS NOT NULL', 'OVER', 'PARTITION BY',
        'ROWS BETWEEN', 'UNBOUNDED PRECEDING', 'CURRENT ROW', 'COALESCE', 'NULLIF',
        'TRY_CAST', 'CAST', 'DATE_TRUNC', 'DATE_DIFF', 'CURRENT_DATE', 'CURRENT_TIMESTAMP'
      ];

      let formatted = sql.trim();
      keywords.sort((a, b) => b.length - a.length).forEach(kw => {
        const regex = new RegExp('\\b' + kw.replace(/ /g, '\\s+') + '\\b', 'gi');
        formatted = formatted.replace(regex, kw);
      });
      return formatted;
    },

    highlightTrinoSql(sql) {
      if (!sql) return '<span style="color: #64748B;">-- Empty query</span>';
      let html = this.escapeHtml(sql);

      // Comments
      html = html.replace(/(--.*$)/gm, '<span class="sql-comment">$1</span>');

      // Strings
      html = html.replace(/('(?:''|[^'\\]|\\.)*')/g, '<span class="sql-str">$1</span>');

      // Numbers
      html = html.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="sql-num">$1</span>');

      // Functions
      const funcs = ['COUNT', 'COUNT_IF', 'SUM', 'AVG', 'MIN', 'MAX', 'COALESCE', 'NULLIF', 'TRY_CAST', 'CAST', 'DATE_TRUNC', 'DATE_DIFF', 'APPROX_PERCENTILE', 'APPROX_DISTINCT', 'ARRAY_AGG', 'CARDINALITY', 'ELEMENT_AT', 'SPLIT', 'CONCAT', 'LOWER', 'UPPER', 'TRIM', 'ROUND', 'ABS'];
      funcs.forEach(fn => {
        const reg = new RegExp('\\b(' + fn + ')(?=\\s*\\()', 'gi');
        html = html.replace(reg, '<span class="sql-func">$1</span>');
      });

      // Keywords
      const kws = ['SELECT', 'DISTINCT', 'FROM', 'WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'FULL OUTER JOIN', 'CROSS JOIN', 'ON', 'WITH', 'AS', 'UNION ALL', 'UNION', 'INTERSECT', 'EXCEPT', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'AND', 'OR', 'NOT', 'IN', 'EXISTS', 'BETWEEN', 'LIKE', 'ILIKE', 'IS NULL', 'IS NOT NULL', 'OVER', 'PARTITION BY', 'TRUE', 'FALSE', 'NULL'];
      kws.sort((a,b) => b.length - a.length).forEach(kw => {
        const reg = new RegExp('\\b(' + kw.replace(/ /g, '\\s+') + ')\\b', 'gi');
        html = html.replace(reg, '<span class="sql-kw">$1</span>');
      });

      return html;
    },

    generateDldocOnly(doc) {
      if (!doc) doc = this.currentDoc;
      if (!doc) return;
      this.syncDocFromForm();
      this.exportDocumentDataFile(doc);
      this.showToast(`Generated portable .dldoc file (only)`, 'success');
    },

    generateDocumentDualFiles(doc) {
      if (!doc) doc = this.currentDoc;
      if (!doc) return;
      this.syncDocFromForm();

      // 1. Generate & Download PDF
      this.generatePdfReport(doc);

      // 2. Generate & Download portable .dldoc interchange file
      this.exportDocumentDataFile(doc);

      this.showToast(`Generated 2 files: PDF Report & Portable .dldoc file (with all screenshots)`, 'success');
    },

    exportDocumentDataFile(doc) {
      if (!doc) doc = this.currentDoc;
      if (!doc) return;
      this.syncDocFromForm();
      const cleanDoc = JSON.parse(JSON.stringify(doc));
      cleanDoc.teamProfile = cleanDoc.teamProfile || this.getActiveProfileKey() || 'data_quality';
      cleanDoc.teamAttributes = cleanDoc.teamAttributes || {};
      // Ensure author userInfo is attached (from doc or workspace fallback)
      const uInfo = this.getUserInfo(cleanDoc);
      cleanDoc.userInfo = uInfo;
      cleanDoc.username = uInfo.username;
      cleanDoc.useremail = uInfo.useremail;
      cleanDoc.userphone = uInfo.userphone;

      const payload = {
        _format: "DQD_DOCUMENT_INTERCHANGE",
        _version: "2.0",
        exportedAt: new Date().toISOString(),
        document: cleanDoc
      };
      const jsonStr = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const filename = `DQD-${cleanDoc.id || 'doc'}-${new Date().toISOString().slice(0, 10)}.dldoc`;
      this.downloadBlob(blob, filename);
    },

    importDocumentDataFile(file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const raw = e.target.result;
          let parsed;
          try {
            parsed = JSON.parse(raw);
          } catch (jsonErr) {
            throw new Error('File is not valid JSON. Please verify the file contents.');
          }

          if (!parsed || typeof parsed !== 'object') {
            throw new Error('Invalid format: File content must be a JSON object or array.');
          }

          // Handle array of documents, workspace package, or single document
          let rawDocs = [];
          if (Array.isArray(parsed)) {
            rawDocs = parsed;
          } else if (Array.isArray(parsed.documents)) {
            rawDocs = parsed.documents;
          } else if (parsed.document && typeof parsed.document === 'object') {
            rawDocs = [parsed.document];
          } else if (parsed.doc && typeof parsed.doc === 'object') {
            rawDocs = [parsed.doc];
          } else if (parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data)) {
            rawDocs = [parsed.data];
          } else {
            rawDocs = [parsed];
          }

          if (rawDocs.length === 0) {
            throw new Error('No document records found in imported file.');
          }

          const importedDocs = [];

          for (let i = 0; i < rawDocs.length; i++) {
            const item = rawDocs[i];
            if (!item || typeof item !== 'object') continue;

            const doc = JSON.parse(JSON.stringify(item));

            // Normalize Title (support title, name, documentTitle, doc_title, label, or filename)
            doc.title = (doc.title || doc.name || doc.documentTitle || doc.doc_title || doc.document_title || doc.label || doc.validationType || file.name.replace(/\.[^.]+$/, '').replace(/[_-]/g, ' ') || `Imported Document ${i + 1}`).trim();

            // Normalize ID (support id, doc_id, document_id, or auto-generate)
            if (!doc.id || !String(doc.id).trim()) {
              doc.id = 'DOC-' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 9000);
            } else {
              doc.id = String(doc.id).trim();
            }

            // Normalization & Defaults
            if (!doc.version) doc.version = '1.0';
            if (!doc.status) doc.status = 'Draft';
            if (!doc.teamProfile) doc.teamProfile = this.getActiveProfileKey() || 'data_quality';
            if (!doc.teamAttributes || typeof doc.teamAttributes !== 'object') doc.teamAttributes = {};
            if (!doc.validationType) doc.validationType = doc.documentType || 'Model Validation';
            if (!doc.team) doc.team = '';
            if (!doc.businessDomain) doc.businessDomain = doc.domain || '';
            if (!doc.executiveSummary) doc.executiveSummary = doc.description || '';
            if (!doc.businessObjective) doc.businessObjective = '';

            // User attribution
            if (!Array.isArray(doc.usernames)) doc.usernames = doc.owner ? [doc.owner] : [];
            if (!doc.owner && doc.usernames.length > 0) doc.owner = doc.usernames[0];

            // Author contact information (username, useremail, userphone)
            if (doc.userInfo && typeof doc.userInfo === 'object') {
              doc.userInfo = {
                username: doc.userInfo.username || doc.username || null,
                useremail: doc.userInfo.useremail || doc.useremail || null,
                userphone: doc.userInfo.userphone || doc.userphone || null
              };
            } else if (doc.username || doc.useremail || doc.userphone) {
              doc.userInfo = {
                username: doc.username || null,
                useremail: doc.useremail || null,
                userphone: doc.userphone || null
              };
            }

            // Sub-collections
            if (!Array.isArray(doc.dynamicInputs)) doc.dynamicInputs = [];
            if (!Array.isArray(doc.validatedModels)) doc.validatedModels = [];
            if (!Array.isArray(doc.validatedTables)) doc.validatedTables = [];
            if (!Array.isArray(doc.screenshots)) doc.screenshots = [];
            if (!Array.isArray(doc.rules)) doc.rules = [];
            if (!Array.isArray(doc.executions)) doc.executions = [];
            if (!Array.isArray(doc.issues)) doc.issues = [];
            if (!Array.isArray(doc.approvals)) doc.approvals = [];
            if (!Array.isArray(doc.versionHistory)) {
              doc.versionHistory = [
                { version: doc.version, createdAt: new Date().toISOString(), author: doc.owner || '', summary: 'Imported Document' }
              ];
            } else {
              // Sanitize legacy 'Author' in versionHistory
              doc.versionHistory.forEach(v => {
                if (v && v.author && String(v.author).trim().toLowerCase() === 'author') {
                  v.author = doc.owner || (doc.usernames && doc.usernames[0]) || '';
                }
              });
            }

            // SQL Queries
            if (!Array.isArray(doc.sqlQueries) || doc.sqlQueries.length === 0) {
              if (doc.sqlQuery && String(doc.sqlQuery).trim()) {
                doc.sqlQueries = [{
                  id: 'Q-1',
                  title: doc.sqlQueryTitle || 'Primary Validation Query',
                  dialect: doc.sqlDialect || 'Trino',
                  query: doc.sqlQuery,
                  notes: doc.sqlNotes || ''
                }];
              } else {
                doc.sqlQueries = [{
                  id: 'Q-1',
                  title: 'Primary Validation Query',
                  dialect: doc.sqlDialect || 'Trino',
                  query: '',
                  notes: ''
                }];
              }
            }

            // Timestamps
            doc.createdAt = doc.createdAt || new Date().toISOString();
            doc.updatedAt = new Date().toISOString();

            // Save to IndexedDB
            await this.dbPut('documents', doc);

            // Sync issues if present
            if (Array.isArray(doc.issues) && doc.issues.length > 0) {
              for (const iss of doc.issues) {
                if (iss && iss.id) {
                  await this.dbPut('issues', iss);
                  if (!this.issues.some(i => i.id === iss.id)) {
                    this.issues.unshift(iss);
                  }
                }
              }
            }

            // Sync executions if present
            if (Array.isArray(doc.executions) && doc.executions.length > 0) {
              for (const ex of doc.executions) {
                if (ex && ex.id) {
                  await this.dbPut('executions', ex);
                  if (!this.executions.some(e => e.id === ex.id)) {
                    this.executions.unshift(ex);
                  }
                }
              }
            }

            // Update in-memory documents list
            const existingIdx = this.documents.findIndex(d => d.id === doc.id);
            if (existingIdx >= 0) {
              this.documents[existingIdx] = doc;
            } else {
              this.documents.unshift(doc);
            }

            importedDocs.push(doc);
          }

          this.updateSidebarBadges();

          // Reset the file input so selecting the same file again triggers change event
          const fileInput = document.getElementById('input-quick-import-file');
          if (fileInput) fileInput.value = '';

          if (importedDocs.length === 1) {
            const singleDoc = importedDocs[0];
            this.currentDoc = JSON.parse(JSON.stringify(singleDoc));
            this.currentDoc._originalId = singleDoc.id;
            this.currentEditorTab = 'tab-meta';
            this.navigateTo('editor');
            this.showToast(`Document "${singleDoc.title}" (${singleDoc.id}) imported successfully`, 'success');
          } else {
            this.showToast(`Successfully imported ${importedDocs.length} documents`, 'success');
          }
        } catch (err) {
          this.showToast('Import failed: ' + (err.message || 'Invalid file format'), 'error');
        }
      };
      reader.readAsText(file);
    },

    // ====================================================================
    // 21. PDF EXPORT (EXECUTIVE & TECHNICAL ENTERPRISE LAYOUT)
    // ====================================================================

    // generatePdfReport() is provided by pdf-report.js

    // ====================================================================
    // 22. MODAL & TOAST UTILITIES
    // ====================================================================

    openModal(title, contentHtml, buttons = [], options = {}) {
      const dialog = document.getElementById('modal-dialog-box');
      if (dialog) {
        dialog.classList.remove('modal-lg', 'modal-xl');
        if (options && options.size) {
          dialog.classList.add(`modal-${options.size}`);
        }
      }
      document.getElementById('modal-title-text').textContent = title;
      document.getElementById('modal-body-content').innerHTML = contentHtml;

      const footer = document.getElementById('modal-footer-actions');
      footer.innerHTML = '';

      buttons.forEach(btn => {
        const b = document.createElement('button');
        b.className = `btn ${btn.class || btn.className || 'btn-outline'} btn-sm`;
        if (btn.id) b.id = btn.id;
        b.textContent = btn.label;
        const handler = btn.action || btn.onClick;
        if (typeof handler === 'function') b.onclick = handler;
        footer.appendChild(b);
      });

      document.getElementById('app-modal').classList.add('active');
    },

    closeModal() {
      const modal = document.getElementById('app-modal');
      if (modal) modal.classList.remove('active');
      const dialog = document.getElementById('modal-dialog-box');
      if (dialog) dialog.classList.remove('modal-lg', 'modal-xl');
    },

    showToast(message, type = 'info') {
      const container = document.getElementById('toast-container');
      const toast = document.createElement('div');
      toast.className = `toast toast-${type}`;
      const icon = type === 'success' ? '✅' : type === 'error' ? '❌' : type === 'warning' ? '⚠️' : 'ℹ️';
      toast.innerHTML = `<span>${icon}</span> <span>${this.escapeHtml(message)}</span>`;
      container.appendChild(toast);

      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => toast.remove(), 250);
      }, 3500);
    },

    // Helper syntax highlighter for SQL display (single-pass tokenizer — never mangles entities)
    highlightSql(sql) {
      if (!sql) return '';
      const esc = (s) => this.escapeHtml(s);
      const tokenRe = /(--[^\n\r]*|\/\*[\s\S]*?\*\/)|('(?:''|[^'])*')|\b(\d+(?:\.\d+)?)\b|\b(SELECT|DISTINCT|FROM|WHERE|AND|OR|NOT|GROUP\s+BY|HAVING|ORDER\s+BY|LIMIT|JOIN|LEFT\s+JOIN|RIGHT\s+JOIN|INNER\s+JOIN|FULL\s+OUTER\s+JOIN|FULL\s+JOIN|CROSS\s+JOIN|ON|AS|WITH|UNION\s+ALL|UNION|INTERSECT|EXCEPT|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|VIEW|CASE|WHEN|THEN|ELSE|END|IN|EXISTS|BETWEEN|IS|NULL|LIKE|ILIKE|RLIKE|TRUE|FALSE|INTERVAL|COALESCE|NULLIF|CAST|TRY_CAST|DATE_TRUNC|DATE_DIFF|CURRENT_DATE|CURRENT_TIMESTAMP|COUNT|SUM|AVG|MIN|MAX|TRIM|LOWER|UPPER|ROUND|ABS)\b/gi;
      let out = '';
      let last = 0;
      let m;
      while ((m = tokenRe.exec(sql)) !== null) {
        if (m.index > last) out += esc(sql.slice(last, m.index));
        if (m[1]) out += `<span class="sql-token-comment">${esc(m[1])}</span>`;
        else if (m[2]) out += `<span class="sql-token-string">${esc(m[2])}</span>`;
        else if (m[3]) out += `<span class="sql-token-number">${esc(m[3])}</span>`;
        else if (m[4]) out += `<span class="sql-token-keyword">${esc(m[4])}</span>`;
        last = tokenRe.lastIndex;
      }
      if (last < sql.length) out += esc(sql.slice(last));
      return out;
    },

    getStatusBadge(status) {
      switch (status) {
        case 'Approved':
        case 'PASSED':
          return `<span class="badge badge-passed">${status}</span>`;
        case 'FAILED':
        case 'Rejected':
          return `<span class="badge badge-failed">${status}</span>`;
        case 'WARNING':
        case 'Changes Requested':
          return `<span class="badge badge-warning">${status}</span>`;
        case 'In Review':
          return `<span class="badge badge-info">${status}</span>`;
        case 'Archived':
          return `<span class="badge badge-status-archived">${status}</span>`;
        default:
          return `<span class="badge badge-status-draft">${status || 'Draft'}</span>`;
      }
    },

    getSeverityBadge(sev) {
      switch (sev) {
        case 'Critical': return `<span class="badge badge-critical">Critical</span>`;
        case 'High': return `<span class="badge badge-high">High</span>`;
        case 'Medium': return `<span class="badge badge-medium">Medium</span>`;
        case 'Low': return `<span class="badge badge-low">Low</span>`;
        default: return `<span class="badge badge-info">${sev || 'Info'}</span>`;
      }
    },

    escapeHtml(str) {
      if (!str) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    },

    downloadJson(obj, filename) {
      const json = JSON.stringify(obj, null, 2);
      this.downloadBlob(new Blob([json], { type: 'application/json' }), filename);
    },

    downloadBlob(blob, filename) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 100);
    }
  };

  // Expose to window and run on DOMContentLoaded
  window.DQD_App = DQD;
  document.addEventListener('DOMContentLoaded', () => DQD.init());

})();
