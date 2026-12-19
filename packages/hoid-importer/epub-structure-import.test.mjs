import test from "node:test";
import assert from "node:assert/strict";
import { normalizeEpubStructure } from "./epub-structure-import.mjs";
const valid = () => ({ workId:"mistborn-final-empire", editionId:"private-epub-edition-a", sourceRef:"private-source:cosmere.epub", units:[
 {id:"front",title:"Portada",kind:"frontmatter",order:0},
 {id:"ch-01",title:"Capítulo 1",kind:"chapter",order:1,parentId:"front"},
 {id:"ch-02",title:"Capítulo 2",kind:"chapter",order:2,parentId:"front"}] });
test("accepts, orders and freezes metadata-only structure",()=>{const r=normalizeEpubStructure(valid());assert.equal(r.ok,true);assert.deepEqual(r.units.map(x=>x.id),["front","ch-01","ch-02"]);assert.equal(Object.isFrozen(r.units),true);});
test("rejects absent source identity",()=>{const x=valid();x.editionId="";assert.equal(normalizeEpubStructure(x).code,"missing_source_identity");});
test("rejects empty or oversized unit arrays",()=>{const x=valid();x.units=[];assert.equal(normalizeEpubStructure(x).code,"invalid_units");});
test("rejects duplicate identifiers",()=>{const x=valid();x.units[2].id="ch-01";assert.equal(normalizeEpubStructure(x).code,"invalid_or_duplicate_id");});
test("rejects protected text and markup fields",()=>{for(const key of ["text","content","html","xhtml","body"]){const x=valid();x.units[1][key]="protected passage";assert.equal(normalizeEpubStructure(x).code,"content_payload_forbidden");}});
test("rejects missing parent references",()=>{const x=valid();x.units[1].parentId="missing";assert.equal(normalizeEpubStructure(x).code,"unknown_parent");});
test("rejects parent cycles",()=>{const x=valid();x.units[0].parentId="ch-02";assert.equal(normalizeEpubStructure(x).code,"parent_cycle");});
test("rejects duplicate order positions and invalid kinds",()=>{const x=valid();x.units[2].order=1;assert.equal(normalizeEpubStructure(x).code,"duplicate_order");const y=valid();y.units[1].kind="fulltext";assert.equal(normalizeEpubStructure(y).code,"invalid_kind");});
test("does not mutate caller-owned input",()=>{const x=valid(),before=JSON.stringify(x);normalizeEpubStructure(x);assert.equal(JSON.stringify(x),before);});
