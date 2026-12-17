/** What the student gave us → what /api/ai/reel accepts. */
import type { ReelTextRequest } from "@/contracts/ai";
import { MAX_IMAGE_BYTES } from "@/lib/ai/reel/image";

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
/** Larger files are made smaller first, because the host refuses requests over 4.5 MB. */
const SHRINK_ABOVE = 1024 * 1024;
const MAX_EDGE = 1280;

/** A message to show, or null when the file can be sent. */
export function fileProblem(file: Pick<File, "type" | "size">): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return "Use a JPG, PNG or WebP screenshot.";
  if (file.size > MAX_IMAGE_BYTES) return "That image is over 5 MB. Try a smaller screenshot.";
  return null;
}

/** Small files go as they are. If the browser can't redraw a large one, the original is sent. */
export async function shrink(file: File): Promise<Blob> {
  if (file.size <= SHRINK_ABOVE) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise<Blob>((done) => canvas.toBlob((b) => done(b ?? file), "image/jpeg", 0.85));
  } catch {
    return file;
  }
}

/** One box takes a link, a caption or a dish name. A few plain words are a dish, which needs no AI. */
export function readText(text: string): ReelTextRequest | { problem: string } {
  const link = /https?:\/\/\S+/i.exec(text)?.[0];
  const rest = text.replace(/https?:\/\/\S+/gi, " ").replace(/\s+/g, " ").trim();
  if (rest.length < 2) return { problem: link ? "We can't open reel links. Paste the caption too, or add a screenshot." : "Paste the caption, or type a dish name." };
  if (!link && !/[#@]/.test(rest) && rest.split(" ").length <= 4 && rest.length <= 80) return { dish: rest };
  return { caption: rest.slice(0, 2000), ...(link && URL.canParse(link) ? { link: link.slice(0, 2000) } : {}) };
}
