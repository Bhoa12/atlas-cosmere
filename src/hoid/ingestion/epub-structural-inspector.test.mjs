import test from "node:test";
import assert from "node:assert/strict";
import { inspectEpub } from "./epub-structural-inspector.mjs";
const files={
 "META-INF/container.xml":'<container><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>',
 "OPS/book.opf":'<package><metadata><dc:title>Demo Book</dc:title><dc:identifier>urn:test:edition-1</dc:identifier><dc:language>es</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" properties="nav"/><item id="c1" href="text/c1.xhtml"/><item id="c2" href="text/c2.xhtml"/></manifest><spine><itemref idref="c1"/><itemref idref="c2"/></spine></package>',
 "OPS/nav.xhtml":'<html><body><nav><a href="text/c1.xhtml">Capítulo 1</a><a href="text/c2.xhtml">Interludio</a></nav></body></html>',
 "OPS/text/c1.xhtml":"<html><body>PRIVATE NARRATIVE MUST NEVER BE RETURNED</body></html>",
 "OPS/text/c2.xhtml":"<html><body>PRIVATE</body></html>"
};
const archivePort={open:async()=>({list:async()=>Object.keys(files),readText:async p=>files[p]})};
const digestPort={sha256:async()=>"a".repeat(64)};
const bytes=new Uint8Array([0x50,0x4b,0x03,0x04]);
const input={bytes,archivePort,digestPort,sourceId:"demo-book",declaredTitle:"Demo Book"};
test("extracts edition metadata and ordered structural units without returning prose",async()=>{
 const r=await inspectEpub(input); assert.equal(r.valid,true); assert.equal(r.detectedTitle,"Demo Book");
 assert.equal(r.editionId,"urn:test:edition-1"); assert.equal(r.units.length,2);
 assert.equal(r.units[0].kind,"chapter"); assert.equal(r.units[0].chapterOrdinal,1);
 assert.equal(r.units[1].kind,"interlude"); assert.equal(JSON.stringify(r).includes("PRIVATE NARRATIVE"),false);
});
test("rejects traversal entries and XML entity declarations",async()=>{
 const hostile={open:async()=>({list:async()=>[...Object.keys(files),"../secret"],readText:async p=>files[p]})};
 assert.equal((await inspectEpub({...input,archivePort:hostile})).code,"INVALID_ARCHIVE_ENTRIES");
 const entity={open:async()=>({list:async()=>Object.keys(files),readText:async p=>p.endsWith("container.xml")?'<!DOCTYPE x [<!ENTITY e "x">]><container><rootfile full-path="OPS/book.opf"/></container>':files[p]})};
 assert.equal((await inspectEpub({...input,archivePort:entity})).code,"INVALID_CONTAINER_XML");
});
test("rejects unresolved spine references and invalid digest values",async()=>{
 const bad={open:async()=>({list:async()=>Object.keys(files),readText:async p=>p==="OPS/book.opf"?files[p].replace('idref="c2"','idref="missing"'):files[p]})};
 assert.equal((await inspectEpub({...input,archivePort:bad})).code,"INVALID_SPINE");
 assert.equal((await inspectEpub({...input,digestPort:{sha256:async()=>"bad"}})).code,"INVALID_DIGEST");
});
