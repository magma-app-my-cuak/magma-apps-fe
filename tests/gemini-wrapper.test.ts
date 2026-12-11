import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  handlePostAiAnalyze,
  handlePostAiTemplate,
  NO_STORE_HEADERS,
} from "@/lib/ai/aiRouteHandlers";
import {
  GeminiWrapperError,
  generateBroadcastTemplate,
  generateEvacuationAnalysis,
  type GenerateContentFn,
} from "@/lib/ai/geminiClient";
import { SimulationDataAdapter } from "@/lib/ai/knowledgeAdapter";
import { OPERATOR_PROFILES } from "@/lib/data/simulationDataset";

let savedEnv: {
  AI_ENABLED?: string;
  GEMINI_MODEL?: string;
  GEMINI_API_KEY?: string;
};

beforeEach(() => {
  savedEnv = {
    AI_ENABLED: process.env.AI_ENABLED,
    GEMINI_MODEL: process.env.GEMINI_MODEL,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  };
  process.env.AI_ENABLED = "true";
  process.env.GEMINI_MODEL = "gemini-2.5-flash";
  process.env.GEMINI_API_KEY = "test-mock-key-never-used";
});

afterEach(() => {
  if (savedEnv.AI_ENABLED === undefined) delete process.env.AI_ENABLED;
  else process.env.AI_ENABLED = savedEnv.AI_ENABLED;

  if (savedEnv.GEMINI_MODEL === undefined) delete process.env.GEMINI_MODEL;
  else process.env.GEMINI_MODEL = savedEnv.GEMINI_MODEL;

  if (savedEnv.GEMINI_API_KEY === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = savedEnv.GEMINI_API_KEY;
});

async function getPronojiwoKnowledge() {
  return new SimulationDataAdapter().getRegionSnapshot({
    allowedKabupatenIds: ["kab-lumajang", "kab-malang"],
    kabupatenId: "kab-lumajang",
    kecamatanId: "kec-pronojiwo",
    useRadiusFilter: false,
    radiusKm: 10,
    radiusCenterLat: -8.203,
    radiusCenterLng: 112.938,
  });
}

function buildSameOriginPostRequest(
  path: string,
  body: unknown,
  headers?: Record<string, string>
): Request {
  return new Request(`http://localhost:3000${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Host: "localhost:3000",
      Origin: "http://localhost:3000",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

describe("Gemini Wrapper & AI Route Handlers", () => {
  it("generateEvacuationAnalysis reconciles hallucinated and unverified shelters to candidate_unverified", async () => {
    const knowledge = await getPronojiwoKnowledge();
    const mockGemini: GenerateContentFn = async () => ({
      text: JSON.stringify({
        situationSummary:
          "Terdapat 1 warga SOS dengan GPS basi dan aktivitas G. Semeru Siaga di Kec. Pronojiwo.",
        prioritySummary: "Prioritaskan pengecekan 1 warga SOS dan warga berstatus belum konfirmasi.",
        proposedOperatorActions: [
          "Hubungi keluarga terkait untuk memverifikasi kondisi warga SOS.",
        ],
        evacuationCandidates: [
          {
            poskoName: "Posko Lapangan Pronojiwo (Simulasi)",
            kecamatanName: "Kec. Pronojiwo",
            verificationStatus: "verified",
            rationale: "Posko terverifikasi dengan jalur resmi terbuka.",
            missingChecks: [],
          },
          {
            poskoName: "Posko Fiktif Balai Kota",
            kecamatanName: "Kec. Pronojiwo",
            verificationStatus: "verified",
            rationale: "Kandidat tambahan.",
            missingChecks: [],
          },
        ],
        recommendedCategory: "evacuation_instruction",
        recommendedCategoryReason: "Terdapat posko dan jalur resmi terverifikasi.",
        informationSources: ["MAGMA Indonesia (Simulasi MVP)"],
        dataLimitations: ["Data menggunakan skenario simulasi."],
      }),
    });

    const result = await generateEvacuationAnalysis(knowledge, mockGemini);
    assert.equal(result.modelId, "gemini-2.5-flash");
    assert.equal(result.evacuationCandidates[0].verificationStatus, "verified");
    assert.equal(
      result.evacuationCandidates[1].verificationStatus,
      "candidate_unverified"
    );
    assert.equal(
      result.evacuationCandidates[1].missingChecks.some((item) =>
        item.includes("Verifikasi resmi")
      ),
      true
    );
  });

  it("generateBroadcastTemplate normalizes simulation prefix before max-length & segment computation", async () => {
    const knowledge = await getPronojiwoKnowledge();
    const bodyWithoutPrefix =
      "Warga Kec. Pronojiwo harap waspada peningkatan aktivitas G. Semeru Level III Siaga. Gunakan jalur selatan menuju Posko Lapangan Pronojiwo sesuai arahan petugas.";
    const mockGemini: GenerateContentFn = async () => ({
      text: JSON.stringify({
        category: "evacuation_instruction",
        internalTitle: "Arahan Evakuasi Pronojiwo",
        messageBody: bodyWithoutPrefix,
        groundingNotes: ["Mengacu pada Posko Lapangan Pronojiwo (Simulasi)."],
        warnings: ["Data simulasi."],
      }),
    });

    const result = await generateBroadcastTemplate(
      knowledge,
      "evacuation_instruction",
      mockGemini
    );
    assert.equal(result.messageBody.startsWith("[SIMULASI CUAK] "), true);
    assert.equal(result.segmentCount, 2);

    const tooLongMock: GenerateContentFn = async () => ({
      text: JSON.stringify({
        category: "hazard_info",
        internalTitle: "Peringatan Panjang",
        messageBody: "A".repeat(450),
        groundingNotes: [],
        warnings: [],
      }),
    });
    await assert.rejects(
      () => generateBroadcastTemplate(knowledge, "hazard_info", tooLongMock),
      (err: unknown) => err instanceof GeminiWrapperError && err.status === 502
    );
  });

  it("generateBroadcastTemplate retries transient 503 once and maps persistent 503 to status 503", async () => {
    const knowledge = await getPronojiwoKnowledge();
    let attempts = 0;
    const flakyRunner: GenerateContentFn = async () => {
      attempts += 1;
      if (attempts === 1) {
        const err = new Error("This model is currently experiencing high demand.") as Error & {
          status?: number;
        };
        err.status = 503;
        throw err;
      }
      return {
        text: JSON.stringify({
          category: "hazard_info",
          internalTitle: "Peringatan Semeru Pronojiwo",
          messageBody:
            "[SIMULASI CUAK] Warga Kec. Pronojiwo harap waspada aktivitas G. Semeru Level III Siaga. Pantau arahan resmi petugas.",
          groundingNotes: ["MAGMA Indonesia (Simulasi MVP)"],
          warnings: ["Data simulasi."],
        }),
      };
    };

    const recovered = await generateBroadcastTemplate(
      knowledge,
      "hazard_info",
      flakyRunner
    );
    assert.equal(attempts, 2);
    assert.equal(recovered.category, "hazard_info");

    const always503Runner: GenerateContentFn = async () => {
      const err = new Error("UNAVAILABLE") as Error & { status?: number };
      err.status = 503;
      throw err;
    };
    await assert.rejects(
      () => generateBroadcastTemplate(knowledge, "hazard_info", always503Runner),
      (err: unknown) => err instanceof GeminiWrapperError && err.status === 503
    );
  });

  it("generateBroadcastTemplate maps malformed JSON, placeholders, 429, timeout, and disabled/missing env", async () => {
    const knowledge = await getPronojiwoKnowledge();

    await assert.rejects(
      () =>
        generateBroadcastTemplate(knowledge, "hazard_info", async () => ({
          text: "{not-valid-json",
        })),
      (err: unknown) => err instanceof GeminiWrapperError && err.status === 502
    );

    await assert.rejects(
      () =>
        generateBroadcastTemplate(knowledge, "hazard_info", async () => ({
          text: JSON.stringify({
            category: "hazard_info",
            internalTitle: "Judul Resmi",
            messageBody: "[SIMULASI CUAK] Segera ke {nama_posko} di Kec. Pronojiwo.",
            groundingNotes: [],
            warnings: [],
          }),
        })),
      (err: unknown) => err instanceof GeminiWrapperError && err.status === 502
    );

    await assert.rejects(
      () =>
        generateBroadcastTemplate(knowledge, "hazard_info", async () => {
          const rateErr = new Error("RESOURCE_EXHAUSTED") as Error & { status?: number };
          rateErr.status = 429;
          throw rateErr;
        }),
      (err: unknown) => err instanceof GeminiWrapperError && err.status === 429
    );

    await assert.rejects(
      () =>
        generateBroadcastTemplate(knowledge, "hazard_info", async () => {
          const abortErr = new Error("Request aborted");
          abortErr.name = "AbortError";
          throw abortErr;
        }),
      (err: unknown) => err instanceof GeminiWrapperError && err.status === 504
    );

    process.env.AI_ENABLED = "false";
    await assert.rejects(
      () =>
        generateBroadcastTemplate(knowledge, "hazard_info", async () => ({
          text: "{}",
        })),
      (err: unknown) => err instanceof GeminiWrapperError && err.status === 503
    );

    process.env.AI_ENABLED = "true";
    delete process.env.GEMINI_MODEL;
    await assert.rejects(
      () =>
        generateBroadcastTemplate(knowledge, "hazard_info", async () => ({
          text: "{}",
        })),
      (err: unknown) => err instanceof GeminiWrapperError && err.status === 503
    );
  });

  it("handlePostAiAnalyze and handlePostAiTemplate enforce auth, scope, same-origin, 422 missing-data gate, and no-store headers", async () => {
    const validAnalyzePayload = {
      kabupatenId: "kab-lumajang",
      kecamatanId: "kec-pronojiwo",
      useRadiusFilter: false,
      radiusKm: 10,
      radiusCenterLat: -8.203,
      radiusCenterLng: 112.938,
    };

    const unauthRes = await handlePostAiAnalyze(
      buildSameOriginPostRequest("/api/ai/analyze", validAnalyzePayload),
      { getSession: async () => null }
    );
    assert.equal(unauthRes.status, 401);
    assert.equal(unauthRes.headers.get("cache-control"), NO_STORE_HEADERS["Cache-Control"]);

    const mobileRes = await handlePostAiAnalyze(
      buildSameOriginPostRequest("/api/ai/analyze", validAnalyzePayload),
      { getSession: async () => OPERATOR_PROFILES.mobile_denied }
    );
    assert.equal(mobileRes.status, 403);

    const outOfScopeRes = await handlePostAiAnalyze(
      buildSameOriginPostRequest("/api/ai/analyze", {
        ...validAnalyzePayload,
        kabupatenId: "kab-sleman",
        kecamatanId: "all",
      }),
      { getSession: async () => OPERATOR_PROFILES.operator_lumajang }
    );
    assert.equal(outOfScopeRes.status, 403);

    const crossOriginRes = await handlePostAiTemplate(
      buildSameOriginPostRequest(
        "/api/ai/template",
        { ...validAnalyzePayload, category: "hazard_info" },
        { Origin: "https://evil.example" }
      ),
      { getSession: async () => OPERATOR_PROFILES.operator_lumajang }
    );
    assert.equal(crossOriginRes.status, 403);

    let geminiCalled = false;
    const missingDataRes = await handlePostAiTemplate(
      buildSameOriginPostRequest("/api/ai/template", {
        ...validAnalyzePayload,
        kecamatanId: "kec-pasrujambe",
        category: "evacuation_instruction",
      }),
      {
        getSession: async () => OPERATOR_PROFILES.operator_lumajang,
        generateContentFn: async () => {
          geminiCalled = true;
          return { text: "{}" };
        },
      }
    );
    assert.equal(missingDataRes.status, 422);
    assert.equal(geminiCalled, false);
    assert.equal(missingDataRes.headers.get("cache-control"), NO_STORE_HEADERS["Cache-Control"]);
    const missingJson = (await missingDataRes.json()) as {
      code?: string;
      missingFields?: string[];
    };
    assert.equal(missingJson.code, "MISSING_REQUIRED_DATA");
    assert.equal(Array.isArray(missingJson.missingFields), true);
  });
});
