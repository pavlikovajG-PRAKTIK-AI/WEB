/* ============================================================================
   js/sky.js — Sky colours through the day, clouds by weather, sun, moon with phases, stars
   ============================================================================ */
window.PS = window.PS || {};

PS.sky = (function () {
  let scene, camera, sunLight, hemiLight, skyDome, sunMesh, moonMesh, starField, cloudDome;
  let openMix = null, rainMix = 0, cloudCover = 0.3, cloudWind = 0.012, cloudTime = 0, moonKLast = null;

  /* ---------- Sky: colours blend continuously with the sun's height; drifting clouds; glowing sun; moon with phases ---------- */
  const SKY_VERT = `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const SKY_UNIFORMS = () => ({ top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() },
    glowCol: { value: new THREE.Color() }, glow: { value: 0 }, sunDir: { value: new THREE.Vector3(0, 1, 0) } });
  const SKY_FRAG = `uniform vec3 top, mid, hor, glowCol; uniform float glow; uniform vec3 sunDir; varying vec3 vDir;
    void main() {
      vec3 d = normalize(vDir); float h = d.y;
      vec3 c = mix(hor, mid, smoothstep(0.0, 0.22, h)); c = mix(c, top, smoothstep(0.22, 0.85, h));
      if (h < 0.0) c = mix(hor, hor * 0.8, smoothstep(0.0, -0.3, h));
      float sd = max(dot(d, normalize(sunDir)), 0.0);
      float band = exp(-abs(h) * 9.0);                       // warm light along the horizon on the sun's side
      c += glowCol * glow * (pow(sd, 6.0) * 0.55 + pow(sd, 2.0) * band * 0.5 + pow(sd, 90.0) * 0.6);
      gl_FragColor = vec4(c, 1.0);
    }`;
  const CLOUD_UNIFORMS = () => ({ time: { value: 0 }, cover: { value: 0.3 }, lit: { value: new THREE.Color(1, 1, 1) }, shade: { value: new THREE.Color(0.6, 0.65, 0.7) },
    sunDir: { value: new THREE.Vector3(0, 1, 0) }, glowCol: { value: new THREE.Color() }, glow: { value: 0 }, opacity: { value: 0.95 } });
  const CLOUD_FRAG = `uniform float time, cover, glow, opacity; uniform vec3 lit, shade, glowCol, sunDir; varying vec3 vDir;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return v; }
    void main() {
      vec3 d = normalize(vDir); if (d.y < 0.01) discard;
      vec2 uv = d.xz / (d.y + 0.08) * 1.15;                   // a flat cloud deck seen in perspective
      vec2 w = vec2(time, time * 0.37);
      float n = (fbm(uv + w) * 0.75 + fbm(uv * 2.7 - w * 1.6) * 0.25 - 0.5) * 1.6 + 0.5;   // stretched: clear gaps and full heads
      float lo = 0.8 - cover * 0.58;
      float dens = smoothstep(lo, lo + 0.22, n);
      if (dens < 0.01) discard;
      vec2 toSun = normalize(sunDir.xz + vec2(1e-4)) * 0.09;
      float n2 = (fbm(uv + w + toSun) * 0.75 + fbm((uv + toSun) * 2.7 - w * 1.6) * 0.25 - 0.5) * 1.6 + 0.5;
      float light = clamp(0.6 + (n - n2) * 3.0 - dens * 0.3, 0.0, 1.0);   // thinner towards the sun: brighter rim, darker cores
      vec3 c = mix(shade, lit, light);
      float sd = max(dot(d, normalize(sunDir)), 0.0);
      c += glowCol * glow * pow(sd, 8.0) * (1.0 - dens) * 0.8;          // silver lining near the sun
      float fade = smoothstep(0.01, 0.16, d.y);
      gl_FragColor = vec4(c, dens * fade * opacity);
    }`;

  // Keyframes along the sun's height (sin of its angle): night, twilight, sunset, golden hour, day
  const SKY_KEYS = [
    { e: -0.30, top: 0x040917, mid: 0x0a1630, hor: 0x13233e, fog: 0x0c1b30, light: 0x8fa6d6, sunI: 0.16, hemi: 0.28, stars: 0.88, glowCol: 0x000000, glow: 0.0, cLit: 0x5a6580, cShade: 0x161d2c },
    { e: -0.12, top: 0x0b1838, mid: 0x26305e, hor: 0x5a3f63, fog: 0x2a2c48, light: 0xb08aa0, sunI: 0.24, hemi: 0.34, stars: 0.45, glowCol: 0x9a4a5a, glow: 0.35, cLit: 0x8a6a80, cShade: 0x2a2840 },
    { e: 0.00, top: 0x2a3d78, mid: 0xb66a5a, hor: 0xf59a58, fog: 0xd88a60, light: 0xff9a55, sunI: 0.70, hemi: 0.55, stars: 0.0, glowCol: 0xff8a40, glow: 1.0, cLit: 0xffb27a, cShade: 0x7a5a6a },
    { e: 0.16, top: 0x2d5c9e, mid: 0xc99a7a, hor: 0xf6c98a, fog: 0xdfab7c, light: 0xffc48a, sunI: 0.95, hemi: 0.70, stars: 0.0, glowCol: 0xffb060, glow: 0.6, cLit: 0xffe2bd, cShade: 0x9a90a0 },
    { e: 0.38, top: 0x1865b2, mid: 0x74c4e6, hor: 0xd8eff7, fog: 0x8bcbe0, light: 0xfff4d4, sunI: 1.25, hemi: 0.85, stars: 0.0, glowCol: 0xfff2c8, glow: 0.35, cLit: 0xffffff, cShade: 0xb4c2d0 }
  ];
  const SKY_COLOURS = ['top', 'mid', 'hor', 'fog', 'light', 'glowCol', 'cLit', 'cShade'];
  const RAIN_DAY = { top: 0x26363f, mid: 0x526b75, hor: 0x7d9299, fog: 0x6c828a, cLit: 0x8a979e, cShade: 0x4a565e };
  let _ca, _cb, _v1, _v2, _q;   // made on first use: Three.js loads after this file
  function lerpHex(a, b, t, out) { if (!_cb) _cb = new THREE.Color(); return out.setHex(a).lerp(_cb.setHex(b), t); }
  function skyAt(e) {
    const K = SKY_KEYS; let i = 0; while (i < K.length - 2 && e > K[i + 1].e) i++;
    const a = K[i], b = K[i + 1], t = Math.max(0, Math.min(1, (e - a.e) / (b.e - a.e))), u = t * t * (3 - 2 * t);
    const o = {}; for (const k in a) o[k] = SKY_COLOURS.includes(k) ? lerpHex(a[k], b[k], u, new THREE.Color()) : a[k] + (b[k] - a[k]) * u;
    return o;
  }
  function sunTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, 'rgba(255,255,250,1)'); r.addColorStop(0.07, 'rgba(255,252,232,1)'); r.addColorStop(0.085, 'rgba(255,240,190,0.85)');
    r.addColorStop(0.16, 'rgba(255,224,150,0.38)'); r.addColorStop(0.4, 'rgba(255,205,130,0.12)'); r.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }
  /** Moon picture for a phase: k = cos(2*pi*age), lit side always drawn on the right (+x); the sprite is turned towards the sun. */
  function drawMoon(k) {
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), img = g.createImageData(N, N), D = img.data;
    const R = N * 0.3, cx = N / 2, cy = N / 2, litFrac = (1 - k) / 2;
    const mare = (x, y) => {   // a few soft grey seas
      let m = 0; [[-0.3, -0.25, 0.32], [0.2, -0.35, 0.22], [0.1, 0.15, 0.28], [-0.35, 0.3, 0.2], [0.42, 0.1, 0.14]].forEach(([mx, my, mr]) => { const q = Math.hypot(x - mx, y - my) / mr; if (q < 1) m = Math.max(m, (1 - q * q) * 0.6); });
      return m;
    };
    for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
      const x = (px + 0.5 - cx) / R, y = (py + 0.5 - cy) / R, rr = x * x + y * y, i = (py * N + px) * 4;
      if (rr <= 1) {
        const w = Math.sqrt(1 - y * y), t = (x - k * w) / 0.06, lit = Math.max(0, Math.min(1, 0.5 + t)) * (w > 0 ? 1 : 0);
        const limb = 0.82 + 0.18 * Math.sqrt(1 - rr), m = mare(x, y), base = (236 - m * 70) * limb;
        const a = Math.min(1, rr > 0.96 ? (1 - rr) / 0.04 : 1);
        D[i] = base; D[i + 1] = base; D[i + 2] = base * 0.97 + 6; D[i + 3] = 255 * a * (0.06 + 0.94 * lit);
      } else {   // faint halo, stronger near full moon
        const d = Math.sqrt(rr) - 1, h = Math.exp(-d * 3.2) * 0.32 * litFrac * litFrac;
        D[i] = 220; D[i + 1] = 228; D[i + 2] = 240; D[i + 3] = 255 * h;
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  const MOON_MONTH = 29.53, MOON_START_AGE = 7;   // the game starts near first quarter
  function moonAge() { return (((PS.state.getCurrentTotalDays() + MOON_START_AGE) % MOON_MONTH) + MOON_MONTH) % MOON_MONTH / MOON_MONTH; }
  /** Age of the moon (0 new, 0.5 full) and a word for it: used by the sky and can be shown in the HUD. */
  function getMoonPhase() {
    const a = moonAge(), names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
    return { age: a, lit: (1 - Math.cos(a * Math.PI * 2)) / 2, name: names[Math.round(a * 8) % 8] };
  }
  function updateSky(s, dt, sunAngle, sunElev, sx, sy, sz) {
    if (!_v1) { _ca = new THREE.Color(); _v1 = new THREE.Vector3(); _v2 = new THREE.Vector3(); _q = new THREE.Quaternion(); }
    const weather = s.weather || 'Sunny', isRain = weather === 'Tropical Rainstorm';
    const f = Math.min(1, dt * 0.35);
    rainMix += ((isRain ? 1 : 0) - rainMix) * f;
    cloudCover += ((isRain ? 0.97 : weather === 'Breezy' ? 0.52 : 0.34) - cloudCover) * f;
    cloudWind += ((isRain ? 0.03 : weather === 'Breezy' ? 0.024 : 0.01) - cloudWind) * f;
    cloudTime += dt * cloudWind;
    const k = skyAt(sunElev), night = 1 - Math.max(0, Math.min(1, (sunElev + 0.2) / 0.4));
    // A storm turns everything grey; at night that grey is dark
    const rc = (key) => new THREE.Color(RAIN_DAY[key]).lerp(_ca.setHex(0x0a121c), night * 0.85);
    ['top', 'mid', 'hor', 'fog', 'cLit', 'cShade'].forEach(key => k[key].lerp(rc(key), rainMix));
    const su = skyDome.material.uniforms, cu = cloudDome.material.uniforms;
    su.top.value.copy(k.top); su.mid.value.copy(k.mid); su.hor.value.copy(k.hor);
    su.glowCol.value.copy(k.glowCol); su.glow.value = k.glow * (1 - rainMix * 0.85);
    _v1.set(sx, sy, sz).normalize(); su.sunDir.value.copy(_v1); cu.sunDir.value.copy(_v1);
    cu.time.value = cloudTime; cu.cover.value = cloudCover; cu.lit.value.copy(k.cLit); cu.shade.value.copy(k.cShade);
    cu.glowCol.value.copy(k.glowCol); cu.glow.value = su.glow.value;
    scene.fog.color.copy(k.fog);
    sunLight.color.copy(k.light); sunLight.intensity = k.sunI * (1 - rainMix * 0.64); hemiLight.intensity = k.hemi * (1 - rainMix * 0.34);
    // In the open, by day, the sky light is turned down a little (it washed the grass out); under the canopy and at night it stays.
    const open = PS.terrain.isJungle(camera.position.x, camera.position.z) ? 0 : 1;
    openMix = openMix === null ? open : openMix + (open - openMix) * Math.min(1, dt * 1.5);
    hemiLight.intensity *= 1.14 - openMix * (0.14 + 0.22 * Math.max(0, Math.min(1, (sunElev - 0.1) / 0.28)));
    starField.material.opacity = k.stars * (1 - rainMix * 0.9) * (1 - cloudCover * 0.5);

    // Sun: a glowing disc, redder and larger-looking near the horizon, dimmed behind storm clouds
    const K = skyScale(), D = 1080 * K, dir = _v1;
    moonMesh.scale.set(110 * K, 110 * K, 1);
    sunMesh.position.set(camera.position.x + dir.x * D, camera.position.y + dir.y * D, camera.position.z + dir.z * D);
    sunMesh.visible = sunElev > -0.08;
    const low = 1 - Math.max(0, Math.min(1, sunElev / 0.3));
    sunMesh.material.color.setRGB(1, 1 - low * 0.25, 1 - low * 0.55);
    sunMesh.material.opacity = 1 - rainMix * 0.85;
    const ss = 150 * K * (1 + low * 0.25); sunMesh.scale.set(ss, ss, 1);

    // Moon: it trails the sun by its age (new moon beside the sun, full moon opposite), lit on the side facing the sun
    const age = moonAge(), ma = sunAngle - age * Math.PI * 2, mElev = Math.sin(ma);
    const moonK = Math.cos(age * Math.PI * 2);
    if (moonKLast === null || Math.abs(moonK - moonKLast) > 0.01) { moonKLast = moonK; moonMesh.material.map.image = drawMoon(moonK); moonMesh.material.map.needsUpdate = true; }
    _v2.set(Math.cos(ma) * 85, Math.max(-18, mElev * 92), -sz).normalize();
    moonMesh.position.set(camera.position.x + _v2.x * D * 0.98, camera.position.y + _v2.y * D * 0.98, camera.position.z + _v2.z * D * 0.98);
    moonMesh.visible = mElev > -0.06;
    const day = Math.max(0, Math.min(1, (sunElev + 0.05) / 0.3));
    moonMesh.material.opacity = (1 - day * 0.6) * (1 - rainMix * 0.9);
    // Turn the lit side towards the sun as seen on screen
    _q.copy(camera.quaternion).invert();
    const a = _v2.clone().applyQuaternion(_q), b = dir.clone().applyQuaternion(_q);
    moonMesh.material.rotation = Math.atan2(b.y - a.y, b.x - a.x);
    // Moonlight: a full moon lights the night a little
    if (sunElev < 0 && mElev > 0) hemiLight.intensity += 0.12 * getMoonPhase().lit * mElev * (1 - rainMix);
  }

  /** Build the sky dome, cloud layer, sun, moon and stars; keeps the camera and lights it colours. */
  function create(o) {
    ({ scene, camera, sunLight, hemiLight } = o);
    skyDome = new THREE.Mesh(new THREE.SphereGeometry(1150, 32, 20), new THREE.ShaderMaterial({
      uniforms: SKY_UNIFORMS(), vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false
    }));
    skyDome.renderOrder = -10; scene.add(skyDome);
    cloudDome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
      uniforms: CLOUD_UNIFORMS(), vertexShader: SKY_VERT, fragmentShader: CLOUD_FRAG, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false
    }));
    cloudDome.renderOrder = -7; scene.add(cloudDome);

    sunMesh = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTexture(), transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    sunMesh.scale.set(150, 150, 1); sunMesh.renderOrder = -8; scene.add(sunMesh);
    moonMesh = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(document.createElement('canvas')), transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    moonMesh.scale.set(110, 110, 1); moonMesh.renderOrder = -8; scene.add(moonMesh);

    const starGeo = new THREE.BufferGeometry(), starPos = [];
    for (let i = 0; i < 420; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.random() * Math.PI * 0.44, r = 1000;
      starPos.push(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) + 40, r * Math.sin(ph) * Math.sin(th));
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    starField = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 6, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false }));
    starField.renderOrder = -9; scene.add(starField);
  }
  /** Keep the sky, clouds and stars centred on the player. */
  /** The sky shrinks with a shorter view distance (lower graphics): otherwise the camera's far plane cuts a hole in the middle of the clouds. */
  function skyScale() { return Math.min(1, camera.far * 0.9 / 1150); }
  function follow() {
    const K = skyScale(); skyDome.scale.setScalar(K); cloudDome.scale.setScalar(K); starField.scale.setScalar(K);
    skyDome.position.copy(camera.position); cloudDome.position.copy(camera.position); starField.position.set(camera.position.x, 0, camera.position.z);
  }

  return {
    create, follow, update: updateSky, getMoonPhase
  };
})();
