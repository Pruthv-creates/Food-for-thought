"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Transcript } from "@/contracts/ai";
import { callApi, messageOf } from "./api";
import { canRecord, record, type Recording } from "./recorder";

/**
 * Speech to text, in two ways:
 * 1. The browser's own recogniser (Web Speech API): free, with live text (D-026).
 * 2. A recording that our server has written down by Groq, when the browser has no recogniser or it can't connect.
 *    Brave, Arc and some networks report "network" although they are online (D-029).
 */
export type VoiceLang = "hi-IN" | "en-IN";
const LANG_KEY = "voice-lang";
/** Set for this tab once the browser's recogniser has failed, so the next tap doesn't wait for it to fail again. */
const RECORD_KEY = "voice-record";

/** TypeScript has no types for this API yet. Only what we use. */
type Recogniser = {
  lang: string;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type SpeechWindow = { SpeechRecognition?: new () => Recogniser; webkitSpeechRecognition?: new () => Recogniser };
const recogniserClass = () => {
  const w = window as unknown as SpeechWindow;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

const NOTHING_HEARD = "I didn't hear anything. Tap the mic and try again.";
const ERRORS: Record<string, string> = {
  "no-speech": NOTHING_HEARD,
  "not-allowed": "The microphone is blocked. Allow it in your browser settings, or type instead.",
  "service-not-allowed": "This browser doesn't allow voice typing. You can type instead.",
  "audio-capture": "No microphone was found. You can type instead.",
  network: "This browser can't turn speech into text. Open the page in Chrome, or type instead.",
};
const FAILED = "Voice didn't work this time. Try again, or type instead.";
/** Recording does not depend on the browser's speech service, so it can take over after these. */
const SERVICE_DOWN = ["network", "service-not-allowed", "language-not-supported"];
/** Some browsers have the recogniser but it never starts and never reports an error. */
const START_MS = 3_000;
const micAllowed = async () => {
  const status = await navigator.permissions?.query({ name: "microphone" as PermissionName }).catch(() => null);
  return status?.state === "granted"; // while the browser is still asking, a late start is normal
};
const nothingChanges = () => () => {};

/** off; live: the browser writes along; recording: we only have sound; writing: our server turns it into text. */
export type VoiceState = "off" | "live" | "recording" | "writing";
type Session = { stop: () => void; abort: () => void };

/** `onText` gets the sentence once the student stops talking. Nothing is sent when they cancel. */
export function useSpeech(onText: (text: string) => void) {
  const supported = useSyncExternalStore(nothingChanges, () => Boolean(recogniserClass()) || canRecord(), () => false);
  const [state, setState] = useState<VoiceState>("off");
  const [heard, setHeard] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<VoiceLang>("hi-IN");
  const active = useRef<Session | null>(null);
  const deliver = useRef(onText);
  useEffect(() => {
    deliver.current = onText;
  }, [onText]);

  /** Forgets the current session first, so its late events are ignored. */
  const cancel = useCallback(() => {
    const session = active.current;
    active.current = null;
    session?.abort();
    setState("off");
  }, []);
  useEffect(() => cancel, [cancel]);

  function end(problem: string | null, text = "") {
    active.current = null;
    setState("off");
    if (problem || !text) setError(problem ?? NOTHING_HEARD);
    else deliver.current(text);
  }

  function start(wanted?: VoiceLang) {
    cancel();
    const language = wanted ?? (localStorage.getItem(LANG_KEY) === "en-IN" ? "en-IN" : "hi-IN");
    setLang(language);
    setHeard("");
    setError(null);
    const Recognition = recogniserClass();
    if (Recognition && !(canRecord() && sessionStorage.getItem(RECORD_KEY))) listen(new Recognition(), language);
    else if (canRecord()) void startRecording(language);
  }

  function listen(r: Recogniser, language: VoiceLang) {
    let text = "";
    let failure: string | null = null;
    const recordInstead = () => {
      sessionStorage.setItem(RECORD_KEY, "1");
      setHeard("");
      void startRecording(language);
    };
    const silent = setTimeout(async () => {
      if (!canRecord() || !(await micAllowed()) || active.current !== r || text) return;
      active.current = null;
      r.abort();
      recordInstead();
    }, START_MS);
    r.onstart = () => clearTimeout(silent);
    r.lang = language;
    r.interimResults = true;
    r.onresult = (e) => {
      if (active.current !== r) return;
      text = Array.from(e.results, (result) => result[0].transcript.trim()).join(" ").trim();
      setHeard(text);
    };
    r.onerror = (e) => {
      failure = e.error;
    };
    r.onend = () => {
      clearTimeout(silent);
      if (active.current !== r) return;
      if (failure && SERVICE_DOWN.includes(failure) && canRecord()) recordInstead();
      else end(failure && (ERRORS[failure] ?? FAILED), text);
    };
    active.current = r;
    try {
      r.start();
      setState("live");
    } catch {
      end(FAILED);
    }
  }

  async function startRecording(language: VoiceLang) {
    let recording: Recording | null = null;
    const session: Session = { stop: () => recording?.stop(), abort: () => recording?.abort() };
    active.current = session;
    try {
      recording = await record((audio) => void write(session, audio, language));
    } catch (e) {
      const name = e instanceof Error ? e.name : "";
      if (active.current === session) end(name === "NotAllowedError" ? ERRORS["not-allowed"] : name === "NotFoundError" ? ERRORS["audio-capture"] : FAILED);
      return;
    }
    if (active.current === session) setState("recording");
    else recording.abort(); // cancelled while the browser was asking for permission
  }

  async function write(session: Session, audio: Blob | null, language: VoiceLang) {
    if (active.current !== session) return;
    if (!audio?.size) return end(null);
    setState("writing");
    const form = new FormData();
    form.set("audio", audio, "speech");
    form.set("lang", language === "en-IN" ? "en" : "hi");
    try {
      const { text } = await callApi("/api/ai/transcribe", Transcript, form);
      if (active.current === session) end(null, text);
    } catch (e) {
      if (active.current === session) end(messageOf(e));
    }
  }

  function changeLang(next: VoiceLang) {
    localStorage.setItem(LANG_KEY, next);
    start(next);
  }

  return {
    supported, state, listening: state !== "off", heard, error, lang, changeLang, cancel,
    start: () => start(),
    /** "I'm done talking": ends at once and sends what was heard. */
    finish: () => active.current?.stop(),
  };
}
