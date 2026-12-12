import axios, { type AxiosInstance } from "axios";

/**
 * Creates a hardened server-side Axios client for allowlisted external APIs.
 */
export function createExternalClient(
  baseURL: string | undefined,
  envName: string,
  headers: Record<string, string> = {}
): AxiosInstance {
  if (!baseURL) {
    throw new Error(`Missing ${envName}`);
  }

  const url = new URL(baseURL);
  if (url.protocol !== "https:" && process.env.NODE_ENV === "production") {
    throw new Error(`${envName} must use HTTPS`);
  }

  return axios.create({
    baseURL: url.toString().replace(/\/$/, ""),
    headers: {
      Accept: "application/json",
      ...headers,
    },
    timeout: 10000,
  });
}
