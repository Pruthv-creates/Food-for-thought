/** Image rules shared by the API and the /reel screen. */
import type { AIImage } from "../types";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Trusts the file's first bytes, not its name or the type the browser sent. */
export function imageType(bytes: Uint8Array): AIImage["mime"] | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}
