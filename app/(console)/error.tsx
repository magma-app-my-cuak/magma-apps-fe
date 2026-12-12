"use client";

import Link from "next/link";

export default function ConsoleError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section
      role="alert"
      className="rounded-lg border border-status-sos/30 bg-surface p-6"
    >
      <h1 className="text-lg font-bold text-status-sos">
        Terjadi Gangguan Saat Memuat Halaman Konsol
      </h1>
      <p className="mt-2 text-sm text-ink">
        Tampilan dihentikan sementara agar data yang tidak lengkap tidak ditampilkan keliru.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="min-h-11 rounded-lg bg-primary-strong px-4 text-sm font-semibold text-white hover:bg-navy"
        >
          Muat Ulang Halaman
        </button>
        <Link
          href="/dashboard"
          className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-semibold text-navy"
        >
          Kembali ke Dashboard
        </Link>
      </div>
    </section>
  );
}
