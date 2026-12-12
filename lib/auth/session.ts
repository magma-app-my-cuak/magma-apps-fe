import { cookies } from "next/headers";
import {
  OPERATOR_ACCOUNTS,
  SESSION_COOKIE_NAME,
  VALID_OPERATOR_SESSIONS,
} from "@/lib/auth/constants";
import type { OperatorSession } from "@/types/cuak";

export { SESSION_COOKIE_NAME };

export async function getOperatorSession(): Promise<OperatorSession | null> {
  const cookieStore = await cookies();
  const rawValue = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!rawValue || !VALID_OPERATOR_SESSIONS.has(rawValue)) {
    return null;
  }

  return OPERATOR_ACCOUNTS[rawValue as "operator_lumajang" | "operator_sleman"];
}
