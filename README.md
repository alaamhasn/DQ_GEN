# Data Workspace Documenter — Portable & Single-File Edition

An offline, zero-backend technical documentation, modular breakdown, lineage, SQL workbench, and project workspace suite built for Data Analysts, Analytics Engineers, Data Quality Teams, Data Engineers, and Data Architects.

---

## Quick Start (Two Modes)

1. **Folder Mode:** Double-click `index.html` inside `Data-Quality-Documenter/` in Microsoft Edge or Google Chrome.
2. **Single-File Portable Mode:** Double-click `Data-Workspace-Documenter.html` — a single self-contained offline HTML file with all libraries, assets, `pdf.worker.min.js` Blob worker, and search keywords inlined. Rebuild anytime with:
   ```bash
   node build-single-file.js
   ```
   Or reset/rebuild a clean shareable copy (with personal author fields reset to `null`) using Python 3:
   ```bash
   python reset_single_file.py
   # Optional flags:
   #   --out path/to/share.html   Write to a custom file path
   #   --wipe-on-first-open       Clear prior browser DQD IndexedDB/localStorage once on first open
   #   --from-git                 Restore Data-Workspace-Documenter.html directly from git HEAD
   ```

> **Zero installation overhead:** No web server, database, PHP, or internet connection required.

---

## Key Capabilities & Features

- **Modern Light & Dark SaaS UI:** Responsive Indigo-Violet (`#5B5CE6`) interface across desktop, tablet, and mobile with persistent theme toggle (`localStorage: dqd_theme`) and a profile-aware Document Generator Hub dashboard (with toggleable Inspector panel, closed by default).
- **Unified Modular Document & Breakdown Studio:**
  - One editor and one library combining **Specifications** (`📄 Spec`), **Breakdowns** (`🧩 Breakdown`), and **Hybrid Documents** (`⚡ Hybrid`).
  - Multi-row **Target Table Path** builder (`catalog.schema.table`) with `+` buttons across Hub Inspector, Document Studio, and Breakdown Studio.
  - Drag-and-drop **Breakdown Structure** with 3 display views (**Tree**, **Table**, and **Visual Timeline / Gantt Roadmap** grouped by Hierarchy, Owner, or Action Type), Undo stack, multi-select bulk bar, per-item `owner`, `actionType`, and `actionDate`, optional `0..N` tables/snippets/rich notes, and optional **Structure Analytics** (OFF by default).
  - **Live Split-Screen Preview:** Side-by-side formatted A4 preview directly inside Document Studio.
  - **Custom Reusable Templates:** Save any document as a custom template stored in IndexedDB and launch it directly from the Dashboard template grid.
- **Projects / Folders, Tags & Selective Project Export:**
  - Organize documents and breakdowns into color-coded Projects with tags and Pinned (`★`) filters.
  - Export/re-import selective `.dqproj.json` project packs or `.zip` bundles without affecting the rest of the workspace.
- **Cross-Document Action Tracker:**
  - Single filterable agenda aggregating every breakdown item across all documents and projects with clickable urgency scopes (**All**, **Overdue**, **Due in 7 Days**, **Scheduled**, **Unscheduled**), Owner/Project/Action Type filters, inline date editing, jump-to-item in Studio, and CSV export.
- **Workspace Analytics (formerly Scorecards):**
  - Live KPI tiles, Chart.js distributions (Documents by Mode/Status & Documents by Project), ranked **Top Referenced Tables** (clickable for Table Impact Search), and **Breakdown Workload by Owner & Action Type**.
- **Interactive Walkthrough / Presentation Mode:**
  - Full-screen stakeholder review slide deck for any Document or Breakdown with Tree/Timeline toggle, SQL copy, Dark/Light slide mode, keyboard navigation (`←`/`→`/`Space`/`Home`/`End`/`Esc`), and PDF export.
- **SQL Workbench, Lineage & Impact Intelligence:**
  - **Interactive Table Lineage DAG** (interactive SVG graph with zoom, SVG export, and vector PDF rendering).
  - **SQL Table & Column Auto-Extractor** (strips comments/strings, excludes CTEs, syncs deduplicated table paths).
  - **SQL Formatter, Multi-Dialect Linter** (Trino, Snowflake, BigQuery, Databricks, PostgreSQL, SQL Server, MySQL), and **Side-by-Side LCS SQL Diff**.
  - **Cross-Document Table Impact Search** ("Where Is This Table Used?") via clickable table pills, lineage nodes, and `Ctrl+K`.
  - **SQL Library:** Persistent reusable multi-dialect query catalog.
- **Search & Keyboard Power Tools:**
  - **Deep Full-Text Search with Snippets & Regex (`Ctrl+Shift+F`):** Searches SQL bodies, Notes, Tables, Breakdowns, Projects, and SQL Library with `.*` Regex, `Aa` Case toggle, scope pills, `<mark>` snippets, and jump-to-tab.
  - **Command Palette (`Ctrl+K` / `Cmd+K`):** Instant launcher for navigation, actions, documents, projects, and SQL queries.
  - **Shortcuts:** `Ctrl+S` save, `Ctrl+B` sidebar toggle, `Ctrl+Z` breakdown undo, `Esc` dismiss modal/drawer.
- **Smart Export Pack, Editable PDFs & Custom PDF Branding Studio:**
  - **Lossless Editable PDFs (`DQD_DOC_V2:`):** Vector PDFs embed JSON metadata for 100% lossless round-trip re-import (plus compatibility with `DQD_BREAKDOWN_V1:` and heuristic PDF import via `pdf.js`).
  - **Custom PDF Branding & Cover Theme Studio:** Configure cover layout (`executive` / `minimal` / `compact`), accent color, watermark, header/footer text, and logo with live miniature A4 preview.
  - **Smart Export Pack:** Export to **Notion Markdown (`.md`)** (with `<details>` + Mermaid), **Confluence Wiki (`.txt`)**, **Word (`.docx`)** (zero-dependency OOXML zip), and **Printable HTML (`.html`)**.
- **Lossless Backup & Portability:**
  - **`.dqpack` v3.0** and **Full JSON Backup v2.0** export/import `documents`, `projects`, `sqlAssertions`, `templates`, `breakdowns`, `pdfBranding`, and `vocabulary` (backward-compatible with older v2.x packages).
- **Rich Text Notes (XSS-Protected) & Multi-Discipline Profiles:**
  - Sanitized rich text editor (`sanitizeRichHtml`), profile-ordered Dashboard templates across *Data Quality*, *Data Analysis*, *Data Engineering*, and *Data Modelling*, and formula-injection-safe CSV/Excel export.

---

## Project Directory Structure

```text
Data-Quality-Documenter/
├── index.html                    # Main application shell (unified ?v=8.0 cache-busters)
├── Data-Workspace-Documenter.html # Generated single-file 100% offline bundle
├── build-single-file.js          # Zero-dependency single-file HTML bundler
├── reset_single_file.py          # Zero-dependency Python reset/clean-share HTML builder
├── styles.css                    # Design system, responsive layout & dark mode
├── config.js                     # Baseline configuration & profile defaults
├── config.env.example            # Example .env configuration template
├── defaults.js                   # Bundled offline default data
├── app.js                        # Core application controller, router, Analytics & Backup v3.0
├── pdf-report.js                 # Vector Document PDF engine (jsPDF + AutoTable)
├── breakdown-studio.js           # Universal Modular Breakdown Studio
├── unified-studio.js             # Unified Spec / Breakdown / Hybrid Studio shell
├── workspace-enhancements.js     # Sanitizer, modals, PDF preview, palette, diff, autosave
├── studio-pro-features.js        # Lineage DAG, SQL extractor/linter/diff, Timeline, Split Preview, Smart Export
├── workspace-pro-suite.js        # Projects, Action Tracker, Presentation Mode, Deep Search, PDF Branding Studio
├── assets/logo.png               # Application brand logo
├── favicon.ico                   # Canonical application favicon
├── lib/                          # Locally bundled offline libraries (jsPDF, pdf.js, SheetJS, Chart.js)
├── samples/                      # Sample CSV, vocabulary & dbt artifacts
└── search_keywords.json          # Pre-indexed search keywords (also inlined in single-file build)
```

---

## License

Distributed under the MIT License. See [`LICENSE`](LICENSE) and [`LICENSES.md`](LICENSES.md) for details.
