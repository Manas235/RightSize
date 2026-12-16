import { createHash, randomBytes } from "node:crypto";

const publicTokenPattern = /^[A-Za-z0-9_-]{43}$/;

export function createPublicReportToken(): string {
  return randomBytes(32).toString("base64url");
}

export function isValidPublicReportToken(token: string): boolean {
  return publicTokenPattern.test(token);
}

export function hashPublicReportToken(token: string): string {
  if (!isValidPublicReportToken(token)) {
    throw new Error("Public report token is invalid.");
  }
  return createHash("sha256").update(token).digest("hex");
}
