(() => {
  "use strict";

  const canvas = document.getElementById("art");
  const ctx = canvas.getContext("2d");
  const empty = document.getElementById("empty");
  const photoInput = document.getElementById("photoInput");
  const repaintButton = document.getElementById("repaint");
  const saveButton = document.getElementById("save");
  const progressWrap = document.getElementById("progressWrap");
  const progress = document.getElementById("progress");
  const progressText = document.getElementById("progressText");

  let sourceImage = null;
  let strokes = [];
  let painted = 0;
  let animationId = 0;
  let lastSize = "";

  const rand = (min, max) => min + Math.random() * (max - min);
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  function fitCanvas(image) {
    const maxW = Math.min(900, window.innerWidth - 26);
    const maxH = Math.max(320, window.innerHeight * 0.68);
    const ratio = Math.min(maxW / image.naturalWidth, maxH / image.naturalHeight, 1.5);
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    canvas.style.aspectRatio = `${canvas.width} / ${canvas.height}`;
  }

  function sampleImage(image) {
    const sample = document.createElement("canvas");
    const maxSide = 520;
    const ratio = Math.min(maxSide / image.naturalWidth, maxSide / image.naturalHeight, 1);
    sample.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    sample.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const sctx = sample.getContext("2d", { willReadFrequently: true });
    sctx.drawImage(image, 0, 0, sample.width, sample.height);
    return { canvas: sample, ctx: sctx, width: sample.width, height: sample.height,
             pixels: sctx.getImageData(0, 0, sample.width, sample.height).data };
  }

  function makeStrokes(image) {
    const data = sampleImage(image);
    const { width, height, pixels } = data;
    const count = clamp(Math.round(width * height * 0.22), 18000, 65000);
    const result = [];

    // Create strokes in darker areas too, so facial features remain readable.
    for (let i = 0; i < count; i++) {
      const x = Math.floor(Math.random() * width);
      const y = Math.floor(Math.random() * height);
      const index = (y * width + x) * 4;
      const r = pixels[index], g = pixels[index + 1], b = pixels[index + 2];
      const left = Math.max(0, x - 2), right = Math.min(width - 1, x + 2);
      const up = Math.max(0, y - 2), down = Math.min(height - 1, y + 2);
      const l1 = (pixels[(y * width + left) * 4] + pixels[(y * width + left) * 4 + 1] + pixels[(y * width + left) * 4 + 2]) / 3;
      const l2 = (pixels[(y * width + right) * 4] + pixels[(y * width + right) * 4 + 1] + pixels[(y * width + right) * 4 + 2]) / 3;
      const l3 = (pixels[(up * width + x) * 4] + pixels[(up * width + x) * 4 + 1] + pixels[(up * width + x) * 4 + 2]) / 3;
      const l4 = (pixels[(down * width + x) * 4] + pixels[(down * width + x) * 4 + 1] + pixels[(down * width + x) * 4 + 2]) / 3;
      const angle = Math.atan2(l4 - l3, l2 - l1) + Math.PI / 2 + rand(-0.7, 0.7);
      const length = rand(2.2, 7.5);
      const lift = rand(0.88, 1.16);
      const warmth = rand(0, 17);
      const color = [
        clamp(Math.round(r * lift + warmth), 0, 255),
        clamp(Math.round(g * lift + warmth * 0.45), 0, 255),
        clamp(Math.round(b * lift + warmth * 0.25), 0, 255)
      ];
      result.push({
        x: x / width, y: y / height,
        dx: Math.cos(angle) * length / width,
        dy: Math.sin(angle) * length / height,
        color, width: rand(1.1, 3.2) * (width / 520)
      });
    }
    // Sort from broad dark marks to brighter marks for a layered painted look.
    result.sort((a, b) => {
      const la = a.color[0] + a.color[1] + a.color[2];
      const lb = b.color[0] + b.color[1] + b.color[2];
      return la - lb;
    });
    return result;
  }

  function drawStroke(stroke) {
    const x = stroke.x * canvas.width;
    const y = stroke.y * canvas.height;
    const dx = stroke.dx * canvas.width;
    const dy = stroke.dy * canvas.height;
    ctx.strokeStyle = `rgb(${stroke.color[0]},${stroke.color[1]},${stroke.color[2]})`;
    ctx.lineWidth = Math.max(1, stroke.width * canvas.width / 520);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - dx * 0.5, y - dy * 0.5);
    ctx.lineTo(x + dx * 0.5, y + dy * 0.5);
    ctx.stroke();
  }

  function renderBatch() {
    const batch = 900;
    const end = Math.min(strokes.length, painted + batch);
    for (; painted < end; painted++) drawStroke(strokes[painted]);
    const pct = Math.round(painted / strokes.length * 100);
    progress.style.width = pct + "%";
    progressText.textContent = `Painting the portrait… ${pct}%`;
    if (painted < strokes.length) {
      animationId = requestAnimationFrame(renderBatch);
    } else {
      progressWrap.hidden = true;
      saveButton.disabled = false;
    }
  }

  function startPainting(image) {
    cancelAnimationFrame(animationId);
    sourceImage = image;
    fitCanvas(image);
    ctx.fillStyle = "#100d11";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    empty.hidden = true;
    saveButton.disabled = true;
    progressWrap.hidden = false;
    progress.style.width = "0%";
    progressText.textContent = "Preparing the canvas…";
    strokes = makeStrokes(image);
    painted = 0;
    animationId = requestAnimationFrame(renderBatch);
  }

  function loadFromFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      startPainting(image);
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      alert("This photo could not be opened. Please choose another image.");
    };
    image.src = url;
  }

  photoInput.addEventListener("change", event => loadFromFile(event.target.files[0]));
  repaintButton.addEventListener("click", () => {
    if (sourceImage) startPainting(sourceImage);
    else photoInput.click();
  });
  saveButton.addEventListener("click", () => {
    const link = document.createElement("a");
    link.download = "artistic-portrait.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  });

  // Load photo.jpg automatically when it is in the same folder as index.html.
  const defaultPhoto = new Image();
  defaultPhoto.onload = () => startPainting(defaultPhoto);
  defaultPhoto.onerror = () => { empty.hidden = false; };
  defaultPhoto.src = "photo.jpg";

  // Keep the canvas responsive when the phone rotates or the browser resizes.
  window.addEventListener("resize", () => {
    if (!sourceImage) return;
    const size = `${window.innerWidth}x${window.innerHeight}`;
    if (size !== lastSize) {
      lastSize = size;
      startPainting(sourceImage);
    }
  });
})();
