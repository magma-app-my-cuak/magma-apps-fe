import axios, { type AxiosInstance } from "axios";
import { z } from "zod";
import {
  magmaCacheEngine,
  MagmaUpstreamError,
  type MagmaCacheEngine,
  type MagmaExecutionResult,
  type MagmaRateBucket,
} from "@/lib/api/external/magmaCache";
import type {
  MagmaAlertLevel,
  MagmaBffResponse,
  MagmaEarthquakeItem,
  MagmaGunungApiDashboard,
  MagmaStatusDateSummary,
  MagmaVarReport,
  MagmaVenReport,
  MagmaVolcanoDetail,
  MagmaVolcanoItem,
  MagmaVolcanoStatusCode,
  MyLocationExposureResult,
} from "@/types/magma";

const VOLCANO_LIST_TTL_MS = 600_000;
const STATUS_TTL_MS = 300_000;
const EARTHQUAKE_TTL_MS = 120_000;
const VOLCANO_DETAIL_TTL_MS = 300_000;
const MY_LOCATION_TTL_MS = 180_000;

const ALERT_BY_STATUS: Record<MagmaVolcanoStatusCode, MagmaAlertLevel> = { 1: "normal", 2: "waspada", 3: "siaga", 4: "awas" };
const LABEL_BY_STATUS: Record<MagmaVolcanoStatusCode, string> = { 1: "Level I (Normal)", 2: "Level II (Waspada)", 3: "Level III (Siaga)", 4: "Level IV (Awas)" };
const HTML_ENTITIES: Record<string, string> = {
  "&nbsp;": " ", "&emsp;": " ", "&ensp;": " ", "&ndash;": "-", "&mdash;": "-", "&deg;": "°",
  "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'",
};

export function normalizeMagmaBaseUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl.trim());
  const cleanPath = parsed.pathname.replace(/\/+$/, "").replace(/\/api(?:\/v2)?$/i, "").replace(/\/+$/, "");
  return `${parsed.origin}${cleanPath}`;
}

export function stripHtmlToText(html: unknown): string {
  if (typeof html !== "string") return "";
  const noScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ");
  const withBreaks = noScripts.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(?:p|li|h[1-6]|tr|div)>/gi, "\n");
  const decoded = withBreaks
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:nbsp|emsp|ensp|ndash|mdash|deg|amp|lt|gt|quot|apos);|&#(\d+);|&#x([0-9a-fA-F]+);/g, (entity, decStr?: string, hexStr?: string) => {
      if (decStr) { const c = Number.parseInt(decStr, 10); return Number.isFinite(c) && c >= 0 && c <= 0x10ffff ? String.fromCodePoint(c) : ""; }
      if (hexStr) { const c = Number.parseInt(hexStr, 16); return Number.isFinite(c) && c >= 0 && c <= 0x10ffff ? String.fromCodePoint(c) : ""; }
      return HTML_ENTITIES[entity] ?? entity;
    });
  return decoded.replace(/[ \t\r]+/g, " ").replace(/[ \t]*\n[ \t]*/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function sanitizeHttpsUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.trim().length === 0) return null;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

const toStatusCode = (v: number): MagmaVolcanoStatusCode => (v <= 1 ? 1 : v === 2 ? 2 : v === 3 ? 3 : 4);
const optText = (v: string | null | undefined): string | null => {
  if (!v) return null;
  const text = stripHtmlToText(v);
  return text.length > 0 ? text : null;
};
const finiteNum = z.number().refine((n) => Number.isFinite(n));
const optStr = z.string().nullish();
const numOrStr = z.union([z.string(), z.number()]).nullish();

const volcanoListItemSchema = z.object({
  ga_code: z.string().min(1), smithsonian_id: finiteNum.nullish(), ga_nama_gapi: z.string().min(1),
  ga_kab_gapi: optStr, ga_prov_gapi: optStr, ga_koter_gapi: optStr, ga_elev_gapi: finiteNum.nullish(),
  ga_lat_gapi: finiteNum, ga_lon_gapi: finiteNum, ga_status: z.number().int().min(1).max(4),
  has_vona: z.boolean().nullish(), since: z.object({ date: optStr, timezone: optStr }).nullish(),
});

const statusDateLevelSchema = z.object({
  level: z.number().int().min(1).max(4), status: optStr, jumlah: z.number().int().nonnegative().nullish(),
  daftar_gunungapi: z.array(z.object({ name: z.string().min(1), date: optStr })).nullish(),
});

const dashboardLevelSchema = z.object({
  level: z.number().int().min(1).max(4), status: optStr, jumlah: z.number().int().nonnegative().nullish(),
  daftar_gunungapi: z.array(z.string()).nullish(),
});

const earthquakeItemSchema = z.object({
  id: z.string().min(1), judul: z.string().min(1), deskripsi: optStr, rekomendasi: optStr,
  date: optStr, local_datetime: optStr, time_zone: optStr, zone: optStr,
  magnitude: finiteNum, kedalaman: finiteNum, latitude: finiteNum, longitude: finiteNum,
  lokasi: optStr, kota_terdekat: optStr, intensitas: optStr,
  berpotensi_tsunami: z.boolean().nullish(), share: z.object({ url: optStr }).nullish(),
});

const varItemSchema = z.object({
  gunung_api: z.object({
    code: z.string().min(1), nama: z.string().min(1), deskripsi: optStr, status: numOrStr,
    koordinat: z.object({ latitude: finiteNum.nullish(), longitude: finiteNum.nullish() }).nullish(),
    elevation: finiteNum.nullish(),
  }),
  laporan_terakhir: z.object({
    noticenumber: optStr, tanggal: optStr, dibuat_oleh: optStr,
    visual: z.object({ deskripsi: optStr, lainnya: optStr }).nullish(),
    klimatologi: z.object({ deskripsi: optStr }).nullish(),
    gempa: z.object({ deskripsi: z.array(z.string()).nullish() }).nullish(),
    rekomendasi: optStr,
  }),
  share: z.object({ url: optStr }).nullish(),
});

const venItemSchema = z.object({
  id: z.string().min(1), code_ga: z.string().min(1), nama_gunung_api: z.string().min(1),
  local_datetime: optStr, local_date: optStr, local_time: optStr, time_zone: optStr, iso_datetime: optStr,
  tingkat_aktivitas: optStr, rekomendasi: optStr, pelapor: optStr,
  deskripsi: z.object({ visual: optStr, instrumental: optStr }).nullish(),
  share: z.object({ url: optStr }).nullish(),
});

const myLocationPayloadSchema = z.object({
  success: z.boolean().nullish(),
  data: z.object({
    provinsi: optStr, kab_kota: optStr,
    volcano: z.object({ namobj: optStr, indga: finiteNum.nullish(), remark: optStr }).nullish(),
    volcano_advisory: z.object({ namobj: optStr, indga: finiteNum.nullish(), remark: optStr }).nullish(),
    ground_movement: z.object({ unsur: optStr, keterangan: optStr, wilayah: optStr, zona: optStr }).nullish(),
    earthquake: z.object({ krbid: numOrStr, kelas: optStr, namobj: optStr }).nullish(),
    tsunami: z.object({ unsur: optStr, wilayah: optStr, tahun: numOrStr }).nullish(),
  }),
});

function parseArrayItems<TInput, TOutput>(
  rawList: unknown, label: string, schema: z.ZodType<TInput>, mapper: (item: TInput) => TOutput
): TOutput[] {
  if (!Array.isArray(rawList)) throw new MagmaUpstreamError(`Invalid ${label} payload`, { status: 502 });
  const results: TOutput[] = [];
  for (const entry of rawList) {
    const parsed = schema.safeParse(entry);
    if (parsed.success) results.push(mapper(parsed.data));
  }
  return results;
}

const getPropArray = (raw: unknown, key: string): unknown =>
  typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>)[key] : null;

export function normalizeVolcanoList(raw: unknown): MagmaVolcanoItem[] {
  return parseArrayItems(raw, "volcano list", volcanoListItemSchema, (d) => {
    const statusLevel = toStatusCode(d.ga_status);
    return {
      code: d.ga_code.trim(), smithsonianId: d.smithsonian_id ?? null, name: stripHtmlToText(d.ga_nama_gapi),
      regency: stripHtmlToText(d.ga_kab_gapi ?? ""), province: stripHtmlToText(d.ga_prov_gapi ?? ""),
      nearestCity: stripHtmlToText(d.ga_koter_gapi ?? ""), elevationMasl: d.ga_elev_gapi ?? 0,
      latitude: d.ga_lat_gapi, longitude: d.ga_lon_gapi, statusLevel, alertLevel: ALERT_BY_STATUS[statusLevel],
      hasVona: Boolean(d.has_vona), sinceDate: d.since?.date ?? null, sinceTimezone: d.since?.timezone ?? null,
    };
  });
}

export function normalizeVolcanoStatusDate(raw: unknown): MagmaStatusDateSummary {
  const levels = parseArrayItems(getPropArray(raw, "latest"), "status-date", statusDateLevelSchema, (d) => {
    const level = toStatusCode(d.level);
    const volcanoes = (d.daftar_gunungapi ?? []).map((v) => ({ name: stripHtmlToText(v.name), effectiveDate: v.date ?? "" }));
    return { level, statusLabel: stripHtmlToText(d.status ?? "") || LABEL_BY_STATUS[level], count: d.jumlah ?? volcanoes.length, volcanoes };
  });
  return { levels: levels.sort((a, b) => a.level - b.level) };
}

export function normalizeGunungApiDashboard(raw: unknown): MagmaGunungApiDashboard {
  const levels = parseArrayItems(getPropArray(raw, "latest"), "dashboard", dashboardLevelSchema, (d) => {
    const level = toStatusCode(d.level);
    const volcanoNames = (d.daftar_gunungapi ?? []).map((n) => stripHtmlToText(n));
    return { level, statusLabel: stripHtmlToText(d.status ?? "") || LABEL_BY_STATUS[level], count: d.jumlah ?? volcanoNames.length, volcanoNames };
  });
  return { levels: levels.sort((a, b) => a.level - b.level) };
}

const mapEarthquake = (d: z.infer<typeof earthquakeItemSchema>): MagmaEarthquakeItem => ({
  id: d.id, title: stripHtmlToText(d.judul), descriptionText: stripHtmlToText(d.deskripsi ?? ""),
  recommendationText: stripHtmlToText(d.rekomendasi ?? ""), localDatetime: d.local_datetime ?? d.date ?? "",
  timeZone: d.time_zone ?? d.zone ?? "WIB", magnitude: d.magnitude, depthKm: d.kedalaman,
  latitude: d.latitude, longitude: d.longitude, locationLabel: stripHtmlToText(d.lokasi ?? ""),
  nearestCity: stripHtmlToText(d.kota_terdekat ?? ""), intensityMmi: optText(d.intensitas),
  tsunamiPotential: Boolean(d.berpotensi_tsunami), shareUrl: sanitizeHttpsUrl(d.share?.url),
});

export function normalizeEarthquakeList(raw: unknown): MagmaEarthquakeItem[] {
  return parseArrayItems(getPropArray(raw, "data"), "earthquake list", earthquakeItemSchema, mapEarthquake);
}

export function normalizeLatestEarthquake(raw: unknown): MagmaEarthquakeItem | null {
  if (typeof raw !== "object" || raw === null || !("data" in raw)) {
    throw new MagmaUpstreamError("Invalid latest earthquake payload", { status: 502 });
  }
  const data = (raw as { data: unknown }).data;
  if (data === null) return null;
  const parsed = earthquakeItemSchema.safeParse(data);
  if (!parsed.success) throw new MagmaUpstreamError("Invalid latest earthquake record", { status: 502 });
  return mapEarthquake(parsed.data);
}

function normalizeVarList(raw: unknown): MagmaVarReport | null {
  return parseArrayItems(getPropArray(raw, "data"), "VAR", varItemSchema, ({ gunung_api: ga, laporan_terakhir: lap, share }) => ({
    code: ga.code.trim(), volcanoName: stripHtmlToText(ga.nama), volcanoDescription: optText(ga.deskripsi),
    statusLabel: typeof ga.status === "number" ? LABEL_BY_STATUS[toStatusCode(ga.status)] : stripHtmlToText(ga.status ?? "") || "Tidak diketahui",
    elevationMasl: ga.elevation ?? null, latitude: ga.koordinat?.latitude ?? null, longitude: ga.koordinat?.longitude ?? null,
    noticeNumber: lap.noticenumber ?? null, reportDate: lap.tanggal ?? null, author: optText(lap.dibuat_oleh),
    visualDescription: optText(lap.visual?.deskripsi), visualOther: optText(lap.visual?.lainnya),
    climatologyDescription: optText(lap.klimatologi?.deskripsi),
    seismicDescriptions: (lap.gempa?.deskripsi ?? []).map((l) => stripHtmlToText(l)).filter(Boolean),
    recommendation: optText(lap.rekomendasi), shareUrl: sanitizeHttpsUrl(share?.url),
  }))[0] ?? null;
}

function normalizeVenList(raw: unknown): MagmaVenReport | null {
  return parseArrayItems(getPropArray(raw, "data"), "VEN", venItemSchema, (d) => ({
    id: d.id, code: d.code_ga.trim(), volcanoName: stripHtmlToText(d.nama_gunung_api),
    localDatetime: d.local_datetime ?? [d.local_date, d.local_time].filter(Boolean).join(" "),
    timeZone: d.time_zone ?? "WIB", isoDatetime: d.iso_datetime ?? null, activityLevel: optText(d.tingkat_aktivitas),
    visualDescription: optText(d.deskripsi?.visual), instrumentalDescription: optText(d.deskripsi?.instrumental),
    recommendation: optText(d.rekomendasi), reporter: optText(d.pelapor), shareUrl: sanitizeHttpsUrl(d.share?.url),
  }))[0] ?? null;
}

export function normalizeVolcanoDetail(code: string, varRaw: unknown, venRaw: unknown): MagmaVolcanoDetail {
  return { code, latestVar: normalizeVarList(varRaw), latestEruption: normalizeVenList(venRaw) };
}

export function normalizeMyLocationExposure(lat: number, lng: number, raw: unknown): MyLocationExposureResult {
  const parsed = myLocationPayloadSchema.safeParse(raw);
  if (!parsed.success || parsed.data.success === false) {
    throw new MagmaUpstreamError("Invalid my-location payload", { status: 502 });
  }
  const d = parsed.data.data;
  const advisoryName = optText(d.volcano_advisory?.namobj);
  const advisoryRemark = optText(d.volcano_advisory?.remark) ?? "Pemodelan/prakiraan bahaya vulkanik sementara; survei deliniasi akurat masih berlangsung.";

  return {
    latitude: lat, longitude: lng, province: optText(d.provinsi), regency: optText(d.kab_kota),
    volcano: d.volcano?.namobj ? { volcanoName: stripHtmlToText(d.volcano.namobj), krbLevel: d.volcano.indga ?? 1, remark: optText(d.volcano.remark) } : null,
    volcanoAdvisory: d.volcano_advisory ? { volcanoName: advisoryName, indga: 0, remark: advisoryRemark, label: advisoryName ?? "Pemodelan / Prakiraan Bahaya Vulkanik" } : null,
    landslide: d.ground_movement ? { level: stripHtmlToText(d.ground_movement.unsur ?? "Tidak diketahui"), description: optText(d.ground_movement.keterangan), region: optText(d.ground_movement.wilayah), zone: optText(d.ground_movement.zona) } : null,
    earthquake: d.earthquake ? { className: stripHtmlToText(d.earthquake.kelas ?? "Kawasan Rawan Bencana Gempabumi"), description: optText(d.earthquake.namobj), krbId: d.earthquake.krbid != null ? String(d.earthquake.krbid) : null } : null,
    tsunami: d.tsunami ? { level: stripHtmlToText(d.tsunami.unsur ?? "Tidak diketahui"), region: optText(d.tsunami.wilayah), year: d.tsunami.tahun ?? null } : null,
  };
}

export interface MagmaClientDeps {
  baseUrl?: string;
  token?: string;
  axiosInstance?: AxiosInstance;
  cacheEngine?: MagmaCacheEngine;
}

export const toMagmaBffBody = <T>(r: MagmaExecutionResult<T>): MagmaBffResponse<T> => ({
  data: r.data, sourceStatus: r.sourceStatus, fetchedAt: r.fetchedAt, retryAfterSeconds: r.retryAfterSeconds, notice: r.notice,
});

export function toMagmaBffHeaders(
  result: Pick<MagmaExecutionResult<unknown>, "httpStatus" | "retryAfterSeconds">,
  baseHeaders: Record<string, string> = {}
): Record<string, string> {
  const headers: Record<string, string> = { ...baseHeaders };
  if (result.httpStatus === 429 && result.retryAfterSeconds !== null) headers["Retry-After"] = String(result.retryAfterSeconds);
  return headers;
}

export function createMagmaClient(deps: MagmaClientDeps = {}) {
  const cache = deps.cacheEngine ?? magmaCacheEngine;
  let cachedV2Axios: AxiosInstance | null = null;
  let cachedPublicAxios: AxiosInstance | null = null;

  function resolveBaseUrl(): string {
    const raw = deps.baseUrl ?? process.env.MAGMA_API_BASE_URL;
    if (!raw || raw.trim().length === 0) throw new MagmaUpstreamError("MAGMA base URL missing", { status: 502 });
    const normalized = normalizeMagmaBaseUrl(raw);
    if (new URL(normalized).protocol !== "https:" && process.env.NODE_ENV === "production") {
      throw new MagmaUpstreamError("MAGMA base URL must use HTTPS", { status: 502 });
    }
    return normalized;
  }

  function resolveToken(): string {
    const token = deps.token ?? process.env.MAGMA_API_TOKEN;
    if (!token || token.trim().length === 0) throw new MagmaUpstreamError("MAGMA token missing", { status: 502 });
    return token.trim();
  }

  async function requestUpstream(bucket: MagmaRateBucket, path: string, params?: Record<string, string | number>): Promise<unknown> {
    if (deps.axiosInstance) {
      const headers = bucket === "v2" ? { Authorization: `Bearer ${resolveToken()}` } : undefined;
      return (await deps.axiosInstance.get<unknown>(path, { params, headers, timeout: 10000 })).data;
    }
    const baseURL = resolveBaseUrl();
    if (bucket === "v2") {
      cachedV2Axios ??= axios.create({ baseURL, headers: { Accept: "application/json" }, timeout: 10000 });
      return (await cachedV2Axios.get<unknown>(path, { params, headers: { Authorization: `Bearer ${resolveToken()}` } })).data;
    }
    cachedPublicAxios ??= axios.create({ baseURL, headers: { Accept: "application/json" }, timeout: 10000 });
    return (await cachedPublicAxios.get<unknown>(path, { params })).data;
  }

  return {
    getVolcanoList: () => cache.executeWithCache({ key: "v2:volcano:list", bucket: "v2", ttlMs: VOLCANO_LIST_TTL_MS, fetcher: async () => normalizeVolcanoList(await requestUpstream("v2", "/api/v2/volcano/list")) }),
    getVolcanoStatusDate: () => cache.executeWithCache({ key: "v2:volcano:status-date", bucket: "v2", ttlMs: STATUS_TTL_MS, fetcher: async () => normalizeVolcanoStatusDate(await requestUpstream("v2", "/api/v2/volcano/list/status-date")) }),
    getGunungApiDashboard: () => cache.executeWithCache({ key: "v2:dashboard:gunung-api", bucket: "v2", ttlMs: STATUS_TTL_MS, fetcher: async () => normalizeGunungApiDashboard(await requestUpstream("v2", "/api/v2/geohazard-dashboard/gunung-api")) }),
    getEarthquakeList: (page = 1) => cache.executeWithCache({ key: `v2:earthquake:list:${page}`, bucket: "v2", ttlMs: EARTHQUAKE_TTL_MS, fetcher: async () => normalizeEarthquakeList(await requestUpstream("v2", "/api/v2/earthquake-tsunami", { page })) }),
    getLatestEarthquake: () => cache.executeWithCache({ key: "v2:earthquake:latest", bucket: "v2", ttlMs: EARTHQUAKE_TTL_MS, fetcher: async () => normalizeLatestEarthquake(await requestUpstream("v2", "/api/v2/earthquake-tsunami/latest")) }),
    getVolcanoDetail: async (rawCode: string): Promise<MagmaExecutionResult<MagmaVolcanoDetail>> => {
      const code = rawCode.trim().toUpperCase();
      const [varRes, venRes] = await Promise.all([
        cache.executeWithCache({ key: `v2:volcano:var:${code}:1`, bucket: "v2", ttlMs: VOLCANO_DETAIL_TTL_MS, fetcher: async () => normalizeVarList(await requestUpstream("v2", `/api/v2/volcano/var/${code}`, { page: 1 })) }),
        cache.executeWithCache({ key: `v2:volcano:ven:${code}`, bucket: "v2", ttlMs: VOLCANO_DETAIL_TTL_MS, fetcher: async () => normalizeVenList(await requestUpstream("v2", "/api/v2/volcano/ven/filter", { code })) }),
      ]);
      if (varRes.httpStatus !== 200 && venRes.httpStatus !== 200) {
        const primary = varRes.httpStatus === 429 ? varRes : venRes;
        return { data: null, sourceStatus: "unavailable", fetchedAt: primary.fetchedAt, retryAfterSeconds: varRes.retryAfterSeconds ?? venRes.retryAfterSeconds, notice: primary.notice, httpStatus: primary.httpStatus };
      }
      const sourceStatus =
        varRes.sourceStatus === "stale_rate_limited" ||
        venRes.sourceStatus === "stale_rate_limited" ||
        varRes.httpStatus === 429 ||
        venRes.httpStatus === 429
          ? "stale_rate_limited"
          : varRes.sourceStatus === "stale_error" || venRes.sourceStatus === "stale_error" || varRes.httpStatus !== 200 || venRes.httpStatus !== 200 ? "stale_error"
            : varRes.sourceStatus === "live" || venRes.sourceStatus === "live" ? "live" : "cached";
      return {
        data: { code, latestVar: varRes.data, latestEruption: venRes.data }, sourceStatus,
        fetchedAt: varRes.data ? varRes.fetchedAt : venRes.fetchedAt,
        retryAfterSeconds: varRes.retryAfterSeconds ?? venRes.retryAfterSeconds, notice: varRes.notice ?? venRes.notice, httpStatus: 200,
      };
    },
    getMyLocationExposure: (lat: number, lng: number) => cache.executeWithCache({
      key: `my-location:${lat.toFixed(4)},${lng.toFixed(4)}`, bucket: "my-location", ttlMs: MY_LOCATION_TTL_MS,
      fetcher: async () => normalizeMyLocationExposure(lat, lng, await requestUpstream("my-location", "/api/public/geohazard/my-location", { lat, lng })),
    }),
  };
}

export const magmaClient = createMagmaClient();
