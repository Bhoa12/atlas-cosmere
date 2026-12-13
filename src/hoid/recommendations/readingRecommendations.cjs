'use strict';

const MAX_WORKS = 500;
const MAX_RECOMMENDATIONS = 50;

function plainObject(value) {
  return value !== null && typeof value === 'object' &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

function snapshot(value) {
  if (!Array.isArray(value) && !plainObject(value)) throw new TypeError('Expected plain data');
  const seen = new WeakSet();
  function copy(node, depth) {
    if (depth > 8) throw new TypeError('Input too deep');
    if (node === null || typeof node === 'string' || typeof node === 'boolean') return node;
    if (typeof node === 'number') {
      if (!Number.isFinite(node)) throw new TypeError('Invalid number');
      return node;
    }
    if (typeof node !== 'object' || seen.has(node)) throw new TypeError('Invalid or cyclic input');
    if (!Array.isArray(node) && !plainObject(node)) throw new TypeError('Expected plain data');
    seen.add(node);
    const out = Array.isArray(node) ? [] : Object.create(null);
    for (const key of Reflect.ownKeys(node)) {
      if (typeof key !== 'string') throw new TypeError('Symbol keys are forbidden');
      const descriptor = Object.getOwnPropertyDescriptor(node, key);
      if (!descriptor || !Object.hasOwn(descriptor, 'value')) throw new TypeError('Accessors are forbidden');
      out[key] = copy(descriptor.value, depth + 1);
    }
    seen.delete(node);
    return Object.freeze(out);
  }
  return copy(value, 0);
}

function createReadingRecommendationService({ verifyCatalog, readReaderState }) {
  if (typeof verifyCatalog !== 'function' || typeof readReaderState !== 'function') {
    throw new TypeError('Trusted catalog and reader-state ports are required');
  }

  async function recommend({ authenticatedReaderId, limit = 5, preferences = {} }) {
    if (typeof authenticatedReaderId !== 'string' || !authenticatedReaderId.trim()) {
      return { status: 'abstain', reason: 'MISSING_READER' };
    }
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 20) {
      return { status: 'abstain', reason: 'INVALID_LIMIT' };
    }

    let preferenceSnapshot;
    try { preferenceSnapshot = snapshot(preferences); }
    catch { return { status: 'abstain', reason: 'INVALID_PREFERENCES' }; }

    try {
      const rawState = await readReaderState(authenticatedReaderId);
      const state = snapshot(rawState);
      if (state.readerId !== authenticatedReaderId || !Array.isArray(state.completedWorkIds) ||
          state.completedWorkIds.length > MAX_WORKS ||
          !Array.isArray(state.inProgressWorkIds) || state.inProgressWorkIds.length > MAX_WORKS ||
          [...state.completedWorkIds, ...state.inProgressWorkIds].some(id => typeof id !== 'string' || !id)) {
        return { status: 'abstain', reason: 'INVALID_READER_STATE' };
      }

      const rawCatalog = await verifyCatalog();
      const catalog = snapshot(rawCatalog);
      if (!Array.isArray(catalog.works) || !Array.isArray(catalog.prerequisites) ||
          catalog.works.length > MAX_WORKS || catalog.prerequisites.length > MAX_WORKS * 4 ||
          catalog.verified !== true || typeof catalog.revision !== 'string' || !catalog.revision) {
        return { status: 'abstain', reason: 'UNVERIFIED_CATALOG' };
      }

      const works = new Map();
      for (const work of catalog.works) {
        if (!plainObject(work) || typeof work.workId !== 'string' || !work.workId ||
            typeof work.title !== 'string' || !work.title || works.has(work.workId) ||
            work.recommendable !== true) {
          return { status: 'abstain', reason: 'INVALID_CATALOG_ENTRY' };
        }
        works.set(work.workId, work);
      }

      const completed = new Set(state.completedWorkIds);
      const inProgress = new Set(state.inProgressWorkIds);
      if (completed.size !== state.completedWorkIds.length ||
          inProgress.size !== state.inProgressWorkIds.length ||
          [...completed].some(id => inProgress.has(id))) {
        return { status: 'abstain', reason: 'AMBIGUOUS_READER_STATE' };
      }

      const prerequisites = new Map();
      for (const edge of catalog.prerequisites) {
        if (!plainObject(edge) || typeof edge.workId !== 'string' ||
            typeof edge.requiresWorkId !== 'string' || edge.workId === edge.requiresWorkId ||
            !works.has(edge.workId) || !works.has(edge.requiresWorkId)) {
          return { status: 'abstain', reason: 'INVALID_PREREQUISITE_GRAPH' };
        }
        const list = prerequisites.get(edge.workId) || [];
        if (list.includes(edge.requiresWorkId)) return { status: 'abstain', reason: 'DUPLICATE_PREREQUISITE' };
        list.push(edge.requiresWorkId);
        prerequisites.set(edge.workId, list);
      }

      // Reject cycles: the reviewed prerequisite graph must be a DAG.
      const visiting = new Set(), visited = new Set();
      function visit(id) {
        if (visiting.has(id)) return false;
        if (visited.has(id)) return true;
        visiting.add(id);
        for (const dependency of prerequisites.get(id) || []) if (!visit(dependency)) return false;
        visiting.delete(id); visited.add(id); return true;
      }
      for (const id of works.keys()) if (!visit(id)) {
        return { status: 'abstain', reason: 'CYCLIC_PREREQUISITE_GRAPH' };
      }

      const requestedTags = Array.isArray(preferenceSnapshot.tags)
        ? new Set(preferenceSnapshot.tags.filter(x => typeof x === 'string')) : new Set();
      const candidates = [];
      for (const [workId, work] of works) {
        if (completed.has(workId) || inProgress.has(workId)) continue;
        const required = prerequisites.get(workId) || [];
        if (!required.every(id => completed.has(id))) continue;
        const tags = Array.isArray(work.tags) ? work.tags : [];
        const matchedTags = tags.filter(tag => requestedTags.has(tag));
        candidates.push({
          workId,
          title: work.title,
          reasons: [
            required.length ? 'ALL_REVIEWED_PREREQUISITES_COMPLETED' : 'NO_REVIEWED_PREREQUISITES',
            ...(matchedTags.length ? ['MATCHES_READER_PREFERENCES'] : [])
          ],
          matchedPreferenceTags: matchedTags,
          catalogRevision: catalog.revision
        });
      }
      candidates.sort((a, b) =>
        b.matchedPreferenceTags.length - a.matchedPreferenceTags.length ||
        a.title.localeCompare(b.title));
      return { status: 'ok', recommendations: candidates.slice(0, Math.min(limit, MAX_RECOMMENDATIONS)) };
    } catch {
      return { status: 'abstain', reason: 'TRUSTED_DEPENDENCY_FAILURE' };
    }
  }

  return Object.freeze({ recommend });
}

module.exports = { createReadingRecommendationService };
