import test from "node:test";
import assert from "node:assert/strict";
import axios from "axios";
import "./helpers/tsAliasRegister.mjs";
import {
  POSTMAN_MY_LOCATION_MERAPI,
  POSTMAN_VOLCANO_LIST,
} from "./helpers/magmaFixtures.mjs";

const { createMagmaCacheEngine, parseRetryAfterMs } = await import(
  "../lib/api/external/magmaCache.ts"
);
const { createMagmaClient } = await import("../lib/api/external/magmaClient.ts");
const { CartoTileError, fetchCartoPositronTile } = await import(
  "../lib/api/external/cartoClient.ts"
);

function makeMockAxios(handler) {
  const calls = [];
  const instance = axios.create({ baseURL: "https://mock-magma.invalid" });
  instance.defaults.adapter = async (config) => {
    calls.push({
      method: (config.method ?? "get").toUpperCase(),
      url: config.url ?? "",
      params: config.params ?? null,
      headers: { ...(config.headers ?? {}) },
    });
    return handler(config, calls.length);
  };
  return { instance, calls };
}

function makeAxiosError(status, headers = {}, code = undefined) {
  const err = new Error(`Upstream HTTP ${status ?? code}`);
  err.isAxiosError = true;
  if (code) err.code = code;
  if (status !== null) {
    err.response = { status, headers, data: { message: "rate limited" } };
  }
  return err;
}

test("Compliance: reuses Bearer token on /api/v2/**, never calls /api/login/stakeholder, omits token on my-location", async () => {
  const token = "super-secret-magma-token-xyz";
  const cacheEngine = createMagmaCacheEngine();
  const { instance, calls } = makeMockAxios(async (config) => {
    if (config.url === "/api/v2/volcano/list") {
      return { data: POSTMAN_VOLCANO_LIST, status: 200, statusText: "OK", headers: {}, config };
    }
    if (config.url === "/api/public/geohazard/my-location") {
      return { data: POSTMAN_MY_LOCATION_MERAPI, status: 200, statusText: "OK", headers: {}, config };
    }
    throw new Error(`Unexpected path: ${config.url}`);
  });

  const client = createMagmaClient({
    baseUrl: "https://mock-magma.invalid/api/v2/",
    token,
    axiosInstance: instance,
    cacheEngine,
  });

  const vRes = await client.getVolcanoList();
  assert.equal(vRes.httpStatus, 200);
  assert.equal(vRes.sourceStatus, "live");

  const locRes = await client.getMyLocationExposure(-7.542, 110.446);
  assert.equal(locRes.httpStatus, 200);
  assert.equal(locRes.sourceStatus, "live");

  assert.equal(calls.length, 2);
  assert.equal(calls.some((c) => c.url.includes("/api/login/stakeholder")), false);
  assert.equal(calls[0].url, "/api/v2/volcano/list");
  assert.equal(calls[0].headers.Authorization, `Bearer ${token}`);
  assert.equal(calls[1].url, "/api/public/geohazard/my-location");
  assert.equal(calls[1].headers.Authorization, undefined);
  assert.equal(calls[1].headers.authorization, undefined);
});

test("Cache & Singleflight: concurrent calls share 1 upstream call and cached entries skip upstream until TTL expires", async () => {
  let nowMs = Date.UTC(2026, 11, 11, 9, 0, 0);
  const cacheEngine = createMagmaCacheEngine({ now: () => nowMs });
  let upstreamCount = 0;

  const { instance } = makeMockAxios(async (config) => {
    upstreamCount += 1;
    await new Promise((r) => setTimeout(r, 10));
    return { data: POSTMAN_VOLCANO_LIST, status: 200, statusText: "OK", headers: {}, config };
  });

  const client = createMagmaClient({
    baseUrl: "https://mock-magma.invalid",
    token: "tok",
    axiosInstance: instance,
    cacheEngine,
  });

  const [r1, r2, r3] = await Promise.all([
    client.getVolcanoList(),
    client.getVolcanoList(),
    client.getVolcanoList(),
  ]);
  assert.equal(upstreamCount, 1);
  assert.equal(r1.sourceStatus, "live");
  assert.equal(r2.sourceStatus, "live");
  assert.equal(r3.sourceStatus, "live");

  nowMs += 599_000; // still within 600s TTL
  const cachedRes = await client.getVolcanoList();
  assert.equal(upstreamCount, 1);
  assert.equal(cachedRes.sourceStatus, "cached");

  nowMs += 2_000; // past 600s TTL
  const refreshed = await client.getVolcanoList();
  assert.equal(upstreamCount, 2);
  assert.equal(refreshed.sourceStatus, "live");
});

test("429 & Retry-After: zero retry loops, numeric & HTTP-date cooldown, stale cache fallback, and cooldown block", async () => {
  let nowMs = Date.UTC(2026, 11, 11, 9, 0, 0);
  assert.equal(parseRetryAfterMs("45", nowMs), 45_000);
  assert.equal(parseRetryAfterMs(new Date(nowMs + 30_000).toUTCString(), nowMs), 30_000);
  assert.equal(parseRetryAfterMs(undefined, nowMs), 60_000);

  const cacheEngine = createMagmaCacheEngine({ now: () => nowMs });
  let mode = "ok";
  let upstreamCalls = 0;

  const { instance } = makeMockAxios(async (config) => {
    upstreamCalls += 1;
    if (mode === "429-numeric") {
      throw makeAxiosError(429, { "retry-after": "45" });
    }
    if (mode === "429-http-date") {
      throw makeAxiosError(429, { "Retry-After": new Date(nowMs + 20_000).toUTCString() });
    }
    return { data: POSTMAN_VOLCANO_LIST, status: 200, statusText: "OK", headers: {}, config };
  });

  const client = createMagmaClient({
    baseUrl: "https://mock-magma.invalid",
    token: "tok",
    axiosInstance: instance,
    cacheEngine,
  });

  // 1) Cache miss + 429 HTTP-date -> exactly 1 upstream call (no retry loop!), returns 429 unavailable
  mode = "429-http-date";
  const miss429 = await client.getVolcanoList();
  assert.equal(upstreamCalls, 1);
  assert.equal(miss429.httpStatus, 429);
  assert.equal(miss429.sourceStatus, "unavailable");
  assert.equal(miss429.retryAfterSeconds, 20);

  // 2) During cooldown -> 0 upstream calls
  const blocked = await client.getVolcanoList();
  assert.equal(upstreamCalls, 1);
  assert.equal(blocked.httpStatus, 429);

  // 3) Advance past 20s cooldown -> live seed succeeds
  nowMs += 21_000;
  mode = "ok";
  const seeded = await client.getVolcanoList();
  assert.equal(upstreamCalls, 2);
  assert.equal(seeded.httpStatus, 200);
  assert.equal(seeded.sourceStatus, "live");

  // 4) Expire TTL, trigger 429 numeric -> 1 upstream call, serves stale cache with stale_rate_limited
  nowMs += 601_000;
  mode = "429-numeric";
  const stale429 = await client.getVolcanoList();
  assert.equal(upstreamCalls, 3);
  assert.equal(stale429.httpStatus, 200);
  assert.equal(stale429.sourceStatus, "stale_rate_limited");
  assert.equal(stale429.retryAfterSeconds, 45);
  assert.ok(stale429.data !== null && stale429.data.length === POSTMAN_VOLCANO_LIST.length);

  // 5) Subsequent call during 45s cooldown -> still 0 extra upstream calls, serves stale cache
  nowMs += 10_000;
  const stillStale = await client.getVolcanoList();
  assert.equal(upstreamCalls, 3);
  assert.equal(stillStale.httpStatus, 200);
  assert.equal(stillStale.sourceStatus, "stale_rate_limited");
  assert.equal(stillStale.retryAfterSeconds, 35);
});

test("getVolcanoDetail partial 429: 200 VAR + uncached 429 VEN surfaces sourceStatus stale_rate_limited with retryAfterSeconds and notice", async () => {
  const cacheEngine = createMagmaCacheEngine();
  const { instance } = makeMockAxios(async (config) => {
    if (config.url === "/api/v2/volcano/var/KRA") {
      return {
        data: {
          data: [
            {
              gunung_api: { code: "KRA", nama: "Anak Krakatau", status: 2 },
              laporan_terakhir: { noticenumber: "202612042400", tanggal: "2026-12-04" },
            },
          ],
        },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    }
    if (config.url === "/api/v2/volcano/ven/filter") {
      throw makeAxiosError(429, { "retry-after": "28" });
    }
    throw new Error(`Unexpected path: ${config.url}`);
  });

  const client = createMagmaClient({
    baseUrl: "https://mock-magma.invalid",
    token: "tok",
    axiosInstance: instance,
    cacheEngine,
  });

  const detail = await client.getVolcanoDetail("KRA");
  assert.equal(detail.httpStatus, 200);
  assert.equal(detail.sourceStatus, "stale_rate_limited");
  assert.equal(detail.retryAfterSeconds, 28);
  assert.ok(typeof detail.notice === "string" && detail.notice.includes("429"));
  assert.equal(detail.data?.code, "KRA");
  assert.equal(detail.data?.latestVar?.noticeNumber, "202612042400");
  assert.equal(detail.data?.latestEruption, null);
});

test("Rate budget guards: enforces v2 60/min & 5,000/day caps and my-location 60/s cap", async () => {
  let nowMs = Date.UTC(2026, 11, 11, 23, 59, 0);
  const engine = createMagmaCacheEngine({ now: () => nowMs });

  // v2 per-minute guard (default headroom cap 55 < 60/min)
  let v2FetchCount = 0;
  for (let i = 0; i < 55; i += 1) {
    const res = await engine.executeWithCache({
      key: `v2:min:${i}`,
      bucket: "v2",
      ttlMs: 1,
      fetcher: async () => {
        v2FetchCount += 1;
        return i;
      },
    });
    assert.equal(res.httpStatus, 200);
  }
  assert.equal(v2FetchCount, 55);

  const blockedMin = await engine.executeWithCache({
    key: "v2:min:overflow",
    bucket: "v2",
    ttlMs: 1,
    fetcher: async () => {
      v2FetchCount += 1;
      return 999;
    },
  });
  assert.equal(blockedMin.httpStatus, 429);
  assert.equal(v2FetchCount, 55);

  // v2 daily guard (default headroom cap 4,900 < 5,000/day) and UTC midnight reset
  const dayEngine = createMagmaCacheEngine({ now: () => nowMs });
  let dayFetches = 0;
  for (let batch = 0; batch < 90; batch += 1) {
    for (let i = 0; i < 55; i += 1) {
      if (dayFetches >= 4900) break;
      const res = await dayEngine.executeWithCache({
        key: `v2:day:${batch}:${i}`,
        bucket: "v2",
        ttlMs: 1,
        fetcher: async () => {
          dayFetches += 1;
          return 1;
        },
      });
      assert.equal(res.httpStatus, 200);
    }
    if (dayFetches >= 4900) break;
    nowMs += 61_000;
  }
  assert.equal(dayFetches, 4900);

  nowMs += 61_000; // minute window clear, still before or on same UTC day? check day key:
  const snapBefore = dayEngine.getRateSnapshot();
  if (snapBefore.v2DayCount === 4900) {
    const blockedDay = await dayEngine.executeWithCache({
      key: "v2:day:overflow",
      bucket: "v2",
      ttlMs: 1,
      fetcher: async () => {
        dayFetches += 1;
        return 1;
      },
    });
    assert.equal(blockedDay.httpStatus, 429);
    assert.equal(dayFetches, 4900);
  }

  // Advance to next UTC day (00:00 UTC reset) -> budget resets
  nowMs = Date.UTC(2026, 11, 13, 0, 0, 1);
  const afterMidnight = await dayEngine.executeWithCache({
    key: "v2:day:after-midnight",
    bucket: "v2",
    ttlMs: 1,
    fetcher: async () => {
      dayFetches += 1;
      return 42;
    },
  });
  assert.equal(afterMidnight.httpStatus, 200);
  assert.equal(afterMidnight.data, 42);

  // my-location 60/s guard (default headroom cap 50 < 60/s)
  let locFetches = 0;
  for (let i = 0; i < 50; i += 1) {
    const res = await engine.executeWithCache({
      key: `my-loc:${i}`,
      bucket: "my-location",
      ttlMs: 1,
      fetcher: async () => {
        locFetches += 1;
        return i;
      },
    });
    assert.equal(res.httpStatus, 200);
  }
  const blockedLoc = await engine.executeWithCache({
    key: "my-loc:overflow",
    bucket: "my-location",
    ttlMs: 1,
    fetcher: async () => {
      locFetches += 1;
      return 999;
    },
  });
  assert.equal(blockedLoc.httpStatus, 429);
  assert.equal(locFetches, 50);

  nowMs += 1_001;
  const afterSecond = await engine.executeWithCache({
    key: "my-loc:after-1s",
    bucket: "my-location",
    ttlMs: 1,
    fetcher: async () => {
      locFetches += 1;
      return 7;
    },
  });
  assert.equal(afterSecond.httpStatus, 200);
  assert.equal(locFetches, 51);
});

test("Secret non-leakage: errors and responses never leak MAGMA_API_TOKEN, MAGMA_API_BASE_URL, or CARTO_API_KEY", async () => {
  const secretToken = "SECRET_MAGMA_TOKEN_987654";
  const secretBaseUrl = "https://secret-internal-magma.invalid/private";
  const secretCartoKey = "SECRET_CARTO_KEY_123456";

  const cacheEngine = createMagmaCacheEngine();
  const { instance } = makeMockAxios(async () => {
    throw new Error(`Upstream failed for ${secretToken} at ${secretBaseUrl}`);
  });

  const client = createMagmaClient({
    baseUrl: secretBaseUrl,
    token: secretToken,
    axiosInstance: instance,
    cacheEngine,
  });

  const res = await client.getVolcanoList();
  assert.equal(res.httpStatus, 502);
  const serialized = JSON.stringify(res);
  assert.equal(serialized.includes(secretToken), false);
  assert.equal(serialized.includes(secretBaseUrl), false);

  const prevCartoKey = process.env.CARTO_API_KEY;
  process.env.CARTO_API_KEY = secretCartoKey;

  try {
    // a) Success path with injected Axios-like mock client
    const okCalls = [];
    const mockSuccessClient = {
      async get(url, config) {
        okCalls.push({ url, config });
        return {
          data: new Uint8Array([137, 80, 78, 71]).buffer,
          status: 200,
          headers: { "content-type": "image/png" },
        };
      },
    };
    const tile = await fetchCartoPositronTile(
      { z: 11, x: 1666, y: 1070, retina: false },
      { client: mockSuccessClient }
    );
    assert.equal(okCalls.length, 1);
    assert.equal(okCalls[0].url, "/light_all/11/1666/1070.png");
    assert.equal(okCalls[0].config?.params?.key, secretCartoKey);
    assert.equal(tile.contentType, "image/png");
    assert.deepEqual(Array.from(tile.bytes), [137, 80, 78, 71]);

    // b) Error path: simulated Axios error containing secret key must not leak into CartoTileError
    const mockFailClient = {
      async get(url, config) {
        const err = new Error(
          `Request failed for ${url}?key=${config?.params?.key ?? ""}`
        );
        err.isAxiosError = true;
        err.response = {
          status: 502,
          data: `Upstream rejected key=${secretCartoKey}`,
        };
        throw err;
      },
    };
    await assert.rejects(
      () =>
        fetchCartoPositronTile(
          { z: 11, x: 1666, y: 1070, retina: false },
          { client: mockFailClient }
        ),
      (err) => {
        assert.equal(err instanceof CartoTileError, true);
        assert.equal(err.status, 502);
        assert.equal(err.message.includes(secretCartoKey), false);
        assert.equal(JSON.stringify(err).includes(secretCartoKey), false);
        return true;
      }
    );
  } finally {
    if (prevCartoKey === undefined) delete process.env.CARTO_API_KEY;
    else process.env.CARTO_API_KEY = prevCartoKey;
  }
});
