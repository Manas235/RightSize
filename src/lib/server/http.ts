import "server-only";

import { getTrustedProxyClientAddress } from "../http-validation";
import { getRequiredServerEnv } from "./env";

export {
  isSameOriginRequest,
  readJsonBody,
  RequestValidationError,
} from "../http-validation";

export function getRequestClientAddress(request: Request): string {
  if (process.env.NODE_ENV === "development") return "local-development";
  const address = getTrustedProxyClientAddress(
    request.headers,
    getRequiredServerEnv("TRUSTED_PROXY_SECRET"),
  );
  if (!address) {
    throw new Error("Trusted proxy authentication or canonical client IP is unavailable.");
  }
  return address;
}
