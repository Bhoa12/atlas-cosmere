'use strict';

const { createHash } = require('node:crypto');

function plainRecord(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(label + ' must be a plain record');
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    throw new TypeError(label + ' must not have a custom prototype');
  }
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (typeof key !== 'string' || !descriptor || !('value' in descriptor)) {
      throw new TypeError(label + ' must contain only string data properties');
    }
  }
  return value;
}

function nonEmpty(value, label) {
  if (typeof value !== 'string' || value.length === 0 || value.trim() !== value) {
    throw new TypeError(label + ' must be a non-empty trimmed string');
  }
  return value;
}

function safeHref(value, label) {
  nonEmpty(value, label);
  if (value.startsWith('/') || value.includes('\\') || /^[a-z][a-z0-9+.-]*:/i.test(value)) {
    throw new TypeError(label + ' must be a package-relative href');
  }
  const path = value.split('#', 1)[0];
  const segments = path.split('/');
  if (segments.some((part) => part === '' || part === '.' || part === '..')) {
    throw new TypeError(label + ' contains an unsafe path segment');
  }
  return value;
}

function digest(value) {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/**
 * Builds stable, content-independent identities for spine reading units.
 * It deliberately does not infer chapter numbers or narrative semantics.
 */
function buildReadingSequence(input) {
  plainRecord(input, 'input');
  const workId = nonEmpty(input.workId, 'workId');
  const editionId = nonEmpty(input.editionId, 'editionId');
  const manifestDigest = nonEmpty(input.manifestDigest, 'manifestDigest');
  if (!/^[a-f0-9]{64}$/i.test(manifestDigest)) {
    throw new TypeError('manifestDigest must be a SHA-256 hex digest');
  }
  if (!Array.isArray(input.manifestItems) || !Array.isArray(input.spine)) {
    throw new TypeError('manifestItems and spine must be arrays');
  }
  const items = new Map();
  for (const raw of input.manifestItems) {
    const item = plainRecord(raw, 'manifest item');
    const id = nonEmpty(item.id, 'manifest item id');
    const href = safeHref(item.href, 'manifest item href');
    nonEmpty(item.mediaType, 'manifest item mediaType');
    if (items.has(id)) throw new TypeError('duplicate manifest id: ' + id);
    items.set(id, Object.freeze({ id, href, mediaType: item.mediaType }));
  }
  const labels = new Map();
  for (const raw of (input.navLabels || [])) {
    const entry = plainRecord(raw, 'navigation label');
    const href = safeHref(entry.href, 'navigation href');
    const label = nonEmpty(entry.label, 'navigation label text');
    if (labels.has(href)) throw new TypeError('duplicate navigation href: ' + href);
    labels.set(href, label);
  }
  const seen = new Set();
  const units = input.spine.map((raw, index) => {
    const entry = plainRecord(raw, 'spine entry');
    const idref = nonEmpty(entry.idref, 'spine idref');
    if (seen.has(idref)) throw new TypeError('duplicate spine idref: ' + idref);
    seen.add(idref);
    const item = items.get(idref);
    if (!item) throw new TypeError('spine references missing manifest item: ' + idref);
    if (item.mediaType !== 'application/xhtml+xml') {
      throw new TypeError('spine item must be XHTML: ' + idref);
    }
    const identity = [workId, editionId, manifestDigest.toLowerCase(), String(index), item.id].join('\0');
    return Object.freeze({
      unitId: 'ru_' + digest(identity),
      workId,
      editionId,
      ordinal: index,
      manifestItemId: item.id,
      href: item.href,
      navigationLabel: labels.get(item.href) || null,
      unitKind: 'reading-unit'
    });
  });
  return Object.freeze(units);
}

module.exports = { buildReadingSequence };
