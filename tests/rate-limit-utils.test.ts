import { describe, expect, it } from "vitest";
import {
  boundedRetryAfterSeconds,
  isRequestWithinLimit,
} from "../src/lib/rate-limit-utils";

describe("shared rate-limit response helpers", () => {
  it("bounds retry-after values", () => {
    expect(boundedRetryAfterSeconds(0)).toBe(1);
    expect(boundedRetryAfterSeconds(2.1)).toBe(3);
    expect(boundedRetryAfterSeconds(Number.NaN)).toBe(1);
  });

  it("accepts the configured limit inclusively and rejects over-limit counts", () => {
    expect(isRequestWithinLimit(5, 5)).toBe(true);
    expect(isRequestWithinLimit(6, 5)).toBe(false);
    expect(isRequestWithinLimit(-1, 5)).toBe(false);
  });
});
