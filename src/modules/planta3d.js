// A implantação em 3D (GSAP ScrollTrigger + Three.js): uma maquete do condomínio, feita em código a partir
// da planta oficial (revisão 6), que se monta conforme a pessoa rola, com a câmera voando como um drone.
//   01 o terreno: a maquete aparece no amanhecer, com o sol nascendo no mar, e o perímetro se acende (a área conta)
//   02 a avenida: as ruas se abrem a partir da portaria (o arco), a câmera voa pela Avenida Ricardolorena; os canteiros,
//      as 3 rotatórias e os coqueiros crescem e a rosácea dourada gira na rotatória do lazer
//   03 as quadras: a câmera sobe e as 19 quadras sobem do chão a partir do mar
//   04 os lotes: as 571 placas dos lotes chegam numa onda vinda do mar (o número conta as que já subiram)
//   05 o lazer e o verde, e a divisão da área total
// A seção é alta e a cena fica presa (sticky); uma linha do tempo com rótulos anda presa à rolagem (scrub). As subidas
// são feitas na placa de vídeo (shader), então a rolagem só muda números: leve até no celular.
import { LEVE } from './leve.js';
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import rosaSvg from '../assets/svg/rosacea.svg?raw';

const BR = new Intl.NumberFormat('pt-BR');
const ease3 = (k) => 1 - Math.pow(1 - k, 3);

export function initPlanta3D({ lenis, reduce }) {
  const sec = document.querySelector('.planta');
  if (!sec) return null;
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  if (lenis) lenis.on('scroll', ScrollTrigger.update);

  const pin = sec.querySelector('.planta__pin');
  const view = sec.querySelector('.planta__view');
  const head = sec.querySelector('.planta__head');
  const steps = [...sec.querySelectorAll('.planta__step')];
  const rail = [...sec.querySelectorAll('.planta__rail li')];
  const nums = steps.map((s) => s.querySelector('[data-num]'));
  const bar = [...sec.querySelectorAll('.planta__bar i')];
  const legend = sec.querySelector('.planta__legend');
  const fonte = sec.querySelector('.planta__src');
  const say = (i, n) => {
    nums[i].textContent = BR.format(n);
    const u = steps[i].querySelector('[data-unit]');
    if (u) { const [one, many] = u.dataset.unit.split(' '); u.textContent = n === 1 ? one : many; }
  };
  const mqMobile = window.matchMedia('(max-width: 899px), (max-aspect-ratio: 1/1)');
  const api = { tl: null, st: null, ready: null, render: () => {} };
  const film = new URLSearchParams(location.search).has('film');
  // movimento reduzido: a seção já nasce parada (a página não muda de altura quando a maquete fica pronta)
  if (reduce) sec.classList.add('is-static');

  // sem WebGL (ou sem o arquivo da maquete): a seção vira texto parado, os cinco números em lista, sem a cena
  const flat = (e) => {
    if (api.st) { api.st.kill(); api.st = null; }
    if (api.tl) { api.tl.kill(); api.tl = null; }
    gsap.set([...steps, head], { clearProps: 'opacity,visibility,transform' });
    gsap.set(bar, { clearProps: 'transform' }); gsap.set([legend, fonte], { clearProps: 'opacity' });
    sec.classList.add('is-static', 'is-flat');
    window.dispatchEvent(new Event('resize'));   // a página ficou mais curta: o dossiê e a rolagem remedem
    if (window.__bdm) window.__bdm.plantaErr = String((e && e.stack) || e);
  };

  // a maquete só é montada quando a seção chega perto (no filme, já)
  let started = false;
  const start = () => {
    if (started) return api.ready;
    started = true;
    api.ready = fetch(view.dataset.src).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then(build).catch(flat);
    return api.ready;
  };
  if (film) start();
  else {
    // chegou perto rolando: monta já. Chegou por um salto direto (tour.js) numa seção vizinha: a montagem travaria a
    // tela que a pessoa acabou de abrir; só monta se ela vier mesmo até a maquete
    const vigia = (margem, salto) => new IntersectionObserver((es, io) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      if (salto && performance.now() - (+document.documentElement.dataset.salto || -1e6) < 5000) vigia('-1% 0px', false); else start();
    }, { rootMargin: margem }).observe(sec);
    vigia('250% 0px', true);
  }
  api.start = start;

  async function build(d) {
    // a montagem é repartida em pedaços (entre um quadro e outro) para a rolagem não travar; os tempos ficam no filme
    const TM = [['início', performance.now()]]; if (film) window.__plantaTM = TM;
    const tick = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 100 }) : setTimeout(r, 16)));
    const mark = async (n) => { TM.push([n, performance.now()]); await tick(); };
    // ---------- coordenadas: pixels do mapa → metros (x leste, z sul, y para cima), centro no terreno ----------
    const PXM = d.pxm;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of d.perim) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const CX = (x0 + x1) / 2, CY = (y0 + y1) / 2;
    const X = (p) => (p[0] - CX) / PXM, Z = (p) => (p[1] - CY) / PXM;
    const v2 = (p) => new THREE.Vector2(X(p), -Z(p));
    const shape = (rings) => {
      const s = new THREE.Shape(rings[0].map(v2));
      for (let i = 1; i < rings.length; i++) s.holes.push(new THREE.Path(rings[i].map(v2)));
      return s;
    };
    const slab = (rings, h, yb) => {
      const g = new THREE.ExtrudeGeometry(shape(rings), { depth: h, bevelEnabled: false, curveSegments: 1 });
      g.rotateX(-Math.PI / 2); g.translate(0, yb, 0);
      return g;
    };
    const shrink = (ring, k) => {
      let cx = 0, cy = 0; ring.forEach(([x, y]) => { cx += x; cy += y; }); cx /= ring.length; cy /= ring.length;
      return ring.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
    };
    const port = new THREE.Vector3(X(d.portaria), 0, Z(d.portaria));

    // ---------- cena, câmera, luz do amanhecer ----------
    const mobile = () => mqMobile.matches;
    // o contexto WebGL2 é pedido aqui: sem ele (aparelho sem suporte ou desligado), a seção vira texto parado (flat)
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { alpha: false, depth: true, stencil: false, antialias: true, premultipliedAlpha: true,
      preserveDrawingBuffer: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false });
    if (!gl) throw new Error('sem WebGL2');
    const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LEVE.on ? 1 : mobile() ? 1.75 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;   // o PCFSoft saiu do three (r187): era trocado por este, com aviso
    renderer.shadowMap.autoUpdate = false;   // a sombra só é refeita quando alguma peça muda (a câmera andando não muda a sombra)
    renderer.domElement.className = 'planta__gl';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    view.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const HORIZ = new THREE.Color(0xe9c27e);
    scene.fog = new THREE.Fog(HORIZ, 1300, 4600);
    const camera = new THREE.PerspectiveCamera(30, 1, 10, 12000);   // nada chega a 10 m da câmera: mais precisão de profundidade no horizonte

    // o sol nasce no mar (leste, um pouco ao sul em dezembro): luz baixa e quente, sombras longas para o oeste
    const sunDir = new THREE.Vector3(1, 0.62, 0.36).normalize();
    const sun = new THREE.DirectionalLight(0xffe0b8, 3.4);
    sun.position.copy(sunDir).multiplyScalar(900);
    sun.castShadow = true;
    sun.shadow.mapSize.set(mobile() || LEVE.on ? 1024 : 2048, mobile() || LEVE.on ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -470, right: 470, top: 470, bottom: -470, near: 100, far: 2200 });
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.6;
    scene.add(sun, sun.target);
    scene.add(new THREE.HemisphereLight(0xfff0de, 0x1d4a50, 0.9));

    // céu: degradê do azul-noite ao horizonte quente, com o brilho do sol no mar
    const sky = new THREE.Mesh(new THREE.SphereGeometry(9000, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uSun: { value: new THREE.Vector3(1, 0.06, 0.3).normalize() }, uZen: { value: new THREE.Color(0x0a2e36) }, uMid: { value: new THREE.Color(0x3b6f78) },
        uHor: { value: HORIZ }, uGlow: { value: new THREE.Color(0xffe9a8) } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 uSun, uZen, uMid, uHor, uGlow; varying vec3 vDir;
        void main(){ float h = vDir.y; vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.18, h)); c = mix(c, uZen, smoothstep(0.18, 0.62, h));
          c = mix(c, uHor * 0.85, smoothstep(0.0, -0.08, h));
          float s = max(dot(normalize(vDir), uSun), 0.0); c += uGlow * (pow(s, 7.0) * 0.55 + pow(s, 220.0) * 2.2);
          gl_FragColor = vec4(c, 1.0); }`,
    }));
    scene.add(sky);
    await mark('céu');
    {
      const pm = new THREE.PMREMGenerator(renderer);
      const skyScene = new THREE.Scene(); skyScene.add(sky.clone());
      scene.environment = pm.fromScene(skyScene, 0, 1, 20000).texture;
      scene.environmentIntensity = 0.55;
      pm.dispose();
    }
    await mark('ambiente (PMREM)');

    // ---------- materiais da maquete ----------
    const U = { rise: { value: 0 }, quad: { value: 0 }, road: { value: 0 }, palmA: { value: 0 }, palmV: { value: 0 }, port: { value: new THREE.Vector2(port.x, port.z) } };
    const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0, ...o });
    // subida feita no vértice: aDelay (0 a 1) diz quando cada peça sobe; o mesmo no material de sombra
    const riser = (mat, uni, drop, span = 0.35) => {
      const patch = (sh) => {
        sh.uniforms.uK = uni;
        sh.vertexShader = 'attribute float aDelay;\nuniform float uK;\n' + sh.vertexShader.replace('#include <begin_vertex>',
          `#include <begin_vertex>\nfloat k = clamp((uK * (1.0 + ${span.toFixed(3)}) - aDelay) / ${span.toFixed(3)}, 0.0, 1.0);\nk = 1.0 - pow(1.0 - k, 3.0);\ntransformed.y += (k - 1.0) * ${drop.toFixed(2)};`);
      };
      mat.onBeforeCompile = patch;
      const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      depth.onBeforeCompile = patch;
      return depth;
    };
    const grower = (mat, uni) => {
      const patch = (sh) => {
        sh.uniforms.uK = uni;
        sh.vertexShader = 'attribute float aDelay;\nuniform float uK;\n' + sh.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nfloat k = clamp((uK * 1.3 - aDelay) / 0.3, 0.0, 1.0);\nk = k * k * (3.0 - 2.0 * k);\ntransformed *= max(k, 0.0001);');
      };
      mat.onBeforeCompile = patch;
      const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      depth.onBeforeCompile = patch;
      return depth;
    };
    const withDelay = (g, v) => { g.setAttribute('aDelay', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1)); return g; };
    const mesh = (g, m, o = {}) => { const me = new THREE.Mesh(g, m); me.castShadow = o.cast !== false; me.receiveShadow = o.recv !== false; if (o.depth) me.customDepthMaterial = o.depth; scene.add(me); return me; };

    // ---------- o chão em volta: base escura, a Avenida Atlântica, a praia e o mar ----------
    // a orla e o chão seguem até sumir na névoa (nenhuma ponta de faixa ou de chão aparece antes do horizonte)
    const FAR = 40000;   // pixels do mapa (8 km)
    // o chão fica um pouco atrás na profundidade: longe, a praia e o mar não brigam com ele (listras)
    const base = mesh(new THREE.PlaneGeometry(2 * FAR / PXM + 1000, 2 * FAR / PXM + 1000).rotateX(-Math.PI / 2).translate(0, -0.05, 0),
      std(0x1b4a4c, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }), { cast: false });
    const [ea, eb, ey0, ey1] = d.leste;
    const strip = (o1, o2, ya, yb, yH, color, mo, recv = true) => {
      const q = [[ea * ya + eb + o1, ya], [ea * ya + eb + o2, ya], [ea * yb + eb + o2, yb], [ea * yb + eb + o1, yb]];
      return mesh(slab([q], yH, 0), std(color, mo), { cast: false, recv });
    };
    strip(10, 82, ey0 - FAR, ey1 + FAR, 0.12, 0x56676b);                      // Avenida Atlântica
    strip(82, 430, ey0 - FAR, ey1 + FAR, 0.1, 0xe7d3ad);                      // praia
    strip(424, 444, ey0 - FAR, ey1 + FAR, 0.11, 0xf6efe2);                    // espuma
    strip(440, FAR, ey0 - FAR, ey1 + FAR, 0.06, 0x0f86a0, { roughness: 0.12, metalness: 0.1 }, false);  // mar (sem sombra: rasante, dava listras)

    await mark('chão');
    // ---------- o terreno, o perímetro aceso ----------
    const terra = mesh(slab([d.perim], 0.5, 0), std(0xc6b89a));
    const perimPath = new THREE.CurvePath();
    for (let i = 0; i < d.perim.length; i++) {
      const a = d.perim[i], b = d.perim[(i + 1) % d.perim.length];
      perimPath.add(new THREE.LineCurve3(new THREE.Vector3(X(a), 1.4, Z(a)), new THREE.Vector3(X(b), 1.4, Z(b))));
    }
    const PSEG = 480, RSEG = 6;
    const glow = (color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.85, roughness: 0.5 });
    const perim = mesh(new THREE.TubeGeometry(perimPath, PSEG, 1.0, RSEG, true), glow(0xf2b437), { cast: false });
    perim.geometry.setDrawRange(0, 0);

    await mark('terreno e perímetro');
    // ---------- as ruas (abrem a partir da portaria) ----------
    const roadMat = std(0x7d8b8f);
    roadMat.onBeforeCompile = (sh) => {
      sh.uniforms.uR = U.road; sh.uniforms.uP = U.port;
      sh.vertexShader = 'varying vec2 vW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xz;');
      sh.fragmentShader = 'uniform float uR; uniform vec2 uP; varying vec2 vW;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\nfloat dd = distance(vW, uP); if (dd > uR) discard;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.99, 0.81, 0.35) * smoothstep(uR - 18.0, uR, dd) * 0.9;');
    };
    const ruas = mesh(mergeGeometries(d.ruas.map((rings) => slab(rings, 0.1, 0.5))), roadMat, { cast: false });

    await mark('ruas');
    // ---------- a avenida: canteiros, rotatórias, a rosácea, o arco da portaria, o caminho do passeio ----------
    const verdeC = 0x5e9b6b;
    const cant = d.cant.map((p) => { const me = mesh(slab([p], 2.0, 0.5), std(verdeC)); me.scale.y = 0.001; return me; });
    const rots = d.rot.map(([x, y, r]) => {
      const g = new THREE.Group(); g.position.set(X([x, y]), 0.5, Z([x, y])); scene.add(g);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(r / PXM, r / PXM, 2.0, 48).translate(0, 1.0, 0), std(verdeC)); c.castShadow = c.receiveShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r / PXM, 0.7, 8, 48).rotateX(Math.PI / 2).translate(0, 2.0, 0), std(0xf6efe2)); rim.castShadow = true;
      g.add(c, rim); g.scale.setScalar(0.001);
      return g;
    });
    // a rosácea da marca, dourada, deitada na rotatória do lazer
    const rosa = new THREE.Group();
    {
      const svg = new SVGLoader().parse(rosaSvg);
      const geos = [];
      svg.paths.forEach((p) => p.toShapes(true).forEach((s) => geos.push(new THREE.ExtrudeGeometry(s, { depth: 40, bevelEnabled: false, curveSegments: 10 }))));
      const g = mergeGeometries(geos); g.computeBoundingBox();
      const bb = g.boundingBox; g.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, 0);
      const [rx, ry, rr] = d.rot[d.rosa]; const k = (rr / PXM) * 1.5 / (bb.max.x - bb.min.x);
      g.scale(k, -k, k); g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xFFCE58, metalness: 0.55, roughness: 0.32, emissive: 0x3a2500, emissiveIntensity: 0.4 }));
      m.castShadow = true;
      rosa.add(m); rosa.position.set(X([rx, ry]), 2.6, Z([rx, ry])); rosa.scale.setScalar(0.001); scene.add(rosa);
    }
    // o arco de madeira da portaria, atravessado na avenida
    const arco = new THREE.Group();
    {
      const r1 = new THREE.Vector3(X(d.rot[0]), 0, Z(d.rot[0]));
      const dir = r1.clone().sub(port).normalize();
      const m = new THREE.Mesh(new THREE.TorusGeometry(11, 0.85, 10, 40, Math.PI), std(0xd9984a, { roughness: 0.7 }));
      m.castShadow = true; m.position.y = 0.5;
      arco.add(m); arco.position.copy(port); arco.lookAt(port.clone().add(dir)); arco.scale.setScalar(0.001); scene.add(arco);
    }
    // o caminho do passeio pela avenida (da portaria às rotatórias e ao lazer) e o ponto que anda nele
    const rotaPts = d.rota.map((p) => new THREE.Vector3(X(p), 3.2, Z(p)));
    const rotaPath = new THREE.CurvePath();
    for (let i = 0; i + 1 < rotaPts.length; i++) rotaPath.add(new THREE.LineCurve3(rotaPts[i], rotaPts[i + 1]));
    const RSG = 260;
    const rota = mesh(new THREE.TubeGeometry(rotaPath, RSG, 0.9, RSEG, false), glow(0xf2b437), { cast: false });
    rota.geometry.setDrawRange(0, 0);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff3d6 }));
    dot.visible = false; scene.add(dot);

    await mark('avenida, rosácea, arco');
    // ---------- as quadras e os lotes (sobem do chão; a ordem é a partir do mar) ----------
    const ordem = d.ordem;
    const qGeo = [];
    Object.entries(d.quadras).forEach(([q, polys]) => polys.forEach((p) => qGeo.push(withDelay(slab([shrink(p, 0.995)], 2.5, 0.5), ordem.indexOf(q) / (ordem.length - 1)))));
    const qMat = std(0xb9ab8f);
    const quadras = mesh(mergeGeometries(qGeo), qMat, { depth: riser(qMat, U.quad, 7) });
    let lxMin = 1e9, lxMax = -1e9;
    d.lotes.forEach((l) => { lxMin = Math.min(lxMin, l.c[0]); lxMax = Math.max(lxMax, l.c[0]); });
    const lotGeo = [];
    const rnd = (n) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };
    d.lotes.forEach((l, n) => {
      const g = withDelay(slab([shrink(l.p, 0.92)], 1.6, 3.0), (lxMax - l.c[0]) / (lxMax - lxMin));
      const tone = l.k ? new THREE.Color(0xb9ab8f) : l.m ? new THREE.Color(0xffe7b0) : new THREE.Color(0xfffaf0).multiplyScalar(0.93 + rnd(n) * 0.07);
      const col = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < col.length; i += 3) { col[i] = tone.r; col[i + 1] = tone.g; col[i + 2] = tone.b; }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      lotGeo.push(g);
    });
    const lotMat = std(0xffffff, { vertexColors: true, roughness: 0.78 });
    const lotes = mesh(mergeGeometries(lotGeo), lotMat, { depth: riser(lotMat, U.rise, 12, 0.22) });
    await mark('quadras e lotes');
    const lotsX = d.lotes.filter((l) => !l.k).map((l) => l.c[0]).sort((a, b) => a - b);
    const lotsPast = (front) => { let lo = 0, hi = lotsX.length; while (lo < hi) { const m = (lo + hi) >> 1; if (lotsX[m] < front) lo = m + 1; else hi = m; } return lotsX.length - lo; };

    // ---------- o lazer e o verde ----------
    const lazer = mesh(slab(d.lazer[0] ? [d.lazer[0]] : [], 2.2, 0.5), std(0xFFCE58, { roughness: 0.6 }));
    lazer.scale.y = 0.001;
    const verde = d.verde.map((p) => { const me = mesh(slab([p], 1.6, 0.5), std(0x6fa66f)); me.scale.y = 0.001; return me; });

    // ---------- coqueiros (crescem: os da avenida na etapa 02, os do verde na 05; os da praia já estão lá) ----------
    const palmGeo = (() => {
      const trunk = new THREE.CylinderGeometry(0.16, 0.3, 9, 6, 6).translate(0, 4.5, 0);
      const p = trunk.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + 0.018 * y * y); }
      const fronds = [];
      for (let k = 0; k < 8; k++) {
        const f = new THREE.PlaneGeometry(1.3, 6.2, 1, 6).translate(0, 3.1, 0);
        const q = f.attributes.position;
        for (let i = 0; i < q.count; i++) { const y = q.getY(i); q.setZ(i, -0.05 * y * y); q.setX(i, q.getX(i) * (1 - y / 7)); }
        f.rotateX(-1.05); f.rotateY((k / 8) * Math.PI * 2 + (k % 2) * 0.2); f.translate(1.46, 9, 0);
        fronds.push(f);
      }
      const crown = mergeGeometries(fronds); crown.deleteAttribute('uv'); trunk.deleteAttribute('uv');
      return { trunk, crown };
    })();
    const palms = { av: [], verde: [], praia: [] };
    const near = (p, list, rr) => list.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < rr);
    const rotC = d.rot.map(([x, y]) => [x, y]);
    d.palms.forEach((p) => {
      const ex = ea * p[1] + eb;
      if (p[0] > ex + 60) palms.praia.push(p);
      else if (near(p, rotC, 90) || d.cant.some((c) => near(p, c, 70))) palms.av.push(p);
      else palms.verde.push(p);
    });
    const palmSet = (list, uni, delayOf) => {
      if (!list.length) return;
      const mats = [std(0xb19370), std(0x3f7d4f, { side: THREE.DoubleSide })];
      [palmGeo.trunk, palmGeo.crown].forEach((g, gi) => {
        const im = new THREE.InstancedMesh(g, mats[gi], list.length);
        const dl = new Float32Array(list.length);
        const o = new THREE.Object3D();
        list.forEach((p, i) => {
          o.position.set(X(p), 0.5, Z(p)); o.rotation.set(0, rnd(i + 3) * 6.28, 0); o.scale.setScalar(0.85 + rnd(i + 11) * 0.4);
          o.updateMatrix(); im.setMatrixAt(i, o.matrix); dl[i] = delayOf(p, i);
        });
        im.geometry = g.clone(); im.geometry.setAttribute('aDelay', new THREE.InstancedBufferAttribute(dl, 1));
        im.castShadow = true; im.receiveShadow = true;
        if (uni) im.customDepthMaterial = grower(mats[gi], uni);
        scene.add(im);
      });
    };
    const distPort = (p) => Math.hypot(X(p) - port.x, Z(p) - port.z);
    const maxD = Math.max(1, ...palms.av.map(distPort));
    palmSet(palms.av, U.palmA, (p) => (distPort(p) / maxD) * 0.85);
    palmSet(palms.verde, U.palmV, (p, i) => rnd(i + 5) * 0.6);
    palmSet(palms.praia, null, () => 0);

    await mark('lazer, verde, coqueiros');
    // ---------- rótulos (HTML, projetados na tela) ----------
    const labels = [];
    const label = (text, p, cls, y = 6) => {
      const el = document.createElement('span'); el.className = `planta__lab ${cls || ''}`; el.textContent = text; el.setAttribute('aria-hidden', 'true');
      view.appendChild(el); const o = { el, v: new THREE.Vector3(X(p), y, Z(p)), a: 0 }; labels.push(o); return o;
    };
    const labPort = label('Portaria', d.portaria, 'is-port', 14);
    const labLaz = label('Lazer', d.lazerLab, 'is-laz', 4);
    const labMar = label('Mar', [ea * ((ey0 + ey1) / 2) + eb + 900, (ey0 + ey1) / 2 - 300], 'is-mar', 1);
    const tmp = new THREE.Vector3();
    function placeLabels(w, h) {
      for (const o of labels) {
        tmp.copy(o.v).project(camera);
        const vis = o.a > 0.01 && tmp.z < 1;
        o.el.style.opacity = vis ? o.a.toFixed(3) : '0';
        if (vis) o.el.style.transform = `translate(${((tmp.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-tmp.y * 0.5 + 0.5) * h).toFixed(1)}px)`;
      }
    }

    // ---------- tamanho e desenho ----------
    let W = 0, H = 0;
    let still = false;   // movimento reduzido: um quadro só, numa moldura abaixo do título (sem texto por cima)
    function size() {
      W = view.clientWidth || pin.clientWidth; H = view.clientHeight || pin.clientHeight;
      renderer.setSize(W, H, false);
      camera.aspect = W / H; camera.fov = mobile() ? 50 : 30; camera.updateProjectionMatrix();
    }
    size();
    // câmera: posição e alvo andam juntos; no celular a câmera recua (a tela em pé mostra menos de lado)
    const cam = { px: 0, py: 0, pz: 0, tx: 0, ty: 0, tz: 0, m: 1, mx: 0 };
    const T3 = new THREE.Vector3();
    let shadowSig = '';
    function render() {
      const sig = [U.rise.value, U.quad.value, U.palmA.value, U.palmV.value, lazer.scale.y, rosa.scale.x, rosa.rotation.y, arco.scale.x,
        cant.map((m) => m.scale.y).join(), rots.map((g) => g.scale.x).join(), verde.map((m) => m.scale.y).join()].join('|');
      if (sig !== shadowSig) { shadowSig = sig; renderer.shadowMap.needsUpdate = true; }
      const mob = mobile(), m = mob ? (still ? 1.2 : cam.m) : 1, sx = mob && !still ? cam.mx : 0;   // no quadro parado do celular, mais perto
      camera.position.set(cam.tx + sx + (cam.px - cam.tx) * m, cam.ty + (cam.py - cam.ty) * m, cam.tz + (cam.pz - cam.tz) * m);
      camera.lookAt(T3.set(cam.tx + sx, cam.ty, cam.tz));
      // no computador o texto fica à esquerda: a maquete anda um pouco para a direita da tela
      camera.setViewOffset(W, H, still || mob ? 0 : -W * 0.14, !still && mob ? -H * 0.1 : 0, W, H);
      renderer.render(scene, camera);
      placeLabels(W, H);
    }
    api.render = render;
    // o celular pode tirar a placa de vídeo da página (memória cheia); quando ela volta, a cena e a sombra são refeitas
    renderer.domElement.addEventListener('webglcontextrestored', () => { shadowSig = ''; render(); });
    ScrollTrigger.addEventListener('refreshInit', () => { size(); });
    ScrollTrigger.addEventListener('refresh', () => render());

    // ---------- poses da câmera (metros) ----------
    const R1 = new THREE.Vector3(X(d.rot[0]), 0, Z(d.rot[0]));
    const R3 = new THREE.Vector3(X(d.rot[d.rosa]), 0, Z(d.rot[d.rosa]));
    // m: no celular (tela em pé, campo de visão estreito) a câmera recua esse tanto a partir do alvo
    const POSE = {
      alto: { px: -1080, py: 240, pz: 780, tx: 160, ty: 55, tz: -130, m: 1.15, mx: 0 },     // baixo, do sudoeste: o terreno vazio, a praia, o mar e o sol nascendo
      terra: { px: -880, py: 430, pz: 690, tx: 90, ty: 0, tz: -60, m: 1.45, mx: -40 },
      portaria: { px: port.x - 170, py: 70, pz: port.z + 85, tx: port.x + 60, ty: 6, tz: port.z - 10, m: 1.35, mx: 35 },   // o arco de frente para o mar
      rosa: { px: R3.x + 170, py: 95, pz: R3.z + 110, tx: R3.x - 25, ty: 0, tz: R3.z - 10, m: 1.35, mx: 0 },
      iso: { px: -620, py: 540, pz: 580, tx: 60, ty: 0, tz: -25, m: 1.6, mx: -60 },
      lotes: { px: -250, py: 470, pz: 760, tx: 60, ty: 0, tz: -20, m: 1.6, mx: -40 },     // gira para o sul enquanto os lotes chegam
      lazer: { px: -600, py: 340, pz: 380, tx: -150, ty: 0, tz: -30, m: 1.5, mx: 0 },
      fim: { px: -540, py: 455, pz: 540, tx: 40, ty: 0, tz: -25, m: 1.6, mx: -75 },
    };
    api.POSE = POSE;
    api.pose = (k) => { Object.assign(cam, POSE[k]); render(); };
    api.set = (o) => { Object.assign(U.rise, { value: o.rise ?? U.rise.value }); };
    Object.assign(cam, POSE.alto);

    // tudo pronto (para a primeira imagem e para quem vem com movimento reduzido)
    const showAll = () => {
      perim.geometry.setDrawRange(0, Infinity); rota.geometry.setDrawRange(0, Infinity);
      U.road.value = 2000; U.quad.value = 1; U.rise.value = 1; U.palmA.value = 1; U.palmV.value = 1;
      cant.forEach((m) => { m.scale.y = 1; }); rots.forEach((g) => g.scale.setScalar(1)); rosa.scale.setScalar(1); arco.scale.setScalar(1);
      lazer.scale.y = 1; verde.forEach((m) => { m.scale.y = 1; }); labels.forEach((o) => { o.a = 1; });
    };
    api.showAll = showAll;
    api.sceneParts = { U, perim, rota, dot, cant, rots, rosa, arco, lazer, verde, labels, cam, POSE, PSEG, RSG, RSEG, rotaPath, lotsPast, lxMin, lxMax, labPort, labLaz, labMar, terra, quadras, lotes, ruas, base, sky };

    if (reduce) {
      sec.classList.add('is-static'); still = true;
      showAll(); Object.assign(cam, POSE.fim); size(); render();
      window.addEventListener('resize', () => { size(); render(); }, { passive: true });
      return api;
    }
    // os shaders compilam sem travar a página (onde o navegador deixa) antes do primeiro desenho
    size(); Object.assign(cam, POSE.alto);
    // (o iPhone não tem a extensão de compilar em paralelo: lá compila de uma vez, sem o aviso do three no console)
    try {
      if (renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera);
      else renderer.compile(scene, camera);
    } catch (e) { /* desenha assim mesmo */ }
    TM.push(['shaders', performance.now()]); await tick();
    // a sombra num pedaço à parte: os shaders dela só compilam no 1º desenho, que assim travava uns 0,4 s de uma vez.
    // Aqui a cena sai num ponto só da tela (recorte de 1 px) e a sombra inteira; o desenho de verdade vem no pedaço seguinte
    try {
      renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true);
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
    } catch (e) { /* desenha assim mesmo */ }
    renderer.setScissorTest(false);
    TM.push(['sombra', performance.now()]); await tick();
    choreograph(); TM.push(['linha do tempo e 1º desenho', performance.now()]);
    return api;

    // ---------- a linha do tempo presa à rolagem ----------
    function choreograph() {
      const tl = gsap.timeline({ defaults: { ease: 'none' }, onUpdate: render });
      const T = [0.04, 1.12, 2.2, 3.25, 4.42];
      gsap.set(steps, { autoAlpha: 0 }); gsap.set(bar, { scaleX: 0 }); gsap.set([legend, fonte], { opacity: 0 });
      const show = (i, at) => {
        if (i > 0) tl.fromTo(steps[i - 1], { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -16, duration: 0.14, ease: 'power1.in', immediateRender: false }, at - 0.15);
        tl.fromTo(steps[i], { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.18, ease: 'power2.out', immediateRender: false }, at);
      };
      const camTo = (pose, at, dur, ease = 'power2.inOut') => tl.to(cam, { ...POSE[pose], duration: dur, ease }, at);
      const num = { a: 0, q: 0, z: 0 };

      // 01 o terreno
      show(0, T[0]);
      if (mobile()) tl.to(head, { autoAlpha: 0, y: -12, duration: 0.14 }, 0);
      camTo('terra', 0, 1.1, 'power1.inOut');
      const pr = { k: 0 };
      tl.fromTo(pr, { k: 0 }, { k: 1, duration: 0.8, ease: 'power1.inOut', onUpdate: () => perim.geometry.setDrawRange(0, Math.floor(pr.k * PSEG) * RSEG * 6) }, 0.05);
      tl.fromTo(num, { a: 0 }, { a: 276388, duration: 0.8, ease: 'power1.inOut', onUpdate: () => say(0, Math.round(num.a)) }, 0.05);

      // 02 a avenida: a câmera desce até a portaria e voa pela avenida até a rosácea
      show(1, T[1]);
      camTo('portaria', 0.95, 0.45);
      tl.fromTo(arco.scale, { x: 0.001, y: 0.001, z: 0.001 }, { x: 1, y: 1, z: 1, duration: 0.25, ease: 'back.out(1.7)' }, 1.05);
      tl.to(labPort, { a: 1, duration: 0.12 }, 1.08).to(labPort, { a: 0, duration: 0.12 }, 1.75);
      tl.fromTo(U.road, { value: 0 }, { value: 900, duration: 0.85, ease: 'power1.in' }, 1.1);
      const rr = { k: 0 };
      tl.fromTo(rr, { k: 0 }, { k: 1, duration: 0.7, ease: 'power1.inOut', onUpdate: () => {
        rota.geometry.setDrawRange(0, Math.floor(rr.k * RSG) * RSEG * 6);
      } }, 1.3);
      camTo('rosa', 1.4, 0.7, 'power1.inOut');
      tl.fromTo(cant.map((m) => m.scale), { y: 0.001 }, { y: 1, duration: 0.25, stagger: 0.05 }, 1.35);
      rots.forEach((g, i) => tl.fromTo(g.scale, { x: 0.001, y: 0.001, z: 0.001 }, { x: 1, y: 1, z: 1, duration: 0.2, ease: 'back.out(1.6)' }, 1.38 + i * 0.16));
      tl.fromTo(U.palmA, { value: 0 }, { value: 1, duration: 0.75 }, 1.3);
      tl.fromTo(rosa.scale, { x: 0.001, y: 0.001, z: 0.001 }, { x: 1, y: 1, z: 1, duration: 0.3, ease: 'back.out(1.5)' }, 1.8);
      tl.fromTo(rosa.rotation, { y: -2.4 }, { y: 0, duration: 0.45, ease: 'power2.out' }, 1.8);
      tl.to(num, { duration: 0.001 }, 1.12);

      // 03 as quadras: a câmera sobe para a vista de cima, contra o sol, e as quadras sobem a partir do mar
      show(2, T[2]);
      camTo('iso', 2.05, 1.05);
      tl.fromTo(U.quad, { value: 0 }, { value: 1, duration: 0.95 }, 2.12);
      tl.fromTo(num, { q: 0 }, { q: 19, duration: 0.95, onUpdate: () => say(2, Math.round(num.q)) }, 2.12);

      // 04 os lotes: a onda vinda do mar; o número conta as placas que já subiram
      show(3, T[3]);
      camTo('lotes', 3.1, 1.2, 'power1.inOut');
      const T4 = 3.12, D4 = 1.15;
      tl.fromTo(U.rise, { value: 0 }, { value: 1, duration: D4, onUpdate: () => {
        const f = lxMax - ((U.rise.value * 1.22 - 0.11) / 1.0) * (lxMax - lxMin);
        say(3, lotsPast(f));
      } }, T4);

      // 05 o lazer e o verde
      show(4, T[4]);
      camTo('lazer', 4.3, 0.6);
      tl.fromTo(lazer.scale, { y: 0.001 }, { y: 1, duration: 0.35, ease: 'back.out(1.4)' }, 4.45);
      tl.to(labLaz, { a: 1, duration: 0.15 }, 4.6);
      tl.fromTo(verde.map((m) => m.scale), { y: 0.001 }, { y: 1, duration: 0.3, stagger: 0.05 }, 4.55);
      tl.fromTo(U.palmV, { value: 0 }, { value: 1, duration: 0.5 }, 4.55);
      tl.fromTo(num, { z: 0 }, { z: 19475, duration: 0.45, ease: 'power1.out', onUpdate: () => say(4, Math.round(num.z)) }, 4.45);
      camTo('fim', 4.95, 0.75);
      tl.to(labMar, { a: 1, duration: 0.2 }, 5.1);
      tl.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: 0.3, stagger: 0.06, ease: 'power2.out' }, 5.0);
      tl.fromTo([legend, fonte], { opacity: 0 }, { opacity: 1, duration: 0.25, stagger: 0.08 }, 5.1);
      tl.to({}, { duration: 0.3 }, 5.7);

      let lastStage = -1;
      tl.eventCallback('onUpdate', () => {
        render();
        const t = tl.time();
        let k = -1; T.forEach((v, i) => { if (t >= v - 0.02) k = i; });
        if (k === lastStage) return;
        lastStage = k;
        rail.forEach((li, i) => { li.classList.toggle('is-on', i === k); li.classList.toggle('is-done', i < k); });
      });
      api.tl = tl;
      api.st = ScrollTrigger.create({ trigger: sec, start: 'top top', end: 'bottom bottom', animation: tl, scrub: true, invalidateOnRefresh: false });
      // quem chega no meio da seção antes de a maquete ficar pronta já vê a etapa daquele ponto
      tl.progress(0); tl.progress(api.st.progress); render();
    }
  }
  return api;
}
