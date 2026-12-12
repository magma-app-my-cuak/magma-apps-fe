import test from "node:test";
import assert from "node:assert/strict";
import "./helpers/tsAliasRegister.mjs";
import {
  POSTMAN_EARTHQUAKE_ITEM,
  POSTMAN_GUNUNG_API_DASHBOARD,
  POSTMAN_MY_LOCATION_ADVISORY,
  POSTMAN_MY_LOCATION_MERAPI,
  POSTMAN_STATUS_DATE,
  POSTMAN_VAR_KRA,
  POSTMAN_VEN_KRA,
  POSTMAN_VOLCANO_LIST,
} from "./helpers/magmaFixtures.mjs";

const {
  INDONESIA_BOUNDS,
  isWithinIndonesiaBounds,
  parseIndonesiaCoordinates,
} = await import("../lib/geo/indonesiaBounds.ts");
const { findNearestEarthquake, findNearestVolcano } = await import(
  "../lib/geo/nearestHazard.ts"
);
const { computePointDistanceKm } = await import("../lib/geo/distanceCalc.ts");
const {
  normalizeEarthquakeList,
  normalizeGunungApiDashboard,
  normalizeLatestEarthquake,
  normalizeMagmaBaseUrl,
  normalizeMyLocationExposure,
  normalizeVolcanoDetail,
  normalizeVolcanoList,
  normalizeVolcanoStatusDate,
  sanitizeHttpsUrl,
  stripHtmlToText,
} = await import("../lib/api/external/magmaClient.ts");

test("indonesiaBounds: accepts exact Indonesia boundary coordinates and rejects out-of-bounds or invalid inputs", () => {
  assert.deepEqual(INDONESIA_BOUNDS, {
    minLat: -11.5,
    maxLat: 6.5,
    minLng: 94.5,
    maxLng: 141.5,
  });

  const validNumeric = [
    [-11.5, 94.5],
    [6.5, 141.5],
    [-11.5, 141.5],
    [6.5, 94.5],
    [-7.542, 110.446],
  ];
  for (const [lat, lng] of validNumeric) {
    assert.equal(isWithinIndonesiaBounds(lat, lng), true, `accept ${lat},${lng}`);
    assert.deepEqual(parseIndonesiaCoordinates(String(lat), String(lng)), { lat, lng });
  }

  const invalidNumeric = [
    [-11.5001, 110],
    [6.5001, 110],
    [0, 94.4999],
    [0, 141.5001],
    [NaN, 110],
    [0, NaN],
    [Infinity, 110],
    [0, -Infinity],
  ];
  for (const [lat, lng] of invalidNumeric) {
    assert.equal(isWithinIndonesiaBounds(lat, lng), false, `reject numeric ${lat},${lng}`);
  }

  const invalidStrings = [
    ["", "110"],
    ["   ", "110"],
    ["-7.5", ""],
    ["-7.5", "   "],
    [null, "110"],
    ["-7.5", undefined],
    ["NaN", "110"],
    ["-7.5", "Infinity"],
    ["-11.5001", "110"],
    ["6.5001", "110"],
    ["0", "94.4999"],
    ["0", "141.5001"],
  ];
  for (const [rawLat, rawLng] of invalidStrings) {
    assert.equal(
      parseIndonesiaCoordinates(rawLat, rawLng),
      null,
      `reject string ${String(rawLat)},${String(rawLng)}`
    );
  }
});

test("nearestHazard: computes Haversine nearest volcano & earthquake with deterministic tie-breaking", () => {
  const volcanoes = normalizeVolcanoList(POSTMAN_VOLCANO_LIST);
  assert.equal(findNearestVolcano(-7.542, 110.446, []) , null);
  assert.equal(findNearestVolcano(NaN, 110.446, volcanoes), null);

  const nearMerapi = findNearestVolcano(-7.55, 110.45, volcanoes);
  assert.ok(nearMerapi !== null);
  assert.equal(nearMerapi.volcano.code, "MER");
  assert.equal(
    nearMerapi.distanceKm,
    computePointDistanceKm(-7.55, 110.45, -7.542, 110.442)
  );

  // Tie-break by volcano.code ascending ("AAA" < "BBB") regardless of array order
  const tiedVolcanoes = [
    { ...volcanoes[0], code: "BBB", latitude: -8.0, longitude: 112.0 },
    { ...volcanoes[0], code: "AAA", latitude: -8.0, longitude: 112.0 },
  ];
  assert.equal(findNearestVolcano(-8.1, 112.1, tiedVolcanoes)?.volcano.code, "AAA");

  const eqBase = normalizeEarthquakeList({
    data: [
      POSTMAN_EARTHQUAKE_ITEM,
      {
        ...POSTMAN_EARTHQUAKE_ITEM,
        id: "eq-tanimbar",
        latitude: -7.08,
        longitude: 130.07,
        local_datetime: "2026-11-02 07:53:11",
      },
    ],
  });
  const nearEq = findNearestEarthquake(-8.0, 110.5, eqBase);
  assert.ok(nearEq !== null);
  assert.equal(nearEq.earthquake.id, POSTMAN_EARTHQUAKE_ITEM.id);
  assert.equal(
    nearEq.distanceKm,
    computePointDistanceKm(-8.0, 110.5, -9.2, 110.39)
  );

  // Earthquake tie-breaking: most recent localDatetime first, then id ascending
  const eqOlder = { ...eqBase[0], id: "aaa", latitude: -8.0, longitude: 110.0, localDatetime: "2026-10-01 00:00:00" };
  const eqNewerB = { ...eqBase[0], id: "bbb", latitude: -8.0, longitude: 110.0, localDatetime: "2026-10-27 21:43:13" };
  const eqNewerA = { ...eqBase[0], id: "aaa", latitude: -8.0, longitude: 110.0, localDatetime: "2026-10-27 21:43:13" };
  assert.equal(findNearestEarthquake(-8.1, 110.1, [eqOlder, eqNewerB])?.earthquake.id, "bbb");
  assert.equal(findNearestEarthquake(-8.1, 110.1, [eqNewerB, eqNewerA])?.earthquake.id, "aaa");
  assert.equal(findNearestEarthquake(-8.1, 110.1, []), null);
});

test("magmaClient: normalizeMagmaBaseUrl strips trailing slashes and /api(/v2) suffixes", () => {
  assert.equal(normalizeMagmaBaseUrl("https://vsi.esdm.go.id/data/"), "https://vsi.esdm.go.id/data");
  assert.equal(normalizeMagmaBaseUrl("https://vsi.esdm.go.id/data/api/v2/"), "https://vsi.esdm.go.id/data");
  assert.equal(normalizeMagmaBaseUrl("https://vsi.esdm.go.id/data/api/v2"), "https://vsi.esdm.go.id/data");
  assert.equal(normalizeMagmaBaseUrl("https://vsi.esdm.go.id/data/api"), "https://vsi.esdm.go.id/data");
  assert.equal(normalizeMagmaBaseUrl("https://vsi.esdm.go.id/"), "https://vsi.esdm.go.id");
});

test("magmaClient: tolerant per-item Zod parsing and Postman volcano/status/dashboard fixtures", () => {
  const mixedList = [
    ...POSTMAN_VOLCANO_LIST,
    { ga_code: "", ga_nama_gapi: "Broken", ga_lat_gapi: "bad", ga_lon_gapi: 110, ga_status: 1 },
    null,
  ];
  const volcanoes = normalizeVolcanoList(mixedList);
  assert.equal(volcanoes.length, POSTMAN_VOLCANO_LIST.length);

  const byCode = Object.fromEntries(volcanoes.map((v) => [v.code, v]));
  assert.equal(byCode.AGU.alertLevel, "normal");
  assert.equal(byCode.AGU.sinceDate, "2026-07-14");
  assert.equal(byCode.AGU.sinceTimezone, "Asia/Makassar");
  assert.equal(byCode.DIE.regency, "");
  assert.equal(byCode.DIE.nearestCity, "");
  assert.equal(byCode.KRA.alertLevel, "siaga");
  assert.equal(byCode.KRA.hasVona, true);
  assert.equal(byCode.SMR.alertLevel, "awas");

  assert.throws(() => normalizeVolcanoList({ notAnArray: true }), { status: 502 });

  const statusDate = normalizeVolcanoStatusDate(POSTMAN_STATUS_DATE);
  assert.equal(statusDate.levels.length, 4);
  assert.equal(statusDate.levels[0].count, 43);
  assert.equal(statusDate.levels[2].volcanoes[0].name, "Merapi");
  assert.equal(statusDate.levels[2].volcanoes[0].effectiveDate, "2026-07-15");

  const dashboard = normalizeGunungApiDashboard(POSTMAN_GUNUNG_API_DASHBOARD);
  assert.equal(dashboard.levels.length, 4);
  assert.deepEqual(dashboard.levels[2].volcanoNames, ["Merapi", "Semeru"]);
});

test("magmaClient: earthquake list, latest, HTML stripping, and URL sanitization", () => {
  const eqList = normalizeEarthquakeList({
    data: [POSTMAN_EARTHQUAKE_ITEM, { id: "bad", magnitude: "NaN" }],
  });
  assert.equal(eqList.length, 1);

  const eq = eqList[0];
  assert.equal(eq.id, POSTMAN_EARTHQUAKE_ITEM.id);
  assert.equal(eq.magnitude, 5.4);
  assert.equal(eq.depthKm, 10);
  assert.equal(eq.tsunamiPotential, true);
  assert.equal(eq.intensityMmi, "III MMI");
  assert.equal(eq.descriptionText.includes("<p"), false);
  assert.equal(eq.descriptionText.includes("<script"), false);
  assert.equal(eq.descriptionText.includes("alert(1)"), false);
  assert.equal(eq.descriptionText.includes("&deg;"), false);
  assert.ok(eq.descriptionText.includes("9,47°LS - 110,33°BT"));
  assert.equal(eq.recommendationText.includes("<li"), false);
  assert.ok(eq.recommendationText.includes("Periksa kondisi bangunan & patuhi rambu evakuasi."));
  assert.equal(
    eq.shareUrl,
    "https://magma.esdm.go.id/earthquake/event-study/dde1fb70-ba18-4ba7-922d-b8db3a354221/detail"
  );

  const latest = normalizeLatestEarthquake({ success: true, data: POSTMAN_EARTHQUAKE_ITEM });
  assert.equal(latest?.id, eq.id);
  assert.equal(normalizeLatestEarthquake({ success: true, data: null }), null);
  assert.throws(() => normalizeLatestEarthquake({ nope: true }), { status: 502 });

  assert.equal(sanitizeHttpsUrl("http://insecure.example/x"), null);
  assert.equal(sanitizeHttpsUrl("javascript:alert(1)"), null);
  assert.equal(stripHtmlToText("<p>A &amp; B</p>"), "A & B");
});

test("magmaClient: VAR/VEN volcano detail normalization including empty VEN and unsafe URL rejection", () => {
  const detail = normalizeVolcanoDetail("KRA", POSTMAN_VAR_KRA, POSTMAN_VEN_KRA);
  assert.equal(detail.code, "KRA");
  assert.equal(detail.latestVar?.noticeNumber, "202612042400");
  assert.equal(detail.latestVar?.statusLabel, "Level II (Waspada)");
  assert.ok(detail.latestVar?.climatologyDescription?.includes("26.7-32.5°C"));
  assert.equal(detail.latestVar?.seismicDescriptions.length, 1);
  assert.equal(detail.latestEruption?.id, "7a7a22c4-066a-4871-bd2d-d4239f21754e");
  assert.equal(detail.latestEruption?.activityLevel, "Level III (Siaga)");

  const emptyVenDetail = normalizeVolcanoDetail(
    "MER",
    {
      data: [
        {
          ...POSTMAN_VAR_KRA.data[0],
          gunung_api: { ...POSTMAN_VAR_KRA.data[0].gunung_api, code: "MER", nama: "Merapi" },
          share: { url: "javascript:alert(1)" },
        },
      ],
    },
    { data: [] }
  );
  assert.equal(emptyVenDetail.latestVar?.code, "MER");
  assert.equal(emptyVenDetail.latestVar?.shareUrl, null);
  assert.equal(emptyVenDetail.latestEruption, null);
});

test("magmaClient: my-location normalization preserves ground_movement->landslide, volcano_advisory indga=0, and strips fcode/lcode", () => {
  const merapi = normalizeMyLocationExposure(-7.542, 110.446, POSTMAN_MY_LOCATION_MERAPI);
  assert.equal(merapi.province, "JAWA TENGAH");
  assert.equal(merapi.regency, "MAGELANG");
  assert.deepEqual(merapi.volcano, {
    volcanoName: "MERAPI",
    krbLevel: 3,
    remark:
      "sering terlanda aliran awan panas, aliran lava, guguran batu pijar, gas beracun, dan lontaran batu pijar",
  });
  assert.equal(merapi.volcanoAdvisory, null);
  assert.deepEqual(merapi.landslide, {
    level: "Tinggi",
    description: "Daerah yang mempunyai tingkat kerentanan tinggi untuk terkena gerakan tanah.",
    region: "Jawa Tengah",
    zone: "004",
  });
  assert.deepEqual(merapi.earthquake, {
    className: "Kawasan Rawan Bencana Gempabumi Rendah",
    description: "Kawasan berpotensi terlanda goncangan gempabumi dengan skala intensitas antara V-VI MMI.",
    krbId: "204",
  });
  assert.equal(merapi.tsunami, null);
  assert.equal(JSON.stringify(merapi).includes("MB03050240"), false);
  assert.equal(JSON.stringify(merapi).includes("0703"), false);

  const advisory = normalizeMyLocationExposure(-8.18, 112.95, POSTMAN_MY_LOCATION_ADVISORY);
  assert.equal(advisory.volcano, null);
  assert.ok(advisory.volcanoAdvisory !== null);
  assert.equal(advisory.volcanoAdvisory.indga, 0);
  assert.equal(advisory.volcanoAdvisory.volcanoName, "Pemodelan Lahar Semeru");
  assert.equal(advisory.volcanoAdvisory.label, "Pemodelan Lahar Semeru");
  assert.ok(advisory.volcanoAdvisory.remark.includes("survei deliniasi akurat masih berlangsung"));
  assert.equal(advisory.volcanoAdvisory.label.includes("MB03050999"), false);
  assert.equal(advisory.volcanoAdvisory.label.includes("0999"), false);
  assert.equal(JSON.stringify(advisory).includes("MB03050999"), false);
  assert.deepEqual(advisory.tsunami, {
    level: "Tinggi",
    region: "Lumajang Selatan",
    year: 2024,
  });

  // Whitespace-only volcano_advisory.remark falls back to official non-empty disclaimer
  const blankRemarkAdvisory = normalizeMyLocationExposure(-8.18, 112.95, {
    success: true,
    data: {
      ...POSTMAN_MY_LOCATION_ADVISORY.data,
      volcano_advisory: {
        ...POSTMAN_MY_LOCATION_ADVISORY.data.volcano_advisory,
        remark: "   ",
      },
    },
  });
  assert.ok(blankRemarkAdvisory.volcanoAdvisory !== null);
  assert.equal(
    blankRemarkAdvisory.volcanoAdvisory.remark,
    "Pemodelan/prakiraan bahaya vulkanik sementara; survei deliniasi akurat masih berlangsung."
  );
});
