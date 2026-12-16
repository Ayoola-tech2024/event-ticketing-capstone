/**
 * Controllable clock abstraction so domain logic and tests can inject "now".
 */
export function createClock(initialNow = new Date()) {
  let current = initialNow instanceof Date ? initialNow.getTime() : new Date(initialNow).getTime();

  return {
    now() {
      return new Date(current);
    },
    nowIso() {
      return new Date(current).toISOString();
    },
    advanceMs(ms) {
      current += ms;
      return new Date(current);
    },
    set(nextNow) {
      current = nextNow instanceof Date ? nextNow.getTime() : new Date(nextNow).getTime();
      return new Date(current);
    },
  };
}

export const systemClock = {
  now() {
    return new Date();
  },
  nowIso() {
    return new Date().toISOString();
  },
};
