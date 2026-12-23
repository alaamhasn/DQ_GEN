#!/usr/bin/env node
/**
 * Zero-dependency Single-File HTML Bundler for Data Workspace Documenter
 *
 * Usage:
 *   node build-single-file.js
 *   node build-single-file.js --out custom-name.html
 *
 * Produces one completely self-contained offline HTML file that works via
 * double-click (file://) or any static host (http://) with zero sibling files.
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = __dirname;

// Parse optional --out argument
let outName = 'Data-Workspace-Documenter.html';
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out' && args[i + 1]) {
    outName = args[i + 1];
    i++;
  }
}
const OUT_PATH = path.isAbsolute(outName) ? outName : path.join(ROOT_DIR, outName);

function readText(rel) {
  return fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
}

function readBase64(rel) {
  return fs.readFileSync(path.join(ROOT_DIR, rel)).toString('base64');
}

function formatKB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function escapeScriptClose(js) {
  return js.replace(/<\/script/gi, '<\\/script');
}

function escapeStyleClose(css) {
  return css.replace(/<\/style/gi, '<\\/style');
}

function main() {
  console.log('=== Building Single-File Offline HTML Bundle ===');
  let html = readText('index.html');

  const assets = [];
  const track = (label, bytes) => assets.push({ label, bytes });

  // 1. Encode binary assets to Base64 data URIs
  const logoB64 = readBase64('assets/logo.png');
  const logoDataUri = `data:image/png;base64,${logoB64}`;
  track('assets/logo.png (data URI)', Buffer.byteLength(logoDataUri, 'utf8'));

  const faviconB64 = readBase64('favicon.ico');
  const faviconDataUri = `data:image/x-icon;base64,${faviconB64}`;
  track('favicon.ico (data URI)', Buffer.byteLength(faviconDataUri, 'utf8'));

  // Inline favicon & logo attributes (using callback replacements to avoid $-pattern bugs)
  html = html.replace(
    /<link\s+rel="icon"\s+id="app-favicon"\s+href="assets\/logo\.png"\s+type="image\/png">/i,
    () => `<link rel="icon" id="app-favicon" href="${logoDataUri}" type="image/png">`
  );
  html = html.replace(
    /<link\s+rel="shortcut icon"\s+href="favicon\.ico">/i,
    () => `<link rel="shortcut icon" href="${faviconDataUri}">`
  );
  html = html.replace(
    /(<img\s+[^>]*?)src="assets\/logo\.png"/i,
    (_, prefix) => `${prefix}src="${logoDataUri}"`
  );

  // 2. Inline styles.css
  const cssContent = escapeStyleClose(readText('styles.css'));
  track('styles.css', Buffer.byteLength(cssContent, 'utf8'));
  const cssTagRegex = /<link\s+rel="stylesheet"\s+href="styles\.css(?:\?[^"]*)?">/i;
  if (!cssTagRegex.test(html)) {
    throw new Error('Could not find styles.css link tag in index.html');
  }
  html = html.replace(
    cssTagRegex,
    () => `<style>\n/* === INLINED: styles.css === */\n${cssContent}\n</style>`
  );

  // 3. Prepare inline scripts block (exact load order)
  const scriptOrder = [
    'config.js',
    'lib/jspdf.umd.min.js',
    'lib/jspdf.plugin.autotable.min.js',
    'lib/pdf.min.js',
    '__PDF_WORKER_BOOTSTRAP__',
    'lib/xlsx.full.min.js',
    'lib/chart.umd.min.js',
    'defaults.js',
    'app.js',
    'pdf-report.js',
    'breakdown-studio.js',
    'unified-studio.js',
    'workspace-enhancements.js',
    'studio-pro-features.js',
    'workspace-pro-suite.js'
  ];

  const scriptParts = [];

  // Inline search_keywords.json for 100% single-file search parity
  let searchKeywordsJson = '[]';
  try {
    searchKeywordsJson = readText('search_keywords.json');
    track('search_keywords.json (inlined)', Buffer.byteLength(searchKeywordsJson, 'utf8'));
  } catch (e) {}

  // Runtime flags before any app code runs
  scriptParts.push(
`<script>
/* === SINGLE-FILE RUNTIME FLAGS === */
window.DQD_SINGLE_FILE_MODE = true;
window.DQD_INLINE_LOGO_DATA_URL = ${JSON.stringify(logoDataUri)};
window.DQD_SEARCH_KEYWORDS = ${searchKeywordsJson};
</script>`
  );

  for (const item of scriptOrder) {
    if (item === '__PDF_WORKER_BOOTSTRAP__') {
      const workerB64 = readBase64('lib/pdf.worker.min.js');
      track('lib/pdf.worker.min.js (base64 blob worker)', Buffer.byteLength(workerB64, 'utf8'));
      scriptParts.push(
`<script type="text/plain" id="dqd-pdf-worker-b64">${workerB64}</script>
<script>
/* === INLINED PDF.JS BLOB WORKER BOOTSTRAP === */
(function () {
  try {
    var b64El = document.getElementById('dqd-pdf-worker-b64');
    if (b64El && window.pdfjsLib && window.Blob && window.URL && URL.createObjectURL) {
      var raw = atob(b64El.textContent.trim());
      var bytes = new Uint8Array(raw.length);
      for (var i = 0; i < raw.length; i++) {
        bytes[i] = raw.charCodeAt(i);
      }
      var workerBlob = new Blob([bytes], { type: 'application/javascript' });
      window.DQD_PDF_WORKER_BLOB_URL = URL.createObjectURL(workerBlob);
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = window.DQD_PDF_WORKER_BLOB_URL;
      b64El.textContent = '';
    }
  } catch (e) {
    console.warn('PDF.js inline Blob worker initialization skipped:', e);
  }
})();
</script>`
      );
      continue;
    }

    const js = escapeScriptClose(readText(item));
    track(item, Buffer.byteLength(js, 'utf8'));
    scriptParts.push(
`<script>
/* === INLINED: ${item} === */
${js}
</script>`
    );
  }

  // Replace all external script tags inside the bundled libraries block
  const scriptBlockRegex = /<!-- BUNDLED LIBRARIES[\s\S]*?(?=<\/body>)/i;
  if (!scriptBlockRegex.test(html)) {
    throw new Error('Could not find <!-- BUNDLED LIBRARIES ... --> block in index.html');
  }
  const combinedScripts = `<!-- INLINED SINGLE-FILE BUNDLE (100% Offline, Built ${new Date().toISOString()}) -->\n` + scriptParts.join('\n') + '\n';
  html = html.replace(scriptBlockRegex, () => combinedScripts);

  // Sanity check on the HTML shell (outside inlined JS libraries, where minified strings can contain "<script src=")
  const headHtml = html.split('<body')[0] || '';
  const bodyBeforeBundle = (html.split('<!-- INLINED SINGLE-FILE BUNDLE')[0] || '').split('<body')[1] || '';
  const leftoverScripts = (headHtml + bodyBeforeBundle).match(/<script[^>]+src="[^"]+"/gi) || [];
  const leftoverStyles = (headHtml + bodyBeforeBundle).match(/<link[^>]+href="styles\.css[^"]*"/gi) || [];
  if (leftoverScripts.length > 0 || leftoverStyles.length > 0) {
    throw new Error(`Leftover external references detected: scripts=${leftoverScripts.join(', ')} styles=${leftoverStyles.join(', ')}`);
  }

  // Add subtle single-file build banner at top
  const banner = `<!--
  Data Workspace Documenter — Standalone Single-File Offline Edition
  Generated by build-single-file.js on ${new Date().toISOString()}
  No server or sibling files required. Open directly in Chrome or Edge.
-->\n`;
  html = banner + html;

  fs.writeFileSync(OUT_PATH, html, 'utf8');
  const totalBytes = fs.statSync(OUT_PATH).size;

  console.log('\nInlined Asset Breakdown:');
  for (const a of assets) {
    console.log(`  - ${a.label.padEnd(46)} ${formatKB(a.bytes).padStart(10)}`);
  }
  console.log('------------------------------------------------------------');
  console.log(`Output: ${OUT_PATH}`);
  console.log(`Total size: ${formatKB(totalBytes)} (${(totalBytes / (1024 * 1024)).toFixed(2)} MB)`);
  console.log('Build completed successfully!');
}

main();
