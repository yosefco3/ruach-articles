import { afterAll, describe, expect, it } from "vitest";
import mysql from "mysql2/promise";
import {
  getConstellationMonthlyUsage as get,
  incrementConstellationMonthlyUsage as increment,
} from "./db/constellationUsage";

const USER = 910_000_000 + (Date.now() % 90_000_000);

describe("constellation usage db access (requires MySQL)", () => {
  it("counts per user and month, also when two calls land together", async () => {
    expect(await get(USER, "2999-02")).toBe(0);
    await Promise.all([increment(USER, "2999-02"), increment(USER, "2999-02")]);
    expect(await get(USER, "2999-02")).toBe(2);
    expect(await get(USER, "2999-03")).toBe(0);
    expect(await get(USER + 1, "2999-02")).toBe(0);
  });

  afterAll(async () => {
    if (!process.env.DATABASE_URL) return;
    const conn = await mysql.createConnection(process.env.DATABASE_URL);
    await conn.query("DELETE FROM constellationAiUsage WHERE userId = ?", [
      USER,
    ]);
    await conn.end();
  });
});
