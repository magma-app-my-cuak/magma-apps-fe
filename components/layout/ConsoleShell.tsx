"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
import { Select, type SelectOption } from "@/components/ui/Select";
import { useConsole } from "@/features/console/ConsoleContext";
import { apiClient } from "@/lib/api/client";
import { formatTimeWib } from "@/lib/geo/hazardMath";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: DashboardGridIcon },
  { href: "/monitoring", label: "Monitoring Peta", icon: RadarMapIcon },
  { href: "/families", label: "Family Circle", icon: FamilyCircleIcon },
  { href: "/broadcast", label: "Broadcast SMS", icon: BroadcastWaveIcon },
  { href: "/broadcast/history", label: "Riwayat Broadcast", icon: HistoryClockIcon },
];

export function ConsoleShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const {
    operator,
    allowedRegions,
    filter,
    setKabupatenId,
    setKecamatanId,
    lastRefreshedAt,
    refreshNow,
  } = useConsole();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const isFullBleedMap =
    pathname === "/monitoring" || pathname.startsWith("/monitoring/");

  const selectedKabupaten = allowedRegions.find(
    (region) => region.id === filter.kabupatenId
  );

  const kabupatenOptions: SelectOption[] = [
    { value: "all", label: "Semua Wilayah Izin" },
    ...allowedRegions.map((kab) => ({ value: kab.id, label: kab.name })),
  ];

  const kecamatanOptions: SelectOption[] = [
    { value: "all", label: "Semua Kecamatan" },
    ...(selectedKabupaten?.kecamatan.map((kec) => ({
      value: kec.id,
      label: kec.name,
    })) ?? []),
  ];

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }
    function handleUnauthorized() {
      // Full reload clears client router cache and Context state on session expiry.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/login?reason=expired");
    }
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("cuak:unauthorized", handleUnauthorized);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("cuak:unauthorized", handleUnauthorized);
    };
  }, []);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await apiClient.post("/auth/logout");
    } finally {
      // Full reload clears client router cache and Context state on logout (PRD W-00 AC).
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/login");
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Desktop sidebar */}
      <aside
        aria-label="Navigasi utama"
        className="fixed inset-y-0 left-0 z-30 hidden w-72 flex-col border-r border-border bg-surface lg:flex"
      >
        <div className="flex h-16 items-center gap-2.5 border-b border-border px-5">
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary font-mono text-xs font-bold text-obsidian"
          >
            CK
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold leading-tight text-navy">
              CUAK Command Center
            </p>
            <p className="text-[11px] font-medium leading-tight text-muted">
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
            <div className="flex h-16 items-center justify-between gap-2 border-b border-border px-4">
              <span className="min-w-0 text-sm font-bold text-navy">
                CUAK Command Center
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border border-border text-ink hover:bg-canvas"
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
            <div className="border-t border-border p-4">
              <p className="text-xs font-semibold text-navy">{operator.name}</p>
              <p className="mt-0.5 text-xs text-muted">{operator.agencyLabel}</p>
              <p className="mt-2 font-mono text-[11px] text-muted">
                Cakupan: {allowedRegions.map((r) => r.name).join(", ")}
              </p>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Topbar & Main Content */}
      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 border-b border-border bg-surface">
          <div
            className={
              isFullBleedMap
                ? "flex min-h-16 flex-col gap-3 px-4 py-3 xl:flex-row xl:items-center xl:justify-between lg:px-6"
                : "mx-auto flex min-h-16 max-w-7xl flex-col gap-3 px-4 py-3 xl:flex-row xl:items-center xl:justify-between lg:px-6"
            }
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu navigasi"
                className="inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-navy hover:bg-canvas lg:hidden"
              >
                <MenuBarsIcon className="h-4 w-4 shrink-0" />
                <span>Menu</span>
              </button>

              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <label htmlFor="global-kabupaten" className="sr-only">
                  Filter Kabupaten atau Kota
                </label>
                <Select
                  id="global-kabupaten"
                  value={filter.kabupatenId}
                  options={kabupatenOptions}
                  onChange={setKabupatenId}
                  ariaLabel="Filter Kabupaten atau Kota"
                  className="w-full sm:w-48 lg:w-52"
                />

                <label htmlFor="global-kecamatan" className="sr-only">
                  Filter Kecamatan
                </label>
                <Select
                  id="global-kecamatan"
                  value={filter.kecamatanId}
                  options={kecamatanOptions}
                  disabled={!selectedKabupaten}
                  onChange={setKecamatanId}
                  ariaLabel="Filter Kecamatan"
                  className="w-full sm:w-44 lg:w-48"
                />

                {filter.useRadiusFilter ? (
                  <span className="inline-flex items-center rounded-md border border-primary-strong/25 bg-primary-soft px-2.5 py-1 font-mono text-xs font-semibold whitespace-nowrap text-primary-strong">
                    Radius {filter.radiusKm} km
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                aria-live="polite"
                className="font-mono text-xs whitespace-nowrap text-muted"
              >
                Pembaruan:{" "}
                {lastRefreshedAt
                  ? formatTimeWib(lastRefreshedAt)
                  : "Menunggu sinkron"}
              </span>

              <button
                type="button"
                onClick={refreshNow}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-navy transition hover:border-navy"
              >
                <RefreshSpinIcon className="h-4 w-4 shrink-0" />
                <span>Refresh</span>
              </button>

              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogout}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-status-sos transition hover:bg-status-sos-soft disabled:opacity-60"
              >
                <LogoutExitIcon className="h-4 w-4 shrink-0" />
                <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
              </button>
            </div>
          </div>
        </header>

        <main
          className={
            isFullBleedMap ? "w-full" : "mx-auto max-w-7xl px-4 py-6 lg:px-6"
          }
        >
          {children}
        </main>
      </div>
    </div>
  );
}
