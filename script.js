const canvas = document.getElementById('paintCanvas');
const ctx = canvas.getContext('2d');

// Keep your photo file in the same repo folder and match its exact name here
const PHOTO_FILE = "photo.jpg";

const offscreen = document.createElement('canvas');
const offCtx = offscreen.getContext('2d');

let sourceImg = null;
let imgPixels = null;
let sampleW = 0;
let sampleH = 0;
let animId = null;

function prepareSource(img) {
  sourceImg = img;
  const maxDim = 320;
  const aspect = img.width / Math.max(img.height, 1);
  if (aspect >= 1) {
    sampleW = maxDim;
    sampleH = Math.max(140, Math.round(maxDim / aspect));
  } else {
    sampleH = maxDim;
    sampleW = Math.max(140, Math.round(maxDim * aspect));
  }

  offscreen.width = sampleW;
  offscreen.height = sampleH;
  offCtx.clearRect(0, 0, sampleW, sampleH);
  offCtx.drawImage(img, 0, 0, sampleW, sampleH);
  imgPixels = offCtx.getImageData(0, 0, sampleW, sampleH).data;
}

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function sampleColor(nx, ny) {
  const sx = Math.min(sampleW - 1, Math.max(0, Math.floor(nx * sampleW)));
  const sy = Math.min(sampleH - 1, Math.max(0, Math.floor(ny * sampleH)));
  const idx = (sy * sampleW + sx) * 4;
  return {
    r: imgPixels[idx],
    g: imgPixels[idx + 1],
    b: imgPixels[idx + 2]
  };
}

function drawBrushStroke(cx, cy, rx, ry, angle, color, alpha, bristleMode = false) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;

  // Slight warm/cool tonal shift so strokes feel hand-painted rather than flat pixels
  const jitter = (Math.random() - 0.5) * 14;
  const r = Math.min(255, Math.max(0, Math.round(color.r + jitter)));
  const g = Math.min(255, Math.max(0, Math.round(color.g + jitter * 0.85)));
  const b = Math.min(255, Math.max(0, Math.round(color.b + jitter * 0.7)));

  ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle bristle ridge line across larger strokes
  if (bristleMode && rx > 6) {
    ctx.strokeStyle = `rgba(${Math.min(255, r + 24)}, ${Math.min(255, g + 22)}, ${Math.min(255, b + 20)}, 0.22)`;
    ctx.lineWidth = Math.max(0.8, ry * 0.22);
    ctx.beginPath();
    ctx.moveTo(-rx * 0.75, -ry * 0.25);
    ctx.lineTo(rx * 0.75, -ry * 0.25);
    ctx.stroke();
  }

  ctx.restore();
}

function getFittedRect(viewW, viewH) {
  const imgAspect = sampleW / sampleH;
  const viewAspect = viewW / viewH;
  let baseW, baseH, baseX, baseY;

  if (imgAspect > viewAspect) {
    baseW = viewW;
    baseH = viewW / imgAspect;
    baseX = 0;
    baseY = (viewH - baseH) / 2;
  } else {
    baseH = viewH;
    baseW = viewH * imgAspect;
    baseX = (viewW - baseW) / 2;
    baseY = 0;
  }

  return { baseX, baseY, baseW, baseH };
}

function startReveal() {
  if (animId) cancelAnimationFrame(animId);
  if (!imgPixels) return;

  resizeCanvas();
  const viewW = window.innerWidth;
  const viewH = window.innerHeight;
  const { baseX, baseY, baseW, baseH } = getFittedRect(viewW, viewH);

  ctx.fillStyle = '#070608';
  ctx.fillRect(0, 0, viewW, viewH);

  const duration = 7500;
  const startTime = performance.now();

  function step(now) {
    const progress = Math.min(1, (now - startTime) / duration);
    // Shrinks to fine-to-medium strokes so stroke texture stays visible at the end
    const sizeFactor = Math.pow(1 - progress * 0.78, 1.9);
    const count = Math.round(45 + progress * 220);

    for (let i = 0; i < count; i++) {
      const nx = Math.random();
      const ny = Math.random();
      const col = sampleColor(nx, ny);

      const px = baseX + nx * baseW;
      const py = baseY + ny * baseH;

      // Keep minimum stroke radius around 3.2px so it reads as painted strokes, not flat photo
      const rx = Math.max(3.2, (26 * sizeFactor + 3.4) * (0.65 + Math.random() * 0.75));
      const ry = Math.max(1.8, rx * (0.36 + Math.random() * 0.34));
      const angle = Math.sin(nx * 5 + ny * 4) * 0.55 + (Math.random() - 0.5) * 0.65;
      const alpha = progress < 0.25 ? 0.58 : 0.36 + progress * 0.38;

      drawBrushStroke(px, py, rx, ry, angle, col, alpha, progress > 0.35);
    }

    if (progress < 1) {
      animId = requestAnimationFrame(step);
    } else {
      // Finish with subtle expressive accent strokes while keeping painting texture intact
      let finishFrames = 0;
      function finishTouch(tNow) {
        finishFrames++;
        const accentCount = 38;
        for (let i = 0; i < accentCount; i++) {
          const nx = Math.random();
          const ny = Math.random();
          const col = sampleColor(nx, ny);
          const px = baseX + nx * baseW;
          const py = baseY + ny * baseH;
          const rx = 3.5 + Math.random() * 6.5;
          const ry = 1.6 + Math.random() * 2.4;
          const angle = Math.cos(nx * 6 - ny * 5) * 0.7 + (Math.random() - 0.5) * 0.5;
          drawBrushStroke(px, py, rx, ry, angle, col, 0.42, true);
        }

        if (finishFrames < 28) {
          animId = requestAnimationFrame(finishTouch);
        }
      }
      animId = requestAnimationFrame(finishTouch);
    }
  }

  animId = requestAnimationFrame(step);
}

const img = new Image();
img.onload = () => {
  prepareSource(img);
  startReveal();
};
img.src = PHOTO_FILE;

window.addEventListener('resize', () => {
  if (imgPixels) startReveal();
});
