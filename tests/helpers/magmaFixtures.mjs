// Authentic sample fixtures derived from MAGMA - OPEN API v2 (Public).postman_collection.json

export const POSTMAN_VOLCANO_LIST = [
  {
    ga_code: "AGU",
    smithsonian_id: 264020,
    ga_nama_gapi: "Agung",
    ga_kab_gapi: "Karangasem",
    ga_prov_gapi: "Bali",
    ga_koter_gapi: "Karangasem",
    ga_elev_gapi: 3142,
    ga_lon_gapi: 115.508,
    ga_lat_gapi: -8.342,
    ga_status: 1,
    has_vona: false,
    url: "https://vsi.esdm.go.id/data/api/v2/volcano/var/AGU",
    since: { date: "2026-07-14", timezone_type: 8, timezone: "Asia/Makassar" },
  },
  {
    ga_code: "DIE",
    smithsonian_id: 263200,
    ga_nama_gapi: "Dieng",
    ga_kab_gapi: null,
    ga_prov_gapi: "Jawa Tengah",
    ga_koter_gapi: null,
    ga_elev_gapi: 2565,
    ga_lon_gapi: 109.92,
    ga_lat_gapi: -7.2,
    ga_status: 1,
    has_vona: false,
    url: "https://vsi.esdm.go.id/data/api/v2/volcano/var/DIE",
    since: { date: "2026-07-14", timezone_type: 7, timezone: "Asia/Jakarta" },
  },
  {
    ga_code: "KRA",
    smithsonian_id: 262000,
    ga_nama_gapi: "Anak Krakatau",
    ga_kab_gapi: "KABUPATEN LAMPUNG SELATAN",
    ga_prov_gapi: "Lampung",
    ga_koter_gapi: "KABUPATEN LAMPUNG SELATAN",
    ga_elev_gapi: 157,
    ga_lon_gapi: 105.423,
    ga_lat_gapi: -6.102,
    ga_status: 3,
    has_vona: true,
    url: "https://vsi.esdm.go.id/data/api/v2/volcano/var/KRA",
    since: { date: "2026-07-15", timezone_type: 7, timezone: "Asia/Jakarta" },
  },
  {
    ga_code: "MER",
    smithsonian_id: 263250,
    ga_nama_gapi: "Merapi",
    ga_kab_gapi: "Boyolali",
    ga_prov_gapi: "Daerah Istimewa Yogyakarta dan Jawa Tengah",
    ga_koter_gapi: "Boyolali",
    ga_elev_gapi: 2968,
    ga_lon_gapi: 110.442,
    ga_lat_gapi: -7.542,
    ga_status: 3,
    has_vona: false,
    url: "https://vsi.esdm.go.id/data/api/v2/volcano/var/MER",
    since: { date: "2026-07-15", timezone_type: 7, timezone: "Asia/Jakarta" },
  },
  {
    ga_code: "SMR",
    smithsonian_id: 263300,
    ga_nama_gapi: "Semeru",
    ga_kab_gapi: "Malang, Lumajang, Probolinggo, Pasuruan",
    ga_prov_gapi: "Jawa Timur",
    ga_koter_gapi: "Malang, Lumajang, Probolinggo, Pasuruan",
    ga_elev_gapi: 3676,
    ga_lon_gapi: 112.92,
    ga_lat_gapi: -8.108,
    ga_status: 4,
    has_vona: true,
    url: "https://vsi.esdm.go.id/data/api/v2/volcano/var/SMR",
    since: { date: "2026-07-15", timezone_type: 7, timezone: "Asia/Jakarta" },
  },
];

export const POSTMAN_STATUS_DATE = {
  url: "https://vsi.esdm.go.id",
  latest: [
    { level: 1, status: "Level I (Normal)", jumlah: 43, daftar_gunungapi: [{ name: "Agung", date: "2026-07-14" }] },
    { level: 2, status: "Level II (Waspada)", jumlah: 22, daftar_gunungapi: [{ name: "Bromo", date: "2026-07-14" }] },
    { level: 3, status: "Level III (Siaga)", jumlah: 4, daftar_gunungapi: [{ name: "Merapi", date: "2026-07-15" }, { name: "Semeru", date: "2026-07-15" }] },
    { level: 4, status: "Level IV (Awas)", jumlah: 0, daftar_gunungapi: [] },
  ],
};

export const POSTMAN_GUNUNG_API_DASHBOARD = {
  url: "",
  latest: [
    { level: 1, status: "Level I (Normal)", jumlah: 42, daftar_gunungapi: ["Agung", "Ambang"] },
    { level: 2, status: "Level II (Waspada)", jumlah: 25, daftar_gunungapi: ["Anak Krakatau", "Bromo"] },
    { level: 3, status: "Level III (Siaga)", jumlah: 2, daftar_gunungapi: ["Merapi", "Semeru"] },
    { level: 4, status: "Level IV (Awas)", jumlah: 0, daftar_gunungapi: [] },
  ],
};

export const POSTMAN_EARTHQUAKE_ITEM = {
  id: "dde1fb70-ba18-4ba7-922d-b8db3a354221",
  judul: "ANALISIS GEOLOGI KEJADIAN GEMPA BUMI DI 136 KM BARATDAYA GUNUNGKIDUL-DIY TANGGAL 27 Oktober 2026",
  deskripsi:
    '<p style="text-align: justify;">Pada Hari Selasa, tanggal 27 Oktober 2026, pukul 21:43:13 WIB telah terjadi gempa bumi di baratdaya Gunung Kidul. Koordinat 9,47&deg;LS &ndash; 110,33&deg;BT, magnitudo M 5,4.&nbsp;</p><script>alert(1)</script>',
  rekomendasi:
    '<ol><li style="text-align: justify;">Masyarakat diimbau untuk tetap tenang.</li><li style="text-align: justify;">Periksa kondisi bangunan &amp; patuhi rambu evakuasi.</li></ol>',
  date: "2026-10-27 21:43:13",
  local_datetime: "2026-10-27 21:43:13",
  time_zone: "WIB",
  magnitude: 5.4,
  kedalaman: 10.0,
  latitude: -9.2,
  longitude: 110.39,
  lokasi: "GUNUNGKIDUL-DIY",
  kota_terdekat: "136 km BaratDaya GUNUNGKIDUL-DIY",
  zone: "WIB",
  intensitas: "III MMI",
  berpotensi_tsunami: true,
  url: "https://vsi.esdm.go.id/data/api/v2/earthquake-tsunami/dde1fb70-ba18-4ba7-922d-b8db3a354221",
  thumbnail: null,
  share: {
    url: "https://magma.esdm.go.id/earthquake/event-study/dde1fb70-ba18-4ba7-922d-b8db3a354221/detail",
    description: "ANALISIS GEOLOGI KEJADIAN GEMPA BUMI",
  },
};

export const POSTMAN_VAR_KRA = {
  data: [
    {
      gunung_api: {
        code: "KRA",
        nama: "Anak Krakatau",
        deskripsi: "Terletak di Kab/Kota KABUPATEN LAMPUNG SELATAN, Lampung",
        status: 2,
        koordinat: { latitude: -6.102, longitude: 105.423 },
        elevation: 157.0,
      },
      laporan_terakhir: {
        noticenumber: "202612042400",
        tanggal: "2026-12-04",
        dibuat_oleh: "Amri Puji Hidayatul Muslikhin",
        visual: {
          deskripsi: "Gunung api terlihat jelas hingga tertutup Kabut 0-III.",
          lainnya: "Nihil",
          foto: "https://magma.vsi.esdm.go.id/img/ga/KRA/KRA202612042400.png",
        },
        klimatologi: {
          deskripsi: "Suhu udara sekitar 26.7-32.5&deg;C. Kelembaban 70.0-86.0%.",
        },
        gempa: {
          deskripsi: [
            "1 kali gempa Low Frequency dengan amplitudo 8.0 mm dan lama gempa 11.0 detik.",
          ],
          grafik: "",
        },
        rekomendasi: "1. Tidak diperbolehkan beraktivitas dalam radius 2 km.",
      },
      url: "https://vsi.esdm.go.id/data/api/v2/volcano/var/KRA/KRA/202612042400",
      share: {
        url: "https://magma.esdm.go.id/volcano/activity-report/0b1f5d40-6740-4529-93a3-dcaa2a040ced/detail",
      },
    },
  ],
};

export const POSTMAN_VEN_KRA = {
  data: [
    {
      id: "7a7a22c4-066a-4871-bd2d-d4239f21754e",
      code_ga: "KRA",
      nama_gunung_api: "Anak Krakatau",
      latitude: -6.102,
      longitude: 105.423,
      elevation: 157.0,
      local_date: "2026-07-11",
      local_time: "23:34",
      local_datetime: "2026-07-11 23:34:00",
      time_zone: "WIB",
      iso_datetime: "2026-07-11T16:34:00Z",
      tingkat_aktivitas: "Level III (Siaga)",
      rekomendasi: "Masyarakat tidak mendekati G. Anak Krakatau dalam radius 3 km.",
      deskripsi: {
        visual: "Telah terjadi erupsi G. Anak Krakatau pada 11 Juli 2026 pukul 23:34 WIB.",
        instrumental: "Amplitudo maksimum 45.0 mm dan durasi 20.0 detik.",
      },
      pelapor: "Rioboniek Situmorang",
      share: {
        url: "https://magma.esdm.go.id/volcano/eruption-notice/7a7a22c4-066a-4871-bd2d-d4239f21754e/detail",
      },
    },
  ],
};

export const POSTMAN_MY_LOCATION_MERAPI = {
  success: true,
  data: {
    provinsi: "JAWA TENGAH",
    kab_kota: "MAGELANG",
    volcano: {
      id: 254,
      object_id1: 462,
      namobj: "MERAPI",
      fcode: "MB03050240",
      lcode: "0703",
      remark: "sering terlanda aliran awan panas, aliran lava, guguran batu pijar, gas beracun, dan lontaran batu pijar",
      indga: 3,
    },
    volcano_advisory: null,
    ground_movement: {
      id: 60428,
      objectid: 107515,
      unsur: "Tinggi",
      keterangan: "Daerah yang mempunyai tingkat kerentanan tinggi untuk terkena gerakan tanah.",
      wilayah: "Jawa Tengah",
      zona: "004",
      lcode: "MB03050260",
    },
    earthquake: {
      objectid: 3,
      krbid: "204",
      kelas: "Kawasan Rawan Bencana Gempabumi Rendah",
      namobj: "Kawasan berpotensi terlanda goncangan gempabumi dengan skala intensitas antara V-VI MMI.",
      lcode: "0204",
      fcode: "MB03050120",
    },
    tsunami: null,
  },
};

export const POSTMAN_MY_LOCATION_ADVISORY = {
  success: true,
  data: {
    provinsi: "JAWA TIMUR",
    kab_kota: "LUMAJANG",
    volcano: null,
    volcano_advisory: {
      id: 991,
      objectid: 1200,
      fcode: "MB03050999",
      lcode: "0999",
      namobj: "Pemodelan Lahar Semeru",
      indga: 0,
      remark: "Pemodelan/prakiraan bahaya lahar sementara; survei deliniasi akurat masih berlangsung.",
    },
    ground_movement: null,
    earthquake: null,
    tsunami: {
      id: 12,
      unsur: "Tinggi",
      wilayah: "Lumajang Selatan",
      tahun: 2024,
    },
  },
};
