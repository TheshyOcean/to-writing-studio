/* Run with the extracted official pdfjs-dist@6.5.438 package directory. */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const packageDir = process.argv[2];
if (!packageDir || require(path.resolve(packageDir, 'package.json')).version !== '6.5.438') {
  throw new Error('Expected the official pdfjs-dist@6.5.438 package directory');
}
const output = path.resolve(__dirname, '../vendor/pdfjs');
fs.mkdirSync(output, { recursive: true });

function gzipFile(name, bytes) {
  fs.writeFileSync(path.join(output, name), zlib.gzipSync(bytes, { level: 9 }));
}
function copy(from, to) {
  fs.copyFileSync(path.join(packageDir, from), path.join(output, to));
}
for (const file of ['pdf.min.mjs', 'pdf.worker.min.mjs']) {
  gzipFile(file + '.gz', fs.readFileSync(path.join(packageDir, 'legacy/build', file)));
}
copy('LICENSE', 'LICENSE');
copy('cmaps/LICENSE', 'LICENSE-CMAPS');
copy('standard_fonts/LICENSE_FOXIT', 'LICENSE-FOXIT');

const maps = fs.readdirSync(path.join(packageDir, 'cmaps')).filter(name => name.endsWith('.bcmap'));
const assets = maps.map(name => ['cmaps', name]).concat(
  ['FoxitDingbats.pfb', 'FoxitSymbol.pfb'].map(name => ['standard_fonts', name])
);
const index = {};
let part = 0;
let size = 0;
let chunks = [];
function flush() {
  gzipFile('assets-' + part + '.bin.gz', Buffer.concat(chunks));
  part++;
  size = 0;
  chunks = [];
}
for (const [folder, filename] of assets) {
  const bytes = fs.readFileSync(path.join(packageDir, folder, filename));
  if (size + bytes.length > 340_000) flush();
  index[filename] = [part, size, size + bytes.length];
  size += bytes.length;
  chunks.push(bytes);
}
if (chunks.length) flush();
fs.writeFileSync(path.join(output, 'asset-index.json'), JSON.stringify(index) + '\n');
