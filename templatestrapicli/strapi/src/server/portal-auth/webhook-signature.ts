import crypto from 'node:crypto';

export function verifyLogtoWebhookSignature(
  rawBody: Buffer | string,
  signingKey: string,
  signatureHeader: string | undefined,
): boolean {
  if (!signingKey || typeof signatureHeader !== 'string' || !signatureHeader.trim()) {
    return false;
  }
  const bodyBuf = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody), 'utf8');
  const expected = crypto.createHmac('sha256', signingKey).update(bodyBuf).digest('hex');
  const provided = signatureHeader.trim().toLowerCase();
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}
