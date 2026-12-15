'use strict';

const CONTROL = /[\u0000-\u001f\u007f-\u009f]/u;

function fail(message) {
  const error = new TypeError(message);
  error.code = 'HOID_INVALID_EPUB_PACKAGE';
  throw error;
}

function record(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    fail(label + ' must be a plain object');
  }
  return value;
}

function text(value, label) {
  if (typeof value !== 'string' || value.length === 0 || value.trim() !== value || CONTROL.test(value)) {
    fail(label + ' must be a non-empty, trimmed string without control characters');
  }
  return value;
}

function safeHref(value) {
  text(value, 'manifest href');
  if (value.includes('\\') || value.startsWith('/') || value.startsWith('//') ||
      /^[a-z][a-z0-9+.-]*:/i.test(value) || value.includes('?') || value.includes('#')) {
    fail('manifest href must be a relative package path');
  }
  let decoded;
  try { decoded = decodeURIComponent(value); } catch { fail('manifest href has invalid encoding'); }
  if (decoded.includes('\\') || decoded.startsWith('/') || CONTROL.test(decoded)) fail('unsafe manifest href');
  const segments = decoded.split('/');
  if (segments.some(part => part === '' || part === '.' || part === '..')) fail('unsafe manifest href segments');
  return value;
}

function validateEpubPackage(input) {
  const pkg = record(input, 'package');
  if (pkg.packageVersion !== '2.0' && pkg.packageVersion !== '3.0') fail('unsupported EPUB package version');
  if (!Array.isArray(pkg.manifest) || pkg.manifest.length === 0) fail('manifest must be non-empty');
  if (!Array.isArray(pkg.spine) || pkg.spine.length === 0) fail('spine must be non-empty');

  const ids = new Set();
  const hrefs = new Set();
  const manifest = pkg.manifest.map((raw, index) => {
    const item = record(raw, 'manifest[' + index + ']');
    const id = text(item.id, 'manifest id');
    const href = safeHref(item.href);
    const mediaType = text(item.mediaType, 'manifest mediaType');
    if (ids.has(id)) fail('duplicate manifest id');
    const hrefKey = decodeURIComponent(href).normalize('NFC').toLocaleLowerCase('en-US');
    if (hrefs.has(hrefKey)) fail('duplicate manifest href');
    ids.add(id);
    hrefs.add(hrefKey);
    return Object.freeze({ id, href, mediaType, properties: item.properties === undefined ? '' : text(item.properties, 'manifest properties') });
  });

  const spineIds = new Set();
  const spine = pkg.spine.map((raw, index) => {
    const item = record(raw, 'spine[' + index + ']');
    const idref = text(item.idref, 'spine idref');
    if (!ids.has(idref)) fail('spine references unknown manifest id');
    if (spineIds.has(idref)) fail('duplicate spine idref');
    spineIds.add(idref);
    if (item.linear !== undefined && item.linear !== 'yes' && item.linear !== 'no') fail('invalid spine linear value');
    return Object.freeze({ idref, linear: item.linear || 'yes' });
  });

  const navItems = manifest.filter(item => item.properties.split(/\s+/).includes('nav'));
  if (pkg.packageVersion === '3.0' && navItems.length !== 1) fail('EPUB 3 requires exactly one navigation document');
  if (navItems.length > 1) fail('multiple navigation documents declared');

  return Object.freeze({
    packageVersion: pkg.packageVersion,
    uniqueIdentifier: text(pkg.uniqueIdentifier, 'uniqueIdentifier'),
    manifest: Object.freeze(manifest),
    spine: Object.freeze(spine),
    navigationHref: navItems[0] ? navItems[0].href : null
  });
}

module.exports = { validateEpubPackage };
