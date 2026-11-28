/* 本地 PDF 文字导入。仅读取文本层。 */
const assets = new URL('../vendor/pdfjs/', import.meta.url);
const assetParts = new Map();
let pdfEngine;
let assetIndex;

function localAsset(name) {
  return fetch(new URL(name, assets)).then(response => {
    if (!response.ok) throw new Error('PDF 读取组件暂时不可用，请联网刷新后再试。');
    return response;
  });
}

async function decompress(name) {
  const response = await localAsset(name);
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

function engine() {
  if (!pdfEngine) {
    pdfEngine = (async () => {
      if (typeof DecompressionStream !== 'function') {
        throw new Error('当前浏览器无法读取 PDF，请用较新的浏览器重试。');
      }
      const [display, worker] = await Promise.all([
        decompress('pdf.min.mjs.gz'), decompress('pdf.worker.min.mjs.gz')
      ]);
      const displayUrl = URL.createObjectURL(new Blob([display], { type: 'text/javascript' }));
      try {
        const pdfjs = await import(displayUrl);
        pdfjs.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([worker], { type: 'text/javascript' }));
        return pdfjs;
      } finally {
        URL.revokeObjectURL(displayUrl);
      }
    })().catch(error => { pdfEngine = undefined; throw error; });
  }
  return pdfEngine;
}

class PackedPdfResources {
  async fetch({ filename }) {
    if (!assetIndex) {
      assetIndex = localAsset('asset-index.json').then(response => response.json()).catch(error => {
        assetIndex = undefined;
        throw error;
      });
    }
    const index = await assetIndex;
    if (!Object.hasOwn(index, filename)) throw new Error('找不到 PDF 内置字符表');
    const [part, start, end] = index[filename];
    if (!assetParts.has(part)) {
      assetParts.set(part, decompress('assets-' + part + '.bin.gz').catch(error => {
        assetParts.delete(part);
        throw error;
      }));
    }
    return new Uint8Array((await assetParts.get(part)).slice(start, end));
  }
}

function pageLines(items) {
  const lines = [];
  let line = '';
  let baseline;
  let size;
  function finishLine() {
    const text = line.replace(/[ \t]{2,}/g, ' ').trim();
    if (text) lines.push({ text, h: 0 });
    line = '';
    baseline = undefined;
  }

  for (const item of items) {
    if (typeof item.str !== 'string') continue;
    if (item.str) {
      const origin = item.transform[5];
      if (baseline !== undefined && Math.abs(baseline - origin) > Math.max(size * .7, 2)) finishLine();
      if (baseline === undefined) {
        baseline = origin;
        size = item.height || Math.hypot(item.transform[2], item.transform[3]) || 12;
      }
      // Some embedded CJK fonts map common characters to compatibility radicals.
      line += item.str.replace(/[\u2f00-\u2fd5\uf900-\ufaff]/g, char => char.normalize('NFKC'));
    }
    if (item.hasEOL) finishLine();
  }
  finishLine();
  return lines;
}

export async function readPdf(buffer) {
  const pdfjs = await engine();
  const task = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    disableWorkerRendering: true,
    disableFontFace: true,
    useSystemFonts: true,
    useWorkerFetch: false,
    useWasm: false,
    BinaryDataFactory: PackedPdfResources
  });
  try {
    const document = await task.promise;
    const lines = [];
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      try {
        const content = await page.getTextContent();
        for (const line of pageLines(content.items)) lines.push(line);
      } finally {
        page.cleanup();
      }
    }
    if (!lines.length) throw new Error('这份 PDF 没有可选文字。如果是扫描件，请先进行 OCR 文字识别再导入。');
    return lines;
  } catch (error) {
    if (error.name === 'PasswordException') throw new Error('这份 PDF 有密码保护，请解锁后再导入。');
    if (error.name === 'InvalidPDFException') throw new Error('这份 PDF 无法读取，请检查文件是否完整。');
    throw error;
  } finally {
    await task.destroy().catch(() => {});
  }
}
