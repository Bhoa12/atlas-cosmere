import test from "node:test";
import assert from "node:assert/strict";
import { validateEpubStructure } from "./epub-structure-contract.mjs";

const valid = () => ({
  identifier: "urn:uuid:synthetic-work", language: "es",
  manifest: [
    { id: "nav", href: "nav.xhtml", mediaType: "application/xhtml+xml" },
    { id: "c1", href: "text/chapter-01.xhtml", mediaType: "application/xhtml+xml" }
  ],
  spine: ["c1"],
  navigation: [{ id: "n1", label: "Capítulo 1", href: "text/chapter-01.xhtml", level: 1 }]
});

test("accepts a metadata-only normalized EPUB structure", () => assert.equal(validateEpubStructure(valid()).ok, true));
test("rejects duplicate manifest identifiers", () => { const x=valid(); x.manifest.push({...x.manifest[0],href:"other.xhtml"}); assert.equal(validateEpubStructure(x).code,"DUPLICATE_MANIFEST_ENTRY"); });
test("rejects traversal paths", () => { const x=valid(); x.manifest[1].href="../chapter.xhtml"; assert.equal(validateEpubStructure(x).code,"INVALID_MANIFEST_ITEM"); });
test("rejects spine references outside manifest", () => { const x=valid(); x.spine=["missing"]; assert.equal(validateEpubStructure(x).code,"INVALID_SPINE_REFERENCE"); });
test("rejects navigation targets outside reading spine", () => { const x=valid(); x.navigation[0].href="nav.xhtml"; assert.equal(validateEpubStructure(x).code,"NAVIGATION_TARGET_NOT_IN_SPINE"); });
test("does not accept narrative payload fields", () => { const x=valid(); x.manifest[1].text="private prose"; assert.equal(validateEpubStructure(x).code,"INVALID_MANIFEST_ITEM"); });
test("rejects malformed navigation levels", () => { const x=valid(); x.navigation[0].level=0; assert.equal(validateEpubStructure(x).code,"INVALID_NAVIGATION_LEVEL"); });
test("returns detached frozen metadata", () => { const x=valid(); const out=validateEpubStructure(x); x.navigation[0].label="changed"; assert.equal(out.value.navigation[0].label,"Capítulo 1"); assert.equal(Object.isFrozen(out.value.navigation[0]),true); });
