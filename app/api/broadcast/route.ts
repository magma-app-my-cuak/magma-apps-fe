import { NextResponse } from "next/server";
import { getOperatorSession } from "@/lib/auth/session";
import { SIMULATED_MEMBERS } from "@/lib/data/simulationDataset";
import { broadcastPayloadSchema } from "@/lib/validation/schemas";
import type {
  BroadcastBatchRecord,
  BroadcastRecipientOutcome,
  SmsDeliveryState,
} from "@/types/cuak";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

export async function POST(request: Request) {
  const session = await getOperatorSession();
  if (!session || session.role !== "operator") {
    return NextResponse.json(
      { message: "Sesi operator tidak aktif atau tidak berwenang." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Payload broadcast tidak valid." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const parsed = broadcastPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Validasi broadcast gagal." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const input = parsed.data;
  const uniqueIds = Array.from(new Set(input.recipientIds));

  const eligibleMembers = uniqueIds
    .map((id) => SIMULATED_MEMBERS.find((m) => m.userId === id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m))
    .filter((m) => {
      if (!m.location.kabupatenId) return false;
      if (!session.allowedKabupatenIds.includes(m.location.kabupatenId)) return false;
      if (!m.maskedPhone || !m.hasSmsConsent) return false;
      if (!input.includeStaleGps && m.location.freshness !== "current") return false;
      return true;
    });

  const deduplicatedPhones = new Set<string>();
  const finalTargets = eligibleMembers.filter((m) => {
    if (!m.maskedPhone || deduplicatedPhones.has(m.maskedPhone)) {
      return false;
    }
    deduplicatedPhones.add(m.maskedPhone);
    return true;
  });

  if (finalTargets.length === 0) {
    return NextResponse.json(
      { message: "Tidak ada penerima valid dalam cakupan izin saat ini." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const safeBody = input.messageBody.startsWith("[SIMULASI CUAK]")
    ? input.messageBody
    : `[SIMULASI CUAK] ${input.messageBody}`;

  const summary: Record<SmsDeliveryState, number> = {
    accepted: 0,
    sent: 0,
    delivered: 0,
    failed: 0,
    unknown: 0,
  };

  const recipients: BroadcastRecipientOutcome[] = finalTargets.map((member, index) => {
    let state: SmsDeliveryState = "accepted";
    let reason = "Diterima antrean gateway simulasi httpSMS (bukan bukti tiba).";

    if (input.simulateGatewayOffline) {
      state = "failed";
      reason = "Gateway HP pengirim offline pada mode uji (simulasi).";
    } else if (index === 0) {
      state = "delivered";
      reason = "Laporan terima tersedia dari gateway simulasi.";
    } else if (index % 3 === 2) {
      state = "failed";
      reason = "Kegagalan pengiriman simulasi pada operator seluler tujuan.";
    } else if (index % 2 === 1) {
      state = "sent";
      reason = "Dikirim dari perangkat httpSMS, menunggu bukti tiba.";
    }

    summary[state] += 1;

    return {
      recipientId: member.userId,
      displayName: member.displayName,
      maskedPhone: member.maskedPhone ?? "-",
      freshness: member.location.freshness,
      state,
      reason,
    };
  });

  const batch: BroadcastBatchRecord = {
    id: `BATCH-SIM-${String(Date.now()).slice(-4)}`,
    createdAt: new Date().toISOString(),
    operatorName: session.name,
    regionLabel: input.regionLabel,
    internalTitle: input.internalTitle,
    category: input.category,
    messageBody: safeBody,
    targetCount: recipients.length,
    summary,
    recipients,
    gatewayMode: input.simulateGatewayOffline ? "offline_mock" : "simulation",
    isSimulated: true,
  };

  return NextResponse.json({ batch }, { status: 201, headers: NO_STORE_HEADERS });
}
