const canvas = document.getElementById('paintCanvas');
const ctx = canvas.getContext('2d');
const photoInput = document.getElementById('photoInput');
const pickPhotoBtn = document.getElementById('pickPhotoBtn');
const replayBtn = document.getElementById('replayBtn');
const hideBtn = document.getElementById('hideBtn');
const showBtn = document.getElementById('showBtn');
const controls = document.getElementById('controls');
const captionOverlay = document.getElementById('captionOverlay');
const captionText = document.getElementById('captionText');

// Put your image file name here (e.g. "photo.jpg") when hosting on GitHub Pages
const DEFAULT_IMAGE = "photo.jpg";

const offscreen = document.createElement('canvas');
const offCtx = offscreen.getContext('2d');

let sourceImg = null;
let imgPixels = null;
let sampleW = 0;
let sampleH = 0;
let animId = null;

function createFallbackPortrait() {
  const c = document.createElement('canvas');
  c.width = 600;
  c.height = 800;
  const g = c.getContext('2d');

  // Warm dark studio backdrop + crimson sweater + soft portrait silhouette
  const bgGrad = g.createLinearGradient(0, 0, 0, 800);
  bgGrad.addColorStop(0, '#140c10');
  bgGrad.addColorStop(1, '#090608');
  g.fillStyle = bgGrad;
  g.fillRect(0, 0, 600, 800);

  // Crimson knit sweater area
  g.fillStyle = '#b91c2c';
  g.beginPath();
  g.ellipse(300, 660, 260, 220, 0, 0, Math.PI * 2);
  g.fill();

  // Hair
  g.fillStyle = '#24171a';
  g.beginPath();
  g.ellipse(305, 340, 155, 195, -0.08, 0, Math.PI * 2);
  g.fill();

  // Face
  g.fillStyle = '#e6b89c';
  g.beginPath();
  g.ellipse(300, 365, 112, 145, -0.06, 0, Math.PI * 2);
  g.fill();

  // Subtle shading & features
  g.fillStyle = '#5c342e';
  g.beginPath();
  g.ellipse(258, 345, 22, 12, -0.1, 0, Math.PI * 2);
  g.ellipse(342, 345, 22, 12, 0.1, 0, Math.PI * 2);
  g.fill();

  g.fillStyle = '#c87d76';
  g.beginPath();
  g.ellipse(300, 435, 30, 10, 0, 0, Math.PI * 2);
  g.fill();

  return c;
}

function prepareSource(img) {
  sourceImg = img;
  const maxDim = 260;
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
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.round(rect.width * dpr));
  canvas.height = Math.max(1, Math.round(rect.height * dpr));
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

function drawBrushStroke(cx, cy, radiusX, radiusY, angle, color, alpha) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = `rgb(${color.r}, ${color.g}, ${color.b})`;

  ctx.beginPath();
  ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function startReveal() {
  if (animId) cancelAnimationFrame(animId);
  if (!imgPixels) return;

  resizeCanvas();
  captionOverlay.classList.remove('visible');

  const viewW = canvas.clientWidth;
  const viewH = canvas.clientHeight;

  ctx.fillStyle = '#070608';
  ctx.fillRect(0, 0, viewW, viewH);

  // Compute fitted image rectangle inside stage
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

  const totalDuration = 7500; // ms for progressive brush painting
  const startTime = performance.now();
  let lastProgress = 0;

  function step(now) {
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / totalDuration);

    // Stroke size shrinks smoothly from coarse strokes to fine detail
    const sizeFactor = Math.pow(1 - progress * 0.86, 2.2);
    const strokesThisFrame = Math.round(35 + progress * 240);

    for (let i = 0; i < strokesThisFrame; i++) {
      const nx = Math.random();
      const ny = Math.random();
      const col = sampleColor(nx, ny);

      const px = baseX + nx * baseW;
      const py = baseY + ny * baseH;

      const rx = Math.max(2.2, (28 * sizeFactor + 2.5) * (0.7 + Math.random() * 0.7));
      const ry = Math.max(1.4, rx * (0.42 + Math.random() * 0.35));
      const angle = (Math.random() - 0.5) * 0.9;
      const alpha = progress < 0.2 ? 0.65 : 0.42 + progress * 0.45;

      drawBrushStroke(px, py, rx, ry, angle, col, alpha);
    }

    // Gentle late-stage blend toward crisp detail
    if (progress > 0.72 && lastProgress <= 0.72) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.drawImage(sourceImg, baseX, baseY, baseW, baseH);
      ctx.restore();
    }

    if (progress > 0.78) {
      captionOverlay.classList.add('visible');
    }

    lastProgress = progress;

    if (progress < 1) {
      animId = requestAnimationFrame(step);
    } else {
      // Subtle slow zoom-in after painting finishes
      let zoomStart = performance.now();
      function gentleZoom(tNow) {
        const zProgress = Math.min(1, (tNow - zoomStart) / 3500);
        const scale = 1 + zProgress * 0.08;
        ctx.fillStyle = '#070608';
        ctx.fillRect(0, 0, viewW, viewH);

        const sw = baseW * scale;
        const sh = baseH * scale;
        const sx = viewW / 2 - sw / 2;
        const sy = viewH / 2 - sh / 2;
        ctx.drawImage(sourceImg, sx, sy, sw, sh);

        if (zProgress < 1) {
          animId = requestAnimationFrame(gentleZoom);
        }
      }
      animId = requestAnimationFrame(gentleZoom);
    }
  }

  animId = requestAnimationFrame(step);
}

function loadImageFromURL(url) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    prepareSource(img);
    startReveal();
  };
  img.onerror = () => {
    prepareSource(createFallbackPortrait());
    startReveal();
  };
  img.src = url;
}

pickPhotoBtn.addEventListener('click', () => photoInput.click());

photoInput.addEventListener('change', (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      prepareSource(img);
      startReveal();
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

replayBtn.addEventListener('click', startReveal);

hideBtn.addEventListener('click', () => {
  controls.classList.add('hidden');
  showBtn.classList.remove('hidden');
});

showBtn.addEventListener('click', () => {
  controls.classList.remove('hidden');
  showBtn.classList.add('hidden');
});

window.addEventListener('resize', () => {
  if (imgPixels) startReveal();
});

const params = new URLSearchParams(window.location.search);
const cap = params.get('caption');
if (cap) {
  captionText.textContent = cap;
}

resizeCanvas();
loadImageFromURL(DEFAULT_IMAGE);
