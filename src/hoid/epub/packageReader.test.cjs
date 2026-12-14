'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const{parsePackage,resolveHref}=require('./packageReader.cjs');
const el=(name,attributes={},children=[],text='')=>({name,attributes,children,text});
const doc=()=>el('package',{version:'3.0','unique-identifier':'uid'},[
 el('metadata',{},[el('title',{},[],'Libro'),el('language',{},[],'es'),el('identifier',{},[],'urn:test')]),
 el('manifest',{},[el('item',{id:'c',href:'Text/a.xhtml','media-type':'application/xhtml+xml'}),el('item',{id:'nav',href:'nav.xhtml','media-type':'application/xhtml+xml',properties:'nav scripted'}),el('item',{id:'ncx',href:'toc.ncx','media-type':'application/x-dtbncx+xml'})]),
 el('spine',{toc:'ncx'},[el('itemref',{idref:'c'}),el('itemref',{idref:'c',linear:'no'})])
]);
const run=d=>parsePackage({opfPath:'OPS/book.opf',opfXml:'fixture',xmlParser:()=>d,readEntry:()=>''});
test('metadata, manifest, spine and EPUB navigation',()=>{const p=run(doc());assert.equal(p.metadata.titles[0],'Libro');assert.equal(p.spine[1].linear,false);assert.deepEqual(p.manifest[1].properties,['nav','scripted']);assert.equal(p.navigation.epub3,'OPS/nav.xhtml');assert.equal(p.navigation.ncx,'OPS/toc.ncx');});
test('relative href',()=>assert.equal(resolveHref('OPS','Text/a.xhtml'),'OPS/Text/a.xhtml'));
test('reject traversal',()=>assert.throws(()=>resolveHref('OPS','../../x'),/PATH_TRAVERSAL/));
test('reject absolute and scheme href',()=>{assert.throws(()=>resolveHref('OPS','/x'),/UNSAFE_HREF/);assert.throws(()=>resolveHref('OPS','https://x'),/UNSAFE_HREF/)});
test('reject encoded traversal',()=>assert.throws(()=>resolveHref('OPS','%252e%252e/%252e%252e/x'),/PATH_TRAVERSAL/));
test('reject unresolved spine id',()=>{const d=doc();d.children[2].children[0].attributes.idref='bad';assert.throws(()=>run(d),/UNRESOLVED_SPINE_REFERENCE/)});
test('reject duplicate manifest id',()=>{const d=doc();d.children[1].children[1].attributes.id='c';assert.throws(()=>run(d),/DUPLICATE_MANIFEST_ID/)});
test('reject incomplete package',()=>assert.throws(()=>parsePackage({opfPath:'a.opf',opfXml:'x',xmlParser:()=>el('package'),readEntry:()=>''}),/PACKAGE_STRUCTURE_INCOMPLETE/));
