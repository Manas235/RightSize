import "server-only";

export class ServerConfigurationError extends Error {
  constructor(readonly variable: string) {
    super(`Server configuration is missing ${variable}.`);
    this.name = "ServerConfigurationError";
  }
}

export function getRequiredServerEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new ServerConfigurationError(name);
  }
  return value;
}
