# PRD: CUAK Command Center (Web)

**Cek, Update, Amankan Keluarga — Monitoring dan Respons Kebencanaan Berbasis Wilayah**

| Atribut | Nilai |
|---|---|
| Versi | 1.1 — Draft fitur & MVP |
| Tanggal | 10 Desember 2026 |
| Platform | Web desktop-first |
| Pengguna | Operator berwenang MAGMA/PVMBG/BMKG |
| Sumber data geohazard | MAGMA Indonesia |
| Data keluarga & lokasi | Aplikasi Find My CUAK Mobile (backend bersama) |
| Kanal broadcast | SMS melalui gateway httpSMS |
| AI (fase lanjutan) | Gemini, opsional setelah MVP |
| Deadline MVP | 2 hari; tanpa ketergantungan AI |
| Dokumen acuan | PRD Find My CUAK Mobile v1.0 |
| Panduan teknis | `AGENTS.md` dan `.agents/docs/*` (stack, arsitektur, keamanan, styling) |

> Kontrak API backend, MAGMA, dan httpSMS belum tersedia. PRD ini hanya menjelaskan fitur dan perilaku produk; detail integrasi ditambahkan setelah kontrak disepakati.

## 1. Ringkasan produk

CUAK Command Center merupakan dashboard operasional untuk memantau keselamatan masyarakat pengguna Find My CUAK berdasarkan wilayah geografis. Mobile menjawab pertanyaan keluarga mengenai keselamatan anggotanya; web membantu operator menjawab: berapa keluarga dan anggota berada di wilayah terdampak, siapa yang sudah mengonfirmasi keselamatan, siapa yang belum diketahui kondisinya, siapa yang membutuhkan bantuan, dan bagaimana instruksi resmi dapat disampaikan kepada mereka.

Tiga pilar produk:

- **Monitor:** visualisasi lokasi terakhir dan status keselamatan dari aplikasi mobile.
- **Analyze:** analisis statistik wilayah, paparan bahaya, dan prioritas perhatian; AI menjadi pengembangan opsional setelah MVP.
- **Broadcast:** pengiriman SMS berdasarkan GPS terakhir pengguna, tanpa mewajibkan penerima membuka aplikasi atau memiliki internet.

Website bukan feed berita MAGMA, pusat penerbitan peringatan resmi baru, atau aplikasi keluarga versi desktop. Tidak ada klaim afiliasi atau persetujuan instansi pada prototipe lomba.

## 2. Latar belakang dan masalah

| Masalah | Dampak | Solusi web |
|---|---|---|
| Informasi kondisi warga tersebar dalam masing-masing grup keluarga | Operator sulit memahami kondisi agregat | Dashboard statistik per wilayah |
| Lokasi anggota keluarga dapat berbeda-beda | Domisili tidak mencerminkan paparan aktual | Filter GPS terakhir terhadap wilayah dan radius |
| Tidak ada respons check-in | Keselamatan belum diketahui | Daftar prioritas SOS, belum konfirmasi, dan data basi |
| Internet masyarakat terganggu | Push notification mungkin tidak diterima | SMS broadcast sebagai kanal alternatif jika jaringan SMS tersedia |
| Penyusunan instruksi memerlukan waktu | Komunikasi terlambat | Editor manual pada MVP; draft berbantuan AI pada fase lanjutan |

## 3. Tujuan dan non-tujuan

### 3.1 Tujuan

- G1. Operator dapat melihat jumlah keluarga, pengguna unik, dan distribusi status keselamatan untuk wilayah terpilih.
- G2. Operator dapat menelusuri wilayah → Family Circle → anggota yang berada dalam cakupan akses.
- G3. Operator dapat melihat lokasi terakhir pengguna, waktu pembaruan, serta paparan bahaya berdasarkan data MAGMA.
- G4. Operator dapat membuat dan mengirim SMS manual kepada nomor unik pengguna yang memenuhi kriteria lokasi dan izin.
- G5. Website tetap berfungsi penuh untuk monitoring dan broadcast tanpa AI.
- G6. Fase lanjutan menghasilkan ringkasan analisis dan kandidat evakuasi beserta draft SMS yang memerlukan verifikasi manusia.

### 3.2 Non-tujuan MVP

- Feed berita MAGMA, notifikasi keluarga, chat antaranggota, registrasi keluarga, atau perubahan status keselamatan dari operator.
- Registrasi operator publik, manajemen akun kompleks, multi-role UI, dispatch petugas otomatis.
- Prediksi bencana, penetapan zona bahaya oleh AI, penentuan rute evakuasi otomatis, dan pengiriman SMS otomatis oleh AI.
- Cell Broadcast ke seluruh perangkat di suatu BTS; cakupan hanya pengguna CUAK terdaftar yang memenuhi kriteria.
- Polygon bebas, update real-time wajib, laporan PDF, dan analisis historis kompleks.

## 4. Persona

Persona utama: operator kebencanaan berwenang dari MAGMA/PVMBG/BMKG yang memantau kondisi warga dan menyusun komunikasi berdasarkan data resmi sesuai kewenangannya. Akun disediakan oleh tim backend; tidak ada halaman signup. Setiap operator hanya melihat wilayah dan data yang masuk cakupan izinnya. Prototipe menggunakan akun demo dan data peserta yang menyetujui pengujian.

## 5. Ruang lingkup dan prioritas

| ID | Fitur | Prioritas |
|---|---|---|
| W-00 | Login/logout dan proteksi halaman | P0 |
| W-01 | Dashboard statistik wilayah | P0 |
| W-02 | Peta MAGMA dan filter geografis | P0 |
| W-03 | Monitoring keluarga dan anggota | P0 |
| W-04 | SMS broadcast manual berbasis GPS | P0 |
| W-05 | Riwayat minimal dan status pengiriman | P0 (hasil batch); P1 (riwayat lengkap) |
| W-06 | AI risk & evacuation analysis | P2 |
| W-07 | AI SMS template generator | P2 |

P0 wajib pada demo dua hari; P1 jika waktu tersisa; P2 dikerjakan setelah P0 stabil dan tidak menjadi syarat kelulusan MVP.

## 6. Kebutuhan fungsional

### W-00. Autentikasi operator

**User story:** Sebagai operator, saya ingin masuk dengan akun resmi yang telah disediakan agar dapat mengakses dashboard secara terotorisasi.

- FR-00.1 Form email/username dan password, pesan gagal login, dan logout.
- FR-00.2 Halaman dashboard, monitoring, keluarga, dan broadcast hanya dapat diakses dengan sesi operator aktif. Akun mobile biasa dan operator di luar cakupan izin ditolak.
- FR-00.3 Sesi habis mengarahkan kembali ke login; akses tanpa izin menampilkan halaman akses ditolak.

**Acceptance criteria**
- [ ] Login valid membuka dashboard; login gagal memberi pesan tanpa membocorkan detail sensitif.
- [ ] Akses langsung URL privat tanpa sesi diarahkan ke login.
- [ ] Logout mengakhiri sesi dan membersihkan data privat yang tampil di layar.

### W-01. Overview Dashboard

**User story:** Sebagai operator, saya ingin mengetahui skala kebutuhan pemantauan suatu wilayah tanpa memeriksa setiap keluarga satu per satu.

- FR-01.1 KPI: jumlah Family Circle unik, jumlah pengguna unik, aman terkonfirmasi, SOS aktif, belum terkonfirmasi, serta indikator lokasi basi/tidak tersedia.
- FR-01.2 Distribusi status anggota dengan donut/bar chart; tabel per kecamatan berisi jumlah keluarga, anggota, aman, SOS, belum terkonfirmasi, dan data lokasi basi.
- FR-01.3 Filter wilayah global, waktu data terakhir, refresh manual, dan pembaruan otomatis berkala (usulan 30 detik) ketika halaman aktif.
- FR-01.4 Statistik dihitung di sisi backend; web hanya menyajikan hasil, bukan mengunduh seluruh data pengguna.
- FR-01.5 Pengguna yang bergabung beberapa grup dihitung sekali pada statistik anggota dan target SMS. Jumlah grup dihitung unik; satu grup dapat muncul di beberapa wilayah, sehingga subtotal wilayah tidak selalu dapat dijumlahkan.

**AC**
- [ ] KPI, chart, peta, dan tabel mengikuti filter yang sama.
- [ ] Jumlah status keselamatan yang eksklusif sama dengan jumlah anggota unik; indikator lokasi basi ditampilkan terpisah dan dapat tumpang tindih.
- [ ] Data kosong, error, dan nilai nol dibedakan; angka tidak dibuat-buat saat data gagal dimuat.

### W-02. Peta MAGMA dan filter geografis

**User story:** Sebagai operator, saya ingin memvisualisasikan lokasi masyarakat terhadap data kawasan rawan resmi untuk menentukan cakupan monitoring dan broadcast.

- FR-02.1 Layer kebencanaan bersumber dari MAGMA: gunung api, kawasan rawan, radius/sektor rekomendasi, gempa, potensi tsunami, dan gerakan tanah sejauh tersedia. Bukan feed berita.
- FR-02.2 Jangan menggambar zona rekaan sebagai data resmi. Jika MAGMA tidak menyediakan basemap atau batas administrasi, gunakan sumber lain yang disetujui dan beri label keterbatasan.
- FR-02.3 Filter MVP: kabupaten/kota → kecamatan; opsional radius dari titik yang dipilih. Radius pilihan operator merupakan area seleksi, bukan radius bahaya resmi. Bila radius dan wilayah dipakai bersamaan, gunakan irisan keduanya.
- FR-02.4 Marker/cluster pengguna menggunakan GPS terakhir yang diizinkan; tampilkan waktu, akurasi, status, dan indikator data basi. Pada zoom rendah utamakan agregat.
- FR-02.5 Keanggotaan pengguna dalam wilayah/radius ditentukan dari GPS terakhir, bukan alamat domisili.
- FR-02.6 Klik wilayah membuka ringkasan dan tautan detail keluarga; klik marker membuka detail anggota sesuai izin.
- FR-02.7 Data MAGMA mencantumkan sumber dan waktu pembaruan. Jika layer gagal dimuat, monitoring keluarga tetap dapat digunakan dengan penanda data bahaya tidak tersedia.

**AC**
- [ ] Pemilihan kecamatan memperbarui peta, statistik, dan target broadcast secara konsisten.
- [ ] Lokasi di luar batas wilayah tidak otomatis ikut target hanya karena alamat keluarga sama.
- [ ] Lokasi lama diberi label; ketiadaan hasil geohazard tidak ditampilkan sebagai aman.
- [ ] Peta skenario demo yang menggunakan data sintetis diberi label SIMULASI.

### W-03. Monitoring keluarga dan anggota

**User story:** Sebagai operator, saya ingin melihat keluarga yang belum diketahui kondisi anggotanya agar dapat menentukan prioritas tindak lanjut.

- FR-03.1 Tabel Family Circle: ID/nama grup sesuai izin, jumlah anggota dalam wilayah, jumlah anggota yang dapat dipantau, jumlah aman, SOS, belum konfirmasi, status ringkas, update terakhir.
- FR-03.2 Filter status, pencarian ID/nama yang diizinkan, pagination, urutkan SOS aktif terlebih dahulu kemudian belum terkonfirmasi.
- FR-03.3 Detail keluarga: daftar anggota, status keselamatan, waktu check-in, lokasi terakhir dan akurasi jika diizinkan, paparan geohazard, pesan check-in jika relevan, indikator di dalam/luar wilayah.
- FR-03.4 Anggota di luar wilayah akses tidak ditampilkan detailnya. Jika ada anggota yang tidak dapat dipantau, keluarga tidak boleh disebut seluruhnya aman tanpa bukti.
- FR-03.5 Status berasal dari aplikasi mobile. Operator tidak menandai seseorang aman atau menyelesaikan SOS atas nama pengguna pada MVP.

#### Aturan status

| Dimensi | Nilai | Aturan |
|---|---|---|
| Keselamatan | SOS aktif | Permintaan bantuan belum selesai; tetap SOS walaupun lokasi lama |
| Keselamatan | Aman terkonfirmasi | Check-in masih berlaku untuk konteks kejadian terkait |
| Keselamatan | Belum terkonfirmasi | Belum merespons, konfirmasi lama, atau status tidak tersedia |
| Kesegaran lokasi | Terkini / basi / tidak tersedia | Berdasarkan timestamp GPS dan batas usulan 30 menit; bukan bukti perangkat offline |
| Risiko geografis | Terpapar / di luar zona terpetakan / belum diketahui | Berdasarkan hasil geohazard resmi dan kualitas data |

Status keluarga: SOS bila ada SOS aktif; belum terkonfirmasi bila ada anggota yang statusnya belum jelas atau tidak dapat dipantau; aman terkonfirmasi hanya jika semua anggota relevan telah mengonfirmasi dan cakupan data lengkap. Status aman tidak berarti lokasi bebas bahaya.

GPS diperbarui oleh aplikasi mobile sesuai izin, mode berbagi, dan konektivitas pengguna (usulan 15 menit normal, lebih sering saat SOS). Web hanya menampilkan lokasi terakhir; tidak mengakses GPS HP pengguna secara langsung atau memaksa pembaruan.

**AC**
- [ ] SOS aktif tetap terlihat walaupun GPS basi.
- [ ] Pengguna yang aman namun berada di zona bahaya dapat memiliki kedua indikator sekaligus.
- [ ] Anggota di luar cakupan akses tidak terlihat di UI.
- [ ] Perubahan check-in dari mobile muncul setelah refresh/pembaruan otomatis dashboard.

### W-04. Geo-targeted SMS Broadcast

**User story:** Sebagai operator, saya ingin mengirim informasi dan instruksi resmi kepada pengguna CUAK di wilayah tertentu tanpa memasukkan nomor satu per satu.

- FR-04.1 Pilih kabupaten/kecamatan dan/atau radius dari peta. Dasar pemilihan adalah GPS terakhir pengguna, bukan domisili.
- FR-04.2 Preview target: pengguna unik, nomor valid unik, jumlah tanpa nomor/izin, jumlah GPS basi, jumlah lokasi tidak diketahui. Nomor ditampilkan tersamarkan.
- FR-04.3 Default target adalah GPS terkini. GPS basi dapat menjadi kelompok terpisah untuk pertimbangan operator; tidak diasumsikan masih berada di wilayah tersebut. GPS tidak diketahui tidak dapat ditarget melalui filter lokasi.
- FR-04.4 Editor manual dengan judul internal, kategori pesan, isi pesan, panjang karakter, dan estimasi segmen SMS. Template dasar tersedia tanpa AI: informasi bahaya, permintaan check-in, instruksi evakuasi terverifikasi, perubahan posko.
- FR-04.5 Review menampilkan cakupan, jumlah penerima, isi pesan, estimasi biaya bila tarif tersedia, serta konfirmasi eksplisit. Jika cakupan berubah signifikan sebelum dikirim, operator diminta melihat preview ulang.
- FR-04.6 Nomor yang sama hanya menerima satu pesan per batch. Klik ganda tidak boleh menghasilkan batch ganda.
- FR-04.7 Demo menggunakan allowlist nomor peserta yang menyetujui, pesan berawalan [SIMULASI CUAK], dan batas kecil penerima. Tidak ada broadcast publik dari akun demo.
- FR-04.8 Tidak ada pengiriman otomatis dari AI, pembaruan berkala, atau perubahan filter.

**AC**
- [ ] Operator dapat mengirim pesan manual tanpa AI.
- [ ] Dua pengguna dengan nomor sama tidak menyebabkan pengiriman ganda dalam satu batch.
- [ ] Pengguna di luar area, tanpa izin, atau nomor tidak valid dikecualikan dengan alasan.
- [ ] Tombol kirim tidak aktif jika target kosong, pesan kosong, sesi tidak sah, atau preview kedaluwarsa.
- [ ] Pengiriman aktual hanya dilakukan setelah konfirmasi operator; demo dapat memakai mode mock dan mode live terbatas.

### W-05. Status dan riwayat broadcast

- FR-05.1 Tampilkan ID batch, waktu, operator, wilayah, jumlah target, isi pesan, dan ringkasan hasil.
- FR-05.2 Bedakan queued/accepted, sent, delivered (hanya jika bukti tersedia), failed, dan unknown. Permintaan yang diterima gateway bukan bukti SMS sampai ke penerima.
- FR-05.3 P0: hasil batch terakhir. P1: halaman riwayat dengan pagination dan filter tanggal/status.
- FR-05.4 Jika gateway/HP pengirim offline, tampilkan status yang diketahui dan jangan klaim terkirim. Kirim ulang hanya untuk penerima yang gagal definitif, setelah persetujuan operator.

**AC**
- [ ] Hasil parsial terlihat jika sebagian SMS gagal.
- [ ] Operator dapat membedakan accepted dari delivered.
- [ ] Setiap pengiriman tercatat untuk audit.

### W-06. AI Risk & Evacuation Analysis (P2)

**User story:** Sebagai operator, saya ingin bantuan AI untuk memahami kondisi wilayah dan menilai kandidat lokasi pengungsian berdasarkan knowledge yang tersedia.

- FR-06.1 Input berupa ringkasan kejadian: jenis kejadian, sumber/waktu MAGMA, area bahaya, wilayah, statistik agregat, serta data lokasi kandidat, akses, dan kapasitas jika tersedia.
- FR-06.2 Jarak dan paparan dihitung secara deterministik di luar AI. AI tidak menjadi sumber koordinat atau perhitungan geospasial yang otoritatif.
- FR-06.3 AI boleh mengusulkan kandidat berdasarkan knowledge wilayah yang diberikan, mengurutkan prioritas SOS/belum konfirmasi, menjelaskan alasan, dan mencatat data yang belum tersedia. Nama tempat di luar dataset dianggap belum terverifikasi.
- FR-06.4 Radius bahaya saja tidak cukup untuk menyatakan daerah aman. Kandidat perlu divalidasi terhadap zona bahaya relevan, akses/jalur resmi, kapasitas, kondisi terkini, dan persetujuan petugas berwenang. Jika data kurang, output menyatakan tidak cukup data.
- FR-06.5 AI hanya menerima data agregat; nama, nomor, koordinat individu, dan data keluarga privat tidak dikirim ke AI.
- FR-06.6 AI tidak dapat mengubah data atau mengirim SMS. Operator dapat menolak hasil, mengedit draft, atau kembali ke alur manual.

**AC**
- [ ] Kandidat di luar radius diberi label perlu verifikasi, bukan aman otomatis.
- [ ] AI gagal/kuota habis/timeout tidak mengganggu monitoring maupun broadcast.
- [ ] Hasil AI yang tidak sesuai format atau sumber konteks ditolak.
- [ ] Sumber, waktu, dan keterbatasan analisis tampil di UI.

### W-07. AI Broadcast Template Generator (P2)

- FR-07.1 Jenis template: informasi bahaya, permintaan check-in, instruksi evakuasi, perubahan lokasi/jalur, informasi bantuan.
- FR-07.2 Template memuat wilayah target, kejadian, tindakan jelas, tujuan/jalur hanya bila telah diverifikasi, sumber instruksi, dan waktu bila relevan.
- FR-07.3 Draft AI dapat diedit dan selalu tampil sebagai draft. Instruksi evakuasi spesifik tidak boleh diteruskan ke pengiriman sampai lokasi dan arahan petugas disetujui.
- FR-07.4 Bahasa Indonesia ringkas; utamakan satu segmen SMS jika memungkinkan tanpa menghilangkan informasi penting.

**Contoh skenario sintetis:** Gunung X berdampak pada A–D. Wilayah E berada di luar zona bahaya terpetakan. AI mengusulkan E sebagai kandidat, mencatat akses dan kapasitas belum tersedia. Setelah petugas mengesahkan Posko E dan jalur resmi, operator dapat menggunakan draft berikut:

> [SIMULASI CUAK] Warga A-D, ikuti arahan petugas menuju Posko E melalui jalur resmi. Perbarui status di CUAK. Ini hanya latihan.

**AC**
- [ ] Draft tidak pernah terkirim otomatis.
- [ ] Jika lokasi belum disahkan, draft tidak memerintahkan warga menuju lokasi tersebut.
- [ ] Operator bisa membuat pesan manual tanpa AI.

## 7. Alur pengguna

### 7.1 Monitoring

```mermaid
flowchart TD
  A[Login operator] --> B[Dashboard]
  B --> C[Pilih kabupaten dan kecamatan]
  C --> D[Peta MAGMA dan statistik]
  D --> E[Daftar Family Circle]
  E --> F[Detail anggota dan status]
  F --> G[Prioritas tindak lanjut]
```

### 7.2 Broadcast MVP

```mermaid
flowchart TD
  A[Pilih wilayah atau radius] --> B[Preview target berdasarkan GPS]
  B --> C[Editor pesan manual]
  C --> D[Review cakupan dan isi]
  D --> E{Operator setuju?}
  E -- Tidak --> C
  E -- Ya --> F[Batch dibuat]
  F --> G[Gateway SMS]
  G --> H[SMS ke penerima]
  F --> I[Status batch]
```

### 7.3 AI fase lanjutan

```mermaid
flowchart TD
  A[Ringkasan MAGMA dan agregat wilayah] --> B[Analisis AI]
  B --> C[Hasil analisis dan kandidat]
  C --> D[Verifikasi operator]
  D --> E[Draft SMS dapat diedit]
  E --> F[Alur broadcast manual]
```

## 8. Navigasi dan halaman

| Route | Isi | Prioritas |
|---|---|---|
| `/login` | Login operator | P0 |
| `/dashboard` | KPI, chart, ringkasan per wilayah | P0 |
| `/monitoring` | Peta MAGMA, filter, daftar wilayah dan marker | P0 |
| `/families` | Tabel keluarga dan status | P0 |
| `/families/[id]` | Detail anggota | P0 |
| `/broadcast` | Preview target, editor, review, hasil batch | P0 |
| `/broadcast/history` | Riwayat pengiriman | P1 |
| `/analysis` | Analisis AI dan template | P2 |

Layout desktop-first: sidebar, topbar dengan nama operator dan logout, filter wilayah konsisten di semua halaman, area utama. Dashboard menampilkan KPI di atas, peta/visualisasi di tengah, tabel prioritas di bawah. Jangan menambahkan tab feed MAGMA atau alert keluarga. Broadcast selalu melalui dialog konfirmasi. Jika AI belum diimplementasikan, sembunyikan menu analysis atau beri label belum tersedia, bukan tombol palsu.

## 9. Ketergantungan produk

- **Find My CUAK Mobile:** sumber data keluarga, lokasi terakhir, check-in, dan SOS.
- **Backend bersama:** autentikasi operator, cakupan akses wilayah, agregasi statistik, penentuan target broadcast, dan audit. Dikelola tim backend.
- **MAGMA Indonesia:** data geohazard resmi untuk peta dan paparan bahaya.
- **httpSMS:** gateway SMS berbasis HP Android; membutuhkan HP pengirim aktif, SIM, sinyal, dan pulsa/paket SMS.
- **Gemini (P2):** analisis dan draft pesan; tidak menjadi syarat MVP.

## 10. Kebutuhan non-fungsional

| Kategori | Target MVP |
|---|---|
| Performa | Dashboard awal ≤3 detik pada kondisi uji yang wajar; ukur, bukan klaim |
| Responsivitas | Desktop 1280px ke atas utama; layout tidak pecah pada viewport lebih kecil |
| Konsistensi | Semua halaman memakai definisi filter dan status yang sama |
| Keandalan | Error tidak memalsukan data; broadcast tidak terkirim ganda; hasil parsial terlihat |
| Lokalisasi | Bahasa Indonesia; timestamp dengan zona waktu jelas |

Aksesibilitas dan keamanan teknis mengikuti `.agents/docs/styling.md` dan `.agents/docs/security.md`.

## 11. Privasi data keluarga

PRD mobile awal membatasi akses lokasi pada anggota grup. Kehadiran operator memerlukan revisi kebijakan dan mekanisme persetujuan yang sah sebelum pemakaian data nyata. Login saja tidak cukup.

- Akses operator dibatasi wilayah dan tujuan operasional; data agregat diutamakan, detail hanya sesuai kebutuhan dan kewenangan.
- Hormati mode privasi lokasi mobile, pencabutan izin, dan retensi data.
- Nomor telepon selalu disamarkan di UI.
- Setiap akses sensitif dan pengiriman broadcast tercatat untuk audit.
- Demo hanya memakai data sintetis dan peserta yang menyetujui SMS; production memerlukan evaluasi hukum/privasi, prosedur instansi, dan kesiapan operasional.

## 12. Strategi pengujian

| Skenario | Hasil yang diharapkan |
|---|---|
| Login gagal / sesi habis / akun mobile | Tidak dapat mengakses dashboard privat |
| Filter kecamatan berubah | KPI, marker, tabel, dan preview konsisten |
| User dalam dua Family Circle | Satu hitungan user unik dan satu SMS per nomor |
| SOS dengan GPS basi | SOS tetap aktif; indikator lokasi basi tampil |
| Data MAGMA gagal dimuat | Data keluarga tetap tampil; hazard tidak dianggap aman |
| GPS di luar area / tidak diketahui | Tidak masuk target default |
| Preview kosong/kedaluwarsa | Kirim diblokir |
| Double click kirim | Satu batch saja |
| Gateway offline/hasil sebagian | Status jujur, tidak klaim delivered |
| Demo end-to-end | Check-in mobile → refresh web → preview → SMS simulasi ke peserta |
| AI gagal (P2) | Monitoring dan SMS manual tetap tersedia |
| AI kandidat belum valid (P2) | Tidak menjadi instruksi evakuasi siap kirim |

## 13. Metrik keberhasilan

- Seluruh alur P0 lulus acceptance criteria pada demo.
- Statistik pengguna unik dan target cocok dengan data uji.
- Jeda update mobile ke web terukur sesuai interval pembaruan dan ketersediaan data.
- Tidak ada SMS duplikat dalam batch pengujian.
- Jumlah accepted/sent/delivered/failed terukur sesuai data gateway, bukan klaim pengiriman 100%.

## 14. Rencana pengerjaan dua hari

| Waktu | Pekerjaan | Keluaran |
|---|---|---|
| Hari 1 pagi | Sepakati data uji dan alur login dengan backend, layout utama | Login dan shell dashboard |
| Hari 1 siang | KPI, tabel wilayah, layer MAGMA, filter kecamatan | Dashboard dan monitoring berfungsi |
| Hari 1 sore | Daftar/detail keluarga, aturan status, pembaruan berkala | Drill-down wilayah ke anggota |
| Hari 2 pagi | Preview target, editor manual, konfirmasi, pengiriman SMS | Broadcast end-to-end |
| Hari 2 siang | Status batch, penanganan error, pengujian integrasi | MVP stabil |
| Hari 2 sore | Uji demo live terbatas, perbaikan, rehearsal | Demo siap; AI hanya jika P0 selesai |

Pembagian kerja FE usulan: (A) auth/layout/dashboard; (B) peta/filter/keluarga; (C) broadcast. Sesuaikan jumlah anggota tim. Jika backend belum siap, gunakan data simulasi berlabel agar UI bisa dibangun paralel. Jangan mengklaim data simulasi sebagai integrasi berhasil.

## 15. Risiko dan mitigasi

| Risiko | Mitigasi |
|---|---|
| Backend belum siap | Sepakati kebutuhan data sejak awal; bangun UI dengan data simulasi berlabel |
| MAGMA tidak menyediakan geometri/basemap | Verifikasi data yang tersedia; gunakan sumber batas yang disetujui atau label keterbatasan; jangan mengarang layer resmi |
| GPS basi atau izin dicabut | Label timestamp, keluarkan dari target default, jangan simpulkan keselamatan |
| Penyalahgunaan akses data keluarga | Cakupan akses, persetujuan, audit, penyamaran nomor, data demo |
| Gateway SMS gagal atau operator seluler membatasi SMS | Batch kecil, pantau status, fallback komunikasi resmi di luar aplikasi |
| AI halusinasi atau kuota habis | AI opsional, verifikasi operator, alur manual tetap tersedia |
| Deadline terlalu pendek | Bekukan P0, tunda P1/P2; jangan menambah fitur feed/alert/chat |

## 16. Definition of Done MVP

- [ ] Operator dapat login/logout dan halaman privat terlindungi.
- [ ] Peta MAGMA atau data simulasi berlabel terintegrasi dengan filter wilayah.
- [ ] Dashboard menunjukkan jumlah keluarga dan anggota unik serta status keselamatan.
- [ ] Operator dapat membuka detail keluarga dan anggota sesuai izin.
- [ ] Lokasi basi dan status belum terkonfirmasi tidak disamakan dengan aman.
- [ ] Preview target GPS menghasilkan nomor valid unik dan alasan pengecualian.
- [ ] Operator dapat mengirim satu SMS simulasi per peserta yang menyetujui setelah konfirmasi.
- [ ] Hasil batch dan kegagalan dapat dilihat.
- [ ] Alur P0 berjalan tanpa AI.

---

**Positioning:** Find My CUAK Mobile menghubungkan anggota keluarga; CUAK Command Center mengubah data keselamatan yang diizinkan menjadi pemahaman situasi wilayah dan komunikasi operasional. AI mempercepat analisis pada fase berikutnya, bukan prasyarat MVP maupun pengganti keputusan petugas.
