import type { Metadata } from "next";
import { FamilyDetailView } from "@/features/families/FamilyDetailView";

export const metadata: Metadata = {
  title: "Detail Family Circle",
};

export default async function FamilyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <FamilyDetailView familyId={id} />;
}
