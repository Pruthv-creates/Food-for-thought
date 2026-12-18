import type { ShareCard } from "./slides";

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1920;

/** Draws the 1080×1920 picture. Plain canvas, so nothing is uploaded anywhere. */
export function drawCard(ctx: CanvasRenderingContext2D, card: ShareCard, fontFamily: string): void {
  const font = (weight: number, size: number) => `${weight} ${size}px ${fontFamily}`;
  const left = 96;
  const width = CARD_WIDTH - left * 2;

  ctx.fillStyle = "#fc8019";
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  for (const [x, y, r, colour] of [
    [1000, 180, 360, "#ff9b45"],
    [60, 1800, 420, "#ff9b45"],
    [930, 1640, 130, "#ff5c8a"],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
  }

  // Sized so that the longest case fits: a four-line dish and all five facts
  ctx.textBaseline = "top";
  ctx.fillStyle = "#1c1c1c";
  ctx.font = font(700, 44);
  ctx.fillText("Food Wrapped", left, 150);
  ctx.font = font(800, 104);
  ctx.fillText(card.title, left, 215, width);

  let y = 420;
  if (card.dish) {
    ctx.font = font(700, 44);
    ctx.fillText("Top dish", left, y);
    y += 66;
    ctx.font = font(800, 112);
    for (const line of wrapText(ctx, card.dish, width).slice(0, 4)) {
      ctx.fillText(line, left, y, width);
      y += 122;
    }
    y += 48;
  }

  for (const fact of card.facts) {
    ctx.fillStyle = "#fff7f2";
    ctx.beginPath();
    ctx.roundRect(left, y, width, 128, 32);
    ctx.fill();
    ctx.fillStyle = "#1c1c1c";
    ctx.font = font(600, 38);
    ctx.fillText(fact.label, left + 40, y + 45, width / 2 + 60);
    ctx.font = font(800, 60);
    ctx.textAlign = "right";
    ctx.fillText(fact.value, left + width - 40, y + 34, width / 2 - 100);
    ctx.textAlign = "left";
    y += 146;
  }

  ctx.fillStyle = "#1c1c1c";
  ctx.font = font(800, 48);
  ctx.fillText("Swiggy Campus", left, 1790);
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines[lines.length - 1];
    if (last && ctx.measureText(`${last} ${word}`).width <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}
