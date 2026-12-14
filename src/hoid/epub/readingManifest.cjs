'use strict';

const { createHash } = require('node:crypto');

function plainRecord(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw new TypeError(name + ' must be a plain object');
  }
  for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(value))) {
    if (!Object.prototype.hasOwnProperty.call(descriptor, 'value')) {
      throw new TypeError(name + ' must not contain accessors');
    }
  }
  return value;
}

function safeHref(raw) {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 1024 ||
      raw.includes('\\') || /^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith('//')) {
    throw new TypeError('Navigation href must be a relative EPUB resource path');
  }
  const withoutFragment = raw.split('#', 1)[0].split('?', 1)[0];
  let decoded = withoutFragment;
  try {
    // Decode repeatedly so double-encoded traversal cannot bypass this boundary.
    for (let pass = 0; pass < 5; pass += 1) {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
      if (pass === 4 && /%[0-9a-f]{2}/i.test(decoded)) {
        throw new TypeError('Excessively encoded href');
      }
    }
  } catch (error) {
    if (error instanceof TypeError && error.message === 'Excessively encoded href') throw error;
    throw new TypeError('Invalid href encoding');
  }
  if (decoded.startsWith('/') || decoded.includes('\\\\') || /[\\u0000-\\u001f\\u007f]/.test(decoded)) {
    throw new TypeError('Navigation href must be a safe relative resource path');
  }
  const segments = decoded.split('/');
  if (segments.some(segment => segment === '..' || segment === '.' || segment === '')) {
    throw new TypeError('Navigation href must not traverse directories');
  }
  return raw;
}

function buildReadingManifest(input) {
  plainRecord(input, 'input');
  const { sourceId, editionId, packageMetadata, navigation } = input;
  if (typeof sourceId !== 'string' || !/^[a-z0-9][a-z0-9._-]{1,79}$/.test(sourceId)) {
    throw new TypeError('Invalid sourceId');
  }
  if (typeof editionId !== 'string' || !editionId.trim() || editionId.length > 160) {
    throw new TypeError('Invalid editionId');
  }
  plainRecord(packageMetadata, 'packageMetadata');
  const { title, language, identifier } = packageMetadata;
  for (const [key, value] of Object.entries({ title, language, identifier })) {
    if (typeof value !== 'string' || !value.trim() || value.length > 500) {
      throw new TypeError('Invalid package metadata: ' + key);
    }
  }
  if (!Array.isArray(navigation) || Object.getPrototypeOf(navigation) !== Array.prototype || navigation.length > 5000) {
    throw new TypeError('navigation must be a bounded ordinary array');
  }

  const seen = new Set();
  const items = navigation.map((raw, index) => {
    plainRecord(raw, 'navigation item');
    const href = safeHref(raw.href);
    if (seen.has(href)) throw new TypeError('Duplicate navigation href');
    seen.add(href);
    if (typeof raw.label !== 'string' || !raw.label.trim() || raw.label.length > 300) {
      throw new TypeError('Invalid navigation label');
    }
    const kind = raw.kind === undefined ? 'section' : raw.kind;
    if (!['chapter', 'part', 'interlude', 'section'].includes(kind)) {
      throw new TypeError('Invalid navigation kind');
    }
    return Object.freeze({ ordinal: index + 1, label: raw.label.trim(), href, kind });
  });

  const payload = {
    schemaVersion: 1,
    sourceId,
    editionId: editionId.trim(),
    metadata: {
      title: title.trim(),
      language: language.trim(),
      identifier: identifier.trim()
    },
    navigation: items
  };
  const canonical = JSON.stringify(payload);
  const digest = createHash('sha256').update(canonical, 'utf8').digest('hex');
  return Object.freeze({ ...payload, digest });
}

module.exports = { buildReadingManifest };
