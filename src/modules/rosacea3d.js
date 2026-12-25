// A rosácea da marca em 3D: as 20 pétalas chegam de longe, montam o símbolo
// e ele gira devagar como um disco. Com a música ligada, pulsa com o som.
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LEVE } from './leve.js';
import svgText from '../assets/svg/rosacea.svg?raw';

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t) => { const c1 = 1.25, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

// formed: a rosácea já começa montada (2ª visita na mesma sessão, com a tela de carregamento curta)
export function initRosacea({ canvas, getLevel = () => 0, reduce = false, formed = false }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    document.documentElement.classList.add('no-webgl');
    return { destroy() {} };
  }
  if (reduce) { document.documentElement.classList.add('reduce'); }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LEVE.on ? 1.25 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;

  const scene = new THREE.Scene();
  // no celular ela aparece pequena: metade do reflexo e menos recortes na curva não se notam, e a montagem trava menos
  const leve = Math.min(window.innerWidth, window.innerHeight) < 600 || LEVE.on;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04, 0.1, 100, { size: leve ? 128 : 256 }).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 7.2);

  const key = new THREE.DirectionalLight(0xfff1d6, 2.4); key.position.set(-3, 4, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xf2b437, 2.0); rim.position.set(4, -2, -3); scene.add(rim);
  const fill = new THREE.HemisphereLight(0xbfe8f0, 0x0a2e36, 0.6); scene.add(fill);

  // geometria a partir do SVG da marca
  const data = new SVGLoader().parse(svgText);
  const group = new THREE.Group();
  const tilt = new THREE.Group();
  tilt.add(group); scene.add(tilt);

  const matA = new THREE.MeshPhysicalMaterial({ color: 0xf8c03a, roughness: 0.3, metalness: 0.35, clearcoat: 0.9, clearcoatRoughness: 0.18, sheen: 0.5, sheenColor: new THREE.Color(0xFFCE58), side: THREE.DoubleSide });
  const matB = matA.clone(); matB.color = new THREE.Color(0xf2b437);

  const geos = [];
  data.paths.forEach((p) => {
    p.toShapes().forEach((shape) => {
      const g = new THREE.ExtrudeGeometry(shape, { depth: 26, bevelEnabled: true, bevelThickness: 7, bevelSize: 5, bevelSegments: leve ? 4 : 6, curveSegments: leve ? 14 : 32 });
      g.scale(1, -1, 1);
      geos.push(g);
    });
  });
  // centro e escala globais
  const box = new THREE.Box3();
  geos.forEach((g) => { g.computeBoundingBox(); box.union(g.boundingBox); });
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const k = 2.0 / Math.max(size.x, size.y);

  const petals = geos.map((g, i) => {
    g.translate(-center.x, -center.y, -center.z);
    g.scale(k, k, k);
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new THREE.Vector3());
    g.translate(-c.x, -c.y, -c.z);
    g.computeVertexNormals();
    const area = (g.boundingBox.max.x - g.boundingBox.min.x) * (g.boundingBox.max.y - g.boundingBox.min.y);
    const mesh = new THREE.Mesh(g, area > 0.05 ? matA : matB);
    mesh.position.copy(c);
    group.add(mesh);
    const dir = c.clone().normalize();
    if (!isFinite(dir.x)) dir.set(0, 1, 0);
    const from = c.clone().add(dir.multiplyScalar(2.6 + Math.random() * 1.6)).add(new THREE.Vector3((Math.random() - .5) * 1.2, (Math.random() - .5) * 1.2, 1.5 + Math.random() * 3));
    const rot = new THREE.Euler((Math.random() - .5) * 4, (Math.random() - .5) * 4, (Math.random() - .5) * 6);
    return { mesh, to: c, from, rot, delay: 0.15 + i * 0.045 + Math.random() * 0.12 };
  });

  // tamanho
  // só refaz o buffer quando o tamanho muda de verdade. Escondida (a capa some quando o passeio
  // começa) mede 0: mantém o buffer, senão a troca obriga a placa de vídeo a parar tudo e esperar
  let bw = 0, bh = 0;
  function resize() {
    const r = canvas.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const w = Math.round(r.width), h = Math.round(r.height);
    if (w === bw && h === bh) return;
    bw = w; bh = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize); ro.observe(canvas);

  // ponteiro
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', (e) => {
    pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  let visible = true, covered = false;
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0 });
  io.observe(canvas);

  let t0 = performance.now();
  let last = t0, spin = 0, scroll = 0;
  const INTRO = reduce || formed ? 0 : 2.4;

  // montada e parada, ela gira devagar: 30 quadros por segundo bastam (metade do trabalho da placa de vídeo, que na
  // TV espelhada também está codificando a tela). Montando, ou com o ponteiro mexendo, vai no ritmo da tela.
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || covered || document.hidden) { last = now; return; }
    const t = (now - t0) / 1000;
    const settled = t > INTRO + 0.4;
    const moving = Math.abs(pointer.tx - pointer.x) > 0.003 || Math.abs(pointer.ty - pointer.y) > 0.003;
    if (settled && !moving && now - last < 30) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const level = getLevel();
    const kp = 1 - Math.pow(0.94, dt * 60);   // o mesmo 0,06 por quadro a 60 por segundo, em qualquer ritmo

    petals.forEach((p) => {
      const u = reduce || formed ? 1 : Math.min(1, Math.max(0, (t - p.delay) / 1.5));
      const e = easeOutCubic(u);
      p.mesh.position.lerpVectors(p.from, p.to, e);
      p.mesh.rotation.set(p.rot.x * (1 - e), p.rot.y * (1 - e), p.rot.z * (1 - e));
      const s = 0.35 + 0.65 * easeOutBack(u);
      p.mesh.scale.setScalar(s);
    });

    spin += dt * (t > INTRO ? 0.16 + level * 0.9 : 0.05);
    group.rotation.z = -spin;
    pointer.x += (pointer.tx - pointer.x) * kp;
    pointer.y += (pointer.ty - pointer.y) * kp;
    scroll = Math.min(1, window.scrollY / window.innerHeight);
    tilt.rotation.x = pointer.y * 0.32 + scroll * 0.9;
    tilt.rotation.y = pointer.x * 0.38;
    const pulse = 1 + level * 0.07;
    tilt.scale.setScalar(pulse * (1 - scroll * 0.15));
    tilt.position.y = scroll * 0.6;
    renderer.render(scene, camera);
  }
  // os shaders compilam fora da página antes do 1º quadro (o 1º desenho travava a tela de carregamento por meio
  // segundo); a montagem começa quando estiverem prontos
  const go = () => { t0 = last = performance.now(); requestAnimationFrame(frame); };
  if (renderer.extensions.has('KHR_parallel_shader_compile')) {
    let went = false;
    const once = () => { if (!went) { went = true; go(); } };
    renderer.compileAsync(scene, camera).then(once, once);
    setTimeout(once, 1500);
  } else go();
  // coberta pela capa (o sol já se pôs atrás das copas): não desenha
  return { resize, cover(v) { covered = !!v; } };
}
