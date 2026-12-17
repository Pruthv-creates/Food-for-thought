// @vitest-environment node
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/ai/transcribe/route";
import { MAX_AUDIO_BYTES, tidy } from "@/lib/ai/transcribe";

const create = vi.hoisted(() => vi.fn());
vi.mock("groq-sdk", () => {
  class APIError extends Error {
    constructor(public status: number) {
      super("groq");
    }
  }
  return { default: class { static APIError = APIError; audio = { transcriptions: { create } }; } };
});
const failure = async (status: number) => new ((await import("groq-sdk")).default.APIError as unknown as new (s: number) => Error)(status);

const send = (audio: unknown, { persona = "riya", lang = "hi" } = {}) => {
  const form = new FormData();
  if (audio) form.set("audio", audio as Blob);
  form.set("lang", lang);
  return POST(new Request("http://test/api/ai/transcribe", { method: "POST", body: form, headers: { "x-persona": persona } }), {});
};
const sound = (bytes = 10, type = "audio/webm;codecs=opus") => new File([new Uint8Array(bytes)], "speech", { type });

let logs: string[];
beforeEach(() => {
  logs = [];
  for (const m of ["info", "error"] as const) vi.spyOn(console, m).mockImplementation((line) => void logs.push(String(line)));
  create.mockReset();
  vi.stubEnv("AI_PROVIDER", "gemini");
  vi.stubEnv("GROQ_API_KEY", "test");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("POST /api/ai/transcribe", () => {
  it("returns the words and never logs them", async () => {
    create.mockResolvedValue({ text: " <|hi|> चार लोग,  जैन डिनर " });
    const res = await send(sound());
    expect(await res.json()).toEqual({ ok: true, data: { text: "चार लोग, जैन डिनर" } });
    expect(create.mock.calls[0][0]).toMatchObject({ model: "whisper-large-v3", language: "hi" });
    expect(create.mock.calls[0][0].file.name).toBe("speech.webm"); // without an extension Groq answers 400
    expect(create.mock.calls[0][0].prompt).not.toMatch(/\d/); // a number in the hint could end up in someone's budget
    expect(logs.join()).not.toMatch(/जैन/);
  });

  it("uses the second model when the first is at its limit", async () => {
    create.mockRejectedValueOnce(await failure(429)).mockResolvedValueOnce({ text: "dinner for 4" });
    expect((await (await send(sound(), { persona: "kabir", lang: "en" })).json()).data.text).toBe("dinner for 4");
    expect(create.mock.calls.map(([c]) => c.model)).toEqual(["whisper-large-v3", "whisper-large-v3-turbo"]);
  });

  it("says so when both are at their limit, and when the recording is broken", async () => {
    create.mockRejectedValue(await failure(429));
    expect((await send(sound(), { persona: "meera" })).status).toBeGreaterThanOrEqual(429);
    create.mockRejectedValue(await failure(400));
    expect((await send(sound(), { persona: "meera" })).status).toBe(400);
  });

  it("refuses anything that isn't a short recording", async () => {
    expect((await send(null)).status).toBe(400);
    expect((await send(sound(10, "image/png"))).status).toBe(400);
    expect((await send(sound(0))).status).toBe(400);
    expect((await send(sound(), { lang: "fr" })).status).toBe(400);
    expect((await send(sound(MAX_AUDIO_BYTES + 1))).status).toBe(413);
    expect(create).not.toHaveBeenCalled();
  });

  it("is off without a key and in stub mode", async () => {
    vi.stubEnv("GROQ_API_KEY", "");
    expect((await send(sound(), { persona: "ops" })).status).toBe(501);
    vi.stubEnv("GROQ_API_KEY", "test");
    vi.stubEnv("AI_PROVIDER", "stub");
    expect((await send(sound(), { persona: "ops" })).status).toBe(501);
  });

  it("allows ten a minute", async () => {
    create.mockResolvedValue({ text: "x" });
    const codes = [];
    for (let i = 0; i < 11; i++) codes.push((await send(sound(), { persona: "admin" })).status);
    expect(codes.slice(0, 10).every((c) => c === 200)).toBe(true);
    expect(codes[10]).toBe(429);
  });
});

it("keeps a transcript short", () => expect(tidy("a ".repeat(900))).toHaveLength(500));
