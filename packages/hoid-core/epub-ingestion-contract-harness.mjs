/**
 * Static, SHA-pinned contract snapshot for the proposed EPUB metadata layers.
 * This intentionally imports no unmerged PR code and reads no EPUB bytes.
 */
export const EPUB_INGESTION_SNAPSHOT = Object.freeze({
  archive: Object.freeze({
    pr: 832,
    sha: "0b29cc7939e0c48e835417aea3589ffd31650bbe",
    base: "main",
    exportName: "openEpubArchive",
    metadataReadResult: "Uint8Array",
    ci: "failure",
    runId: 51323685716
  }),
  xml: Object.freeze({
    pr: 836,
    sha: "ecdab1496a738f74d9d1c3054b4bff7774bff753",
    base: "main",
    containerInput: "string",
    packageInput: "string",
    spineItemShape: "object:idref",
    navigationShape: "descriptor-or-null",
    ci: "success",
    runId: 51372244016
  }),
  manifest: Object.freeze({
    pr: 831,
    sha: "73d100c11bd591cd839f71ec3e652845eea97e16",
    base: "main",
    spineInput: "string-id-array",
    navigationInput: "label-href-kind-array",
    metadataIdentifierRequired: true,
    ci: "no-pull-request-run-observed"
  }),
  resolver: Object.freeze({
    originalPr: 834,
    originalSha: "707ce170b3bdaaebed5118a3dc71c05805492ddd",
    correctedPr: 835,
    correctedSha: "8c26fcc86461ce9da9d5e0a7ba5c6cd604de5f55",
    correctedBase: "feat/hoid-opf-reference-validation-run16",
    requiresArchiveMembershipCheck: true
  }),
  catalogue: Object.freeze({
    status: "declared_not_ingested",
    workCount: 24,
    narrativeEvidenceEnabled: false
  })
});

export function inspectEpubIngestionContracts(snapshot = EPUB_INGESTION_SNAPSHOT) {
  const gaps = [];
  if (snapshot.archive.metadataReadResult !== snapshot.xml.containerInput) {
    gaps.push("ARCHIVE_BYTES_TO_XML_TEXT_ADAPTER_MISSING");
  }
  if (snapshot.xml.spineItemShape !== snapshot.manifest.spineInput) {
    gaps.push("OPF_SPINE_NORMALIZATION_MISSING");
  }
  if (snapshot.xml.navigationShape !== snapshot.manifest.navigationInput) {
    gaps.push("NAVIGATION_DOCUMENT_PARSER_AND_NORMALIZATION_MISSING");
  }
  if (snapshot.resolver.correctedBase !== "main") {
    gaps.push("CORRECTED_URI_RESOLVER_IS_STACKED");
  }
  if (snapshot.resolver.requiresArchiveMembershipCheck) {
    gaps.push("RESOLVED_PATH_MUST_BE_CHECKED_AGAINST_ARCHIVE_INDEX");
  }
  if (snapshot.archive.ci !== "success") {
    gaps.push("ARCHIVE_READER_CI_NOT_GREEN");
  }
  if (snapshot.manifest.ci !== "success") {
    gaps.push("MANIFEST_CI_NOT_VERIFIED");
  }
  if (snapshot.catalogue.status !== "declared_not_ingested" ||
      snapshot.catalogue.narrativeEvidenceEnabled !== false) {
    gaps.push("CATALOGUE_ADMISSION_STATE_UNSAFE");
  }
  return Object.freeze({ ready: gaps.length === 0, gaps: Object.freeze(gaps) });
}
