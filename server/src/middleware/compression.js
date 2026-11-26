import { gzipSync } from 'node:zlib';

const COMPRESSIBLE_TYPE = /^(application\/(json|javascript)|text\/|image\/svg\+xml)/i;
const MIN_BYTES = 1024;

/**
 * Gzip-compresses eligible API JSON and text responses using Node's built-in zlib.
 * Small payloads (< 1 KB), binary downloads, and already-encoded responses pass through unchanged.
 */
export function compressResponses(req, res, next) {
  if (req.method === 'HEAD') {
    next();
    return;
  }

  const acceptEncoding = req.get('accept-encoding') ?? '';
  const supportsGzip = /\bgzip\b/i.test(acceptEncoding);
  const originalSend = res.send.bind(res);

  res.send = function compressSend(body) {
    if (res.headersSent || res.getHeader('Content-Encoding')) {
      return originalSend(body);
    }

    const isString = typeof body === 'string';
    const isBuffer = Buffer.isBuffer(body);
    if (!isString && !isBuffer) {
      return originalSend(body);
    }

    const contentType = String(res.getHeader('Content-Type') ?? '');
    if (!COMPRESSIBLE_TYPE.test(contentType)) {
      return originalSend(body);
    }

    res.vary('Accept-Encoding');
    if (!supportsGzip) {
      return originalSend(body);
    }

    const byteLength = isBuffer ? body.length : Buffer.byteLength(body);
    if (byteLength < MIN_BYTES) {
      return originalSend(body);
    }

    const compressed = gzipSync(body, { level: 6 });
    res.setHeader('Content-Encoding', 'gzip');
    res.removeHeader('Content-Length');
    return originalSend(compressed);
  };

  next();
}
