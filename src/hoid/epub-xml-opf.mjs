const XML_NS = 'http://www.w3.org/XML/1998/namespace';
const OPF_NS = 'http://www.idpf.org/2007/opf';
const CONTAINER_NS = 'urn:oasis:names:tc:opendocument:xmlns:container';

function fail(code) { const error = new Error(code); error.code = code; throw error; }
function decodeXmlText(value) {
  const decoded = value.replace(/&(#x[0-9a-fA-F]+|#\\d+|amp|lt|gt|quot|apos);/g, (_, e) => {
    if (e === 'amp') return '&'; if (e === 'lt') return '<'; if (e === 'gt') return '>';
    if (e === 'quot') return '"'; if (e === 'apos') return "'";
    const n = e.startsWith('#x') ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    if (!Number.isInteger(n) || n < 1 || n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff) ||
      (n < 0x20 && ![9, 10, 13].includes(n))) fail('XML_INVALID_CHARACTER_REFERENCE');
    return String.fromCodePoint(n);
  }).replace(/&[^;\\s<]+;/g, () => fail('XML_UNKNOWN_ENTITY'));
  const residual = value.replace(/&(?:#x[0-9a-fA-F]+|#\\d+|amp|lt|gt|quot|apos);/g, '');
  if (residual.includes('&')) fail('XML_UNKNOWN_ENTITY');
  return decoded;
}
function splitName(name) {
  const p = name.split(':');
  if (p.length > 2 || p.some(x => !/^[A-Za-z_][A-Za-z0-9._-]*$/.test(x))) fail('XML_INVALID_NAME');
  return p.length === 2 ? { prefix: p[0], localName: p[1] } : { prefix: '', localName: p[0] };
}
function startTag(source) {
  const m = /^<([A-Za-z_][A-Za-z0-9._:-]*)([\s\S]*?)\s*(\/?)>$/.exec(source);
  if (!m) fail('XML_INVALID_TAG');
  splitName(m[1]);
  const attrs = []; let rest = m[2]; let offset = 0;
  while (offset < rest.length) {
    while (/\s/.test(rest[offset] || '')) offset++;
    if (offset >= rest.length) break;
    const a = /^([A-Za-z_][A-Za-z0-9._:-]*)\s*=\s*("([^"]*)"|'([^']*)')/.exec(rest.slice(offset));
    if (!a) fail('XML_INVALID_ATTRIBUTE');
    splitName(a[1]);
    if (attrs.some(x => x.qName === a[1])) fail('XML_DUPLICATE_ATTRIBUTE');
    attrs.push({ qName: a[1], value: decodeXmlText(a[3] ?? a[4] ?? '') });
    offset += a[0].length;
  }
  return { qName: m[1], attrs, selfClosing: m[3] === '/' };
}
export function parseSafeXml(input, options = {}) {
  const limits = { maxBytes: options.maxBytes ?? 1048576, maxDepth: options.maxDepth ?? 64,
    maxNodes: options.maxNodes ?? 20000, maxAttributes: options.maxAttributes ?? 64 };
  if (typeof input !== 'string') fail('XML_INPUT_INVALID');
  if (Buffer.byteLength(input, 'utf8') > limits.maxBytes) fail('XML_SIZE_LIMIT');
  if (input.includes('\0')) fail('XML_INVALID_CHARACTER');
  if (/<!DOCTYPE|<!ENTITY/i.test(input)) fail('XML_DTD_FORBIDDEN');
  const doc = { qName: '#document', localName: '#document', namespaceURI: '', attributes: [], children: [], text: '' };
  const stack = [{ node: doc, ns: Object.create(null) }]; let nodes = 0; let i = 0;
  while (i < input.length) {
    if (input[i] !== '<') {
      const e = input.indexOf('<', i); const stop = e < 0 ? input.length : e;
      const t = decodeXmlText(input.slice(i, stop)); if (t.trim()) stack.at(-1).node.text += t;
      i = stop; continue;
    }
    if (input.startsWith('<!--', i)) {
      const e = input.indexOf('-->', i + 4);
      if (e < 0 || input.slice(i + 4, e).includes('--')) fail('XML_COMMENT_INVALID');
      i = e + 3; continue;
    }
    if (input.startsWith('<![CDATA[', i)) {
      const e = input.indexOf(']]>', i + 9); if (e < 0) fail('XML_CDATA_INVALID');
      stack.at(-1).node.text += input.slice(i + 9, e); i = e + 3; continue;
    }
    if (input.startsWith('<?', i)) {
      const e = input.indexOf('?>', i + 2); if (e < 0) fail('XML_PI_INVALID');
      i = e + 2; continue;
    }
    if (input.startsWith('<!', i)) fail('XML_DECLARATION_FORBIDDEN');
    let e = i + 1; let quote = '';
    for (; e < input.length; e++) {
      const ch = input[e];
      if (quote) { if (ch === quote) quote = ''; }
      else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === '>') break;
    }
    if (e >= input.length || quote) fail('XML_TAG_UNTERMINATED');
    const token = input.slice(i, e + 1); i = e + 1;
    if (token.startsWith('</')) {
      const m = /^<\/([A-Za-z_][A-Za-z0-9._:-]*)\s*>$/.exec(token);
      if (!m || stack.length === 1) fail('XML_CLOSE_INVALID');
      if (stack.pop().node.qName !== m[1]) fail('XML_TAG_MISMATCH');
      continue;
    }
    const tag = startTag(token); if (tag.attrs.length > limits.maxAttributes) fail('XML_ATTRIBUTE_LIMIT');
    const parent = stack.at(-1); const ns = Object.assign(Object.create(null), parent.ns);
    if (!ns.xml) ns.xml = XML_NS;
    for (const a of tag.attrs) {
      if (a.qName === 'xmlns') ns[''] = a.value;
      else if (a.qName.startsWith('xmlns:')) ns[a.qName.slice(6)] = a.value;
    }
    const name = splitName(tag.qName); const uri = name.prefix ? ns[name.prefix] : (ns[''] || '');
    if (name.prefix && !uri) fail('XML_UNBOUND_PREFIX');
    const attrs = tag.attrs.map(a => {
      const n = splitName(a.qName); const u = a.qName === 'xmlns' || n.prefix === 'xmlns'
        ? 'http://www.w3.org/2000/xmlns/' : n.prefix ? ns[n.prefix] : '';
      if (n.prefix && !u) fail('XML_UNBOUND_PREFIX');
      return { ...a, localName: n.localName, namespaceURI: u };
    });
    const node = { qName: tag.qName, localName: name.localName, namespaceURI: uri, attributes: attrs, children: [], text: '' };
    parent.node.children.push(node); if (++nodes > limits.maxNodes) fail('XML_NODE_LIMIT');
    if (!tag.selfClosing) { if (stack.length > limits.maxDepth) fail('XML_DEPTH_LIMIT'); stack.push({ node, ns }); }
  }
  if (stack.length !== 1) fail('XML_UNCLOSED_TAG');
  if (doc.children.length !== 1) fail('XML_ROOT_COUNT');
  return doc.children[0];
}
function named(node, local, uri) { return node.children.filter(x => x.localName === local && (uri === undefined || x.namespaceURI === uri)); }
function getAttr(node, local) { return node.attributes.find(x => x.localName === local && !x.namespaceURI)?.value; }
function required(v, code) { if (!v) fail(code); return v; }
export function parseEpubContainer(xml) {
  const root = parseSafeXml(xml, { maxBytes: 131072, maxNodes: 2000 });
  if (root.localName !== 'container' || root.namespaceURI !== CONTAINER_NS) fail('EPUB_CONTAINER_ROOT_INVALID');
  const files = named(root, 'rootfiles', CONTAINER_NS).flatMap(x => named(x, 'rootfile', CONTAINER_NS))
    .filter(x => getAttr(x, 'media-type') === 'application/oebps-package+xml');
  if (files.length !== 1) fail('EPUB_ROOTFILE_COUNT_INVALID');
  return { packagePath: required(getAttr(files[0], 'full-path'), 'EPUB_PACKAGE_PATH_MISSING') };
}
export function parseEpubPackage(xml) {
  const root = parseSafeXml(xml);
  if (root.localName !== 'package' || root.namespaceURI !== OPF_NS) fail('EPUB_PACKAGE_ROOT_INVALID');
  const meta = named(root, 'metadata', OPF_NS)[0], man = named(root, 'manifest', OPF_NS)[0], spineNode = named(root, 'spine', OPF_NS)[0];
  if (!meta || !man || !spineNode) fail('EPUB_PACKAGE_SECTION_MISSING');
  const metadata = {};
  for (const item of meta.children) if (item.namespaceURI === OPF_NS || item.namespaceURI === 'http://purl.org/dc/elements/1.1/') {
    const value = item.text.trim(); if (value && !metadata[item.localName]) metadata[item.localName] = value;
  }
  const manifest = named(man, 'item', OPF_NS).map(x => ({
    id: required(getAttr(x, 'id'), 'EPUB_MANIFEST_ID_MISSING'),
    href: required(getAttr(x, 'href'), 'EPUB_MANIFEST_HREF_MISSING'),
    mediaType: required(getAttr(x, 'media-type'), 'EPUB_MANIFEST_MEDIA_TYPE_MISSING'),
    properties: (getAttr(x, 'properties') || '').split(/\s+/).filter(Boolean)
  }));
  const ids = new Set();
  for (const x of manifest) { if (ids.has(x.id)) fail('EPUB_MANIFEST_DUPLICATE_ID'); ids.add(x.id); }
  const spine = named(spineNode, 'itemref', OPF_NS).map(x => ({
    idref: required(getAttr(x, 'idref'), 'EPUB_SPINE_IDREF_MISSING'), linear: getAttr(x, 'linear') !== 'no'
  }));
  for (const x of spine) if (!ids.has(x.idref)) fail('EPUB_SPINE_REFERENCE_MISSING');
  const nav = manifest.filter(x => x.properties.includes('nav'));
  if (nav.length > 1) fail('EPUB_NAV_DUPLICATE');
  return { metadata, manifest, spine, navigation: nav[0] ? { href: nav[0].href, mediaType: nav[0].mediaType } : null,
    tocId: getAttr(spineNode, 'toc') || null };
}
