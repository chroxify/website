import { describe, expect, test } from "bun:test";
import { copyText } from "./copy";

describe("copyText", () => {
  test("writes the text and reports it copied", async () => {
    let written = "";
    const result = await copyText("a@b.c", { writeText: async (text) => void (written = text) });
    expect(result).toBe("copied");
    expect(written).toBe("a@b.c");
  });

  test("reports a refusal as failed", async () => {
    const result = await copyText("a@b.c", { writeText: () => Promise.reject(new Error("denied")) });
    expect(result).toBe("failed");
  });

  test("reports a missing clipboard as failed", async () => {
    expect(await copyText("a@b.c", undefined)).toBe("failed");
  });
});
