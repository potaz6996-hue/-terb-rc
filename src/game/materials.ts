import * as THREE from 'three';

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return [canvas, canvas.getContext('2d')];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  renderer: THREE.WebGLRenderer,
  repeatX: number,
  repeatY: number,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

export interface CoupledTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function createCobblestoneTextureSet(renderer: THREE.WebGLRenderer): CoupledTextureSet {
  const [cCol, ctxCol] = makeCanvas(512);
  const [cBmp, ctxBmp] = makeCanvas(512);

  if (ctxCol && ctxBmp) {
    ctxCol.fillStyle = '#334155';
    ctxCol.fillRect(0, 0, 512, 512);
    ctxBmp.fillStyle = '#202020';
    ctxBmp.fillRect(0, 0, 512, 512);

    const rows = 10;
    const cols = 8;
    const cellH = 512 / rows;
    const cellW = 512 / cols;

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cellW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const hash = (r * 37 + c * 73) & 255;
        const base = 86 + (hash % 36);
        const warm = (hash >> 3) % 10;
        const x = c * cellW + offset + 4;
        const y = r * cellH + 4;
        const w = cellW - 8;
        const h = cellH - 8;

        const grad = ctxCol.createLinearGradient(x, y, x + w, y + h);
        grad.addColorStop(0, `rgb(${base + 12 + warm}, ${base + 10}, ${base + 14})`);
        grad.addColorStop(1, `rgb(${base - 14}, ${base - 12}, ${base - 6})`);
        ctxCol.fillStyle = grad;
        ctxCol.beginPath();
        ctxCol.roundRect(x, y, w, h, 10);
        ctxCol.fill();

        ctxCol.strokeStyle = 'rgba(255, 245, 225, 0.09)';
        ctxCol.lineWidth = 2;
        ctxCol.stroke();

        // Matching bevel height on bump map
        const bGrad = ctxBmp.createRadialGradient(
          x + w * 0.5,
          y + h * 0.5,
          4,
          x + w * 0.5,
          y + h * 0.5,
          Math.max(w, h) * 0.68
        );
        bGrad.addColorStop(0, '#f2f2f2');
        bGrad.addColorStop(0.75, '#c8c8c8');
        bGrad.addColorStop(1, '#585858');
        ctxBmp.fillStyle = bGrad;
        ctxBmp.beginPath();
        ctxBmp.roundRect(x, y, w, h, 10);
        ctxBmp.fill();
      }
    }
  }

  return {
    map: finalizeTexture(cCol, renderer, 6, 6, true),
    bumpMap: finalizeTexture(cBmp, renderer, 6, 6, false),
  };
}

export function createTerrainDetailTextureSet(renderer: THREE.WebGLRenderer): CoupledTextureSet {
  const [cCol, ctxCol] = makeCanvas(512);
  const [cBmp, ctxBmp] = makeCanvas(512);

  if (ctxCol && ctxBmp) {
    ctxCol.fillStyle = '#b4beb4';
    ctxCol.fillRect(0, 0, 512, 512);
    ctxBmp.fillStyle = '#828282';
    ctxBmp.fillRect(0, 0, 512, 512);

    let seed = 107;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    // Painterly micro-relief & grass blade grain (balanced midtone so vertexColors stay rich without white washout)
    for (let i = 0; i < 1100; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const rx = 2 + rand() * 9;
      const ry = 1.5 + rand() * 5;
      const rot = rand() * Math.PI;
      const lum = Math.round(154 + rand() * 44);
      ctxCol.fillStyle = `rgb(${lum}, ${lum + 3}, ${lum})`;
      ctxCol.beginPath();
      ctxCol.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
      ctxCol.fill();

      const bLum = Math.round(100 + rand() * 115);
      ctxBmp.fillStyle = `rgb(${bLum}, ${bLum}, ${bLum})`;
      ctxBmp.beginPath();
      ctxBmp.ellipse(x, y, rx * 0.9, ry * 0.9, rot, 0, Math.PI * 2);
      ctxBmp.fill();
    }

    // Crisp grass strokes
    for (let i = 0; i < 480; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const len = 4 + rand() * 9;
      const ang = -Math.PI * 0.5 + (rand() - 0.5) * 0.7;
      ctxCol.strokeStyle = rand() > 0.5 ? 'rgba(220,235,220,0.14)' : 'rgba(110,126,110,0.24)';
      ctxCol.lineWidth = 1.4;
      ctxCol.beginPath();
      ctxCol.moveTo(x, y);
      ctxCol.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctxCol.stroke();

      ctxBmp.strokeStyle = 'rgba(235,235,235,0.45)';
      ctxBmp.lineWidth = 1.6;
      ctxBmp.beginPath();
      ctxBmp.moveTo(x, y);
      ctxBmp.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctxBmp.stroke();
    }
  }

  return {
    map: finalizeTexture(cCol, renderer, 95, 95, true),
    bumpMap: finalizeTexture(cBmp, renderer, 95, 95, false),
  };
}

export function createRoofShingleTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512);
  if (ctx) {
    ctx.fillStyle = '#172554';
    ctx.fillRect(0, 0, 512, 512);
    const rows = 12;
    const cols = 10;
    const h = 512 / rows;
    const w = 512 / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (w * 0.5);
      for (let c = -1; c <= cols; c++) {
        const blue = 128 + ((r * 19 + c * 43) % 52);
        const x = c * w + off + 2;
        const y = r * h + 2;
        const grad = ctx.createLinearGradient(x, y, x, y + h);
        grad.addColorStop(0, `rgb(36, ${Math.round(blue * 0.62)}, ${blue + 26})`);
        grad.addColorStop(1, `rgb(18, ${Math.round(blue * 0.4)}, ${Math.max(70, blue - 18)})`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, w - 4, h - 4, 6);
        ctx.fill();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.18)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }
  return finalizeTexture(canvas, renderer, 3, 2, true);
}

export function createStoneWallTextureSet(renderer: THREE.WebGLRenderer): CoupledTextureSet {
  const [cCol, ctxCol] = makeCanvas(512);
  const [cBmp, ctxBmp] = makeCanvas(512);

  if (ctxCol && ctxBmp) {
    ctxCol.fillStyle = '#334155';
    ctxCol.fillRect(0, 0, 512, 512);
    ctxBmp.fillStyle = '#242424';
    ctxBmp.fillRect(0, 0, 512, 512);

    const rows = 8;
    const cols = 5;
    const h = 512 / rows;
    const w = 512 / cols;

    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (w * 0.5);
      for (let c = -1; c <= cols; c++) {
        const v = 74 + ((r * 29 + c * 53) % 34);
        const x = c * w + off + 3;
        const y = r * h + 3;
        const grad = ctxCol.createLinearGradient(x, y, x + w, y + h);
        grad.addColorStop(0, `rgb(${v + 12}, ${v + 16}, ${v + 24})`);
        grad.addColorStop(1, `rgb(${v - 10}, ${v - 6}, ${v + 4})`);
        ctxCol.fillStyle = grad;
        ctxCol.beginPath();
        ctxCol.roundRect(x, y, w - 6, h - 6, 4);
        ctxCol.fill();

        const b = 172 + ((r * 17 + c * 31) % 60);
        ctxBmp.fillStyle = `rgb(${b}, ${b}, ${b})`;
        ctxBmp.beginPath();
        ctxBmp.roundRect(x + 2, y + 2, w - 10, h - 10, 4);
        ctxBmp.fill();
      }
    }
  }

  return {
    map: finalizeTexture(cCol, renderer, 2, 2, true),
    bumpMap: finalizeTexture(cBmp, renderer, 2, 2, false),
  };
}

export function createBarkTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  if (ctx) {
    ctx.fillStyle = '#5c3318';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 64; i++) {
      const x = (i / 64) * 256;
      const shade = 70 + ((i * 37) % 42);
      ctx.fillStyle = `rgb(${shade + 22}, ${Math.round(shade * 0.62)}, ${Math.round(shade * 0.34)})`;
      ctx.fillRect(x, 0, 3 + (i % 3), 256);
    }
  }
  return finalizeTexture(canvas, renderer, 2, 2, true);
}

export function createWaterNormalTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = (x / size) * Math.PI * 2;
        const v = (y / size) * Math.PI * 2;
        const dx =
          Math.cos(u * 3 + Math.sin(v * 2)) * 0.45 +
          Math.cos(u * 6 - v * 4) * 0.25 +
          Math.sin(u * 9 + v * 7) * 0.15;
        const dy =
          Math.sin(v * 3 + Math.cos(u * 2)) * 0.45 +
          Math.sin(v * 6 + u * 5) * 0.25 +
          Math.cos(v * 9 - u * 6) * 0.15;
        const nx = Math.max(0, Math.min(255, Math.round((dx * 0.5 + 0.5) * 255)));
        const ny = Math.max(0, Math.min(255, Math.round((dy * 0.5 + 0.5) * 255)));
        const idx = (y * size + x) * 4;
        data[idx] = nx;
        data[idx + 1] = ny;
        data[idx + 2] = 242;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  return finalizeTexture(canvas, renderer, 4, 4, false);
}

export function createMagmaTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256);
  if (ctx) {
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(0, 0, 256, 256);
    let seed = 89;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    for (let i = 0; i < 85; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 6 + rand() * 18;
      ctx.fillStyle = i % 3 === 0 ? '#fef08a' : '#291512';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.4 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return finalizeTexture(canvas, renderer, 2, 2, true);
}

export function createGlowSpriteTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64);
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.25)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64);
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyDomeMesh(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(720, 48, 32);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      time: { value: 0 },
      topColor: { value: new THREE.Color(0x070d26) },
      midColor: { value: new THREE.Color(0x1f3f7a) },
      horizonColor: { value: new THREE.Color(0x6e84ab) },
      sunColor: { value: new THREE.Color(0xffc978) },
      auroraColor: { value: new THREE.Color(0x38bdf8) },
      sunDir: { value: new THREE.Vector3(0.58, 0.34, 0.42).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunColor;
      uniform vec3 auroraColor;
      uniform vec3 sunDir;
      varying vec3 vWorldPosition;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = p * 2.05 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldPosition);
        float h = dir.y;
        float t1 = smoothstep(-0.04, 0.24, h);
        float t2 = smoothstep(0.18, 0.85, h);
        vec3 col = mix(horizonColor, midColor, t1);
        col = mix(col, topColor, t2);

        // Balanced warm solar scattering without white washout
        float sunAmt = max(dot(dir, sunDir), 0.0);
        col += sunColor * (pow(sunAmt, 6.0) * 0.14 + pow(sunAmt, 38.0) * 0.28 + pow(sunAmt, 180.0) * 0.45);

        // Subtle animated painted sky clouds & celestial aurora ribbon
        if (h > 0.02) {
          vec2 cloudUv = dir.xz / (h + 0.28) * 1.45 + vec2(time * 0.012, -time * 0.008);
          float clouds = fbm(cloudUv);
          float cloudMask = smoothstep(0.48, 0.82, clouds) * smoothstep(0.02, 0.25, h) * (1.0 - smoothstep(0.55, 0.92, h));
          vec3 cloudLit = mix(vec3(0.68, 0.72, 0.82), sunColor * 0.88, pow(sunAmt, 3.0) * 0.65 + 0.12);
          col = mix(col, cloudLit, cloudMask * 0.28);

          // Faint high-altitude astral ribbon
          float ribbon = sin(dir.x * 5.0 + dir.z * 3.0 + time * 0.18 + clouds * 2.4);
          float auroraMask = smoothstep(0.65, 0.98, ribbon) * smoothstep(0.32, 0.78, h) * 0.12;
          col += auroraColor * auroraMask;
        }

        // Faint twinkling stars near zenith
        if (h > 0.34) {
          vec2 starGrid = floor(dir.xz / (h + 0.1) * 95.0);
          float s = hash21(starGrid);
          if (s > 0.992) {
            float twinkle = 0.55 + 0.45 * sin(time * 2.5 + s * 60.0);
            col += vec3(0.9, 0.95, 1.0) * smoothstep(0.34, 0.72, h) * twinkle * 0.55;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

export function createPortalVortexMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      time: { value: 0 },
      innerColor: { value: new THREE.Color(0x7dd3fc) },
      outerColor: { value: new THREE.Color(0x4f46e5) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform vec3 innerColor;
      uniform vec3 outerColor;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - 0.5;
        float r = length(p) * 2.0;
        float a = atan(p.y, p.x);
        float swirl = sin(a * 5.0 - time * 3.2 + r * 8.0) * 0.5 + 0.5;
        float ripple = sin(r * 14.0 - time * 4.5) * 0.5 + 0.5;
        float alpha = smoothstep(1.0, 0.15, r) * (0.35 + 0.55 * swirl * ripple);
        vec3 col = mix(innerColor, outerColor, r) * (1.25 + 0.5 * ripple);
        gl_FragColor = vec4(col, alpha * 0.85);
      }
    `,
  });
}
