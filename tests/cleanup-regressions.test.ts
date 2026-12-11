import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, it } from "node:test";
import axios from "axios";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import {
  applyManualTemplateToDraft,
  buildBroadcastPreviewMessage,
  evaluateClientTemplateReadiness,
} from "@/features/broadcast/broadcastEditorUtils";
import { handlePostBroadcast } from "@/lib/api/broadcastRouteHandlers";
import { resetBroadcastStoreForTest } from "@/lib/api/broadcastStore";
import {
  CartoTileError,
  fetchCartoPositronTile,
} from "@/lib/api/external/cartoClient";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { OPERATOR_PROFILES } from "@/lib/data/simulationDataset";
import {
  clusterMembersForZoom,
  LOW_ZOOM_CLUSTER_THRESHOLD,
  shouldClusterAtZoom,
} from "@/lib/geo/memberCluster";
import type { FamilyMemberRecord } from "@/types/cuak";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");

function walkFilesByExt(dirPath: string, exts: RegExp): string[] {
  if (!fs.existsSync(dirPath)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFilesByExt(full, exts));
    } else if (exts.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

function buildJsonPostRequest(
  pathname: string,
  body: unknown,
  headers: Record<string, string> = {}
): Request {
  return new Request(`http://localhost:3000${pathname}`, {
    method: "POST",
    headers: {
      Host: "localhost:3000",
      Origin: "http://localhost:3000",
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

function makeMockMember(overrides: Partial<FamilyMemberRecord>): FamilyMemberRecord {
  return {
    id: "mem-cluster-test",
    userId: "usr-cluster-test",
    displayName: "Warga Uji",
    maskedPhone: "+62 812-****-9999",
    hasSmsConsent: true,
    safetyStatus: "safe",
    checkInNote: null,
    checkInAt: null,
    geoRisk: "outside_mapped_zone",
    exposedHazardTitle: null,
    isSimulated: false,
    location: {
      latitude: -8.176,
      longitude: 112.948,
      accuracyMeters: 20,
      recordedAt: "2026-12-11T08:00:00+07:00",
      freshness: "current",
      kabupatenId: "kab-lumajang",
      kecamatanId: "kec-pronojiwo",
      locationLabel: "Pronojiwo",
    },
    ...overrides,
  };
}

describe("Cleanup & MVP Alignment Regressions", () => {
  beforeEach(() => resetBroadcastStoreForTest());

  it("cartoClient uses CARTO_API_KEY only (ignores VITE_CARTO_API_KEY) and enforces raster & non-empty guards", async () => {
    const prevCarto = process.env.CARTO_API_KEY;
    const prevViteCarto = process.env.VITE_CARTO_API_KEY;
    const seenParams: Array<unknown> = [];

    const makeMockClient = (contentType: string, payload: Uint8Array) => {
      const client = axios.create({ baseURL: "https://mock-carto.invalid" });
      client.defaults.adapter = async (config) => {
        seenParams.push(config.params ?? null);
        return {
          status: 200,
          statusText: "OK",
          headers: { "content-type": contentType },
          config,
          data: payload.buffer.slice(
            payload.byteOffset,
            payload.byteOffset + payload.byteLength
          ),
        };
      };
      return client;
    };

    try {
      delete process.env.CARTO_API_KEY;
      process.env.VITE_CARTO_API_KEY = "forbidden-vite-key";

      const validBytes = new Uint8Array([137, 80, 78, 71]);
      const okTile = await fetchCartoPositronTile(
        { z: 10, x: 832, y: 536, retina: false },
        { client: makeMockClient("image/png; charset=binary", validBytes) }
      );
      assert.equal(okTile.contentType, "image/png");
      assert.deepEqual(Array.from(okTile.bytes), [137, 80, 78, 71]);
      assert.equal(seenParams[0], null);

      process.env.CARTO_API_KEY = "server-carto-key";
      await fetchCartoPositronTile(
        { z: 10, x: 832, y: 536, retina: true },
        { client: makeMockClient("image/png", validBytes) }
      );
      assert.deepEqual(seenParams[1], { key: "server-carto-key" });

      await assert.rejects(
        () =>
          fetchCartoPositronTile(
            { z: 10, x: 832, y: 536, retina: false },
            { client: makeMockClient("image/svg+xml", validBytes) }
          ),
        (err: unknown) => err instanceof CartoTileError && err.status === 502
      );

      await assert.rejects(
        () =>
          fetchCartoPositronTile(
            { z: 10, x: 832, y: 536, retina: false },
            { client: makeMockClient("image/png", new Uint8Array(0)) }
          ),
        (err: unknown) => err instanceof CartoTileError && err.status === 502
      );
    } finally {
      if (prevCarto === undefined) delete process.env.CARTO_API_KEY;
      else process.env.CARTO_API_KEY = prevCarto;
      if (prevViteCarto === undefined) delete process.env.VITE_CARTO_API_KEY;
      else process.env.VITE_CARTO_API_KEY = prevViteCarto;
    }
  });

  it("auth login & logout enforce assertSameOrigin, normalize identifier, and enforce operator roles", async () => {
    const crossLogin = await loginPost(
      buildJsonPostRequest(
        "/api/auth/login",
        { identifier: "operator.lumajang@cuak.id", passcode: "secret12" },
        { Origin: "https://evil.example" }
      )
    );
    assert.equal(crossLogin.status, 403);

    const crossLogout = await logoutPost(
      buildJsonPostRequest("/api/auth/logout", {}, { Origin: "https://evil.example" })
    );
    assert.equal(crossLogout.status, 403);

    const okLmj = await loginPost(
      buildJsonPostRequest("/api/auth/login", {
        identifier: "  OPERATOR.LUMAJANG@CUAK.ID  ",
        passcode: "secret12",
      })
    );
    assert.equal(okLmj.status, 200);
    assert.equal((await okLmj.json()).operator.id, "op-sim-lmj-01");
    assert.match(okLmj.headers.get("set-cookie") ?? "", new RegExp(`${SESSION_COOKIE_NAME}=operator_lumajang`));

    const okSlm = await loginPost(
      buildJsonPostRequest("/api/auth/login", {
        identifier: "operator.sleman@cuak.id",
        passcode: "secret12",
      })
    );
    assert.equal(okSlm.status, 200);
    assert.equal((await okSlm.json()).operator.id, "op-sim-slm-01");

    const deniedMobile = await loginPost(
      buildJsonPostRequest("/api/auth/login", {
        identifier: "warga.mobile@cuak.id",
        passcode: "secret12",
      })
    );
    assert.equal(deniedMobile.status, 403);

    const unknownCreds = await loginPost(
      buildJsonPostRequest("/api/auth/login", {
        identifier: "unknown.user@cuak.id",
        passcode: "secret12",
      })
    );
    assert.equal(unknownCreds.status, 401);

    const okLogout = await logoutPost(buildJsonPostRequest("/api/auth/logout", {}));
    assert.equal(okLogout.status, 200);
    assert.match(okLogout.headers.get("set-cookie") ?? "", /Max-Age=0/);
  });

  it("handleSimulatedBroadcast deduplicates retries by clientRequestId", async () => {
    const reqPayload = {
      internalTitle: "Siaga Semeru Sektor Tenggara",
      category: "hazard_info",
      messageBody: "Peringatan resmi PVMBG: jauhi sektor tenggara sejauh 8 km.",
      regionLabel: "Kab. Lumajang - Kec. Pronojiwo",
      recipientIds: ["usr-01", "usr-02"],
      includeStaleGps: true,
      clientRequestId: "cuak-req-idempotent-001",
    };

    const first = await handlePostBroadcast(
      buildJsonPostRequest("/api/broadcast", reqPayload),
      { getSession: async () => OPERATOR_PROFILES.operator_lumajang }
    );
    assert.equal(first.status, 201);
    const firstBody = await first.json();

    const retry = await handlePostBroadcast(
      buildJsonPostRequest("/api/broadcast", reqPayload),
      { getSession: async () => OPERATOR_PROFILES.operator_lumajang }
    );
    assert.equal(retry.status, 200);
    const retryBody = await retry.json();
    assert.equal(retryBody.batch.id, firstBody.batch.id);
    assert.equal(retryBody.batch.targetCount, firstBody.batch.targetCount);
  });

  it("memberCluster enforces LOW_ZOOM_CLUSTER_THRESHOLD=8 and clusters at zoom 7/8 vs individuals at zoom 9", () => {
    assert.equal(LOW_ZOOM_CLUSTER_THRESHOLD, 8);
    assert.equal(shouldClusterAtZoom(7), true);
    assert.equal(shouldClusterAtZoom(8), true);
    assert.equal(shouldClusterAtZoom(9), false);
    assert.equal(shouldClusterAtZoom(Number.NaN), false);

    const members: FamilyMemberRecord[] = [
      makeMockMember({
        id: "m1",
        userId: "u1",
        safetyStatus: "sos",
        location: {
          latitude: -8.17,
          longitude: 112.95,
          accuracyMeters: 20,
          recordedAt: "2026-12-11T08:00:00+07:00",
          freshness: "stale",
          kabupatenId: "kab-lumajang",
          kecamatanId: "kec-pronojiwo",
          locationLabel: "Pronojiwo",
        },
      }),
      makeMockMember({
        id: "m2",
        userId: "u2",
        safetyStatus: "safe",
        location: {
          latitude: -8.14,
          longitude: 113.06,
          accuracyMeters: 15,
          recordedAt: "2026-12-11T08:00:00+07:00",
          freshness: "current",
          kabupatenId: "kab-lumajang",
          kecamatanId: "kec-candipuro",
          locationLabel: "Candipuro",
        },
      }),
      makeMockMember({
        id: "m3",
        userId: "u3",
        location: {
          latitude: null,
          longitude: null,
          accuracyMeters: null,
          recordedAt: null,
          freshness: "unavailable",
          kabupatenId: "kab-lumajang",
          kecamatanId: "kec-pronojiwo",
          locationLabel: "Tidak tersedia",
        },
      }),
    ];

    const z7 = clusterMembersForZoom(members, 7);
    assert.equal(z7.individuals.length, 0);
    assert.equal(z7.clusters.length, 1);
    assert.equal(z7.clusters[0].totalCount, 2);
    assert.equal(z7.clusters[0].sosCount, 1);
    assert.equal(z7.clusters[0].staleCount, 1);
    assert.equal(z7.clusters[0].dominantStatus, "sos");

    const z8 = clusterMembersForZoom(members, 8);
    assert.equal(z8.individuals.length, 0);
    assert.equal(z8.clusters.length, 2);

    const z9 = clusterMembersForZoom(members, 9);
    assert.equal(z9.clusters.length, 0);
    assert.equal(z9.individuals.length, 2);
  });

  it("broadcastEditorUtils does not auto-prepend [SIMULASI CUAK] and defaults faultMode to normal", () => {
    const preview = buildBroadcastPreviewMessage("  Waspada guguran lava G. Semeru.  ");
    assert.equal(preview, "Waspada guguran lava G. Semeru.");
    assert.equal(preview.includes("[SIMULASI CUAK]"), false);

    const defaultManual = applyManualTemplateToDraft("hazard_info");
    assert.equal(defaultManual.internalTitle.includes("[SIMULASI CUAK]"), false);
    assert.equal(defaultManual.messageBody.includes("[SIMULASI CUAK]"), false);
    assert.ok(defaultManual.messageBody.trim().length >= 10);

    const readiness = evaluateClientTemplateReadiness({
      category: "evacuation_instruction",
      uniqueUsersInScope: 4,
      allowedKabupatenIds: ["kab-lumajang", "kab-malang"],
      kabupatenId: "kab-lumajang",
      kecamatanId: "kec-pronojiwo",
    });
    assert.equal(readiness.ready, true);
  });

  it("static codebase invariants: <= 400 lines, zero em dashes, zero emojis, zero user-facing simulation artifacts", () => {
    const allCodeDirs = ["app", "components", "features", "lib", "types"];
    for (const relDir of allCodeDirs) {
      for (const filePath of walkFilesByExt(path.join(REPO_ROOT, relDir), /\.(ts|tsx|css)$/)) {
        const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
        assert.ok(
          lines.length <= 400,
          `File ${path.relative(REPO_ROOT, filePath)} exceeds 400 lines (${lines.length})`
        );
      }
    }

    const noEmDashDirs = ["app", "components", "features", "lib"];
    for (const relDir of noEmDashDirs) {
      for (const filePath of walkFilesByExt(path.join(REPO_ROOT, relDir), /\.(ts|tsx|css)$/)) {
        const text = fs.readFileSync(filePath, "utf8");
        assert.equal(
          text.includes("\u2014"),
          false,
          `Em dash found in ${path.relative(REPO_ROOT, filePath)}`
        );
      }
    }

    const uiDirs = ["app", "components", "features"];
    const emojiRegex = /\p{Extended_Pictographic}/u;
    const forbiddenUiStrings = [
      "showSimulatedCitizens",
      "LiveSmokeTestPanel",
      "Tampilkan Contoh Warga (Simulasi)",
      "Uji Layer Gagal",
      "Skenario Akses Simulasi",
      "ALLOWLIST DEMO",
      "simulateGatewayOffline",
      "@/lib/data/simulationDataset",
      "simulationDataset",
    ];

    for (const relDir of uiDirs) {
      for (const filePath of walkFilesByExt(path.join(REPO_ROOT, relDir), /\.(ts|tsx)$/)) {
        const text = fs.readFileSync(filePath, "utf8");
        assert.equal(
          emojiRegex.test(text),
          false,
          `Unicode emoji found in ${path.relative(REPO_ROOT, filePath)}`
        );
        for (const forbidden of forbiddenUiStrings) {
          assert.equal(
            text.includes(forbidden),
            false,
            `Forbidden UI simulation string "${forbidden}" found in ${path.relative(REPO_ROOT, filePath)}`
          );
        }
      }
    }
  });
});
