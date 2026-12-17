import test from "node:test";
import assert from "node:assert/strict";
import { authorizeResponse } from "./response-authorization.mjs";

const records = {
  a: { id:"a", workId:"mistborn", editionId:"ed1", indexRevision:"idx1", unitId:"ch1" },
  b: { id:"b", workId:"mistborn", editionId:"ed1", indexRevision:"idx1", unitId:"ch2" }
};
const adapters = (deny = null) => ({
  resolveEvidence: id => records[id],
  dependenciesFor: e => e.id === "a" ? ["b"] : [],
  authorizeFrontier: e => ({ allowed: e.id !== deny })
});
const request = { evidenceIds:["a"], progress:{ version:"p1" } };

test("authorizes evidence and its transitive dependencies", () => {
  const result = authorizeResponse(request, adapters());
  assert.equal(result.allowed, true);
  assert.deepEqual(new Set(result.evidenceIds), new Set(["a","b"]));
});
test("fails closed when any dependency is beyond the reading frontier", () => {
  assert.equal(authorizeResponse(request, adapters("b")).allowed, false);
});
test("rejects sparse evidence arrays", () => {
  const sparse = new Array(1);
  assert.equal(authorizeResponse({ evidenceIds:sparse, progress:{} }, adapters()).allowed, false);
});
test("rejects unknown evidence", () => {
  assert.equal(authorizeResponse({ evidenceIds:["missing"], progress:{} }, adapters()).allowed, false);
});
test("rejects dependency cycles only by bounded visited-set traversal", () => {
  const cyclic = { ...adapters(), dependenciesFor: () => ["a"] };
  assert.equal(authorizeResponse(request, cyclic).allowed, true);
});
test("rejects an empty evidence set", () => {
  assert.equal(authorizeResponse({ evidenceIds:[], progress:{} }, adapters()).allowed, false);
});
test("does not invoke getters on request records", () => {
  let invoked = false;
  const bad = { progress:{} };
  Object.defineProperty(bad, "evidenceIds", { enumerable:true, get(){ invoked=true; return ["a"]; } });
  assert.equal(authorizeResponse(bad, adapters()).allowed, false);
  assert.equal(invoked, false);
});
test("rejects malformed dependency collections", () => {
  const bad = { ...adapters(), dependenciesFor: () => { const a = new Array(1); return a; } };
  assert.equal(authorizeResponse(request, bad).allowed, false);
});
