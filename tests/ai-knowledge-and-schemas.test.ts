import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assertNoPiiInString,
  BackendDataAdapter,
  BackendUnavailableError,
  checkTemplateDataReadiness,
  PiiLeakDetectedError,
  piiSafeDynamicKnowledgeSchema,
  SimulationDataAdapter,
} from "@/lib/ai/knowledgeAdapter";
import {
  aiBroadcastTemplateSchema,
} from "@/lib/validation/schemas";
import type { BroadcastCategory } from "@/types/cuak";

const ALL_CATEGORIES: BroadcastCategory[] = [
  "hazard_info",
  "checkin_request",
  "evacuation_instruction",
  "post_change",
];

describe("AI Knowledge Adapter & Schemas", () => {
  it("SimulationDataAdapter produces strict PII-safe aggregates for kab-lumajang/kec-pronojiwo", async () => {
    const adapter = new SimulationDataAdapter();
    const snapshot = await adapter.getRegionSnapshot({
      allowedKabupatenIds: ["kab-lumajang", "kab-malang"],
      kabupatenId: "kab-lumajang",
      kecamatanId: "kec-pronojiwo",
      useRadiusFilter: false,
      radiusKm: 10,
      radiusCenterLat: -8.133,
      radiusCenterLng: 112.978,
    });

    const parsed = piiSafeDynamicKnowledgeSchema.safeParse(snapshot);
    assert.equal(parsed.success, true);

    assert.equal(snapshot.dataSourceMode, "simulation");
    assert.equal(snapshot.magmaAvailable, true);
    assert.equal(snapshot.telemetryUnavailable, false);
    assert.equal(snapshot.aggregateStats.totalUniqueUsers, 3);
    assert.equal(snapshot.aggregateStats.sosUsers, 1);
    assert.equal(snapshot.aggregateStats.sosWithStaleGpsCount, 1);
    assert.equal(snapshot.aggregateStats.unconfirmedUsers, 1);
    assert.equal(snapshot.aggregateStats.safeUsers, 1);
    assert.equal(snapshot.aggregateStats.latestCheckInAt, "2026-12-10T21:18:00+07:00");
    assert.equal(snapshot.poskoList.length, 2);
    assert.equal(
      snapshot.poskoList.some(
        (posko) =>
          posko.verificationStatus === "verified" &&
          posko.officialRouteVerified
      ),
      true
    );

    const serialized = JSON.stringify(snapshot);
    assert.doesNotThrow(() => assertNoPiiInString(serialized));

    const forbiddenKeys = [
      "displayName",
      "userId",
      "maskedPhone",
      "checkInNote",
      "latitude",
      "longitude",
      "accuracyMeters",
      "locationLabel",
    ];
    for (const key of forbiddenKeys) {
      assert.equal(serialized.includes(`"${key}"`), false, `Unexpected PII key: ${key}`);
    }
  });

  it("assertNoPiiInString allows ISO-8601 timestamps and fails fast on PII patterns", () => {
    assert.doesNotThrow(() =>
      assertNoPiiInString(
        '{"updatedAt":"2026-12-10T21:10:00+07:00","syncedAt":"2026-12-10T14:10:00.250Z","radiusKm":8}'
      )
    );

    const piiSamples = [
      "Hubungi +6281234567890 untuk informasi",
      "Nomor warga 081234567890 terdeteksi",
      "Telepon tersamar +62 812-****-0101",
      "Masking **** tidak diizinkan",
      "Koordinat lintang -8.176 dan bujur 112.948",
      "Nama warga: Peserta Simulasi S-01 (Kepala Keluarga)",
      "Kode keluarga FC-LMJ-01",
    ];

    for (const sample of piiSamples) {
      assert.throws(
        () => assertNoPiiInString(sample),
        (err: unknown) => err instanceof PiiLeakDetectedError,
        `Expected PiiLeakDetectedError for sample: ${sample}`
      );
    }
  });

  it("BackendDataAdapter throws BackendUnavailableError when BACKEND_API_URL is unset", async () => {
    const previousUrl = process.env.BACKEND_API_URL;
    delete process.env.BACKEND_API_URL;
    try {
      const adapter = new BackendDataAdapter();
      await assert.rejects(
        () => adapter.getRegionSnapshot(),
        (err: unknown) =>
          err instanceof BackendUnavailableError && err.status === 503
      );
    } finally {
      if (previousUrl !== undefined) {
        process.env.BACKEND_API_URL = previousUrl;
      }
    }
  });

  it("checkTemplateDataReadiness enforces verified posko/route, magma availability, and telemetry faults", async () => {
    const adapter = new SimulationDataAdapter();

    const pronojiwo = await adapter.getRegionSnapshot({
      allowedKabupatenIds: ["kab-lumajang"],
      kabupatenId: "kab-lumajang",
      kecamatanId: "kec-pronojiwo",
      useRadiusFilter: false,
      radiusKm: 10,
      radiusCenterLat: -8.203,
      radiusCenterLng: 112.938,
    });
    assert.equal(
      checkTemplateDataReadiness(pronojiwo, "evacuation_instruction").ready,
      true
    );
    assert.equal(
      checkTemplateDataReadiness(pronojiwo, "post_change").ready,
      true
    );

    const pasrujambe = await adapter.getRegionSnapshot({
      allowedKabupatenIds: ["kab-lumajang"],
      kabupatenId: "kab-lumajang",
      kecamatanId: "kec-pasrujambe",
      useRadiusFilter: false,
      radiusKm: 10,
      radiusCenterLat: -8.094,
      radiusCenterLng: 113.025,
    });
    assert.equal(
      checkTemplateDataReadiness(pasrujambe, "evacuation_instruction").ready,
      false
    );
    assert.equal(
      checkTemplateDataReadiness(pasrujambe, "post_change").ready,
      false
    );
    assert.equal(
      checkTemplateDataReadiness(pasrujambe, "checkin_request").ready,
      true
    );

    const sleman = await adapter.getRegionSnapshot({
      allowedKabupatenIds: ["kab-sleman"],
      kabupatenId: "kab-sleman",
      kecamatanId: "all",
      useRadiusFilter: false,
      radiusKm: 10,
      radiusCenterLat: -7.612,
      radiusCenterLng: 110.431,
    });
    assert.equal(
      checkTemplateDataReadiness(sleman, "evacuation_instruction").ready,
      false
    );
    assert.equal(
      checkTemplateDataReadiness(sleman, "post_change").ready,
      false
    );

    const magmaDown = await adapter.getRegionSnapshot({
      allowedKabupatenIds: ["kab-lumajang"],
      kabupatenId: "kab-lumajang",
      kecamatanId: "kec-pronojiwo",
      useRadiusFilter: false,
      radiusKm: 10,
      radiusCenterLat: -8.203,
      radiusCenterLng: 112.938,
      faultMode: "magma_down",
    });
    assert.equal(
      checkTemplateDataReadiness(magmaDown, "hazard_info").ready,
      false
    );
    assert.equal(
      checkTemplateDataReadiness(magmaDown, "evacuation_instruction").ready,
      false
    );

    for (const faultMode of ["empty", "error"] as const) {
      const faultSnapshot = await adapter.getRegionSnapshot({
        allowedKabupatenIds: ["kab-lumajang"],
        kabupatenId: "kab-lumajang",
        kecamatanId: "kec-pronojiwo",
        useRadiusFilter: false,
        radiusKm: 10,
        radiusCenterLat: -8.203,
        radiusCenterLng: 112.938,
        faultMode,
      });
      for (const category of ALL_CATEGORIES) {
        assert.equal(
          checkTemplateDataReadiness(faultSnapshot, category).ready,
          false,
          `Expected ${category} blocked when faultMode=${faultMode}`
        );
      }
    }
  });

  it("aiBroadcastTemplateSchema rejects placeholders and decimal coordinates on title & body while allowing [SIMULASI CUAK] prefix", () => {
    const valid = aiBroadcastTemplateSchema.safeParse({
      category: "hazard_info",
      internalTitle: "Peringatan Aktivitas Semeru Pronojiwo",
      messageBody:
        "[SIMULASI CUAK] Waspada aktivitas G. Semeru di Kec. Pronojiwo. Pantau informasi resmi MAGMA Indonesia.",
      groundingNotes: ["Berdasarkan data MAGMA Indonesia simulasi."],
      warnings: ["Hanya data simulasi."],
    });
    assert.equal(valid.success, true);

    const invalidTokens = [
      "Pesan wilayah {kecamatan}",
      "Posko di <lokasi_resmi>",
      "Isi titik ____ berikut",
      "Kode wilayah XXX segera",
      "Segera menuju [PLACEHOLDER]",
      "Koordinat -8.176 atau 112.948",
    ];

    for (const token of invalidTokens) {
      const badTitle = aiBroadcastTemplateSchema.safeParse({
        category: "hazard_info",
        internalTitle: `Judul ${token}`,
        messageBody:
          "[SIMULASI CUAK] Warga Kec. Pronojiwo diminta memantau informasi resmi petugas.",
        groundingNotes: [],
        warnings: [],
      });
      assert.equal(
        badTitle.success,
        false,
        `Expected internalTitle rejection for: ${token}`
      );

      const badBody = aiBroadcastTemplateSchema.safeParse({
        category: "hazard_info",
        internalTitle: "Peringatan Resmi Wilayah Pronojiwo",
        messageBody: `[SIMULASI CUAK] Warga Kec. Pronojiwo harap perhatian: ${token}`,
        groundingNotes: [],
        warnings: [],
      });
      assert.equal(
        badBody.success,
        false,
        `Expected messageBody rejection for: ${token}`
      );
    }
  });
});
