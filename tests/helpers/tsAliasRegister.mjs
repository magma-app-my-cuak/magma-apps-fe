import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, "../..");

const CANDIDATE_EXTS = ["", ".ts", ".tsx", ".mjs", ".js", "/index.ts", "/index.tsx"];

function resolveFileCandidate(absBase) {
  for (const ext of CANDIDATE_EXTS) {
    const candidate = `${absBase}${ext}`;
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return pathToFileURL(candidate).href;
    }
  }
  return null;
}

if (!globalThis.__APIMAGMA_TS_ALIAS_REGISTERED__) {
  globalThis.__APIMAGMA_TS_ALIAS_REGISTERED__ = true;
  module.registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "next/server") {
        return {
          shortCircuit: true,
          url: new URL("./mockNextServer.mjs", import.meta.url).href,
        };
      }
      if (specifier === "next/headers") {
        return {
          shortCircuit: true,
          url: new URL("./mockNextHeaders.mjs", import.meta.url).href,
        };
      }
      if (specifier.startsWith("@/")) {
        const targetUrl = resolveFileCandidate(path.join(REPO_ROOT, specifier.slice(2)));
        if (targetUrl) {
          return { shortCircuit: true, url: targetUrl };
        }
      }
      if (
        (specifier.startsWith("./") || specifier.startsWith("../")) &&
        context.parentURL?.startsWith(pathToFileURL(REPO_ROOT).href)
      ) {
        const parentDir = path.dirname(fileURLToPath(context.parentURL));
        const targetUrl = resolveFileCandidate(path.resolve(parentDir, specifier));
        if (targetUrl) {
          return { shortCircuit: true, url: targetUrl };
        }
      }
      return nextResolve(specifier, context);
    },
  });
}
