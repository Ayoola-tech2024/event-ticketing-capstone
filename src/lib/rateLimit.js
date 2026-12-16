import { DomainError } from '../domain/errors.js';

/**
 * Simple in-memory sliding-window rate limiter per key (e.g., IP + route).
 */
export function createRateLimiter({ maxRequests = 30, windowMs = 60 * 1000, now = () => Date.now() } = {}) {
  const hits = new Map();

  return {
    check(key) {
      const current = now();
      const cutoff = current - windowMs;
      const list = (hits.get(key) ?? []).filter((ts) => ts > cutoff);
      if (list.length >= maxRequests) {
        throw new DomainError('RATE_LIMITED', 'Too many requests, please try again later');
      }
      list.push(current);
      hits.set(key, list);
    },
    reset() {
      hits.clear();
    },
  };
}
