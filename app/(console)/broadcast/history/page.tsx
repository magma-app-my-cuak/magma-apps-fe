import type { Metadata } from "next";
import { BroadcastHistoryView } from "@/features/broadcast/BroadcastHistoryView";

export const metadata: Metadata = {
  title: "Riwayat Broadcast",
};

export default function BroadcastHistoryPage() {
  return <BroadcastHistoryView />;
}
