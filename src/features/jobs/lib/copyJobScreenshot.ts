import type { Job } from "../types/job";
import { splitNoteLabels } from "./parseJobs";

const FONT_FAMILY = `"Inter", "Hiragino Kaku Gothic ProN", "Noto Sans JP", system-ui, sans-serif`;
const CARD_PADDING = 16;
const CONTENT_GAP = 12;
const CHIP_GAP = 6;
const SHADOW_PADDING = 14;

const LOCATION_COLORS = [
  { bg: "#dbeafe", text: "#1d4ed8" },
  { bg: "#fce7f3", text: "#be185d" },
  { bg: "#d1fae5", text: "#047857" },
  { bg: "#fef3c7", text: "#b45309" },
  { bg: "#f3e8ff", text: "#7e22ce" },
  { bg: "#cffafe", text: "#0e7490" },
  { bg: "#ffe4e6", text: "#be123c" },
  { bg: "#e0e7ff", text: "#4338ca" },
  { bg: "#ecfccb", text: "#4d7c0f" },
  { bg: "#ffedd5", text: "#c2410c" },
];

function font(size: number, weight = 400): string {
  return `${weight} ${size}px ${FONT_FAMILY}`;
}

function locationColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return LOCATION_COLORS[hash % LOCATION_COLORS.length];
}

function statusColors(status: string) {
  const s = status.trim().toLowerCase();
  if (s === "stop") return { border: "#fca5a5", bg: "#fef2f2" };
  if (status.trim() === "募集") return { border: "#86efac", bg: "#f0fdf4" };
  return { border: "#e2e8f0", bg: "#ffffff" };
}

function levelColors(level: string) {
  if (level === "N2") return { bg: "#d1fae5", text: "#047857" };
  if (level === "N3") return { bg: "#fef3c7", text: "#b45309" };
  if (level === "N4+") return { bg: "#e0f2fe", text: "#0369a1" };
  return { bg: "#f1f5f9", text: "#475569" };
}

function priorityColor(priority: string): string {
  if (priority.includes("急募")) return "#dc2626";
  if (priority.includes("おすすめ")) return "#d97706";
  return "#94a3b8";
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  fill: string,
  stroke?: string
) {
  roundedRect(ctx, x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawDivider(ctx: CanvasRenderingContext2D, x: number, y: number, width: number) {
  ctx.strokeStyle = "#f1f5f9";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + 0.5);
  ctx.lineTo(x + width, y + 0.5);
  ctx.stroke();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;

  let next = text;
  while (next.length > 0 && ctx.measureText(`${next}...`).width > maxWidth) {
    next = next.slice(0, -1);
  }
  return next ? `${next}...` : "...";
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return ["—"];

  const hasSpaces = /\s/.test(clean);
  const tokens = hasSpaces ? clean.split(/(\s+)/).filter(Boolean) : Array.from(clean);
  const lines: string[] = [];
  let line = "";

  for (const token of tokens) {
    const candidate = hasSpaces ? `${line}${token}` : `${line}${token}`;
    if (!line || ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
      continue;
    }

    lines.push(line.trim());
    line = token.trimStart();
  }

  if (line.trim()) lines.push(line.trim());
  return lines.length > 0 ? lines : ["—"];
}

function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  canvasFont: string
) {
  ctx.font = canvasFont;
  ctx.fillStyle = color;
  ctx.textBaseline = "top";
  ctx.fillText(text, x, y);
}

function chipWidth(ctx: CanvasRenderingContext2D, text: string, canvasFont: string, px: number): number {
  ctx.font = canvasFont;
  return Math.ceil(ctx.measureText(text).width + px * 2);
}

function fitChipText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  canvasFont: string,
  px: number
): string {
  ctx.font = canvasFont;
  return truncateText(ctx, text, Math.max(12, maxWidth - px * 2));
}

function drawChip(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  colors: { bg: string; text: string; border?: string },
  options: { canvasFont?: string; px?: number; height?: number; radius?: number } = {}
): number {
  const canvasFont = options.canvasFont ?? font(12, 500);
  const px = options.px ?? 8;
  const height = options.height ?? 22;
  const radius = options.radius ?? 999;
  const width = chipWidth(ctx, text, canvasFont, px);

  fillRoundedRect(ctx, x, y, width, height, radius, colors.bg, colors.border);
  drawText(ctx, text, x + px, y + Math.round((height - 12) / 2), colors.text, canvasFont);
  return width;
}

function drawOrderCodeChip(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number
): number {
  const canvasFont = font(12, 800);
  const px = 8;
  const height = 22;
  const fittedText = fitChipText(ctx, text, maxWidth, canvasFont, px);
  const width = chipWidth(ctx, fittedText, canvasFont, px);

  fillRoundedRect(ctx, x, y, width, height, 999, "#EF4444");
  let textX = x + px;
  for (const part of fittedText.split(/(\d+)/)) {
    if (!part) continue;
    drawText(ctx, part, textX, y + Math.round((height - 12) / 2), /^\d+$/.test(part) ? "#fde047" : "#ffffff", canvasFont);
    ctx.font = canvasFont;
    textX += ctx.measureText(part).width;
  }
  return width;
}

function chipRowsHeight(
  ctx: CanvasRenderingContext2D,
  texts: string[],
  maxWidth: number,
  canvasFont = font(12, 500),
  px = 8,
  height = 22
): number {
  if (texts.length === 0) return 0;

  let rows = 1;
  let rowWidth = 0;
  for (const text of texts) {
    const fittedText = fitChipText(ctx, text, maxWidth, canvasFont, px);
    const width = chipWidth(ctx, fittedText, canvasFont, px);
    if (rowWidth > 0 && rowWidth + CHIP_GAP + width > maxWidth) {
      rows++;
      rowWidth = width;
    } else {
      rowWidth = rowWidth ? rowWidth + CHIP_GAP + width : width;
    }
  }
  return rows * height + (rows - 1) * CHIP_GAP;
}

function drawChipRows(
  ctx: CanvasRenderingContext2D,
  chips: Array<{ text: string; colors: { bg: string; text: string; border?: string } }>,
  x: number,
  y: number,
  maxWidth: number,
  options: { canvasFont?: string; px?: number; height?: number; radius?: number } = {}
): number {
  const canvasFont = options.canvasFont ?? font(12, 500);
  const px = options.px ?? 8;
  const height = options.height ?? 22;
  const radius = options.radius ?? 999;
  let cursorX = x;
  let cursorY = y;

  chips.forEach((chip) => {
    const text = fitChipText(ctx, chip.text, maxWidth, canvasFont, px);
    const width = chipWidth(ctx, text, canvasFont, px);
    if (cursorX > x && cursorX + width > x + maxWidth) {
      cursorX = x;
      cursorY += height + CHIP_GAP;
    }
    drawChip(ctx, text, cursorX, cursorY, chip.colors, { canvasFont, px, height, radius });
    cursorX += width + CHIP_GAP;
  });

  return cursorY + height - y;
}

function measureJobCard(ctx: CanvasRenderingContext2D, job: Job, width: number): number {
  const contentWidth = width - CARD_PADDING * 2;
  let height = CARD_PADDING;

  ctx.font = font(16, 600);
  // 22px title + 4px gap + 18px priority, with a little breathing room
  // before the divider. This must stay in sync with drawJobCard below.
  const titleHeight = job.priority ? 46 : 22;
  height += Math.max(titleHeight, 22) + CONTENT_GAP + 1;

  if (job.locations.length > 0) {
    height += CONTENT_GAP + chipRowsHeight(ctx, job.locations, contentWidth) + CONTENT_GAP + 1;
  }

  const valueWidth = contentWidth - 88;
  ctx.font = font(14, 500);
  const overviewLines = wrapText(ctx, job.experience || "—", valueWidth);
  height += CONTENT_GAP + 21 * 3 + overviewLines.length * 21 + CONTENT_GAP + 1;

  const benefitTexts = [
    ...job.benefits,
    `特定技能2号 応募：${job.technicalSkill2 ? "可" : "不"}`,
  ];
  height += CONTENT_GAP + chipRowsHeight(ctx, benefitTexts, contentWidth, font(12), 8, 22);

  const noteLabels = splitNoteLabels(job.note);
  if (noteLabels.length > 0) {
    height += CONTENT_GAP + 1 + CONTENT_GAP + chipRowsHeight(ctx, noteLabels, contentWidth, font(12), 8, 22);
  }

  return Math.ceil(height + CARD_PADDING);
}

function drawJobCard(
  ctx: CanvasRenderingContext2D,
  job: Job,
  width: number,
  height: number,
  offsetX: number,
  offsetY: number
) {
  const contentWidth = width - CARD_PADDING * 2;
  const card = statusColors(job.status);

  ctx.save();
  ctx.shadowColor = "rgb(15 23 42 / 0.16)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 7;
  roundedRect(ctx, offsetX + 0.5, offsetY + 0.5, width - 1, height - 1, 12);
  ctx.fillStyle = card.bg;
  ctx.fill();
  ctx.restore();

  fillRoundedRect(ctx, offsetX + 0.5, offsetY + 0.5, width - 1, height - 1, 12, card.bg, card.border);

  let y = offsetY + CARD_PADDING;
  const x = offsetX + CARD_PADDING;

  const levelText = job.japaneseLevel || "—";
  const level = levelColors(levelText);
  const levelWidth = chipWidth(ctx, levelText, font(12, 500), 8);
  drawChip(ctx, levelText, offsetX + width - CARD_PADDING - levelWidth, y, level, { height: 22 });

  let titleX = x;
  let titleMaxWidth = contentWidth - levelWidth - 12;
  if (job.orderCode) {
    const codeFont = font(12, 800);
    ctx.font = codeFont;
    const codeWidth = drawOrderCodeChip(ctx, job.orderCode, titleX, y, Math.max(60, titleMaxWidth * 0.45));
    titleX += codeWidth + 8;
    titleMaxWidth -= codeWidth + 8;
  }

  ctx.font = font(16, 600);
  drawText(
    ctx,
    truncateText(ctx, job.businessType || "Chưa rõ loại hình", Math.max(12, titleMaxWidth)),
    titleX,
    y,
    "#0f172a",
    font(16, 600)
  );
  y += 22;

  if (job.priority) {
    // Leave a visible gap below the order-code badge. Without this offset,
    // its 22px height ended exactly where the priority status started.
    y += 4;
    drawText(ctx, job.priority, x, y, priorityColor(job.priority), font(12, 500));
    y += 18;
  }
  y += CONTENT_GAP;
  drawDivider(ctx, x, y, contentWidth);
  y += 1;

  if (job.locations.length > 0) {
    y += CONTENT_GAP;
    const locationChips = job.locations.map((loc) => ({ text: loc, colors: locationColor(loc) }));
    y += drawChipRows(ctx, locationChips, x, y, contentWidth);
    y += CONTENT_GAP;
    drawDivider(ctx, x, y, contentWidth);
    y += 1;
  }

  y += CONTENT_GAP;
  const rows = [
    ["Lương", job.salary || "—"],
    ["Số lượng", job.positions || "—"],
    ["Giới tính", job.gender || "—"],
  ] as const;
  rows.forEach(([label, value]) => {
    drawText(ctx, label, x, y, "#94a3b8", font(14));
    drawText(ctx, truncateText(ctx, value, contentWidth - 88), x + 88, y, "#1e293b", font(14, 500));
    y += 21;
  });

  drawText(ctx, "Tổng quan", x, y, "#94a3b8", font(14));
  const overviewLines = wrapText(ctx, job.experience || "—", contentWidth - 88);
  overviewLines.forEach((line, index) => {
    drawText(ctx, line, x + 88, y + index * 21, "#1e293b", font(14, 500));
  });
  y += overviewLines.length * 21 + CONTENT_GAP;
  drawDivider(ctx, x, y, contentWidth);
  y += 1 + CONTENT_GAP;

  const benefitChips = job.benefits.map((benefit) => ({
    text: benefit,
    colors: { bg: "#f5f3ff", text: "#7c3aed" },
  }));
  benefitChips.push({
    text: `特定技能2号 応募：${job.technicalSkill2 ? "可" : "不"}`,
    colors: job.technicalSkill2 ? { bg: "#dcfce7", text: "#15803d" } : { bg: "#fee2e2", text: "#b91c1c" },
  });
  y += drawChipRows(ctx, benefitChips, x, y, contentWidth, { canvasFont: font(12), radius: 4 });

  const noteLabels = splitNoteLabels(job.note);
  if (noteLabels.length > 0) {
    y += CONTENT_GAP;
    drawDivider(ctx, x, y, contentWidth);
    y += 1 + CONTENT_GAP;
    const noteChips = noteLabels.map((label) => ({
      text: label,
      colors: { bg: "#fffbeb", text: "#b45309", border: "#fde68a" },
    }));
    drawChipRows(ctx, noteChips, x, y, contentWidth, { canvasFont: font(12), radius: 999 });
  }

}

async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
        return;
      }
      reject(new Error("Không tạo được PNG từ screenshot."));
    }, "image/png");
  });
}

async function renderJobScreenshot(job: Job, requestedWidth: number): Promise<Blob> {
  if ("fonts" in document) await document.fonts.ready;

  const width = Math.max(300, Math.min(Math.ceil(requestedWidth), 560));
  const measureCanvas = document.createElement("canvas");
  const measureContext = measureCanvas.getContext("2d");
  if (!measureContext) throw new Error("Trình duyệt không hỗ trợ canvas screenshot.");

  const height = measureJobCard(measureContext, job, width);
  const scale = Math.min(window.devicePixelRatio || 1, 3);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil((width + SHADOW_PADDING * 2) * scale);
  canvas.height = Math.ceil((height + SHADOW_PADDING * 2) * scale);

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Trình duyệt không hỗ trợ canvas screenshot.");

  context.scale(scale, scale);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width + SHADOW_PADDING * 2, height + SHADOW_PADDING * 2);
  drawJobCard(context, job, width, height, SHADOW_PADDING, SHADOW_PADDING);
  return canvasToPngBlob(canvas);
}

export async function copyJobScreenshot(job: Job, requestedWidth: number): Promise<void> {
  if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
    throw new Error("Trình duyệt không hỗ trợ copy ảnh vào clipboard.");
  }

  const pngBlob = renderJobScreenshot(job, requestedWidth);
  await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob })]);
}
