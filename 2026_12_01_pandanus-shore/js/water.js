/* ============================================================================
   js/water.js — Living water, drawn by shaders like the sky (procedural noise, no image files).
   Sea: long swell from the open ocean, wind ripples, colour from the real depth over the
   sand (turquoise shallows, deep blue beyond), lines of surf that roll in and break on the
   beach, foam at the water's edge that follows the tide.
   Stream and brook: ripples carried downstream, riffles over the shallows.
   Under the waterfalls: rings spreading from the landing point, churning foam, spray.
   The materials stay MeshPhong (sun, moon, torch and fog still light them); only the
   colour, transparency and surface normal are rewritten per pixel.
   ============================================================================ */
window.PS = window.PS || {};

PS.water = (function () {
  const time = { value: 0 }, sea = { value: 0 }, rain = { value: 0 }, wind = { value: 0.2 }, quality = { value: 2 };   // quality: 0 low, 1 medium, 2 high
  const NOISE = `
    float w_hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float w_noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(w_hash(i), w_hash(i + vec2(1, 0)), f.x), mix(w_hash(i + vec2(0, 1)), w_hash(i + vec2(1, 1)), f.x), f.y); }
    float w_fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { v += a * w_noise(p); p = p * 2.07 + vec2(3.1, 7.7); a *= 0.5; } return v; }`;

  /* ---------- Depth of the sea: terrain heights baked once into small textures (one per island) ---------- */
  const HMIN = -7, HMAX = 3;
  function bakeHeights(cx, cz, size, res, heightAt) {
    const data = new Uint8Array(res * res * 4);
    for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
      const x = cx + ((i + 0.5) / res - 0.5) * size, z = cz + ((j + 0.5) / res - 0.5) * size;
      const v = Math.round(Math.max(0, Math.min(1, (heightAt(x, z) - HMIN) / (HMAX - HMIN))) * 255), k = (j * res + i) * 4;
      data[k] = data[k + 1] = data[k + 2] = v; data[k + 3] = 255;
    }
    const t = new THREE.DataTexture(data, res, res, THREE.RGBAFormat);
    t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
    return { tex: t, box: new THREE.Vector4(cx - size / 2, cz - size / 2, size, 0) };
  }

  /** Turns a MeshPhongMaterial into water. opts.mode: 'sea' | 'flow' | 'pool'. */
  function makeMaterial(opts) {
    const mat = new THREE.MeshPhongMaterial(Object.assign({ color: 0x2aa6cf, specular: 0x8fb4c2, shininess: 70, transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false }, opts.phong || {}));
    const mode = opts.mode === 'sea' ? 0 : opts.mode === 'flow' ? 1 : 2;
    const U = {
      wTime: time, wSea: sea, wRain: rain, wWind: wind, wQ: quality, wMode: { value: mode },
      wFlow: { value: new THREE.Vector2().copy(opts.flow || new THREE.Vector2(0, 1)) },
      wImpact: { value: (opts.impacts || []).concat([new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, -1)]).slice(0, 2) },
      wH1: { value: opts.h1 ? opts.h1.tex : null }, wB1: { value: opts.h1 ? opts.h1.box : new THREE.Vector4(0, 0, 1, 0) },
      wH2: { value: opts.h2 ? opts.h2.tex : null }, wB2: { value: opts.h2 ? opts.h2.box : new THREE.Vector4(0, 0, 1, 0) },
      wDeep: { value: new THREE.Color(opts.deep || 0x0b4f86) }, wAlpha: { value: opts.alpha || 0.86 }
    };
    mat.userData.water = U;
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float wTime, wWind; uniform int wMode; varying vec3 vWPos; varying vec3 vWNrm;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec4 wpos0 = modelMatrix * vec4(transformed, 1.0);
          if (wMode == 0) {   // the long swell of the open sea (the mesh is coarse: only big, slow waves here)
            transformed.y += (sin(dot(wpos0.xz, vec2(0.055, 0.032)) - wTime * 0.9) * 0.16 + sin(dot(wpos0.xz, vec2(-0.021, 0.07)) - wTime * 0.7) * 0.1) * (0.8 + wWind * 2.2);
          }
          vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vWNrm = normalize(mat3(modelMatrix) * objectNormal);`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float wTime, wSea, wAlpha, wRain, wWind; uniform int wQ; uniform int wMode; uniform vec2 wFlow; uniform vec3 wImpact[2], wDeep;
          uniform sampler2D wH1, wH2; uniform vec4 wB1, wB2; varying vec3 vWPos; varying vec3 vWNrm;
          ${NOISE}
          float groundAt(vec2 p) {   // terrain height under the water (deep ocean outside both islands)
            vec2 u1 = (p - wB1.xy) / wB1.z, u2 = (p - wB2.xy) / wB2.z;
            if (u1.x > 0.0 && u1.y > 0.0 && u1.x < 1.0 && u1.y < 1.0) return mix(${HMIN.toFixed(1)}, ${HMAX.toFixed(1)}, texture2D(wH1, u1).r);
            if (u2.x > 0.0 && u2.y > 0.0 && u2.x < 1.0 && u2.y < 1.0) return mix(${HMIN.toFixed(1)}, ${HMAX.toFixed(1)}, texture2D(wH2, u2).r);
            return -4.0;
          }
          // raindrops: each one starts a small ring that spreads and fades (two staggered grids)
          float rainH(vec2 p) {
            if (wRain < 0.01 || wQ == 0) return 0.0;
            float h = 0.0;
            for (int g = 0; g < 2; g++) {
              vec2 q = p * 1.7 + float(g) * vec2(0.37, 0.71), c = floor(q), f = fract(q) - 0.5;
              float rnd = w_hash(c + float(g) * 13.0), t = fract(wTime * (0.9 + rnd * 0.6) + rnd * 7.0);
              vec2 o = vec2(w_hash(c + 3.1), w_hash(c + 5.7)) - 0.5; float d = length(f - o * 0.5);
              h += sin((d - t * 0.45) * 38.0) * smoothstep(0.08, 0.0, abs(d - t * 0.45)) * (1.0 - t) * step(rnd, wRain * 0.9);
            }
            return h * 0.012;
          }
          // surface height used for the lighting (normals): several wave trains plus fine wind ripples
          float seaH(vec2 p) {
            float t = wTime;
            float h = sin(dot(p, vec2(0.055, 0.032)) - t * 0.9) * 0.16 + sin(dot(p, vec2(-0.021, 0.07)) - t * 0.7) * 0.1;
            h += sin(dot(p, vec2(0.31, 0.17)) - t * 1.9) * 0.035 + sin(dot(p, vec2(-0.12, 0.38)) - t * 2.3) * 0.03;
            h *= 0.8 + wWind * 2.0;   // a storm raises the sea
            if (wQ > 0) h += (w_noise(p * 3.1 - vec2(t * 0.8, -t * 0.5)) - 0.5) * (0.014 + wWind * 0.02);
            if (wQ > 1) h += (w_fbm(p * 0.9 + vec2(t * 0.35, t * 0.2)) - 0.5) * (0.05 + wWind * 0.07);
            return h + rainH(p);
          }
          float flowH(vec2 p) {   // ripples carried by the current, stretched along it
            vec2 d = normalize(wFlow), n = vec2(-d.y, d.x); float sp = length(wFlow);
            vec2 q = vec2(dot(p, n) * 2.2, dot(p, d) * 0.9) - vec2(0.0, wTime * sp * 1.6);
            float h = (w_noise(q * 1.3) - 0.5) * 0.08; if (wQ > 1) h += (w_fbm(q) - 0.5) * 0.04 + (w_noise(q * 3.3 + vec2(wTime * 0.3, -wTime * sp * 2.0)) - 0.5) * 0.03;
            for (int k = 0; k < 2; k++) {   // rings spreading from where a waterfall lands
              if (wImpact[k].z <= 0.0) continue;
              float r = distance(p, wImpact[k].xy), fall = exp(-r / (wImpact[k].z * 2.2));
              h += sin(r * 5.5 - wTime * 7.0) * 0.045 * fall + (w_noise(p * 2.5 + wTime * 1.5) - 0.5) * 0.08 * exp(-r / wImpact[k].z);
            }
            return h + rainH(p);
          }
          float surfH(vec2 p) { return wMode == 0 ? seaH(p) : flowH(p); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 P = vWPos.xz; float foam = 0.0, alpha = wAlpha;
          if (wMode == 0) {
            float depth = wSea - groundAt(P);
            if (depth < -0.05) discard;   // never draw the sea over dry sand
            vec3 shallow = vec3(0.30, 0.66, 0.62), mid = vec3(0.07, 0.42, 0.54);
            vec3 col = mix(shallow, mid, smoothstep(0.0, 1.6, depth)); col = mix(col, wDeep, smoothstep(1.2, 2.9, depth));
            float n = w_fbm(P * 0.35 + vec2(wTime * 0.12, 0.0));
            // breakers: lines of surf roll in over the shallows and break near the beach
            float ph = depth * 4.5 + n * 2.2 - wTime * 1.25;
            float line = smoothstep(0.84, 0.99, sin(ph)) * smoothstep(1.9, 0.35, depth) * smoothstep(0.05, 0.25, depth);
            float lace = smoothstep(0.42, 0.78, w_noise(P * 1.7 + vec2(wTime * 0.4, wTime * 0.25)));
            foam = line * (0.45 + 0.55 * lace);
            // the swash: foam at the water's edge, rushing up and draining back with every wave
            float swash = 0.1 + 0.08 * sin(wTime * 1.25 - n * 3.0);
            foam = max(foam, smoothstep(swash, swash * 0.3, depth) * (0.35 + 0.65 * lace));
            // scattered whitecaps on the open sea
            foam = max(foam, smoothstep(0.86, 0.95, w_fbm(P * 0.12 + vec2(wTime * 0.05, wTime * 0.03))) * smoothstep(3.0, 7.0, depth) * 0.6);
            // under storm clouds the sea turns grey-green and the surf heavier
            float storm = wRain * wWind;
            col = mix(col, col * 0.55 + vec3(0.07, 0.1, 0.1), storm * 0.7);
            foam = max(foam, smoothstep(0.78, 0.98, sin(ph * 0.7 + 1.3)) * smoothstep(3.2, 0.6, depth) * smoothstep(0.05, 0.3, depth) * storm * (0.4 + 0.6 * lace));
            foam = max(foam, smoothstep(0.72 - storm * 0.12, 0.9, w_fbm(P * 0.18 + vec2(wTime * 0.12, wTime * 0.07))) * smoothstep(1.8, 4.0, depth) * wWind * 0.75);
            diffuseColor.rgb = col;
            alpha = mix(0.35, wAlpha, smoothstep(0.0, 2.0, depth));
          } else {
            vec3 base = diffuseColor.rgb * 0.5;   // the material colour (turns brown when the stream is muddy), darker: clear water shows its bed
            float n = w_noise(P * vec2(1.3, 1.3) - normalize(wFlow) * wTime * length(wFlow) * 2.0);
            diffuseColor.rgb = base * (0.85 + 0.3 * n);
            float riff = smoothstep(0.62, 0.9, w_fbm(P * 1.6 - normalize(wFlow) * wTime * length(wFlow) * 2.4)) * (wMode == 1 ? 0.55 : 0.3);
            foam = riff;
            for (int k = 0; k < 2; k++) {
              if (wImpact[k].z <= 0.0) continue;
              float r = distance(P, wImpact[k].xy), R = wImpact[k].z;
              float churn = smoothstep(0.35, 0.75, w_fbm(P * 2.2 + vec2(wTime * 1.3, -wTime * 0.9)));
              foam = max(foam, smoothstep(R * 1.3, R * 0.2, r) * (0.5 + 0.5 * churn));
              foam = max(foam, smoothstep(0.88, 1.0, sin(r * 5.5 - wTime * 7.0)) * smoothstep(R * 3.2, R * 0.8, r) * 0.55);
            }
          }
          bool falling = wMode == 1 && abs(vWNrm.y) < 0.6;   // a step of the brook: water pouring over the lip
          if (falling) {
            vec2 fq = vec2((vWPos.x - vWPos.z) * 2.6, vWPos.y * 0.5 + wTime * 2.8);
            float st = w_fbm(vec2(fq.x, fq.y * 0.35)) * 0.7 + w_noise(fq * vec2(1.0, 0.18)) * 0.3;
            foam = smoothstep(0.35, 0.75, st) * 0.85; alpha = 0.45 + 0.4 * st;
          }
          // looking straight down you see into the water; at a low angle it mirrors the sky (Fresnel)
          vec3 Vw = normalize(cameraPosition - vWPos); float fres = pow(1.0 - clamp(abs(Vw.y), 0.0, 1.0), 3.0);
          alpha = mix(alpha * 0.7, max(alpha, 0.93), fres);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.78, 0.86), fres * 0.35);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96, 0.98, 1.0), clamp(foam, 0.0, 1.0));
          diffuseColor.a = clamp(max(alpha, foam * 0.95), 0.0, 1.0);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          if (abs(vWNrm.y) > 0.6) { float e = 0.12; vec2 q = vWPos.xz;
            float hx = (surfH(q + vec2(e, 0.0)) - surfH(q - vec2(e, 0.0))) / (2.0 * e);
            float hz = (surfH(q + vec2(0.0, e)) - surfH(q - vec2(0.0, e))) / (2.0 * e);
            vec3 nW = normalize(vec3(-hx * 1.6, 1.0, -hz * 1.6));
            normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz); }`);
    };
    return mat;
  }

  /** Mist at the foot of a waterfall: soft white specks rising and fading. */
  function makeSpray(scene, x, y, z, width) {
    const n = 60, pos = new Float32Array(n * 3), seed = [];
    for (let i = 0; i < n; i++) seed.push([Math.random(), Math.random() - 0.5, Math.random() - 0.5]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32; const ctx = c.getContext('2d');
    const gr = ctx.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 32, 32);
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.7, transparent: true, opacity: 0.5, depthWrite: false }));
    pts.position.set(x, y, z); scene.add(pts);
    pts.userData = { seed, width, n };
    return pts;
  }
  function updateSpray(pts, dt, strength) {
    const p = pts.geometry.attributes.position, { seed, width, n } = pts.userData;
    for (let i = 0; i < n; i++) {
      const s = seed[i]; s[0] = (s[0] + dt * (0.35 + (i % 5) * 0.06)) % 1; const t = s[0];
      p.setXYZ(i, s[1] * width * (0.6 + t), t * 1.6 * strength, s[2] * width * 0.8 * (0.6 + t));
    }
    p.needsUpdate = true; pts.material.opacity = 0.45 * strength; pts.visible = strength > 0.05;
  }

  /** t: seconds; rainK 0..1 (rain on the water); windK 0..1 (calm → storm), both eased by the caller. */
  function setQuality(q) { quality.value = q; }
  function update(t, seaLevel, rainK, windK) { time.value = t; sea.value = seaLevel; if (rainK != null) rain.value = rainK; if (windK != null) wind.value = windK; }

  return { makeMaterial, bakeHeights, makeSpray, updateSpray, update, setQuality };
})();
