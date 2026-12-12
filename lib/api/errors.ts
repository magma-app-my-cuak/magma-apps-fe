import axios from "axios";

export interface ApiErrorShape {
  status: number;
  message: string;
}

export function normalizeApiError(
  error: unknown,
  fallbackMessage = "Terjadi kesalahan saat menghubungi layanan."
): ApiErrorShape {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 502;
    const responseData = error.response?.data as { message?: unknown } | undefined;
    const message =
      typeof responseData?.message === "string" &&
      responseData.message.trim().length > 0
        ? responseData.message
        : fallbackMessage;

    return { status, message };
  }

  return {
    status: 500,
    message: fallbackMessage,
  };
}
