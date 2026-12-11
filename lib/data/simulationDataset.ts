import type {
  BroadcastBatchRecord,
  BroadcastCategory,
  FamilyCircleRecord,
  FamilyMemberRecord,
  KabupatenOption,
  MagmaHazardRecord,
  OperatorSession,
} from "@/types/cuak";

export const OPERATOR_PROFILES: Record<
  "operator_lumajang" | "operator_sleman" | "mobile_denied",
  OperatorSession
> = {
  operator_lumajang: {
    id: "op-sim-lmj-01",
    name: "Operator Simulasi Lumajang",
    email: "operator.lumajang@simulasi.cuak",
    agencyLabel: "Posko Simulasi PVMBG / BPBD Lumajang",
    role: "operator",
    allowedKabupatenIds: ["kab-lumajang", "kab-malang"],
    isSimulated: true,
  },
  operator_sleman: {
    id: "op-sim-slm-01",
    name: "Operator Simulasi Sleman",
    email: "operator.sleman@simulasi.cuak",
    agencyLabel: "Posko Simulasi PVMBG / BPBD Sleman",
    role: "operator",
    allowedKabupatenIds: ["kab-sleman"],
    isSimulated: true,
  },
  mobile_denied: {
    id: "usr-sim-mobile-01",
    name: "Akun Mobile Simulasi",
    email: "warga.mobile@simulasi.cuak",
    agencyLabel: "Pengguna Aplikasi Mobile (Non-Operator)",
    role: "mobile_user",
    allowedKabupatenIds: [],
    isSimulated: true,
  },
};

export const SIMULATED_REGIONS: KabupatenOption[] = [
  {
    id: "kab-lumajang", name: "Kab. Lumajang", province: "Jawa Timur",
    centerLat: -8.133, centerLng: 112.978,
    kecamatan: [
      { id: "kec-pronojiwo", name: "Kec. Pronojiwo", centerLat: -8.203, centerLng: 112.938 },
      { id: "kec-candipuro", name: "Kec. Candipuro", centerLat: -8.148, centerLng: 113.058 },
      { id: "kec-pasrujambe", name: "Kec. Pasrujambe", centerLat: -8.094, centerLng: 113.025 },
    ],
  },
  {
    id: "kab-malang", name: "Kab. Malang", province: "Jawa Timur",
    centerLat: -8.255, centerLng: 112.865,
    kecamatan: [
      { id: "kec-ampelgading", name: "Kec. Ampelgading", centerLat: -8.221, centerLng: 112.874 },
      { id: "kec-tirtoyudo", name: "Kec. Tirtoyudo", centerLat: -8.282, centerLng: 112.815 },
    ],
  },
  {
    id: "kab-sleman", name: "Kab. Sleman", province: "DI Yogyakarta",
    centerLat: -7.612, centerLng: 110.431,
    kecamatan: [
      { id: "kec-cangkringan", name: "Kec. Cangkringan", centerLat: -7.624, centerLng: 110.453 },
      { id: "kec-pakem", name: "Kec. Pakem", centerLat: -7.638, centerLng: 110.415 },
    ],
  },
];

export const SIMULATED_MAGMA_HAZARDS: MagmaHazardRecord[] = [
  {
    id: "magma-sim-semeru", type: "volcano", title: "G. Semeru (Simulasi Level III Siaga)",
    alertLevel: "siaga", kabupatenId: "kab-lumajang", latitude: -8.108, longitude: 112.922,
    recommendedRadiusKm: 8,
    summary: "Simulasi rekomendasi sektor tenggara sepanjang Besuk Kobokan sejauh 8 km (data dummy demo).",
    sourceLabel: "MAGMA Indonesia (Simulasi MVP)", updatedAt: "2026-12-10T21:10:00+07:00", isSimulated: true,
  },
  {
    id: "magma-sim-landslide-lmj", type: "landslide", title: "Potensi Gerakan Tanah Pronojiwo (Simulasi)",
    alertLevel: "waspada", kabupatenId: "kab-lumajang", latitude: -8.188, longitude: 112.952,
    recommendedRadiusKm: 3.5,
    summary: "Simulasi zona kerentanan gerakan tanah menengah hingga tinggi pada lereng perbukitan.",
    sourceLabel: "MAGMA Indonesia (Simulasi MVP)", updatedAt: "2026-12-10T20:45:00+07:00", isSimulated: true,
  },
  {
    id: "magma-sim-quake-mlg", type: "earthquake", title: "Gempa Selatan Malang M 4.8 (Simulasi)",
    alertLevel: "waspada", kabupatenId: "kab-malang", latitude: -8.295, longitude: 112.835,
    recommendedRadiusKm: 10,
    summary: "Simulasi episenter darat dangkal; tidak berpotensi tsunami berdasarkan skenario uji.",
    sourceLabel: "MAGMA / BMKG (Simulasi MVP)", updatedAt: "2026-12-10T20:55:00+07:00", isSimulated: true,
  },
  {
    id: "magma-sim-merapi", type: "volcano", title: "G. Merapi (Simulasi Level III Siaga)",
    alertLevel: "siaga", kabupatenId: "kab-sleman", latitude: -7.541, longitude: 110.446,
    recommendedRadiusKm: 7,
    summary: "Simulasi daerah potensi bahaya guguran lava dan awan panas guguran sektor selatan-barat daya.",
    sourceLabel: "MAGMA Indonesia (Simulasi MVP)", updatedAt: "2026-12-10T21:05:00+07:00", isSimulated: true,
  },
];

export const SIMULATED_MEMBERS: FamilyMemberRecord[] = [
  {
    id: "mem-01", userId: "usr-01", displayName: "Peserta Simulasi S-01 (Kepala Keluarga)",
    maskedPhone: "+62 812-****-0101", hasSmsConsent: true, safetyStatus: "sos",
    checkInNote: "Jalan akses dusun tertutup material abu, perlu evakuasi 2 lansia.",
    checkInAt: "2026-12-10T20:15:00+07:00", geoRisk: "exposed",
    exposedHazardTitle: "G. Semeru (Simulasi Level III Siaga)",
    location: {
      latitude: -8.176, longitude: 112.948, accuracyMeters: 25,
      recordedAt: "2026-12-10T20:12:00+07:00", freshness: "stale",
      kabupatenId: "kab-lumajang", kecamatanId: "kec-pronojiwo",
      locationLabel: "Dusun Simulasi 01, Kec. Pronojiwo",
    },
    isSimulated: true,
  },
  {
    id: "mem-02", userId: "usr-02", displayName: "Peserta Simulasi S-02 (Anggota)",
    maskedPhone: "+62 813-****-0102", hasSmsConsent: true, safetyStatus: "safe",
    checkInNote: "Sudah tiba di pos ronda bersama keluarga inti, namun masih dekat alur lahar.",
    checkInAt: "2026-12-10T21:18:00+07:00", geoRisk: "exposed",
    exposedHazardTitle: "G. Semeru (Simulasi Level III Siaga)",
    location: {
      latitude: -8.152, longitude: 112.976, accuracyMeters: 15,
      recordedAt: "2026-12-10T21:19:00+07:00", freshness: "current",
      kabupatenId: "kab-lumajang", kecamatanId: "kec-pronojiwo",
      locationLabel: "Dusun Simulasi 02, Kec. Pronojiwo",
    },
    isSimulated: true,
  },
  {
    id: "mem-03", userId: "usr-03", displayName: "Peserta Simulasi S-03 (Multi-Grup)",
    maskedPhone: "+62 815-****-0103", hasSmsConsent: true, safetyStatus: "unconfirmed",
    checkInNote: null, checkInAt: null, geoRisk: "exposed",
    exposedHazardTitle: "Potensi Gerakan Tanah Pronojiwo (Simulasi)",
    location: {
      latitude: -8.198, longitude: 112.939, accuracyMeters: 40,
      recordedAt: "2026-12-10T21:14:00+07:00", freshness: "current",
      kabupatenId: "kab-lumajang", kecamatanId: "kec-pronojiwo",
      locationLabel: "Dusun Simulasi 03, Kec. Pronojiwo",
    },
    isSimulated: true,
  },
  {
    id: "mem-04", userId: "usr-04", displayName: "Peserta Simulasi S-04 (Nomor Berbagi)",
    maskedPhone: "+62 815-****-0103", hasSmsConsent: true, safetyStatus: "safe",
    checkInNote: "Aman di rumah kerabat, berbagi ponsel dengan S-03 untuk uji deduplikasi SMS.",
    checkInAt: "2026-12-10T21:16:00+07:00", geoRisk: "outside_mapped_zone",
    exposedHazardTitle: null,
    location: {
      latitude: -8.144, longitude: 113.062, accuracyMeters: 18,
      recordedAt: "2026-12-10T21:17:00+07:00", freshness: "current",
      kabupatenId: "kab-lumajang", kecamatanId: "kec-candipuro",
      locationLabel: "Area Simulasi Candipuro Timur",
    },
    isSimulated: true,
  },
  {
    id: "mem-05", userId: "usr-05", displayName: "Peserta Simulasi S-05 (Tanpa Nomor HP)",
    maskedPhone: null, hasSmsConsent: false, safetyStatus: "unconfirmed",
    checkInNote: null, checkInAt: null, geoRisk: "unknown", exposedHazardTitle: null,
    location: {
      latitude: -8.155, longitude: 113.048, accuracyMeters: 65,
      recordedAt: "2026-12-10T20:20:00+07:00", freshness: "stale",
      kabupatenId: "kab-lumajang", kecamatanId: "kec-candipuro",
      locationLabel: "Area Simulasi Candipuro Barat",
    },
    isSimulated: true,
  },
  {
    id: "mem-06", userId: "usr-06", displayName: "Peserta Simulasi S-06 (GPS Mati/Izin Dicabut)",
    maskedPhone: "+62 817-****-0106", hasSmsConsent: true, safetyStatus: "unconfirmed",
    checkInNote: "Terakhir aktif sebelum sinyal seluler melemah.",
    checkInAt: "2026-12-10T18:30:00+07:00", geoRisk: "unknown", exposedHazardTitle: null,
    location: {
      latitude: null, longitude: null, accuracyMeters: null,
      recordedAt: null, freshness: "unavailable",
      kabupatenId: "kab-lumajang", kecamatanId: "kec-pasrujambe",
      locationLabel: "Lokasi GPS tidak tersedia (Kec. Pasrujambe)",
    },
    isSimulated: true,
  },
  {
    id: "mem-07", userId: "usr-07", displayName: "Peserta Simulasi S-07 (Aman)",
    maskedPhone: "+62 818-****-0107", hasSmsConsent: true, safetyStatus: "safe",
    checkInNote: "Seluruh anggota rumah tangga aman di titik kumpul balai desa.",
    checkInAt: "2026-12-10T21:12:00+07:00", geoRisk: "outside_mapped_zone",
    exposedHazardTitle: null,
    location: {
      latitude: -8.096, longitude: 113.031, accuracyMeters: 12,
      recordedAt: "2026-12-10T21:15:00+07:00", freshness: "current",
      kabupatenId: "kab-lumajang", kecamatanId: "kec-pasrujambe",
      locationLabel: "Balai Simulasi Pasrujambe",
    },
    isSimulated: true,
  },
  {
    id: "mem-08", userId: "usr-08", displayName: "Peserta Simulasi S-08 (SOS Malang)",
    maskedPhone: "+62 819-****-0108", hasSmsConsent: true, safetyStatus: "sos",
    checkInNote: "Retakan dinding pascagempa di rumah, butuh pengecekan relawan.",
    checkInAt: "2026-12-10T21:11:00+07:00", geoRisk: "exposed",
    exposedHazardTitle: "Gempa Selatan Malang M 4.8 (Simulasi)",
    location: {
      latitude: -8.228, longitude: 112.878, accuracyMeters: 20,
      recordedAt: "2026-12-10T21:15:00+07:00", freshness: "current",
      kabupatenId: "kab-malang", kecamatanId: "kec-ampelgading",
      locationLabel: "Area Simulasi Ampelgading",
    },
    isSimulated: true,
  },
  {
    id: "mem-09", userId: "usr-09", displayName: "Peserta Simulasi S-09 (Aman Malang)",
    maskedPhone: "+62 821-****-0109", hasSmsConsent: true, safetyStatus: "safe",
    checkInNote: "Berada di halaman terbuka, kondisi aman.",
    checkInAt: "2026-12-10T21:10:00+07:00", geoRisk: "outside_mapped_zone",
    exposedHazardTitle: null,
    location: {
      latitude: -8.278, longitude: 112.819, accuracyMeters: 16,
      recordedAt: "2026-12-10T21:14:00+07:00", freshness: "current",
      kabupatenId: "kab-malang", kecamatanId: "kec-tirtoyudo",
      locationLabel: "Area Simulasi Tirtoyudo",
    },
    isSimulated: true,
  },
  {
    id: "mem-10", userId: "usr-10", displayName: "Peserta Simulasi S-10 (Sleman - Luar Izin Lumajang)",
    maskedPhone: "+62 822-****-0110", hasSmsConsent: true, safetyStatus: "unconfirmed",
    checkInNote: null, checkInAt: null, geoRisk: "exposed",
    exposedHazardTitle: "G. Merapi (Simulasi Level III Siaga)",
    location: {
      latitude: -7.624, longitude: 110.451, accuracyMeters: 18,
      recordedAt: "2026-12-10T21:08:00+07:00", freshness: "current",
      kabupatenId: "kab-sleman", kecamatanId: "kec-cangkringan",
      locationLabel: "Area Simulasi Cangkringan, Sleman",
    },
    isSimulated: true,
  },
  {
    id: "mem-11", userId: "usr-11", displayName: "Peserta Simulasi S-11 (Sleman Aman)",
    maskedPhone: "+62 823-****-0111", hasSmsConsent: true, safetyStatus: "safe",
    checkInNote: "Sudah berada di barak pengungsian sementara (simulasi).",
    checkInAt: "2026-12-10T21:15:00+07:00", geoRisk: "outside_mapped_zone",
    exposedHazardTitle: null,
    location: {
      latitude: -7.641, longitude: 110.419, accuracyMeters: 10,
      recordedAt: "2026-12-10T21:18:00+07:00", freshness: "current",
      kabupatenId: "kab-sleman", kecamatanId: "kec-pakem",
      locationLabel: "Area Simulasi Pakem, Sleman",
    },
    isSimulated: true,
  },
];

export const SIMULATED_FAMILY_CIRCLES: FamilyCircleRecord[] = [
  {
    id: "fc-sim-01", code: "FC-LMJ-01", name: "Keluarga Simulasi Pronojiwo 01",
    homeKecamatanName: "Kec. Pronojiwo", memberIds: ["mem-01", "mem-02", "mem-03"],
    hasOutOfScopeMembers: false, outOfScopeCount: 0,
    lastUpdatedAt: "2026-12-10T21:19:00+07:00", isSimulated: true,
  },
  {
    id: "fc-sim-02", code: "FC-LMJ-02", name: "Keluarga Simulasi Candipuro 02",
    homeKecamatanName: "Kec. Candipuro", memberIds: ["mem-03", "mem-04", "mem-05"],
    hasOutOfScopeMembers: false, outOfScopeCount: 0,
    lastUpdatedAt: "2026-12-10T21:17:00+07:00", isSimulated: true,
  },
  {
    id: "fc-sim-03", code: "FC-LMJ-03", name: "Keluarga Simulasi Pasrujambe 03 (Lintas Wilayah)",
    homeKecamatanName: "Kec. Pasrujambe", memberIds: ["mem-06", "mem-07", "mem-10"],
    hasOutOfScopeMembers: true, outOfScopeCount: 1,
    lastUpdatedAt: "2026-12-10T21:15:00+07:00", isSimulated: true,
  },
  {
    id: "fc-sim-04", code: "FC-MLG-04", name: "Keluarga Simulasi Malang Selatan 04",
    homeKecamatanName: "Kec. Ampelgading", memberIds: ["mem-08", "mem-09"],
    hasOutOfScopeMembers: false, outOfScopeCount: 0,
    lastUpdatedAt: "2026-12-10T21:15:00+07:00", isSimulated: true,
  },
  {
    id: "fc-sim-05", code: "FC-SLM-05", name: "Keluarga Simulasi Lereng Merapi 05",
    homeKecamatanName: "Kec. Cangkringan", memberIds: ["mem-10", "mem-11"],
    hasOutOfScopeMembers: false, outOfScopeCount: 0,
    lastUpdatedAt: "2026-12-10T21:18:00+07:00", isSimulated: true,
  },
];

export const BROADCAST_TEMPLATES: Record<
  BroadcastCategory,
  { label: string; defaultTitle: string; body: string }
> = {
  hazard_info: {
    label: "Informasi Bahaya",
    defaultTitle: "Pembaruan Status Bahaya Wilayah",
    body: "[SIMULASI CUAK] Informasi resmi: aktivitas geologi di sekitar wilayah Anda meningkat. Tetap pantau arahan petugas dan perbarui status di aplikasi CUAK.",
  },
  checkin_request: {
    label: "Permintaan Check-in",
    defaultTitle: "Permintaan Konfirmasi Kondisi Warga",
    body: "[SIMULASI CUAK] Mohon segera konfirmasi kondisi keselamatan Anda melalui aplikasi Find My CUAK atau balas status ke keluarga terdekat.",
  },
  evacuation_instruction: {
    label: "Instruksi Evakuasi Terverifikasi",
    defaultTitle: "Arahan Evakuasi Jalur Resmi",
    body: "[SIMULASI CUAK] Warga di zona terdampak dimohon menuju titik kumpul resmi kecamatan mengikuti arahan petugas lapangan.",
  },
  post_change: {
    label: "Perubahan Posko",
    defaultTitle: "Pembaruan Lokasi Posko Pengungsian",
    body: "[SIMULASI CUAK] Informasi lokasi posko diperbarui: layanan logistik dan pendataan dipusatkan di Balai Kecamatan terdekat.",
  },
};

export const INITIAL_BROADCAST_BATCHES: BroadcastBatchRecord[] = [
  {
    id: "BATCH-SIM-002", createdAt: "2026-12-10T20:40:00+07:00",
    operatorName: "Operator Simulasi Lumajang",
    regionLabel: "Kab. Lumajang (Kec. Pronojiwo & Candipuro)",
    internalTitle: "Permintaan Check-in Dampak Abu Vulkanik",
    category: "checkin_request",
    messageBody: "[SIMULASI CUAK] Mohon warga di sekitar Kec. Pronojiwo segera memperbarui status keselamatan di Find My CUAK.",
    targetCount: 3,
    summary: { accepted: 0, sent: 1, delivered: 1, failed: 1, unknown: 0 },
    recipients: [
      { recipientId: "usr-02", displayName: "Peserta Simulasi S-02", maskedPhone: "+62 813-****-0102", freshness: "current", state: "delivered" },
      { recipientId: "usr-03", displayName: "Peserta Simulasi S-03", maskedPhone: "+62 815-****-0103", freshness: "current", state: "sent", reason: "Diteruskan gateway httpSMS, menunggu laporan operator seluler." },
      { recipientId: "usr-07", displayName: "Peserta Simulasi S-07", maskedPhone: "+62 818-****-0107", freshness: "current", state: "failed", reason: "Sinyal HP gateway terputus sementara saat antrean akhir." },
    ],
    gatewayMode: "simulation", isSimulated: true,
  },
  {
    id: "BATCH-SIM-001", createdAt: "2026-12-10T19:15:00+07:00",
    operatorName: "Operator Simulasi Lumajang",
    regionLabel: "Kab. Lumajang (Semua Kecamatan)",
    internalTitle: "Peringatan Kesiapsiagaan Awal",
    category: "hazard_info",
    messageBody: "[SIMULASI CUAK] Informasi kesiapsiagaan: hindari alur sungai berhulu di lereng gunung dan ikuti pembaruan MAGMA Indonesia.",
    targetCount: 2,
    summary: { accepted: 1, sent: 0, delivered: 1, failed: 0, unknown: 0 },
    recipients: [
      { recipientId: "usr-02", displayName: "Peserta Simulasi S-02", maskedPhone: "+62 813-****-0102", freshness: "current", state: "delivered" },
      { recipientId: "usr-04", displayName: "Peserta Simulasi S-04", maskedPhone: "+62 815-****-0103", freshness: "current", state: "accepted", reason: "Diterima antrean gateway httpSMS (belum bukti tiba)." },
    ],
    gatewayMode: "simulation", isSimulated: true,
  },
];
