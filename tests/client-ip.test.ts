import { describe, expect, it } from "vitest";
import {
  getTrustedProxyClientAddress,
  getVercelClientAddress,
  canonicalizeIpAddress,
  inspectVercelClientAddress,
  ClientIpResolutionError,
  resolveRequestClientAddress,
} from "../src/lib/http-validation";

describe("production client-IP detection", () => {
  it("canonicalizes equivalent IPv6 representations for stable identities", () => {
    expect(canonicalizeIpAddress("2001:0db8:0:0:0:0:0:1"))
      .toBe("2001:db8::1");
    expect(canonicalizeIpAddress("2001:db8::1"))
      .toBe("2001:db8::1");
    expect(canonicalizeIpAddress("0:0:0:0:0:ffff:c000:280"))
      .toBe("::ffff:c000:280");
  });

  it("successfully resolves Vercel mode in production", () => {
    const request = new Request("https://tokenwise.example/api", {
      headers: { "x-vercel-forwarded-for": "203.0.113.42" },
    });
    expect(resolveRequestClientAddress(request, {
      NODE_ENV: "production",
      CLIENT_IP_MODE: "vercel",
      VERCEL: "1",
    })).toBe("203.0.113.42");
  });

  it("rejects missing and malformed Vercel headers through the full resolver", () => {
    expect(() => resolveRequestClientAddress(
      new Request("https://tokenwise.example/api"),
      { NODE_ENV: "production", CLIENT_IP_MODE: "vercel", VERCEL: "1" },
    )).toThrow();
    expect(() => resolveRequestClientAddress(
      new Request("https://tokenwise.example/api", {
        headers: { "x-vercel-forwarded-for": "not-an-ip" },
      }),
      { NODE_ENV: "production", CLIENT_IP_MODE: "vercel", VERCEL: "1" },
    )).toThrow();
  });

  it("returns sanitized Vercel IP diagnostic codes", () => {
    expect(inspectVercelClientAddress(new Headers()))
      .toEqual({ address: null, code: "missing_ip_headers" });
    expect(inspectVercelClientAddress(new Headers({
      "x-vercel-forwarded-for": "not-an-ip",
    })))
      .toEqual({ address: null, code: "malformed_ip_header" });
    expect(inspectVercelClientAddress(new Headers({
      "x-vercel-forwarded-for": "203.0.113.42",
      "x-forwarded-for": "198.51.100.10",
    })))
      .toEqual({ address: null, code: "conflicting_ip_headers" });
  });

  it("distinguishes missing Vercel deployment markers", () => {
    try {
      resolveRequestClientAddress(
        new Request("https://tokenwise.example/api", {
          headers: { "x-vercel-forwarded-for": "203.0.113.42" },
        }),
        { NODE_ENV: "production", CLIENT_IP_MODE: "vercel" },
      );
      throw new Error("Expected resolution to fail.");
    } catch (error) {
      expect(error).toBeInstanceOf(ClientIpResolutionError);
      expect((error as ClientIpResolutionError).code).toBe("vercel_marker_missing");
    }
  });

  it("rejects unsupported client-IP modes", () => {
    expect(() => resolveRequestClientAddress(
      new Request("https://tokenwise.example/api"),
      { NODE_ENV: "production", CLIENT_IP_MODE: "unexpected" },
    )).toThrow();
  });

  it("accepts valid Vercel IPv4 and IPv6 addresses", () => {
    expect(getVercelClientAddress(new Headers({
      "x-vercel-forwarded-for": "203.0.113.42",
    }))).toBe("203.0.113.42");
    expect(getVercelClientAddress(new Headers({
      "x-forwarded-for": "2001:db8::1",
    }))).toBe("2001:db8::1");
  });

  it("rejects missing, malformed, ambiguous and conflicting Vercel IP headers", () => {
    expect(getVercelClientAddress(new Headers())).toBeNull();
    expect(getVercelClientAddress(new Headers({
      "x-vercel-forwarded-for": "not-an-ip",
    }))).toBeNull();
    expect(getVercelClientAddress(new Headers({
      "x-vercel-forwarded-for": "203.0.113.42, 198.51.100.10",
    }))).toBeNull();
    expect(getVercelClientAddress(new Headers({
      "x-vercel-forwarded-for": "203.0.113.42",
      "x-forwarded-for": "198.51.100.10",
    }))).toBeNull();
  });

  it("ignores spoofed forwarding and proxy activation headers", () => {
    expect(getVercelClientAddress(new Headers({
      "x-vercel-forwarded-for": "203.0.113.42",
      "x-real-ip": "198.51.100.10",
      "x-forwarded-for": "203.0.113.42",
      "client-ip-mode": "vercel",
      "x-tokenwise-proxy-auth": "attacker",
    }))).toBe("203.0.113.42");
    expect(getVercelClientAddress(new Headers({
      "x-real-ip": "203.0.113.42",
      "client-ip-mode": "vercel",
    }))).toBeNull();

    const request = new Request("https://tokenwise.example/api", {
      headers: { "client-ip-mode": "vercel", "x-forwarded-for": "203.0.113.42" },
    });
    expect(() => resolveRequestClientAddress(request, {
      NODE_ENV: "production",
      CLIENT_IP_MODE: "reverse-proxy",
      TRUSTED_PROXY_SECRET: "proxy-secret",
    })).toThrow();
  });

  it("preserves non-Vercel authenticated proxy behavior", () => {
    expect(getTrustedProxyClientAddress(new Headers({
      "x-tokenwise-proxy-auth": "proxy-secret",
      "x-real-ip": "2001:db8::5",
    }), "proxy-secret")).toBe("2001:db8::5");
    expect(getTrustedProxyClientAddress(new Headers({
      "x-tokenwise-proxy-auth": "wrong",
      "x-real-ip": "203.0.113.42",
    }), "proxy-secret")).toBeNull();

    const request = new Request("https://tokenwise.example/api", {
      headers: {
        "x-tokenwise-proxy-auth": "proxy-secret",
        "x-real-ip": "203.0.113.42",
      },
    });
    expect(resolveRequestClientAddress(request, {
      NODE_ENV: "production",
      CLIENT_IP_MODE: "reverse-proxy",
      TRUSTED_PROXY_SECRET: "proxy-secret",
    })).toBe("203.0.113.42");
  });

  it("rejects invalid proxy authentication and Vercel mode outside Vercel", () => {
    const request = new Request("https://tokenwise.example/api", {
      headers: {
        "x-tokenwise-proxy-auth": "wrong",
        "x-real-ip": "203.0.113.42",
      },
    });
    expect(() => resolveRequestClientAddress(request, {
      NODE_ENV: "production",
      CLIENT_IP_MODE: "reverse-proxy",
      TRUSTED_PROXY_SECRET: "proxy-secret",
    })).toThrow();

    expect(() => resolveRequestClientAddress(new Request("https://tokenwise.example/api", {
      headers: { "x-vercel-forwarded-for": "203.0.113.42" },
    }), {
      NODE_ENV: "production",
      CLIENT_IP_MODE: "vercel",
    })).toThrow();
  });

  it("preserves development behavior", () => {
    expect(resolveRequestClientAddress(new Request("http://localhost/api"), {
      NODE_ENV: "development",
    })).toBe("local-development");
  });
});
