import { SIMULATED_POSKO } from "@/lib/data/poskoDataset";
import {
  SIMULATED_FAMILY_CIRCLES,
  SIMULATED_MAGMA_HAZARDS,
  SIMULATED_MEMBERS,
  SIMULATED_REGIONS,
} from "@/lib/data/simulationDataset";
import { getUniqueMembers, matchesRegionFilter } from "@/lib/geo/hazardMath";
import {
  piiSafeDynamicKnowledgeSchema,
  type PiiSafeDynamicKnowledge,
} from "@/lib/validation/schemas";
import type {
  BroadcastCategory,
  DemoFaultMode,
  RegionFilterState,
} from "@/types/cuak";

export { piiSafeDynamicKnowledgeSchema, type PiiSafeDynamicKnowledge };

export interface RegionContextInput {
  allowedKabupatenIds: string[];
  kabupatenId: string;
  kecamatanId: string;
  useRadiusFilter: boolean;
  radiusKm: number;
  radiusCenterLat: number;
  radiusCenterLng: number;
  faultMode?: DemoFaultMode;
}

export interface DataContextAdapter {
  readonly mode: "mock" | "live";
  getRegionSnapshot(input: RegionContextInput): Promise<PiiSafeDynamicKnowledge>;
}

export class BackendUnavailableError extends Error {
  readonly status = 503;

  constructor(
    message = "Backend bersama Find My CUAK belum terkonfigurasi atau tidak dapat dijangkau."
  ) {
    super(message);
    this.name = "BackendUnavailableError";
  }
}

export class PiiLeakDetectedError extends Error {
  readonly status = 500;

  constructor(message: string) {
    super(message);
    this.name = "PiiLeakDetectedError";
  }
}

export const STATIC_CUAK_KNOWLEDGE = [
  "Anda adalah asisten analitik operasional untuk petugas resmi MAGMA Indonesia / PVMBG / BMKG / BPBD pada aplikasi Find My CUAK (Cek, Update, Amankan Keluarga).",
  "ATURAN NON-FABRIKASI: Hanya gunakan bahaya, wilayah, angka agregat, dan nama posko yang ada secara eksplisit dalam DYNAMIC_KNOWLEDGE. Dilarang keras mengarang nama lokasi, rute, kapasitas, waktu, atau angka baru.",
  "BATAS KESELAMATAN: Dilarang memprediksi bencana di masa depan. Dilarang menyatakan area '100% aman' hanya berdasarkan radius atau tidak adanya laporan. Jangan pernah menganggap warga tidak melapor atau GPS mati berarti aman.",
  "ATURAN EVAKUASI & POSKO: Dilarang mengeluarkan instruksi evakuasi otonom atau menyebut posko terverifikasi apabila pada DYNAMIC_KNOWLEDGE tidak terdapat posko dengan verificationStatus='verified' dan officialRouteVerified=true. Kandidat dengan verificationStatus='candidate_unverified' wajib ditandai perlu verifikasi petugas.",
  "ATURAN DRAFT SMS: Tulis dalam Bahasa Indonesia resmi yang singkat, jelas, menyebut tindakan spesifik, wilayah target, dan sumber (MAGMA Indonesia / Petugas CUAK). Utamakan 1 segmen SMS (<= 160 karakter) jika informasi penting tetap utuh, dan tidak pernah melebihi 459 karakter. Jika dataSourceMode='simulation', awali pesan dengan '[SIMULASI CUAK] '. Dilarang keras memasukkan placeholder seperti {...}, [...], <...>, ___, XXX, serta dilarang memasukkan koordinat GPS angka desimal.",
  "PRIVASI: Tidak ada data pribadi warga (nama, nomor telepon, koordinat individu) dalam konteks, dan jangan pernah menghasilkan nomor telepon atau koordinat.",
].join("\n\n");

const ISO_TIMESTAMP_RE =
  /\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?/g;
const PHONE_PATTERN_RE = /(?:^|[^\d])(?:\+62|62|08)[\d\s\-*().]{6,}\d/;
const MASKED_ASTERISK_RE = /\*{3,}/;
const COORD_DECIMAL_RE = /-?\d{1,3}\.\d{3,}/;
const SAFE_RADIUS_SCALAR_RE =
  /"(?:radiusKm|recommendedRadiusKm)"\s*:\s*\d+(?:\.\d+)?/g;
const FAMILY_CODE_RE = /\bFC-[A-Z0-9-]+\b/i;

export function assertNoPiiInString(serializedPrompt: string): void {
  const withoutIsoTimestamps = serializedPrompt.replace(ISO_TIMESTAMP_RE, " ");

  if (
    PHONE_PATTERN_RE.test(withoutIsoTimestamps) ||
    MASKED_ASTERISK_RE.test(withoutIsoTimestamps)
  ) {
    throw new PiiLeakDetectedError(
      "Terdeteksi pola nomor telepon atau nomor tersamar pada payload AI."
    );
  }
  const withoutSafeScalars = withoutIsoTimestamps.replace(
    SAFE_RADIUS_SCALAR_RE,
    '"radiusKm":0'
  );
  if (COORD_DECIMAL_RE.test(withoutSafeScalars)) {
    throw new PiiLeakDetectedError(
      "Terdeteksi pola koordinat desimal GPS pada payload AI."
    );
  }
  if (FAMILY_CODE_RE.test(withoutIsoTimestamps)) {
    throw new PiiLeakDetectedError("Terdeteksi kode keluarga pada payload AI.");
  }

  const lowerPrompt = serializedPrompt.toLowerCase();
  for (const member of SIMULATED_MEMBERS) {
    if (lowerPrompt.includes(member.displayName.toLowerCase())) {
      throw new PiiLeakDetectedError(
        "Terdeteksi nama anggota warga pada payload AI."
      );
    }
  }
  for (const circle of SIMULATED_FAMILY_CIRCLES) {
    if (lowerPrompt.includes(circle.code.toLowerCase())) {
      throw new PiiLeakDetectedError(
        "Terdeteksi kode lingkaran keluarga pada payload AI."
      );
    }
  }
}

export interface TemplateReadinessResult {
  ready: boolean;
  missingFields: string[];
  message: string;
}

export function checkTemplateDataReadiness(
  knowledge: PiiSafeDynamicKnowledge,
  category: BroadcastCategory
): TemplateReadinessResult {
  const missingFields: string[] = [];

  if (
    knowledge.telemetryUnavailable ||
    knowledge.aggregateStats.totalUniqueUsers === 0
  ) {
    missingFields.push(
      "Data telemetri dan cakupan warga aktif pada wilayah terpilih belum tersedia."
    );
  }

  if (
    category === "hazard_info" &&
    (!knowledge.magmaAvailable || knowledge.magmaHazards.length === 0)
  ) {
    missingFields.push(
      "Layer data bahaya MAGMA Indonesia pada wilayah ini tidak tersedia."
    );
  }

  if (category === "evacuation_instruction") {
    if (!knowledge.magmaAvailable || knowledge.magmaHazards.length === 0) {
      missingFields.push(
        "Data bahaya MAGMA Indonesia belum tersedia untuk mendasari instruksi evakuasi."
      );
    }
    const hasVerifiedPoskoAndRoute = knowledge.poskoList.some(
      (posko) =>
        posko.verificationStatus === "verified" &&
        posko.officialRouteVerified &&
        posko.officialRouteLabel !== null
    );
    if (!hasVerifiedPoskoAndRoute) {
      missingFields.push(
        "Data posko terverifikasi dan jalur evakuasi resmi terverifikasi belum tersedia untuk wilayah ini."
      );
    }
  }

  if (category === "post_change") {
    const hasVerifiedPosko = knowledge.poskoList.some(
      (posko) => posko.verificationStatus === "verified"
    );
    if (!hasVerifiedPosko) {
      missingFields.push(
        "Belum ada posko terverifikasi untuk menerbitkan perubahan posko pada wilayah ini."
      );
    }
  }

  if (missingFields.length > 0) {
    return {
      ready: false,
      missingFields,
      message: `Draft AI untuk kategori ini diblokir karena data wajib belum lengkap: ${missingFields.join(" ")}`,
    };
  }

  return {
    ready: true,
    missingFields: [],
    message: "Data konteks memenuhi syarat untuk pembuatan draft AI.",
  };
}

function resolveRegionLabel(input: RegionContextInput): string {
  const allowedRegions = SIMULATED_REGIONS.filter((region) =>
    input.allowedKabupatenIds.includes(region.id)
  );
  if (input.kabupatenId === "all") {
    const names = allowedRegions.map((r) => r.name).join(", ");
    return names ? `Semua Wilayah Izin (${names})` : "Wilayah Izin";
  }
  const kab = allowedRegions.find((r) => r.id === input.kabupatenId);
  if (!kab) return "Wilayah Di Luar Izin";
  if (input.kecamatanId === "all") {
    return `${kab.name} (Semua Kecamatan)`;
  }
  const kec = kab.kecamatan.find((k) => k.id === input.kecamatanId);
  return `${kab.name}, ${kec?.name ?? "Kecamatan"}`;
}

function resolveKabupatenName(kabupatenId: string): string {
  return SIMULATED_REGIONS.find((r) => r.id === kabupatenId)?.name ?? kabupatenId;
}

function resolveKecamatanName(kecamatanId: string | null): string {
  if (!kecamatanId) return "Kecamatan Tidak Diketahui";
  for (const kab of SIMULATED_REGIONS) {
    const kec = kab.kecamatan.find((k) => k.id === kecamatanId);
    if (kec) return kec.name;
  }
  return kecamatanId;
}

export class SimulationDataAdapter implements DataContextAdapter {
  readonly mode = "mock" as const;

  async getRegionSnapshot(
    input: RegionContextInput
  ): Promise<PiiSafeDynamicKnowledge> {
    const filter: RegionFilterState = {
      kabupatenId: input.kabupatenId,
      kecamatanId: input.kecamatanId,
      useRadiusFilter: input.useRadiusFilter,
      radiusKm: input.radiusKm,
      radiusCenterLat: input.radiusCenterLat,
      radiusCenterLng: input.radiusCenterLng,
    };

    const isTelemetryFault =
      input.faultMode === "error" ||
      input.faultMode === "loading" ||
      input.faultMode === "empty";

    const filteredMembers = isTelemetryFault
      ? []
      : SIMULATED_MEMBERS.filter((member) =>
          matchesRegionFilter(member, filter, input.allowedKabupatenIds)
        );
    const uniqueMembers = getUniqueMembers(filteredMembers);

    const totalFamiliesInScope = isTelemetryFault
      ? 0
      : SIMULATED_FAMILY_CIRCLES.filter((circle) =>
          circle.memberIds.some((memberId) => {
            const member = SIMULATED_MEMBERS.find((m) => m.id === memberId);
            return member
              ? matchesRegionFilter(member, filter, input.allowedKabupatenIds)
              : false;
          })
        ).length;

    let latestCheckInAt: string | null = null;
    const breakdownMap = new Map<
      string,
      PiiSafeDynamicKnowledge["kecamatanBreakdown"][number]
    >();

    for (const member of uniqueMembers) {
      if (
        member.checkInAt &&
        (!latestCheckInAt || member.checkInAt > latestCheckInAt)
      ) {
        latestCheckInAt = member.checkInAt;
      }

      const kecName = resolveKecamatanName(member.location.kecamatanId);
      const entry = breakdownMap.get(kecName) ?? {
        kecamatanName: kecName,
        totalUsers: 0,
        sosCount: 0,
        unconfirmedCount: 0,
        safeCount: 0,
        staleGpsCount: 0,
        exposedCount: 0,
      };
      entry.totalUsers += 1;
      if (member.safetyStatus === "sos") entry.sosCount += 1;
      if (member.safetyStatus === "unconfirmed") entry.unconfirmedCount += 1;
      if (member.safetyStatus === "safe") entry.safeCount += 1;
      if (member.location.freshness !== "current") entry.staleGpsCount += 1;
      if (member.geoRisk === "exposed") entry.exposedCount += 1;
      breakdownMap.set(kecName, entry);
    }

    const magmaAvailable =
      input.faultMode !== "magma_down" &&
      input.faultMode !== "error" &&
      input.faultMode !== "loading";

    const magmaHazards = !magmaAvailable
      ? []
      : SIMULATED_MAGMA_HAZARDS.filter(
          (hazard) =>
            input.allowedKabupatenIds.includes(hazard.kabupatenId) &&
            (input.kabupatenId === "all" ||
              hazard.kabupatenId === input.kabupatenId)
        ).map((hazard) => ({
          title: hazard.title,
          type: hazard.type,
          alertLevel: hazard.alertLevel,
          kabupatenName: resolveKabupatenName(hazard.kabupatenId),
          recommendedRadiusKm: hazard.recommendedRadiusKm,
          summary: hazard.summary,
          sourceLabel: hazard.sourceLabel,
          updatedAt: hazard.updatedAt,
        }));

    const poskoList = SIMULATED_POSKO.filter(
      (posko) =>
        input.allowedKabupatenIds.includes(posko.kabupatenId) &&
        (input.kabupatenId === "all" ||
          posko.kabupatenId === input.kabupatenId) &&
        (input.kecamatanId === "all" || posko.kecamatanId === input.kecamatanId)
    ).map((posko) => ({
      name: posko.name,
      kecamatanName: resolveKecamatanName(posko.kecamatanId),
      capacityTotal: posko.capacityTotal,
      capacityAvailable: posko.capacityAvailable,
      accessStatus: posko.accessStatus,
      officialRouteLabel: posko.officialRouteLabel,
      officialRouteVerified: posko.officialRouteVerified,
      verificationStatus: posko.verificationStatus,
      sourceLabel: posko.sourceLabel,
      updatedAt: posko.updatedAt,
    }));

    const snapshot: PiiSafeDynamicKnowledge = {
      dataSourceMode: "simulation",
      regionLabel: resolveRegionLabel(input),
      radiusFilterSummary: {
        active: input.useRadiusFilter,
        radiusKm: input.useRadiusFilter ? input.radiusKm : null,
      },
      magmaAvailable,
      magmaHazards,
      aggregateStats: {
        totalUniqueUsers: uniqueMembers.length,
        totalFamiliesInScope,
        sosUsers: uniqueMembers.filter((m) => m.safetyStatus === "sos").length,
        sosWithStaleGpsCount: uniqueMembers.filter(
          (m) => m.safetyStatus === "sos" && m.location.freshness === "stale"
        ).length,
        unconfirmedUsers: uniqueMembers.filter((m) => m.safetyStatus === "unconfirmed").length,
        safeUsers: uniqueMembers.filter((m) => m.safetyStatus === "safe").length,
        currentGpsUsers: uniqueMembers.filter((m) => m.location.freshness === "current").length,
        staleGpsUsers: uniqueMembers.filter((m) => m.location.freshness === "stale").length,
        unavailableGpsUsers: uniqueMembers.filter((m) => m.location.freshness === "unavailable").length,
        exposedUsers: uniqueMembers.filter((m) => m.geoRisk === "exposed").length,
        outsideZoneUsers: uniqueMembers.filter((m) => m.geoRisk === "outside_mapped_zone").length,
        unknownRiskUsers: uniqueMembers.filter((m) => m.geoRisk === "unknown").length,
        latestCheckInAt,
      },
      kecamatanBreakdown: Array.from(breakdownMap.values()),
      poskoList,
      telemetryUnavailable: isTelemetryFault || uniqueMembers.length === 0,
    };

    return piiSafeDynamicKnowledgeSchema.parse(snapshot);
  }
}

export class BackendDataAdapter implements DataContextAdapter {
  readonly mode = "live" as const;

  async getRegionSnapshot(): Promise<PiiSafeDynamicKnowledge> {
    const backendUrl = process.env.BACKEND_API_URL?.trim();
    if (!backendUrl) {
      throw new BackendUnavailableError(
        "BACKEND_API_URL belum dikonfigurasi untuk mode data live."
      );
    }
    throw new BackendUnavailableError(
      "Integrasi endpoint agregat backend bersama belum tersedia; gunakan AI_DATA_MODE=mock."
    );
  }
}

export function getDataContextAdapter(): DataContextAdapter {
  const mode = process.env.AI_DATA_MODE?.trim().toLowerCase();
  return mode === "live"
    ? new BackendDataAdapter()
    : new SimulationDataAdapter();
}
