import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { GarmentKind, MaterialOption } from "../data/catalog";

/**
 * Viewer 3D du POC. Les vêtements sont des modèles procéduraux simples.
 * Ce sont des modèles de visualisation : ils ne sont pas des fichiers de fabrication.
 */

export type View = "face" | "dos" | "profil";

interface Props {
  kind: GarmentKind;
  color: string;
  material: MaterialOption["id"];
  length?: string;
  view: { name: View; n: number };
  autoRotate: boolean;
  onFail: () => void;
}

/* ---------- textures générées ---------- */

const texCache = new Map<string, THREE.CanvasTexture>();

function fabricTexture(material: MaterialOption["id"]) {
  if (texCache.has(material)) return texCache.get(material)!;
  const s = 256;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, s, s);
  const rnd = (a: number) => Math.random() * a;
  if (material === "denim") {
    for (let i = -s; i < s * 2; i += 3) {
      g.strokeStyle = `rgba(0,0,0,${0.08 + rnd(0.1)})`;
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + s, s);
      g.stroke();
    }
  } else if (material === "maille") {
    for (let x = 0; x < s; x += 8) {
      g.fillStyle = "rgba(0,0,0,.14)";
      g.fillRect(x, 0, 2, s);
    }
  } else if (material === "lin") {
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = `rgba(0,0,0,${rnd(0.12)})`;
      const y = rnd(s);
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(s, y + rnd(2) - 1);
      g.stroke();
    }
  } else if (material === "cuir") {
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = `rgba(0,0,0,${rnd(0.08)})`;
      g.beginPath();
      g.arc(rnd(s), rnd(s), 0.6 + rnd(1.6), 0, Math.PI * 2);
      g.fill();
    }
  } else {
    // coton et soie : tissage fin
    for (let x = 0; x < s; x += 2) {
      g.fillStyle = `rgba(0,0,0,${material === "soie" ? 0.02 : 0.06})`;
      g.fillRect(x, 0, 1, s);
      g.fillRect(0, x, s, 1);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 4);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(material, t);
  return t;
}

function fabric(color: string, material: MaterialOption["id"]) {
  const base: THREE.MeshPhysicalMaterialParameters = { color: new THREE.Color(color), map: fabricTexture(material), side: THREE.DoubleSide };
  const presets: Record<string, THREE.MeshPhysicalMaterialParameters> = {
    coton: { roughness: 0.9, sheen: 0.4, sheenRoughness: 0.8, sheenColor: new THREE.Color("#ffffff") },
    lin: { roughness: 0.95, sheen: 0.3, sheenRoughness: 0.9 },
    soie: { roughness: 0.28, sheen: 1, sheenRoughness: 0.25, sheenColor: new THREE.Color("#ffffff"), clearcoat: 0.2 },
    denim: { roughness: 0.85 },
    cuir: { roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.35 },
    maille: { roughness: 1, sheen: 0.6, sheenRoughness: 1 },
  };
  return new THREE.MeshPhysicalMaterial({ ...base, ...presets[material] });
}

/* ---------- modèles procéduraux ---------- */

const lathe = (pts: [number, number][], mat: THREE.Material) =>
  new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 64), mat);

function sleeve(mat: THREE.Material, side: 1 | -1, long: boolean) {
  const len = long ? 0.95 : 0.36;
  const geo = new THREE.CylinderGeometry(0.11, long ? 0.085 : 0.12, len, 32, 1, true);
  geo.translate(0, -len / 2, 0);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(side * 0.4, 1.3, 0);
  m.rotation.z = side * (long ? 0.22 : 0.85);
  return m;
}

function buildGarment(kind: GarmentKind, color: string, material: MaterialOption["id"], length?: string) {
  const mat = fabric(color, material);
  const dark = fabric("#" + new THREE.Color(color).multiplyScalar(0.7).getHexString(), material);
  const g = new THREE.Group();

  if (kind === "dress") {
    const end = { mini: [0.62, 0.42], midi: [0.78, -0.1], longue: [0.92, -0.72] }[length ?? "midi"] ?? [0.78, -0.1];
    g.add(lathe([[0.29, 1.42], [0.36, 1.3], [0.33, 1.12], [0.27, 0.98], [0.33, 0.86], [end[0] * 0.75, (0.86 + end[1]) / 2], [end[0], end[1]]], mat));
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.022, 12, 64), dark);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.98;
    g.add(belt);
    for (const s of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), mat);
      strap.position.set(s * 0.17, 1.52, 0);
      g.add(strap);
    }
  } else if (kind === "skirt") {
    const end = { mini: [0.5, 0.42], midi: [0.66, 0.02], longue: [0.8, -0.6] }[length ?? "midi"] ?? [0.66, 0.02];
    g.add(lathe([[0.27, 0.98], [0.3, 0.9], [end[0] * 0.8, (0.9 + end[1]) / 2], [end[0], end[1]]], mat));
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.272, 0.025, 12, 64), dark);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.98;
    g.add(band);
  } else if (kind === "pants") {
    const legLen = length === "longue" ? 1.32 : 1.18;
    g.add(lathe([[0.28, 1.0], [0.3, 0.9], [0.31, 0.76]], mat));
    for (const s of [-1, 1]) {
      const geo = new THREE.CylinderGeometry(0.155, 0.12, legLen, 32, 1, true);
      geo.translate(0, -legLen / 2, 0);
      const leg = new THREE.Mesh(geo, mat);
      leg.position.set(s * 0.15, 0.8, 0);
      leg.rotation.z = s * 0.03;
      g.add(leg);
    }
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 12, 64), dark);
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.0;
    g.add(band);
  } else {
    // hauts
    const bottomY = kind === "crop" ? 1.02 : kind === "jacket" ? 0.62 : kind === "hoodie" ? 0.72 : 0.78;
    g.add(lathe([[0.12, 1.5], [0.3, 1.47], [0.42, 1.38], [0.4, 1.15], [0.36, (1.15 + bottomY) / 2], [0.37, bottomY]], mat));
    const long = kind === "hoodie" || kind === "jacket";
    g.add(sleeve(mat, 1, long), sleeve(mat, -1, long));
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 12, 48), dark);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.49;
    g.add(collar);
    if (kind === "hoodie") {
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.22, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat);
      hood.rotation.x = -Math.PI / 2.3;
      hood.position.set(0, 1.56, -0.12);
      g.add(hood);
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.02), dark);
      pocket.position.set(0, 0.86, 0.365);
      g.add(pocket);
    }
    if (kind === "jacket") {
      for (let i = 0; i < 3; i++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 8), new THREE.MeshStandardMaterial({ color: "#d6c08a", metalness: 0.8, roughness: 0.3 }));
        b.position.set(0.03, 1.12 - i * 0.16, 0.39);
        g.add(b);
      }
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.55, 0.02), dark);
      lapel.position.set(0, 1.05, 0.395);
      g.add(lapel);
    }
  }
  return g;
}

/* ---------- composant ---------- */

const VIEW_ANGLE: Record<View, number> = { face: 0, dos: Math.PI, profil: Math.PI / 2 };

interface Ctx {
  scene: THREE.Scene;
  garment?: THREE.Group;
  controls: OrbitControls;
  camera: THREE.PerspectiveCamera;
  target?: number;
}

export default function Viewer3D({ kind, color, material, length, view, autoRotate, onFail }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const ctx = useRef<Ctx | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      onFail();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 1.0, 4.2);

    scene.add(new THREE.HemisphereLight("#ffffff", "#3a3550", 1.2));
    const key = new THREE.DirectionalLight("#fff5e6", 2.4);
    key.position.set(2.5, 3, 3);
    scene.add(key);
    const rim = new THREE.DirectionalLight("#b9c8ff", 1.6);
    rim.position.set(-3, 2, -3);
    scene.add(rim);

    // socle du mannequin
    const metal = new THREE.MeshStandardMaterial({ color: "#2b2b33", metalness: 0.7, roughness: 0.35 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.5, 12), metal);
    pole.position.y = 0.25;
    scene.add(pole);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.05, 48), metal);
    base.position.y = -1.0;
    scene.add(base);
    const shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = shadowCanvas.height = 128;
    const sg = shadowCanvas.getContext("2d")!;
    const grd = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, "rgba(0,0,0,.55)");
    grd.addColorStop(1, "rgba(0,0,0,0)");
    sg.fillStyle = grd;
    sg.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 2.2),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -1.03;
    scene.add(shadow);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.75, 0);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 1.6;
    controls.maxDistance = 6;
    controls.minPolarAngle = 0.5;
    controls.maxPolarAngle = 2.1;
    controls.autoRotateSpeed = 2.2;

    ctx.current = { scene, controls, camera };

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    let raf = 0;
    const up = new THREE.Vector3(0, 1, 0);
    const tick = () => {
      const c = ctx.current;
      if (c && c.target !== undefined) {
        // rotation douce vers la vue demandée
        let d = c.target - controls.getAzimuthalAngle();
        d = Math.atan2(Math.sin(d), Math.cos(d));
        if (Math.abs(d) < 0.01) c.target = undefined;
        else {
          const off = camera.position.clone().sub(controls.target).applyAxisAngle(up, d * 0.12);
          camera.position.copy(controls.target).add(off);
        }
      }
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    tick();
    setReady(true);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
      ctx.current = null;
      setReady(false);
    };
  }, [onFail]);

  // reconstruit le vêtement quand la personnalisation change
  useEffect(() => {
    const c = ctx.current;
    if (!c) return;
    if (c.garment) {
      c.scene.remove(c.garment);
      c.garment.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
    }
    c.garment = buildGarment(kind, color, material, length);
    c.scene.add(c.garment);
    // cadre la caméra sur le vêtement, en gardant l'angle de vue
    const box = new THREE.Box3().setFromObject(c.garment);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const fov = (c.camera.fov * Math.PI) / 180;
    const dist = (Math.max(size.y, size.x / c.camera.aspect) / 2 / Math.tan(fov / 2)) * 1.35 + size.z / 2;
    const dir = c.camera.position.clone().sub(c.controls.target).normalize();
    c.controls.target.copy(center);
    c.camera.position.copy(center).add(dir.multiplyScalar(dist));
    c.controls.maxDistance = dist * 1.6;
    c.controls.minDistance = dist * 0.4;
  }, [kind, color, material, length, ready]);

  useEffect(() => {
    if (ctx.current) ctx.current.controls.autoRotate = autoRotate;
  }, [autoRotate, ready]);

  useEffect(() => {
    if (ctx.current && view.n > 0) ctx.current.target = VIEW_ANGLE[view.name];
  }, [view]);

  return <div ref={host} className="h-full w-full touch-none" aria-label="Vue 3D du vêtement : glissez pour tourner, pincez pour zoomer" role="img" />;
}
