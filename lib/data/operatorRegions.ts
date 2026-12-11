import type { KabupatenOption } from "@/types/cuak";

export const OPERATIONAL_REGIONS: KabupatenOption[] = [
  {
    id: "kab-lumajang",
    name: "Kab. Lumajang",
    province: "Jawa Timur",
    centerLat: -8.133,
    centerLng: 112.978,
    kecamatan: [
      {
        id: "kec-pronojiwo",
        name: "Kec. Pronojiwo",
        centerLat: -8.203,
        centerLng: 112.938,
      },
      {
        id: "kec-candipuro",
        name: "Kec. Candipuro",
        centerLat: -8.148,
        centerLng: 113.058,
      },
      {
        id: "kec-pasrujambe",
        name: "Kec. Pasrujambe",
        centerLat: -8.094,
        centerLng: 113.025,
      },
    ],
  },
  {
    id: "kab-malang",
    name: "Kab. Malang",
    province: "Jawa Timur",
    centerLat: -8.255,
    centerLng: 112.865,
    kecamatan: [
      {
        id: "kec-ampelgading",
        name: "Kec. Ampelgading",
        centerLat: -8.221,
        centerLng: 112.874,
      },
      {
        id: "kec-tirtoyudo",
        name: "Kec. Tirtoyudo",
        centerLat: -8.282,
        centerLng: 112.815,
      },
    ],
  },
  {
    id: "kab-sleman",
    name: "Kab. Sleman",
    province: "DI Yogyakarta",
    centerLat: -7.612,
    centerLng: 110.431,
    kecamatan: [
      {
        id: "kec-cangkringan",
        name: "Kec. Cangkringan",
        centerLat: -7.624,
        centerLng: 110.453,
      },
      {
        id: "kec-pakem",
        name: "Kec. Pakem",
        centerLat: -7.638,
        centerLng: 110.415,
      },
    ],
  },
];
