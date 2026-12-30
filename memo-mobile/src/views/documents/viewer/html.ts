// Page HTML de la visionneuse : affiche une page de PDF (pdf.js) ou une image, et surligne la zone
// citée (proportions 0 à 1 de la page). Elle tourne isolée : aucun accès réseau (CSP).

import { C } from '@/theme';

/** Empêche le code inséré de refermer la balise <script>. */
const inline = (code: string) => code.replace(/<\/script/gi, '<\\/script');

const style = () => `
  html,body{margin:0;padding:0;background:${C.frame}}
  #wrap{padding:8px;min-width:min-content}
  #page{position:relative;margin:0 auto;background:#fff;box-shadow:0 4px 18px rgba(20,30,80,.12)}
  canvas,img{display:block;width:100%;height:auto}
  #zone{position:absolute;display:none;background:rgba(91,124,250,.22);border:2px solid #5B7CFA;border-radius:4px;box-sizing:border-box}
`;

const COMMON = `
  var zoom = 1;
  function post(message) {
    var text = JSON.stringify(message);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(text);
    else window.parent.postMessage(text, '*');
  }
  function highlight(zone) {
    var box = document.getElementById('zone');
    if (!zone) { box.style.display = 'none'; return; }
    box.style.display = 'block';
    box.style.left = (zone.x * 100) + '%';
    box.style.top = (zone.y * 100) + '%';
    box.style.width = (zone.largeur * 100) + '%';
    box.style.height = (zone.hauteur * 100) + '%';
    setTimeout(function () { box.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60);
  }
  function resize() {
    document.getElementById('page').style.width = Math.round((window.innerWidth - 16) * zoom) + 'px';
  }
  var chunks = [];
  window.memo = { chunk: function (part) { chunks.push(part); } };
  function data() {
    var text = atob(chunks.join(''));
    chunks = [];
    var bytes = new Uint8Array(text.length);
    for (var i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
    return bytes;
  }
`;

function shell(body: string) {
  return `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data: blob:">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=5">
<style>${style()}</style></head><body><div id="wrap"><div id="page"><div id="zone"></div></div></div>
<script>${COMMON}</script>${body}</body></html>`;
}

export function pdfHtml(library: string, worker: string) {
  return shell(`<script type="module">${inline(worker)}</script>
<script type="module">${inline(library)}</script>
<script type="module">
  var pdfjs = globalThis.pdfjsLib;
  var doc = null, current = 1, cited = null, task = null;
  async function draw() {
    var page = await doc.getPage(current);
    var width = (window.innerWidth - 16) * zoom;
    var base = page.getViewport({ scale: 1 });
    var viewport = page.getViewport({ scale: width / base.width * Math.min(window.devicePixelRatio || 1, 2) });
    var canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    if (task) task.cancel();
    task = page.render({ canvasContext: canvas.getContext('2d'), viewport: viewport });
    try { await task.promise; } catch (e) { if (e && e.name === 'RenderingCancelledException') return; throw e; }
    var holder = document.getElementById('page');
    var old = holder.querySelector('canvas');
    if (old) old.remove();
    holder.insertBefore(canvas, holder.firstChild);
    resize();
    highlight(cited && cited.page === current ? cited.zone : null);
    post({ type: 'page', page: current, pages: doc.numPages });
  }
  function fail(e) { post({ type: 'error', message: String(e && e.message || e) }); }
  window.memo.open = function (pageNumber, zone) {
    cited = { page: pageNumber, zone: zone };
    pdfjs.getDocument({ data: data(), isEvalSupported: false }).promise.then(function (d) {
      doc = d;
      current = Math.min(Math.max(1, pageNumber), d.numPages);
      return draw();
    }).catch(fail);
  };
  window.memo.go = function (n) { if (doc && n >= 1 && n <= doc.numPages) { current = n; window.scrollTo(0, 0); draw().catch(fail); } };
  window.memo.zoom = function (z) { zoom = z; if (doc) draw().catch(fail); };
  post({ type: 'ready' });
</script>`);
}

export function imageHtml() {
  return shell(`<script>
  window.memo.open = function (pageNumber, zone, mime) {
    var holder = document.getElementById('page');
    var img = document.createElement('img');
    img.onload = function () { resize(); highlight(zone); post({ type: 'page', page: 1, pages: 1 }); };
    img.onerror = function () { post({ type: 'error', message: 'Format d’image non affichable.' }); };
    img.src = 'data:' + mime + ';base64,' + chunks.join('');
    chunks = [];
    holder.insertBefore(img, holder.firstChild);
  };
  window.memo.go = function () {};
  window.memo.zoom = function (z) { zoom = z; resize(); };
  post({ type: 'ready' });
</script>`);
}
