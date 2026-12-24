/**
 * DATA WORKSPACE DOCUMENTER - PRO STUDIO FEATURES
 * 100% Offline extensions adding:
 *   #1 Interactive Table Lineage & Dependency Graph (SVG + jsPDF vector)
 *   #2 SQL Table & Column Auto-Extractor (SQL -> Data Sources Sync)
 *   #3 SQL Formatter, Diff & Dialect Linter
 *   #4 Visual Timeline / Gantt Roadmap View for Breakdowns (HTML + jsPDF vector)
 *   #5 Global Cross-Document Table Impact Search
 *   #6 Live Split-Screen Document / PDF Preview Mode
 *   #8 Custom Reusable Document & Section Templates
 *   #9 Smart Export Pack (Notion Markdown, Confluence Wiki, Word .docx, Printable HTML)
 *
 * Extends window.DQD_App via Object.assign (loaded after workspace-enhancements.js).
 */

(function () {
  'use strict';

  const SQL_STOP_WORDS = new Set([
    'select', 'from', 'where', 'join', 'inner', 'left', 'right', 'full', 'outer', 'cross',
    'on', 'using', 'group', 'order', 'having', 'limit', 'offset', 'union', 'all', 'distinct',
    'lateral', 'unnest', 'values', 'dual', 'as', 'and', 'or', 'not', 'null', 'is', 'in',
    'case', 'when', 'then', 'else', 'end', 'with', 'recursive', 'into', 'table', 'view',
    'replace', 'temp', 'temporary', 'if', 'exists', 'only', 'set', 'qualify', 'window',
    'fetch', 'first', 'rows', 'row', 'except', 'intersect'
  ]);

  const SQL_KEYWORDS_UPPER = [
    'SELECT', 'DISTINCT', 'FROM', 'WHERE', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'OUTER', 'CROSS',
    'JOIN', 'ON', 'USING', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET', 'QUALIFY',
    'UNION ALL', 'UNION', 'EXCEPT', 'INTERSECT', 'WITH', 'AS', 'CASE', 'WHEN', 'THEN', 'ELSE',
    'END', 'AND', 'OR', 'NOT', 'IS', 'NULL', 'IN', 'EXISTS', 'BETWEEN', 'LIKE', 'ILIKE',
    'INSERT INTO', 'CREATE OR REPLACE TABLE', 'CREATE TABLE', 'CREATE OR REPLACE VIEW',
    'CREATE VIEW', 'MERGE INTO', 'UPDATE', 'DELETE FROM', 'SET', 'VALUES', 'ASC', 'DESC',
    'CAST', 'TRY_CAST', 'SAFE_CAST', 'COALESCE', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX',
    'OVER', 'PARTITION BY', 'ROW_NUMBER', 'RANK', 'DENSE_RANK', 'LAG', 'LEAD'
  ];

  const PALETTE_COLORS = ['#5B5CE6', '#10B981', '#0EA5E9', '#F59E0B', '#EC4899', '#8B5CF6', '#14B8A6', '#EF4444'];

  function xmlEscape(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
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

  function cleanIdentifierToken(raw) {
    return String(raw || '')
      .replace(/[`"[\]]/g, '')
      .replace(/[,;()]+$/g, '')
      .trim();
  }

  function stripSqlCommentsAndStrings(sql) {
    let out = String(sql || '');
    out = out.replace(/\/\*[\s\S]*?\*\//g, ' ');
    out = out.replace(/--[^\n]*/g, ' ');
    out = out.replace(/'(?:''|[^'])*'/g, "''");
    return out;
  }

  function formatEntryPath(entry) {
    if (!entry) return '';
    return [entry.catalog, entry.schema, entry.table]
      .map(v => String(v || '').trim())
      .filter(Boolean)
      .join('.');
  }

  function triggerDownloadBlob(blob, filename) {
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

  function toCrc32Table() {
    if (toCrc32Table._tbl) return toCrc32Table._tbl;
    const tbl = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      tbl[i] = c >>> 0;
    }
    toCrc32Table._tbl = tbl;
    return tbl;
  }

  function crc32Bytes(bytes) {
    const tbl = toCrc32Table();
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc = tbl[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function buildZipArchive(files) {
    const encoder = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    files.forEach(file => {
      const nameBytes = encoder.encode(file.name);
      const dataBytes = (file.data instanceof Uint8Array) ? file.data : encoder.encode(String(file.data || ''));
      const crc = crc32Bytes(dataBytes);

      const localHeader = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(localHeader.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0x5421, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, dataBytes.length, true);
      lv.setUint32(22, dataBytes.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);

      localParts.push(localHeader, dataBytes);

      const centralHeader = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(centralHeader.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0x5421, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, dataBytes.length, true);
      cv.setUint32(24, dataBytes.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      centralHeader.set(nameBytes, 46);

      centralParts.push(centralHeader);
      offset += localHeader.length + dataBytes.length;
    });

    const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const totalLen = offset + centralSize + eocd.length;
    const result = new Uint8Array(totalLen);
    let pos = 0;
    for (const part of localParts) { result.set(part, pos); pos += part.length; }
    for (const part of centralParts) { result.set(part, pos); pos += part.length; }
    result.set(eocd, pos);
    return result.buffer;
  }

  function colorForKey(key) {
    const s = String(key || 'default');
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return PALETTE_COLORS[h % PALETTE_COLORS.length];
  }

  const ProStudioFeatures = {

    // ====================================================================
    // FEATURE #2: SQL TABLE & COLUMN AUTO-EXTRACTOR
    // ====================================================================

    extractTablesAndColumnsFromSql(sql) {
      const cleaned = stripSqlCommentsAndStrings(sql);
      if (!cleaned.trim()) return { sources: [], targets: [], tables: [], columns: [] };

      const cteNames = new Set();
      const cteHeadRe = /\bwith\s+(?:recursive\s+)?([`"\[\]a-zA-Z0-9_]+)\s+as\s*\(/gi;
      let m;
      while ((m = cteHeadRe.exec(cleaned)) !== null) {
        const name = cleanIdentifierToken(m[1]).toLowerCase();
        if (name && !SQL_STOP_WORDS.has(name)) cteNames.add(name);
      }
      const cteNextRe = /\)\s*,\s*([`"\[\]a-zA-Z0-9_]+)\s+as\s*\(/gi;
      while ((m = cteNextRe.exec(cleaned)) !== null) {
        const name = cleanIdentifierToken(m[1]).toLowerCase();
        if (name && !SQL_STOP_WORDS.has(name)) cteNames.add(name);
      }

      const sources = [];
      const targets = [];
      const seenSrc = new Set();
      const seenTgt = new Set();

      const addTable = (rawTok, isTarget) => {
        const tok = cleanIdentifierToken(rawTok);
        if (!tok || tok.length < 2) return;
        if (/^[0-9]+$/.test(tok)) return;
        const lower = tok.toLowerCase();
        if (SQL_STOP_WORDS.has(lower) || cteNames.has(lower)) return;
        if (!/^[a-zA-Z_][a-zA-Z0-9_.$]*$/.test(tok)) return;
        const set = isTarget ? seenTgt : seenSrc;
        const arr = isTarget ? targets : sources;
        if (!set.has(lower)) {
          set.add(lower);
          arr.push(tok);
        }
      };

      const identPat = '([`"[\\]a-zA-Z0-9_.$]+)';
      const targetRegexes = [
        new RegExp(`\\binsert\\s+(?:overwrite\\s+|into\\s+)(?:table\\s+)?${identPat}`, 'gi'),
        new RegExp(`\\bcreate\\s+(?:or\\s+replace\\s+)?(?:temp(?:orary)?\\s+)?(?:external\\s+)?(?:table|view)\\s+(?:if\\s+not\\s+exists\\s+)?${identPat}`, 'gi'),
        new RegExp(`\\bmerge\\s+into\\s+${identPat}`, 'gi'),
        new RegExp(`\\bupdate\\s+${identPat}`, 'gi')
      ];
      targetRegexes.forEach(re => {
        while ((m = re.exec(cleaned)) !== null) {
          addTable(m[1], true);
        }
      });

      const sourceRegexes = [
        new RegExp(`\\bfrom\\s+(?!\\()${identPat}`, 'gi'),
        new RegExp(`\\bjoin\\s+(?!\\()${identPat}`, 'gi')
      ];
      sourceRegexes.forEach(re => {
        while ((m = re.exec(cleaned)) !== null) {
          const candidate = cleanIdentifierToken(m[1]);
          if (seenTgt.has(candidate.toLowerCase())) continue;
          addTable(candidate, false);
        }
      });

      // All unique tables in order (sources + targets)
      const allMap = new Map();
      sources.forEach(t => allMap.set(t.toLowerCase(), t));
      targets.forEach(t => { if (!allMap.has(t.toLowerCase())) allMap.set(t.toLowerCase(), t); });

      // Extract SELECT projection column names (best effort, up to 20)
      const columns = [];
      const seenCol = new Set();
      const selectMatch = cleaned.match(/\bselect\s+(?:distinct\s+)?([\s\S]*?)\bfrom\b/i);
      if (selectMatch && selectMatch[1]) {
        const proj = selectMatch[1];
        if (!/^\s*\*\s*$/.test(proj)) {
          let depth = 0;
          let buf = '';
          const parts = [];
          for (let i = 0; i < proj.length; i++) {
            const ch = proj[i];
            if (ch === '(') depth++;
            else if (ch === ')') depth = Math.max(0, depth - 1);
            if (ch === ',' && depth === 0) { parts.push(buf); buf = ''; }
            else buf += ch;
          }
          if (buf.trim()) parts.push(buf);
          parts.slice(0, 20).forEach(part => {
            const p = part.trim();
            if (!p || p === '*') return;
            const asMatch = p.match(/\bas\s+([`"\[\]a-zA-Z0-9_]+)\s*$/i);
            let colName = '';
            if (asMatch) colName = cleanIdentifierToken(asMatch[1]);
            else {
              const tail = p.split(/\s+/).pop() || '';
              if (!tail.includes('(') && !tail.includes(')')) {
                colName = cleanIdentifierToken(tail.split('.').pop());
              }
            }
            if (colName && colName !== '*' && !SQL_STOP_WORDS.has(colName.toLowerCase()) && !seenCol.has(colName.toLowerCase())) {
              seenCol.add(colName.toLowerCase());
              columns.push(colName);
            }
          });
        }
      }

      return {
        sources,
        targets,
        tables: Array.from(allMap.values()),
        columns
      };
    },

    syncSqlTablesToDataSources(doc, options = {}) {
      const targetDoc = doc || this.currentDoc;
      if (!targetDoc) return { added: 0, totalFound: 0, tables: [] };
      if (targetDoc === this.currentDoc && typeof this.syncDocFromForm === 'function' && !options.skipSyncForm) {
        this.syncDocFromForm();
      }

      const sqlTexts = [];
      if (Array.isArray(targetDoc.sqlQueries)) {
        targetDoc.sqlQueries.forEach(q => { if (q && q.query) sqlTexts.push(q.query); });
      }
      if (targetDoc.sqlQuery && !sqlTexts.includes(targetDoc.sqlQuery)) {
        sqlTexts.push(targetDoc.sqlQuery);
      }

      const found = [];
      const foundSet = new Set();
      sqlTexts.forEach(sql => {
        const res = this.extractTablesAndColumnsFromSql(sql);
        res.tables.forEach(t => {
          const low = t.toLowerCase();
          if (!foundSet.has(low)) {
            foundSet.add(low);
            found.push(t);
          }
        });
      });

      const entries = this.normalizeDocTableEntries(targetDoc);
      const existingSet = new Set(entries.map(e => formatEntryPath(e).toLowerCase()).filter(Boolean));
      let added = 0;
      found.forEach((rawPath, idx) => {
        const parsed = this.parseFullTablePath(rawPath);
        if (!parsed) return;
        const norm = formatEntryPath(parsed).toLowerCase();
        if (!norm || existingSet.has(norm)) return;
        existingSet.add(norm);
        entries.push({
          id: `tbl-sql-${Date.now()}-${idx}`,
          catalog: parsed.catalog,
          schema: parsed.schema,
          table: parsed.table
        });
        added++;
      });

      if (added > 0 && typeof this.syncLegacyDataSourceFields === 'function') {
        this.syncLegacyDataSourceFields(targetDoc);
      }
      if (targetDoc === this.currentDoc) {
        this.renderDataSourceTableEntries?.();
        this.updateStepperRailState?.();
        this.refreshLineageGraphCard?.();
      }
      if (!options.silent) {
        if (added > 0) {
          this.showToast(`Extracted ${added} new table path${added === 1 ? '' : 's'} from SQL into Data Sources`, 'success');
        } else if (found.length > 0) {
          this.showToast(`All ${found.length} SQL table path(s) are already in Data Sources`, 'info');
        } else {
          this.showToast('No table references detected in SQL queries', 'info');
        }
      }
      return { added, totalFound: found.length, tables: found };
    },

    renderSqlCardExtractedPreview(card, sqlText) {
      if (!card) return;
      const bar = card.querySelector('.sql-extracted-bar');
      if (!bar) return;
      const res = this.extractTablesAndColumnsFromSql(sqlText || '');
      if (res.tables.length === 0 && res.columns.length === 0) {
        bar.innerHTML = '';
        bar.style.display = 'none';
        return;
      }
      bar.style.display = 'flex';
      const tblChips = res.tables.map(t =>
        `<button type="button" class="sql-extract-chip is-table" data-impact-path="${this.escapeHtml(t)}" title="Check table impact across workspace">${this.escapeHtml(t)}</button>`
      ).join('');
      const colSummary = res.columns.length > 0
        ? `<span class="sql-extract-cols" title="${this.escapeHtml(res.columns.join(', '))}">${res.columns.length} col${res.columns.length === 1 ? '' : 's'}: ${this.escapeHtml(res.columns.slice(0, 4).join(', '))}${res.columns.length > 4 ? '…' : ''}</span>`
        : '';
      bar.innerHTML = `
        <span class="sql-extract-label">Detected:</span>
        <div class="sql-extract-chips">${tblChips}</div>
        ${colSummary}
      `;
    },

    // ====================================================================
    // FEATURE #1: INTERACTIVE TABLE LINEAGE & DEPENDENCY GRAPH
    // ====================================================================

    extractLineageGraph(doc) {
      const targetDoc = doc || this.currentDoc;
      const nodes = [];
      const edges = [];
      const nodeMap = new Map();
      const edgeSet = new Set();

      const addNode = (id, label, sub, kind, fullPath = '', extra = {}) => {
        const key = String(id).toLowerCase();
        if (nodeMap.has(key)) {
          const existing = nodeMap.get(key);
          // Upgrade metadata if previously sparse
          if (!existing.fullPath && fullPath) existing.fullPath = fullPath;
          if (extra.meta && !existing.meta) existing.meta = extra.meta;
          return existing;
        }
        const node = {
          id: key,
          label,
          sub,
          kind,
          fullPath,
          catalog: extra.catalog || '',
          schema: extra.schema || '',
          table: extra.table || '',
          meta: extra.meta || null
        };
        nodeMap.set(key, node);
        nodes.push(node);
        return node;
      };

      const addEdge = (fromId, toId, label = '') => {
        if (!fromId || !toId || fromId === toId) return;
        const ek = `${fromId}->${toId}`;
        if (edgeSet.has(ek)) return;
        edgeSet.add(ek);
        edges.push({ from: fromId, to: toId, label });
      };

      if (!targetDoc) return { nodes, edges };

      // Helper to normalize any table entry or string into { fullPath, catalog, schema, table }
      const normTableObj = (entry) => {
        if (!entry) return null;
        if (typeof entry === 'string') {
          const fp = entry.trim();
          if (!fp) return null;
          const p = this.parseFullTablePath ? this.parseFullTablePath(fp) : { catalog: '', schema: '', table: fp };
          return { fullPath: fp, catalog: p.catalog || '', schema: p.schema || '', table: p.table || fp };
        }
        const fp = formatEntryPath(entry) || String(entry.fullPath || '').trim();
        if (!fp) return null;
        const p = this.parseFullTablePath ? this.parseFullTablePath(fp) : { catalog: '', schema: '', table: fp };
        return {
          fullPath: fp,
          catalog: entry.catalog || p.catalog || '',
          schema: entry.schema || p.schema || '',
          table: entry.table || p.table || fp
        };
      };

      // 1. Collect declared tables first (dataSource.tableEntries + breakdown technicalContext tables)
      const declaredTables = [];
      const declaredSeen = new Set();
      const pushDeclared = (raw) => {
        const info = normTableObj(raw);
        if (!info) return;
        const k = info.fullPath.toLowerCase();
        if (declaredSeen.has(k)) return;
        declaredSeen.add(k);
        declaredTables.push(info);
      };
      if (targetDoc.dataSource && Array.isArray(targetDoc.dataSource.tableEntries)) {
        targetDoc.dataSource.tableEntries.forEach(pushDeclared);
      }
      if (targetDoc.breakdown?.technicalContext && Array.isArray(targetDoc.breakdown.technicalContext.tables)) {
        targetDoc.breakdown.technicalContext.tables.forEach(pushDeclared);
      }

      // 2. Collect SQL queries (document sqlQueries + breakdown item snippets)
      const sqlTexts = [];
      if (Array.isArray(targetDoc.sqlQueries)) {
        targetDoc.sqlQueries.forEach((q, idx) => {
          if (q && q.query && q.query.trim()) {
            sqlTexts.push({ label: q.title || `Query ${idx + 1}`, sql: q.query, dialect: q.dialect || '' });
          }
        });
      } else if (targetDoc.sqlQuery && targetDoc.sqlQuery.trim()) {
        sqlTexts.push({ label: 'Primary Query', sql: targetDoc.sqlQuery, dialect: '' });
      }
      const walkSnippets = (items) => {
        if (!Array.isArray(items)) return;
        items.forEach(it => {
          if (!it || typeof it !== 'object') return;
          if (Array.isArray(it.snippets)) {
            it.snippets.forEach((sn, si) => {
              const code = String(sn?.code || sn?.sql || sn?.query || '').trim();
              if (code && /\b(from|join|into|table|view)\b/i.test(code)) {
                sqlTexts.push({ label: sn.title || `${it.title || 'Item'} SQL ${si + 1}`, sql: code, dialect: sn.dialect || '' });
              }
            });
          }
          if (Array.isArray(it.children)) walkSnippets(it.children);
        });
      };
      if (targetDoc.breakdown && Array.isArray(targetDoc.breakdown.items)) {
        walkSnippets(targetDoc.breakdown.items);
      }

      const sqlSourceIds = [];
      const sqlSourceSet = new Set();
      const sqlTargetIds = [];
      const sqlTargetSet = new Set();
      const pendingSelectQueries = [];

      sqlTexts.forEach((qObj, qIdx) => {
        const ex = this.extractTablesAndColumnsFromSql(qObj.sql);
        const sIds = ex.sources.map(fp => {
          const parsed = this.parseFullTablePath ? this.parseFullTablePath(fp) : { catalog: '', schema: '', table: fp };
          const n = addNode(`tbl:${fp}`, parsed.table || fp, [parsed.catalog, parsed.schema].filter(Boolean).join('.') || 'source', 'source', fp, {
            catalog: parsed.catalog || '',
            schema: parsed.schema || '',
            table: parsed.table || fp
          });
          if (!sqlSourceSet.has(n.id)) { sqlSourceSet.add(n.id); sqlSourceIds.push(n.id); }
          return n.id;
        });
        const tIds = ex.targets.map(fp => {
          const parsed = this.parseFullTablePath ? this.parseFullTablePath(fp) : { catalog: '', schema: '', table: fp };
          const n = addNode(`tbl:${fp}`, parsed.table || fp, [parsed.catalog, parsed.schema].filter(Boolean).join('.') || 'target', 'target', fp, {
            catalog: parsed.catalog || '',
            schema: parsed.schema || '',
            table: parsed.table || fp
          });
          if (!sqlTargetSet.has(n.id)) { sqlTargetSet.add(n.id); sqlTargetIds.push(n.id); }
          return n.id;
        });

        if (sIds.length > 0 && tIds.length > 0) {
          sIds.forEach(s => tIds.forEach(t => addEdge(s, t, 'TRANSFORM')));
        } else if (sIds.length > 0 && tIds.length === 0) {
          pendingSelectQueries.push({ qIdx, label: qObj.label, dialect: qObj.dialect, sIds });
        }
      });

      // 3. Add declared tables as nodes (targets unless already SQL-detected strictly as sources)
      const declaredTargetIds = [];
      declaredTables.forEach(info => {
        const key = `tbl:${info.fullPath.toLowerCase()}`;
        const isOnlySource = sqlSourceSet.has(key) && !sqlTargetSet.has(key);
        const kind = isOnlySource ? 'source' : 'target';
        const n = addNode(`tbl:${info.fullPath}`, info.table || info.fullPath, [info.catalog, info.schema].filter(Boolean).join('.') || 'table', kind, info.fullPath, {
          catalog: info.catalog,
          schema: info.schema,
          table: info.table
        });
        if (kind === 'target' && !declaredTargetIds.includes(n.id)) declaredTargetIds.push(n.id);
      });

      // 4. Connect SELECT-only SQL queries cleanly to declared targets (or query stage fallback)
      pendingSelectQueries.forEach(pq => {
        const targetIds = declaredTargetIds.filter(id => !pq.sIds.includes(id));
        if (targetIds.length > 0) {
          pq.sIds.forEach(s => targetIds.forEach(t => addEdge(s, t, 'FEEDS')));
        } else {
          const qNode = addNode(`sql:${pq.qIdx}`, pq.label.slice(0, 26), pq.dialect ? `${pq.dialect} Query` : 'SQL Query', 'stage', '', {
            meta: { type: 'SQL Query', dialect: pq.dialect || 'SQL' }
          });
          pq.sIds.forEach(s => addEdge(s, qNode.id, 'READS'));
        }
      });

      // 5. Breakdown root stages (if enabled)
      const brkItems = (targetDoc.breakdown && Array.isArray(targetDoc.breakdown.items))
        ? targetDoc.breakdown.items.filter(it => (it.level || 0) === 0 && (it.title || '').trim())
        : [];
      const brkEnabled = Array.isArray(targetDoc.enabledModules)
        ? targetDoc.enabledModules.includes('breakdown')
        : brkItems.length > 0;
      if (brkItems.length > 0 && brkEnabled) {
        let prevStageId = null;
        const anchorIds = sqlTargetIds.length > 0
          ? sqlTargetIds
          : (declaredTargetIds.length > 0 ? declaredTargetIds : sqlSourceIds.slice(0, 2));
        brkItems.slice(0, 6).forEach((it, idx) => {
          const subParts = [it.actionType, it.owner].filter(Boolean);
          const st = addNode(`stage:${idx}`, it.title.trim().slice(0, 28), subParts.join(' · ') || 'Stage', 'stage', '', {
            meta: {
              type: 'Breakdown Stage',
              owner: it.owner || '',
              actionType: it.actionType || '',
              actionDate: it.actionDate || ''
            }
          });
          if (prevStageId) addEdge(prevStageId, st.id, 'NEXT');
          else anchorIds.forEach(aid => addEdge(aid, st.id, 'STAGE'));
          prevStageId = st.id;
        });
      }

      return { nodes, edges };
    },

    renderLineageGraphSvg(graph, options = {}) {
      const zoom = Number(options.zoom || 1);
      const presentation = Boolean(options.presentation);
      const showColumnHeaders = options.showColumnHeaders !== false;
      const selectedNodeId = String(options.selectedNodeId || '').trim().toLowerCase();
      const isDark = options.theme === 'dark'
        ? true
        : (options.theme === 'light'
          ? false
          : (typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark'));

      const nodes = graph?.nodes || [];
      const edges = graph?.edges || [];
      if (nodes.length === 0) {
        return `<div class="lineage-empty">Add <strong>Target Table Paths</strong> or <strong>SQL queries</strong> to generate an interactive lineage diagram.</div>`;
      }

      // Unique SVG defs ID per render to avoid cross-instance DOM collisions
      this._lineageSvgSeq = (this._lineageSvgSeq || 0) + 1;
      const uid = this._lineageSvgSeq;
      const arrowId = `lin-arrow-${uid}`;
      const arrowFocusId = `lin-arrow-focus-${uid}`;
      const shadowId = `lin-shadow-${uid}`;
      const glowId = `lin-glow-${uid}`;

      // Theme palettes
      const pal = isDark ? {
        laneBg: 'rgba(255, 255, 255, 0.03)',
        laneBorder: 'rgba(148, 163, 184, 0.14)',
        headerText: '#94A3B8',
        cardBg: '#1E293B',
        cardBorder: 'rgba(148, 163, 184, 0.24)',
        titleText: '#F8FAFC',
        subText: '#94A3B8',
        edge: '#6366F1',
        edgeFocus: '#A5B4FC',
        edgePillBg: '#0F172A',
        edgePillBorder: 'rgba(129, 140, 248, 0.4)',
        edgePillText: '#C7D2FE',
        portFill: '#1E293B',
        shadowOpacity: '0.45',
        kinds: {
          source: { accent: '#34D399', soft: 'rgba(16, 185, 129, 0.16)', text: '#6EE7B7', label: 'SOURCE' },
          target: { accent: '#818CF8', soft: 'rgba(99, 102, 241, 0.18)', text: '#C7D2FE', label: 'TARGET' },
          stage:  { accent: '#C084FC', soft: 'rgba(168, 85, 247, 0.18)', text: '#E9D5FF', label: 'STAGE' }
        }
      } : {
        laneBg: 'rgba(15, 23, 42, 0.025)',
        laneBorder: 'rgba(148, 163, 184, 0.25)',
        headerText: '#475569',
        cardBg: '#FFFFFF',
        cardBorder: '#E2E8F0',
        titleText: '#0F172A',
        subText: '#64748B',
        edge: '#818CF8',
        edgeFocus: '#4F46E5',
        edgePillBg: '#FFFFFF',
        edgePillBorder: '#C7D2FE',
        edgePillText: '#4F46E5',
        portFill: '#FFFFFF',
        shadowOpacity: '0.10',
        kinds: {
          source: { accent: '#10B981', soft: '#ECFDF5', text: '#047857', label: 'SOURCE' },
          target: { accent: '#5B5CE6', soft: '#EEF0FE', text: '#4338CA', label: 'TARGET' },
          stage:  { accent: '#8B5CF6', soft: '#F5F3FF', text: '#6D28D9', label: 'STAGE' }
        }
      };

      const colMeta = [
        { key: 'source', title: 'UPSTREAM SOURCES', accent: pal.kinds.source.accent },
        { key: 'target', title: 'TARGET TABLES', accent: pal.kinds.target.accent },
        { key: 'stage',  title: 'PIPELINE / STAGES', accent: pal.kinds.stage.accent }
      ];
      const cols = [[], [], []];
      const colOrder = { source: 0, target: 1, stage: 2 };
      nodes.forEach(n => {
        const c = colOrder[n.kind] !== undefined ? colOrder[n.kind] : 1;
        cols[c].push(n);
      });
      const activeCols = cols.map((items, idx) => ({ items, meta: colMeta[idx] })).filter(c => c.items.length > 0);

      // Compute layout geometry
      const nodeW = presentation ? 244 : 212;
      const nodeH = presentation ? 74 : 62;
      const colGap = presentation ? 104 : 78;
      const rowGap = presentation ? 24 : 20;
      const headerH = showColumnHeaders ? (presentation ? 44 : 36) : 0;
      const padX = presentation ? 34 : 24;
      const padY = presentation ? 26 : 20;
      const lanePad = presentation ? 14 : 10;

      const maxRows = Math.max(1, ...activeCols.map(c => c.items.length));
      const baseW = Math.max(
        presentation ? 620 : 520,
        padX * 2 + activeCols.length * nodeW + Math.max(0, activeCols.length - 1) * colGap
      );
      const colAreaH = maxRows * nodeH + Math.max(0, maxRows - 1) * rowGap;
      const hasLoopBack = edges.some(e => {
        const nf = nodes.find(n => n.id === e.from);
        const nt = nodes.find(n => n.id === e.to);
        return nf && nt && (colOrder[nt.kind] ?? 1) < (colOrder[nf.kind] ?? 1);
      });
      const baseH = Math.max(180, padY * 2 + headerH + colAreaH + (hasLoopBack ? 34 : 0));

      const coords = new Map();
      const laneRects = [];
      const totalColsW = activeCols.length * nodeW + Math.max(0, activeCols.length - 1) * colGap;
      const startX = (baseW - totalColsW) / 2;

      activeCols.forEach((colObj, ci) => {
        const colNodes = colObj.items;
        const totalColH = colNodes.length * nodeH + Math.max(0, colNodes.length - 1) * rowGap;
        const startY = padY + headerH + (colAreaH - totalColH) / 2;
        const x = startX + ci * (nodeW + colGap);
        laneRects.push({
          x: x - lanePad,
          y: padY - 6,
          w: nodeW + lanePad * 2,
          h: headerH + colAreaH + 14,
          title: colObj.meta.title,
          count: colNodes.length,
          accent: colObj.meta.accent,
          centerX: x + nodeW / 2
        });
        colNodes.forEach((n, ri) => {
          coords.set(n.id, { x, y: startY + ri * (nodeH + rowGap), col: ci, row: ri });
        });
      });

      // Compute connected ports for crisp connection dots
      const inLeft = new Set(), outRight = new Set(), outBottom = new Set(), inTop = new Set(), inRight = new Set();
      edges.forEach(e => {
        const a = coords.get(e.from);
        const b = coords.get(e.to);
        if (!a || !b) return;
        if (b.col > a.col) {
          outRight.add(e.from);
          inLeft.add(e.to);
        } else if (b.col === a.col) {
          if (b.row === a.row + 1) {
            outBottom.add(e.from);
            inTop.add(e.to);
          } else {
            outRight.add(e.from);
            inRight.add(e.to);
          }
        } else {
          outBottom.add(e.from);
          inTop.add(e.to);
        }
      });

      // Compute BFS focus set if a node is selected
      const hasFocus = Boolean(selectedNodeId && coords.has(selectedNodeId));
      const focusedNodes = new Set();
      const focusedEdges = new Set();
      if (hasFocus) {
        focusedNodes.add(selectedNodeId);
        // Upstream BFS
        const qUp = [selectedNodeId];
        const visUp = new Set([selectedNodeId]);
        while (qUp.length) {
          const cur = qUp.shift();
          edges.forEach((e, idx) => {
            if (e.to === cur) {
              focusedEdges.add(idx);
              if (!visUp.has(e.from)) {
                visUp.add(e.from);
                focusedNodes.add(e.from);
                qUp.push(e.from);
              }
            }
          });
        }
        // Downstream BFS
        const qDn = [selectedNodeId];
        const visDn = new Set([selectedNodeId]);
        while (qDn.length) {
          const cur = qDn.shift();
          edges.forEach((e, idx) => {
            if (e.from === cur) {
              focusedEdges.add(idx);
              if (!visDn.has(e.to)) {
                visDn.add(e.to);
                focusedNodes.add(e.to);
                qDn.push(e.to);
              }
            }
          });
        }
      }

      // Swimlanes & Column Headers
      const laneEls = showColumnHeaders ? laneRects.map(lr => {
        const hdrText = `${lr.title} · ${lr.count}`;
        return `
          <g class="lineage-lane">
            <rect x="${lr.x}" y="${lr.y}" width="${lr.w}" height="${lr.h}" rx="14" fill="${pal.laneBg}" stroke="${pal.laneBorder}" stroke-width="1" />
            <circle cx="${lr.x + 18}" cy="${lr.y + 22}" r="4" fill="${lr.accent}" />
            <text x="${lr.x + 28}" y="${lr.y + 26}" font-size="${presentation ? '10.5' : '9.5'}" font-weight="800" fill="${pal.headerText}" letter-spacing="0.06em" font-family="Inter, system-ui, -apple-system, sans-serif">${this.escapeHtml(hdrText)}</text>
          </g>
        `;
      }).join('') : '';

      // Smart edge routing
      const showEdgeLabels = presentation && edges.length <= 8;
      const edgeEls = edges.map((e, idx) => {
        const a = coords.get(e.from);
        const b = coords.get(e.to);
        if (!a || !b) return '';
        const isFocused = hasFocus && focusedEdges.has(idx);
        const opacity = hasFocus ? (isFocused ? '1' : '0.18') : '0.92';
        const strokeColor = isFocused ? pal.edgeFocus : pal.edge;
        const strokeW = isFocused ? '2.8' : (presentation ? '2.1' : '1.8');
        const marker = `url(#${isFocused ? arrowFocusId : arrowId})`;

        let d = '';
        let dash = '';
        let labelPos = null;

        if (b.col > a.col) {
          const x1 = a.x + nodeW;
          const y1 = a.y + nodeH / 2;
          const x2 = b.x;
          const y2 = b.y + nodeH / 2;
          const cx = Math.max(36, Math.abs(x2 - x1) * 0.48);
          d = `M ${x1} ${y1} C ${x1 + cx} ${y1}, ${x2 - cx} ${y2}, ${x2 - 3} ${y2}`;
          // Position label squarely on the cubic Bezier at t=0.45
          const t = 0.45, mt = 1 - t;
          const bx = mt*mt*mt*x1 + 3*mt*mt*t*(x1+cx) + 3*mt*t*t*(x2-cx) + t*t*t*x2;
          const by = mt*mt*mt*y1 + 3*mt*mt*t*y1 + 3*mt*t*t*y2 + t*t*t*y2;
          labelPos = { x: bx, y: by };
        } else if (b.col === a.col) {
          if (b.row === a.row + 1) {
            const x1 = a.x + nodeW / 2;
            const y1 = a.y + nodeH;
            const y2 = b.y - 3;
            d = `M ${x1} ${y1} L ${x1} ${y2}`;
          } else {
            const x1 = a.x + nodeW;
            const y1 = a.y + nodeH / 2;
            const y2 = b.y + nodeH / 2;
            const gutterX = x1 + (presentation ? 28 : 22);
            d = `M ${x1} ${y1} C ${gutterX} ${y1}, ${gutterX} ${y2}, ${x1 + 3} ${y2}`;
          }
        } else {
          // Backward loop cleanly beneath lower node
          const x1 = a.x + nodeW / 2;
          const y1 = a.y + nodeH;
          const x2 = b.x + nodeW / 2;
          const y2 = b.y + nodeH + 3;
          const arcY = Math.max(y1, y2) + 36;
          d = `M ${x1} ${y1} C ${x1} ${arcY}, ${x2} ${arcY}, ${x2} ${y2}`;
          dash = 'stroke-dasharray="5 4"';
        }

        const pillHtml = (showEdgeLabels && e.label && labelPos && (b.col - a.col === 1))
          ? (() => {
              const txt = this.escapeHtml(e.label);
              const pw = Math.max(46, e.label.length * 6.2 + 14);
              return `
                <g opacity="${opacity}">
                  <rect x="${labelPos.x - pw / 2}" y="${labelPos.y - 9}" width="${pw}" height="17" rx="8.5" fill="${pal.edgePillBg}" stroke="${isFocused ? pal.edgeFocus : pal.edgePillBorder}" stroke-width="1" />
                  <text x="${labelPos.x}" y="${labelPos.y + 3}" text-anchor="middle" font-size="8.2" font-weight="800" fill="${pal.edgePillText}" letter-spacing="0.04em" font-family="Inter, system-ui, -apple-system, sans-serif">${txt}</text>
                </g>
              `;
            })()
          : '';

        return `
          <g class="lineage-edge" style="transition: opacity 0.18s ease;">
            <path d="${d}" fill="none" stroke="${strokeColor}" stroke-width="${strokeW}" ${dash} opacity="${opacity}" stroke-linecap="round" marker-end="${marker}" />
            ${pillHtml}
          </g>
        `;
      }).join('');

      // Node Cards
      const nodeEls = nodes.map(n => {
        const p = coords.get(n.id);
        if (!p) return '';
        const kPal = pal.kinds[n.kind] || pal.kinds.target;
        const isSelected = hasFocus && n.id === selectedNodeId;
        const isInPath = !hasFocus || focusedNodes.has(n.id);
        const opacity = hasFocus ? (isInPath ? '1' : '0.24') : '1';
        const clickable = Boolean(presentation || n.fullPath);

        const maxTitleLen = presentation ? 26 : 22;
        const maxSubLen = presentation ? 30 : 25;
        const titleRaw = String(n.label || n.id);
        const subRaw = String(n.sub || '');
        const titleTxt = this.escapeHtml(titleRaw.length > maxTitleLen ? titleRaw.slice(0, maxTitleLen - 1) + '…' : titleRaw);
        const subTxt = this.escapeHtml(subRaw.length > maxSubLen ? subRaw.slice(0, maxSubLen - 1) + '…' : subRaw);

        const badgeY = p.y + (presentation ? 11 : 9);
        const titleY = p.y + (presentation ? 41 : 34);
        const subY = p.y + (presentation ? 59 : 49);
        const badgeTxt = kPal.label;
        const badgeW = badgeTxt.length * 6.4 + 20;
        const filterAttr = isSelected ? `url(#${glowId})` : `url(#${shadowId})`;
        const strokeAttr = isSelected ? kPal.accent : (hasFocus && isInPath ? kPal.accent : pal.cardBorder);
        const strokeW = isSelected ? '2.4' : (hasFocus && isInPath ? '1.8' : '1.3');
        const clipId = `lin-clip-${uid}-${nodes.indexOf(n)}`;

        const ports = [];
        if (inLeft.has(n.id)) ports.push(`<circle cx="${p.x}" cy="${p.y + nodeH / 2}" r="${presentation ? 4.2 : 3.5}" fill="${pal.portFill}" stroke="${kPal.accent}" stroke-width="2" />`);
        if (outRight.has(n.id)) ports.push(`<circle cx="${p.x + nodeW}" cy="${p.y + nodeH / 2}" r="${presentation ? 4.2 : 3.5}" fill="${kPal.accent}" stroke="${pal.portFill}" stroke-width="1.5" />`);
        if (outBottom.has(n.id)) ports.push(`<circle cx="${p.x + nodeW / 2}" cy="${p.y + nodeH}" r="${presentation ? 4.2 : 3.5}" fill="${kPal.accent}" stroke="${pal.portFill}" stroke-width="1.5" />`);
        if (inTop.has(n.id)) ports.push(`<circle cx="${p.x + nodeW / 2}" cy="${p.y}" r="${presentation ? 4.2 : 3.5}" fill="${pal.portFill}" stroke="${kPal.accent}" stroke-width="2" />`);
        if (inRight.has(n.id)) ports.push(`<circle cx="${p.x + nodeW}" cy="${p.y + nodeH / 2}" r="${presentation ? 4.2 : 3.5}" fill="${pal.portFill}" stroke="${kPal.accent}" stroke-width="2" />`);

        return `
          <g class="lineage-node ${presentation ? 'ps-lineage-node' : ''} ${clickable ? 'lineage-node-clickable' : ''} ${isSelected ? 'is-selected' : ''}" data-node-id="${this.escapeHtml(n.id)}" ${n.fullPath ? `data-impact-path="${this.escapeHtml(n.fullPath)}"` : ''} role="button" tabindex="0" opacity="${opacity}" style="transition: opacity 0.18s ease;">
            <title>${this.escapeHtml(n.fullPath || n.label)}${presentation ? ' — Click to focus upstream & downstream path' : (n.fullPath ? ' — Click to view impact across documents' : '')}</title>
            <clipPath id="${clipId}"><rect x="${p.x}" y="${p.y}" width="${nodeW}" height="${nodeH}" rx="12" /></clipPath>
            <rect x="${p.x}" y="${p.y}" width="${nodeW}" height="${nodeH}" rx="12" fill="${pal.cardBg}" stroke="${strokeAttr}" stroke-width="${strokeW}" filter="${filterAttr}" />
            <rect x="${p.x}" y="${p.y}" width="5.5" height="${nodeH}" fill="${kPal.accent}" clip-path="url(#${clipId})" />
            <rect x="${p.x + 14}" y="${badgeY}" width="${badgeW}" height="${presentation ? 17 : 15}" rx="8" fill="${kPal.soft}" />
            <circle cx="${p.x + 22}" cy="${badgeY + (presentation ? 8.5 : 7.5)}" r="2.7" fill="${kPal.accent}" />
            <text x="${p.x + 29}" y="${badgeY + (presentation ? 11.8 : 10.6)}" font-size="${presentation ? '8.5' : '8'}" font-weight="800" fill="${kPal.text}" letter-spacing="0.06em" font-family="Inter, system-ui, -apple-system, sans-serif">${badgeTxt}</text>
            <text x="${p.x + 15}" y="${titleY}" font-size="${presentation ? '13.5' : '12.5'}" font-weight="700" fill="${pal.titleText}" font-family="Inter, system-ui, -apple-system, sans-serif">${titleTxt}</text>
            <text x="${p.x + 15}" y="${subY}" font-size="${presentation ? '10.5' : '9.8'}" fill="${pal.subText}" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">${subTxt}</text>
            ${ports.join('')}
          </g>
        `;
      }).join('');

      const w = Math.round(baseW * zoom);
      const h = Math.round(baseH * zoom);
      return `
        <svg class="lineage-svg ${presentation ? 'is-presentation' : ''}" viewBox="0 0 ${baseW} ${baseH}" data-base-w="${baseW}" data-base-h="${baseH}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <marker id="${arrowId}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
              <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="${pal.edge}" />
            </marker>
            <marker id="${arrowFocusId}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 1 L 9 5 L 0 9 z" fill="${pal.edgeFocus}" />
            </marker>
            <filter id="${shadowId}" x="-12%" y="-18%" width="124%" height="148%">
              <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#0F172A" flood-opacity="${pal.shadowOpacity}" />
            </filter>
            <filter id="${glowId}" x="-18%" y="-24%" width="136%" height="160%">
              <feDropShadow dx="0" dy="0" stdDeviation="5" flood-color="${isDark ? '#818CF8' : '#5B5CE6'}" flood-opacity="${isDark ? '0.65' : '0.45'}" />
            </filter>
          </defs>
          ${laneEls}
          ${edgeEls}
          ${nodeEls}
        </svg>
      `;
    },

    refreshLineageGraphCard(container) {
      const root = container || document;
      const viewport = root.querySelector('#lineage-svg-viewport') || document.getElementById('lineage-svg-viewport');
      if (!viewport || !this.currentDoc) return;

      if (!this._lineageZoom) this._lineageZoom = 1;
      const graph = this.extractLineageGraph(this.currentDoc);
      viewport.innerHTML = this.renderLineageGraphSvg(graph, { zoom: this._lineageZoom });

      const countBadge = document.getElementById('lineage-node-count');
      if (countBadge) {
        countBadge.textContent = `${graph.nodes.length} node${graph.nodes.length === 1 ? '' : 's'} • ${graph.edges.length} link${graph.edges.length === 1 ? '' : 's'}`;
      }
      const zoomLbl = document.getElementById('lineage-zoom-label');
      if (zoomLbl) zoomLbl.textContent = `${Math.round(this._lineageZoom * 100)}%`;

      const bindOnce = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.onclick = fn;
      };
      bindOnce('btn-lineage-zoom-in', () => {
        this._lineageZoom = Math.min(2.0, Math.round((this._lineageZoom + 0.15) * 100) / 100);
        this.refreshLineageGraphCard(root);
      });
      bindOnce('btn-lineage-zoom-out', () => {
        this._lineageZoom = Math.max(0.5, Math.round((this._lineageZoom - 0.15) * 100) / 100);
        this.refreshLineageGraphCard(root);
      });
      bindOnce('btn-lineage-zoom-reset', () => {
        this._lineageZoom = 1;
        this.refreshLineageGraphCard(root);
      });
      bindOnce('btn-lineage-refresh', () => {
        this.syncDocFromForm?.();
        this.refreshLineageGraphCard(root);
      });
      bindOnce('btn-lineage-export-svg', () => {
        const svgEl = viewport.querySelector('svg');
        if (!svgEl) {
          this.showToast('No lineage graph to export yet', 'info');
          return;
        }
        const blob = new Blob([svgEl.outerHTML], { type: 'image/svg+xml;charset=utf-8' });
        triggerDownloadBlob(blob, `${this.currentDoc?.id || 'lineage'}-graph.svg`);
        this.showToast('Lineage SVG exported', 'success');
      });
    },

    drawVectorLineageToPdf(pdf, doc, opts = {}) {
      const graph = this.extractLineageGraph(doc);
      if (!graph || graph.nodes.length < 2) return opts.y || 40;

      const margin = opts.margin || 36;
      const contentWidth = opts.contentWidth || (pdf.internal.pageSize.getWidth() - margin * 2);
      const pageHeight = opts.pageHeight || pdf.internal.pageSize.getHeight();
      let y = opts.y || 40;
      const border = opts.borderSlate || [226, 232, 240];
      const dark = opts.darkSlate || [30, 41, 59];
      const muted = opts.mutedSlate || [100, 116, 139];

      const colOrder = { source: 0, target: 1, stage: 2 };
      const cols = [[], [], []];
      graph.nodes.forEach(n => cols[colOrder[n.kind] !== undefined ? colOrder[n.kind] : 1].push(n));
      const activeCols = cols.filter(c => c.length > 0).map(c => c.slice(0, 6));
      const maxRows = Math.max(1, ...activeCols.map(c => c.length));
      const nodeH = 26;
      const rowGap = 8;
      const cardH = Math.max(70, 26 + maxRows * nodeH + (maxRows - 1) * rowGap + 12);

      if (y + cardH + 16 > pageHeight - 36) {
        pdf.addPage();
        y = margin + 24;
      }

      pdf.setFillColor(250, 251, 255);
      pdf.setDrawColor(border[0], border[1], border[2]);
      pdf.setLineWidth(0.6);
      pdf.roundedRect(margin, y, contentWidth, cardH, 6, 6, 'FD');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.6);
      pdf.setTextColor(dark[0], dark[1], dark[2]);
      pdf.text('Table Lineage & Dependency Graph', margin + 10, y + 14);

      const innerPad = 14;
      const colGap = 24;
      const colCount = activeCols.length;
      const nodeW = Math.min(148, (contentWidth - innerPad * 2 - colGap * Math.max(0, colCount - 1)) / colCount);
      const totalDiagramW = colCount * nodeW + Math.max(0, colCount - 1) * colGap;
      const startX = margin + (contentWidth - totalDiagramW) / 2;
      const coords = new Map();

      activeCols.forEach((colNodes, ci) => {
        const colH = colNodes.length * nodeH + Math.max(0, colNodes.length - 1) * rowGap;
        const startY = y + 24 + (cardH - 32 - colH) / 2;
        const nx = startX + ci * (nodeW + colGap);
        colNodes.forEach((n, ri) => {
          coords.set(n.id, { x: nx, y: startY + ri * (nodeH + rowGap) });
        });
      });

      // Edges
      pdf.setDrawColor(129, 140, 248);
      pdf.setLineWidth(0.8);
      graph.edges.forEach(e => {
        const a = coords.get(e.from);
        const b = coords.get(e.to);
        if (!a || !b) return;
        const x1 = a.x + nodeW;
        const y1 = a.y + nodeH / 2;
        const x2 = b.x;
        const y2 = b.y + nodeH / 2;
        pdf.line(x1, y1, x2 - 2, y2);
        pdf.setFillColor(129, 140, 248);
        pdf.triangle(x2, y2, x2 - 4, y2 - 2.2, x2 - 4, y2 + 2.2, 'F');
      });

      // Nodes
      graph.nodes.forEach(n => {
        const p = coords.get(n.id);
        if (!p) return;
        const isSrc = n.kind === 'source';
        const isStage = n.kind === 'stage';
        const fill = isSrc ? [236, 253, 245] : (isStage ? [243, 240, 255] : [238, 240, 254]);
        const stroke = isSrc ? [16, 185, 129] : (isStage ? [124, 111, 247] : [91, 92, 230]);
        pdf.setFillColor(fill[0], fill[1], fill[2]);
        pdf.setDrawColor(stroke[0], stroke[1], stroke[2]);
        pdf.setLineWidth(0.7);
        pdf.roundedRect(p.x, p.y, nodeW, nodeH, 3, 3, 'FD');

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(6.5);
        pdf.setTextColor(dark[0], dark[1], dark[2]);
        const lbl = pdf.splitTextToSize(safeAscii(n.label), nodeW - 10)[0] || '';
        pdf.text(lbl, p.x + 5, p.y + 10.5);

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(5.5);
        pdf.setTextColor(muted[0], muted[1], muted[2]);
        const sub = pdf.splitTextToSize(safeAscii(n.sub), nodeW - 10)[0] || '';
        pdf.text(sub, p.x + 5, p.y + 19.5);
      });

      return y + cardH + 16;
    },

    // ====================================================================
    // FEATURE #3: SQL FORMATTER, DIALECT LINTER & DIFF
    // ====================================================================

    formatSqlAdvanced(sql) {
      if (!sql || !sql.trim()) return sql || '';
      const placeholders = [];
      let text = String(sql).replace(/\r\n/g, '\n');

      // Preserve comments and string literals
      text = text.replace(/(\/\*[\s\S]*?\*\/|--[^\n]*|'(?:''|[^'])*')/g, (match) => {
        placeholders.push(match);
        return `__DQD_PH_${placeholders.length - 1}__`;
      });

      text = text.replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();

      // Uppercase keywords longest-first
      const sortedKw = [...SQL_KEYWORDS_UPPER].sort((a, b) => b.length - a.length);
      sortedKw.forEach(kw => {
        const pat = kw.replace(/\s+/g, '\\s+');
        const re = new RegExp(`\\b${pat}\\b`, 'gi');
        text = text.replace(re, kw);
      });

      // Clause line breaks
      const clauseBreaks = [
        'WITH', 'SELECT', 'FROM', 'LEFT OUTER JOIN', 'RIGHT OUTER JOIN', 'FULL OUTER JOIN',
        'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'FULL JOIN', 'CROSS JOIN', 'JOIN',
        'WHERE', 'GROUP BY', 'HAVING', 'QUALIFY', 'ORDER BY', 'LIMIT', 'OFFSET',
        'UNION ALL', 'UNION', 'EXCEPT', 'INTERSECT'
      ];
      clauseBreaks.sort((a, b) => b.length - a.length).forEach(cl => {
        const pat = cl.replace(/\s+/g, '\\s+');
        text = text.replace(new RegExp(`\\s+(${pat})\\b`, 'g'), `\n${cl}`);
      });

      // Indent AND / OR conditions
      text = text.replace(/\s+\b(AND|OR)\b/g, '\n  $1');
      // Indent SELECT list items after commas at top-ish level
      const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
      const formatted = [];
      lines.forEach(line => {
        if (/^(AND|OR)\b/.test(line)) formatted.push(`  ${line}`);
        else if (/^ON\b/.test(line)) formatted.push(`    ${line}`);
        else formatted.push(line);
      });

      let result = formatted.join('\n');
      placeholders.forEach((orig, idx) => {
        result = result.replace(`__DQD_PH_${idx}__`, orig);
      });
      return result.trim();
    },

    lintSqlQuery(sql, dialect = 'Trino') {
      const issues = [];
      const raw = String(sql || '');
      if (!raw.trim()) {
        issues.push({ severity: 'info', code: 'EMPTY', message: 'Query is empty.', suggestion: 'Add SQL statements to lint.' });
        return issues;
      }

      const cleaned = stripSqlCommentsAndStrings(raw);
      const d = String(dialect || 'Trino').toLowerCase();

      // Universal checks
      if (/\bselect\s+\*/i.test(cleaned)) {
        issues.push({
          severity: 'warning',
          code: 'SELECT_STAR',
          message: 'Uses SELECT * projection.',
          suggestion: 'List explicit column names for schema stability and lower scan cost.'
        });
      }

      if (/\b(?:delete|update)\b/i.test(cleaned) && !/\bwhere\b/i.test(cleaned)) {
        issues.push({
          severity: 'error',
          code: 'MISSING_WHERE',
          message: 'DELETE/UPDATE statement without a WHERE clause.',
          suggestion: 'Add a WHERE filter to avoid mutating every row in the table.'
        });
      }

      const openP = (cleaned.match(/\(/g) || []).length;
      const closeP = (cleaned.match(/\)/g) || []).length;
      if (openP !== closeP) {
        issues.push({
          severity: 'error',
          code: 'UNBALANCED_PARENS',
          message: `Unbalanced parentheses (${openP} open vs ${closeP} close).`,
          suggestion: 'Verify matching "(" and ")" pairs.'
        });
      }

      if (/(?:=|!=|<>)\s*null\b/i.test(cleaned)) {
        issues.push({
          severity: 'error',
          code: 'NULL_COMPARISON',
          message: 'Direct comparison with NULL (= NULL or != NULL).',
          suggestion: 'Use IS NULL or IS NOT NULL instead.'
        });
      }

      if (/,\s*\bfrom\b/i.test(cleaned)) {
        issues.push({
          severity: 'error',
          code: 'TRAILING_COMMA',
          message: 'Trailing comma found right before FROM.',
          suggestion: 'Remove the extra comma before FROM.'
        });
      }

      // Dialect-specific checks
      if (d.includes('trino') || d.includes('presto')) {
        if (raw.includes('`')) {
          issues.push({ severity: 'warning', code: 'TRINO_BACKTICK', message: 'Backticks (`) are not standard in Trino.', suggestion: 'Use double quotes (") for identifiers.' });
        }
        if (/\b(?:ifnull|nvl)\s*\(/i.test(cleaned)) {
          issues.push({ severity: 'error', code: 'TRINO_COALESCE', message: 'IFNULL()/NVL() is unsupported in Trino.', suggestion: 'Replace with COALESCE(a, b).' });
        }
        if (/\bdatediff\s*\(/i.test(cleaned)) {
          issues.push({ severity: 'warning', code: 'TRINO_DATEDIFF', message: 'DATEDIFF() differs in Trino.', suggestion: "Use DATE_DIFF('day', start_dt, end_dt)." });
        }
        if (/\bqualify\b/i.test(cleaned)) {
          issues.push({ severity: 'info', code: 'TRINO_QUALIFY', message: 'QUALIFY clause detected.', suggestion: 'Ensure your Trino version supports QUALIFY or wrap in a CTE/subquery.' });
        }
      } else if (d.includes('snowflake')) {
        if (raw.includes('`')) {
          issues.push({ severity: 'warning', code: 'SF_BACKTICK', message: 'Backticks (`) are not standard in Snowflake.', suggestion: 'Use double quotes (") for identifiers.' });
        }
        if (/\bdate_diff\s*\(/i.test(cleaned)) {
          issues.push({ severity: 'warning', code: 'SF_DATEDIFF', message: 'DATE_DIFF() is Trino/BigQuery syntax.', suggestion: 'Use DATEDIFF(day, start_dt, end_dt) in Snowflake.' });
        }
      } else if (d.includes('bigquery')) {
        if (/\bnvl\s*\(/i.test(cleaned)) {
          issues.push({ severity: 'error', code: 'BQ_NVL', message: 'NVL() is not available in BigQuery.', suggestion: 'Use COALESCE() or IFNULL().' });
        }
        if (/\bilike\b/i.test(cleaned)) {
          issues.push({ severity: 'warning', code: 'BQ_ILIKE', message: 'ILIKE is unsupported in BigQuery Standard SQL.', suggestion: 'Use LOWER(col) LIKE LOWER(pattern).' });
        }
        if (/\btry_cast\s*\(/i.test(cleaned)) {
          issues.push({ severity: 'error', code: 'BQ_SAFECAST', message: 'TRY_CAST() is not BigQuery syntax.', suggestion: 'Use SAFE_CAST(expr AS type).' });
        }
      } else if (d.includes('postgres')) {
        if (raw.includes('`')) {
          issues.push({ severity: 'error', code: 'PG_BACKTICK', message: 'Backticks (`) are invalid in PostgreSQL.', suggestion: 'Use double quotes (") for identifiers.' });
        }
        if (/\b(?:ifnull|nvl)\s*\(/i.test(cleaned)) {
          issues.push({ severity: 'error', code: 'PG_COALESCE', message: 'IFNULL()/NVL() is unsupported in PostgreSQL.', suggestion: 'Use COALESCE(a, b).' });
        }
        if (/\bqualify\b/i.test(cleaned)) {
          issues.push({ severity: 'error', code: 'PG_QUALIFY', message: 'QUALIFY is unsupported in PostgreSQL.', suggestion: 'Filter window functions in an outer SELECT or CTE.' });
        }
      } else if (d.includes('sql server') || d.includes('tsql')) {
        if (/\blimit\s+\d+/i.test(cleaned)) {
          issues.push({ severity: 'error', code: 'MSSQL_LIMIT', message: 'LIMIT N is invalid in SQL Server.', suggestion: 'Use SELECT TOP N or OFFSET ... FETCH NEXT N ROWS ONLY.' });
        }
        if (raw.includes('`')) {
          issues.push({ severity: 'warning', code: 'MSSQL_BACKTICK', message: 'Backticks (`) are not valid in SQL Server.', suggestion: 'Use square brackets [col] or double quotes.' });
        }
        if (/\bifnull\s*\(/i.test(cleaned)) {
          issues.push({ severity: 'error', code: 'MSSQL_ISNULL', message: 'IFNULL() is invalid in SQL Server.', suggestion: 'Use ISNULL(a, b) or COALESCE(a, b).' });
        }
      } else if (d.includes('mysql')) {
        if (/\bnvl\s*\(/i.test(cleaned)) {
          issues.push({ severity: 'error', code: 'MYSQL_NVL', message: 'NVL() is Oracle/Snowflake syntax.', suggestion: 'Use IFNULL(a, b) or COALESCE(a, b).' });
        }
        if (/\bilike\b/i.test(cleaned)) {
          issues.push({ severity: 'error', code: 'MYSQL_ILIKE', message: 'ILIKE is unsupported in MySQL.', suggestion: 'Use LIKE with case-insensitive collation or LOWER().' });
        }
        if (/\bqualify\b/i.test(cleaned)) {
          issues.push({ severity: 'error', code: 'MYSQL_QUALIFY', message: 'QUALIFY is unsupported in MySQL.', suggestion: 'Wrap window functions in a subquery/CTE.' });
        }
      }

      return issues;
    },

    renderSqlLintResultsHtml(issues) {
      if (!issues || issues.length === 0) {
        return `<div class="sql-lint-item is-ok">✓ No syntax or dialect issues detected.</div>`;
      }
      return issues.map(it => `
        <div class="sql-lint-item is-${it.severity}">
          <strong>${it.severity === 'error' ? '✕' : (it.severity === 'warning' ? '⚠' : 'ℹ')} ${this.escapeHtml(it.code)}</strong>
          <span>${this.escapeHtml(it.message)}</span>
          ${it.suggestion ? `<em class="sql-lint-tip">→ ${this.escapeHtml(it.suggestion)}</em>` : ''}
        </div>
      `).join('');
    },

    computeLineDiff(leftText, rightText) {
      const a = String(leftText || '').replace(/\r\n/g, '\n').split('\n');
      const b = String(rightText || '').replace(/\r\n/g, '\n').split('\n');
      const n = a.length;
      const m = b.length;

      // LCS table (guard for very large queries)
      if (n * m > 120000) {
        const out = [];
        const max = Math.max(n, m);
        for (let i = 0; i < max; i++) {
          if (i < n && i < m && a[i] === b[i]) out.push({ type: 'same', leftNum: i + 1, rightNum: i + 1, text: a[i] });
          else {
            if (i < n) out.push({ type: 'del', leftNum: i + 1, rightNum: null, text: a[i] });
            if (i < m) out.push({ type: 'add', leftNum: null, rightNum: i + 1, text: b[i] });
          }
        }
        return out;
      }

      const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
      for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
          dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
      }

      const diff = [];
      let i = 0, j = 0;
      while (i < n && j < m) {
        if (a[i] === b[j]) {
          diff.push({ type: 'same', leftNum: i + 1, rightNum: j + 1, text: a[i] });
          i++; j++;
        } else if (dp[i + 1][j] >= dp[i][j + 1]) {
          diff.push({ type: 'del', leftNum: i + 1, rightNum: null, text: a[i] });
          i++;
        } else {
          diff.push({ type: 'add', leftNum: null, rightNum: j + 1, text: b[j] });
          j++;
        }
      }
      while (i < n) { diff.push({ type: 'del', leftNum: i + 1, rightNum: null, text: a[i] }); i++; }
      while (j < m) { diff.push({ type: 'add', leftNum: null, rightNum: j + 1, text: b[j] }); j++; }
      return diff;
    },

    openSqlDiffModal(initialLeftIdx = 0) {
      if (this.currentView === 'editor' && this.currentDoc && typeof this.syncDocFromForm === 'function') {
        this.syncDocFromForm();
      }
      const sources = [];
      const curQueries = Array.isArray(this.currentDoc?.sqlQueries) ? this.currentDoc.sqlQueries : [];
      curQueries.forEach((q, idx) => {
        sources.push({ id: `cur:${idx}`, label: `Current Doc — Q${idx + 1}: ${q.title || 'Query'}`, sql: q.query || '' });
      });
      (this.sqlAssertions || []).slice(0, 30).forEach((q, idx) => {
        sources.push({ id: `lib:${idx}`, label: `SQL Library — ${q.title || q.id || 'Query'}`, sql: q.query || '' });
      });
      (this.documents || []).slice(0, 25).forEach(d => {
        if (this.currentDoc && d.id === this.currentDoc.id) return;
        const qs = Array.isArray(d.sqlQueries) ? d.sqlQueries : [];
        qs.slice(0, 3).forEach((q, qi) => {
          sources.push({ id: `doc:${d.id}:${qi}`, label: `${d.title || d.id} — Q${qi + 1}: ${q.title || 'Query'}`, sql: q.query || '' });
        });
      });
      sources.push({ id: 'custom', label: 'Custom / Pasted SQL', sql: '' });

      const optsHtml = (selectedId) => sources.map(s =>
        `<option value="${this.escapeHtml(s.id)}" ${s.id === selectedId ? 'selected' : ''}>${this.escapeHtml(s.label)}</option>`
      ).join('');

      const defaultLeft = sources[Math.min(initialLeftIdx, Math.max(0, sources.length - 1))]?.id || 'custom';
      const defaultRight = sources[Math.min(initialLeftIdx + 1, Math.max(0, sources.length - 1))]?.id || 'custom';

      const html = `
        <div class="sql-diff-modal-body">
          <div class="sql-diff-controls">
            <div class="form-group" style="margin-bottom:0;flex:1;min-width:200px;">
              <label class="form-label">Left (Original)</label>
              <select id="sql-diff-left-sel" class="form-control form-control-sm">${optsHtml(defaultLeft)}</select>
            </div>
            <div class="form-group" style="margin-bottom:0;flex:1;min-width:200px;">
              <label class="form-label">Right (Compare To)</label>
              <select id="sql-diff-right-sel" class="form-control form-control-sm">${optsHtml(defaultRight)}</select>
            </div>
          </div>
          <div class="sql-diff-inputs">
            <textarea id="sql-diff-left-txt" class="form-control sql-diff-textarea" rows="4" placeholder="Original SQL..."></textarea>
            <textarea id="sql-diff-right-txt" class="form-control sql-diff-textarea" rows="4" placeholder="Modified SQL..."></textarea>
          </div>
          <div class="sql-diff-stats" id="sql-diff-stats"></div>
          <div class="sql-diff-output" id="sql-diff-output"></div>
        </div>
      `;

      this.openModal('SQL Diff & Comparison', html, [
        { label: 'Close', class: 'btn-primary', action: () => this.closeModal() }
      ]);

      const leftSel = document.getElementById('sql-diff-left-sel');
      const rightSel = document.getElementById('sql-diff-right-sel');
      const leftTxt = document.getElementById('sql-diff-left-txt');
      const rightTxt = document.getElementById('sql-diff-right-txt');
      const statsEl = document.getElementById('sql-diff-stats');
      const outEl = document.getElementById('sql-diff-output');

      const loadSrc = (id, textarea) => {
        const found = sources.find(s => s.id === id);
        if (textarea && found && id !== 'custom') textarea.value = found.sql;
      };

      const renderDiff = () => {
        const rows = this.computeLineDiff(leftTxt?.value || '', rightTxt?.value || '');
        const adds = rows.filter(r => r.type === 'add').length;
        const dels = rows.filter(r => r.type === 'del').length;
        if (statsEl) {
          statsEl.innerHTML = `<span class="badge badge-passed">+${adds} added</span> <span class="badge badge-failed">-${dels} removed</span> <span class="badge badge-info">${rows.length} lines</span>`;
        }
        if (outEl) {
          outEl.innerHTML = rows.map(r => `
            <div class="sql-diff-line is-${r.type}">
              <span class="sql-diff-ln">${r.leftNum != null ? r.leftNum : ''}</span>
              <span class="sql-diff-ln">${r.rightNum != null ? r.rightNum : ''}</span>
              <span class="sql-diff-sig">${r.type === 'add' ? '+' : (r.type === 'del' ? '-' : ' ')}</span>
              <span class="sql-diff-code">${this.escapeHtml(r.text)}</span>
            </div>
          `).join('');
        }
      };

      loadSrc(defaultLeft, leftTxt);
      loadSrc(defaultRight, rightTxt);
      leftSel?.addEventListener('change', () => { loadSrc(leftSel.value, leftTxt); renderDiff(); });
      rightSel?.addEventListener('change', () => { loadSrc(rightSel.value, rightTxt); renderDiff(); });
      leftTxt?.addEventListener('input', renderDiff);
      rightTxt?.addEventListener('input', renderDiff);
      renderDiff();
    },

    // ====================================================================
    // FEATURE #4: BREAKDOWN TIMELINE / GANTT ROADMAP VIEW
    // ====================================================================

    parseActionDateValue(raw) {
      if (!raw || typeof raw !== 'string') return null;
      const s = raw.trim();
      if (!s) return null;
      let m;
      if ((m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/))) {
        const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
        return isNaN(d.getTime()) ? null : d;
      }
      if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) {
        const d = new Date(Date.UTC(+m[3], +m[1] - 1, +m[2]));
        return isNaN(d.getTime()) ? null : d;
      }
      if ((m = s.match(/^(\d{4})-(\d{1,2})$/))) {
        const d = new Date(Date.UTC(+m[1], +m[2] - 1, 1));
        return isNaN(d.getTime()) ? null : d;
      }
      if ((m = s.match(/^(\d{4})-Q([1-4])$/i))) {
        const d = new Date(Date.UTC(+m[1], (+m[2] - 1) * 3, 1));
        return isNaN(d.getTime()) ? null : d;
      }
      const parsed = new Date(s);
      if (!isNaN(parsed.getTime())) {
        return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
      }
      return null;
    },

    renderBreakdownTimeline(container, brk, visibleIndices, meta) {
      if (!container || !brk) return;
      const groupBy = this._brkTimelineGroupBy || 'hierarchy';
      const dated = [];
      const undated = [];

      visibleIndices.forEach(idx => {
        const it = brk.items[idx];
        const m = meta[idx] || { wbs: String(idx + 1), level: 0 };
        const d = this.parseActionDateValue(it.actionDate);
        if (d) dated.push({ idx, it, m, date: d });
        else undated.push({ idx, it, m });
      });

      const dayMs = 86400000;
      const toolbarHtml = `
        <div class="brk-timeline-toolbar">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-size:12px;font-weight:700;color:var(--text-color);">Timeline Grouping:</span>
            <div class="brk-view-toggle">
              <button type="button" class="brk-tl-grp-btn ${groupBy === 'hierarchy' ? 'active' : ''}" data-grp="hierarchy">Hierarchy</button>
              <button type="button" class="brk-tl-grp-btn ${groupBy === 'owner' ? 'active' : ''}" data-grp="owner">Owner</button>
              <button type="button" class="brk-tl-grp-btn ${groupBy === 'actionType' ? 'active' : ''}" data-grp="actionType">Action Type</button>
            </div>
          </div>
          <span class="badge badge-info">${dated.length} scheduled • ${undated.length} unscheduled</span>
        </div>
      `;

      let bodyHtml = '';
      if (dated.length === 0) {
        bodyHtml = `<div class="brk-timeline-empty">No items have a scheduled <strong>Action Date</strong> yet. Assign a date below to plot them on the roadmap timeline.</div>`;
      } else {
        const times = dated.map(d => d.date.getTime());
        const minT = Math.min(...times) - 2 * dayMs;
        const maxT = Math.max(...times) + 4 * dayMs;
        const span = Math.max(7 * dayMs, maxT - minT);

        const ticks = [];
        for (let i = 0; i <= 4; i++) {
          const td = new Date(minT + (span * i) / 4);
          ticks.push({ pct: i * 25, label: td.toISOString().slice(0, 10) });
        }

        const groups = new Map();
        dated.forEach(entry => {
          const gk = groupBy === 'owner'
            ? (entry.it.owner || 'Unassigned')
            : (groupBy === 'actionType' ? (entry.it.actionType || 'General') : 'Roadmap');
          if (!groups.has(gk)) groups.set(gk, []);
          groups.get(gk).push(entry);
        });

        const axisHtml = `
          <div class="brk-timeline-axis-row">
            <div class="brk-timeline-label-col"><strong>Item / WBS</strong></div>
            <div class="brk-timeline-axis">
              ${ticks.map(tk => `<span class="brk-timeline-tick" style="left:${tk.pct}%;">${tk.label}</span>`).join('')}
            </div>
          </div>
        `;

        const groupsHtml = Array.from(groups.entries()).map(([gName, entries]) => {
          const gHead = groupBy !== 'hierarchy' ? `<div class="brk-timeline-group-head">${this.escapeHtml(gName)} (${entries.length})</div>` : '';
          const rows = entries.map(({ idx, it, m, date }) => {
            const pct = Math.max(2, Math.min(92, ((date.getTime() - minT) / span) * 100));
            const color = colorForKey(groupBy === 'owner' ? it.owner : (groupBy === 'actionType' ? it.actionType : m.wbs.split('.')[0]));
            return `
              <div class="brk-timeline-row">
                <div class="brk-timeline-label-col">
                  <span class="brk-timeline-wbs">${this.escapeHtml(m.wbs)}</span>
                  <span class="brk-timeline-item-title" title="${this.escapeHtml(it.title || 'Untitled')}">${this.escapeHtml(it.title || 'Untitled')}</span>
                </div>
                <div class="brk-timeline-track">
                  <div class="brk-timeline-bar" style="left:${pct.toFixed(1)}%;background:${color};" title="${this.escapeHtml(`${m.wbs} ${it.title || ''} (${it.actionDate || ''})`)}" data-tidx="${idx}">
                    <span class="brk-timeline-bar-text">${this.escapeHtml(date.toISOString().slice(5, 10))}</span>
                  </div>
                </div>
              </div>
            `;
          }).join('');
          return gHead + rows;
        }).join('');

        bodyHtml = `<div class="brk-timeline-chart">${axisHtml}${groupsHtml}</div>`;
      }

      const unscheduledHtml = undated.length > 0 ? `
        <div class="brk-timeline-unscheduled">
          <div class="brk-timeline-unsched-title">Unscheduled Items (set an Action Date to plot)</div>
          <div class="brk-timeline-unsched-list">
            ${undated.map(({ idx, it, m }) => `
              <div class="brk-timeline-unsched-row">
                <span><strong>${this.escapeHtml(m.wbs)}</strong> ${this.escapeHtml(it.title || 'Untitled')}</span>
                <input type="date" class="form-control form-control-sm brk-tl-set-date" data-idx="${idx}" aria-label="Set action date for ${this.escapeHtml(it.title || 'item')}">
              </div>
            `).join('')}
          </div>
        </div>
      ` : '';

      container.innerHTML = `<div class="brk-timeline-wrap">${toolbarHtml}${bodyHtml}${unscheduledHtml}</div>`;

      container.querySelectorAll('.brk-tl-grp-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          this._brkTimelineGroupBy = btn.dataset.grp;
          this.renderBreakdownItems();
        });
      });

      container.querySelectorAll('.brk-tl-set-date').forEach(inp => {
        inp.addEventListener('change', () => {
          const i = parseInt(inp.dataset.idx, 10);
          if (brk.items[i] && inp.value) {
            brk.items[i].actionDate = inp.value;
            this.renderBreakdownItems();
            this.refreshBreakdownAnalytics?.();
          }
        });
      });
    },

    drawBreakdownTimelineToPdf(pdf, brk, opts = {}) {
      if (!brk || !Array.isArray(brk.items)) return opts.y || 40;
      const hInfo = typeof this.computeBreakdownHierarchy === 'function'
        ? this.computeBreakdownHierarchy(brk.items)
        : { meta: brk.items.map((_, i) => ({ wbs: String(i + 1), level: 0 })) };

      const dated = [];
      brk.items.forEach((it, idx) => {
        const d = this.parseActionDateValue(it.actionDate);
        if (d) dated.push({ it, m: hInfo.meta[idx] || { wbs: String(idx + 1) }, date: d });
      });
      if (dated.length === 0) return opts.y || 40;

      const margin = opts.margin || 36;
      const contentWidth = opts.contentWidth || (pdf.internal.pageSize.getWidth() - margin * 2);
      const border = opts.borderLight || [226, 232, 240];
      const inkDark = opts.inkDark || [30, 41, 59];
      const inkMuted = opts.inkMuted || [100, 116, 139];
      const primaryRgb = opts.primaryRgb || [91, 92, 230];
      const shown = dated.slice(0, 12);
      const cardH = 38 + shown.length * 18;

      if (typeof opts.ensureSpace === 'function') opts.ensureSpace(cardH + 26);
      if (typeof opts.drawSectionHeader === 'function') opts.drawSectionHeader('Roadmap Timeline (By Action Date)', 'chart');

      let y = opts.y;
      if (typeof opts.ensureSpace === 'function') {
        // drawSectionHeader updates parent closure y; read fallback safely
        y = opts.getY ? opts.getY() : y;
      }

      pdf.setFillColor(255, 255, 255);
      pdf.setDrawColor(border[0], border[1], border[2]);
      pdf.roundedRect(margin, y, contentWidth, cardH, 6, 6, 'FD');

      const dayMs = 86400000;
      const minT = Math.min(...shown.map(s => s.date.getTime())) - 2 * dayMs;
      const maxT = Math.max(...shown.map(s => s.date.getTime())) + 4 * dayMs;
      const span = Math.max(7 * dayMs, maxT - minT);

      const labelColW = 148;
      const trackX = margin + labelColW + 10;
      const trackW = contentWidth - labelColW - 22;

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(6.5);
      pdf.setTextColor(inkMuted[0], inkMuted[1], inkMuted[2]);
      for (let i = 0; i <= 3; i++) {
        const td = new Date(minT + (span * i) / 3).toISOString().slice(0, 10);
        const tx = trackX + (trackW * i) / 3;
        pdf.text(td, i === 3 ? tx - 32 : tx, y + 16);
      }

      shown.forEach((s, ri) => {
        const ry = y + 28 + ri * 18;
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(6.8);
        pdf.setTextColor(inkDark[0], inkDark[1], inkDark[2]);
        const lbl = pdf.splitTextToSize(safeAscii(`${s.m.wbs} ${s.it.title || 'Item'}`), labelColW - 4)[0] || '';
        pdf.text(lbl, margin + 8, ry + 6);

        pdf.setFillColor(241, 245, 249);
        pdf.roundedRect(trackX, ry, trackW, 9, 3, 3, 'F');

        const ratio = (s.date.getTime() - minT) / span;
        const bx = trackX + Math.max(0, Math.min(trackW - 44, ratio * trackW));
        pdf.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        pdf.roundedRect(bx, ry, 44, 9, 3, 3, 'F');

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(5.5);
        pdf.setTextColor(255, 255, 255);
        pdf.text(s.date.toISOString().slice(5, 10), bx + 11, ry + 6.4);
      });

      return y + cardH + 16;
    },

    // ====================================================================
    // FEATURE #5: GLOBAL CROSS-DOCUMENT TABLE IMPACT SEARCH
    // ====================================================================

    findTableImpact(queryStr) {
      const q = String(queryStr || '').trim().toLowerCase();
      const docMatches = [];
      const sqlLibMatches = [];
      if (!q) return { query: '', docs: docMatches, sqlLibrary: sqlLibMatches };

      const bareTable = q.includes('.') ? q.split('.').pop() : q;

      (this.documents || []).forEach(doc => {
        const matchedIn = new Set();
        const ds = doc.dataSource || {};
        const entries = Array.isArray(ds.tableEntries) ? ds.tableEntries : [];
        entries.forEach(e => {
          const fp = formatEntryPath(e).toLowerCase();
          if (fp && (fp.includes(q) || (bareTable && fp.endsWith(`.${bareTable}`)))) matchedIn.add('Data Sources');
        });
        (Array.isArray(ds.tables) ? ds.tables : []).forEach(t => {
          if (String(t || '').toLowerCase().includes(bareTable)) matchedIn.add('Data Sources');
        });
        const sqlList = Array.isArray(doc.sqlQueries) ? doc.sqlQueries : [];
        sqlList.forEach(sq => {
          if (String(sq.query || '').toLowerCase().includes(q) || (bareTable && String(sq.query || '').toLowerCase().includes(bareTable))) {
            matchedIn.add('SQL Query');
          }
        });
        if (doc.sqlQuery && String(doc.sqlQuery).toLowerCase().includes(bareTable)) matchedIn.add('SQL Query');

        const brkTbls = doc.breakdown?.technical?.tableEntries || [];
        brkTbls.forEach(e => {
          const fp = formatEntryPath(e).toLowerCase();
          if (fp && (fp.includes(q) || (bareTable && fp.endsWith(`.${bareTable}`)))) matchedIn.add('Breakdown');
        });
        const brkSnips = doc.breakdown?.technical?.snippets || [];
        brkSnips.forEach(sn => {
          if (String(sn.code || '').toLowerCase().includes(bareTable)) matchedIn.add('Breakdown');
        });
        if (doc.notes && String(doc.notes).toLowerCase().includes(bareTable)) matchedIn.add('Notes');

        if (matchedIn.size > 0) {
          docMatches.push({
            id: doc.id,
            title: doc.title || doc.id,
            status: doc.status || 'Draft',
            docMode: doc.docMode || 'spec',
            matchedIn: Array.from(matchedIn)
          });
        }
      });

      (this.sqlAssertions || []).forEach(sq => {
        const hay = `${sq.title || ''} ${sq.query || ''} ${sq.table || ''}`.toLowerCase();
        if (hay.includes(q) || (bareTable && hay.includes(bareTable))) {
          sqlLibMatches.push({
            id: sq.id || '',
            title: sq.title || sq.id || 'SQL Query',
            dialect: sq.dialect || 'SQL'
          });
        }
      });

      return { query: queryStr, docs: docMatches, sqlLibrary: sqlLibMatches };
    },

    openTableImpactModal(initialQuery = '') {
      const html = `
        <div class="impact-modal-body">
          <div class="impact-search-row">
            <input type="text" id="impact-search-input" class="form-control" value="${this.escapeHtml(initialQuery)}" placeholder="Search table path (e.g. hive.raw.table_name or orders)...">
          </div>
          <div class="impact-summary" id="impact-summary"></div>
          <div class="impact-results" id="impact-results"></div>
        </div>
      `;

      this.openModal('Where Is This Table Used? (Impact Search)', html, [
        { label: 'Close', class: 'btn-primary', action: () => this.closeModal() }
      ]);

      const inp = document.getElementById('impact-search-input');
      const sumEl = document.getElementById('impact-summary');
      const resEl = document.getElementById('impact-results');

      const render = () => {
        const q = (inp?.value || '').trim();
        if (!q) {
          if (sumEl) sumEl.textContent = 'Enter a catalog, schema, or table name to scan all saved Documents and SQL Library queries.';
          if (resEl) resEl.innerHTML = '';
          return;
        }
        const r = this.findTableImpact(q);
        if (sumEl) {
          sumEl.innerHTML = `Found <strong>${r.docs.length}</strong> Document${r.docs.length === 1 ? '' : 's'} &bull; <strong>${r.sqlLibrary.length}</strong> SQL Library Querie${r.sqlLibrary.length === 1 ? '' : 's'}`;
        }
        if (resEl) {
          if (r.docs.length === 0 && r.sqlLibrary.length === 0) {
            resEl.innerHTML = `<div class="impact-empty">No references found for "<strong>${this.escapeHtml(q)}</strong>".</div>`;
            return;
          }
          const docCards = r.docs.map(d => `
            <div class="impact-result-card">
              <div style="min-width:0;flex:1;">
                <div class="impact-result-title">📄 ${this.escapeHtml(d.title)}</div>
                <div class="impact-result-meta">
                  <span>${this.escapeHtml(d.id)}</span>
                  ${d.matchedIn.map(m => `<span class="impact-match-badge">${this.escapeHtml(m)}</span>`).join('')}
                </div>
              </div>
              <button type="button" class="btn btn-outline btn-xs btn-impact-open-doc" data-doc-id="${this.escapeHtml(d.id)}" data-target-tab="${d.matchedIn.includes('Data Sources') ? 'tab-sources' : 'tab-sql'}">Open →</button>
            </div>
          `).join('');
          const sqlCards = r.sqlLibrary.map(s => `
            <div class="impact-result-card">
              <div style="min-width:0;flex:1;">
                <div class="impact-result-title">💾 ${this.escapeHtml(s.title)}</div>
                <div class="impact-result-meta">
                  <span class="impact-match-badge">SQL Library</span>
                  <span>${this.escapeHtml(s.dialect)}</span>
                </div>
              </div>
              <button type="button" class="btn btn-outline btn-xs btn-impact-open-sql">Open →</button>
            </div>
          `).join('');
          resEl.innerHTML = docCards + sqlCards;

          resEl.querySelectorAll('.btn-impact-open-doc').forEach(btn => {
            btn.addEventListener('click', () => {
              const target = (this.documents || []).find(d => d.id === btn.dataset.docId);
              if (!target) return;
              this.closeModal();
              this.currentDoc = JSON.parse(JSON.stringify(target));
              this.currentDoc._originalId = target.id;
              this.currentEditorTab = btn.dataset.targetTab || 'tab-sources';
              this.navigateTo('editor', { activeTab: this.currentEditorTab });
            });
          });
          resEl.querySelectorAll('.btn-impact-open-sql').forEach(btn => {
            btn.addEventListener('click', () => {
              this.closeModal();
              this.navigateTo('sql-library');
            });
          });
        }
      };

      inp?.addEventListener('input', render);
      render();
      setTimeout(() => inp?.focus(), 20);
    },

    // ====================================================================
    // FEATURE #6: LIVE SPLIT-SCREEN DOCUMENT / PDF PREVIEW MODE
    // ====================================================================

    toggleEditorSplitPreview(forceState) {
      const next = typeof forceState === 'boolean' ? forceState : !this._editorSplitPreview;
      this._editorSplitPreview = next;
      const layout = document.getElementById('editor-workspace-layout');
      const btn = document.getElementById('editor-btn-split-preview');
      if (layout) layout.classList.toggle('split-preview-active', next);
      if (btn) btn.classList.toggle('active', next);
      if (next) this.refreshLiveSplitPreview();
    },

    scheduleLiveSplitPreviewRefresh() {
      if (!this._editorSplitPreview) return;
      clearTimeout(this._splitPreviewTimer);
      this._splitPreviewTimer = setTimeout(() => {
        if (this.currentView === 'editor' && this.currentDoc) {
          this.syncDocFromForm?.();
          this.refreshLiveSplitPreview();
        }
      }, 220);
    },

    renderLiveSplitPreviewHtml(doc) {
      if (!doc) return '<div class="live-preview-empty">No document loaded.</div>';
      const entries = (doc.dataSource && Array.isArray(doc.dataSource.tableEntries)) ? doc.dataSource.tableEntries : [];
      const queries = Array.isArray(doc.sqlQueries) ? doc.sqlQueries : [];
      const graph = this.extractLineageGraph(doc);
      const hasBrk = doc.breakdown && Array.isArray(doc.breakdown.items) && doc.breakdown.items.length > 0 && (doc.enabledModules || []).includes('breakdown');
      const safeNotes = typeof this.sanitizeRichHtml === 'function' ? this.sanitizeRichHtml(doc.notes || '') : this.escapeHtml(doc.notes || '');
      const hasNotesText = Boolean(String(doc.notes || '').replace(/<[^>]+>/g, '').trim());

      return `
        <div class="live-preview-sheet">
          <div class="lp-topbar">
            <div>
              <strong>${this.escapeHtml(this.config?.appName || 'Data Workspace Hub')}</strong>
              <span class="lp-meta-chip">${this.escapeHtml(doc.id || 'DRAFT')}</span>
            </div>
            <span class="lp-status-pill">${this.escapeHtml(doc.status || 'Draft')} &bull; v${this.escapeHtml(doc.version || '1.0')}</span>
          </div>

          <h2 class="lp-title">${this.escapeHtml(doc.title || 'Untitled Document')}</h2>
          <div class="lp-submeta">
            <span>Owner: ${this.escapeHtml(doc.owner || 'Unassigned')}</span>
            <span>Domain: ${this.escapeHtml(doc.businessDomain || '—')}</span>
            <span>Type: ${this.escapeHtml(doc.documentType || doc.validationType || 'Specification')}</span>
          </div>

          ${doc.executiveSummary ? `<div class="lp-summary-banner">${this.escapeHtml(doc.executiveSummary)}</div>` : ''}

          <div class="lp-section">
            <div class="lp-sec-heading">1. Target Table Paths</div>
            ${entries.length > 0 ? `
              <table class="lp-table">
                <thead><tr><th>#</th><th>Catalog</th><th>Schema</th><th>Table</th><th>Full Path</th></tr></thead>
                <tbody>
                  ${entries.map((e, i) => `<tr><td>${i + 1}</td><td>${this.escapeHtml(e.catalog || '—')}</td><td>${this.escapeHtml(e.schema || '—')}</td><td>${this.escapeHtml(e.table || '—')}</td><td><strong>${this.escapeHtml(formatEntryPath(e) || '—')}</strong></td></tr>`).join('')}
                </tbody>
              </table>
            ` : `<div class="lp-muted">No target table paths configured yet.</div>`}
          </div>

          ${graph.nodes.length >= 2 ? `
            <div class="lp-section">
              <div class="lp-sec-heading">Table Lineage</div>
              <div class="lp-lineage-box">${this.renderLineageGraphSvg(graph, { zoom: 0.72 })}</div>
            </div>
          ` : ''}

          ${hasBrk ? `
            <div class="lp-section">
              <div class="lp-sec-heading">Breakdown Structure (${doc.breakdown.items.length} items)</div>
              <ul class="lp-brk-list">
                ${doc.breakdown.items.slice(0, 18).map(it => `<li style="margin-left:${Math.min(3, it.level || 0) * 14}px;">${this.escapeHtml(it.title || 'Untitled')}${it.actionDate ? ` <span class="lp-muted">(${this.escapeHtml(it.actionDate)})</span>` : ''}</li>`).join('')}
              </ul>
            </div>
          ` : ''}

          ${queries.length > 0 ? `
            <div class="lp-section">
              <div class="lp-sec-heading">2. SQL Workbench (${queries.length})</div>
              ${queries.map((q, idx) => `
                <div class="lp-sql-card">
                  <div class="lp-sql-head"><span>&lt;/&gt; ${this.escapeHtml(q.title || `Query ${idx + 1}`)}</span><span>${this.escapeHtml(q.dialect || 'SQL')}</span></div>
                  <pre class="lp-sql-pre">${this.escapeHtml(q.query || '')}</pre>
                </div>
              `).join('')}
            </div>
          ` : ''}

          ${hasNotesText ? `
            <div class="lp-section">
              <div class="lp-sec-heading">Notes</div>
              <div class="lp-notes-body">${safeNotes}</div>
            </div>
          ` : ''}
        </div>
      `;
    },

    refreshLiveSplitPreview() {
      const pane = document.getElementById('studio-split-preview-pane');
      if (!pane || !this.currentDoc) return;
      pane.innerHTML = `
        <div class="split-preview-header">
          <strong>Live Preview</strong>
          <div style="display:flex;gap:6px;align-items:center;">
            <button type="button" class="btn btn-outline btn-xs" id="btn-split-exact-pdf">👁️ Exact PDF</button>
            <button type="button" class="btn btn-outline btn-xs" id="btn-split-close-preview" title="Close live preview">✕</button>
          </div>
        </div>
        <div class="split-preview-scroll">${this.renderLiveSplitPreviewHtml(this.currentDoc)}</div>
      `;
      document.getElementById('btn-split-exact-pdf')?.addEventListener('click', () => {
        this.syncDocFromForm?.();
        this.previewDocumentPdf?.(this.currentDoc);
      });
      document.getElementById('btn-split-close-preview')?.addEventListener('click', () => {
        this.toggleEditorSplitPreview(false);
      });
    },

    // ====================================================================
    // FEATURE #8: CUSTOM REUSABLE DOCUMENT & SECTION TEMPLATES
    // ====================================================================

    openSaveAsTemplateModal(doc) {
      const target = doc || this.currentDoc;
      if (!target) return;
      if (target === this.currentDoc) this.syncDocFromForm?.();

      const activeProf = target.teamProfile || this.getActiveProfileKey?.() || 'data_analysis';
      const html = `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label required">Template Name</label>
            <input type="text" id="cust-tpl-name" class="form-control" value="${this.escapeHtml(target.title ? `${target.title} Template` : '')}" placeholder="e.g. Monthly Revenue Spec">
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label">Description</label>
            <textarea id="cust-tpl-desc" class="form-control" rows="2" placeholder="What is this reusable template for?">${this.escapeHtml(target.executiveSummary || '')}</textarea>
          </div>
          <div class="grid-cols-3" style="gap:10px;">
            <div class="form-group" style="margin-bottom:0;">
              <label class="form-label">Profile</label>
              <select id="cust-tpl-profile" class="form-control form-control-sm">
                <option value="data_analysis" ${activeProf === 'data_analysis' ? 'selected' : ''}>Data Analysis</option>
                <option value="data_quality" ${activeProf === 'data_quality' ? 'selected' : ''}>Data Quality</option>
                <option value="data_engineering" ${activeProf === 'data_engineering' ? 'selected' : ''}>Data Engineering</option>
                <option value="data_modelling" ${activeProf === 'data_modelling' ? 'selected' : ''}>Data Modelling</option>
              </select>
            </div>
            <div class="form-group" style="margin-bottom:0;">
              <label class="form-label">Icon</label>
              <select id="cust-tpl-icon" class="form-control form-control-sm">
                <option value="⭐">⭐ Star</option>
                <option value="📊">📊 Chart</option>
                <option value="🛡️">🛡️ Shield</option>
                <option value="⚙️">⚙️ Gear</option>
                <option value="🧩">🧩 Breakdown</option>
                <option value="📐">📐 Model</option>
              </select>
            </div>
            <div class="form-group" style="margin-bottom:0;">
              <label class="form-label">Color</label>
              <select id="cust-tpl-color" class="form-control form-control-sm">
                <option value="indigo">Indigo</option>
                <option value="emerald">Emerald</option>
                <option value="amber">Amber</option>
                <option value="blue">Blue</option>
                <option value="violet">Violet</option>
              </select>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;padding-top:4px;">
            <label class="hub-check-row"><input type="checkbox" id="cust-tpl-inc-tables" checked> Include Target Table Paths</label>
            <label class="hub-check-row"><input type="checkbox" id="cust-tpl-inc-sql" checked> Include SQL Queries</label>
            <label class="hub-check-row"><input type="checkbox" id="cust-tpl-inc-brk" checked> Include Breakdown Structure</label>
            <label class="hub-check-row"><input type="checkbox" id="cust-tpl-inc-notes" checked> Include Notes Skeleton</label>
          </div>
        </div>
      `;

      this.openModal('Save as Reusable Template', html, [
        { label: 'Cancel', class: 'btn-outline', action: () => this.closeModal() },
        {
          label: 'Save Template',
          class: 'btn-primary',
          action: async () => {
            const name = (document.getElementById('cust-tpl-name')?.value || '').trim();
            if (!name) {
              this.showToast('Please enter a template name', 'warning');
              return;
            }
            await this.saveDocumentAsCustomTemplate(target, {
              name,
              description: (document.getElementById('cust-tpl-desc')?.value || '').trim(),
              teamProfile: document.getElementById('cust-tpl-profile')?.value || activeProf,
              icon: document.getElementById('cust-tpl-icon')?.value || '⭐',
              color: document.getElementById('cust-tpl-color')?.value || 'indigo',
              includeTables: Boolean(document.getElementById('cust-tpl-inc-tables')?.checked),
              includeSql: Boolean(document.getElementById('cust-tpl-inc-sql')?.checked),
              includeBreakdown: Boolean(document.getElementById('cust-tpl-inc-brk')?.checked),
              includeNotes: Boolean(document.getElementById('cust-tpl-inc-notes')?.checked)
            });
            this.closeModal();
          }
        }
      ]);
    },

    async saveDocumentAsCustomTemplate(doc, opts = {}) {
      const tpl = {
        id: `tpl-custom-${Date.now()}`,
        isCustom: true,
        name: opts.name || doc.title || 'Custom Template',
        description: opts.description || doc.executiveSummary || 'Reusable workspace template',
        teamProfile: opts.teamProfile || doc.teamProfile || 'data_analysis',
        icon: opts.icon || '⭐',
        color: opts.color || 'indigo',
        docMode: doc.docMode || 'spec',
        breakdownMode: doc.breakdownMode || 'wbs',
        enabledModules: Array.isArray(doc.enabledModules) ? [...doc.enabledModules] : ['meta', 'sources', 'sql', 'screenshots', 'governance', 'notes'],
        validationType: doc.validationType || '',
        documentType: doc.documentType || '',
        sqlDialect: doc.sqlDialect || 'Trino',
        tableEntries: opts.includeTables && Array.isArray(doc.dataSource?.tableEntries)
          ? JSON.parse(JSON.stringify(doc.dataSource.tableEntries))
          : [],
        sqlQueries: opts.includeSql && Array.isArray(doc.sqlQueries)
          ? JSON.parse(JSON.stringify(doc.sqlQueries))
          : [],
        breakdownItems: opts.includeBreakdown && Array.isArray(doc.breakdown?.items)
          ? JSON.parse(JSON.stringify(doc.breakdown.items))
          : [],
        notes: opts.includeNotes ? (doc.notes || '') : '',
        createdAt: new Date().toISOString()
      };

      if (!Array.isArray(this.templates)) this.templates = [];
      this.templates.unshift(tpl);
      try {
        await this.dbPut('templates', tpl);
      } catch (e) {
        console.warn('Could not persist template to IndexedDB:', e);
      }
      this.showToast(`Saved custom template "${tpl.name}" to Dashboard`, 'success');
      return tpl;
    },

    async deleteCustomHubTemplate(tplId) {
      if (!tplId) return false;
      this.templates = (this.templates || []).filter(t => t.id !== tplId);
      try {
        await this.dbDelete('templates', tplId);
      } catch (e) {}
      this.showToast('Custom template deleted', 'info');
      if (this.currentView === 'dashboard') this.renderDashboard(document.getElementById('main-content-view'));
      return true;
    },

    applyCustomTemplateToNewDoc(customTpl, overrides = {}) {
      const mode = customTpl.docMode === 'breakdown' ? 'breakdown' : 'spec';
      const doc = typeof this.createUnifiedDocument === 'function'
        ? this.createUnifiedDocument(mode, customTpl.breakdownMode || 'wbs', {
            title: overrides.title || '',
            executiveSummary: overrides.executiveSummary || customTpl.description || '',
            teamProfile: overrides.teamProfile || customTpl.teamProfile || 'data_analysis'
          })
        : { id: `DOC-${Date.now()}`, title: overrides.title || '', dataSource: { tableEntries: [], tables: [] }, sqlQueries: [], notes: '' };

      doc.enabledModules = Array.isArray(customTpl.enabledModules) ? [...customTpl.enabledModules] : doc.enabledModules;
      doc.validationType = customTpl.validationType || doc.validationType;
      doc.documentType = customTpl.documentType || doc.documentType;
      doc.sqlDialect = customTpl.sqlDialect || doc.sqlDialect || 'Trino';
      doc.notes = customTpl.notes || '';

      const mergedTables = [
        ...(Array.isArray(customTpl.tableEntries) ? JSON.parse(JSON.stringify(customTpl.tableEntries)) : []),
        ...(Array.isArray(overrides.extraTableEntries) ? overrides.extraTableEntries : [])
      ];
      doc.dataSource = doc.dataSource || {};
      doc.dataSource.tableEntries = mergedTables.map((e, i) => ({ id: `tbl-${Date.now()}-${i}`, catalog: e.catalog || '', schema: e.schema || '', table: e.table || '' }));
      this.syncLegacyDataSourceFields?.(doc);

      if (Array.isArray(customTpl.sqlQueries) && customTpl.sqlQueries.length > 0) {
        doc.sqlQueries = JSON.parse(JSON.stringify(customTpl.sqlQueries));
        doc.sqlQuery = doc.sqlQueries[0]?.query || '';
      }

      if (Array.isArray(customTpl.breakdownItems) && customTpl.breakdownItems.length > 0) {
        if (!doc.breakdown && typeof this.createDefaultBreakdown === 'function') {
          doc.breakdown = this.createDefaultBreakdown(customTpl.breakdownMode || 'wbs');
        }
        if (doc.breakdown) {
          doc.breakdown.items = customTpl.breakdownItems.map((it, i) => Object.assign({}, JSON.parse(JSON.stringify(it)), { id: `it-${Date.now()}-${i}` }));
        }
      }

      this.ensureUnifiedDocStructure?.(doc);
      this.syncUnifiedBreakdownIntoDoc?.(doc);
      return doc;
    },

    // ====================================================================
    // FEATURE #9: SMART EXPORT PACK (NOTION, CONFLUENCE, DOCX, HTML)
    // ====================================================================

    generateNotionMarkdown(doc) {
      const target = doc || this.currentDoc;
      if (!target) return '';
      const entries = (target.dataSource && Array.isArray(target.dataSource.tableEntries)) ? target.dataSource.tableEntries : [];
      const queries = Array.isArray(target.sqlQueries) ? target.sqlQueries : [];
      const graph = this.extractLineageGraph(target);
      const lines = [];

      lines.push(`# ${target.title || 'Untitled Document'}`);
      lines.push('');
      lines.push(`> **ID:** \`${target.id || 'DRAFT'}\` | **Status:** ${target.status || 'Draft'} | **Version:** v${target.version || '1.0'} | **Owner:** ${target.owner || 'Unassigned'}`);
      lines.push('');
      if (target.executiveSummary) {
        lines.push('## Executive Summary');
        lines.push(target.executiveSummary);
        lines.push('');
      }
      lines.push('## 1. Target Table Paths');
      if (entries.length > 0) {
        lines.push('| # | Catalog | Schema | Table | Full Path |');
        lines.push('| --- | --- | --- | --- | --- |');
        entries.forEach((e, i) => {
          lines.push(`| ${i + 1} | ${e.catalog || '—'} | ${e.schema || '—'} | ${e.table || '—'} | \`${formatEntryPath(e) || '—'}\` |`);
        });
      } else {
        lines.push('_No target table paths specified._');
      }
      lines.push('');

      if (graph.nodes.length >= 2 && graph.edges.length >= 1) {
        lines.push('## Table Lineage Diagram');
        lines.push('```mermaid');
        lines.push('flowchart LR');
        const idMap = new Map();
        graph.nodes.forEach((n, i) => idMap.set(n.id, `N${i}`));
        graph.nodes.forEach(n => lines.push(`  ${idMap.get(n.id)}["${safeAscii(n.label)}"]`));
        graph.edges.forEach(e => lines.push(`  ${idMap.get(e.from)} --> ${idMap.get(e.to)}`));
        lines.push('```');
        lines.push('');
      }

      if (target.breakdown && Array.isArray(target.breakdown.items) && target.breakdown.items.length > 0) {
        lines.push('## Breakdown Structure');
        target.breakdown.items.forEach(it => {
          const indent = '  '.repeat(Math.min(4, it.level || 0));
          const extra = [it.owner, it.actionType, it.actionDate].filter(Boolean).join(' • ');
          lines.push(`${indent}- **${it.title || 'Untitled'}**${extra ? ` _(${extra})_` : ''}`);
        });
        lines.push('');
      }

      if (queries.length > 0) {
        lines.push('## 2. SQL Workbench');
        queries.forEach((q, idx) => {
          lines.push(`<details><summary><strong>${q.title || `Query ${idx + 1}`}</strong> (${q.dialect || 'SQL'})</summary>`);
          lines.push('');
          lines.push('```sql');
          lines.push(q.query || '');
          lines.push('```');
          lines.push('');
          lines.push('</details>');
          lines.push('');
        });
      }

      const plainNotes = typeof this.htmlToPlainText === 'function' ? this.htmlToPlainText(target.notes) : String(target.notes || '').replace(/<[^>]+>/g, '');
      if (plainNotes && plainNotes.trim()) {
        lines.push('## Notes');
        lines.push(plainNotes.trim());
        lines.push('');
      }
      return lines.join('\n');
    },

    generateConfluenceWiki(doc) {
      const target = doc || this.currentDoc;
      if (!target) return '';
      const entries = (target.dataSource && Array.isArray(target.dataSource.tableEntries)) ? target.dataSource.tableEntries : [];
      const queries = Array.isArray(target.sqlQueries) ? target.sqlQueries : [];
      const lines = [];

      lines.push(`h1. ${target.title || 'Untitled Document'}`);
      lines.push(`*ID:* {{${target.id || 'DRAFT'}}} | *Status:* ${target.status || 'Draft'} | *Version:* v${target.version || '1.0'} | *Owner:* ${target.owner || 'Unassigned'}`);
      lines.push('');
      if (target.executiveSummary) {
        lines.push('{panel:title=Executive Summary|borderColor=#5B5CE6|titleBGColor=#EEF0FE}');
        lines.push(target.executiveSummary);
        lines.push('{panel}');
        lines.push('');
      }
      lines.push('h2. 1. Target Table Paths');
      if (entries.length > 0) {
        lines.push('||#||Catalog||Schema||Table||Full Path||');
        entries.forEach((e, i) => {
          lines.push(`|${i + 1}|${e.catalog || '-'}|${e.schema || '-'}|${e.table || '-'}|{{${formatEntryPath(e) || '-'}}}|`);
        });
      } else {
        lines.push('_No target table paths configured._');
      }
      lines.push('');

      if (target.breakdown && Array.isArray(target.breakdown.items) && target.breakdown.items.length > 0) {
        lines.push('h2. Breakdown Structure');
        target.breakdown.items.forEach(it => {
          const stars = '*'.repeat(Math.min(4, (it.level || 0) + 1));
          const extra = [it.owner, it.actionType, it.actionDate].filter(Boolean).join(' | ');
          lines.push(`${stars} *${it.title || 'Untitled'}*${extra ? ` (${extra})` : ''}`);
        });
        lines.push('');
      }

      if (queries.length > 0) {
        lines.push('h2. 2. SQL Workbench');
        queries.forEach((q, idx) => {
          lines.push(`{code:sql|title=${q.title || `Query ${idx + 1}`}|collapse=false}`);
          lines.push(q.query || '');
          lines.push('{code}');
          lines.push('');
        });
      }

      const plainNotes = typeof this.htmlToPlainText === 'function' ? this.htmlToPlainText(target.notes) : String(target.notes || '').replace(/<[^>]+>/g, '');
      if (plainNotes && plainNotes.trim()) {
        lines.push('{info:title=Notes}');
        lines.push(plainNotes.trim());
        lines.push('{info}');
      }
      return lines.join('\n');
    },

    generateDocxArrayBuffer(doc) {
      const target = doc || this.currentDoc || {};
      const entries = (target.dataSource && Array.isArray(target.dataSource.tableEntries)) ? target.dataSource.tableEntries : [];
      const queries = Array.isArray(target.sqlQueries) ? target.sqlQueries : [];
      const brkItems = (target.breakdown && Array.isArray(target.breakdown.items)) ? target.breakdown.items : [];
      const plainNotes = typeof this.htmlToPlainText === 'function' ? this.htmlToPlainText(target.notes) : String(target.notes || '').replace(/<[^>]+>/g, '');

      const pRun = (txt, opts = {}) => {
        const rPr = [];
        if (opts.bold) rPr.push('<w:b/>');
        if (opts.italic) rPr.push('<w:i/>');
        if (opts.color) rPr.push(`<w:color w:val="${opts.color}"/>`);
        if (opts.size) rPr.push(`<w:sz w:val="${opts.size}"/>`);
        if (opts.mono) rPr.push('<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/>');
        return `<w:p>${opts.spacing ? `<w:pPr><w:spacing w:before="${opts.spacing[0]}" w:after="${opts.spacing[1]}"/></w:pPr>` : ''}<w:r>${rPr.length ? `<w:rPr>${rPr.join('')}</w:rPr>` : ''}<w:t xml:space="preserve">${xmlEscape(txt)}</w:t></w:r></w:p>`;
      };

      const makeTable = (headers, rows) => {
        const cell = (text, isHead) => `<w:tc><w:tcPr>${isHead ? '<w:shd w:val="clear" w:fill="EEF0FE"/>' : ''}</w:tcPr><w:p><w:r>${isHead ? '<w:rPr><w:b/><w:color w:val="2F2E61"/><w:sz w:val="18"/></w:rPr>' : '<w:rPr><w:sz w:val="18"/></w:rPr>'}<w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r></w:p></w:tc>`;
        const tblPr = '<w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="CBD5E1"/><w:bottom w:val="single" w:sz="4" w:color="CBD5E1"/><w:left w:val="single" w:sz="4" w:color="CBD5E1"/><w:right w:val="single" w:sz="4" w:color="CBD5E1"/><w:insideH w:val="single" w:sz="4" w:color="E2E8F0"/><w:insideV w:val="single" w:sz="4" w:color="E2E8F0"/></w:tblBorders></w:tblPr>';
        return `<w:tbl>${tblPr}<w:tr>${headers.map(h => cell(h, true)).join('')}</w:tr>${rows.map(r => `<w:tr>${r.map(v => cell(v, false)).join('')}</w:tr>`).join('')}</w:tbl>`;
      };

      const body = [];
      body.push(pRun(target.title || 'Untitled Document', { bold: true, color: '5B5CE6', size: 36, spacing: [0, 80] }));
      body.push(pRun(`ID: ${target.id || 'DRAFT'}   |   Status: ${target.status || 'Draft'}   |   Version: v${target.version || '1.0'}   |   Owner: ${target.owner || 'Unassigned'}`, { color: '64748B', size: 18, spacing: [0, 160] }));

      if (target.executiveSummary) {
        body.push(pRun('Executive Summary', { bold: true, color: '2F2E61', size: 24, spacing: [120, 60] }));
        body.push(pRun(target.executiveSummary, { size: 20, spacing: [0, 120] }));
      }

      body.push(pRun('1. Target Table Paths', { bold: true, color: '2F2E61', size: 24, spacing: [140, 80] }));
      if (entries.length > 0) {
        body.push(makeTable(['#', 'Catalog', 'Schema', 'Table', 'Full Path'], entries.map((e, i) => [String(i + 1), e.catalog || '-', e.schema || '-', e.table || '-', formatEntryPath(e) || '-'])));
      } else {
        body.push(pRun('No target table paths configured.', { italic: true, color: '64748B', size: 18, spacing: [0, 100] }));
      }

      if (brkItems.length > 0) {
        body.push(pRun('Breakdown Structure', { bold: true, color: '2F2E61', size: 24, spacing: [160, 80] }));
        body.push(makeTable(['Level', 'Title', 'Owner', 'Action Type', 'Action Date'], brkItems.map(it => [String((it.level || 0) + 1), it.title || 'Untitled', it.owner || '-', it.actionType || '-', it.actionDate || '-'])));
      }

      if (queries.length > 0) {
        body.push(pRun('2. SQL Workbench', { bold: true, color: '2F2E61', size: 24, spacing: [160, 80] }));
        queries.forEach((q, idx) => {
          body.push(pRun(`${q.title || `Query ${idx + 1}`} (${q.dialect || 'SQL'})`, { bold: true, color: '475569', size: 20, spacing: [80, 40] }));
          String(q.query || '').split('\n').forEach(line => {
            body.push(pRun(line || ' ', { mono: true, color: '1E293B', size: 17, spacing: [0, 20] }));
          });
        });
      }

      if (plainNotes && plainNotes.trim()) {
        body.push(pRun('Notes', { bold: true, color: '2F2E61', size: 24, spacing: [160, 80] }));
        plainNotes.trim().split('\n').forEach(line => {
          body.push(pRun(line, { size: 19, spacing: [0, 40] }));
        });
      }

      const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

      const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

      const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${body.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/></w:sectPr></w:body>
</w:document>`;

      return buildZipArchive([
        { name: '[Content_Types].xml', data: contentTypesXml },
        { name: '_rels/.rels', data: rootRelsXml },
        { name: 'word/document.xml', data: docXml }
      ]);
    },

    generatePrintableHtml(doc) {
      const target = doc || this.currentDoc;
      const bodyHtml = this.renderLiveSplitPreviewHtml(target);
      return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>${this.escapeHtml(target?.title || 'Workspace Document')}</title>
<style>
  body { margin: 0; padding: 28px; background: #f1f5f9; font-family: "Segoe UI", Arial, sans-serif; color: #1e293b; }
  .live-preview-sheet { max-width: 820px; margin: 0 auto; background: #fff; padding: 36px; border-radius: 14px; box-shadow: 0 8px 30px rgba(15,23,42,0.08); }
  .lp-topbar { display:flex; justify-content:space-between; align-items:center; padding-bottom:12px; border-bottom:1px solid #e2e8f0; margin-bottom:18px; font-size:12px; color:#475569; }
  .lp-meta-chip { background:#eef0fe; color:#5b5ce6; padding:2px 8px; border-radius:999px; font-weight:700; margin-left:6px; font-size:11px; }
  .lp-status-pill { background:#dcfce7; color:#166534; padding:3px 10px; border-radius:999px; font-weight:700; font-size:11px; }
  .lp-title { margin:0 0 8px; font-size:26px; color:#0f172a; }
  .lp-submeta { display:flex; gap:16px; flex-wrap:wrap; font-size:12px; color:#64748b; margin-bottom:16px; }
  .lp-summary-banner { background:#eef0fe; border-left:4px solid #5b5ce6; padding:12px 14px; border-radius:8px; margin-bottom:18px; font-size:13px; }
  .lp-section { margin-bottom:20px; }
  .lp-sec-heading { font-size:14px; font-weight:800; color:#2f2e61; margin-bottom:8px; border-bottom:1px solid #e2e8f0; padding-bottom:4px; }
  .lp-table { width:100%; border-collapse:collapse; font-size:12px; }
  .lp-table th { background:#eef0fe; text-align:left; padding:7px 9px; border-bottom:1px solid #cbd5e1; }
  .lp-table td { padding:6px 9px; border-bottom:1px solid #e2e8f0; }
  .lp-sql-card { border:1px solid #cbd5e1; border-radius:8px; overflow:hidden; margin-bottom:10px; }
  .lp-sql-head { display:flex; justify-content:space-between; background:#f8fafc; padding:6px 10px; font-size:11.5px; font-weight:700; color:#334155; }
  .lp-sql-pre { margin:0; padding:10px 12px; background:#0f172a; color:#f8fafc; font-family:Consolas, monospace; font-size:11.5px; overflow-x:auto; }
  .lp-muted { color:#64748b; font-size:12px; font-style:italic; }
  @media print { body { background:#fff; padding:0; } .live-preview-sheet { box-shadow:none; border-radius:0; } }
</style>
</head>
<body>${bodyHtml}</body>
</html>`;
    },

    openSmartExportPackModal(doc) {
      const target = doc || this.currentDoc;
      if (!target) {
        this.showToast('Open a Document first to export', 'info');
        return;
      }
      if (target === this.currentDoc) this.syncDocFromForm?.();
      const baseName = (target.id || 'document').replace(/[^a-zA-Z0-9_-]/g, '-');

      const html = `
        <div class="export-pack-wrap">
          <div class="export-pack-grid">
            <button type="button" class="export-pack-card active" data-fmt="notion">
              <span class="export-pack-icon">📝</span>
              <strong>Notion Markdown</strong>
              <span class="export-pack-sub">.md • Collapsible SQL &amp; Mermaid</span>
            </button>
            <button type="button" class="export-pack-card" data-fmt="confluence">
              <span class="export-pack-icon">🏢</span>
              <strong>Confluence Wiki</strong>
              <span class="export-pack-sub">.txt • Panels &amp; {code:sql}</span>
            </button>
            <button type="button" class="export-pack-card" data-fmt="docx">
              <span class="export-pack-icon">📘</span>
              <strong>Word Document</strong>
              <span class="export-pack-sub">.docx • Styled Tables &amp; SQL</span>
            </button>
            <button type="button" class="export-pack-card" data-fmt="html">
              <span class="export-pack-icon">🌐</span>
              <strong>Printable HTML</strong>
              <span class="export-pack-sub">.html • Standalone &amp; Print-Ready</span>
            </button>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin:12px 0 6px;">
            <strong id="export-pack-preview-label" style="font-size:12px;">Preview — Notion Markdown</strong>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-outline btn-sm" id="btn-export-pack-copy">📋 Copy</button>
              <button type="button" class="btn btn-primary btn-sm" id="btn-export-pack-download">⬇ Download</button>
            </div>
          </div>
          <textarea id="export-pack-preview" class="form-control export-pack-preview" rows="10" readonly></textarea>
        </div>
      `;

      this.openModal('Smart Export Pack', html, [
        { label: 'Close', class: 'btn-outline', action: () => this.closeModal() }
      ]);

      let activeFmt = 'notion';
      const previewEl = document.getElementById('export-pack-preview');
      const labelEl = document.getElementById('export-pack-preview-label');
      const copyBtn = document.getElementById('btn-export-pack-copy');

      const getTextContent = (fmt) => {
        if (fmt === 'notion') return this.generateNotionMarkdown(target);
        if (fmt === 'confluence') return this.generateConfluenceWiki(target);
        if (fmt === 'html') return this.generatePrintableHtml(target);
        return '[Binary Word Document (.docx) — Click Download to save a styled Microsoft Word file containing Title, Executive Summary, Target Table Paths, Breakdown Structure, SQL Workbench queries, and Notes.]';
      };

      const setFmt = (fmt) => {
        activeFmt = fmt;
        document.querySelectorAll('.export-pack-card').forEach(c => c.classList.toggle('active', c.dataset.fmt === fmt));
        const names = { notion: 'Notion Markdown', confluence: 'Confluence Wiki', docx: 'Word Document (.docx)', html: 'Printable HTML' };
        if (labelEl) labelEl.textContent = `Preview — ${names[fmt]}`;
        if (previewEl) previewEl.value = getTextContent(fmt);
        if (copyBtn) copyBtn.disabled = fmt === 'docx';
      };

      document.querySelectorAll('.export-pack-card').forEach(c => {
        c.addEventListener('click', () => setFmt(c.dataset.fmt));
      });
      copyBtn?.addEventListener('click', () => {
        if (activeFmt === 'docx') return;
        navigator.clipboard?.writeText(getTextContent(activeFmt)).then(() => {
          this.showToast('Copied export content to clipboard', 'success');
        });
      });
      document.getElementById('btn-export-pack-download')?.addEventListener('click', () => {
        if (activeFmt === 'notion') {
          triggerDownloadBlob(new Blob([this.generateNotionMarkdown(target)], { type: 'text/markdown;charset=utf-8' }), `${baseName}-notion.md`);
        } else if (activeFmt === 'confluence') {
          triggerDownloadBlob(new Blob([this.generateConfluenceWiki(target)], { type: 'text/plain;charset=utf-8' }), `${baseName}-confluence.txt`);
        } else if (activeFmt === 'html') {
          triggerDownloadBlob(new Blob([this.generatePrintableHtml(target)], { type: 'text/html;charset=utf-8' }), `${baseName}-printable.html`);
        } else if (activeFmt === 'docx') {
          const buf = this.generateDocxArrayBuffer(target);
          triggerDownloadBlob(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), `${baseName}.docx`);
        }
        this.showToast(`Downloaded ${activeFmt.toUpperCase()} export`, 'success');
      });

      setFmt('notion');
    }
  };

  // Global delegated click listener for ANY table path pill / lineage node carrying [data-impact-path]
  if (!window._dqdImpactClickBound) {
    window._dqdImpactClickBound = true;
    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-impact-path]');
      if (!trigger) return;
      const pathVal = trigger.dataset.impactPath;
      if (!pathVal || !window.DQD_App || typeof window.DQD_App.openTableImpactModal !== 'function') return;
      // Only trigger if not typing inside an input
      if (trigger.tagName === 'INPUT' || trigger.tagName === 'TEXTAREA') return;
      e.preventDefault();
      e.stopPropagation();
      window.DQD_App.openTableImpactModal(pathVal);
    });
  }

  if (window.DQD_App) {
    ProStudioFeatures._buildZipArchive = buildZipArchive;
    Object.assign(window.DQD_App, ProStudioFeatures);
  }
})();
