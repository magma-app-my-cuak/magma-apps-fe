import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import axios from "axios";
import "./helpers/tsAliasRegister.mjs";
import { REPO_ROOT } from "./helpers/tsAliasRegister.mjs";
import { setTestSessionCookie } from "./helpers/mockNextHeaders.mjs";
import {
  POSTMAN_EARTHQUAKE_ITEM,
  POSTMAN_MY_LOCATION_ADVISORY,
  POSTMAN_MY_LOCATION_MERAPI,
  POSTMAN_VAR_KRA,
  POSTMAN_VEN_KRA,
  POSTMAN_VOLCANO_LIST,
} from "./helpers/magmaFixtures.mjs";

let mockUpstreamHandler = async (config) => {
  throw new Error(`Unexpected live upstream call in test: ${config.url}`);
};

const originalDefaultAdapter = axios.defaults.adapter;
axios.defaults.adapter = async (config) => mockUpstreamHandler(config);

const prevBaseUrl = process.env.MAGMA_API_BASE_URL;
const prevToken = process.env.MAGMA_API_TOKEN;
process.env.MAGMA_API_BASE_URL = "https://mock-magma.invalid";
process.env.MAGMA_API_TOKEN = "mock-test-magma-token";

const { magmaCacheEngine, createMagmaCacheEngine } = await import(
  "../lib/api/external/magmaCache.ts"
);
const { createMagmaClient, toMagmaBffBody, toMagmaBffHeaders } = await import(
  "../lib/api/external/magmaClient.ts"
);
const { GET: getVolcanoListRoute } = await import(
  "../app/api/magma/volcano/list/route.ts"
);
const { GET: getVolcanoStatusDateRoute } = await import(
  "../app/api/magma/volcano/status-date/route.ts"
);
const { GET: getGunungApiDashboardRoute } = await import(
  "../app/api/magma/dashboard/gunung-api/route.ts"
);
const { GET: getVolcanoDetailRoute } = await import(
  "../app/api/magma/volcano/detail/[code]/route.ts"
);
const { GET: getEarthquakeListRoute } = await import(
  "../app/api/magma/earthquake-tsunami/route.ts"
);
const { GET: getLatestEarthquakeRoute } = await import(
  "../app/api/magma/earthquake-tsunami/latest/route.ts"
);
const { GET: getMyLocationRoute } = await import(
  "../app/api/public/geohazard/my-location/route.ts"
);

test.after(() => {
  axios.defaults.adapter = originalDefaultAdapter;
  setTestSessionCookie(null);
  magmaCacheEngine.clear();
  if (prevBaseUrl === undefined) delete process.env.MAGMA_API_BASE_URL;
  else process.env.MAGMA_API_BASE_URL = prevBaseUrl;
  if (prevToken === undefined) delete process.env.MAGMA_API_TOKEN;
  else process.env.MAGMA_API_TOKEN = prevToken;
});

test.beforeEach(() => {
  magmaCacheEngine.clear();
  setTestSessionCookie(null);
  mockUpstreamHandler = async (config) => {
    throw new Error(`Unhandled upstream call: ${config.url}`);
  };
});

test("BFF helpers: toMagmaBffBody and toMagmaBffHeaders preserve envelope and Retry-After on 429", () => {
  const result429 = {
    data: null,
    sourceStatus: "unavailable",
    fetchedAt: "2026-12-11T09:00:00.000Z",
    retryAfterSeconds: 42,
    notice: "Batas permintaan API MAGMA tercapai (429).",
    httpStatus: 429,
  };
  assert.deepEqual(toMagmaBffBody(result429), {
    data: null,
    sourceStatus: "unavailable",
    fetchedAt: "2026-12-11T09:00:00.000Z",
    retryAfterSeconds: 42,
    notice: "Batas permintaan API MAGMA tercapai (429).",
  });
  assert.deepEqual(
    toMagmaBffHeaders(result429, { "Cache-Control": "no-store, no-cache, must-revalidate, private" }),
    {
      "Cache-Control": "no-store, no-cache, must-revalidate, private",
      "Retry-After": "42",
    }
  );
  assert.deepEqual(
    toMagmaBffHeaders({ httpStatus: 200, retryAfterSeconds: 42 }),
    {}
  );
});

test("Route Handlers: unauthenticated requests return 401 with zero upstream calls", async () => {
  let upstreamCalls = 0;
  mockUpstreamHandler = async () => {
    upstreamCalls += 1;
    return { data: [], status: 200, statusText: "OK", headers: {}, config: {} };
  };

  setTestSessionCookie(null);
  const resList = await getVolcanoListRoute();
  assert.equal(resList.status, 401);

  setTestSessionCookie("invalid_cookie_value");
  const resLoc = await getMyLocationRoute(
    new Request("http://localhost/api/public/geohazard/my-location?lat=-7.542&lng=110.446")
  );
  assert.equal(resLoc.status, 401);

  const resDetail = await getVolcanoDetailRoute(
    new Request("http://localhost/api/magma/volcano/detail/KRA"),
    { params: Promise.resolve({ code: "KRA" }) }
  );
  assert.equal(resDetail.status, 401);
  assert.equal(upstreamCalls, 0);
});

test("Route Handler my-location: rejects out-of-bounds or blank coordinates with 400 OUT_OF_BOUNDS and 0 upstream calls", async () => {
  setTestSessionCookie("operator_sleman");
  let upstreamCalls = 0;
  mockUpstreamHandler = async () => {
    upstreamCalls += 1;
    return { data: POSTMAN_MY_LOCATION_MERAPI, status: 200, statusText: "OK", headers: {}, config: {} };
  };

  const badQueries = [
    "lat=-12&lng=110",
    "lat=0&lng=150",
    "lat=&lng=110",
    "lat=%20%20%20&lng=110",
    "lat=-7.5&lng=",
  ];

  for (const qs of badQueries) {
    const res = await getMyLocationRoute(
      new Request(`http://localhost/api/public/geohazard/my-location?${qs}`)
    );
    assert.equal(res.status, 400, `expected 400 for ${qs}`);
    const body = await res.json();
    assert.equal(body.code, "OUT_OF_BOUNDS");
  }
  assert.equal(upstreamCalls, 0);
});

test("Route Handler my-location: valid request returns normalized data with private no-store Cache-Control", async () => {
  setTestSessionCookie("operator_lumajang");
  let upstreamCalls = 0;
  mockUpstreamHandler = async (config) => {
    upstreamCalls += 1;
    assert.equal(config.url, "/api/public/geohazard/my-location");
    return { data: POSTMAN_MY_LOCATION_ADVISORY, status: 200, statusText: "OK", headers: {}, config };
  };

  const res = await getMyLocationRoute(
    new Request("http://localhost/api/public/geohazard/my-location?lat=-8.18&lng=112.95")
  );
  assert.equal(res.status, 200);
  assert.equal(
    res.headers.get("Cache-Control"),
    "no-store, no-cache, must-revalidate, private"
  );
  const body = await res.json();
  assert.equal(body.sourceStatus, "live");
  assert.equal(body.data.volcano, null);
  assert.equal(body.data.volcanoAdvisory.indga, 0);
  assert.ok(body.data.volcanoAdvisory.remark.includes("survei deliniasi akurat masih berlangsung"));
  assert.equal(upstreamCalls, 1);
});

test("Route Handler 429 behavior: returns 429 with Retry-After when uncached, or 200 cached fallback when cached", async () => {
  setTestSessionCookie("operator_lumajang");
  let mode = "429";
  mockUpstreamHandler = async (config) => {
    if (mode === "429") {
      const err = new Error("Too Many Requests");
      err.isAxiosError = true;
      err.response = { status: 429, headers: { "retry-after": "33" }, data: {} };
      throw err;
    }
    return { data: POSTMAN_VOLCANO_LIST, status: 200, statusText: "OK", headers: {}, config };
  };

  // Uncached 429 -> 429 with Retry-After header
  const res429 = await getVolcanoListRoute();
  assert.equal(res429.status, 429);
  assert.equal(res429.headers.get("Retry-After"), "33");
  const body429 = await res429.json();
  assert.equal(body429.sourceStatus, "unavailable");
  assert.equal(body429.retryAfterSeconds, 33);

  // Seed cache cleanly, then verify cached fallback returns 200
  magmaCacheEngine.clear();
  mode = "ok";
  const seeded = await getVolcanoListRoute();
  assert.equal(seeded.status, 200);
  assert.equal(seeded.headers.get("Retry-After"), null);
  const cachedFollowUp = await getVolcanoListRoute();
  assert.equal(cachedFollowUp.status, 200);
  assert.equal((await cachedFollowUp.json()).sourceStatus, "cached");

  // Expired cache + upstream 429 -> BFF envelope returns 200 with stale_rate_limited
  let nowMs = Date.UTC(2026, 11, 11, 9, 0, 0);
  const timedCache = createMagmaCacheEngine({ now: () => nowMs });
  let staleMode = "ok";
  const timedAxios = axios.create({ baseURL: "https://mock-magma.invalid" });
  timedAxios.defaults.adapter = async (config) => {
    if (staleMode === "429") {
      const err = new Error("Too Many Requests");
      err.isAxiosError = true;
      err.response = { status: 429, headers: { "retry-after": "25" }, data: {} };
      throw err;
    }
    return { data: POSTMAN_VOLCANO_LIST, status: 200, statusText: "OK", headers: {}, config };
  };
  const timedClient = createMagmaClient({
    baseUrl: "https://mock-magma.invalid",
    token: "tok",
    axiosInstance: timedAxios,
    cacheEngine: timedCache,
  });
  await timedClient.getVolcanoList();
  nowMs += 601_000;
  staleMode = "429";
  const staleRes = await timedClient.getVolcanoList();
  assert.equal(staleRes.httpStatus, 200);
  assert.equal(toMagmaBffBody(staleRes).sourceStatus, "stale_rate_limited");
  assert.equal(toMagmaBffBody(staleRes).retryAfterSeconds, 25);
  assert.equal(toMagmaBffHeaders(staleRes)["Retry-After"], undefined);
});

test("Route Handler volcano/detail/[code] & earthquake-tsunami: validates params and maps responses", async () => {
  setTestSessionCookie("operator_sleman");
  let upstreamCalls = 0;
  mockUpstreamHandler = async (config) => {
    upstreamCalls += 1;
    if (config.url === "/api/v2/volcano/var/KRA") {
      return { data: POSTMAN_VAR_KRA, status: 200, statusText: "OK", headers: {}, config };
    }
    if (config.url === "/api/v2/volcano/ven/filter") {
      return { data: POSTMAN_VEN_KRA, status: 200, statusText: "OK", headers: {}, config };
    }
    if (config.url === "/api/v2/earthquake-tsunami") {
      return { data: { data: [POSTMAN_EARTHQUAKE_ITEM] }, status: 200, statusText: "OK", headers: {}, config };
    }
    throw new Error(`Unexpected path: ${config.url}`);
  };

  for (const invalidCode of ["kra", "A", "TOOLONG1", "KR!", "KR A"]) {
    const badRes = await getVolcanoDetailRoute(
      new Request(`http://localhost/api/magma/volcano/detail/${encodeURIComponent(invalidCode)}`),
      { params: Promise.resolve({ code: invalidCode }) }
    );
    assert.equal(badRes.status, 400, `reject code ${invalidCode}`);
  }
  assert.equal(upstreamCalls, 0);

  const okDetail = await getVolcanoDetailRoute(
    new Request("http://localhost/api/magma/volcano/detail/KRA"),
    { params: Promise.resolve({ code: "KRA" }) }
  );
  assert.equal(okDetail.status, 200);
  const detailBody = await okDetail.json();
  assert.equal(detailBody.data.code, "KRA");
  assert.equal(detailBody.data.latestVar.noticeNumber, "202612042400");
  assert.equal(detailBody.data.latestEruption.code, "KRA");
  assert.equal(upstreamCalls, 2);

  for (const badPage of ["0", "11", "abc", "-1"]) {
    const badEq = await getEarthquakeListRoute(
      new Request(`http://localhost/api/magma/earthquake-tsunami?page=${badPage}`)
    );
    assert.equal(badEq.status, 400, `reject page ${badPage}`);
  }
  const okEq = await getEarthquakeListRoute(
    new Request("http://localhost/api/magma/earthquake-tsunami?page=1")
  );
  assert.equal(okEq.status, 200);
  const eqBody = await okEq.json();
  assert.equal(eqBody.data.length, 1);
  assert.equal(eqBody.data[0].descriptionText.includes("<p"), false);
});

test("Route Handlers status-date, dashboard/gunung-api, and earthquake-tsunami/latest: auth and mapping", async () => {
  setTestSessionCookie(null);
  assert.equal((await getVolcanoStatusDateRoute()).status, 401);
  assert.equal((await getGunungApiDashboardRoute()).status, 401);
  assert.equal((await getLatestEarthquakeRoute()).status, 401);

  setTestSessionCookie("operator_lumajang");
  mockUpstreamHandler = async (config) => {
    if (config.url === "/api/v2/volcano/list/status-date") {
      return {
        data: { latest: [{ level: 3, status: "Level III (Siaga)", jumlah: 1, daftar_gunungapi: [{ name: "Semeru", date: "2026-07-15" }] }] },
        status: 200, statusText: "OK", headers: {}, config,
      };
    }
    if (config.url === "/api/v2/geohazard-dashboard/gunung-api") {
      return {
        data: { latest: [{ level: 3, status: "Level III (Siaga)", jumlah: 1, daftar_gunungapi: ["Semeru"] }] },
        status: 200, statusText: "OK", headers: {}, config,
      };
    }
    if (config.url === "/api/v2/earthquake-tsunami/latest") {
      return { data: { success: true, data: POSTMAN_EARTHQUAKE_ITEM }, status: 200, statusText: "OK", headers: {}, config };
    }
    throw new Error(`Unexpected path: ${config.url}`);
  };

  const statusRes = await getVolcanoStatusDateRoute();
  assert.equal(statusRes.status, 200);
  assert.equal((await statusRes.json()).data.levels[0].volcanoes[0].name, "Semeru");

  const dashRes = await getGunungApiDashboardRoute();
  assert.equal(dashRes.status, 200);
  assert.deepEqual((await dashRes.json()).data.levels[0].volcanoNames, ["Semeru"]);

  const latestEqRes = await getLatestEarthquakeRoute();
  assert.equal(latestEqRes.status, 200);
  assert.equal((await latestEqRes.json()).data.id, POSTMAN_EARTHQUAKE_ITEM.id);
});

function walkFiles(dirPath) {
  const out = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) out.push(full);
  }
  return out;
}

test("Static compliance: zero NEXT_PUBLIC_MAGMA/NEXT_PUBLIC_CARTO and Opsi 2 defaults in monitoring & dashboard UI", () => {
  const dirsToScan = [
    path.join(REPO_ROOT, "features", "monitoring"),
    path.join(REPO_ROOT, "features", "dashboard"),
    path.join(REPO_ROOT, "app"),
    path.join(REPO_ROOT, "lib"),
  ];

  for (const dir of dirsToScan) {
    for (const filePath of walkFiles(dir)) {
      const text = fs.readFileSync(filePath, "utf8");
      assert.equal(
        /NEXT_PUBLIC_(?:MAGMA|CARTO)/.test(text),
        false,
        `Forbidden NEXT_PUBLIC secret reference in ${filePath}`
      );
    }
  }

  const monitoringView = fs.readFileSync(
    path.join(REPO_ROOT, "features", "monitoring", "MonitoringView.tsx"),
    "utf8"
  );
  assert.match(monitoringView, /useState\(false\)/);
  assert.ok(monitoringView.includes("Tampilkan Contoh Warga (Simulasi)"));

  const hazardCanvas = fs.readFileSync(
    path.join(REPO_ROOT, "features", "monitoring", "HazardMapCanvas.tsx"),
    "utf8"
  );
  assert.match(hazardCanvas, /showSimulatedCitizens\s*=\s*false/);

  const dashboardOverviewMap = fs.readFileSync(
    path.join(REPO_ROOT, "features", "dashboard", "DashboardOverviewMap.tsx"),
    "utf8"
  );
  assert.match(dashboardOverviewMap, /useState\(false\)/);
  assert.ok(dashboardOverviewMap.includes("Tampilkan Contoh Warga (Simulasi)"));
});
