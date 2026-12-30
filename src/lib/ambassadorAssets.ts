/**
 * Professional Canvas & PDF Generators for:
 * 1. Official Ambassador Poster (1080×1350 PNG) with uploaded photo
 * 2. Sharp Unique Ambassador ID Card (680×1080 PNG + PDF) with scannable QR code & ID number
 * 3. Gold-bordered Milestone Certificates (1400×990 PNG + PDF) with scannable QR verification code
 */

import QRCode from "qrcode";
import { jsPDF } from "jspdf";
import aadhyraLogoSrc from "@/assets/aadhyra-logo.png";
import {
  AMBASSADOR_LEADER_QUOTE,
  AMBASSADOR_TASKS,
  type AmbassadorRecord,
} from "@/lib/ambassadorStore";

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(() => resolve(null), 3500);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.width / img.height;
  const targetRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (imgRatio > targetRatio) {
    sw = img.height * targetRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / targetRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawInitialsAvatar(
  ctx: CanvasRenderingContext2D,
  name: string,
  cx: number,
  cy: number,
  radius: number
) {
  const grad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  grad.addColorStop(0, "#1E40AF");
  grad.addColorStop(1, "#4F46E5");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  const initials = name
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase() || "AA";
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold ${Math.round(radius * 0.7)}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(initials, cx, cy + 4);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  startY: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(" ");
  let line = "";
  let y = startY;
  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, cx, y);
      line = words[i];
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) ctx.fillText(line, cx, y);
}

export async function generateQrDataUrl(payload: string, width = 220): Promise<string> {
  return await QRCode.toDataURL(payload, {
    width,
    margin: 1,
    color: { dark: "#0F172A", light: "#FFFFFF" },
  });
}

export function triggerDataUrlDownload(dataUrl: string, filename: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function drawClassicCornerOrnament(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sx: number,
  sy: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;

  // Outer L-arm
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, 44);
  ctx.lineTo(0, 0);
  ctx.lineTo(44, 0);
  ctx.stroke();

  // Inner parallel bracket
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(8, 32);
  ctx.lineTo(8, 8);
  ctx.lineTo(32, 8);
  ctx.stroke();

  // Small corner diamond finial
  ctx.beginPath();
  ctx.moveTo(18, 12);
  ctx.lineTo(24, 18);
  ctx.lineTo(18, 24);
  ctx.lineTo(12, 18);
  ctx.closePath();
  ctx.fill();

  // Tip dots
  ctx.beginPath();
  ctx.arc(48, 0, 2.4, 0, Math.PI * 2);
  ctx.arc(0, 48, 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.lineTo(cx + size, cy);
  ctx.lineTo(cx, cy + size);
  ctx.lineTo(cx - size, cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawOfficialVerifiedSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  _primary: string,
  secondary: string
) {
  ctx.save();

  // Two notched trailing satin ribbons hanging beneath the seal
  const drawRibbon = (side: -1 | 1) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(side * 0.2);
    ctx.fillStyle = secondary;
    ctx.strokeStyle = "#D4A237";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(side * -14, 34);
    ctx.lineTo(side * 14, 34);
    ctx.lineTo(side * 14, 88);
    ctx.lineTo(side * 0, 74);
    ctx.lineTo(side * -14, 88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  drawRibbon(-1);
  drawRibbon(1);

  // Soft shadow behind medallion
  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.22)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;

  // 28-point serrated scalloped starburst medallion
  const points = 28;
  const outerR = 62;
  const innerR = 54;
  const goldGrad = ctx.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
  goldGrad.addColorStop(0, "#92400E");
  goldGrad.addColorStop(0.32, "#FDE68A");
  goldGrad.addColorStop(0.66, "#D97706");
  goldGrad.addColorStop(1, "#B45309");

  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI * i) / points - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = goldGrad;
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "#78350F";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Inner dark heritage navy disc
  ctx.beginPath();
  ctx.arc(cx, cy, 48, 0, Math.PI * 2);
  ctx.fillStyle = "#0B1E47";
  ctx.fill();

  // 24 tiny gold micro-dots around r = 45.5
  ctx.fillStyle = "#FCD34D";
  for (let i = 0; i < 24; i++) {
    const a = (Math.PI * 2 * i) / 24;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 45.5, cy + Math.sin(a) * 45.5, 1.05, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gold hairline inner ring
  ctx.beginPath();
  ctx.arc(cx, cy, 43, 0, Math.PI * 2);
  ctx.strokeStyle = "#E5B84B";
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Top label: AADHYRA
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#FDE68A";
  ctx.font = '700 9px "Inter", Arial, sans-serif';
  ctx.fillText("AADHYRA", cx, cy - 24);

  // Center crisp checkmark shield badge
  ctx.beginPath();
  ctx.arc(cx, cy - 6, 10, 0, Math.PI * 2);
  ctx.fillStyle = "#10B981";
  ctx.fill();
  ctx.strokeStyle = "#FDE68A";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 4.2, cy - 6);
  ctx.lineTo(cx - 1.2, cy - 2.8);
  ctx.lineTo(cx + 4.5, cy - 9.2);
  ctx.stroke();

  // Bold VERIFIED text
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '800 13.5px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText("VERIFIED", cx, cy + 13);

  // Bottom label: OFFICIAL SEAL
  ctx.fillStyle = "#FCD34D";
  ctx.font = '700 8px "Inter", Arial, sans-serif';
  ctx.fillText("OFFICIAL SEAL", cx, cy + 27);

  ctx.restore();
}

function drawPrasanthDigitalSignature(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baselineY: number
) {
  ctx.save();

  // Verification pill above signature: ✓ DIGITALLY SIGNED
  const pillW = 178;
  const pillH = 22;
  const pillX = cx - pillW / 2;
  const pillY = baselineY - 87;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 11);
  ctx.fillStyle = "rgba(16, 185, 129, 0.10)";
  ctx.fill();
  ctx.strokeStyle = "rgba(5, 150, 105, 0.48)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#047857";
  ctx.font = '700 10.5px "Inter", Arial, sans-serif';
  ctx.fillText("✓  DIGITALLY SIGNED", cx, pillY + pillH / 2 + 0.5);

  // Flowing executive fountain-pen calligraphic signature for "Prasanth R"
  const x0 = cx - 98;
  const y0 = baselineY - 12;
  ctx.strokeStyle = "#142952";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Capital "P": bold sweeping vertical stem + executive top loop
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(x0 - 2, y0 + 2);
  ctx.bezierCurveTo(x0 + 6, y0 - 16, x0 + 12, y0 - 30, x0 + 18, y0 - 38);
  ctx.stroke();

  ctx.lineWidth = 2.9;
  ctx.beginPath();
  ctx.moveTo(x0 + 2, y0 - 30);
  ctx.bezierCurveTo(x0 + 14, y0 - 44, x0 + 40, y0 - 42, x0 + 36, y0 - 26);
  ctx.bezierCurveTo(x0 + 32, y0 - 15, x0 + 16, y0 - 15, x0 + 6, y0 - 18);
  ctx.stroke();

  // Flowing cursive "rasanth" rhythm
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  // r
  ctx.moveTo(x0 + 34, y0 - 6);
  ctx.bezierCurveTo(x0 + 38, y0 - 14, x0 + 42, y0 - 20, x0 + 46, y0 - 19);
  ctx.bezierCurveTo(x0 + 49, y0 - 18, x0 + 49, y0 - 9, x0 + 54, y0 - 8);
  // a
  ctx.bezierCurveTo(x0 + 59, y0 - 7, x0 + 64, y0 - 18, x0 + 60, y0 - 18);
  ctx.bezierCurveTo(x0 + 55, y0 - 18, x0 + 51, y0 - 6, x0 + 59, y0 - 7);
  ctx.bezierCurveTo(x0 + 64, y0 - 7, x0 + 65, y0 - 15, x0 + 67, y0 - 14);
  ctx.bezierCurveTo(x0 + 67, y0 - 9, x0 + 68, y0 - 6, x0 + 73, y0 - 7);
  // s
  ctx.bezierCurveTo(x0 + 77, y0 - 8, x0 + 81, y0 - 19, x0 + 83, y0 - 16);
  ctx.bezierCurveTo(x0 + 85, y0 - 13, x0 + 77, y0 - 5, x0 + 85, y0 - 6);
  // a
  ctx.bezierCurveTo(x0 + 91, y0 - 7, x0 + 97, y0 - 18, x0 + 92, y0 - 18);
  ctx.bezierCurveTo(x0 + 87, y0 - 18, x0 + 85, y0 - 7, x0 + 92, y0 - 7);
  ctx.bezierCurveTo(x0 + 96, y0 - 7, x0 + 98, y0 - 15, x0 + 100, y0 - 12);
  ctx.bezierCurveTo(x0 + 101, y0 - 7, x0 + 103, y0 - 6, x0 + 107, y0 - 8);
  // n
  ctx.bezierCurveTo(x0 + 110, y0 - 11, x0 + 112, y0 - 17, x0 + 114, y0 - 15);
  ctx.bezierCurveTo(x0 + 116, y0 - 13, x0 + 115, y0 - 6, x0 + 119, y0 - 10);
  ctx.bezierCurveTo(x0 + 123, y0 - 15, x0 + 125, y0 - 16, x0 + 127, y0 - 9);
  // t (ascender)
  ctx.bezierCurveTo(x0 + 131, y0 - 6, x0 + 137, y0 - 24, x0 + 141, y0 - 33);
  ctx.bezierCurveTo(x0 + 140, y0 - 22, x0 + 137, y0 - 8, x0 + 143, y0 - 7);
  // h (tall loop ascender)
  ctx.bezierCurveTo(x0 + 148, y0 - 7, x0 + 158, y0 - 32, x0 + 154, y0 - 36);
  ctx.bezierCurveTo(x0 + 150, y0 - 38, x0 + 146, y0 - 18, x0 + 149, y0 - 7);
  ctx.bezierCurveTo(x0 + 153, y0 - 15, x0 + 158, y0 - 18, x0 + 160, y0 - 12);
  ctx.bezierCurveTo(x0 + 161, y0 - 8, x0 + 164, y0 - 6, x0 + 170, y0 - 9);
  ctx.stroke();

  // Crisp crossbar on "t"
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(x0 + 131, y0 - 24);
  ctx.bezierCurveTo(x0 + 140, y0 - 26, x0 + 147, y0 - 27, x0 + 152, y0 - 26);
  ctx.stroke();

  // Distinct flowing "R" initial on right
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x0 + 178, y0 - 5);
  ctx.bezierCurveTo(x0 + 183, y0 - 20, x0 + 186, y0 - 32, x0 + 190, y0 - 39);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x0 + 182, y0 - 33);
  ctx.bezierCurveTo(x0 + 192, y0 - 41, x0 + 206, y0 - 37, x0 + 202, y0 - 26);
  ctx.bezierCurveTo(x0 + 199, y0 - 19, x0 + 190, y0 - 20, x0 + 186, y0 - 21);
  ctx.bezierCurveTo(x0 + 194, y0 - 16, x0 + 199, y0 - 10, x0 + 208, y0 - 8);
  ctx.stroke();

  // Confident tapering underline swoosh beneath signature
  ctx.strokeStyle = "#1D4ED8";
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(x0 + 4, baselineY - 4);
  ctx.bezierCurveTo(x0 + 58, baselineY + 2, x0 + 148, baselineY - 8, x0 + 210, baselineY - 7);
  ctx.stroke();

  ctx.restore();
}

/** 1. Official Ambassador Announcement Poster (1080×1350 — Classic Heritage Ivory, Royal Navy & Antique Gold Editorial Design) */
export async function generateAmbassadorPosterDataUrl(
  ambassador: AmbassadorRecord
): Promise<string> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Warm archival ivory vertical gradient background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, "#FCFBF7");
  bgGrad.addColorStop(0.5, "#F7F3EA");
  bgGrad.addColorStop(1, "#FAF7F0");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Ultra-subtle classical compass/halo watermarks
  ctx.save();
  ctx.strokeStyle = "rgba(180, 140, 60, 0.065)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(W / 2, 588, 250, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, 588, 330, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, 588, 415, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Triple Architectural Classical Frame
  ctx.strokeStyle = "#0C1F4A";
  ctx.lineWidth = 14;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  ctx.strokeStyle = "#C59B38";
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, W - 84, H - 84);

  ctx.strokeStyle = "rgba(197, 155, 56, 0.55)";
  ctx.lineWidth = 1.2;
  ctx.strokeRect(52, 52, W - 104, H - 104);

  // Symmetrical corner filigree ornaments framed above the inset footer
  drawClassicCornerOrnament(ctx, 64, 64, 1, 1, "#C59B38");
  drawClassicCornerOrnament(ctx, W - 64, 64, -1, 1, "#C59B38");
  drawClassicCornerOrnament(ctx, 64, 1126, 1, -1, "#C59B38");
  drawClassicCornerOrnament(ctx, W - 64, 1126, -1, -1, "#C59B38");

  // Symmetrical Heritage Crest Header (y = 76..264)
  ctx.strokeStyle = "#C59B38";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(128, 117);
  ctx.lineTo(458, 117);
  ctx.moveTo(622, 117);
  ctx.lineTo(952, 117);
  ctx.stroke();
  drawDiamond(ctx, 458, 117, 4.5, "#C59B38");
  drawDiamond(ctx, 622, 117, 4.5, "#C59B38");
  drawDiamond(ctx, 128, 117, 3.5, "#C59B38");
  drawDiamond(ctx, 952, 117, 3.5, "#C59B38");

  // Centered logo in crisp ivory circular crest with antique-gold rim
  const logoImg = await loadImage(aadhyraLogoSrc);
  ctx.save();
  ctx.shadowColor = "rgba(12, 31, 74, 0.10)";
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(W / 2, 117, 46, 0, Math.PI * 2);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#C59B38";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(W / 2, 117, 46, 0, Math.PI * 2);
  ctx.stroke();
  if (logoImg) {
    ctx.drawImage(logoImg, W / 2 - 33, 84, 66, 66);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#0C1F4A";
  ctx.font = '700 34px Georgia, "Times New Roman", serif';
  ctx.fillText("AADHYRA INNOVATIONS", W / 2, 174);

  ctx.fillStyle = "#9A7020";
  ctx.font = '700 13.5px "Inter", Arial, sans-serif';
  ctx.fillText("AADHYRA  —  CAMPUS TO CAREER   •   COHORT 2026–27", W / 2, 218);

  // Ornamental divider rule with centered diamond
  ctx.strokeStyle = "rgba(197, 155, 56, 0.72)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(270, 250);
  ctx.lineTo(W / 2 - 18, 250);
  ctx.moveTo(W / 2 + 18, 250);
  ctx.lineTo(W - 270, 250);
  ctx.stroke();
  drawDiamond(ctx, W / 2, 250, 6, "#C59B38");

  // Classic Editorial Headline (y = 272..406)
  ctx.fillStyle = "#9A7020";
  ctx.font = '700 15.5px "Inter", Arial, sans-serif';
  ctx.fillText("O F F I C I A L   A P P O I N T M E N T", W / 2, 272);

  ctx.fillStyle = "#0C1F4A";
  ctx.font = '700 60px Georgia, "Times New Roman", serif';
  ctx.fillText("Student Ambassador", W / 2, 300);

  ctx.fillStyle = "#475569";
  ctx.font = 'italic 20px Georgia, "Times New Roman", serif';
  ctx.fillText("Officially Representing Aadhyra Innovations on Campus", W / 2, 374);

  // Museum-Grade Medallion Portrait (cx = 540, cy = 588, radius = 156)
  const cx = W / 2;
  const cy = 588;
  const radius = 156;

  // Soft shadow under medallion
  ctx.save();
  ctx.shadowColor = "rgba(12, 31, 74, 0.16)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 12, 0, Math.PI * 2);
  ctx.fillStyle = "#FCFBF7";
  ctx.fill();
  ctx.restore();

  // Outer antique-gold hairline halo ring
  ctx.strokeStyle = "rgba(197, 155, 56, 0.62)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 21, 0, Math.PI * 2);
  ctx.stroke();

  // Brushed metallic-gold main ring
  const goldRing = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  goldRing.addColorStop(0, "#B48422");
  goldRing.addColorStop(0.45, "#F5D782");
  goldRing.addColorStop(0.75, "#D4A843");
  goldRing.addColorStop(1, "#9A6B16");
  ctx.strokeStyle = goldRing;
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 10, 0, Math.PI * 2);
  ctx.stroke();

  // Clipped circular ambassador photo
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  const photoImg = ambassador.photoDataUrl ? await loadImage(ambassador.photoDataUrl) : null;
  if (photoImg) {
    drawCoverImage(ctx, photoImg, cx - radius, cy - radius, radius * 2, radius * 2);
  } else {
    drawInitialsAvatar(ctx, ambassador.fullName, cx, cy, radius);
  }
  ctx.restore();

  // Crisp ivory inner mat rim
  ctx.strokeStyle = "#FCFBF7";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Classic heritage navy & gold ribbon crest overlapping bottom rim
  drawRoundedRect(ctx, cx - 122, cy + radius - 16, 244, 34, 17);
  ctx.fillStyle = "#0C1F4A";
  ctx.fill();
  ctx.strokeStyle = "#D4A843";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#F5D782";
  ctx.font = '700 13px "Inter", Arial, sans-serif';
  ctx.fillText("★   VERIFIED LEADER   ★", cx, cy + radius + 1.5);

  // Classic Editorial Nameplate (y = 788..976)
  ctx.textBaseline = "top";
  const displayName = ambassador.fullName.toUpperCase();
  ctx.fillStyle = "#0C1F4A";
  ctx.font =
    displayName.length > 20
      ? '700 36px Georgia, "Times New Roman", serif'
      : '700 44px Georgia, "Times New Roman", serif';
  ctx.fillText(displayName, W / 2, displayName.length > 20 ? 800 : 794);

  // Short centered antique-gold rule
  ctx.strokeStyle = "#C59B38";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 120, 854);
  ctx.lineTo(W / 2 + 120, 854);
  ctx.stroke();

  ctx.fillStyle = "#1E3A5F";
  ctx.font = '600 23px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(ambassador.college || "Partner Campus", W / 2, 870);

  // Parchment-engraved ID & Department plaque
  drawRoundedRect(ctx, W / 2 - 330, 914, 660, 44, 6);
  ctx.fillStyle = "#F2EBDD";
  ctx.fill();
  ctx.strokeStyle = "#C59B38";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#0C1F4A";
  ctx.font = '700 16.5px "Courier New", monospace';
  ctx.fillText(
    `${ambassador.department || "Campus Leader"}   |   ID: ${ambassador.ambassadorCode}`,
    W / 2,
    936.5
  );

  // Classic Editorial Leadership Quote (y = 980..1108)
  ctx.textBaseline = "top";
  ctx.strokeStyle = "rgba(197, 155, 56, 0.55)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(190, 988);
  ctx.lineTo(W / 2 - 28, 988);
  ctx.moveTo(W / 2 + 28, 988);
  ctx.lineTo(W - 190, 988);
  ctx.stroke();

  ctx.fillStyle = "#C59B38";
  ctx.font = '700 44px Georgia, "Times New Roman", serif';
  ctx.fillText("“", W / 2, 968);

  ctx.fillStyle = "#26354D";
  ctx.font = 'italic 500 21px Georgia, "Times New Roman", serif';
  wrapText(ctx, `“${AMBASSADOR_LEADER_QUOTE}”`, W / 2, 1018, 820, 32);

  // Inset Heritage Navy Verification Footer (x = 52, y = 1138, w = W - 104, h = 160)
  const fx = 52;
  const fy = 1138;
  const fw = W - 104;
  const fh = 160;
  ctx.fillStyle = "#0C1F4A";
  ctx.fillRect(fx, fy, fw, fh);

  const footerGold = ctx.createLinearGradient(fx, fy, fx + fw, fy);
  footerGold.addColorStop(0, "#B48422");
  footerGold.addColorStop(0.5, "#F5D782");
  footerGold.addColorStop(1, "#9A6B16");
  ctx.fillStyle = footerGold;
  ctx.fillRect(fx, fy, fw, 3.5);

  const qrUrl = await generateQrDataUrl(
    `https://aadhyrainnovations.in/verify?ambassador=${encodeURIComponent(ambassador.ambassadorCode)}`,
    150
  );
  const qrImg = await loadImage(qrUrl);
  if (qrImg) {
    drawRoundedRect(ctx, W - 196, 1165, 106, 106, 8);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#D4A843";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.drawImage(qrImg, W - 189, 1172, 92, 92);
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#E5BE5C";
  ctx.font = '700 12px "Inter", Arial, sans-serif';
  ctx.fillText("OFFICIAL CREDENTIAL", 92, 1164);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 24px Georgia, "Times New Roman", serif';
  ctx.fillText("aadhyrainnovations.in", 92, 1188);

  ctx.fillStyle = "#CBD5E1";
  ctx.font = '400 15px "Inter", Arial, sans-serif';
  ctx.fillText("Scan QR to verify official Student Ambassador appointment", 92, 1226);

  ctx.fillStyle = "#94A3B8";
  ctx.font = '600 11px "Inter", Arial, sans-serif';
  ctx.fillText("UNIT OF AADHYRA TECH VANTA PRIVATE LIMITED  •  CIN: U62013KA2026PTC232313", 92, 1256);

  return canvas.toDataURL("image/png");
}

/** 2. Luxury Dark Obsidian & Brushed-Gold Sharp Ambassador ID Card (680×1080) */
export async function generateAmbassadorIdCardDataUrl(
  ambassador: AmbassadorRecord
): Promise<string> {
  const W = 680;
  const H = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Matte obsidian luxury background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#090D16");
  bg.addColorStop(0.55, "#0F172A");
  bg.addColorStop(1, "#090D16");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle diagonal guilloché security micro-lines
  ctx.save();
  ctx.strokeStyle = "rgba(217, 119, 6, 0.06)";
  ctx.lineWidth = 1;
  for (let i = -H; i < W + H; i += 22) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - H * 0.65, H);
    ctx.stroke();
  }
  ctx.restore();

  // Top brushed-gold metallic foil header strip
  const foil = ctx.createLinearGradient(0, 0, W, 0);
  foil.addColorStop(0, "#B45309");
  foil.addColorStop(0.35, "#FDE68A");
  foil.addColorStop(0.65, "#D97706");
  foil.addColorStop(1, "#F59E0B");
  ctx.fillStyle = foil;
  ctx.fillRect(0, 0, W, 16);

  // Lanyard punch slot
  drawRoundedRect(ctx, W / 2 - 62, 34, 124, 22, 11);
  ctx.fillStyle = "#020617";
  ctx.fill();
  ctx.strokeStyle = "#D97706";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Header brand lockup
  const logoImg = await loadImage(aadhyraLogoSrc);
  if (logoImg) {
    drawRoundedRect(ctx, 44, 84, 72, 72, 14);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.drawImage(logoImg, 51, 91, 58, 58);
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '800 26px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText("AADHYRA INNOVATIONS", 132, 92);
  ctx.fillStyle = "#FCD34D";
  ctx.font = '600 13px "Inter", Arial, sans-serif';
  ctx.fillText("OFFICIAL CAMPUS LEADER PASS  •  2026–27", 132, 128);

  // Gold smart-chip graphic top-right
  drawRoundedRect(ctx, W - 108, 98, 60, 44, 8);
  ctx.fillStyle = foil;
  ctx.fill();
  ctx.strokeStyle = "#78350F";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W - 108, 120);
  ctx.lineTo(W - 48, 120);
  ctx.moveTo(W - 78, 98);
  ctx.lineTo(W - 78, 142);
  ctx.stroke();

  // Divider accent
  ctx.fillStyle = "rgba(253, 230, 138, 0.28)";
  ctx.fillRect(44, 178, W - 88, 1.5);

  // Sharp Portrait Frame with gold/blue viewfinder brackets (fetched from poster photo)
  const photoW = 248;
  const photoH = 268;
  const px = (W - photoW) / 2;
  const py = 214;

  // Glow behind frame
  ctx.fillStyle = "rgba(245, 158, 11, 0.14)";
  drawRoundedRect(ctx, px - 14, py - 14, photoW + 28, photoH + 28, 22);
  ctx.fill();

  ctx.save();
  drawRoundedRect(ctx, px, py, photoW, photoH, 16);
  ctx.clip();
  const photoImg = ambassador.photoDataUrl ? await loadImage(ambassador.photoDataUrl) : null;
  if (photoImg) {
    drawCoverImage(ctx, photoImg, px, py, photoW, photoH);
  } else {
    ctx.fillStyle = "#1E293B";
    ctx.fillRect(px, py, photoW, photoH);
    drawInitialsAvatar(ctx, ambassador.fullName, W / 2, py + photoH / 2, 84);
  }
  ctx.restore();

  // Sharp metallic border + corner viewfinder brackets
  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, px, py, photoW, photoH, 16);
  ctx.stroke();

  ctx.strokeStyle = "#60A5FA";
  ctx.lineWidth = 4;
  const bLen = 28;
  // Top-left bracket
  ctx.beginPath();
  ctx.moveTo(px - 10, py + bLen);
  ctx.lineTo(px - 10, py - 10);
  ctx.lineTo(px + bLen, py - 10);
  // Top-right bracket
  ctx.moveTo(px + photoW - bLen, py - 10);
  ctx.lineTo(px + photoW + 10, py - 10);
  ctx.lineTo(px + photoW + 10, py + bLen);
  // Bottom-left bracket
  ctx.moveTo(px - 10, py + photoH - bLen);
  ctx.lineTo(px - 10, py + photoH + 10);
  ctx.lineTo(px + bLen, py + photoH + 10);
  // Bottom-right bracket
  ctx.moveTo(px + photoW - bLen, py + photoH + 10);
  ctx.lineTo(px + photoW + 10, py + photoH + 10);
  ctx.lineTo(px + photoW + 10, py + photoH - bLen);
  ctx.stroke();

  // Emerald verified badge
  ctx.fillStyle = "#10B981";
  ctx.beginPath();
  ctx.arc(px + photoW - 2, py + photoH - 2, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#090D16";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText("✓", px + photoW - 2, py + photoH - 1);

  // Name & Role
  ctx.textBaseline = "top";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '800 34px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(ambassador.fullName.toUpperCase(), W / 2, 514);

  ctx.fillStyle = "#FCD34D";
  ctx.font = '700 16px "Inter", Arial, sans-serif';
  ctx.fillText("★   STUDENT AMBASSADOR   ★", W / 2, 560);

  // Laser-etched Gold-Bordered Unique ID Bar
  drawRoundedRect(ctx, 76, 598, W - 152, 58, 12);
  ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
  ctx.fill();
  ctx.strokeStyle = "#F59E0B";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#FDE68A";
  ctx.font = '800 24px "Courier New", monospace';
  ctx.fillText(ambassador.ambassadorCode, W / 2, 615);

  // Structured Dark-Glass Info Panel
  drawRoundedRect(ctx, 48, 678, W - 96, 218, 18);
  ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
  ctx.fill();
  ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = "left";
  const rows: Array<[string, string]> = [
    ["COLLEGE", ambassador.college || "—"],
    ["DEPARTMENT / YEAR", `${ambassador.department || "—"}  •  ${ambassador.yearOfStudy || "—"}`],
    ["CITY & CONTACT", `${ambassador.city || "—"}  •  ${ambassador.mobile || "—"}`],
    ["VALIDITY", "2026 – 2027 (1 Year Tenure)"],
  ];
  let ry = 696;
  rows.forEach(([label, val], idx) => {
    ctx.fillStyle = "#94A3B8";
    ctx.font = '700 11px "Inter", Arial, sans-serif';
    ctx.fillText(label, 72, ry);
    ctx.fillStyle = "#F8FAFC";
    ctx.font = '600 16px "Inter", Arial, sans-serif';
    ctx.fillText(val.length > 48 ? `${val.slice(0, 47)}…` : val, 72, ry + 16);
    if (idx < rows.length - 1) {
      ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(72, ry + 42);
      ctx.lineTo(W - 72, ry + 42);
      ctx.stroke();
    }
    ry += 50;
  });

  // Recessed White QR Scanner Dock at Bottom
  drawRoundedRect(ctx, 40, 918, W - 80, 128, 18);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();

  const qrPayload = JSON.stringify({
    org: "AADHYRA INNOVATIONS",
    role: "Student Ambassador",
    id: ambassador.ambassadorCode,
    name: ambassador.fullName,
    college: ambassador.college,
    verify: `https://aadhyrainnovations.in/verify?ambassador=${ambassador.ambassadorCode}`,
  });
  const qrDataUrl = await generateQrDataUrl(qrPayload, 190);
  const qrImg = await loadImage(qrDataUrl);
  if (qrImg) {
    ctx.drawImage(qrImg, W - 156, 932, 100, 100);
  }

  ctx.fillStyle = "#0F172A";
  ctx.font = '800 15px "Inter", Arial, sans-serif';
  ctx.fillText("SCAN TO VERIFY CREDENTIAL", 66, 938);
  ctx.fillStyle = "#475569";
  ctx.font = '500 13px "Inter", Arial, sans-serif';
  ctx.fillText("aadhyrainnovations.in  •  +91 81519 74736", 66, 962);

  // Decorative mini security barcode
  ctx.fillStyle = "#0F172A";
  const barWidths = [3, 1, 2, 4, 1, 3, 2, 1, 4, 2, 1, 3, 2, 4, 1, 2, 3, 1, 2, 4, 1, 3, 2];
  let bx = 66;
  barWidths.forEach((bw, i) => {
    if (i % 2 === 0) ctx.fillRect(bx, 992, bw * 2, 26);
    bx += bw * 2 + 3;
  });

  // Bottom brushed-gold strip
  ctx.fillStyle = foil;
  ctx.fillRect(0, H - 14, W, 14);

  // Crisp gold outer security border
  ctx.strokeStyle = "rgba(245, 158, 11, 0.5)";
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, W - 4, H - 4);

  return canvas.toDataURL("image/png");
}

export async function downloadAmbassadorIdCardPdf(ambassador: AmbassadorRecord) {
  const pngUrl = await generateAmbassadorIdCardDataUrl(ambassador);
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: [86, 136] });
  doc.addImage(pngUrl, "PNG", 0, 0, 86, 136);
  doc.save(`${ambassador.ambassadorCode}-ID-Card.pdf`);
}

/** 3. 5 Distinct Category-Themed Professional Certificates (1400×990) */
export async function generateMilestoneCertificateDataUrl(
  ambassador: AmbassadorRecord,
  milestoneNumber: 1 | 2 | 3 | 4 | 5
): Promise<string> {
  const taskDef = AMBASSADOR_TASKS.find((t) => t.number === milestoneNumber)!;
  const W = 1400;
  const H = 990;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  const primary = taskDef.accentPrimary;
  const secondary = taskDef.accentSecondary;

  // Theme-specific subtle ivory / alabaster canvas tint
  const bgMap: Record<1 | 2 | 3 | 4 | 5, string> = {
    1: "#F8FBFF",
    2: "#F5FBF8",
    3: "#FAF7FF",
    4: "#FFF8F6",
    5: "#FFFDF6",
  };
  ctx.fillStyle = bgMap[milestoneNumber];
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative watermark grid/circles per category
  ctx.save();
  ctx.globalAlpha = 0.06;
  ctx.fillStyle = primary;
  if (milestoneNumber === 1) {
    ctx.beginPath();
    ctx.arc(140, 140, 260, 0, Math.PI * 2);
    ctx.arc(W - 140, H - 140, 280, 0, Math.PI * 2);
    ctx.fill();
  } else if (milestoneNumber === 2) {
    for (let x = 80; x < W; x += 90) {
      for (let y = 80; y < H; y += 90) {
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (milestoneNumber === 3) {
    ctx.beginPath();
    ctx.moveTo(W, 0);
    ctx.lineTo(W - 440, 0);
    ctx.lineTo(W, 440);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(440, H);
    ctx.lineTo(0, H - 440);
    ctx.closePath();
    ctx.fill();
  } else if (milestoneNumber === 4) {
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 340, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(0, 0, W, 180);
    ctx.fillRect(0, H - 110, W, 110);
  }
  ctx.restore();

  // Outer frame styled per category
  ctx.strokeStyle = secondary;
  ctx.lineWidth = 28;
  ctx.strokeRect(14, 14, W - 28, H - 28);
  ctx.strokeStyle = primary;
  ctx.lineWidth = 5;
  ctx.strokeRect(46, 46, W - 92, H - 92);
  ctx.strokeStyle = milestoneNumber === 5 ? "#F59E0B" : primary;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 2;
  ctx.strokeRect(58, 58, W - 116, H - 116);
  ctx.globalAlpha = 1;

  // Distinct corner accents per category
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.moveTo(28, 28);
  ctx.lineTo(185, 28);
  ctx.lineTo(28, 185);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.moveTo(W - 28, H - 28);
  ctx.lineTo(W - 185, H - 28);
  ctx.lineTo(W - 28, H - 185);
  ctx.closePath();
  ctx.fill();

  // Top center brand logo
  const logoImg = await loadImage(aadhyraLogoSrc);
  if (logoImg) {
    ctx.drawImage(logoImg, W / 2 - 42, 76, 84, 84);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = secondary;
  ctx.font = '800 30px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText("AADHYRA INNOVATIONS", W / 2, 170);

  ctx.fillStyle = "#475569";
  ctx.font = '600 14.5px "Inter", Arial, sans-serif';
  ctx.fillText("UNIT OF AADHYRA TECH VANTA PRIVATE LIMITED  •  CIN: U62013KA2026PTC232313", W / 2, 208);

  // Category Pill Banner (unique per certificate)
  const catText = `CATEGORY: ${taskDef.certificateCategory.toUpperCase()}`;
  ctx.font = '700 14.5px "Inter", Arial, sans-serif';
  const pillW = Math.min(820, Math.max(460, ctx.measureText(catText).width + 64));
  drawRoundedRect(ctx, W / 2 - pillW / 2, 246, pillW, 40, 20);
  ctx.fillStyle = primary;
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.textBaseline = "middle";
  ctx.fillText(catText, W / 2, 266.5);

  // Certificate Title (distinct per category)
  ctx.textBaseline = "top";
  ctx.fillStyle = "#0F172A";
  ctx.font = '800 52px Georgia, serif';
  ctx.fillText(taskDef.certificateTitle, W / 2, 308);

  // Ornamental gold/accent divider with center diamond
  ctx.strokeStyle = primary;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 220, 384);
  ctx.lineTo(W / 2 - 16, 384);
  ctx.moveTo(W / 2 + 16, 384);
  ctx.lineTo(W / 2 + 220, 384);
  ctx.stroke();
  drawDiamond(ctx, W / 2, 384, 7, "#D4A237");

  ctx.fillStyle = "#475569";
  ctx.font = '500 21px "Inter", Arial, sans-serif';
  ctx.fillText("This distinction is proudly conferred upon", W / 2, 408);

  ctx.fillStyle = primary;
  ctx.font = '800 56px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(ambassador.fullName, W / 2, 448);

  // Thin gold underline beneath recipient name
  ctx.strokeStyle = "#D4A237";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 250, 520);
  ctx.lineTo(W / 2 + 250, 520);
  ctx.stroke();

  ctx.fillStyle = "#334155";
  ctx.font = '600 20.5px "Inter", Arial, sans-serif';
  ctx.fillText(
    `${ambassador.college}  •  Ambassador ID: ${ambassador.ambassadorCode}`,
    W / 2,
    536
  );

  ctx.fillStyle = "#475569";
  ctx.font = '500 20.5px "Inter", Arial, sans-serif';
  wrapText(
    ctx,
    `in recognition of completing Milestone ${milestoneNumber} — “${taskDef.title}” in the ${taskDef.certificateCategory} track of the AADHYRA Student Ambassador Program.`,
    W / 2,
    578,
    980,
    32
  );

  // Left circular emblem seal (unique per category)
  const sealX = 190;
  const sealY = 186;
  ctx.beginPath();
  ctx.arc(sealX, sealY, 62, 0, Math.PI * 2);
  ctx.fillStyle = secondary;
  ctx.fill();
  ctx.strokeStyle = primary;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sealX, sealY, 50, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 11px "Inter", Arial, sans-serif';
  ctx.textBaseline = "middle";
  wrapText(ctx, taskDef.sealLabel, sealX, sealY - 8, 86, 15);

  // Top-right Ambassador Portrait Frame (fetched from ID Card photo)
  const photoW = 118;
  const photoH = 136;
  const photoCx = W - 190;
  const px = photoCx - photoW / 2;
  const py = 120;

  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.16)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  drawRoundedRect(ctx, px - 6, py - 6, photoW + 12, photoH + 12, 14);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "#D4A237";
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, px - 6, py - 6, photoW + 12, photoH + 12, 14);
  ctx.stroke();

  ctx.save();
  drawRoundedRect(ctx, px, py, photoW, photoH, 10);
  ctx.clip();
  const certPhotoImg = ambassador.photoDataUrl
    ? await loadImage(ambassador.photoDataUrl)
    : null;
  if (certPhotoImg) {
    drawCoverImage(ctx, certPhotoImg, px, py, photoW, photoH);
  } else {
    ctx.fillStyle = "#1E293B";
    ctx.fillRect(px, py, photoW, photoH);
    drawInitialsAvatar(ctx, ambassador.fullName, photoCx, py + photoH / 2, 42);
  }
  ctx.restore();

  ctx.strokeStyle = primary;
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, px, py, photoW, photoH, 10);
  ctx.stroke();

  // Emerald verified badge at bottom-right of portrait (matches ID Card)
  ctx.fillStyle = "#10B981";
  ctx.beginPath();
  ctx.arc(px + photoW - 2, py + photoH - 2, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.fillText("✓", px + photoW - 2, py + photoH - 1.5);

  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  // Official Authority Footer: Verified Gold Seal | QR Verification | Digitally Signed Prasanth R (MD)
  const certCode = `ADH-CERT-M${milestoneNumber}-${ambassador.ambassadorCode.slice(-4)}`;
  const issuedDate = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  // Left: Embossed Metallic-Gold VERIFIED Official Seal with Ribbons
  drawOfficialVerifiedSeal(ctx, 285, 766, primary, secondary);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#475569";
  ctx.font = '600 14px "Inter", Arial, sans-serif';
  ctx.fillText(`Issued: ${issuedDate}`, 285, 872);

  // Center: Scannable QR Verification Card
  const qrUrl = await generateQrDataUrl(
    `https://aadhyrainnovations.in/verify?cert=${encodeURIComponent(certCode)}`,
    170
  );
  const qrImg = await loadImage(qrUrl);
  if (qrImg) {
    drawRoundedRect(ctx, W / 2 - 64, 710, 128, 128, 12);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.drawImage(qrImg, W / 2 - 54, 720, 108, 108);
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = secondary;
  ctx.font = '700 13px "Courier New", monospace';
  ctx.fillText(certCode, W / 2, 848);
  ctx.fillStyle = "#64748B";
  ctx.font = '600 11px "Inter", Arial, sans-serif';
  ctx.fillText("SCAN TO VERIFY CREDENTIAL", W / 2, 872);

  // Right: Digitally Signed Calligraphic Signature of Prasanth R, Managing Director (MD)
  const sigCx = 1105;
  drawPrasanthDigitalSignature(ctx, sigCx, 798);

  ctx.strokeStyle = "#D4A237";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sigCx - 150, 804);
  ctx.lineTo(sigCx + 150, 804);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#0F172A";
  ctx.font = '800 18px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText("Prasanth R", sigCx, 816);
  ctx.fillStyle = secondary;
  ctx.font = '700 14px "Inter", Arial, sans-serif';
  ctx.fillText("Managing Director (MD)", sigCx, 842);
  ctx.fillStyle = "#047857";
  ctx.font = '600 12px "Inter", Arial, sans-serif';
  ctx.fillText("AADHYRA INNOVATIONS  •  Digitally Signed", sigCx, 866);

  return canvas.toDataURL("image/png");
}

export async function downloadMilestoneCertificatePdf(
  ambassador: AmbassadorRecord,
  milestoneNumber: 1 | 2 | 3 | 4 | 5
) {
  const pngUrl = await generateMilestoneCertificateDataUrl(ambassador, milestoneNumber);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  doc.addImage(pngUrl, "PNG", 0, 0, 297, 210);
  doc.save(`${ambassador.ambassadorCode}-Milestone-${milestoneNumber}-Certificate.pdf`);
}
