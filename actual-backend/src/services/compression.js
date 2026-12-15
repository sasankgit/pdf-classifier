const zlib = require('zlib');
const { promisify } = require('util');

const brotliCompress = promisify(zlib.brotliCompress);
const brotliDecompress = promisify(zlib.brotliDecompress);

// Brotli gives noticeably better ratios than gzip on PDF byte streams and needs
// no external binary (unlike Ghostscript-based recompression), so it's used here
// to shrink stored size without touching the PDF's actual content/quality.
async function compressPdf(buffer) {
  const compressed = await brotliCompress(buffer, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: 9,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buffer.length
    }
  });
  return compressed;
}

async function decompressPdf(buffer) {
  return brotliDecompress(buffer);
}

module.exports = { compressPdf, decompressPdf };
