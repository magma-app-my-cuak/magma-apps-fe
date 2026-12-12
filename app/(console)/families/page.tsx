import type { Metadata } from "next";
import { FamiliesView } from "@/features/families/FamiliesView";

export const metadata: Metadata = {
  title: "Family Circle",
};

export default async function FamiliesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const resolved = await searchParams;
  const status =
    resolved.status === "sos" ||
    resolved.status === "unconfirmed" ||
    resolved.status === "safe" ||
    resolved.status === "stale"
      ? resolved.status
      : "all";

  return <FamiliesView initialStatus={status} />;
}
