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

function denseDataArray(value, label, maximum) {
  if (!Array.isArray(value) || value.length > maximum) {
    throw new TypeError(label + ' must be a bounded dense array');
  }
  const keys = Reflect.ownKeys(value);
  if (keys.some((key) => key !== 'length' && (typeof key !== 'string' || !/^(0|[1-9][0-9]*)$/.test(key)))) {
    throw new TypeError(label + ' must not contain custom or symbol properties');
  }
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !descriptor.enumerable || !('value' in descriptor)) {
      throw new TypeError(label + ' must not contain holes or accessors');
    }
  }
  return value;
}

function nonEmpty(value, label) {
  if (typeof value !== 'string' || value.length === 0 || value.trim() !== value ||
      /[\u0000-\u001f\u007f-\u009f]/u.test(value)) {
    throw new TypeError(label + ' must be a non-empty trimmed string without controls');
  }
  return value;
}

function safeHref(value, label) {
  nonEmpty(value, label);
  if (value.startsWith('/') || value.includes('\\') || value.includes('?') ||
      /^[a-z][a-z0-9+.-]*:/i.test(value)) {
    throw new TypeError(label + ' must be a package-relative href without query strings');
  }
  const path = value.split('#', 1)[0];
  const segments = path.split('/');
  if (segments.some((part) => part === '' || part === '.' || part === '..')) {
    throw new TypeError(label + ' contains an unsafe path segment');
  }
  for (const segment of segments) {
    let decoded;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      throw new TypeError(label + ' contains malformed percent encoding');
    }
    if (decoded === '.' || decoded === '..' || decoded.includes('/') || decoded.includes('\\') ||
        /[\u0000-\u001f\u007f-\u009f]/u.test(decoded)) {
      throw new TypeError(label + ' contains an encoded unsafe path segment');
    }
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
  const allowed = new Set(['workId', 'editionId', 'manifestDigest', 'manifestItems', 'spine', 'navLabels']);
  if (Reflect.ownKeys(input).some((key) => !allowed.has(key))) {
    throw new TypeError('input contains unknown properties');
  }
  const workId = nonEmpty(input.workId, 'workId');
  const editionId = nonEmpty(input.editionId, 'editionId');
  const manifestDigest = nonEmpty(input.manifestDigest, 'manifestDigest');
  if (!/^[a-f0-9]{64}$/i.test(manifestDigest)) {
    throw new TypeError('manifestDigest must be a SHA-256 hex digest');
  }
  denseDataArray(input.manifestItems, 'manifestItems', 20000);
  denseDataArray(input.spine, 'spine', 20000);
  const navLabels = input.navLabels === undefined ? [] : denseDataArray(input.navLabels, 'navLabels', 20000);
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
  for (const raw of navLabels) {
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
