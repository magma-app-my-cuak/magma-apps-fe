import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/features/auth/LoginForm";
import { isLocalhostHeaders } from "@/lib/auth/localhostGuard";
import { getOperatorSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Masuk Operator",
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const session = await getOperatorSession();
  if (session && session.role === "operator") {
    redirect("/dashboard");
  }

  const [resolvedParams, headerStore] = await Promise.all([
    searchParams,
    headers(),
  ]);
  const sessionExpired = resolvedParams.reason === "expired";
  const allowLocalhostAutoLogin = isLocalhostHeaders(headerStore);

  return (
    <LoginForm
      sessionExpired={sessionExpired}
      allowLocalhostAutoLogin={allowLocalhostAutoLogin}
    />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md">
        <Suspense
          fallback={
            <div className="rounded-lg border border-border bg-surface p-6 text-sm text-muted">
              Memuat formulir masuk operator...
            </div>
          }
        >
          <LoginContent searchParams={searchParams} />
        </Suspense>
        <p className="mt-4 text-center text-xs text-muted">
          Find My CUAK (Cek, Update, Amankan Keluarga). Bukan portal pendaftaran publik atau situs resmi instansi.
        </p>
      </div>
    </main>
  );
}
