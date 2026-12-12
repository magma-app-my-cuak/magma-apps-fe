import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Analisis AI & Evakuasi",
};

export default function AnalysisPage() {
  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-border bg-surface p-6">
        <h1 className="text-2xl font-bold text-navy">
          Analisis Situasi &amp; Kandidat Evakuasi Berbantuan AI
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink">
          Modul analisis situasi wilayah, evaluasi kandidat posko, dan penyusunan draft pesan SMS berbantuan AI terintegrasi langsung di halaman{" "}
          <span className="font-semibold text-navy">Broadcast SMS</span> agar operator dapat meninjau konteks bahaya sebelum menyetujui pengiriman pesan.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-border bg-canvas p-4">
            <h2 className="text-sm font-bold text-navy">
              Batasan Privasi &amp; Landasan Data
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ink">
              Sistem hanya mengirim ringkasan bahaya MAGMA, statistik agregat status keselamatan, kesegaran GPS, dan status verifikasi posko. Nama warga, nomor telepon, dan koordinat individu tidak pernah dikirim ke layanan AI.
            </p>
          </div>

          <div className="rounded-lg border border-primary-strong/25 bg-primary-soft p-4">
            <h2 className="text-sm font-bold text-primary-strong">
              Kendali Penuh di Tangan Operator
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-navy">
              Setiap rekomendasi posko maupun draft SMS AI wajib ditinjau dan disahkan oleh operator sebelum dikirim. Jika layanan AI mengalami gangguan atau batas kuota, alur monitoring dan broadcast SMS manual tetap berjalan penuh.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/broadcast"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary-strong px-4 py-2 text-sm font-semibold text-white transition hover:bg-navy"
          >
            Buka Analisis AI &amp; Broadcast
          </Link>
          <Link
            href="/monitoring"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-navy transition hover:border-navy"
          >
            Buka Peta Monitoring
          </Link>
          <Link
            href="/broadcast/history"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-surface px-4 py-2 text-sm font-semibold text-navy transition hover:border-navy"
          >
            Lihat Riwayat Broadcast
          </Link>
        </div>
      </section>
    </div>
  );
}
