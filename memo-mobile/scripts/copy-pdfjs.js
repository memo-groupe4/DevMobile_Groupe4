// Copie pdf.js dans les assets de l'application : la visionneuse l'affiche sans réseau.
// Lancé automatiquement après « npm install ».
const fs = require('fs');
const path = require('path');

const source = path.join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'legacy', 'build');
const target = path.join(__dirname, '..', 'assets', 'pdfjs');
fs.mkdirSync(target, { recursive: true });
for (const [from, to] of [['pdf.min.mjs', 'pdf.pdfjs'], ['pdf.worker.min.mjs', 'pdf-worker.pdfjs']]) {
  fs.copyFileSync(path.join(source, from), path.join(target, to));
}
