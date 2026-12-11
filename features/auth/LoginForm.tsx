"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { SosBeaconIcon } from "@/components/ui/Icons";
import { apiClient } from "@/lib/api/client";
import { normalizeApiError } from "@/lib/api/errors";

export function LoginForm({ sessionExpired }: { sessionExpired: boolean }) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [passcode, setPasscode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    sessionExpired ? "Sesi operator berakhir. Silakan masuk kembali." : null
  );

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
        identifier: identifier.trim(),
        passcode,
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
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary font-mono text-sm font-bold text-obsidian"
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

      {errorMessage ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-lg border border-status-sos/30 bg-status-sos-soft p-3 text-sm font-medium text-status-sos"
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
            placeholder="operator.wilayah@cuak.id"
            className="mt-1.5 min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-navy placeholder:text-muted focus:border-navy"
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
            className="mt-1.5 min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-navy placeholder:text-muted focus:border-navy"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-primary-strong px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-navy disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Memverifikasi Sesi..." : "Masuk ke Command Center"}
        </button>
      </form>

      <div className="mt-5 rounded-lg border border-border bg-canvas px-3.5 py-3 text-xs text-ink">
        <p className="font-semibold text-navy">Akun Operator Prototipe</p>
        <p className="mt-1 font-mono text-muted">
          operator.lumajang@cuak.id / operator.sleman@cuak.id
        </p>
        <p className="mt-1 text-muted">
          Gunakan kata sandi minimal 6 karakter sesuai akun yang terdaftar.
        </p>
      </div>
    </div>
  );
}
