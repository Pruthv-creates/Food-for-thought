// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { groqClient } from "@/lib/ai/providers/groq";

/** The real SDK on a fake network. */
const fetchMock = vi.fn<typeof fetch>();
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const req = { system: "s", user: "u", jsonSchema: { type: "object" }, temperature: 0 };

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("GROQ_API_KEY", "test");
  vi.stubEnv("GROQ_MODEL", "m");
  vi.stubEnv("GROQ_VISION_MODEL", "v");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("groq provider", () => {
  it("sends the schema and the image, and reads the answer", async () => {
    fetchMock.mockResolvedValue(reply(200, { choices: [{ message: { content: "{}" } }], usage: { prompt_tokens: 3, completion_tokens: 2 } }));
    expect(await groqClient().complete({ ...req, image: { base64: "QUJD", mime: "image/png" } })).toEqual({ text: "{}", inputTokens: 3, outputTokens: 2 });
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body).toMatchObject({ model: "v", response_format: { type: "json_schema", json_schema: { strict: true, schema: { type: "object" } } } });
    expect(body.messages[1].content[1].image_url.url).toBe("data:image/png;base64,QUJD");
  });

  it("uses the text model when there is no image", async () => {
    fetchMock.mockResolvedValue(reply(200, { choices: [{ message: { content: "{}" } }] }));
    await groqClient().complete(req);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({ model: "m", messages: [{ role: "system" }, { role: "user", content: "u" }] });
  });

  it("treats an answer that broke the schema as a bad answer, not an outage", async () => {
    fetchMock.mockResolvedValue(reply(400, { error: { message: "Failed", code: "json_validate_failed" } }));
    expect((await groqClient().complete(req)).text).toBe("");
  });

  it.each([
    [401, 501, /GROQ_API_KEY was rejected/],
    [404, 501, /GROQ_MODEL/],
    [429, 429, /busy/],
    [503, 503, /not responding/],
  ])("maps %s to %s without retrying", async (status, shown, message) => {
    fetchMock.mockResolvedValue(reply(status, { error: { message: "x" } }));
    const error = await groqClient().complete(req).catch((e) => e);
    expect(error).toMatchObject({ status: shown });
    expect(error.message).toMatch(message);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
