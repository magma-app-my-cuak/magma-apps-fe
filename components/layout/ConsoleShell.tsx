"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  BroadcastWaveIcon,
  CloseXIcon,
  DashboardGridIcon,
  FamilyCircleIcon,
  HistoryClockIcon,
  LogoutExitIcon,
  MenuBarsIcon,
  RadarMapIcon,
  RefreshSpinIcon,
} from "@/components/ui/Icons";
import { useConsole } from "@/features/console/ConsoleContext";
import { apiClient } from "@/lib/api/client";
import { formatTimeWib } from "@/lib/geo/hazardMath";
import type { DemoFaultMode } from "@/types/cuak";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: DashboardGridIcon },
  { href: "/monitoring", label: "Monitoring Peta", icon: RadarMapIcon },
  { href: "/families", label: "Family Circle", icon: FamilyCircleIcon },
  { href: "/broadcast", label: "Broadcast SMS", icon: BroadcastWaveIcon },
  { href: "/broadcast/history", label: "Riwayat Broadcast", icon: HistoryClockIcon },
];

export function ConsoleShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    operator,
    allowedRegions,
    filter,
    setKabupatenId,
    setKecamatanId,
    faultMode,
    setFaultMode,
    lastRefreshedAt,
    refreshNow,
  } = useConsole();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const selectedKabupaten = allowedRegions.find(
    (region) => region.id === filter.kabupatenId
  );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }
    function handleUnauthorized() {
      router.push("/login?reason=expired");
      router.refresh();
    }
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("cuak:unauthorized", handleUnauthorized);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("cuak:unauthorized", handleUnauthorized);
    };
  }, [router]);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await apiClient.post("/auth/logout");
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div
        role="region"
        aria-label="Penanda mode simulasi"
        className="border-b border-primary-strong/20 bg-primary-soft px-4 py-2 text-xs font-semibold text-primary-strong lg:pl-64"
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <span>
            MODE SIMULASI MVP: Data wilayah, lokasi GPS, dan layer MAGMA adalah data sintetis untuk demonstrasi (bukan peringatan resmi instansi).
          </span>
          <span className="font-mono text-[11px]">
            Pembaruan: {formatTimeWib(lastRefreshedAt)}
          </span>
        </div>
      </div>

      {/* Desktop sidebar */}
      <aside
        aria-label="Navigasi utama"
        className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-border bg-surface lg:flex"
      >
        <div className="flex h-16 items-center gap-2.5 border-b border-border px-5">
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary font-mono text-xs font-bold text-obsidian"
          >
            CK
          </span>
          <div>
            <p className="text-sm font-bold leading-tight text-navy">
              CUAK Command Center
            </p>
            <p className="text-[11px] font-medium text-muted">
              Find My CUAK (Operator)
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/broadcast"
                ? pathname === "/broadcast"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  active
                    ? "border border-primary-strong/20 bg-primary-soft text-primary-strong"
                    : "text-ink hover:bg-canvas hover:text-navy"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-4">
          <p className="text-xs font-semibold text-navy">{operator.name}</p>
          <p className="mt-0.5 text-xs text-muted">{operator.agencyLabel}</p>
          <p className="mt-2 font-mono text-[11px] text-muted">
            Cakupan: {allowedRegions.map((r) => r.name).join(", ")}
          </p>
        </div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-obsidian/45"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi"
            className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-surface shadow-lg"
          >
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <span className="text-sm font-bold text-navy">
                CUAK Command Center
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-ink hover:bg-canvas"
              >
                <CloseXIcon />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/broadcast"
                    ? pathname === "/broadcast"
                    : pathname === item.href ||
                      pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold ${
                      active
                        ? "border border-primary-strong/20 bg-primary-soft text-primary-strong"
                        : "text-ink hover:bg-canvas"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      ) : null}

      {/* Topbar & Main Content */}
      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 border-b border-border bg-surface/95 backdrop-blur-xs">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between lg:px-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu navigasi"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-navy hover:bg-canvas lg:hidden"
              >
                <MenuBarsIcon className="h-4 w-4" />
                <span>Menu</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="global-kabupaten" className="sr-only">
                  Filter Kabupaten atau Kota
                </label>
                <select
                  id="global-kabupaten"
                  value={filter.kabupatenId}
                  onChange={(e) => setKabupatenId(e.target.value)}
                  className="min-h-11 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-navy"
                >
                  <option value="all">Semua Wilayah Izin</option>
                  {allowedRegions.map((kab) => (
                    <option key={kab.id} value={kab.id}>
                      {kab.name}
                    </option>
                  ))}
                </select>

                <label htmlFor="global-kecamatan" className="sr-only">
                  Filter Kecamatan
                </label>
                <select
                  id="global-kecamatan"
                  value={filter.kecamatanId}
                  disabled={!selectedKabupaten}
                  onChange={(e) => setKecamatanId(e.target.value)}
                  className="min-h-11 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-navy disabled:bg-canvas disabled:text-muted"
                >
                  <option value="all">Semua Kecamatan</option>
                  {selectedKabupaten?.kecamatan.map((kec) => (
                    <option key={kec.id} value={kec.id}>
                      {kec.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="demo-state-switch" className="sr-only">
                Mode uji state antarmuka
              </label>
              <select
                id="demo-state-switch"
                value={faultMode}
                onChange={(e) => setFaultMode(e.target.value as DemoFaultMode)}
                className="min-h-11 rounded-lg border border-border bg-canvas px-3 text-xs font-semibold text-ink"
                title="Simulasikan state loading, kosong, error, atau gangguan layer MAGMA"
              >
                <option value="normal">Uji State: Normal</option>
                <option value="loading">Uji State: Loading</option>
                <option value="empty">Uji State: Data Kosong</option>
                <option value="error">Uji State: Error Backend</option>
                <option value="magma_down">Uji State: Layer MAGMA Gagal</option>
              </select>

              <button
                type="button"
                onClick={refreshNow}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-navy transition hover:border-navy"
              >
                <RefreshSpinIcon className="h-4 w-4" />
                <span>Refresh</span>
              </button>

              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogout}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-status-sos transition hover:bg-status-sos-soft disabled:opacity-60"
              >
                <LogoutExitIcon className="h-4 w-4" />
                <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 lg:px-6">{children}</main>
      </div>
    </div>
  );
}
