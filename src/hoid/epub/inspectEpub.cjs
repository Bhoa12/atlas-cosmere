'use strict';

const crypto = require('node:crypto');

const DEFAULT_LIMITS = Object.freeze({ entries: 4096, xmlBytes: 2_000_000, totalBytes: 64_000_000 });

function fail(code, message) {
  return { ok: false, error: { code, message } };
}

function safeArchivePath(value) {
  return typeof value === 'string' &&
    value.length > 0 && value.length <= 1024 &&
    !value.startsWith('/') && !value.includes('\\\\') &&
    !value.split('/').some(part => part === '..' || part === '');
}

function inspectEpub(buffer, adapters, options = {}) {
  try {
    if (!Buffer.isBuffer(buffer) || buffer.length < 4) return fail('INVALID_INPUT', 'Expected a non-empty EPUB buffer.');
    if (buffer.length > (options.limits?.totalBytes ?? DEFAULT_LIMITS.totalBytes)) return fail('ARCHIVE_TOO_LARGE', 'EPUB exceeds the configured byte limit.');
    if (buffer.readUInt32LE(0) !== 0x04034b50) return fail('NOT_ZIP', 'EPUB is not a ZIP archive.');
    if (!adapters || typeof adapters.openArchive !== 'function' || typeof adapters.parseXml !== 'function') {
      return fail('ADAPTER_REQUIRED', 'Archive and XML adapters are required.');
    }

    const archive = adapters.openArchive(buffer);
    if (!archive || typeof archive.list !== 'function' || typeof archive.read !== 'function') {
      return fail('INVALID_ARCHIVE_ADAPTER', 'Archive adapter does not satisfy the contract.');
    }

    const entries = archive.list();
    if (!Array.isArray(entries) || entries.length > (options.limits?.entries ?? DEFAULT_LIMITS.entries)) {
      return fail('INVALID_ARCHIVE_INDEX', 'Archive entry count is invalid or exceeds the limit.');
    }
    const names = new Set();
    for (const entry of entries) {
      if (!safeArchivePath(entry) || names.has(entry)) return fail('UNSAFE_ARCHIVE_PATH', 'Archive contains an unsafe or duplicate path.');
      names.add(entry);
    }

    if (!names.has('META-INF/container.xml')) return fail('CONTAINER_MISSING', 'EPUB container.xml is missing.');
    const containerBytes = archive.read('META-INF/container.xml');
    if (!Buffer.isBuffer(containerBytes) || containerBytes.length > (options.limits?.xmlBytes ?? DEFAULT_LIMITS.xmlBytes)) {
      return fail('INVALID_CONTAINER', 'container.xml is invalid or too large.');
    }

    const container = adapters.parseXml(containerBytes.toString('utf8'), 'container');
    const opfPath = container?.rootfile;
    if (!safeArchivePath(opfPath) || !names.has(opfPath)) return fail('PACKAGE_PATH_INVALID', 'Package document path is missing or unsafe.');

    const opfBytes = archive.read(opfPath);
    if (!Buffer.isBuffer(opfBytes) || opfBytes.length > (options.limits?.xmlBytes ?? DEFAULT_LIMITS.xmlBytes)) {
      return fail('INVALID_PACKAGE', 'Package document is invalid or too large.');
    }
    const pkg = adapters.parseXml(opfBytes.toString('utf8'), 'package');
    if (!pkg || typeof pkg.title !== 'string' || !Array.isArray(pkg.spine) || !Array.isArray(pkg.navigation)) {
      return fail('PACKAGE_SCHEMA_INVALID', 'Parsed package metadata does not satisfy the EPUB contract.');
    }

    const sections = [];
    for (const item of pkg.spine) {
      if (!item || typeof item.href !== 'string' || typeof item.id !== 'string') return fail('SPINE_INVALID', 'Spine contains an invalid item.');
      const resolved = resolveArchiveHref(opfPath, item.href);
      if (!resolved || !names.has(resolved)) return fail('SPINE_TARGET_MISSING', 'Spine references a missing or unsafe resource.');
      sections.push({ id: item.id, href: resolved, linear: item.linear !== 'no' });
    }

    const nav = pkg.navigation.map(item => {
      if (!item || typeof item.label !== 'string' || typeof item.href !== 'string') throw new Error('Invalid navigation item');
      const href = resolveArchiveHref(opfPath, item.href);
      if (!href || !names.has(href)) throw new Error('Navigation target is missing or unsafe');
      return { label: item.label.slice(0, 300), href };
    });

    return {
      ok: true,
      manifest: {
        schemaVersion: 1,
        title: pkg.title.slice(0, 500),
        language: typeof pkg.language === 'string' ? pkg.language.slice(0, 35) : null,
        identifier: typeof pkg.identifier === 'string' ? pkg.identifier.slice(0, 500) : null,
        packagePath: opfPath,
        sections,
        navigation: nav,
        sourceSha256: crypto.createHash('sha256').update(buffer).digest('hex'),
        contentStored: false
      }
    };
  } catch {
    return fail('INSPECTION_FAILED', 'EPUB inspection failed; no source content was retained.');
  }
}

function resolveArchiveHref(baseFile, href) {
  if (typeof href !== 'string' || href.length > 2048 || /^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('/') || href.includes('\\\\')) return null;
  const pathOnly = href.split('#', 1)[0].split('?', 1)[0];
  const base = baseFile.split('/').slice(0, -1);
  for (const part of pathOnly.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (!base.length) return null;
      base.pop();
    } else {
      let decoded;
      try { decoded = decodeURIComponent(part); } catch { return null; }
      if (decoded === '..' || decoded.includes('/') || decoded.includes('\\\\')) return null;
      base.push(decoded);
    }
  }
  return base.join('/');
}

module.exports = { inspectEpub, resolveArchiveHref };
