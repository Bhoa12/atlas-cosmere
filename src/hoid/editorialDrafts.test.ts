import { describe, expect, it, vi } from "vitest";
import { sha256Hex } from "./sha256";
import {
  getHoidEditorialDraftStatus,
  HOID_EDITORIAL_DRAFTS,
  validateHoidEditorialDraft,
  validateHoidEditorialDraftBatch,
} from "./editorialDrafts";
import {
  createHoidEditorialRuntime,
  getHoidEditorialRegistryStatus,
} from "./editorialRegistry";

const validDraft = HOID_EDITORIAL_DRAFTS[0];

function cloneDraft(overrides: Record<string, unknown> = {}) {
  return {
    ...validDraft,
    ...overrides,
  };
}

describe("Hoid editorial draft staging", () => {
  it("binds every editorial summary to its exact UTF-8 SHA-256 digest", () => {
    expect(HOID_EDITORIAL_DRAFTS.map(draft => draft.summaryIntegrity.sha256)).toEqual([
      "f6ff4d0c396ad06b3e4869585ddec96b16fbfe29cc0bc0692a3958581f1ec64f",
      "29b89159bdb622ccefa35d97c26e997683500eb572c6979e9e2829578d6fd8b2",
      "dac6798cb130a17b714584d131204b7e4265748cdf464af8668f22f751cd7ad0",
      "bba8b74d05b28d3167bc0c0e82a8c66a53d2174b9a00249764158db5d7fc2abc",
      "71a11f952189f079a9acfdeaf46b35f4a973c499699dbcc8f943c63a5bb000f6",
      "9fa0072f28c0e8e98087e78c2663f664889cd4bcc4dca0eee963f081370f82bd",
      "fe550c8880d21a183cdd690039f6ef9b828837282558c75b0924f2311fdee36a",
      "2832f63706c3dcead79763a97373e9f218d437b0185553f0d9b784ad849f98f2",
      "2fe2105e123b4748ac8592e614e2bc20b5857279ff9876a8c76a49ba80da6ce0",
      "f8f95da0b83d9485b47a2fd001a137f5b01c032924a8b67be6131720ca813951",
      "da18ca2f77a275d8d7db1e69f14e64731adb53c13bd9c97e0eaf294c99e998ac",
      "8e0158b020211d36b279ca8bdb9c0cc338e3117f4f47b4de6a2352a5a6a3e80d",
      "48b7f0e60d6d462a7a6c45f6c211d4ff81638da9e15f76210d2c71d1413ae313",
      "22acb4f51b8c3f421da85d7bd1b85e1889b8ab22f9db882cef43c9040a583bf9",
      "50994fd820c5f81246f12544412891810836c50e49c709fe0c8df51f03cfd1d5",
      "dcad662155a8d6e87c79eef48b4d7e55e591a434fae4131b6d23be7214e84111",
      "65d8e0cb15f2109e5bf2b95ef52e59be8185176eb1b5724ce0866df5dea9ea6f",
      "3a702f5cf75e56b4765f9ae5983765a7a19c1d8fba68c9aaf4094db37d8eeac8",
      "970c0970240499bb55e047902cfb2889795277e3009adcaa0d2b46d1d1bb3372",
      "e701f34a58137d705dbe4829682b29c2f424a88017bcd41751d8110ebc9a7bd5",
      "10c850eaefe0ded795c175f8b9e6ffeba49a02808e746b138d2105b3c327951b",
      "006c275d6a9539b5ebdff94228ef5cc10576ed13b88751967d574aa4ee36fc24",
      "fc38f6238ac4f8bd52f544543f63afa5d5e0cff5a6e02ce0f6b0f0c0e4033854",
      "99b6fd64ff0ed0397a19913b1eb69067584586ad291d92bef9db55ca66776ddb",
      "860d99d35585b70113785cd3bdfefa44061029cf936bbf67f391133dc7afe399",
      "22e54d99273da4757ffa16c70408ecb3c0cce54f1b9ddf5d7dda8279f84be1a5",
      "299392b4fd7f2656a22c3b79f1b35dcac0c522b5c6306ebdf68062f275da673a",
      "7ee2bd1f2a95b8e0e4d6ef9defa55a309581f1bb6c2ed1ca134e369ba9cbf9b2",
      "1aa310d2444fbf84afad9783bd843a433fff9a2bb92ac293a08e08597937ae12",
      "6dc7e29663c7194cd10a37af3551e1aada86810594ad77e58acaacbdf78c5a0d",
      "f159a40c1e17a01ef67da4aeb81943913c86f565d5908a40577499b06d45dd3e",
      "7e2809b9a96a6c6f3c2c1f73ae19c30a5be697917cf09e209d2ba4ee29219125",
      "fca6e2195b7b80d51f75e7480f6bccb0040f02952620aca4f66a95ba750955f6",
      "9e2e57a5717d63832ff1bb36014cffdae1870a189507dcc434c5f843c6628f72",
      "adb307b600410e6022e783a0002adcc3187f508292f0c01f14e7e346523af12c",
      "420948ca6f4486c61b164469da450da1c9f6e4ccc784648f35820b428ebdfab5",
      "e0e20092570a2bfed23f187586e26104b518b8f877c7522fb82cb6823bd44648",
      "23234322951dafd172153245fbf57fb1729a9ae88229e7826cccc71d7b32e10e",
      "206508815f555f56f13121f0979b5f0bb8a0bed2b618679b3c8d356979ee4e3a",
      "5a34cd150925ddc3d12f69f78bb7d4981df125cb4ababbfd18ede02f5f18c094",
      "9f53ddcd2ddbc7166db2c8ecce0a3e06fce83fd865d69b3a0ba37652036ca0db",
      "02677a6991ba233ef476517a10f23e68ab162f2e46d7126bfce4e316a4c298cf",
      "c0cb44c47c1a68511bf64ac02aa0fbfefed4a282c5fb397c0034b647418a257e",
      "f2c0fbfa84b326fa7e24c0c8987e27b31dcb3b29da8c159a66616844c37136c0",
      "0fadf586a3c659dd1f0d25451864267e8c882c31bb18a2357bbc6798f81a843b",
      "1ebb688c39ea4798193c9d9826e63e3bf9f9304de7a754d7bfffe9eadccd4b60",
      "393609754757f9d27bc2965848242dfcc795deeba28ac9bf3e5d7936ce9e80dc",
      "bd377f02682405ed968f5e022d8a5f3bf0e8c3a146d69f555d2f08bfa1d42031",
      "fdec8cae4fd1d295599806966d2cf44826411b61e45829c0b7b077313b6a34e6",
      "4761ba6ed23d300164f61c51775dedba57d7e6d538d42679f3dffe6554e149ae",
      "425a4b6233aa3b38315517543e7a7992ccc910cd3d13de5d53a1e43a07dcd50b",
      "bbb171095d991631090ae39f88218a8b9e561492828ee023ede17e4c42c24544",
      "d83caf4c8c8082df409fc78abc5b69e3f7a96068742d562048806276973fbbc0",
      "86a081069be4acd3dde6d0cd6ff29eef181a5fcce4b1d71bfefeb5347d132914",
      "edacb5701aca7f81eb8560cd3dc0818dfa266c1a64f9ee2589d75b24a021e52d",
      "0144eabf67c561f71884fb03a523cbf5d8f42f8458dc72fe3aded5bb64d99076",
      "03d9f250332a63ef25c0a8a592b1d1d3d0a08ab3fd511e4db138ba4b13b29576",
      "c341e1d3a83e251680ad04e2b80cdc95d5ade8cff1e1faf58dec3bd9520c3495",
      "a53963d7734af570e745e6a569ed1eeafa374eab234f7eac1bacd94d1020a5be",
      "d0066c51f3e37b54796ea67d95da6c777bfa50dab86dc231e452b7e4279f1ba8",
      "16195eca1bce7f70756cc161521fb8d0c17bcd14030cf452ab3c8d3900e0712f",
      "771e397958ae5dcb8b73cd78cf5e68c3bb5be9ba7d8c2a01f2d1521ab3825943",
      "7332568ccbb819b322df6b06d9ece8328707b5d6def9b5427a05c2e1d177a95f",
      "5aa4b4ea911c1e5ab0bca7dfebb7105dbf1a44b69fed63c3b47d80f81d459055",
      "75f015a49e22cb49a7546591bccc664cb04f7910123c5ffc19b3bdf445b7eaf7",
      "a9686d904b5cc7258477b6db18e7d965624dfa1d5051e2d380294909c101cbbd",
      "ac7e05bf315a566f32da1f1dff741c7bbf80fb4b45bf76f3c0ce490c3bf47ce7",
      "28389baaa2c2464b0a2406f00d210ec42b0ae6daf50da916bd537c3941f4cbc0",
      "a44a3e6fd6533b40f0662fe18f4b305d6c1c2e39688cacaa1ecf933e59b6dfd7",
          "cd46838d190f810cebec4a90575e6c681defe13fc5d4ce723e2b27ce4fed6833",
      "e3acbd4f25e4773592c2473ae24b5eade364a276a3ec3567c50aba9ca4c3e1aa",
      "f260eb1611e5b5266cfdf40430218b80472afe7ea6e5761ab9e16996d02045c4",
      "6b8a926c83ec9127f5eca676068dd9d8bc9e5bb06d072b20df10e09042df1b1b",
      "39a62376047e65453ab75c0e7addae2fa6cbd1b0bf660da3cfdc3325d40ef25d",
      "25647b66b4403e574d6fd3a8922ad9609eb3dc5272d65b20065aa0898884feff",
      "a0103460365ebe6be960a8ab7b1252b503a70565b58c1c72362c803506661f10",
]);
    for (const draft of HOID_EDITORIAL_DRAFTS) {
      expect(draft.summaryIntegrity.sha256).toBe(sha256Hex(draft.summary));
    }
  });

  it("rejects summary edits when the original digest is retained", () => {
    expect(validateHoidEditorialDraft(cloneDraft({
      summary: validDraft.summary + " Texto añadido después de la revisión.",
    }))).toEqual({ status: "invalid", reason: "invalid-summary-integrity" });
  });

  it("rejects a forged but well-formed summary digest", () => {
    expect(validateHoidEditorialDraft(cloneDraft({
      summaryIntegrity: { sha256: "a".repeat(64) },
    }))).toEqual({ status: "invalid", reason: "invalid-summary-integrity" });
  });

  it("loads the original-summary batch as pending review, not as production knowledge", () => {
    expect(getHoidEditorialDraftStatus()).toBe("pending-review");
    expect(HOID_EDITORIAL_DRAFTS).toHaveLength(76);
    expect(HOID_EDITORIAL_DRAFTS[0].review.status).toBe("pending-review");
    expect(HOID_EDITORIAL_DRAFTS[0].summaryKind).toBe("original-editorial-summary");
    expect(getHoidEditorialRegistryStatus()).toBe("empty");
  });

  it("accepts phenomenon as a canonical staging kind without promoting it", () => {
    const result = validateHoidEditorialDraft(cloneDraft({ kind: "phenomenon" }));
    expect(result.status).toBe("valid");
    if (result.status === "valid") expect(result.draft.kind).toBe("phenomenon");
    expect(getHoidEditorialRegistryStatus()).toBe("empty");
  });

  it("stages the complete independently sourced chapter-summary set for the accessible EPUBs", () => {
    expect(HOID_EDITORIAL_DRAFTS.map(draft => draft.id)).toEqual([
      "twok.chapter-001.cenn-battle",
      "edgedancer.chapter-001.lift-departure",
      "dawnshard.chapter-001.akinah-expedition",
      "twok.chapter-002.kaladin-slave-caravan",
      "edgedancer.chapter-002.lift-yeddaw-arrival",
      "dawnshard.chapter-002.rysn-navani-akinah-mission",
      "tfe.chapter-001.vin",
      "tfe.chapter-002.kelsier",
      "twok.chapter-003.shallan-kharbranth",
      "edgedancer.chapter-003.hauka-grain-cart",
      "dawnshard.chapter-003.lopen-talik-delegation",
      "twok.chapter-004.kaladin-highstorm-camp",
      "edgedancer.chapter-004.lift-immigrant-district",
      "dawnshard.chapter-004.rysn-crew-trust",
      "twok.chapter-005.shallan-jasnah-assessment",
      "edgedancer.chapter-005.lift-remembering-forgotten",
      "dawnshard.chapter-005.rysn-lopen-fabrial-demonstration",
      "twok.chapter-006.kaladin-bridge-four",
      "edgedancer.chapter-006.lift-tashikk-orphanage",
      "dawnshard.chapter-006.rysn-worm-grain-trade",
      "twok.chapter-007.shallan-palanaeum-wait",
      "edgedancer.chapter-007.lift-tracks-darkness",
      "dawnshard.chapter-007.lopen-crew-unease",
      "tfe.chapter-003.vin-kelsier",
      "edgedancer.chapter-008.lift-follows-darkness",
      "dawnshard.chapter-008.rysn-dead-santhid",
      "twok.chapter-008.shallan-jasnah-pupil",
      "edgedancer.chapter-009.lift-nale-szeth",
      "dawnshard.chapter-009.rysn-aluminum-fabrial",
      "twok.chapter-009.kaladin-recruit-death",
      "edgedancer.chapter-010.lift-orphanage-reflection",
      "dawnshard.chapter-010.rysn-arrests-nikli",
      "twok.chapter-010.kaladin-lirin-surgeon",
      "edgedancer.chapter-011.lift-finds-great-indicium",
      "dawnshard.chapter-011.lopen-crosses-akinah-storm",
      "tfe.chapter-004.vin-kelsier-crew",
      "twok.chapter-011.kaladin-returns-to-bridge-four",
      "edgedancer.chapter-012.lift-gran-indicium-plan",
      "dawnshard.chapter-012.rysn-arrives-at-akinah",
      "tfe.chapter-005.kelsier-venture-atium",
      "twok.chapter-012.adolin-abismoid-hunt",
      "edgedancer.chapter-013.lift-emperor-decree",
      "dawnshard.chapter-013.lopen-akinah-landing",
      "twok.chapter-013.dalinar-elkohar-abismoid-battle",
      "edgedancer.chapter-014.lift-investigation-red-storm",
      "dawnshard.chapter-014.rysns-treasure-warning",
      "tfe.chapter-006.kelsier-rebellion-plan",
      "twok.chapter-014.kaladin-bridge-four-training",
      "edgedancer.chapter-015.lift-follows-skybreakers",
      "dawnshard.chapter-015.akinah-hidden-oathgate",
      "twok.chapter-015.adolin-aftermath-gavilar-message",
      "edgedancer.chapter-016.lift-pursues-skybreakers",
      "dawnshard.chapter-016.rysn-mural-acceptance",
      "tfe.chapter-007.marsh-vin-training",
      "tfe.chapter-008.vin-sazed-renoux-training",
      "twok.chapter-016.kaladin-choice-and-crisalis",
      "edgedancer.chapter-017.lift-returns-to-the-alley",
      "dawnshard.chapter-017.nikli-negotiation-and-sea-creature",
      "tfe.chapter-009.vin-kelsier-court-preparation",
      "twok.chapter-017.kaladin-leads-bridge-four",
      "edgedancer.chapter-018.lift-meets-arclo",
      "dawnshard.chapter-018.rysn-negotiation-breaks",
      "twok.chapter-019.dalinar-ancient-vision-and-radiants",
      "edgedancer.chapter-020.lift-returns-to-azimir-and-aids-refugees",
      "twok.chapter-020.kaladin-cannot-save-miasal",
      "twok.chapter-021.kaladin-gathers-teft-for-a-secret-plan",
      "tfe.chapter-011.vin-kelsier-camon-attack",
      "tfe.chapter-012.vin-first-venture-ball-and-elend",
      "twok.chapter-022.dalinar-sadeas-information-highprince",
          "twok.chapter-023.kaladin-roca-teft-matopomo-and-bridge-four-bond",
      "wor.chapter-011.shallan-shadesmar-and-tvlakv",
      "ob.chapter-011.dalinar-rathalas-and-oathbringer",
      "row.chapter-011.venli-listeners-and-leshwi-warning",
      "twok.chapter-024.dalinar-roion-adolin-and-sadeas-inquiry",
      "twok.chapter-025.kaladin-lirin-hesina-and-roshone-arrival",
      "twok.chapter-026.dalinar-battle-and-radiant-doubts",
]);
    for (const draft of HOID_EDITORIAL_DRAFTS) {
      expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26]).toContain(draft.evidenceSource.chapter);
      expect(draft.evidenceUnlock).toEqual({
        bookId: draft.evidenceSource.bookId,
        chapter: draft.evidenceSource.chapter,
      });
      expect(draft.review.status).toBe("pending-review");
      expect(draft.summary.length).toBeGreaterThan(80);
    }
  });

  it("validates every staged source locator against its own edition manifest", () => {
    for (const draft of HOID_EDITORIAL_DRAFTS) {
      expect(validateHoidEditorialDraft(draft).status).toBe("valid");
    }
  });

  it("binds the draft to the exact chapter locator and chapter-document digest", () => {
    const result = validateHoidEditorialDraft(validDraft);
    expect(result.status).toBe("valid");
    if (result.status !== "valid") return;

    expect(result.draft.evidenceSource.locatorId).toContain(":L1-012.xhtml");
    expect(result.draft.sourceIntegrity.navigationSha256).toBe(
      "08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025",
    );
    expect(result.draft.sourceIntegrity.documentSha256).toBe(
      "0853a9469afe233d415645208f04bafb7f5dd5d603af9706c8924bcf14d27a70",
    );
  });

  it("keeps the chapter-one summary locked until chapter two is reached", () => {
    expect(validDraft.evidenceSource.chapter).toBe(1);
    expect(validDraft.evidenceUnlock.chapter).toBe(1);
  });

  it("rejects a forged or mismatched navigation locator", () => {
    const source = {
      ...validDraft.evidenceSource,
      locatorId: validDraft.evidenceSource.locatorId.replace("L1-012.xhtml", "L1-013.xhtml"),
    };
    expect(validateHoidEditorialDraft(cloneDraft({ evidenceSource: source }))).toEqual({
      status: "invalid",
      reason: "invalid-evidence",
    });
  });

  it("rejects a navigation digest from another edition snapshot", () => {
    const sourceIntegrity = {
      ...validDraft.sourceIntegrity,
      navigationSha256: "a".repeat(64),
    };
    expect(validateHoidEditorialDraft(cloneDraft({ sourceIntegrity }))).toEqual({
      status: "invalid",
      reason: "invalid-source-integrity",
    });
  });

  it("rejects a malformed source document digest", () => {
    const sourceIntegrity = {
      ...validDraft.sourceIntegrity,
      documentSha256: "not-a-sha256",
    };
    expect(validateHoidEditorialDraft(cloneDraft({ sourceIntegrity }))).toEqual({
      status: "invalid",
      reason: "invalid-source-integrity",
    });
  });

  it("rejects a well-formed but unverified chapter document digest", () => {
    const sourceIntegrity = {
      ...validDraft.sourceIntegrity,
      documentSha256: "a".repeat(64),
    };
    expect(validateHoidEditorialDraft(cloneDraft({ sourceIntegrity }))).toEqual({
      status: "invalid",
      reason: "invalid-source-integrity",
    });
  });

  it("rejects an unlock threshold outside the verified chapter sequence", () => {
    expect(validateHoidEditorialDraft(cloneDraft({
      evidenceUnlock: { bookId: "twok", chapter: 0 },
    }))).toEqual({
      status: "invalid",
      reason: "invalid-evidence",
    });
  });

  it("requires first appearance to be in the same work as this v1 draft", () => {
    expect(validateHoidEditorialDraft(cloneDraft({
      firstSafeAppearance: { bookId: "wor", chapter: 1 },
    }))).toEqual({
      status: "invalid",
      reason: "invalid-appearance",
    });
  });

  it("rejects a first appearance later than the summary unlock threshold", () => {
    expect(validateHoidEditorialDraft(cloneDraft({
      firstSafeAppearance: { bookId: "twok", chapter: 3 },
    }))).toEqual({
      status: "invalid",
      reason: "invalid-appearance",
    });
  });


  it("rejects an unlock threshold that does not exist in the manifest", () => {
    expect(validateHoidEditorialDraft(cloneDraft({
      evidenceUnlock: { bookId: "twok", chapter: 76 },
    }))).toEqual({
      status: "invalid",
      reason: "invalid-evidence",
    });
  });

  it("rejects any attempt to mark a staged draft approved", () => {
    expect(validateHoidEditorialDraft(cloneDraft({
      review: { status: "approved" },
    }))).toEqual({
      status: "invalid",
      reason: "invalid-review",
    });
  });

  it("rejects accessors without executing them", () => {
    let invoked = false;
    const input = cloneDraft();
    Object.defineProperty(input, "summary", {
      enumerable: true,
      get: () => {
        invoked = true;
        return validDraft.summary;
      },
    });

    expect(validateHoidEditorialDraft(input)).toEqual({
      status: "invalid",
      reason: "invalid-shape",
    });
    expect(invoked).toBe(false);
  });

  it("rejects unknown properties instead of silently normalizing them", () => {
    expect(validateHoidEditorialDraft(cloneDraft({
      rawPassage: "must never enter the editorial draft",
    }))).toEqual({
      status: "invalid",
      reason: "invalid-shape",
    });
  });

  it("rejects duplicate draft IDs as a batch", () => {
    const result = validateHoidEditorialDraftBatch([validDraft, validDraft]);
    expect(result).toEqual({ status: "invalid", reason: "duplicate-id" });
  });

  it("accepts an empty staging batch without changing production status", () => {
    expect(validateHoidEditorialDraftBatch([])).toEqual({
      status: "valid",
      drafts: [],
    });
    expect(getHoidEditorialRegistryStatus()).toBe("empty");
  });

  it("rejects sparse draft batches", () => {
    const sparse = new Array(1);
    expect(validateHoidEditorialDraftBatch(sparse)).toEqual({
      status: "invalid",
      reason: "invalid-batch",
    });
  });

  it("rejects custom array properties in a draft batch", () => {
    const batch = [validDraft] as typeof HOID_EDITORIAL_DRAFTS[number][] & { unexpected?: string };
    batch.unexpected = "not part of the batch contract";
    expect(validateHoidEditorialDraftBatch(batch)).toEqual({
      status: "invalid",
      reason: "invalid-batch",
    });
  });

  it("contains exceptions from hostile batch proxies", () => {
    const hostile = new Proxy([validDraft], {
      ownKeys() {
        throw new Error("hostile ownKeys trap");
      },
    });
    expect(validateHoidEditorialDraftBatch(hostile)).toEqual({
      status: "invalid",
      reason: "invalid-batch",
    });
  });

  it("never exposes a pending draft through the production answer runtime", async () => {
    const selectClaims = vi.fn(async () => []);
    const runtime = createHoidEditorialRuntime({ selectClaims });
    expect(runtime).not.toBeNull();

    const result = await runtime!.answer({
      question: "Resume el primer capítulo de El camino de los reyes",
      reading: [{ bookId: "twok", chapter: 2 }],
    });

    expect(result.status).toBe("abstain");
    expect(result.reason).toBe("no-authorized-evidence");
    expect(selectClaims).not.toHaveBeenCalled();
  });

  it("keeps all chapter-three summaries unavailable until chapter four is completed", () => {
    const chapterThreeDrafts = HOID_EDITORIAL_DRAFTS.filter(draft => draft.evidenceSource.chapter === 3);
    expect(chapterThreeDrafts).toHaveLength(4);
    for (const draft of chapterThreeDrafts) {
      expect(draft.evidenceUnlock).toEqual({ bookId: draft.evidenceSource.bookId, chapter: draft.evidenceSource.chapter });
      expect(draft.review.status).toBe("pending-review");
    }
  });

  it("keeps all chapter-four summaries unavailable until chapter five is completed", () => {
    const chapterFourDrafts = HOID_EDITORIAL_DRAFTS.filter(draft => draft.evidenceSource.chapter === 4);
    expect(chapterFourDrafts).toHaveLength(4);
    for (const draft of chapterFourDrafts) {
      expect(draft.evidenceUnlock).toEqual({ bookId: draft.evidenceSource.bookId, chapter: draft.evidenceSource.chapter });
      expect(draft.review.status).toBe("pending-review");
    }
  });

  it("keeps all chapter-five summaries unavailable until chapter six is completed", () => {
    const chapterFiveDrafts = HOID_EDITORIAL_DRAFTS.filter(draft => draft.evidenceSource.chapter === 5);
    expect(chapterFiveDrafts).toHaveLength(4);
    for (const draft of chapterFiveDrafts) {
      expect(draft.evidenceUnlock).toEqual({ bookId: draft.evidenceSource.bookId, chapter: draft.evidenceSource.chapter });
      expect(draft.review.status).toBe("pending-review");
    }
  });

  it("keeps all chapter-two summaries unavailable until chapter three is completed", () => {
    const chapterTwoDrafts = HOID_EDITORIAL_DRAFTS.filter(draft => draft.evidenceSource.chapter === 2);
    expect(chapterTwoDrafts).toHaveLength(4);
    for (const draft of chapterTwoDrafts) {
      expect(draft.evidenceUnlock).toEqual({ bookId: draft.evidenceSource.bookId, chapter: draft.evidenceSource.chapter });
      expect(draft.review.status).toBe("pending-review");
    }
  });


  it("keeps all chapter-seven summaries unavailable until chapter eight is completed", () => {
    const chapterSevenDrafts = HOID_EDITORIAL_DRAFTS.filter(draft => draft.evidenceSource.chapter === 7);
    expect(chapterSevenDrafts).toHaveLength(4);
    for (const draft of chapterSevenDrafts) {
      expect(draft.evidenceUnlock).toEqual({ bookId: draft.evidenceSource.bookId, chapter: draft.evidenceSource.chapter });
      expect(draft.review.status).toBe("pending-review");
    }
  });

  it("keeps all chapter-six summaries unavailable until chapter seven is completed", () => {
    const chapterSixDrafts = HOID_EDITORIAL_DRAFTS.filter(draft => draft.evidenceSource.chapter === 6);
    expect(chapterSixDrafts).toHaveLength(4);
    for (const draft of chapterSixDrafts) {
      expect(draft.evidenceUnlock).toEqual({ bookId: draft.evidenceSource.bookId, chapter: draft.evidenceSource.chapter });
      expect(draft.review.status).toBe("pending-review");
    }
  });

  it("keeps the chapter-eight summaries unavailable until chapter nine is completed", () => {
    const chapterEightDrafts = HOID_EDITORIAL_DRAFTS.filter(draft => draft.evidenceSource.chapter === 8);
    expect(chapterEightDrafts).toHaveLength(4);
    for (const draft of chapterEightDrafts) {
      expect(draft.evidenceUnlock).toEqual({ bookId: draft.evidenceSource.bookId, chapter: draft.evidenceSource.chapter });
      expect(draft.review.status).toBe("pending-review");
    }
  });


  it("keeps the chapter-eleven summaries unavailable until chapter twelve is completed", () => {
    const chapterElevenDrafts = HOID_EDITORIAL_DRAFTS.filter(draft => draft.evidenceSource.chapter === 11);
    expect(chapterElevenDrafts).toHaveLength(7);
    for (const draft of chapterElevenDrafts) {
      expect(draft.evidenceUnlock).toEqual({ bookId: draft.evidenceSource.bookId, chapter: draft.evidenceSource.chapter });
      expect(draft.review.status).toBe("pending-review");
    }
  });

  it("keeps the chapter-ten summaries unavailable until chapter eleven is completed", () => {
    const chapterTenDrafts = HOID_EDITORIAL_DRAFTS.filter(draft => draft.evidenceSource.chapter === 10);
    expect(chapterTenDrafts).toHaveLength(3);
    for (const draft of chapterTenDrafts) {
      expect(draft.evidenceUnlock).toEqual({ bookId: draft.evidenceSource.bookId, chapter: draft.evidenceSource.chapter });
      expect(draft.review.status).toBe("pending-review");
    }
  });

  it("keeps the three Roshar chapter-nine summaries separately scoped and pending review", () => {
    const chapterNineRosharDrafts = HOID_EDITORIAL_DRAFTS.filter(
      draft => draft.evidenceSource.chapter === 9 && draft.evidenceSource.bookId !== "tfe",
    );
    expect(chapterNineRosharDrafts).toHaveLength(3);
    for (const draft of chapterNineRosharDrafts) {
      expect(draft.evidenceUnlock).toEqual({ bookId: draft.evidenceSource.bookId, chapter: draft.evidenceSource.chapter });
      expect(draft.review.status).toBe("pending-review");
    }
  });

  it("stages El Imperio Final chapter nine independently and keeps it pending review", () => {
    const draft = HOID_EDITORIAL_DRAFTS.find(
      item => item.id === "tfe.chapter-009.vin-kelsier-court-preparation",
    );
    expect(draft).toBeDefined();
    if (!draft) return;
    expect(draft.evidenceSource).toMatchObject({ bookId: "tfe", chapter: 9 });
    expect(draft.evidenceUnlock).toEqual({ bookId: "tfe", chapter: 9 });
    expect(draft.review.status).toBe("pending-review");
  });

  it("keeps the chapter-twelve summaries unavailable until chapter thirteen is completed", () => {
    const chapterTwelveDrafts = HOID_EDITORIAL_DRAFTS.filter(draft => draft.evidenceSource.chapter === 12);
    expect(chapterTwelveDrafts).toHaveLength(4);
    for (const draft of chapterTwelveDrafts) {
      expect(draft.evidenceUnlock).toEqual({ bookId: draft.evidenceSource.bookId, chapter: draft.evidenceSource.chapter });
      expect(draft.review.status).toBe("pending-review");
    }
  });

  it("keeps the chapter-thirteen summaries unavailable until chapter fourteen is completed", () => {
    const chapterThirteenDrafts = HOID_EDITORIAL_DRAFTS.filter(draft => draft.evidenceSource.chapter === 13);
    expect(chapterThirteenDrafts).toHaveLength(3);
    for (const draft of chapterThirteenDrafts) {
      expect(draft.evidenceUnlock).toEqual({ bookId: draft.evidenceSource.bookId, chapter: draft.evidenceSource.chapter });
      expect(draft.review.status).toBe("pending-review");
    }
  });

  it("keeps the chapter-fourteen summaries unavailable until chapter fifteen is completed", () => {
    const chapterFourteenDrafts = HOID_EDITORIAL_DRAFTS.filter(draft => draft.evidenceSource.chapter === 14);
    expect(chapterFourteenDrafts).toHaveLength(3);
    for (const draft of chapterFourteenDrafts) {
      expect(draft.evidenceUnlock).toEqual({ bookId: draft.evidenceSource.bookId, chapter: draft.evidenceSource.chapter });
      expect(draft.review.status).toBe("pending-review");
    }
  });


  it("keeps the chapter-fifteen summaries unavailable until chapter sixteen is completed", () => {
    const drafts = HOID_EDITORIAL_DRAFTS.filter(draft => draft.evidenceSource.chapter === 15);
    expect(drafts).toHaveLength(3);
    for (const draft of drafts) {
      expect(draft.evidenceUnlock).toEqual({ bookId: draft.evidenceSource.bookId, chapter: 15 });
      expect(draft.review.status).toBe("pending-review");
    }
  });

  it("keeps the chapter-sixteen summaries unavailable until chapter seventeen is completed", () => {
    const drafts = HOID_EDITORIAL_DRAFTS.filter(draft => draft.evidenceSource.chapter === 16);
    expect(drafts).toHaveLength(3);
    for (const draft of drafts) {
      expect(draft.evidenceUnlock).toEqual({ bookId: draft.evidenceSource.bookId, chapter: 16 });
      expect(draft.review.status).toBe("pending-review");
    }
  });

  it("keeps the chapter-seventeen summaries unavailable until chapter eighteen is completed", () => {
    const drafts = HOID_EDITORIAL_DRAFTS.filter(draft => draft.evidenceSource.chapter === 17);
    expect(drafts).toHaveLength(3);
    for (const draft of drafts) {
      expect(draft.evidenceUnlock).toEqual({ bookId: draft.evidenceSource.bookId, chapter: 17 });
      expect(draft.review.status).toBe("pending-review");
    }
  });

  it("keeps the chapter-eighteen summaries unavailable until chapter nineteen is completed", () => {
    const drafts = HOID_EDITORIAL_DRAFTS.filter(draft => draft.evidenceSource.chapter === 18);
    expect(drafts.map(draft => draft.evidenceSource.bookId).sort()).toEqual(["dawnshard", "edgedancer"]);
    for (const draft of drafts) {
      expect(draft.evidenceUnlock).toEqual({ bookId: draft.evidenceSource.bookId, chapter: 18 });
      expect(draft.review.status).toBe("pending-review");
    }
  });
  it("keeps the Run 230 chapter-19 and chapter-20 summaries locked until their own next chapters are completed", () => {
    const twok = HOID_EDITORIAL_DRAFTS.find(draft =>
      draft.id === "twok.chapter-019.dalinar-ancient-vision-and-radiants",
    );
    const edgedancer = HOID_EDITORIAL_DRAFTS.find(draft =>
      draft.id === "edgedancer.chapter-020.lift-returns-to-azimir-and-aids-refugees",
    );
    expect(twok).toBeDefined();
    expect(edgedancer).toBeDefined();
    if (!twok || !edgedancer) return;
    expect(twok.evidenceSource).toMatchObject({ bookId: "twok", chapter: 19 });
    expect(twok.evidenceUnlock).toEqual({ bookId: "twok", chapter: 19 });
    expect(edgedancer.evidenceSource).toMatchObject({ bookId: "edgedancer", chapter: 20 });
    expect(edgedancer.evidenceUnlock).toEqual({ bookId: "edgedancer", chapter: 20 });
    expect(twok.review.status).toBe("pending-review");
    expect(edgedancer.review.status).toBe("pending-review");
  });



  it("keeps the Run 231 chapter-20 summary bound to its source and pending until the next reader cursor", () => {
    const draft = HOID_EDITORIAL_DRAFTS.find(candidate => candidate.id === "twok.chapter-020.kaladin-cannot-save-miasal");
    expect(draft).toBeDefined();
    if (!draft) return;
    expect(draft.evidenceSource).toMatchObject({ bookId: "twok", chapter: 20 });
    expect(draft.evidenceUnlock).toEqual({ bookId: "twok", chapter: 20 });
    expect(draft.sourceIntegrity).toEqual({
      editionId: "roshar-omnibus-v1",
      navigationSha256: "08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025",
      documentSha256: "54d359607c877ed3312095477855b1d824dab6e4f699d9a9f76979254b76f81d",
    });
    expect(draft.summaryIntegrity.sha256).toBe("75f015a49e22cb49a7546591bccc664cb04f7910123c5ffc19b3bdf445b7eaf7");
    expect(draft.review.status).toBe("pending-review");
  });


  it("keeps the Run 232 chapter-21 summary bound to its source and pending until the reader reaches chapter 22", () => {
    const draft = HOID_EDITORIAL_DRAFTS.find(candidate =>
      candidate.id === "twok.chapter-021.kaladin-gathers-teft-for-a-secret-plan",
    );
    expect(draft).toBeDefined();
    if (!draft) return;
    expect(draft.evidenceSource).toMatchObject({ bookId: "twok", chapter: 21 });
    expect(draft.evidenceUnlock).toEqual({ bookId: "twok", chapter: 21 });
    expect(draft.sourceIntegrity).toEqual({
      editionId: "roshar-omnibus-v1",
      navigationSha256: "08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025",
      documentSha256: "08954cd89c6ec48a8de4e6114338593cf65279acc5c17afd79627c1e827c761b",
    });
    expect(draft.summaryIntegrity.sha256).toBe("a9686d904b5cc7258477b6db18e7d965624dfa1d5051e2d380294909c101cbbd");
    expect(draft.review.status).toBe("pending-review");
  });

  it("keeps the Run 233 El Imperio Final chapter-11 summary source-bound and pending until reader cursor 12", () => {
    const draft = HOID_EDITORIAL_DRAFTS.find(candidate => candidate.id === "tfe.chapter-011.vin-kelsier-camon-attack");
    expect(draft).toBeDefined();
    if (!draft) return;
    expect(draft.evidenceSource).toMatchObject({ bookId: "tfe", chapter: 11 });
    expect(draft.evidenceUnlock).toEqual({ bookId: "tfe", chapter: 11 });
    expect(draft.sourceIntegrity).toEqual({
      editionId: "cosmere-epub-merged-v1",
      navigationSha256: "85c53b4a8a24bffdd1c2cbba99bcd5da47d47b78589d784047e0fcb9cfab7aee",
      documentSha256: "c60a18a9ce32dc892111e09e36390672cfa7f30626bdf648394cd4f04e8b4ae2",
    });
    expect(draft.summaryIntegrity.sha256).toBe("ac7e05bf315a566f32da1f1dff741c7bbf80fb4b45bf76f3c0ce490c3bf47ce7");
    expect(draft.review.status).toBe("pending-review");
  });

  it("stages the Run 459 El Imperio Final chapter-12 summary with an exact source and cursor-13 boundary", () => {
    const draft = HOID_EDITORIAL_DRAFTS.find(candidate => candidate.id === "tfe.chapter-012.vin-first-venture-ball-and-elend");
    expect(draft).toBeDefined();
    if (!draft) return;
    expect(draft.firstSafeAppearance).toEqual({ bookId: "tfe", chapter: 12 });
    expect(draft.evidenceSource).toEqual({
      bookId: "tfe",
      chapter: 12,
      locatorId: "nav:cosmere-epub-merged-v1:85c53b4a8a24bffdd1c2cbba99bcd5da47d47b78589d784047e0fcb9cfab7aee:books/b000001/OEBPS/Text/012.xhtml",
    });
    expect(draft.evidenceUnlock).toEqual({ bookId: "tfe", chapter: 12 });
    expect(draft.sourceIntegrity).toEqual({
      editionId: "cosmere-epub-merged-v1",
      navigationSha256: "85c53b4a8a24bffdd1c2cbba99bcd5da47d47b78589d784047e0fcb9cfab7aee",
      documentSha256: "e836dc9b7d252f4c8236babf083f26cb9f5e44ac4a4efcef3e944571272a7f0a",
    });
    expect(draft.summaryIntegrity.sha256).toBe("28389baaa2c2464b0a2406f00d210ec42b0ae6daf50da916bd537c3941f4cbc0");
    expect(draft.summary).toContain("Elend Venture");
    expect(draft.summaryKind).toBe("original-editorial-summary");
    expect(draft.review.status).toBe("pending-review");
  });


  it("keeps the Run 321 chapter-22 summary bound to its source and unavailable until chapter 22 is completed", () => {
    const draft = HOID_EDITORIAL_DRAFTS.find(candidate =>
      candidate.id === "twok.chapter-022.dalinar-sadeas-information-highprince",
    );
    expect(draft).toBeDefined();
    if (!draft) return;
    expect(draft.evidenceSource).toMatchObject({ bookId: "twok", chapter: 22 });
    expect(draft.evidenceUnlock).toEqual({ bookId: "twok", chapter: 22 });
    expect(draft.sourceIntegrity).toEqual({
      editionId: "roshar-omnibus-v1",
      navigationSha256: "08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025",
      documentSha256: "f584be238d9ac09a0d1426e61e8f29c7b0d7221b09b692533d2a2ca503f4c148",
    });
    expect(draft.summaryIntegrity.sha256).toBe("a44a3e6fd6533b40f0662fe18f4b305d6c1c2e39688cacaa1ecf933e59b6dfd7");
    expect(draft.review.status).toBe("pending-review");
  });


  it("keeps the Run 322 chapter-23 summary bound to the inspected source and unavailable until chapter 23 is completed", () => {
    const draft = HOID_EDITORIAL_DRAFTS.find(candidate =>
      candidate.id === "twok.chapter-023.kaladin-roca-teft-matopomo-and-bridge-four-bond",
    );
    expect(draft).toBeDefined();
    if (!draft) return;
    expect(draft.evidenceSource).toMatchObject({ bookId: "twok", chapter: 23 });
    expect(draft.evidenceUnlock).toEqual({ bookId: "twok", chapter: 23 });
    expect(draft.sourceIntegrity).toEqual({
      editionId: "roshar-omnibus-v1",
      navigationSha256: "08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025",
      documentSha256: "cbf8cc5fd1bfe5ef8d4d614bed5e9419f1f6ad94013aaa9e8c5bec8ce2a2b64a",
    });
    expect(draft.summaryIntegrity.sha256).toBe("cd46838d190f810cebec4a90575e6c681defe13fc5d4ce723e2b27ce4fed6833");
    expect(draft.review.status).toBe("pending-review");
  });
  it("keeps the Run 437 Roshar chapter-11 summaries bound to exact edition documents and pending until cursor 12", () => {
    const expected = [
      { id: "wor.chapter-011.shallan-shadesmar-and-tvlakv", bookId: "wor", href: "L2-023.xhtml", documentSha256: "e11a64cad876b993e164e7c01e08a6c1d3e367d7de2ef665ee34114995b6d921", summarySha256: "e3acbd4f25e4773592c2473ae24b5eade364a276a3ec3567c50aba9ca4c3e1aa" },
      { id: "ob.chapter-011.dalinar-rathalas-and-oathbringer", bookId: "ob", href: "L3-024.xhtml", documentSha256: "e29619abc61105d7db4b40a847f534b59d9cbff3d02e0299e95c76cd4ceffbea", summarySha256: "f260eb1611e5b5266cfdf40430218b80472afe7ea6e5761ab9e16996d02045c4" },
      { id: "row.chapter-011.venli-listeners-and-leshwi-warning", bookId: "row", href: "L4-025.xhtml", documentSha256: "567f4f1151fab40c53a4668aecbe066812d42b9733cb618d683fe04bcc7644a4", summarySha256: "6b8a926c83ec9127f5eca676068dd9d8bc9e5bb06d072b20df10e09042df1b1b" },
    ];
    for (const item of expected) {
      const draft = HOID_EDITORIAL_DRAFTS.find(candidate => candidate.id === item.id);
      expect(draft).toBeDefined();
      if (!draft) continue;
      expect(draft.evidenceSource).toMatchObject({ bookId: item.bookId, chapter: 11 });
      expect(draft.evidenceSource.locatorId).toBe(`nav:roshar-omnibus-v1:08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025:${item.href}`);
      expect(draft.firstSafeAppearance).toEqual({ bookId: item.bookId, chapter: 11 });
      expect(draft.evidenceUnlock).toEqual({ bookId: item.bookId, chapter: 11 });
      expect(draft.sourceIntegrity).toEqual({
        editionId: "roshar-omnibus-v1",
        navigationSha256: "08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025",
        documentSha256: item.documentSha256,
      });
      expect(draft.summaryIntegrity.sha256).toBe(item.summarySha256);
      expect(draft.review.status).toBe("pending-review");
    }
    expect(getHoidEditorialRegistryStatus()).toBe("empty");
  });



  it("stages El Camino de los Reyes chapter 24 with exact source and unlock watermark", () => {
    const draft = HOID_EDITORIAL_DRAFTS.find(candidate => candidate.id === "twok.chapter-024.dalinar-roion-adolin-and-sadeas-inquiry");
    expect(draft).toBeDefined();
    if (!draft) return;
    expect(draft.evidenceSource).toEqual({
      bookId: "twok",
      chapter: 24,
      locatorId: "nav:roshar-omnibus-v1:08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025:L1-047.xhtml",
    });
    expect(draft.evidenceUnlock).toEqual({ bookId: "twok", chapter: 24 });
    expect(draft.sourceIntegrity).toEqual({
      editionId: "roshar-omnibus-v1",
      navigationSha256: "08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025",
      documentSha256: "eae02f78a90aa5981fd1d16aea3a10529a0cab75edd652f49077f888151af639",
    });
    expect(draft.summaryIntegrity.sha256).toBe("39a62376047e65453ab75c0e7addae2fa6cbd1b0bf660da3cfdc3325d40ef25d");
    expect(draft.review.status).toBe("pending-review");
  });

  it("stages El Camino de los Reyes chapter 25 with exact source and unlock watermark", () => {
    const draft = HOID_EDITORIAL_DRAFTS.find(candidate =>
      candidate.id === "twok.chapter-025.kaladin-lirin-hesina-and-roshone-arrival"
    );
    expect(draft).toBeDefined();
    if (!draft) return;
    expect(draft.evidenceSource).toEqual({
      bookId: "twok",
      chapter: 25,
      locatorId: "nav:roshar-omnibus-v1:08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025:L1-048.xhtml",
    });
    expect(draft.evidenceUnlock).toEqual({ bookId: "twok", chapter: 25 });
    expect(draft.sourceIntegrity).toEqual({
      editionId: "roshar-omnibus-v1",
      navigationSha256: "08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025",
      documentSha256: "fe1ffc0569d5c4ca0cd57089de84a48cbf94a263883665c5da65a34aae060fe0",
    });
    expect(draft.summaryIntegrity.sha256).toBe("25647b66b4403e574d6fd3a8922ad9609eb3dc5272d65b20065aa0898884feff");
    expect(draft.review.status).toBe("pending-review");
  });
  it("stages El Camino de los Reyes chapter 26 with exact source and unlock watermark", () => {
    const draft = HOID_EDITORIAL_DRAFTS.find(candidate =>
      candidate.id === "twok.chapter-026.dalinar-battle-and-radiant-doubts"
    );
    expect(draft).toBeDefined();
    if (!draft) return;
    expect(draft.evidenceSource).toEqual({
      bookId: "twok",
      chapter: 26,
      locatorId: "nav:roshar-omnibus-v1:08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025:L1-049.xhtml",
    });
    expect(draft.firstSafeAppearance).toEqual({ bookId: "twok", chapter: 26 });
    expect(draft.evidenceUnlock).toEqual({ bookId: "twok", chapter: 26 });
    expect(draft.sourceIntegrity).toEqual({
      editionId: "roshar-omnibus-v1",
      navigationSha256: "08280d2afd0845699e5a9987d38c11c4f68626b372404700ac67ce604bf00025",
      documentSha256: "7c813a865f7ec27aaef17af267d387f05991f7223cde66f5e566d3c306efe15c",
    });
    expect(draft.summaryIntegrity.sha256).toBe("a0103460365ebe6be960a8ab7b1252b503a70565b58c1c72362c803506661f10");
    expect(draft.review.status).toBe("pending-review");
  });

});
