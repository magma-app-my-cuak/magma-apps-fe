export function setTestSessionCookie(value) {
  globalThis.__CUAK_TEST_SESSION_COOKIE__ = value ?? null;
}

export async function cookies() {
  const val = globalThis.__CUAK_TEST_SESSION_COOKIE__ ?? null;
  return {
    get(name) {
      if (name === "cuak_operator_session" && typeof val === "string") {
        return { name, value: val };
      }
      return undefined;
    },
  };
}
