import test from "node:test";
import assert from "node:assert/strict";
import { validateSourceCatalog } from "../../src/hoid/catalog/validateSourceCatalog.mjs";

const valid = {
  sourceId: "src-001", containerId: "private-handle-001", workId: "work-001",
  title: "Synthetic work", format: "epub", indexStatus: "verified",
  unitMapStatus: "unverified", contentAccessStatus: "not_checked",
  rightsPolicy: "metadata-and-original-summary-only"
};

test("rejects a record proxy whose prototype inspection throws", () => {
  const hostile = new Proxy({}, { getPrototypeOf() { throw new Error("trap"); } });
  assert.deepEqual(validateSourceCatalog([hostile]), {
    valid: false, errors: ["catalog:inspection_failed"]
  });
});

test("rejects throwing accessors without propagating the exception", () => {
  const hostile = { ...valid };
  Object.defineProperty(hostile, "indexStatus", { enumerable: true, get() { throw new Error("getter"); } });
  assert.deepEqual(validateSourceCatalog([hostile]), {
    valid: false, errors: ["catalog:inspection_failed"]
  });
});

test("rejects a proxied catalog whose iteration trap throws", () => {
  const hostile = new Proxy([valid], { get(target, key, receiver) {
    if (key === "forEach") throw new Error("trap");
    return Reflect.get(target, key, receiver);
  }});
  assert.deepEqual(validateSourceCatalog(hostile), {
    valid: false, errors: ["catalog:inspection_failed"]
  });
});

test("continues to accept ordinary valid metadata", () => {
  assert.deepEqual(validateSourceCatalog([valid]), { valid: true, errors: [] });
});
