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
  const maxDim = 280;
  const aspect = img.width / Math.max(img.height, 1);
  if (aspect >= 1) {
    sampleW = maxDim;
    sampleH = Math.max(120, Math.round(maxDim / aspect));
  } else {
    sampleH = maxDim;
    sampleW = Math.max(120, Math.round(maxDim * aspect));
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

function drawStroke(cx, cy, rx, ry, angle, color, alpha) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = `rgb(${color.r}, ${color.g}, ${color.b})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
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

  const duration = 7000;
  const startTime = performance.now();
  let blended = false;

  function step(now) {
    const progress = Math.min(1, (now - startTime) / duration);
    const sizeFactor = Math.pow(1 - progress * 0.86, 2.2);
    const count = Math.round(40 + progress * 240);

    for (let i = 0; i < count; i++) {
      const nx = Math.random();
      const ny = Math.random();
      const col = sampleColor(nx, ny);
      const px = baseX + nx * baseW;
      const py = baseY + ny * baseH;
      const rx = Math.max(2, (28 * sizeFactor + 2.2) * (0.7 + Math.random() * 0.7));
      const ry = Math.max(1.2, rx * (0.4 + Math.random() * 0.35));
      const angle = (Math.random() - 0.5) * 0.9;
      const alpha = progress < 0.2 ? 0.65 : 0.42 + progress * 0.45;
      drawStroke(px, py, rx, ry, angle, col, alpha);
    }

    if (progress > 0.75 && !blended) {
      blended = true;
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.drawImage(sourceImg, baseX, baseY, baseW, baseH);
      ctx.restore();
    }

    if (progress < 1) {
      animId = requestAnimationFrame(step);
    } else {
      const zoomStart = performance.now();
      function zoomStep(tNow) {
        const zp = Math.min(1, (tNow - zoomStart) / 3500);
        const scale = 1 + zp * 0.08;
        ctx.fillStyle = '#070608';
        ctx.fillRect(0, 0, viewW, viewH);
        const sw = baseW * scale;
        const sh = baseH * scale;
        const sx = viewW / 2 - sw / 2;
        const sy = viewH / 2 - sh / 2;
        ctx.drawImage(sourceImg, sx, sy, sw, sh);
        if (zp < 1) {
          animId = requestAnimationFrame(zoomStep);
        }
      }
      animId = requestAnimationFrame(zoomStep);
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
