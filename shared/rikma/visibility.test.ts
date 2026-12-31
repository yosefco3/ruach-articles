import { describe, expect, it } from "vitest";
import { RIKMA_PATHS, RIKMA_VISIBLE, rikmaVisibleIn } from "./visibility";

describe("rikma visibility", () => {
  it("is hidden in production", () => {
    expect(
      rikmaVisibleIn({ viteMode: "production", nodeEnv: "production" })
    ).toBe(false);
    expect(rikmaVisibleIn({ viteDev: false, nodeEnv: "production" })).toBe(
      false
    );
  });

  it("is hidden in tests, even when viteDev is true", () => {
    expect(rikmaVisibleIn({ viteMode: "test", nodeEnv: "test" })).toBe(false);
    expect(rikmaVisibleIn({ viteDev: true, viteMode: "test" })).toBe(false);
    expect(rikmaVisibleIn({ viteDev: true, nodeEnv: "test" })).toBe(false);
  });

  it("is visible in development", () => {
    expect(rikmaVisibleIn({ viteDev: true, viteMode: "development" })).toBe(
      true
    );
    expect(rikmaVisibleIn({ nodeEnv: "development" })).toBe(true);
  });

  it("is hidden with an empty env", () => {
    expect(rikmaVisibleIn({})).toBe(false);
  });

  it("RIKMA_VISIBLE is false under vitest", () => {
    expect(RIKMA_VISIBLE).toBe(false);
    expect(RIKMA_PATHS).toEqual(["/rikma", "/rikma/session"]);
  });
});
