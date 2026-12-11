import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Analisis Lanjutan (P2)",
};

export default function AnalysisPage() {
  return (
    <section className="rounded-lg border border-border bg-surface p-6">
      <span className="inline-flex rounded-md border border-border bg-canvas px-2.5 py-1 font-mono text-xs font-semibold text-muted">
        Fase Lanjutan (P2)
      </span>
      <h1 className="mt-3 text-xl font-bold text-navy">
        Analisis Risiko &amp; Draft Evakuasi Berbantuan AI Belum Diaktifkan di MVP
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-ink">
        Sesuai PRD MVP dua hari, seluruh alur pemantauan wilayah, pemetaan lokasi keluarga, dan pengiriman SMS manual berjalan penuh tanpa ketergantungan pada modul AI.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link
          href="/monitoring"
          className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-semibold text-navy hover:border-navy"
        >
          Kembali ke Monitoring Peta
        </Link>
        <Link
          href="/broadcast"
          className="inline-flex min-h-11 items-center rounded-lg bg-primary-strong px-4 text-sm font-semibold text-white hover:bg-navy"
        >
          Buka Editor Broadcast Manual
        </Link>
      </div>
    </section>
  );
}
