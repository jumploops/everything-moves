import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function glowTexture(rgb = '255,244,214', size = 256) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${rgb},1)`);
  grad.addColorStop(0.22, `rgba(${rgb},0.55)`);
  grad.addColorStop(0.55, `rgba(${rgb},0.12)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return toTexture(c);
}

export function starTexture(size = 64) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.5)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return toTexture(c);
}

function shade(hex, f) {
  const r = Math.min(255, Math.max(0, ((hex >> 16) & 255) * f)) | 0;
  const g = Math.min(255, Math.max(0, ((hex >> 8) & 255) * f)) | 0;
  const b = Math.min(255, Math.max(0, (hex & 255) * f)) | 0;
  return `rgb(${r},${g},${b})`;
}

export function planetTexture(spec) {
  const w = 256, h = 128;
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');

  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, shade(spec.color, 1.15));
  grad.addColorStop(0.5, shade(spec.color, 1.0));
  grad.addColorStop(1, shade(spec.color, 0.8));
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);

  if (spec.bands) {
    let y = 0;
    let i = 0;
    while (y < h) {
      const bh = 6 + Math.random() * 16;
      g.fillStyle = spec.bands[i % spec.bands.length];
      g.globalAlpha = 0.55;
      g.fillRect(0, y, w, bh);
      y += bh;
      i++;
    }
    g.globalAlpha = 1;
  }

  if (spec.earth) {
    // continents: clusters of blobby green-brown patches
    for (let k = 0; k < 9; k++) {
      let x = Math.random() * w;
      let y = h * 0.18 + Math.random() * h * 0.64;
      g.fillStyle = Math.random() > 0.4 ? '#3e8a4f' : '#8a915e';
      for (let j = 0; j < 26; j++) {
        const r = 3 + Math.random() * 9;
        g.globalAlpha = 0.85;
        g.beginPath();
        g.arc((x + w) % w, y, r, 0, Math.PI * 2);
        g.fill();
        x += (Math.random() - 0.5) * 22;
        y += (Math.random() - 0.5) * 12;
      }
    }
    g.globalAlpha = 1;
    g.fillStyle = '#eef4ff';
    g.fillRect(0, 0, w, 7);
    g.fillRect(0, h - 7, w, 7);
  }

  if (spec.caps) {
    g.fillStyle = 'rgba(240,245,255,0.9)';
    g.fillRect(0, 0, w, 5);
    g.fillRect(0, h - 5, w, 5);
  }

  if (spec.craters) {
    for (let k = 0; k < 60; k++) {
      const r = 1 + Math.random() * 5;
      g.fillStyle = `rgba(0,0,0,${0.08 + Math.random() * 0.18})`;
      g.beginPath();
      g.arc(Math.random() * w, Math.random() * h, r, 0, Math.PI * 2);
      g.fill();
    }
  }

  // fine grain
  for (let k = 0; k < 500; k++) {
    g.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '0,0,0'},0.05)`;
    g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
  }

  return toTexture(c);
}

// Concentric translucent bands; RingGeometry has planar UVs so a square
// pattern of circles maps onto it correctly.
export function ringTexture(size = 256) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const cx = size / 2;
  const palette = ['rgba(232,210,155,', 'rgba(200,178,130,', 'rgba(245,228,190,', 'rgba(170,150,110,'];
  let r = size * 0.20;
  let i = 0;
  while (r < size * 0.5) {
    const bw = 2 + Math.random() * 7;
    const alpha = 0.15 + Math.random() * 0.55;
    g.strokeStyle = palette[i % palette.length] + alpha + ')';
    g.lineWidth = bw;
    g.beginPath();
    g.arc(cx, cx, r + bw / 2, 0, Math.PI * 2);
    g.stroke();
    r += bw + Math.random() * 2;
    i++;
  }
  return toTexture(c);
}
