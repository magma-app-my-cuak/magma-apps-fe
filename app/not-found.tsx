import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <section className="max-w-md rounded-lg border border-border bg-surface p-6 text-center">
        <p className="font-mono text-xs font-bold text-primary-strong">404</p>
        <h1 className="mt-2 text-xl font-bold text-navy">
          Halaman Tidak Ditemukan
        </h1>
        <p className="mt-2 text-sm text-muted">
          Rute yang diminta tidak tersedia di CUAK Command Center.
        </p>
        <Link
          href="/dashboard"
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-primary-strong px-5 text-sm font-semibold text-white hover:bg-navy"
        >
          Ke Dashboard Utama
        </Link>
      </section>
    </main>
  );
}
