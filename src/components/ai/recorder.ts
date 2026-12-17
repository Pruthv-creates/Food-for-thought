/**
 * Records one sentence and stops by itself when the student stops talking (D-029).
 * Used when the browser's own speech recognition is missing or can't connect.
 */
const MAX_MS = 20_000;
/** A pause this long ends the sentence. Shorter ones happen while thinking of the next detail. */
const PAUSE_MS = 1_800;
const NOTHING_MS = 7_000;
const TICK_MS = 100;
/** Quietest level that can be a voice (0 to 1). In a noisy room the bar rises with the noise. */
const MIN_VOICE = 0.015;

export const canRecord = () => typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);

/** Tells speech from silence by loudness. Returns "done" after a pause, and "nothing" when nobody spoke. */
export function silenceDetector(startedAt: number) {
  let noise = Infinity;
  let lastVoice: number | null = null;
  return (level: number, now: number): "listening" | "done" | "nothing" => {
    noise = Math.min(noise, level);
    if (level > Math.max(MIN_VOICE, noise * 3)) lastVoice = now;
    if (lastVoice === null) return now - startedAt >= NOTHING_MS ? "nothing" : "listening";
    return now - lastVoice >= PAUSE_MS ? "done" : "listening";
  };
}

export type Recording = { stop: () => void; abort: () => void };

/** Resolves once the microphone is on. `onEnd` gets the sound, or null when nobody spoke. Rejects when the microphone is refused. */
export async function record(onEnd: (audio: Blob | null) => void): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const mimeType = ["audio/webm;codecs=opus", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
  const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32_000 });
  const parts: Blob[] = [];
  let spoke = true;
  let aborted = false;

  const sound = new AudioContext();
  const meter = sound.createAnalyser();
  sound.createMediaStreamSource(stream).connect(meter);
  const samples = new Float32Array(meter.fftSize);
  const hear = silenceDetector(performance.now());
  const timer = setInterval(() => {
    if (sound.state !== "running") return; // no level to go by: the student taps Done, or the time runs out
    meter.getFloatTimeDomainData(samples);
    const heard = hear(Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length), performance.now());
    if (heard === "listening") return;
    spoke = heard === "done";
    stop();
  }, TICK_MS);
  const limit = setTimeout(() => stop(), MAX_MS);

  function stop() {
    if (recorder.state !== "inactive") recorder.stop();
  }
  recorder.ondataavailable = (e) => parts.push(e.data);
  recorder.onstop = () => {
    clearInterval(timer);
    clearTimeout(limit);
    stream.getTracks().forEach((t) => t.stop()); // turns the browser's recording light off
    void sound.close();
    if (!aborted) onEnd(spoke ? new Blob(parts, { type: recorder.mimeType }) : null);
  };
  recorder.start();
  return {
    stop,
    abort: () => {
      aborted = true;
      stop();
    },
  };
}
