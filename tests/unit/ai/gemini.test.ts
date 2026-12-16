// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { geminiClient } from "@/lib/ai/providers/gemini";

const create = vi.hoisted(() => vi.fn());
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    interactions = { create };
  },
}));

const req = { system: "s", user: "u", jsonSchema: {}, temperature: 0 };
const httpError = (status: number, message = "nope") => Object.assign(new Error(message), { status });

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  create.mockReset();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("gemini provider", () => {
  it("tries a busy model once more, without the SDK's long retries", async () => {
    create.mockRejectedValueOnce(httpError(503)).mockResolvedValueOnce({ output_text: "{}" });
    expect(await geminiClient("m").complete(req)).toMatchObject({ text: "{}" });
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[0][1]).toMatchObject({ retries: { strategy: "none" } });
  });

  it("hands over straight away when there is a backup", async () => {
    create.mockRejectedValue(httpError(503));
    await expect(geminiClient("m", { hasBackup: true }).complete(req)).rejects.toMatchObject({ status: 503 });
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][1]).toMatchObject({ timeout_ms: 8_000 });
  });

  it("gives up after the second busy answer", async () => {
    create.mockRejectedValue(httpError(503));
    await expect(geminiClient("m").complete(req)).rejects.toMatchObject({ status: 503 });
    expect(create).toHaveBeenCalledTimes(2);
  });

  it.each([
    [429, "quota", 429],
    [400, "API key not valid", 501],
    [undefined, "timed out", 503],
  ])("does not retry %s (%s)", async (status, message, shown) => {
    create.mockRejectedValue(Object.assign(new Error(message), { status }));
    await expect(geminiClient("m").complete(req)).rejects.toMatchObject({ status: shown });
    expect(create).toHaveBeenCalledTimes(1);
  });
});
