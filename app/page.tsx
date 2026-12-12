import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { getOperatorSession } from "@/lib/auth/session";

async function RootSessionGate(): Promise<ReactNode> {
  const session = await getOperatorSession();
  if (session && session.role === "operator") {
    return redirect("/dashboard");
  }
  return redirect("/login");
}

export default function RootPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-canvas p-6 text-sm font-medium text-muted">
          Memeriksa sesi operator...
        </div>
      }
    >
      <RootSessionGate />
    </Suspense>
  );
}
