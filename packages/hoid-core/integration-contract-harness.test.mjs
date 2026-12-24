import test from "node:test";
import assert from "node:assert/strict";
import { assessContractCompatibility } from "./integration-contract-harness.mjs";

const contract = (id, fields) => ({ id, fields });

test("detects the pipeline-to-generation invocation envelope mismatch", () => {
  const result = assessContractCompatibility({
    producer: contract("PR-829 pipeline generate call", {
      question: "string", intent: "object", scope: "object", evidenceHandles: "array"
    }),
    consumer: contract("PR-850 generateCandidate envelope", {
      port: "object", request: "object"
    })
  });
  assert.equal(result.compatible, false);
  assert.deepEqual(result.missingFields, ["port", "request"]);
});

test("detects generation result fields missing from the orchestrator draft contract", () => {
  const result = assessContractCompatibility({
    producer: contract("PR-850 generation result", {
      text: "string", finishReason: "string", usage: "object"
    }),
    consumer: contract("PR-829 pipeline draft", {
      candidate: "string", providerId: "string"
    })
  });
  assert.equal(result.compatible, false);
  assert.deepEqual(result.missingFields, ["candidate", "providerId"]);
});

test("detects retrieval authorization output missing evidence handles and revision", () => {
  const result = assessContractCompatibility({
    producer: contract("PR-840 reading policy decision", {
      allowed: "boolean", reason: "string", policyVersion: "number"
    }),
    consumer: contract("PR-829 retrieval authorization result", {
      allowed: "boolean", evidenceHandles: "array", policyRevision: "string"
    })
  });
  assert.equal(result.compatible, false);
  assert.deepEqual(result.missingFields, ["evidenceHandles", "policyRevision"]);
  assert.deepEqual(result.typeMismatches, [
    { field: "policyVersion", produced: "number", required: "string" }
  ]);
});

test("detects canonical publication command incompatibility with the older atomic publisher", () => {
  const result = assessContractCompatibility({
    producer: contract("PR-849 canonical command", {
      scope: "object", expected: "object", evidenceGrantId: "string", answer: "object"
    }),
    consumer: contract("PR-817 atomic publisher request", {
      readerId: "string", workId: "string", editionId: "string",
      progressRevision: "number", catalogRevision: "number",
      sourcePolicyRevision: "number", evidenceIndexRevision: "number",
      answer: "string"
    })
  });
  assert.equal(result.compatible, false);
  assert.deepEqual(result.missingFields, [
    "catalogRevision", "editionId", "evidenceIndexRevision", "progressRevision",
    "readerId", "sourcePolicyRevision", "workId"
  ]);
  assert.deepEqual(result.typeMismatches, [
    { field: "answer", produced: "object", required: "string" }
  ]);
});

test("accepts an explicitly complete bridge contract", () => {
  const result = assessContractCompatibility({
    producer: contract("complete adapter", { readerId: "string", answer: "string", revision: "number" }),
    consumer: contract("durable sink", { readerId: "string", answer: "string" })
  });
  assert.equal(result.compatible, true);
  assert.equal(result.reason, "FIELD_SHAPE_COMPATIBLE");
});

test("rejects accessor-backed contract descriptors without invoking getters", () => {
  let invoked = false;
  const fields = { answer: "string" };
  Object.defineProperty(fields, "readerId", {
    enumerable: true, get() { invoked = true; return "string"; }
  });
  assert.throws(() => assessContractCompatibility({
    producer: contract("producer", fields),
    consumer: contract("consumer", { readerId: "string" })
  }), /invalid_contract/);
  assert.equal(invoked, false);
});

test("rejects malformed, empty, and accessor-backed top-level contracts", () => {
  const hostile = { id: "producer", fields: { answer: "string" } };
  Object.defineProperty(hostile, "id", { enumerable: true, get() { throw new Error("called"); } });
  assert.throws(() => assessContractCompatibility({
    producer: hostile, consumer: contract("consumer", { answer: "string" })
  }), /invalid_contract/);
  assert.throws(() => assessContractCompatibility({
    producer: contract("empty", {}), consumer: contract("consumer", { answer: "string" })
  }), /invalid_contract_fields/);
});

test("returns immutable audit results", () => {
  const result = assessContractCompatibility({
    producer: contract("p", { answer: "string" }),
    consumer: contract("c", { answer: "string" })
  });
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.missingFields), true);
  assert.equal(Object.isFrozen(result.typeMismatches), true);
});
