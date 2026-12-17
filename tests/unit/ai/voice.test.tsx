import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { VoicePanel } from "@/components/ai/VoicePanel";
import { silenceDetector } from "@/components/ai/recorder";
import { useSpeech } from "@/components/ai/useSpeech";

/** What the fake microphone does: the test ends the recording, or refuses the permission. */
let end: (audio: Blob | null) => void;
let refuse: string | null;
let recordings: number;
let aborted: number;
vi.mock("@/components/ai/recorder", async (original) => ({
  ...(await original<typeof import("@/components/ai/recorder")>()),
  canRecord: () => true,
  record: async (onEnd: typeof end) => {
    if (refuse) throw Object.assign(new Error(), { name: refuse });
    recordings++;
    end = onEnd;
    return { stop: () => onEnd(new Blob(["sound"], { type: "audio/webm" })), abort: () => void aborted++ };
  },
}));

/** Brave, Arc and some networks: the recogniser exists but always fails. */
class OfflineRecogniser {
  static started = 0;
  onerror?: (e: { error: string }) => void;
  onend?: () => void;
  start() {
    OfflineRecogniser.started++;
    setTimeout(() => {
      this.onerror?.({ error: "network" });
      this.onend?.();
    });
  }
  stop() {}
  abort() {}
}

function Voice() {
  const [text, setText] = useState("");
  const speech = useSpeech(setText);
  return (
    <>
      <button onClick={speech.start}>Speak</button>
      {speech.listening && <VoicePanel speech={speech} />}
      {speech.error && <p role="alert">{speech.error}</p>}
      <output>{text}</output>
    </>
  );
}

let sent: FormData[];
let answer: () => Response | Promise<Response>;
beforeEach(() => {
  refuse = null;
  recordings = aborted = OfflineRecogniser.started = 0;
  sent = [];
  answer = () => Response.json({ ok: true, data: { text: "chaar logon ka dinner" } });
  const store = () => {
    const map = new Map<string, string>();
    return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) };
  };
  vi.stubGlobal("localStorage", store());
  vi.stubGlobal("sessionStorage", store());
  vi.stubGlobal("webkitSpeechRecognition", OfflineRecogniser);
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
    sent.push(init.body as FormData);
    return answer();
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const tap = (name = "Speak") => fireEvent.click(screen.getByRole("button", { name }));
const speak = () => act(async () => end(new Blob(["sound"], { type: "audio/webm" })));

describe("when the browser's recogniser can't connect (D-029)", () => {
  it("records instead, without an error message, and remembers it for the next tap", async () => {
    render(<Voice />);
    tap();
    expect(await screen.findByText(/Say it now/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    await speak();
    expect(await screen.findByText("chaar logon ka dinner")).toBeInTheDocument();
    expect(sent[0].get("lang")).toBe("hi");
    expect(sent[0].get("audio")).toBeInstanceOf(Blob);
    tap();
    await screen.findByText(/Say it now/);
    expect(OfflineRecogniser.started).toBe(1);
    expect(recordings).toBe(2);
  });

  it("records when the recogniser never starts and never says why", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.stubGlobal("webkitSpeechRecognition", class { start() {} stop() {} abort() {} });
    const permission = { state: "prompt" };
    Object.defineProperty(navigator, "permissions", { configurable: true, value: { query: async () => permission } });
    render(<Voice />);
    tap();
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(recordings).toBe(0); // the browser is still asking for the microphone
    tap("Cancel");
    permission.state = "granted";
    tap();
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(screen.getByText(/Say it now/)).toBeInTheDocument();
    expect(recordings).toBe(1);
    vi.useRealTimers();
  });

  it("records in a browser without a recogniser, and Done ends it", async () => {
    vi.stubGlobal("webkitSpeechRecognition", undefined);
    render(<Voice />);
    tap();
    await screen.findByText(/Say it now/);
    await act(async () => tap("Done"));
    expect(await screen.findByText("chaar logon ka dinner")).toBeInTheDocument();
  });

  it("sends nothing when nobody spoke or the student cancels", async () => {
    vi.stubGlobal("webkitSpeechRecognition", undefined);
    render(<Voice />);
    tap();
    await screen.findByText(/Say it now/);
    await act(async () => end(null));
    expect(screen.getByRole("alert")).toHaveTextContent("I didn't hear anything");
    tap();
    await screen.findByText(/Say it now/);
    tap("Cancel");
    expect(aborted).toBe(1);
    expect(sent).toHaveLength(0);
  });

  it.each([["NotAllowedError", /microphone is blocked/], ["NotFoundError", /No microphone/]])("explains %s", async (name, text) => {
    refuse = name;
    render(<Voice />);
    tap();
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
  });

  it("shows why when our server can't write it down", async () => {
    answer = () => Response.json({ ok: false, error: { code: "AI", message: "The speech model is busy." } }, { status: 503 });
    vi.stubGlobal("webkitSpeechRecognition", undefined);
    render(<Voice />);
    tap();
    await screen.findByText(/Say it now/);
    await speak();
    expect(await screen.findByRole("alert")).toHaveTextContent("The speech model is busy.");
  });
});

describe("when the sentence is over", () => {
  /** Feeds loudness values, one every 100 ms. Returns the answer and when it came. */
  function run(levels: number[]) {
    const hear = silenceDetector(0);
    for (const [i, level] of levels.entries()) {
      const state = hear(level, i * 100);
      if (state !== "listening") return [state, i * 100];
    }
    return ["listening"];
  }
  const quiet = (n: number) => Array<number>(n).fill(0.002);
  const voice = (n: number) => Array<number>(n).fill(0.1);

  it("waits through a short pause and stops after a long one", () => {
    expect(run([...quiet(5), ...voice(10), ...quiet(12), ...voice(10), ...quiet(30)])).toEqual(["done", 5400]);
  });
  it("gives up when nobody speaks", () => expect(run(quiet(100))).toEqual(["nothing", 7000]));
  it("does not take steady noise for a voice", () => expect(run(Array<number>(100).fill(0.01))).toEqual(["nothing", 7000]));
});
