// Compiles docs/*.md into docs/Final-Report.html (diagrams rendered with Mermaid), prints it to
// docs/Final-Report.pdf with headless Chrome/Edge, and exports every diagram to docs/images/diagrams/*.png.
// Needs internet access for the Markdown/Mermaid libraries (loaded from a CDN).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import './build-bpmn.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = path.join(ROOT, 'docs');
const files = fs.readdirSync(DOCS).filter((f) => /^\d{2}[a-z]?-.*\.md$/.test(f)).sort();
const PHASES = { 1: 'Phase I — Analysis', 11: 'Phase II — Design', 17: 'Phase III — Build & Deliver' };
const phaseOf = (f) => (f.startsWith('10b') ? 11 : Number(f.slice(0, 2)));

const sections = files.map((f) => ({ file: f, md: fs.readFileSync(path.join(DOCS, f), 'utf8') }));
const title = (md) => md.split('\n')[0].replace(/^#\s*/, '');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

let lastPhase = 0;
const body = sections.map((s, i) => {
  const p = [1, 11, 17].filter((k) => phaseOf(s.file) >= k).pop();
  const banner = p !== lastPhase ? `<h1 class="phase">${PHASES[p]}</h1>` : '';
  lastPhase = p;
  return `${banner}<section class="deliverable" id="d${i}" data-file="${s.file}"><script type="text/markdown">${s.md.replace(/<\/script>/g, '<\\/script>')}</script></section>`;
}).join('\n');

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Agentic AI-assisted Inventory Management System — Final Report</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  @page { size: A4; margin: 18mm 16mm 20mm; }
  body { font: 10.5pt/1.5 "Inter", "Segoe UI", Arial, sans-serif; color: #0f172a; max-width: 1000px; margin: 0 auto; padding: 24px; }
  h1, h2, h3, h4 { line-height: 1.25; color: #0c1629; }
  h1 { font-size: 20pt; } h2 { font-size: 15pt; margin-top: 1.4em; } h3 { font-size: 12pt; margin-top: 1.2em; }
  .deliverable > h1:first-child { border-bottom: 3px solid #2563eb; padding-bottom: 6px; }
  .deliverable { break-before: page; }
  h1.phase { break-before: page; font-size: 28pt; color: #2563eb; margin-top: 35vh; text-align: center; border: 0; }
  table { border-collapse: collapse; width: 100%; margin: 10px 0; font-size: 9pt; break-inside: auto; }
  th, td { border: 1px solid #cfd6e2; padding: 5px 7px; text-align: left; vertical-align: top; }
  th { background: #eef4ff; }
  tr { break-inside: avoid; }
  code { font-family: Consolas, monospace; font-size: 8.8pt; background: #f1f4f9; padding: 1px 4px; border-radius: 3px; }
  pre { background: #f6f8fb; border: 1px solid #e4e8ef; border-radius: 6px; padding: 10px 12px; overflow-x: auto; white-space: pre-wrap; font-size: 8.5pt; break-inside: avoid; }
  pre code { background: none; padding: 0; }
  pre.mermaid { background: #fff; border: 0; text-align: center; white-space: pre; }
  pre.mermaid svg { max-width: 100% !important; height: auto; }
  img { max-width: 100%; border: 1px solid #e4e8ef; border-radius: 6px; margin: 6px 0; break-inside: avoid; }
  blockquote { border-left: 4px solid #2563eb; margin: 10px 0; padding: 4px 14px; background: #f5f8ff; color: #334155; }
  .cover { height: 92vh; display: flex; flex-direction: column; justify-content: center; text-align: center; }
  .cover h1 { font-size: 30pt; margin: 0 0 10px; }
  .cover .sub { font-size: 14pt; color: #475569; }
  .toc { break-before: page; } .toc li { margin: 3px 0; }
  a { color: #1d4ed8; text-decoration: none; }
</style></head>
<body>
<div class="cover">
  <div style="font-weight:700;color:#2563eb;letter-spacing:.1em">PROJECT REPORT · SUMMER 2026</div>
  <h1>Agentic AI-assisted Inventory Management System</h1>
  <div class="sub">StockPilot — automating store inventory management from purchase request to put-away</div>
  <p style="margin-top:40px">Team: Aryan Prasad Hegde · Prashanth Gopinath · Dinah Talatu Matankari · Smitha Rajappa</p>
  <p class="sub" style="font-size:11pt">${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
</div>
<div class="toc"><h1>Contents</h1><ol>${sections.map((s, i) => `<li><a href="#d${i}">${esc(title(s.md))}</a></li>`).join('')}</ol></div>
${body}
<script src="https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js"></script>
<script>
  for (const sec of document.querySelectorAll('section.deliverable')) {
    const md = sec.querySelector('script[type="text/markdown"]').textContent;
    sec.innerHTML = marked.parse(md);
    sec.querySelectorAll('pre code.language-mermaid').forEach((c) => {
      const pre = document.createElement('pre'); pre.className = 'mermaid'; pre.textContent = c.textContent;
      pre.dataset.file = sec.dataset.file; c.parentElement.replaceWith(pre);
    });
  }
  mermaid.initialize({ startOnLoad: false, theme: 'default', securityLevel: 'loose', flowchart: { htmlLabels: true }, gantt: { useWidth: 900 } });
  mermaid.run({ querySelector: 'pre.mermaid' }).then(() => { window.__ready = true; }).catch((e) => { window.__ready = 'error: ' + e.message; });
</script>
</body></html>`;

const htmlPath = path.join(DOCS, 'Final-Report.html');
fs.writeFileSync(htmlPath, html);
console.log(`Wrote docs/Final-Report.html (${sections.length} deliverables).`);

// ---- PDF + diagram PNGs via headless Chrome/Edge (optional) ----
const browser = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => fs.existsSync(p));
if (!browser) { console.log('No Chrome/Edge found — open Final-Report.html in a browser and print to PDF.'); process.exit(0); }

const port = 9400 + Math.floor(Math.random() * 400);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'report-'));
const proc = spawn(browser, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--allow-file-access-from-files', 'about:blank']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let targets;
  for (let i = 0; i < 60 && !targets; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(250); } }
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const pending = new Map();
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); pending.delete(m.id); });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;

  // 1) BPMN model -> PNG with the official bpmn-js viewer
  const outDir = path.join(DOCS, 'images', 'diagrams');
  fs.mkdirSync(outDir, { recursive: true });
  const bpmnXml = fs.readFileSync(path.join(DOCS, 'bpmn', 'replenish-to-store.bpmn'), 'utf8');
  const bpmnPage = path.join(profile, 'bpmn.html');
  fs.writeFileSync(bpmnPage, `<!doctype html><html><head><meta charset="utf-8">
    <link rel="stylesheet" href="https://unpkg.com/bpmn-js@17.11.1/dist/assets/bpmn-js.css">
    <style>body{margin:0;background:#fff}#c{width:2480px;height:960px}.djs-palette,.bjs-powered-by{display:none!important}</style></head>
    <body><div id="c"></div><script src="https://unpkg.com/bpmn-js@17.11.1/dist/bpmn-viewer.production.min.js"></script>
    <script>const v = new BpmnJS({ container: '#c' });
    v.importXML(${JSON.stringify(bpmnXml)}).then((r) => { v.get('canvas').zoom('fit-viewport'); window.__ready = r.warnings.length ? 'warnings: ' + r.warnings.map((w) => w.message).join('; ') : true; })
     .catch((e) => { window.__ready = 'error: ' + e.message; });</script></body></html>`);
  await send('Emulation.setDeviceMetricsOverride', { width: 2480, height: 960, deviceScaleFactor: 1.5, mobile: false });
  await send('Page.navigate', { url: pathToFileURL(bpmnPage).href });
  let bpmnReady;
  for (let i = 0; i < 60 && !bpmnReady; i++) { await sleep(500); bpmnReady = await evalJs('window.__ready'); }
  if (bpmnReady !== true) console.warn('BPMN render:', bpmnReady);
  const bpmnShot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 2480, height: 960, scale: 1 } });
  fs.writeFileSync(path.join(outDir, 'bpmn-replenish-to-store.png'), Buffer.from(bpmnShot.result.data, 'base64'));
  console.log('Rendered BPMN model to docs/images/diagrams/bpmn-replenish-to-store.png.');

  // 2) Report
  await send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 1400, deviceScaleFactor: 2, mobile: false });
  await send('Page.navigate', { url: pathToFileURL(htmlPath).href });
  let ready;
  for (let i = 0; i < 120 && !ready; i++) { await sleep(500); ready = await evalJs('window.__ready'); }
  if (ready !== true) throw new Error('diagrams did not render: ' + ready);

  // export each Mermaid diagram as PNG
  const boxes = await evalJs(`[...document.querySelectorAll('pre.mermaid')].map((el) => { const r = el.querySelector('svg').getBoundingClientRect();
    return { file: el.dataset.file, x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; })`);
  const count = {};
  for (const b of boxes) {
    const key = b.file.replace(/\.md$/, '');
    count[key] = (count[key] || 0) + 1;
    const { result } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: b.x - 8, y: b.y - 8, width: b.w + 16, height: b.h + 16, scale: 1 } });
    fs.writeFileSync(path.join(outDir, `${key}-${count[key]}.png`), Buffer.from(result.data, 'base64'));
  }
  console.log(`Exported ${boxes.length} diagrams to docs/images/diagrams/.`);

  const pdf = await send('Page.printToPDF', {
    printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true,
    headerTemplate: '<div></div>',
    footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#64748b">Agentic AI-assisted Inventory Management System — page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
  });
  fs.writeFileSync(path.join(DOCS, 'Final-Report.pdf'), Buffer.from(pdf.result.data, 'base64'));
  console.log('Wrote docs/Final-Report.pdf.');
  ws.close();
} finally {
  proc.kill();
}
