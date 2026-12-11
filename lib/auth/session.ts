import { cookies } from "next/headers";
import { OPERATOR_PROFILES } from "@/lib/data/simulationDataset";
import type { OperatorSession } from "@/types/cuak";

export const SESSION_COOKIE_NAME = "cuak_operator_session";

type ProfileKey = keyof typeof OPERATOR_PROFILES;

function isProfileKey(value: string): value is ProfileKey {
  return value in OPERATOR_PROFILES;
}

export async function getOperatorSession(): Promise<OperatorSession | null> {
  const cookieStore = await cookies();
  const rawValue = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!rawValue || !isProfileKey(rawValue)) {
    return null;
  }

  return OPERATOR_PROFILES[rawValue];
}
