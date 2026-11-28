# PDF.js 6.5.438

This directory contains the official Mozilla `pdfjs-dist@6.5.438` legacy display and worker builds, gzip-compressed without changes to the JavaScript. The auxiliary bundles hold the original CMaps and the two standard fonts requested when system fonts are available. License notices are included alongside the files.

To regenerate the bundles, extract the official [npm package](https://www.npmjs.com/package/pdfjs-dist/v/6.5.438) and run `node tools/vendor-pdfjs.cjs /path/to/extracted/package` from the repository root.
