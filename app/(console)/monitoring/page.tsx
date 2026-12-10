import type { Metadata } from "next";
import { MonitoringView } from "@/features/monitoring/MonitoringView";

export const metadata: Metadata = {
  title: "Monitoring Peta MAGMA",
};

export default function MonitoringPage() {
  return <MonitoringView />;
}
