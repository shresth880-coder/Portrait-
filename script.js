
const canvas = document.getElementById("picture");
const ctx = canvas.getContext("2d");

const photo = new Image();

let strokes = [];
let painted = 0;
let animationFrame = null;

const random = (min, max) =>
  Math.random() * (max - min) + min;

function startPainting() {
  const W = 900;
  const H = 506;

  canvas.width = W;
  canvas.height = H;

  // Crop the photo to a landscape 16:9 frame.
  const targetRatio = W / H;

  let sx = 0;
  let sy = 0;
  let sw = photo.naturalWidth;
  let sh = photo.naturalHeight;

  if (sw / sh > targetRatio) {
    sw = sh * targetRatio;
    sx = (photo.naturalWidth - sw) / 2;
  } else {
    sh = sw / targetRatio;
    sy = (photo.naturalHeight - sh) / 2;
  }

  const sample = document.createElement("canvas");
  sample.width = 600;
  sample.height = 338;

  const sctx = sample.getContext("2d", {
    willReadFrequently: true
  });

  sctx.drawImage(
    photo,
    sx, sy, sw, sh,
    0, 0, 600, 338
  );

  const data = sctx.getImageData(
    0, 0, 600, 338
  ).data;

  strokes = [];

  // Generate tiny colourful paint strokes.
  for (let i = 0; i < 52000; i++) {
    const x = Math.floor(Math.random() * 600);
    const y = Math.floor(Math.random() * 338);

    const p = (y * 600 + x) * 4;

    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];

    const left = Math.max(0, x - 2);
    const right = Math.min(599, x + 2);
    const top = Math.max(0, y - 2);
    const bottom = Math.min(337, y + 2);

    const light = (xx, yy) => {
      const q = (yy * 600 + xx) * 4;

      return (
        data[q] * 0.299 +
        data[q + 1] * 0.587 +
        data[q + 2] * 0.114
      );
    };

    const gx = light(right, y) - light(left, y);
    const gy = light(x, bottom) - light(x, top);

    const angle =
      Math.atan2(gy, gx) +
      Math.PI / 2 +
      random(-0.65, 0.65);

    const length = random(2, 7);
    const brightness = random(0.86, 1.17);
    const warmth = random(0, 13);

    const color = [
      Math.min(255, Math.round(r * brightness + warmth)),
      Math.min(255, Math.round(g * brightness + warmth * 0.45)),
      Math.min(255, Math.round(b * brightness + warmth * 0.2))
    ];

    strokes.push({
      x,
      y,
      dx: Math.cos(angle) * length,
      dy: Math.sin(angle) * length,
      color,
      width: random(1.1, 3.1)
    });
  }

  // Paint dark strokes before brighter details.
  strokes.sort((a, b) =>
    (a.color[0] + a.color[1] + a.color[2]) -
    (b.color[0] + b.color[1] + b.color[2])
  );

  ctx.fillStyle = "#08070a";
  ctx.fillRect(0, 0, W, H);

  painted = 0;

  if (animationFrame) {
    cancelAnimationFrame(animationFrame);
  }

  animationFrame = requestAnimationFrame(drawBatch);
}

function drawBatch() {
  // Only 45 strokes are drawn in each frame.
  // This makes the portrait appear slowly.
  const end = Math.min(
    painted + 45,
    strokes.length
  );

  for (; painted < end; painted++) {
    const s = strokes[painted];

    const x = s.x * canvas.width / 600;
    const y = s.y * canvas.height / 338;

    ctx.strokeStyle = `rgb(${s.color.join(",")})`;

    ctx.lineWidth =
      s.width * canvas.width / 600;

    ctx.lineCap = "round";

    ctx.beginPath();

    ctx.moveTo(
      x - s.dx / 2,
      y - s.dy / 2
    );

    ctx.lineTo(
      x + s.dx / 2,
      y + s.dy / 2
    );

    ctx.stroke();
  }

  if (painted < strokes.length) {
    animationFrame = requestAnimationFrame(drawBatch);
  } else {
    animationFrame = null;
  }
}

// Load the photo from the same folder.
photo.onload = startPainting;
photo.onerror = () => {
  console.error("photo.jpg could not be loaded.");
};

photo.src = "photo.jpg";
