import { createHmac, timingSafeEqual } from 'node:crypto';
import { DomainError } from '../domain/errors.js';

function getTicketSecret(explicitSecret) {
  const secret = explicitSecret ?? process.env.TICKET_SECRET;
  if (!secret || secret.length < 16) {
    throw new DomainError('CONFIG_ERROR', 'TICKET_SECRET environment variable must be set (min 16 chars)');
  }
  return secret;
}

/**
 * Sign a ticket token containing only booking reference and issued-at timestamp.
 * Never includes personal data (name, email).
 */
export function signTicketToken({ ref, iat = Math.floor(Date.now() / 1000) }, secret) {
  const key = getTicketSecret(secret);
  const payload = Buffer.from(JSON.stringify({ ref, iat })).toString('base64url');
  const sig = createHmac('sha256', key).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

/**
 * Verify a ticket token in constant time and return { ref, iat }.
 */
export function verifyTicketToken(token, secret) {
  if (typeof token !== 'string' || !token.includes('.')) {
    throw new DomainError('INVALID_TICKET', 'Malformed ticket token');
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    throw new DomainError('INVALID_TICKET', 'Malformed ticket token');
  }
  const [payload, sig] = parts;
  const key = getTicketSecret(secret);
  const expectedSig = createHmac('sha256', key).update(payload).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    throw new DomainError('INVALID_TICKET', 'Invalid ticket signature');
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!decoded?.ref || typeof decoded.ref !== 'string') {
      throw new DomainError('INVALID_TICKET', 'Invalid ticket payload');
    }
    return { ref: decoded.ref, iat: decoded.iat };
  } catch (err) {
    if (err instanceof DomainError) throw err;
    throw new DomainError('INVALID_TICKET', 'Invalid ticket payload');
  }
}
