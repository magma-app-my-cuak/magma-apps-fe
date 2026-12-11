import { z } from "zod";

export const loginPayloadSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, "Masukkan email atau username operator minimal 3 karakter."),
  passcode: z
    .string()
    .min(6, "Kata sandi minimal 6 karakter."),
  scenarioProfile: z.enum([
    "operator_lumajang",
    "operator_sleman",
    "mobile_denied",
  ]),
});

export type LoginPayloadInput = z.infer<typeof loginPayloadSchema>;

export const broadcastPayloadSchema = z.object({
  internalTitle: z
    .string()
    .trim()
    .min(3, "Judul internal minimal 3 karakter.")
    .max(80, "Judul internal maksimal 80 karakter."),
  category: z.enum([
    "hazard_info",
    "checkin_request",
    "evacuation_instruction",
    "post_change",
  ]),
  messageBody: z
    .string()
    .trim()
    .min(10, "Isi pesan SMS minimal 10 karakter.")
    .max(459, "Panjang pesan maksimal 3 segmen SMS (459 karakter)."),
  regionLabel: z.string().trim().min(2),
  recipientIds: z
    .array(z.string().trim().min(1))
    .min(1, "Minimal harus ada 1 penerima valid.")
    .max(25, "Mode simulasi dibatasi maksimal 25 penerima per batch."),
  includeStaleGps: z.boolean(),
  simulateGatewayOffline: z.boolean().optional(),
});

export type BroadcastPayloadInput = z.infer<typeof broadcastPayloadSchema>;
