import { NextResponse } from "next/server";
import {
  generateEvacuationAnalysis,
  generateBroadcastTemplate,
  GeminiWrapperError,
  type GenerateContentFn,
} from "@/lib/ai/geminiClient";
import {
  BackendUnavailableError,
  getDataContextAdapter,
  PiiLeakDetectedError,
  checkTemplateDataReadiness,
  type DataContextAdapter,
} from "@/lib/ai/knowledgeAdapter";
import { assertSameOrigin, OriginGuardError } from "@/lib/auth/originGuard";
import { getOperatorSession } from "@/lib/auth/session";
import {
  aiAnalyzeRequestSchema,
  aiTemplateRequestSchema,
} from "@/lib/validation/schemas";
import type { OperatorSession } from "@/types/cuak";

export const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
} as const;

export interface AiRouteDeps {
  getSession?: () => Promise<OperatorSession | null>;
  dataAdapter?: DataContextAdapter;
  generateContentFn?: GenerateContentFn;
}

function errorJson(
  status: number,
  msg: string,
  extra?: Record<string, unknown>
): NextResponse {
  return NextResponse.json(
    { error: msg, message: msg, ...extra },
    { status, headers: NO_STORE_HEADERS }
  );
}

async function authorizeOperatorPost(
  request: Request,
  deps?: AiRouteDeps
): Promise<{ session: OperatorSession } | { response: NextResponse }> {
  try {
    assertSameOrigin(request);
  } catch (error: unknown) {
    if (error instanceof OriginGuardError) {
      return { response: errorJson(403, error.message) };
    }
    return { response: errorJson(403, "Origin permintaan tidak diizinkan.") };
  }

  const getSession = deps?.getSession ?? getOperatorSession;
  const session = await getSession();
  if (!session) {
    return {
      response: errorJson(401, "Sesi operator tidak aktif atau belum login."),
    };
  }
  if (session.role !== "operator") {
    return {
      response: errorJson(
        403,
        "Akses ditolak: hanya akun operator resmi yang berwenang."
      ),
    };
  }

  return { session };
}

function mapAiErrorToResponse(error: unknown): NextResponse {
  if (error instanceof BackendUnavailableError) {
    return errorJson(503, error.message);
  }
  if (error instanceof PiiLeakDetectedError) {
    return errorJson(
      500,
      "Pengiriman ke layanan AI diblokir oleh pemeriksaan privasi internal."
    );
  }
  if (error instanceof GeminiWrapperError) {
    if (error.status === 500) {
      return errorJson(
        500,
        "Pengiriman ke layanan AI diblokir oleh pemeriksaan privasi internal."
      );
    }
    return errorJson(error.status, error.message);
  }
  return errorJson(
    500,
    "Terjadi kesalahan internal pada layanan asisten AI; alur broadcast manual tetap tersedia."
  );
}

export async function handlePostAiAnalyze(
  request: Request,
  deps?: AiRouteDeps
): Promise<NextResponse> {
  const auth = await authorizeOperatorPost(request, deps);
  if ("response" in auth) {
    return auth.response;
  }
  const { session } = auth;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return errorJson(400, "Payload permintaan analisis AI tidak valid.");
  }

  const parsed = aiAnalyzeRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return errorJson(
      400,
      parsed.error.issues[0]?.message ?? "Validasi permintaan analisis AI gagal."
    );
  }

  const input = parsed.data;
  if (
    input.kabupatenId !== "all" &&
    !session.allowedKabupatenIds.includes(input.kabupatenId)
  ) {
    return errorJson(
      403,
      "Wilayah yang dipilih berada di luar cakupan izin operator."
    );
  }

  try {
    const adapter = deps?.dataAdapter ?? getDataContextAdapter();
    const knowledge = await adapter.getRegionSnapshot({
      allowedKabupatenIds: session.allowedKabupatenIds,
      kabupatenId: input.kabupatenId,
      kecamatanId: input.kecamatanId,
      useRadiusFilter: input.useRadiusFilter,
      radiusKm: input.radiusKm,
      radiusCenterLat: input.radiusCenterLat,
      radiusCenterLng: input.radiusCenterLng,
      faultMode: input.faultMode,
    });

    const analysis = await generateEvacuationAnalysis(
      knowledge,
      deps?.generateContentFn
    );

    return NextResponse.json(
      {
        analysis,
        knowledgeSummary: {
          regionLabel: knowledge.regionLabel,
          dataSourceMode: knowledge.dataSourceMode,
          magmaAvailable: knowledge.magmaAvailable,
          poskoCount: knowledge.poskoList.length,
          verifiedPoskoCount: knowledge.poskoList.filter(
            (p) => p.verificationStatus === "verified"
          ).length,
          telemetryUnavailable: knowledge.telemetryUnavailable,
        },
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error: unknown) {
    return mapAiErrorToResponse(error);
  }
}

export async function handlePostAiTemplate(
  request: Request,
  deps?: AiRouteDeps
): Promise<NextResponse> {
  const auth = await authorizeOperatorPost(request, deps);
  if ("response" in auth) {
    return auth.response;
  }
  const { session } = auth;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return errorJson(400, "Payload permintaan template AI tidak valid.");
  }

  const parsed = aiTemplateRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return errorJson(
      400,
      parsed.error.issues[0]?.message ?? "Validasi permintaan template AI gagal."
    );
  }

  const input = parsed.data;
  if (
    input.kabupatenId !== "all" &&
    !session.allowedKabupatenIds.includes(input.kabupatenId)
  ) {
    return errorJson(
      403,
      "Wilayah yang dipilih berada di luar cakupan izin operator."
    );
  }

  try {
    const adapter = deps?.dataAdapter ?? getDataContextAdapter();
    const knowledge = await adapter.getRegionSnapshot({
      allowedKabupatenIds: session.allowedKabupatenIds,
      kabupatenId: input.kabupatenId,
      kecamatanId: input.kecamatanId,
      useRadiusFilter: input.useRadiusFilter,
      radiusKm: input.radiusKm,
      radiusCenterLat: input.radiusCenterLat,
      radiusCenterLng: input.radiusCenterLng,
      faultMode: input.faultMode,
    });

    const readiness = checkTemplateDataReadiness(knowledge, input.category);
    if (!readiness.ready) {
      return errorJson(422, readiness.message, {
        code: "MISSING_REQUIRED_DATA",
        missingFields: readiness.missingFields,
      });
    }

    const template = await generateBroadcastTemplate(
      knowledge,
      input.category,
      deps?.generateContentFn
    );

    return NextResponse.json(
      { template },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error: unknown) {
    return mapAiErrorToResponse(error);
  }
}
