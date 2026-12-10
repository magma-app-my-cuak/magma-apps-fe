"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ShieldCheckIcon, SosBeaconIcon } from "@/components/ui/Icons";
import { apiClient } from "@/lib/api/client";
import { normalizeApiError } from "@/lib/api/errors";

type ScenarioProfile =
  | "operator_lumajang"
  | "operator_sleman"
  | "mobile_denied";

export function LoginForm({ sessionExpired }: { sessionExpired: boolean }) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("operator.lumajang@simulasi.cuak");
  const [passcode, setPasscode] = useState("");
  const [scenarioProfile, setScenarioProfile] =
    useState<ScenarioProfile>("operator_lumajang");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    sessionExpired ? "Sesi operator berakhir. Silakan masuk kembali." : null
  );

  function selectScenario(profile: ScenarioProfile, email: string) {
    setScenarioProfile(profile);
    setIdentifier(email);
    setErrorMessage(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setErrorMessage(null);
    if (identifier.trim().length < 3) {
      setErrorMessage("Masukkan email atau username operator minimal 3 karakter.");
      return;
    }
    if (passcode.length < 6) {
      setErrorMessage("Kata sandi wajib diisi minimal 6 karakter.");
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.post("/auth/login", {
        identifier,
        passcode,
        scenarioProfile,
      });
      router.push("/dashboard");
      router.refresh();
    } catch (error: unknown) {
      const normalized = normalizeApiError(
        error,
        "Gagal masuk. Periksa kembali kredensial atau hak akses Anda."
      );
      setErrorMessage(normalized.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-lg border border-border bg-surface p-6 shadow-xs sm:p-8">
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary font-mono text-sm font-bold text-obsidian"
        >
          CK
        </span>
        <div>
          <h1 className="text-xl font-bold text-navy">CUAK Command Center</h1>
          <p className="text-xs font-medium text-muted">
            Portal Operator Pemantauan &amp; Broadcast Kebencanaan
          </p>
        </div>
      </div>

      <div className="mt-5 rounded-lg border border-primary-strong/20 bg-primary-soft p-3 text-xs font-medium text-primary-strong">
        Mode Simulasi MVP: Akun operator dikelola oleh tim backend (tidak tersedia pendaftaran publik). Masukkan kata sandi uji minimal 6 karakter.
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-status-sos/30 bg-status-sos-soft p-3 text-sm text-status-sos"
        >
          <SosBeaconIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
        <div>
          <label
            htmlFor="login-identifier"
            className="block text-sm font-semibold text-navy"
          >
            Email atau Username Operator
          </label>
          <input
            id="login-identifier"
            name="identifier"
            type="text"
            autoComplete="username"
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="operator.wilayah@simulasi.cuak"
            className="mt-1.5 min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-navy placeholder:text-muted"
          />
        </div>

        <div>
          <label
            htmlFor="login-passcode"
            className="block text-sm font-semibold text-navy"
          >
            Kata Sandi
          </label>
          <input
            id="login-passcode"
            name="passcode"
            type="password"
            autoComplete="current-password"
            required
            minLength={6}
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Minimal 6 karakter"
            className="mt-1.5 min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-navy placeholder:text-muted"
          />
        </div>

        <div>
          <span className="block text-sm font-semibold text-navy">
            Skenario Akses Simulasi
          </span>
          <div className="mt-2 grid gap-2">
            <button
              type="button"
              onClick={() =>
                selectScenario(
                  "operator_lumajang",
                  "operator.lumajang@simulasi.cuak"
                )
              }
              className={`flex min-h-11 items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
                scenarioProfile === "operator_lumajang"
                  ? "border-primary-strong bg-primary-soft text-primary-strong"
                  : "border-border bg-surface text-ink hover:bg-canvas"
              }`}
            >
              <span>Operator Simulasi Jawa Timur (Kab. Lumajang &amp; Malang)</span>
              <ShieldCheckIcon className="h-4 w-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() =>
                selectScenario("operator_sleman", "operator.sleman@simulasi.cuak")
              }
              className={`flex min-h-11 items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
                scenarioProfile === "operator_sleman"
                  ? "border-primary-strong bg-primary-soft text-primary-strong"
                  : "border-border bg-surface text-ink hover:bg-canvas"
              }`}
            >
              <span>Operator Simulasi DIY (Khusus Kab. Sleman)</span>
              <ShieldCheckIcon className="h-4 w-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() =>
                selectScenario("mobile_denied", "warga.mobile@simulasi.cuak")
              }
              className={`flex min-h-11 items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
                scenarioProfile === "mobile_denied"
                  ? "border-status-sos bg-status-sos-soft text-status-sos"
                  : "border-border bg-surface text-ink hover:bg-canvas"
              }`}
            >
              <span>Uji Akun Mobile Biasa (Harus Ditolak 403)</span>
              <SosBeaconIcon className="h-4 w-4 shrink-0" />
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-primary-strong px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-navy disabled:opacity-60"
        >
          {submitting ? "Memverifikasi Sesi..." : "Masuk ke Command Center"}
        </button>
      </form>
    </div>
  );
}
