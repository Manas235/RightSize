import "server-only";

import {
  resolveRequestClientAddress,
} from "../http-validation";

export {
  isSameOriginRequest,
  readJsonBody,
  RequestValidationError,
} from "../http-validation";

export function getRequestClientAddress(
  request: Request,
  env: NodeJS.ProcessEnv = process.env,
): string {
  return resolveRequestClientAddress(request, env);
}
