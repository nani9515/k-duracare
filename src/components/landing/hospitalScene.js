import {
  AmbientLight, BoxGeometry, CapsuleGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Fog, Group,
  HemisphereLight, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFSoftShadowMap,
  PerspectiveCamera, PlaneGeometry, PointLight, Quaternion, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, TorusGeometry,
  Vector2, Vector3, WebGLRenderer, NeutralToneMapping, AdditiveBlending, DoubleSide,
} from 'three';

/**
 * A small hospital that lives through a day. `hour` (0 to 24) drives the sky,
 * the sun and its shadows, which windows are lit, and how many people arrive.
 * It renders on its own only while playing; otherwise once per change.
 */

// hour, top of sky, middle, horizon, light colour, light strength, fill strength
const SKY = [
  [0, '#030a1c', '#0a1e38', '#1d3f58', '#8fb4e8', 0.9, 0.5],
  [4.5, '#0a1532', '#27305c', '#5d5478', '#8fb4e8', 0.8, 0.5],
  [6.2, '#22396a', '#94536f', '#ffbd8a', '#ffb27a', 2.2, 0.8],
  [8.5, '#12659c', '#3b9cc8', '#ffeccf', '#ffe6c2', 4.4, 1.9],
  [12, '#0f6aa6', '#35a1d0', '#d6f3f2', '#fff8ea', 4.9, 2.2],
  [16, '#12639a', '#3c97c2', '#fbeccb', '#ffeac6', 4.4, 1.9],
  [18, '#28356b', '#99506a', '#ffa66e', '#ff9d62', 2.6, 0.9],
  [19.6, '#111a45', '#4a3563', '#b8617a', '#9aa8e8', 0.9, 0.55],
  [21.5, '#040c20', '#0c213c', '#214760', '#8fb4e8', 0.9, 0.5],
  [24, '#030a1c', '#0a1e38', '#1d3f58', '#8fb4e8', 0.9, 0.5],
].map(([h, top, mid, low, light, power, fill]) => ({ h, top: new Color(top), mid: new Color(mid), low: new Color(low), light: new Color(light), power, fill }));

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const random = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };

const skyVertex = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }';
const skyFragment = `
varying vec2 vUv;
uniform vec3 top, mid, low, glow; uniform vec2 sun, moon; uniform float night, time, aspect, horizon;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return v; }
void main(){
  float y = clamp((vUv.y - horizon) / (1.0 - horizon), 0.0, 1.0);
  vec3 c = mix(low, mid, smoothstep(0.0, 0.42, y)); c = mix(c, top, smoothstep(0.32, 1.0, y));
  vec2 p = vec2(vUv.x * aspect, vUv.y);
  float ds = distance(p, vec2(sun.x * aspect, sun.y));
  float day = 1.0 - night;
  c += glow * day * (0.2 * exp(-ds * 3.0) + 0.55 * exp(-ds * 12.0));
  c = mix(c, vec3(1.0, 0.97, 0.88), day * smoothstep(0.043, 0.038, ds));
  float dm = distance(p, vec2(moon.x * aspect, moon.y));
  float disc = smoothstep(0.036, 0.0335, dm);
  float crater = 0.84 + 0.16 * noise(p * 46.0);
  c += vec3(0.32, 0.46, 0.7) * night * 0.38 * exp(-dm * 5.0);
  c = mix(c, vec3(0.95, 0.96, 0.92) * crater, disc * night);
  vec2 g = p * 74.0; vec2 cell = floor(g); float r = hash(cell);
  vec2 off = vec2(hash(cell + 3.1), hash(cell + 7.7)) * 0.6 + 0.2;
  float star = smoothstep(0.1 * r, 0.0, distance(fract(g), off)) * step(0.88, r);
  c += star * night * smoothstep(0.05, 0.5, y) * (0.65 + 0.35 * sin(time * 1.4 + r * 90.0)) * (1.0 - disc);
  vec2 q = vec2(p.x * 1.5 - time * 0.012, vUv.y * 5.2);
  float cloud = smoothstep(0.5, 0.86, fbm(q + fbm(q * 1.4) * 0.7)) * smoothstep(0.02, 0.3, y) * smoothstep(1.0, 0.45, y);
  vec3 cloudColor = mix(mix(low, vec3(1.0), 0.45 * day) + glow * day * 0.25 * exp(-ds * 2.2), mid * 1.5, night * 0.85);
  c = mix(c, cloudColor, cloud * mix(0.58, 0.3, night));
  gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
  #include <colorspace_fragment>
}`;

export function createHospital(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new Scene();
  scene.fog = new Fog('#ffffff', 96, 300);
  const camera = new PerspectiveCamera(27, 1, 1, 400);
  const rand = random(20260);
  const geometries = [];
  const materials = [];
  const geo = (g) => { geometries.push(g); return g; };
  const mat = (options, Type = MeshStandardMaterial) => { const m = new Type(options); materials.push(m); return m; };

  const unit = geo(new BoxGeometry(1, 1, 1));
  const plaster = mat({ color: '#f3f0e8', roughness: 0.82 });
  const slab = mat({ color: '#ffffff', roughness: 0.6 });
  const teal = mat({ color: '#2a62ad', roughness: 0.55 });
  const clay = mat({ color: '#cf7d5a', roughness: 0.8 });
  const dark = mat({ color: '#33464b', roughness: 0.7 });
  const lawn = mat({ color: '#8db7a0', roughness: 1 });
  const paving = mat({ color: '#d9d3c5', roughness: 0.95 });
  const road = mat({ color: '#5b676b', roughness: 0.95 });
  const white = mat({ color: '#ffffff', roughness: 0.4 });

  const hospital = new Group();
  scene.add(hospital);
  const box = (material, w, h, d, x, y, z, { cast = true, receive = true, parent = hospital } = {}) => {
    const mesh = new Mesh(unit, material);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  };

  /* Ground */
  const ground = new Mesh(geo(new CircleGeometry(240, 64)), lawn);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  box(paving, 46, 0.12, 9, 0, 0, 7.6, { cast: false });
  box(road, 240, 0.1, 6.4, 0, 0, 16.2, { cast: false });
  for (let i = -14; i < 15; i += 1) box(slab, 2.4, 0.02, 0.16, i * 5, 0.1, 16.2, { cast: false });
  box(paving, 6, 0.13, 4, 3.4, 0, 12, { cast: false });

  /* Blocks: floors of recessed glazing between projecting slabs */
  const FLOOR = 1.55;
  const panes = [];
  const block = (x, z, w, d, floors, wall, y0 = 0) => {
    box(wall, w, floors * FLOOR, d, x, y0, z);
    for (let f = 0; f <= floors; f += 1) box(slab, w + 0.5, 0.2, d + 0.5, x, y0 + f * FLOOR - 0.02, z);
    const front = Math.floor(w / 1.12);
    const side = Math.floor(d / 1.2);
    for (let f = 0; f < floors; f += 1) {
      const y = y0 + f * FLOOR + 0.86;
      for (let i = 0; i < front; i += 1) panes.push({ x: x - w / 2 + (i + 0.5) * (w / front), y, z: z + d / 2 + 0.03, w: (w / front) * 0.78, h: 0.98, r: 0 });
      for (let i = 0; i < side; i += 1) {
        const pz = z - d / 2 + (i + 0.5) * (d / side);
        panes.push({ x: x - w / 2 - 0.03, y, z: pz, w: (d / side) * 0.76, h: 0.98, r: -Math.PI / 2 });
        panes.push({ x: x + w / 2 + 0.03, y, z: pz, w: (d / side) * 0.76, h: 0.98, r: Math.PI / 2 });
      }
    }
    return y0 + floors * FLOOR;
  };
  const towerTop = block(3.4, -1.6, 11, 7, 8, plaster);
  const leftTop = block(-9.2, -0.6, 13, 7, 4, plaster);
  const rightTop = block(14.4, -0.9, 10, 7.4, 5, plaster);
  block(-19.4, -1.8, 7, 5.6, 2, clay);
  block(22.8, -1.6, 6.4, 5.6, 3, clay);

  /* Teal stair core with the H sign */
  box(teal, 2.7, towerTop + 2.4, 3.2, -3.1, 0, 1);
  const signMat = mat({ color: '#ffffff' }, MeshBasicMaterial);
  [[-0.55, 1.9, 0.38], [0.55, 1.9, 0.38]].forEach(([dx, h, w]) => box(signMat, w, h, 0.12, -3.1 + dx, towerTop - 0.2, 2.68, { cast: false }));
  box(signMat, 1.1, 0.36, 0.12, -3.1, towerTop + 0.57, 2.68, { cast: false });

  /* Vertical fins on the tower */
  for (let i = 0; i <= 10; i += 1) box(slab, 0.1, 8 * FLOOR, 0.42, -2.1 + i * 1.1, 0, 2.1);

  /* Entrance: glazed drum and canopy */
  const drum = new Mesh(geo(new CylinderGeometry(2.7, 2.7, 3, 40, 1, true)), mat({ color: '#9fd6d6', roughness: 0.15, metalness: 0.25, transparent: true, opacity: 0.62, side: DoubleSide }));
  drum.position.set(3.4, 1.5, 3.4);
  hospital.add(drum);
  const canopy = new Mesh(geo(new CylinderGeometry(4.4, 4.4, 0.26, 56)), slab);
  canopy.position.set(3.4, 3.1, 4);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  hospital.add(canopy);
  const rim = new Mesh(geo(new TorusGeometry(4.4, 0.13, 10, 72)), teal);
  rim.rotation.x = Math.PI / 2;
  rim.position.copy(canopy.position);
  hospital.add(rim);
  [-3, 3].forEach((dx) => box(slab, 0.2, 3, 0.2, 3.4 + dx, 0, 6.6));

  /* Roofs: helipad, plant, garden */
  const pad = new Mesh(geo(new CylinderGeometry(3, 3, 0.3, 48)), dark);
  pad.position.set(4.2, towerTop + 0.7, -1.6);
  pad.castShadow = true;
  hospital.add(pad);
  const ring = new Mesh(geo(new TorusGeometry(2.4, 0.09, 8, 60)), signMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(4.2, towerTop + 0.88, -1.6);
  hospital.add(ring);
  box(dark, 0.5, 0.7, 0.5, 4.2, towerTop, -1.6);
  box(plaster, 3, 1.1, 2.6, 14, rightTop, -1.6);
  box(dark, 1.6, 0.8, 1.4, 17.2, rightTop, -1);
  box(lawn, 10.8, 0.24, 4.8, -9.2, leftTop + 0.08, -0.6);

  /* Trees and shrubs */
  const leafShape = geo(new IcosahedronGeometry(1, 1));
  const leaves = ['#4f8b62', '#5f9d6b', '#3f7a5b', '#83ad63'].map((color) => mat({ color, roughness: 0.95, flatShading: true }));
  const trunk = mat({ color: '#7b5a45', roughness: 1 });
  const trunkShape = geo(new CylinderGeometry(0.11, 0.17, 1, 7));
  const leaf = (x, y, z, s, k = 1) => {
    const mesh = new Mesh(leafShape, leaves[Math.floor(rand() * leaves.length)]);
    mesh.position.set(x, y, z);
    mesh.scale.set(s, s * k, s);
    mesh.rotation.y = rand() * 6;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  };
  const tree = (x, z, s = 1) => {
    const t = new Mesh(trunkShape, trunk);
    t.scale.set(s, 1.7 * s, s);
    t.position.set(x, 0.85 * s, z);
    t.castShadow = true;
    scene.add(t);
    leaf(x, 2.5 * s, z, 1.25 * s, 1.1);
    leaf(x + 0.6 * s, 2 * s, z + 0.3 * s, 0.85 * s);
    leaf(x - 0.55 * s, 2.15 * s, z - 0.2 * s, 0.8 * s);
  };
  [[-24.5, 5, 1.2], [-20.5, 6.4, 0.95], [-16, 5.8, 1.1], [-11.6, 6.2, 0.9], [-7, 5.6, 1.15], [11.4, 6.2, 1.05], [16, 5.6, 0.9], [20, 6.4, 1.2], [25, 5.2, 1], [29, 3, 1.35], [-29, 2, 1.4],
    [21, 21.4, 1], [33, 21, 1.2], [36, 7, 1.2], [-36, 8, 1.3], [-6, -12, 1.8], [24, -11, 1.9], [34, -10, 1.7], [-31, -9, 1.8]].forEach(([x, z, s]) => tree(x, z, s));
  for (let i = 0; i < 6; i += 1) leaf(-13.4 + i * 1.75, leftTop + 0.7, -0.4 + (rand() - 0.5) * 2.6, 0.48 + rand() * 0.3);
  for (let i = 0; i < 34; i += 1) { const x = -23 + i * 1.42; if (Math.abs(x - 3.4) > 5.4) leaf(x, 0.3, 3.7 + rand() * 0.5, 0.42 + rand() * 0.2, 0.8); }

  /* Hills behind */
  const hillShape = geo(new SphereGeometry(1, 40, 20));
  const hillMat = mat({ color: '#6f91ad', roughness: 1 });
  [[-70, 50, 12, -78], [-24, 44, 9, -92], [34, 58, 14, -96], [86, 46, 11, -80], [-112, 48, 15, -98], [126, 52, 14, -104]].forEach(([x, w, h, z]) => {
    const hill = new Mesh(hillShape, hillMat);
    hill.scale.set(w, h, 22);
    hill.position.set(x, -1, z);
    scene.add(hill);
  });

  /* Ambulance */
  const ambulance = new Group();
  const part = (m, w, h, d, x, y, z) => box(m, w, h, d, x, y, z, { parent: ambulance });
  part(white, 3, 1.35, 1.4, -0.4, 0.42, 0);
  part(white, 1, 0.92, 1.36, 1.55, 0.42, 0);
  part(teal, 4.04, 0.2, 1.44, 0.03, 0.8, 0);
  part(dark, 0.5, 0.42, 1.38, 1.62, 1.02, 0);
  const wheelShape = geo(new CylinderGeometry(0.33, 0.33, 0.24, 18));
  [[-1.2, 0.66], [1.3, 0.66], [-1.2, -0.66], [1.3, -0.66]].forEach(([x, z]) => {
    const wheel = new Mesh(wheelShape, dark);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(x, 0.33, z);
    ambulance.add(wheel);
  });
  const beaconMat = mat({ color: '#6db8ff' }, MeshBasicMaterial);
  part(beaconMat, 0.5, 0.17, 1.1, 0.6, 1.77, 0);
  ambulance.position.set(9.6, 0.1, 10.2);
  ambulance.rotation.y = 0.12;
  scene.add(ambulance);

  /* Lamps */
  const bulbMat = mat({ color: '#ffe3b0' }, MeshBasicMaterial);
  const haloMat = mat({ color: '#ffc77a', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }, MeshBasicMaterial);
  const bulbShape = geo(new SphereGeometry(0.2, 14, 10));
  const poolShape = geo(new CircleGeometry(2.7, 32));
  [-21, -13.5, -5, 11.8, 19.5, 27].forEach((x) => {
    box(dark, 0.1, 3.1, 0.1, x, 0, 11.6, { parent: scene });
    const bulb = new Mesh(bulbShape, bulbMat);
    bulb.position.set(x, 3.2, 11.6);
    scene.add(bulb);
    for (let i = 1; i <= 3; i += 1) {
      const pool = new Mesh(poolShape, haloMat);
      pool.rotation.x = -Math.PI / 2;
      pool.scale.setScalar(i / 3);
      pool.position.set(x, 0.14 + i * 0.012, 11.6);
      scene.add(pool);
    }
  });
  const lobby = new PointLight('#ffc98a', 0, 26, 1.6);
  lobby.position.set(3.4, 2.1, 5.2);
  scene.add(lobby);

  /* People. More of them around a change of shift. */
  const PEOPLE = 22;
  const bodies = new InstancedMesh(geo(new CapsuleGeometry(0.2, 0.55, 5, 12)), mat({ color: '#ffffff', roughness: 0.8 }), PEOPLE);
  const heads = new InstancedMesh(geo(new SphereGeometry(0.17, 14, 12)), mat({ color: '#9a6a4b', roughness: 0.8 }), PEOPLE);
  bodies.castShadow = true;
  const scrubs = ['#2b8f86', '#3b7fb8', '#ffffff', '#d98a5f', '#7a6bb0', '#e4c06a'].map((c) => new Color(c));
  const people = Array.from({ length: PEOPLE }, (_, i) => {
    bodies.setColorAt(i, scrubs[i % scrubs.length]);
    return { from: rand() > 0.5 ? -24 - rand() * 6 : 28 + rand() * 6, lane: 7.2 + rand() * 4, offset: rand(), speed: 0.018 + rand() * 0.012, rank: i / PEOPLE };
  });
  scene.add(bodies, heads);

  /* Windows: one draw call, coloured per pane */
  const glass = new InstancedMesh(geo(new PlaneGeometry(1, 1)), mat({ color: '#ffffff' }, MeshBasicMaterial), panes.length);
  const m4 = new Matrix4();
  const quat = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const position = new Vector3();
  const scale = new Vector3();
  panes.forEach((p, i) => {
    m4.compose(position.set(p.x, p.y, p.z), quat.setFromAxisAngle(up, p.r), scale.set(p.w, p.h, 1));
    glass.setMatrixAt(i, m4);
    p.shade = rand();
    p.on = rand();
    p.off = rand();
    p.always = rand() > 0.72;
    p.warm = new Color(rand() > 0.25 ? '#ffc778' : '#cfe9ff').multiplyScalar(0.9 + rand() * 0.6);
  });
  hospital.add(glass);

  /* Lights */
  const sun = new DirectionalLight('#ffffff', 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 30, bottom: -22, near: 10, far: 150 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 5;
  const sky = new HemisphereLight('#ffffff', '#88a08c', 1);
  scene.add(sun, sun.target, sky, new AmbientLight('#ffffff', 0.12));

  /* Sky quad */
  const uniforms = {
    top: { value: new Color() }, mid: { value: new Color() }, low: { value: new Color() }, glow: { value: new Color() },
    sun: { value: new Vector2() }, moon: { value: new Vector2() }, night: { value: 0 }, time: { value: 0 }, aspect: { value: 1 }, horizon: { value: 0.3 },
  };
  const skyQuad = new Mesh(geo(new PlaneGeometry(2, 2)), mat({ vertexShader: skyVertex, fragmentShader: skyFragment, uniforms, depthTest: false, depthWrite: false, fog: false, toneMapped: false }, ShaderMaterial));
  skyQuad.frustumCulled = false;
  skyQuad.renderOrder = -1;
  scene.add(skyQuad);

  const state = { hour: 12, target: 12, px: 0, py: 0, tx: 0, ty: 0, time: 0, intro: 0, running: false, portrait: false };
  const mix = new Color();
  const paneDay = new Color();
  const DAY_LIGHT = new Color('#eef4ee');

  function applyHour(hour) {
    const h = ((hour % 24) + 24) % 24;
    const i = Math.max(0, SKY.findIndex((k) => k.h > h) - 1);
    const a = SKY[i];
    const b = SKY[i + 1];
    const t = (h - a.h) / (b.h - a.h);
    uniforms.top.value.lerpColors(a.top, b.top, t);
    uniforms.mid.value.lerpColors(a.mid, b.mid, t);
    uniforms.low.value.lerpColors(a.low, b.low, t);
    uniforms.glow.value.lerpColors(a.light, b.light, t);
    scene.fog.color.copy(uniforms.low.value).lerp(uniforms.mid.value, 0.25);

    const dayT = (h - 5.6) / 13;
    const nightT = (((h - 18.6 + 24) % 24)) / 11.4;
    const elevation = Math.sin(dayT * Math.PI);
    const night = 1 - smooth(-0.12, 0.2, dayT > 1.2 || dayT < -0.2 ? -1 : elevation);
    uniforms.night.value = night;
    const lift = state.portrait ? 0.2 : 0.47;
    uniforms.sun.value.set((state.portrait ? 0.1 : 0.47) + dayT * (state.portrait ? 0.8 : 0.49), 0.36 + elevation * lift);
    uniforms.moon.value.set((state.portrait ? 0.1 : 0.47) + nightT * (state.portrait ? 0.8 : 0.49), 0.38 + Math.sin(nightT * Math.PI) * (lift + 0.06));

    const byDay = night < 0.5;
    const arc = byDay ? dayT : nightT;
    sun.position.set(-Math.cos(arc * Math.PI) * 46, 9 + Math.max(0, Math.sin(arc * Math.PI)) * 44, 34);
    sun.color.lerpColors(a.light, b.light, t);
    // Dim through the hand-over so the shadow never jumps.
    sun.intensity = (a.power + (b.power - a.power) * t) * Math.max(0.12, Math.abs(night - 0.5) * 2);
    sky.intensity = (a.fill + (b.fill - a.fill) * t) * 1.15;
    sky.color.copy(uniforms.mid.value).lerp(DAY_LIGHT, 0.55 * (1 - night) + 0.12);

    panes.forEach((p, n) => {
      const evening = smooth(16.6 + p.on * 3, 17 + p.on * 3, h);
      const late = p.always ? 1 : 1 - smooth(21 + p.off * 3, 21.3 + p.off * 3, h);
      const morning = h < 8.5 ? (p.always ? 1 : smooth(4.6 + p.on * 1.8, 4.9 + p.on * 1.8, h)) * (1 - smooth(7, 8.4, h)) : 0;
      const lit = Math.max(evening * late, morning);
      paneDay.copy(uniforms.mid.value).lerp(uniforms.low.value, 0.12 + p.shade * 0.34).multiplyScalar(0.42 + p.shade * 0.3);
      glass.setColorAt(n, mix.copy(paneDay).lerp(p.warm, lit * (0.72 + p.shade * 0.28)));
    });
    glass.instanceColor.needsUpdate = true;

    const lamps = Math.max(smooth(17.6, 18.6, h), 1 - smooth(5.8, 6.8, h));
    haloMat.opacity = lamps * 0.13;
    bulbMat.color.set('#ffe3b0').multiplyScalar(0.55 + lamps);
    signMat.color.set('#ffffff').multiplyScalar(0.95 + lamps * 0.5);
    lobby.intensity = lamps * 90;
    renderer.toneMappingExposure = 0.86 + night * 0.34;
    renderer.shadowMap.needsUpdate = true;
  }

  function movePeople() {
    const h = ((state.hour % 24) + 24) % 24;
    const rush = [7, 13.5, 19.5].reduce((n, c) => Math.max(n, 1 - Math.min(1, Math.abs(h - c) / 1.4)), 0);
    const crowd = Math.max(0.12, h > 7 && h < 20 ? 0.45 : 0.12, rush);
    people.forEach((p, i) => {
      const t = (p.offset + state.time * p.speed) % 1;
      const shown = p.rank < crowd ? Math.min(1, t * 14, (1 - t) * 14) : 0;
      const x = p.from + (3.4 - p.from) * Math.min(1, t * 1.25);
      const z = t > 0.8 ? p.lane + (4.6 - p.lane) * ((t - 0.8) / 0.2) : p.lane;
      const hop = Math.abs(Math.sin(state.time * 5 + i)) * 0.05;
      m4.compose(position.set(x, 0.62 + hop, z), quat.identity(), scale.setScalar(shown));
      bodies.setMatrixAt(i, m4);
      m4.compose(position.set(x, 1.27 + hop, z), quat, scale);
      heads.setMatrixAt(i, m4);
    });
    bodies.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
  }

  function render() {
    const ease = 1 - (1 - state.intro) ** 3;
    camera.position.set((state.portrait ? 3 : -5) + state.px * 3.2 + (1 - ease) * -14, 7.4 - state.py * 1.6 + (1 - ease) * 7, (state.portrait ? 92 : 65) + (1 - ease) * 16);
    camera.lookAt(2.4, 6.4, 0);
    uniforms.time.value = state.time;
    movePeople();
    const beat = 0.5 + 0.5 * Math.sin(state.time * 3.4);
    beaconMat.color.setRGB(0.25 + beat * 0.4, 0.55 + beat * 0.5, 1 + beat * 0.7);
    renderer.render(scene, camera);
  }

  let frame = 0;
  let last = 0;
  function tick(now) {
    // 60 pictures a second is plenty here, even on a 240 Hz screen
    if (now - last < 14) { frame = requestAnimationFrame(tick); return; }
    const dt = Math.min(0.25, (now - last) / 1000 || 0.016);
    // Longer gaps mean the browser is resting a background tab, not a slow machine.
    if (now - last < 240) pace(now - last);
    last = now;
    const gap = ((state.target - state.hour + 36) % 24) - 12;
    const moving = Math.abs(gap) > 0.004;
    if (moving) { state.hour += gap * Math.min(1, dt * 5); applyHour(state.hour); }
    state.px += (state.tx - state.px) * Math.min(1, dt * 3);
    state.py += (state.ty - state.py) * Math.min(1, dt * 3);
    state.intro = Math.min(1, state.intro + dt / 2.2);
    if (state.running && !state.still) state.time += dt;
    render();
    const settled = !moving && state.intro === 1 && Math.abs(state.tx - state.px) + Math.abs(state.ty - state.py) < 0.002;
    frame = state.visible && ((state.running && !state.still) || !settled) ? requestAnimationFrame(tick) : 0;
  }
  // Step down on slow machines: fewer pixels, then no shadows, then only draw when something changes.
  let slow = 0;
  const debug = renderer.getContext().getExtension('WEBGL_debug_renderer_info');
  const gpu = debug ? renderer.getContext().getParameter(debug.UNMASKED_RENDERER_WEBGL) : '';
  let tier = 0;
  const TIERS = [1.5, 1, 0.7, 0.55];
  let size = [1, 1];
  const setPixels = () => { renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, TIERS[Math.min(tier, 3)])); renderer.setSize(size[0], size[1], false); };
  function pace(ms) {
    slow = ms > 34 ? slow + (ms > 90 ? 3 : 1) : Math.max(0, slow - 1);
    if (slow < 12 || tier > 3) return;
    slow = 0;
    tier += 1;
    if (tier < TIERS.length) setPixels();
    if (tier === 2) { sun.castShadow = false; }
    if (tier === 4) { tier = 4; state.still = true; }
  }
  if (/swiftshader|llvmpipe|basic render/i.test(gpu)) { tier = 3; sun.castShadow = false; state.still = true; }
  const wake = () => { if (!frame && state.visible) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  state.visible = true;

  return {
    setHour(hour, instant) { state.target = hour; if (instant) { state.hour = hour; applyHour(hour); } wake(); },
    setPointer(x, y) { state.tx = x; state.ty = y; wake(); },
    setRunning(on) { state.running = on; wake(); },
    setVisible(on) { state.visible = on; if (on) wake(); else if (frame) { cancelAnimationFrame(frame); frame = 0; } },
    skipIntro() { state.intro = 1; },
    resize(width, height) {
      state.portrait = width / height < 1;
      size = [width, height];
      setPixels();
      camera.aspect = width / height;
      uniforms.aspect.value = camera.aspect;
      // Slide the picture so the hospital sits clear of the headline and the controls.
      const dx = state.portrait ? 0 : -0.195;
      const dy = state.portrait ? -0.1 : 0.055;
      camera.setViewOffset(width, height, width * dx, height * dy, width, height);
      uniforms.horizon.value = state.portrait ? 0.34 : 0.4;
      camera.updateProjectionMatrix();
      applyHour(state.hour);
      wake();
    },
    dispose() {
      cancelAnimationFrame(frame);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      renderer.dispose();
    },
  };
}
