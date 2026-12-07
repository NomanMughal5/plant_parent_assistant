import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import heroGreenhousePng from "@/assets/hero-greenhouse.png";

export type HotspotId = "canopy" | "moisture" | "lighting" | "climate";

export interface HotspotItem {
  id: HotspotId;
  label: string;
  metric: string;
}

interface Greenhouse3DProps {
  growLight: boolean;
  onToggleGrowLight: () => void;
  hotspots: HotspotItem[];
  activeSpot: HotspotId | null;
  onHoverSpot: (id: HotspotId) => void;
  onLeaveSpot: () => void;
  onPinSpot: (id: HotspotId) => void;
}

const ANCHOR_3D: Record<HotspotId, [number, number, number]> = {
  canopy: [-0.32, 1.15, 0.25],
  moisture: [-0.72, -0.32, 0.72],
  lighting: [0.42, 1.08, -0.35],
  climate: [1.05, -0.18, 0.45],
};

function createLeafGeometry(length = 0.75, width = 0.36, curl = 0.22) {
  const geom = new THREE.PlaneGeometry(width, length, 6, 12);
  const pos = geom.attributes["position"];
  if (!pos) return geom;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i) + length / 2; // shift origin to base of stem
    const t = Math.max(0, Math.min(1, y / length));
    // Taper width at base and tip to make an organic botanical leaf shape
    const taper = Math.sin(t * Math.PI) * (1 - t * 0.18);
    const nx = x * taper;
    // Graceful downward arch & subtle center fold
    const arch = Math.sin(t * Math.PI * 0.85) * curl - t * t * curl * 1.15;
    const midRib = Math.abs(x) * 0.14;
    pos.setXYZ(i, nx, y * 0.92, arch + midRib);
  }
  geom.computeVertexNormals();
  return geom;
}

export function Greenhouse3D({
  growLight,
  onToggleGrowLight,
  hotspots,
  activeSpot,
  onHoverSpot,
  onLeaveSpot,
  onPinSpot,
}: Greenhouse3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglReady, setWebglReady] = useState(true);
  const [coords, setCoords] = useState<Record<HotspotId, { x: number; y: number }>>({
    canopy: { x: 42, y: 30 },
    moisture: { x: 35, y: 74 },
    lighting: { x: 66, y: 28 },
    climate: { x: 78, y: 68 },
  });

  const growLightRef = useRef(growLight);
  growLightRef.current = growLight;
  const pauseOrbitRef = useRef(false);
  pauseOrbitRef.current = Boolean(activeSpot);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      setWebglReady(false);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      36,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      50,
    );
    camera.position.set(4.1, 2.55, 4.75);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.minPolarAngle = Math.PI * 0.18;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.target.set(0, 0.35, 0);
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.55;

    // --- Studio + Botanical Lighting ---
    const hemi = new THREE.HemisphereLight(0xd9ead3, 0x161d17, 1.35);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.3);
    keyLight.position.set(4.5, 6.5, 4.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc6ff00, 1.05);
    rimLight.position.set(-5, 3.2, -4);
    scene.add(rimLight);

    const interiorGrowLight = new THREE.PointLight(0xdfffa8, 3.4, 6.5, 1.6);
    interiorGrowLight.position.set(0, 1.25, 0);
    scene.add(interiorGrowLight);

    // --- Greenhouse Root Group ---
    const root = new THREE.Group();
    scene.add(root);

    const W = 2.6; // width along X
    const D = 1.85; // depth along Z
    const wallH = 1.18;
    const ridgeH = 1.92;
    const baseY = -0.58;

    // 1. Sculpted Slate Plinth Base
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x1d231e,
      roughness: 0.42,
      metalness: 0.55,
    });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.36, 0.24, D + 0.36), plinthMat);
    plinth.position.y = baseY - 0.12;
    plinth.receiveShadow = true;
    root.add(plinth);

    const subPlinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.44, 0.08, D + 0.44), plinthMat);
    subPlinth.position.y = baseY - 0.28;
    root.add(subPlinth);

    // Warm LED Glow Perimeter Strip
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xf4ff9c,
      emissive: new THREE.Color(0xc6ff00),
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });
    const ledRing = new THREE.Mesh(new THREE.BoxGeometry(W + 0.39, 0.032, D + 0.39), ledMat);
    ledRing.position.y = baseY - 0.21;
    root.add(ledRing);

    // 2. Interior Soil & Moss Terrain
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x261f18, roughness: 0.95 });
    const soilBed = new THREE.Mesh(new THREE.BoxGeometry(W + 0.18, 0.12, D + 0.18), soilMat);
    soilBed.position.y = baseY + 0.02;
    soilBed.receiveShadow = true;
    root.add(soilBed);

    const mossMat = new THREE.MeshStandardMaterial({ color: 0x5c8c32, roughness: 0.9 });
    const mossSpots: Array<[number, number, number, number]> = [
      [-0.78, baseY + 0.09, 0.56, 0.32],
      [-0.4, baseY + 0.08, 0.62, 0.24],
      [0.62, baseY + 0.08, 0.48, 0.28],
      [-0.95, baseY + 0.08, -0.35, 0.26],
      [0.2, baseY + 0.08, -0.42, 0.3],
    ];
    for (const [mx, my, mz, ms] of mossSpots) {
      const mound = new THREE.Mesh(new THREE.SphereGeometry(ms, 16, 12), mossMat);
      mound.scale.set(1.4, 0.34, 1.15);
      mound.position.set(mx, my, mz);
      root.add(mound);
    }

    // River Stones / Rocks inside & on terrace edge
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x72786e, roughness: 0.88 });
    const rocks: Array<[number, number, number, number]> = [
      [-0.86, baseY + 0.14, 0.64, 0.16],
      [-0.58, baseY + 0.12, 0.72, 0.11],
      [0.32, baseY + 0.14, 0.58, 0.14],
      [-1.12, baseY + 0.11, 0.42, 0.12],
      [0.98, baseY + 0.12, -0.45, 0.13],
    ];
    for (const [rx, ry, rz, rs] of rocks) {
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 1), rockMat);
      stone.scale.set(1.25, 0.68, 1.0);
      stone.rotation.set(rx, rz, 0.3);
      stone.position.set(rx, ry, rz);
      stone.castShadow = true;
      root.add(stone);
    }

    // 3. Foliage Plants Inside Greenhouse
    const lushGreenMat = new THREE.MeshStandardMaterial({
      color: 0x3b7a2c,
      roughness: 0.48,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const brightLeafMat = new THREE.MeshStandardMaterial({
      color: 0x67a83c,
      roughness: 0.42,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const limeTipMat = new THREE.MeshStandardMaterial({
      color: 0x8fd14f,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });

    const heroLeafGeo = createLeafGeometry(0.95, 0.48, 0.28);
    const frondGeo = createLeafGeometry(0.62, 0.22, 0.2);

    // Centerpiece Monstera Canopy Cluster
    const centerPlant = new THREE.Group();
    centerPlant.position.set(-0.08, baseY + 0.08, -0.05);
    for (let i = 0; i < 11; i++) {
      const angle = (i / 11) * Math.PI * 2 + (i % 2) * 0.22;
      const leaf = new THREE.Mesh(heroLeafGeo, i % 3 === 0 ? brightLeafMat : lushGreenMat);
      const tiltOut = 0.42 + (i % 3) * 0.22;
      leaf.rotation.order = "YXZ";
      leaf.rotation.y = angle;
      leaf.rotation.x = tiltOut;
      leaf.scale.setScalar(0.78 + (i % 3) * 0.16);
      leaf.castShadow = true;
      centerPlant.add(leaf);
    }
    root.add(centerPlant);

    // Left Front Fern & Corner Accent Plant
    const clusters: Array<[number, number, number, number, number]> = [
      [-0.78, baseY + 0.08, 0.12, 10, 0.72],
      [0.72, baseY + 0.08, 0.05, 9, 0.78],
      [-0.52, baseY + 0.08, -0.48, 8, 0.85],
      [0.52, baseY + 0.08, -0.42, 8, 0.68],
      [-1.18, baseY + 0.08, 0.68, 7, 0.56],
    ];
    for (const [cx, cy, cz, count, sc] of clusters) {
      const g = new THREE.Group();
      g.position.set(cx, cy, cz);
      for (let i = 0; i < count; i++) {
        const frond = new THREE.Mesh(frondGeo, i % 2 === 0 ? brightLeafMat : lushGreenMat);
        frond.rotation.order = "YXZ";
        frond.rotation.y = (i / count) * Math.PI * 2;
        frond.rotation.x = 0.55 + (i % 3) * 0.18;
        frond.scale.setScalar(sc);
        g.add(frond);
      }
      root.add(g);
    }

    // 4. Glasshouse Structural Metal Frame + Frosted Glass Panes
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1e2420,
      roughness: 0.35,
      metalness: 0.75,
    });

    const addBeam = (p1: THREE.Vector3, p2: THREE.Vector3, radius = 0.026) => {
      const dir = new THREE.Vector3().subVectors(p2, p1);
      const len = dir.length();
      const beam = new THREE.Mesh(new THREE.BoxGeometry(radius, len, radius), frameMat);
      beam.position.copy(p1).addScaledVector(dir, 0.5);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      beam.castShadow = true;
      root.add(beam);
    };

    const hx = W / 2;
    const hz = D / 2;
    const y0 = baseY + 0.02;
    const yWall = y0 + wallH;
    const yRidge = y0 + ridgeH;

    // Corner vertical columns + mid mullions along X walls
    const xCols = [-hx, -hx * 0.33, hx * 0.33, hx];
    for (const cx of xCols) {
      addBeam(new THREE.Vector3(cx, y0, hz), new THREE.Vector3(cx, yWall, hz));
      addBeam(new THREE.Vector3(cx, y0, -hz), new THREE.Vector3(cx, yWall, -hz));
      // Roof rafters from front & back eave up to ridge
      addBeam(new THREE.Vector3(cx, yWall, hz), new THREE.Vector3(cx, yRidge, 0));
      addBeam(new THREE.Vector3(cx, yWall, -hz), new THREE.Vector3(cx, yRidge, 0));
    }

    // End-wall center gable posts & side eaves
    addBeam(new THREE.Vector3(-hx, y0, 0), new THREE.Vector3(-hx, yRidge, 0));
    addBeam(new THREE.Vector3(hx, y0, 0), new THREE.Vector3(hx, yRidge, 0));
    addBeam(new THREE.Vector3(-hx, yWall, hz), new THREE.Vector3(hx, yWall, hz));
    addBeam(new THREE.Vector3(-hx, yWall, -hz), new THREE.Vector3(hx, yWall, -hz));
    addBeam(new THREE.Vector3(-hx, yRidge, 0), new THREE.Vector3(hx, yRidge, 0));
    addBeam(new THREE.Vector3(-hx, yWall, -hz), new THREE.Vector3(-hx, yWall, hz));
    addBeam(new THREE.Vector3(hx, yWall, -hz), new THREE.Vector3(hx, yWall, hz));

    // Interior Grow Light LED Bar under ridge
    const growBarMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xd7ff75),
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    const growBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, W - 0.25, 12), growBarMat);
    growBar.rotation.z = Math.PI / 2;
    growBar.position.set(0, yRidge - 0.08, 0);
    root.add(growBar);

    // Translucent Glass Panes
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdff0e2,
      transparent: true,
      opacity: 0.18,
      roughness: 0.1,
      metalness: 0.08,
      reflectivity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(W, wallH), glassMat);
    frontWall.position.set(0, y0 + wallH / 2, hz);
    root.add(frontWall);

    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(W, wallH), glassMat);
    backWall.position.set(0, y0 + wallH / 2, -hz);
    root.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(D, wallH), glassMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-hx, y0 + wallH / 2, 0);
    root.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(D, wallH), glassMat);
    rightWall.rotation.y = Math.PI / 2;
    rightWall.position.set(hx, y0 + wallH / 2, 0);
    root.add(rightWall);

    const roofRise = ridgeH - wallH;
    const roofRun = hz;
    const slopeLen = Math.hypot(roofRise, roofRun);
    const slopeAngle = Math.atan2(roofRise, roofRun);

    const frontRoof = new THREE.Mesh(new THREE.PlaneGeometry(W, slopeLen), glassMat);
    frontRoof.position.set(0, yWall + roofRise / 2, hz / 2);
    frontRoof.rotation.x = -(Math.PI / 2 - slopeAngle);
    root.add(frontRoof);

    const backRoof = new THREE.Mesh(new THREE.PlaneGeometry(W, slopeLen), glassMat);
    backRoof.position.set(0, yWall + roofRise / 2, -hz / 2);
    backRoof.rotation.x = Math.PI / 2 - slopeAngle;
    root.add(backRoof);

    // 5. Trailing Vines Draped Over the Roof Ridge
    const vineLeafGeo = new THREE.SphereGeometry(0.052, 8, 8);
    const vineGroup = new THREE.Group();
    for (let i = 0; i < 65; i++) {
      const t = i / 65;
      const vx = -hx * 0.72 + Math.sin(t * Math.PI * 5) * 0.95 + (i % 7) * 0.08;
      const drop = Math.max(0, (i % 9) * 0.09);
      const sideSign = i % 2 === 0 ? 1 : -1;
      const vy = yRidge + 0.04 - drop * 0.55;
      const vz = sideSign * drop * 0.65;
      const leaf = new THREE.Mesh(vineLeafGeo, i % 3 === 0 ? limeTipMat : brightLeafMat);
      leaf.scale.set(1.2, 0.35, 0.9);
      leaf.rotation.set(i * 0.5, i * 0.8, 0.4);
      leaf.position.set(vx, vy, vz);
      vineGroup.add(leaf);
    }
    root.add(vineGroup);

    // 6. Floating Botanical Glow Particles
    const particleCount = 36;
    const pPos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * W * 1.1;
      pPos[i * 3 + 1] = baseY + 0.25 + Math.random() * 1.9;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * D * 1.1;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xc6ff00,
      size: 0.045,
      transparent: true,
      opacity: 0.7,
    });
    const particles = new THREE.Points(pGeo, pMat);
    root.add(particles);

    // --- Animation + 3D Hotspot Projection Loop ---
    let frameId = 0;
    const proj = new THREE.Vector3();
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = window.requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      controls.autoRotate = !pauseOrbitRef.current;
      controls.update();

      // Gentle breathing float on root + particles
      root.position.y = Math.sin(elapsed * 1.1) * 0.035;
      particles.rotation.y = elapsed * 0.08;

      // Smoothly transition Grow LED intensity
      const targetLight = growLightRef.current ? 3.5 : 0.35;
      interiorGrowLight.intensity += (targetLight - interiorGrowLight.intensity) * 0.1;
      ledMat.emissiveIntensity += ((growLightRef.current ? 1.7 : 0.25) - ledMat.emissiveIntensity) * 0.1;
      growBarMat.emissiveIntensity += ((growLightRef.current ? 2.4 : 0.2) - growBarMat.emissiveIntensity) * 0.1;

      renderer.render(scene, camera);

      // Project 3D anchor positions to % screen coordinates
      const next: Partial<Record<HotspotId, { x: number; y: number }>> = {};
      (Object.keys(ANCHOR_3D) as HotspotId[]).forEach((id) => {
        const [ax, ay, az] = ANCHOR_3D[id];
        proj.set(ax, ay + root.position.y, az);
        proj.project(camera);
        next[id] = {
          x: Math.max(8, Math.min(92, (proj.x * 0.5 + 0.5) * 100)),
          y: Math.max(10, Math.min(90, (-proj.y * 0.5 + 0.5) * 100)),
        };
      });
      setCoords(next as Record<HotspotId, { x: number; y: number }>);
    };

    animate();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", onResize);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (!webglReady) {
    return (
      <div onClick={onToggleGrowLight} className="relative flex w-full cursor-pointer items-center justify-center">
        <img
          src={heroGreenhousePng}
          alt="Interactive 3D glass botanical greenhouse"
          className="animate-float-slow mx-auto h-auto w-full max-w-[740px] object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className="relative h-[400px] w-full select-none sm:h-[460px] lg:h-[520px]"
      onDoubleClick={onToggleGrowLight}
    >
      {/* Subtle rotating hint pill top-right of 3D stage */}
      <div className="glass-pill pointer-events-none absolute right-2 top-2 z-10 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-medium text-white/75">
        <span className="size-1.5 rounded-full bg-lime" />
        3D Interactive · Drag to rotate
      </div>

      {/* Three.js Canvas Mount */}
      <div
        ref={mountRef}
        className="size-full cursor-grab active:cursor-grabbing"
        title="Drag to rotate 360° · Hover or click nodes to inspect · Double-click for grow light"
      />

      {/* Projected 3D-Anchored Telemetry Nodes */}
      {hotspots.map((spot) => {
        const pt = coords[spot.id];
        const isActive = activeSpot === spot.id;
        return (
          <div
            key={spot.id}
            style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
            className="absolute z-20 -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-75 ease-linear"
          >
            <button
              type="button"
              onMouseEnter={() => onHoverSpot(spot.id)}
              onMouseLeave={onLeaveSpot}
              onFocus={() => onHoverSpot(spot.id)}
              onBlur={onLeaveSpot}
              onClick={(e) => {
                e.stopPropagation();
                onPinSpot(spot.id);
              }}
              aria-label={`${spot.label}: ${spot.metric}`}
              className={`group relative flex size-7 items-center justify-center rounded-full border transition-all duration-200 ${
                isActive
                  ? "scale-125 border-lime bg-lime text-lime-foreground shadow-lime"
                  : "border-white/55 bg-ink/85 text-lime backdrop-blur-md hover:scale-115 hover:border-lime"
              }`}
            >
              {!isActive && (
                <span className="pointer-events-none absolute inset-0 animate-ping rounded-full bg-lime/30 opacity-60" />
              )}
              <span className="size-2.5 rounded-full bg-current" />
            </button>

            <span
              className={`pointer-events-none absolute left-1/2 top-full mt-1.5 -translate-x-1/2 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-medium backdrop-blur-md transition-opacity duration-150 ${
                isActive
                  ? "border-lime/50 bg-ink/95 text-lime opacity-100"
                  : "border-white/10 bg-ink/70 text-white/75 opacity-85"
              }`}
            >
              {spot.label.split(" ")[0]}
            </span>
          </div>
        );
      })}
    </div>
  );
}
