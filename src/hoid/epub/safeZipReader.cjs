'use strict';

const { inflateRawSync } = require('node:zlib');
const { createHash } = require('node:crypto');

const DEFAULTS = Object.freeze({
  maxArchiveBytes: 64 * 1024 * 1024,
  maxEntries: 10000,
  maxEntryBytes: 8 * 1024 * 1024,
  maxTotalUncompressedBytes: 64 * 1024 * 1024,
  maxCompressionRatio: 100
});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function safeEntryName(name) {
  if (typeof name !== 'string' || !name || name.length > 1024 ||
      name.includes('\\') || name.startsWith('/') || /^[a-z][a-z0-9+.-]*:/i.test(name) ||
      /[\u0000-\u001f\u007f]/.test(name)) {
    throw new TypeError('Unsafe ZIP entry name');
  }
  const decoded = name.split('/').map(part => {
    let value = part;
    for (let i = 0; i < 4; i += 1) {
      let next;
      try { next = decodeURIComponent(value); } catch { throw new TypeError('Invalid ZIP entry encoding'); }
      if (next === value) break;
      value = next;
    }
    return value;
  });
  if (decoded.some(part => part === '.' || part === '..' || part.includes('/') || part.includes('\\'))) {
    throw new TypeError('ZIP entry traversal rejected');
  }
  return name;
}

function readSafeZip(input, overrides = {}) {
  const limits = { ...DEFAULTS, ...overrides };
  const bytes = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (bytes.length < 22 || bytes.length > limits.maxArchiveBytes) throw new RangeError('Archive size outside limits');

  let eocd = -1;
  const min = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= min; i -= 1) {
    if (bytes.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new TypeError('ZIP end-of-central-directory not found');
  const disk = bytes.readUInt16LE(eocd + 4);
  const centralDisk = bytes.readUInt16LE(eocd + 6);
  const diskEntries = bytes.readUInt16LE(eocd + 8);
  const entryCount = bytes.readUInt16LE(eocd + 10);
  const centralSize = bytes.readUInt32LE(eocd + 12);
  const centralOffset = bytes.readUInt32LE(eocd + 16);
  const commentLength = bytes.readUInt16LE(eocd + 20);
  if (disk || centralDisk || diskEntries !== entryCount || entryCount === 0xffff ||
      centralSize === 0xffffffff || centralOffset === 0xffffffff ||
      eocd + 22 + commentLength !== bytes.length) {
    throw new TypeError('Multi-disk, ZIP64 or malformed ZIP archives are unsupported');
  }
  if (entryCount > limits.maxEntries || centralOffset + centralSize > eocd) {
    throw new RangeError('ZIP directory outside limits');
  }

  const entries = new Map();
  let cursor = centralOffset;
  let total = 0;
  for (let index = 0; index < entryCount; index += 1) {
    if (cursor + 46 > centralOffset + centralSize || bytes.readUInt32LE(cursor) !== 0x02014b50) {
      throw new TypeError('Malformed ZIP central directory');
    }
    const flags = bytes.readUInt16LE(cursor + 8);
    const method = bytes.readUInt16LE(cursor + 10);
    const expectedCrc = bytes.readUInt32LE(cursor + 16);
    const compressedSize = bytes.readUInt32LE(cursor + 20);
    const uncompressedSize = bytes.readUInt32LE(cursor + 24);
    const nameLength = bytes.readUInt16LE(cursor + 28);
    const extraLength = bytes.readUInt16LE(cursor + 30);
    const entryCommentLength = bytes.readUInt16LE(cursor + 32);
    const localOffset = bytes.readUInt32LE(cursor + 42);
    const end = cursor + 46 + nameLength + extraLength + entryCommentLength;
    if (end > centralOffset + centralSize || compressedSize === 0xffffffff ||
        uncompressedSize === 0xffffffff || localOffset === 0xffffffff) {
      throw new TypeError('Unsupported ZIP64 or truncated entry');
    }
    if ((flags & 1) || (flags & 0x40) || ![0, 8].includes(method)) {
      throw new TypeError('Encrypted or unsupported ZIP entry');
    }
    const nameBytes = bytes.subarray(cursor + 46, cursor + 46 + nameLength);
    const name = safeEntryName(nameBytes.toString('utf8'));
    if (entries.has(name)) throw new TypeError('Duplicate ZIP entry');
    if (uncompressedSize > limits.maxEntryBytes ||
        (compressedSize === 0 && uncompressedSize > 0) ||
        (compressedSize > 0 && uncompressedSize / compressedSize > limits.maxCompressionRatio)) {
      throw new RangeError('ZIP entry expansion limit exceeded');
    }
    total += uncompressedSize;
    if (total > limits.maxTotalUncompressedBytes) throw new RangeError('ZIP total expansion limit exceeded');
    if (localOffset + 30 > centralOffset || bytes.readUInt32LE(localOffset) !== 0x04034b50) {
      throw new TypeError('Invalid ZIP local header');
    }
    const localNameLength = bytes.readUInt16LE(localOffset + 26);
    const localExtraLength = bytes.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > centralOffset || dataEnd < dataStart) throw new TypeError('ZIP entry data outside archive');
    const localName = bytes.subarray(localOffset + 30, localOffset + 30 + localNameLength).toString('utf8');
    if (localName !== name) throw new TypeError('ZIP local/central filename mismatch');

    const compressed = bytes.subarray(dataStart, dataEnd);
    let content;
    try {
      content = method === 0 ? Buffer.from(compressed) :
        inflateRawSync(compressed, { maxOutputLength: limits.maxEntryBytes });
    } catch {
      throw new TypeError('ZIP entry decompression failed');
    }
    if (content.length !== uncompressedSize || crc32(content) !== expectedCrc) {
      throw new TypeError('ZIP entry integrity check failed');
    }
    entries.set(name, Object.freeze({
      name,
      size: content.length,
      sha256: createHash('sha256').update(content).digest('hex'),
      content: Buffer.from(content)
    }));
    cursor = end;
  }
  if (cursor !== centralOffset + centralSize) throw new TypeError('Unexpected central directory trailing data');
  return entries;
}

function locateEpubPackage(entries) {
  if (!(entries instanceof Map)) throw new TypeError('entries must be a Map');
  const container = entries.get('META-INF/container.xml');
  if (!container) throw new TypeError('EPUB container.xml is missing');
  const xml = container.content.toString('utf8');
  if (xml.length > 256 * 1024 || /<!DOCTYPE|<!ENTITY/i.test(xml)) {
    throw new TypeError('Unsafe or oversized container.xml');
  }
  const matches = [...xml.matchAll(/<rootfile\\b([^>]*)\\/?\s*>/gi)];
  for (const match of matches) {
    const attrs = match[1];
    const media = attrs.match(/full-path\s*=\s*["']([^"']+)["']/i);
    const type = attrs.match(/media-type\s*=\s*["']([^"']+)["']/i);
    if (!media || !type || type[1].toLowerCase() !== 'application/oebps-package+xml') continue;
    const path = safeEntryName(media[1]);
    if (!entries.has(path)) throw new TypeError('EPUB package document is missing');
    return Object.freeze({ packagePath: path, packageSha256: entries.get(path).sha256 });
  }
  throw new TypeError('No valid EPUB package rootfile found');
}

module.exports = { readSafeZip, locateEpubPackage, safeEntryName, crc32 };
