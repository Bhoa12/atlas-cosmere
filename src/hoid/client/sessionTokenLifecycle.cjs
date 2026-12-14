'use strict';

const DEFAULT_REFRESH_SKEW_MS = 60_000;

function validSession(value) {
  return value && typeof value === 'object' &&
    typeof value.accessToken === 'string' && value.accessToken.length > 0 &&
    Number.isSafeInteger(value.expiresAt) && value.expiresAt > 0;
}

function createSessionTokenLifecycle({
  loadSession,
  refreshSession,
  now = Date.now,
  refreshSkewMs = DEFAULT_REFRESH_SKEW_MS
} = {}) {
  if (typeof loadSession !== 'function' || typeof refreshSession !== 'function') {
    throw new TypeError('loadSession and refreshSession are required');
  }
  if (typeof now !== 'function' || !Number.isSafeInteger(refreshSkewMs) || refreshSkewMs < 0) {
    throw new TypeError('invalid clock or refreshSkewMs');
  }

  let cached = null;
  let loaded = false;
  let refreshInFlight = null;
  let generation = 0;

  async function getAccessToken() {
    const observedGeneration = generation;
    if (!loaded) {
      const session = await loadSession();
      if (observedGeneration !== generation) throw new Error('session changed');
      if (!validSession(session)) throw new Error('no valid session');
      cached = { accessToken: session.accessToken, expiresAt: session.expiresAt };
      loaded = true;
    }

    if (!cached) throw new Error('no valid session');
    if (cached.expiresAt > now() && cached.expiresAt - now() > refreshSkewMs) {
      return cached.accessToken;
    }

    if (!refreshInFlight) {
      const beforeRefresh = cached;
      const refreshGeneration = generation;
      let refreshPromise;
      refreshPromise = Promise.resolve()
        .then(() => refreshSession({ ...beforeRefresh }))
        .then(next => {
          if (refreshGeneration !== generation) throw new Error('session changed');
          if (!validSession(next) || next.expiresAt <= now()) throw new Error('invalid refreshed session');
          cached = { accessToken: next.accessToken, expiresAt: next.expiresAt };
          return cached.accessToken;
        })
        .finally(() => {
          if (refreshInFlight === refreshPromise) refreshInFlight = null;
        });
      refreshInFlight = refreshPromise;
    }
    return refreshInFlight;
  }

  function clearSession() {
    generation += 1;
    cached = null;
    loaded = false;
    refreshInFlight = null;
  }

  return Object.freeze({ getAccessToken, clearSession });
}

module.exports = { createSessionTokenLifecycle };
