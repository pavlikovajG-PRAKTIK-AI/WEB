/* Mesa Station — the air and the land outside: one model of the dusty sky for the sky itself and for the haze over the land,
   ground and cliffs textured from NASA photos, mesas out to 16 km, the front of a dust storm, blowing dust and a dust devil.
   Used by js/world.js. The haze takes the colour of the sky behind it, so distant land fades into the sky as in the rover photos. */
window.MS = window.MS || {};

MS.scenery = (function () {
  const U = MS.util, T = MS.terrain, FAR = 17000, MARS_R = 3389500;     // ✓ mean radius of Mars in metres
  // shared by every material (the same objects, so one change reaches all)
  const air = {
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uAir: { value: new THREE.Vector4(0.45, 1, 0, 0) },       // dust τ, daylight, low Sun, seconds
    uFront: { value: new THREE.Vector4(0, -1, -1, 0) }, uHaze: { value: 0.0002 },                          // storm: direction x, z · distance m (<0 none) · strength
  };
  const NOISE = `
  float mh(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13+p.y*3.7); }
  float mn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mh(i),mh(i+vec2(1.,0.)),f.x),mix(mh(i+vec2(0.,1.)),mh(i+vec2(1.,1.)),f.x),f.y); }
  float mf(vec2 p){ return mn(p)*.5+mn(p*2.03+7.1)*.27+mn(p*4.1+3.7)*.15+mn(p*8.3+1.9)*.08; }`;
  // The sky: colours measured on Perseverance and Curiosity photos (PIA26344, PIA26479): pale pinkish cream at the horizon,
  // grey-brown higher up. Dust scatters light forward: a bright glow round the Sun, bluish when the Sun is low.
  const SKY = `
  uniform vec3 uSun; uniform vec4 uAir; uniform vec4 uFront; uniform float uHaze;
  ${NOISE}
  vec3 marsSky(vec3 d){
    float up=max(d.y,0.), dusty=clamp((uAir.x-.5)/3.5,0.,1.), day=uAir.y, low=uAir.z, ca=max(dot(d,uSun),0.);
    vec3 hor=mix(vec3(.945,.815,.715),vec3(.70,.475,.31),dusty), top=mix(vec3(.60,.495,.415),vec3(.60,.395,.25),dusty);
    vec3 c=mix(top,hor,exp(-up*mix(2.7,1.5,dusty)));
    c*=mix(1.,.62+.5*ca,low);                                                        // evening: the side away from the Sun darkens
    float clear=1.-.75*dusty;
    c=mix(c,vec3(.66,.74,.84),low*clear*(pow(ca,14.)*.55+pow(ca,90.)*.35));           // blue glow round the low Sun
    c+=vec3(1.,.93,.82)*clear*(pow(ca,5.)*.07+pow(ca,48.)*.14+pow(ca,700.)*.35)*(1.-.5*low);
    return c*(day*exp(-max(uAir.x-.45,0.)*.17))+vec3(.011,.011,.017)*(1.-day);
  }
  // heaped round billows: the distance to the nearest of scattered points, in three sizes
  float pf(vec2 p,float t){ vec2 i=floor(p),f=p-i; float m=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); float h=mh(i+g+.5); vec2 o=g+.5+.38*vec2(sin(h*40.+t*.02),cos(h*71.+t*.017))-f; m+=exp(-7.*dot(o,o)); } return 1.-clamp(-log(m+1e-4)/7.,0.,1.); }
  float puffs(vec2 p,float t){ return pf(p,t)*.40+pf(p*2.3+3.1,t)*.22+.38*(.30+.95*mf(p*1.9+vec2(t*.002,-t*.005))); }
  // the front of a dust storm: a wall of billowing dust 5–7 km high; a = how much of it lies between the eye and distance dist
  vec4 marsFront(vec3 d,float dist){
    if(uFront.w<=0.||uFront.z<=0.) return vec4(0.);
    vec2 h=d.xz/max(length(d.xz),1e-4); float c=dot(h,uFront.xy); if(c<.08) return vec4(0.);
    float D=uFront.z/c; if(dist<D) return vec4(0.);
    float s=(h.x*uFront.y-h.y*uFront.x)*D, z=D*d.y/max(length(d.xz),1e-4), t=uAir.w;
    float crest=4700.+3000.*(mf(vec2(s*.00012+3.,t*.0008))-.45);
    vec2 q=vec2(s,z*1.15)*.00052+vec2(t*.0009,-t*.0022); q+=.16*vec2(mn(q*2.6+4.),mn(q*2.6+9.));
    float b=puffs(q,t), up=puffs(q+vec2(.05,.16),t), fine=mf(q*4.3+vec2(t*.004,-t*.01)), in1=(crest-z)/crest*1.5+(b-.62)*.72+(fine-.5)*.30, a=smoothstep(-.02,.15,in1);   // rounded, boiling edge
    a*=1.-smoothstep(30000.,58000.,abs(s)); a*=.55+.45*smoothstep(-200.,600.,dist-D);
    float lit=clamp(.5+(b-up)*1.25+(b-.68)*1.1+(fine-.5)*.62+.30*(z/crest-.45),0.,1.);
    vec3 col=mix(vec3(.43,.29,.20),vec3(.86,.68,.53),lit);
    col=mix(col,vec3(.52,.365,.26),.65*(1.-smoothstep(100.,2300.,z)));               // thick, even dust near the ground
    col*=uAir.y*mix(1.,.6,uAir.z);
    vec3 veil=marsSky(normalize(vec3(d.x,max(d.y,.01),d.z)));                         // far away the wall itself is seen through haze
    col=mix(col,veil,(1.-exp(-D*.000024))*.85);
    return vec4(col,a*uFront.w);
  }
  vec3 marsView(vec3 d){ vec3 c=marsSky(d); vec4 f=marsFront(d,1e9); return mix(c,f.rgb,f.a); }
  vec3 marsHaze(vec3 col,vec3 v){
    float dist=length(v); vec3 d=v/max(dist,.001), q=normalize(vec3(d.x,max(d.y,.012),d.z));
    col=mix(marsSky(q),col,exp(-dist*uHaze)); vec4 f=marsFront(vec3(d.x,max(d.y,0.),d.z),dist);
    return mix(col,f.rgb,f.a);
  }`;

  // Three.js fog replaced by this haze in every material that has fog
  THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vHaze;\n#endif';
  THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vHaze = mvPosition.xyz;\n#endif';
  THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; varying vec3 vHaze;\n ${SKY}\n#endif`;
  THREE.ShaderChunk.fog_fragment = '#ifdef USE_FOG\n gl_FragColor.rgb = marsHaze(gl_FragColor.rgb, (vec4(vHaze, 0.) * viewMatrix).xyz);\n#endif';
  const hook = sh => { Object.assign(sh.uniforms, air); };
  THREE.Material.prototype.onBeforeCompile = hook;

  // ---- textures
  const cache = {};
  function tex(name, mirrorV) {
    if (cache[name]) return cache[name];
    const t = new THREE.TextureLoader().load(MS.timg[name]); t.wrapS = THREE.RepeatWrapping; t.wrapT = mirrorV ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping; t.anisotropy = 8;
    return (cache[name] = t);
  }
  const WORLD_V = `
    #ifdef USE_INSTANCING
      vec4 wq = modelMatrix * instanceMatrix * vec4(transformed, 1.); vWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
    #else
      vec4 wq = modelMatrix * vec4(transformed, 1.); vWN = normalize(mat3(modelMatrix) * objectNormal);
    #endif
    vWP = wq.xyz;`;
  // relief from the brightness of the photo, computed per pixel
  const BUMP = `vec3 bumped(vec3 p, vec3 n, float h, float k){ vec3 sx=dFdx(p), sy=dFdy(p), r1=cross(sy,n), r2=cross(n,sx); float det=dot(sx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*n-k*g); }`;

  // Ground: wind-blown sand with fields of gravel; steep slopes show the layered rock of the Mount Sharp butte (PIA26559)
  function groundMaterial(far) {
    const m = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 1, specular: 0x000000 });
    m.extensions = { derivatives: true };
    m.onBeforeCompile = sh => {
      hook(sh); Object.assign(sh.uniforms, { tSand: { value: tex('sand') }, tGrav: { value: tex('gravel') }, tCliff: { value: tex('cliff', true) } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <project_vertex>', WORLD_V + '\n#include <project_vertex>');
      sh.fragmentShader = sh.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\nvarying vec3 vWP; varying vec3 vWN; uniform sampler2D tSand, tGrav, tCliff; float gH; float gK;\n' + BUMP + `
        vec3 strata(vec3 p, vec3 n, float k){ vec2 w=abs(n.xz)+.001; w=pow(w,vec2(4.)); w/=w.x+w.y; float v=p.y*k*2.+.06*mf(p.xz*k*3.); return texture2D(tCliff,vec2(p.z*k,v)).rgb*w.x+texture2D(tCliff,vec2(p.x*k+.37,v)).rgb*w.y; }`)
      .replace('#include <map_fragment>', `
        { vec2 p=vWP.xz; float dist=length(vWP-cameraPosition), sl=1.-normalize(vWN).y; mat2 r1=mat2(.788,-.616,.616,.788), r2=mat2(-.259,.966,-.966,-.259);
          float n1=mf(p*.021), n2=mf(p*.13+5.), nn=mf(p*.0016+2.);
          vec3 sand=mix(texture2D(tSand,p*.23).rgb,texture2D(tSand,r1*p*.057).rgb,smoothstep(.35,.65,mn(p*.35)));
          sand*=.55+.9*texture2D(tSand,r2*p*.0125).g;
          vec3 grav=mix(texture2D(tGrav,p*.15).rgb,texture2D(tGrav,r1*p*.19+.3).rgb,smoothstep(.4,.6,mn(p*.09)));
          grav*=.62+.76*texture2D(tGrav,r2*p*.021).g;
          float gm=smoothstep(.40,.60,n1*.62+n2*.38+(texture2D(tGrav,p*.15).g-.5)*.25);
          gm=max(gm,smoothstep(.10,.22,sl));
          vec3 a=mix(sand,grav,gm);
          a=mix(a,vec3(.5)*(.72+.56*mf(p*.03)),smoothstep(120.,900.,dist)*.55);         // small detail melts together with distance
          a*=vec3(.90,1.04,1.17)*mix(vec3(1.06,1.,.94),vec3(.88,.90,.93),smoothstep(.35,.7,nn));             // brighter dust, darker sand sheets
          float cl=smoothstep(.13,.34,sl+(n2-.5)*.10);
          vec3 st=mix(strata(vWP,vWN,.0105),strata(vWP,vWN,.0024),${far ? '.62' : '.25'});
          a=mix(a,st*vec3(.94,.90,.88)*(.78+.44*mf(vec2(vWP.y*.09,n1*2.))),cl);
          gH=dot(a,vec3(.33)); gK=mix(.05,.9,cl)*(1.-smoothstep(30.,260.,dist)*(1.-cl))*(1.-smoothstep(900.,4000.,dist));
          diffuseColor.rgb*=a*2.; }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if(gK>.002) normal=bumped(-vViewPosition,normal,gH,gK);');
    };
    return m;
  }
  // Rocks: the outcrop photographed by Perseverance (PIA26344), laid on from three sides; dust lies on the upper faces
  let rockM = null;
  function rockMaterial() {
    if (rockM) return rockM;
    const m = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 4, specular: 0x0a0807 }); m.extensions = { derivatives: true };
    m.onBeforeCompile = sh => {
      hook(sh); Object.assign(sh.uniforms, { tOut: { value: tex('outcrop') }, tSand: { value: tex('sand') } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <project_vertex>', WORLD_V + '\n#include <project_vertex>');
      sh.fragmentShader = sh.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\nvarying vec3 vWP; varying vec3 vWN; uniform sampler2D tOut, tSand; float gH;\n' + BUMP)
      .replace('#include <map_fragment>', `
        { vec3 n=normalize(vWN), w=pow(abs(n),vec3(5.)); w/=w.x+w.y+w.z; vec3 p=vWP*.55; vec2 q=vec2(.31,.77);
          vec3 a=texture2D(tOut,p.zy).rgb*w.x+texture2D(tOut,p.xz+q).rgb*w.y+texture2D(tOut,p.xy).rgb*w.z;
          float f=dot(a,vec3(.33)); a*=.82+.36*mn(vWP.xz*3.+vWP.y*5.);
          float dust=smoothstep(.62,.96,n.y+(.5-f)*.55); gH=f;
          diffuseColor.rgb=mix(vColor*vec3(.92,1.03,1.13)*a*2.1,vec3(.51,.425,.36)*texture2D(tSand,p.xz).rgb*2.,dust*.72); }`)
      .replace('#include <color_fragment>', '')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=bumped(-vViewPosition,normal,gH,.02*(1.-smoothstep(15.,90.,length(vViewPosition))));');
    };
    return (rockM = m);
  }

  // ---- far land: the plain goes on and rises into mesas and knobs like those of Deuteronilus Mensae; heights are invented,
  //      the drop of the surface with distance is real (the planet is a ball: 38 m at 16 km)
  function farHeight(x, z) {
    const r = Math.hypot(x, z), grow = U.smooth(1500, 4200, r);
    let h = T.height(x, z);
    if (grow > 0) {
      const n = U.fbm(x * 0.00036 + 31.7, z * 0.00036 + 8.2, 4) + (U.fbm(x * 0.0021 + 3, z * 0.0021 + 9, 3) - 0.5) * 0.10, size = 0.45 + 1.1 * U.fbm(x * 0.00013 + 5, z * 0.00013 + 2, 2);
      const cliff = U.smooth(0.572, 0.606, n), step = U.smooth(0.615, 0.64, n), apron = U.smooth(0.46, 0.587, n);
      h += grow * size * (430 * cliff + 190 * step + 150 * apron * apron) * (0.7 + 0.5 * U.smooth(3000, 11000, r));
      h += grow * (U.fbm(x * 0.0045, z * 0.0045, 4) - 0.5) * (22 + 60 * apron * (1 - step));
      h += U.smooth(12500, 16500, r) * 240 * (U.fbm(x * 0.0005 + 77, z * 0.0005, 4) - 0.25);                 // the last ridges close the view
    }
    return h;
  }
  function buildFar(scene, colour) {
    const na = 1100, nr = 170, r0 = 1080, pos = new Float32Array(na * nr * 3), col = new Float32Array(na * nr * 3), idx = new Uint32Array(na * (nr - 1) * 6);
    for (let j = 0, i = 0; j < nr; j++) {
      const r = r0 * Math.pow(FAR / r0, j / (nr - 1));
      for (let k = 0; k < na; k++, i++) {
        const a = (k + (j % 2) * 0.5) / na * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, inside = Math.max(Math.abs(x), Math.abs(z)) < T.HALF - 12;
        const h = farHeight(x, z), c = colour(x, z, h);
        pos[i * 3] = x; pos[i * 3 + 1] = h - (r > 1700 ? (r * r - 1700 * 1700) / (2 * MARS_R) : 0) - (inside ? 14 : 0.4); pos[i * 3 + 2] = z; col.set(c, i * 3);
      }
    }
    for (let j = 0, q = 0; j < nr - 1; j++) for (let k = 0; k < na; k++) {
      const k1 = (k + 1) % na, a = j * na + k, b = j * na + k1, c = (j + 1) * na + k, d = (j + 1) * na + k1;
      if (j % 2) { idx[q++] = a; idx[q++] = b; idx[q++] = d; idx[q++] = a; idx[q++] = d; idx[q++] = c; } else { idx[q++] = a; idx[q++] = b; idx[q++] = c; idx[q++] = b; idx[q++] = d; idx[q++] = c; }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, groundMaterial(true)); m.frustumCulled = false; scene.add(m); return m;
  }

  // ---- sky dome
  let dome = null;
  function buildSky(scene) {
    const m = new THREE.ShaderMaterial({ uniforms: air, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vD; ${SKY}\n void main(){ vec3 c=marsView(normalize(vD)); c+=(mh(gl_FragCoord.xy)-.5)/170.; gl_FragColor=vec4(c,1.); }` });
    dome = new THREE.Mesh(new THREE.SphereGeometry(2600, 64, 32), m); dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome); return dome;
  }

  // ---- dust blown past the visor in a storm, and a dust devil on the plain around midday
  let grains = null, devil = null;
  function buildDust(scene) {
    const N = 1600, R = U.rng(4711), p = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) p[i] = R();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    grains = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uEye: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3() }, uA: { value: 0 }, uC: { value: new THREE.Color() } },
      vertexShader: `uniform vec3 uEye,uWind; varying float vA; void main(){ vec3 b=vec3(44.,9.,44.), p=position*b+uWind*(.7+.6*position.y)+vec3(0.,sin(position.x*40.+uWind.x*.4)*.3,0.); p=mod(p-uEye+b*.5,b)-b*.5+uEye; vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; float d=-m.z; vA=smoothstep(.6,2.5,d)*(1.-smoothstep(12.,22.,d)); gl_PointSize=clamp((20.+30.*position.x)/d,1.,16.); }`,
      fragmentShader: `uniform float uA; uniform vec3 uC; varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(uC,(1.-smoothstep(.1,1.,r))*uA*vA); }` }));
    grains.frustumCulled = false; grains.visible = false; scene.add(grains);
    const cg = new THREE.CylinderGeometry(1, 1, 1, 48, 40, true); cg.translate(0, 0.5, 0);
    devil = new THREE.Mesh(cg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.FrontSide, uniforms: Object.assign({ uT: { value: 0 }, uA: { value: 0 } }, air),
      vertexShader: `uniform float uT; varying vec2 vU; varying float vF; varying vec3 vW; void main(){ float y=position.y; vec3 p=position; float w=mix(.22,1.,pow(y,.75))*(1.+.16*sin(y*17.-uT*2.1)+.10*sin(y*41.+uT*3.3));
        p.xz*=w; p.x+=.55*sin(y*3.1+uT*.35)*y; p.z+=.45*sin(y*4.3-uT*.28)*y; vU=vec2(uv.x,y); vec4 q=modelMatrix*vec4(p,1.); vW=q.xyz; vec3 n=normalize(mat3(modelMatrix)*vec3(normal.x,0.,normal.z)); vF=abs(dot(n,normalize(cameraPosition-q.xyz))); gl_Position=projectionMatrix*viewMatrix*q; }`,
      fragmentShader: `uniform float uT,uA; varying vec2 vU; varying float vF; varying vec3 vW; ${SKY}
        void main(){ float a=vU.x*6.2832; float n=mf(vec2(cos(a),sin(a))*2.2+vec2(uT*.5,vU.y*9.-uT*.9)); float s=mf(vec2(vU.x*8.+vU.y*5.-uT*1.4,vU.y*16.));
          float k=pow(vF,1.6)*(.45+.55*n)*(.6+.5*s)*(1.-smoothstep(.45,1.,vU.y))*smoothstep(0.,.03,vU.y); vec3 c=vec3(.86,.655,.49)*(.72+.45*n)*uAir.y; gl_FragColor=vec4(marsHaze(c,vW-cameraPosition),k*uA); }` }));
    devil.frustumCulled = false; devil.visible = false; scene.add(devil);
  }

  // called every frame with the environment, the storm front (or null) and the eye
  function update(s, env, front, eye, t) {
    const day = U.smooth(-0.13, 0.14, env.sinEl), low = U.smooth(0.42, 0.03, env.sinEl) * U.smooth(-0.2, -0.02, env.sinEl);
    air.uSun.value.set(env.sun.x, env.sun.y, env.sun.z).normalize(); air.uAir.value.set(env.tau, day, low, t);
    if (front) air.uFront.value.set(front.x, front.z, front.d, Math.min(1, front.k)); else air.uFront.value.set(0, -1, -1, 0);
    // Haze: stronger than in reality (there about 0.05 per km when the air is clear), because the land here is packed closer together
    const tau = env.tau, near = front && front.d < 1500 ? U.smooth(1500, 0, front.d) * 0.0016 : 0;
    air.uHaze.value = 0.000035 + 0.00015 * tau + 0.00011 * Math.pow(Math.max(0, tau - 0.8), 1.7) + near;
    if (dome) dome.position.copy(eye);
    const blow = U.clamp((tau - 0.95) / 1.6, 0, 1) * (s.weather.storm ? 1 : 0.3);
    grains.visible = blow > 0.02 && day > 0.03;
    if (grains.visible) { const f = s.weather.storm && s.weather.storm.az != null ? s.weather.storm.az : -1.6, u = grains.material.uniforms, v = 9; u.uEye.value.copy(eye); u.uWind.value.set(-Math.sin(f) * v * t, 0, Math.cos(f) * v * t); u.uA.value = 0.42 * blow; u.uC.value.setRGB(0.80, 0.58, 0.40).multiplyScalar(0.25 + 0.6 * day); }
    // dust devils: midday, clear weather, on about every second sol; it drifts across the plain
    const h = env.hour, on = U.hash(s.sol, 991) < 0.55 && !s.weather.storm ? U.smooth(11.2, 11.6, h) * U.smooth(14.8, 14.3, h) : 0; devil.visible = on > 0.01;
    if (devil.visible) { const a = U.hash(s.sol, 57) * 6.283, q = (h - 13) * 340, x = Math.cos(a) * 850 - Math.sin(a) * q, z = Math.sin(a) * 850 + Math.cos(a) * q, H = 170 + 160 * U.hash(s.sol, 12); devil.position.set(x, T.height(x, z) - 1, z); devil.scale.set(H * 0.12, H, H * 0.12); devil.material.uniforms.uT.value = t; devil.material.uniforms.uA.value = 0.75 * on; }
  }
  return { air, buildSky, buildFar, buildDust, groundMaterial, rockMaterial, farHeight, update };
})();
