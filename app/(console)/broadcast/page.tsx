import type { Metadata } from "next";
import { BroadcastView } from "@/features/broadcast/BroadcastView";

export const metadata: Metadata = {
  title: "Broadcast SMS",
};

export default function BroadcastPage() {
  return <BroadcastView />;
}
