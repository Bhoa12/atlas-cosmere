import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSafeXml, parseEpubContainer, parseEpubPackage } from './epub-xml-opf.mjs';
const container = `<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OPS/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`;
const opf = `<package xmlns="http://www.idpf.org/2007/opf"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Fixture &amp; Test</dc:title><dc:language>en</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="c1" href="chapter.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>`;
test('reads container rootfile', () => assert.deepEqual(parseEpubContainer(container), { packagePath: 'OPS/package.opf' }));
test('reads OPF metadata, manifest, nav and spine only', () => {
 const r = parseEpubPackage(opf); assert.equal(r.metadata.title, 'Fixture & Test'); assert.equal(r.metadata.language, 'en');
 assert.equal(r.manifest.length, 2); assert.equal(r.spine[0].idref, 'c1'); assert.equal(r.navigation.href, 'nav.xhtml');
 assert.equal(Object.hasOwn(r, 'chapterText'), false);
});
test('rejects DTD and external entities', () => assert.throws(() => parseSafeXml('<!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]><x/>'), { code: 'XML_DTD_FORBIDDEN' }));
test('rejects unknown entities', () => assert.throws(() => parseSafeXml('<x>&external;</x>'), { code: 'XML_UNKNOWN_ENTITY' }));
test('rejects malformed structure and namespace prefixes', () => {
 assert.throws(() => parseSafeXml('<a><b></a>'), { code: 'XML_TAG_MISMATCH' });
 assert.throws(() => parseSafeXml('<p:x/>'), { code: 'XML_UNBOUND_PREFIX' });
 assert.throws(() => parseSafeXml('<a/><b/>'), { code: 'XML_ROOT_COUNT' });
});
test('rejects duplicate IDs and unresolved spine references', () => {
 assert.throws(() => parseEpubPackage(opf.replace('id="c1"', 'id="nav"')), { code: 'EPUB_MANIFEST_DUPLICATE_ID' });
 assert.throws(() => parseEpubPackage(opf.replace('idref="c1"', 'idref="missing"')), { code: 'EPUB_SPINE_REFERENCE_MISSING' });
});
test('enforces input, depth and node limits', () => {
 assert.throws(() => parseSafeXml('<x/>', { maxBytes: 2 }), { code: 'XML_SIZE_LIMIT' });
 assert.throws(() => parseSafeXml('<a><b><c/></b></a>', { maxDepth: 1 }), { code: 'XML_DEPTH_LIMIT' });
 assert.throws(() => parseSafeXml('<a><b/><c/></a>', { maxNodes: 2 }), { code: 'XML_NODE_LIMIT' });
});

test('handles quoted greater-than signs and the predefined xml namespace', () => {
 const node = parseSafeXml('<x xml:lang="en" label="a > b"/>');
 assert.equal(node.attributes.find(a => a.localName === 'lang').namespaceURI, 'http://www.w3.org/XML/1998/namespace');
 assert.equal(node.attributes.find(a => a.localName === 'label').value, 'a > b');
});
test('rejects a bare ampersand', () => assert.throws(() => parseSafeXml('<x>bad & text</x>'), { code: 'XML_UNKNOWN_ENTITY' }));
