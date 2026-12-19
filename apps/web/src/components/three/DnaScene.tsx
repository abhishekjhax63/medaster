'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export interface DnaSceneProps {
  /** Live scroll progress (0 → 1) for this scene, written by the backdrop. */
  progressRef: React.MutableRefObject<number>;
  /** Light fog for ivory sections, dark fog for cinematic ones. */
  theme?: 'light' | 'dark';
  /** Fewer nodes + no particles on small / low-power devices. */
  lite?: boolean;
  /** Reduced-motion: render a still frame instead of continuous motion. */
  still?: boolean;
}

const COUNT = 48;
const LITE_COUNT = 34;

// --- Real B-DNA geometry constants (scaled to scene units) ------------------
/** Helix radius (DNA is ~1 nm). */
const RADIUS = 1.15;
/** Axial rise per base pair (real B-DNA ≈ 0.34 nm). */
const RISE = 0.35;
/** Base pairs per full turn for B-DNA (≈ 10.5). Gives major/minor grooves. */
const BP_PER_TURN = 10.5;
/** Angular offset between the two backbones — creates the major/minor grooves. */
const STRAND_OFFSET = THREE.MathUtils.degToRad(150);

type Base = 'A' | 'T' | 'G' | 'C';

// --- Pearl / glass palette (muted, no saturated hues) ------------------------
/** Strand A — cool pearl / silver. */
const STRAND_A = '#E9ECF2';
/** Strand B — subtle champagne. */
const STRAND_B = '#DCC79A';

/**
 * Nucleotide tints — a small, muted set. Each base keeps a faint identity while
 * staying in the pearl/silver/champagne/sapphire family.
 */
const NODE_HEX: Record<Base, string> = {
  A: '#F2F4F8', // pearl white
  T: '#D9DEE7', // soft silver
  G: '#E4D3A8', // pale champagne
  C: '#B9CBE3', // faint sapphire
};

/** Base-pair rungs — the two halves stay subtly distinguishable. */
const RUNG_HEX: [string, string] = ['#E4D3A8', '#D9CDA0'];

/** Watson–Crick complement so every pair is chemically plausible. */
function complement(base: Base): Base {
  switch (base) {
    case 'A':
      return 'T';
    case 'T':
      return 'A';
    case 'G':
      return 'C';
    default:
      return 'G';
  }
}

/** A fixed, varied sequence so the molecule is stable across renders. */
const SEQUENCE = 'GATTACAGGCATCGGATCGATTACGCGTAGCTAGGCTAATCGGATCAGCTAGCATCGA'.split(
  '',
) as Base[];

interface StrandBuild {
  a: THREE.Vector3[];
  b: THREE.Vector3[];
  bases: Base[];
}

/**
 * A realistic B-DNA double helix rendered as translucent, pearl/glass-like
 * molecular matter.
 *
 * - Two antiparallel sugar–phosphate backbones modelled as smooth tubes wound
 *   around a common axis, right-handed, ~10.5 base pairs per turn.
 * - The backbones are offset by 150° so the major and minor grooves appear.
 * - Base pairs sit flat between the backbones, each half coloured by its own
 *   nucleotide, with 2 hydrogen bonds for A–T and 3 for G–C.
 *
 * Everything is instanced so it stays cheap even with many nodes.
 */
function Helix({
  count,
  still,
  progressRef,
}: {
  count: number;
  still: boolean;
  progressRef: React.MutableRefObject<number>;
}) {
  const group = useRef<THREE.Group>(null);
  const nodesA = useRef<THREE.InstancedMesh>(null);
  const nodesB = useRef<THREE.InstancedMesh>(null);
  const rungsA = useRef<THREE.InstancedMesh>(null);
  const rungsB = useRef<THREE.InstancedMesh>(null);
  const bonds = useRef<THREE.InstancedMesh>(null);

  const { a, b, bases } = useMemo<StrandBuild>(() => {
    const aPts: THREE.Vector3[] = [];
    const bPts: THREE.Vector3[] = [];
    const baseList: Base[] = [];
    for (let i = 0; i < count; i++) {
      const y = (i - (count - 1) / 2) * RISE;
      const angle = (i / BP_PER_TURN) * Math.PI * 2;
      aPts.push(new THREE.Vector3(Math.cos(angle) * RADIUS, y, Math.sin(angle) * RADIUS));
      bPts.push(
        new THREE.Vector3(
          Math.cos(angle + STRAND_OFFSET) * RADIUS,
          y,
          Math.sin(angle + STRAND_OFFSET) * RADIUS,
        ),
      );
      baseList.push(SEQUENCE[i % SEQUENCE.length]);
    }
    return { a: aPts, b: bPts, bases: baseList };
  }, [count]);

  // Smooth continuous backbones — a tube swept along the helix curve so there
  // are no gaps between nucleotides.
  const tubeA = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(a, false, 'catmullrom', 0.5);
    return new THREE.TubeGeometry(curve, count * 8, 0.085, 16, false);
  }, [a, count]);
  const tubeB = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(b, false, 'catmullrom', 0.5);
    return new THREE.TubeGeometry(curve, count * 8, 0.085, 16, false);
  }, [b, count]);

  useEffect(
    () => () => {
      tubeA.dispose();
      tubeB.dispose();
    },
    [tubeA, tubeB],
  );

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3();
    const mid = new THREE.Vector3();
    const rungDir = new THREE.Vector3();
    const nodeA = new THREE.Color();
    const nodeB = new THREE.Color();
    const rungColorA = new THREE.Color(RUNG_HEX[0]);
    const rungColorB = new THREE.Color(RUNG_HEX[1]);

    for (let i = 0; i < count; i++) {
      const base = bases[i];
      nodeA.set(NODE_HEX[base]);
      nodeB.set(NODE_HEX[complement(base)]);

      // Nucleotide spheres — one per strand, tinted per base.
      dummy.position.copy(a[i]);
      dummy.quaternion.identity();
      dummy.scale.setScalar(0.15);
      dummy.updateMatrix();
      nodesA.current?.setMatrixAt(i, dummy.matrix);
      nodesA.current?.setColorAt(i, nodeA);

      dummy.position.copy(b[i]);
      dummy.updateMatrix();
      nodesB.current?.setMatrixAt(i, dummy.matrix);
      nodesB.current?.setColorAt(i, nodeB);

      // Base-pair rung — split into two halves meeting at the axis. The halves
      // stay subtly distinguishable with pale champagne vs pale straw.
      mid.copy(a[i]).add(b[i]).multiplyScalar(0.5);

      dir.copy(mid).sub(a[i]);
      const halfLen = dir.length();
      dummy.position.copy(a[i]).add(mid).multiplyScalar(0.5);
      dummy.quaternion.setFromUnitVectors(up, dir.normalize());
      dummy.scale.set(0.05, halfLen, 0.05);
      dummy.updateMatrix();
      rungsA.current?.setMatrixAt(i, dummy.matrix);
      rungsA.current?.setColorAt(i, rungColorA);

      dir.copy(b[i]).sub(mid);
      dummy.position.copy(mid).add(b[i]).multiplyScalar(0.5);
      dummy.quaternion.setFromUnitVectors(up, dir.normalize());
      dummy.scale.set(0.05, halfLen, 0.05);
      dummy.updateMatrix();
      rungsB.current?.setMatrixAt(i, dummy.matrix);
      rungsB.current?.setColorAt(i, rungColorB);

      // Hydrogen bonds — 2 for A–T, 3 for G–C — beads clustered at the centre.
      rungDir.copy(b[i]).sub(a[i]).normalize();
      const hCount = base === 'G' || base === 'C' ? 3 : 2;
      for (let h = 0; h < 3; h++) {
        const idx = i * 3 + h;
        if (h < hCount) {
          const off = (h - (hCount - 1) / 2) * 0.08;
          dummy.position.copy(mid).addScaledVector(rungDir, off);
          dummy.quaternion.identity();
          dummy.scale.setScalar(0.034);
        } else {
          dummy.position.set(0, 0, 0);
          dummy.quaternion.identity();
          dummy.scale.setScalar(0);
        }
        dummy.updateMatrix();
        bonds.current?.setMatrixAt(idx, dummy.matrix);
      }
    }

    for (const m of [nodesA.current, nodesB.current, rungsA.current, rungsB.current, bonds.current]) {
      if (!m) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }, [a, b, bases, count]);

  const smooth = useRef(0);
  const { camera } = useThree();

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const target = THREE.MathUtils.clamp(progressRef.current, 0, 1);
    // Smooth, continuous interpolation — never jumpy.
    smooth.current += (target - smooth.current) * Math.min(1, delta * 2.6);
    const p = smooth.current;

    if (group.current) {
      // Spin about the molecule's own long axis, plus scroll-linked rotation.
      group.current.rotation.y = (still ? 0.6 : t * 0.22) + p * Math.PI * 1.2;
      group.current.rotation.x = (still ? 0 : Math.sin(t * 0.1) * 0.06) + p * 0.16;
      group.current.position.y = (p - 0.5) * 2.2;
    }

    // Camera drifts through the molecule as the user scrolls.
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.z = 12.6 - p * 2.6;
    cam.position.y = 0.4 - p * 1.5;
    cam.position.x = Math.sin(p * Math.PI) * 1.0;
    cam.lookAt(0, 0, 0);
  });

  return (
    <group rotation={[0, 0, -0.16]}>
      <group ref={group}>
        {/* Sugar-phosphate backbones — translucent pearl / champagne glass. */}
        <mesh geometry={tubeA} frustumCulled={false}>
          <meshPhysicalMaterial
            color={STRAND_A}
            metalness={0}
            roughness={0.12}
            transmission={0.92}
            thickness={1.1}
            ior={1.47}
            clearcoat={1}
            clearcoatRoughness={0.08}
            attenuationColor={STRAND_A}
            attenuationDistance={4.5}
            envMapIntensity={1.15}
          />
        </mesh>
        <mesh geometry={tubeB} frustumCulled={false}>
          <meshPhysicalMaterial
            color={STRAND_B}
            metalness={0}
            roughness={0.16}
            transmission={0.9}
            thickness={1.1}
            ior={1.45}
            clearcoat={1}
            clearcoatRoughness={0.1}
            attenuationColor={STRAND_B}
            attenuationDistance={4}
            envMapIntensity={1.1}
          />
        </mesh>

        {/* Nucleotides — translucent pearl-glass spheres; tint from the per-instance colour. */}
        <instancedMesh ref={nodesA} args={[undefined, undefined, count]} frustumCulled={false}>
          <sphereGeometry args={[1, 24, 24]} />
          <meshPhysicalMaterial
            color="#ffffff"
            metalness={0}
            roughness={0.09}
            transmission={0.95}
            thickness={0.7}
            ior={1.48}
            clearcoat={1}
            clearcoatRoughness={0.08}
            sheen={0.5}
            sheenRoughness={0.4}
            sheenColor="#F4F7FF"
            envMapIntensity={1.05}
          />
        </instancedMesh>
        <instancedMesh ref={nodesB} args={[undefined, undefined, count]} frustumCulled={false}>
          <sphereGeometry args={[1, 24, 24]} />
          <meshPhysicalMaterial
            color="#ffffff"
            metalness={0}
            roughness={0.1}
            transmission={0.94}
            thickness={0.7}
            ior={1.46}
            clearcoat={1}
            clearcoatRoughness={0.1}
            sheen={0.55}
            sheenRoughness={0.4}
            sheenColor="#FFF6E4"
            envMapIntensity={1.05}
          />
        </instancedMesh>

        {/* Base-pair rungs — semi-translucent pale rods (champagne / straw). */}
        <instancedMesh ref={rungsA} args={[undefined, undefined, count]} frustumCulled={false}>
          <cylinderGeometry args={[1, 1, 1, 8]} />
          <meshPhysicalMaterial
            color="#ffffff"
            metalness={0}
            roughness={0.32}
            transmission={0.42}
            thickness={0.5}
            ior={1.4}
            clearcoat={0.6}
            clearcoatRoughness={0.2}
            envMapIntensity={0.8}
          />
        </instancedMesh>
        <instancedMesh ref={rungsB} args={[undefined, undefined, count]} frustumCulled={false}>
          <cylinderGeometry args={[1, 1, 1, 8]} />
          <meshPhysicalMaterial
            color="#ffffff"
            metalness={0}
            roughness={0.34}
            transmission={0.42}
            thickness={0.5}
            ior={1.4}
            clearcoat={0.55}
            clearcoatRoughness={0.22}
            envMapIntensity={0.8}
          />
        </instancedMesh>

        {/* Hydrogen bonds — faint warm-white beads between the paired bases. */}
        <instancedMesh ref={bonds} args={[undefined, undefined, count * 3]} frustumCulled={false}>
          <sphereGeometry args={[1, 10, 10]} />
          <meshBasicMaterial color="#FBF6EA" transparent opacity={0.5} depthWrite={false} />
        </instancedMesh>
      </group>
    </group>
  );
}

/**
 * Builds a small procedural studio environment map at runtime (no assets, no
 * extra deps). A soft equirectangular gradient — bright top light, mid horizon,
 * darker floor, with a warm champagne patch and a cool blue patch — is run
 * through `THREE.PMREMGenerator` and assigned as the scene environment so the
 * glass materials refract and reflect. Disposed on unmount.
 */
function StudioEnvironment({ theme }: { theme: 'light' | 'dark' }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    const w = 1024;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Vertical studio gradient: bright top light → cool horizon → darker floor.
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#ffffff');
    sky.addColorStop(0.42, '#eef1f6');
    sky.addColorStop(0.52, '#cdd6e2');
    sky.addColorStop(1, theme === 'dark' ? '#2b3038' : '#6b7078');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Warm champagne patch (upper-left) — soft key reflection.
    const warm = ctx.createRadialGradient(w * 0.28, h * 0.3, 0, w * 0.28, h * 0.3, w * 0.36);
    warm.addColorStop(0, 'rgba(242, 222, 170, 0.9)');
    warm.addColorStop(1, 'rgba(242, 222, 170, 0)');
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, w, h);

    // Cool sapphire patch (right) — soft rim reflection.
    const cool = ctx.createRadialGradient(w * 0.8, h * 0.4, 0, w * 0.8, h * 0.4, w * 0.38);
    cool.addColorStop(0, 'rgba(150, 190, 235, 0.72)');
    cool.addColorStop(1, 'rgba(150, 190, 235, 0)');
    ctx.fillStyle = cool;
    ctx.fillRect(0, 0, w, h);

    const texture = new THREE.CanvasTexture(canvas);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;

    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();
    const renderTarget = pmrem.fromEquirectangular(texture);
    scene.environment = renderTarget.texture;

    texture.dispose();
    pmrem.dispose();
    invalidate();

    return () => {
      scene.environment = null;
      renderTarget.dispose();
      invalidate();
    };
  }, [gl, scene, invalidate, theme]);

  return null;
}

/** Fine, low-opacity drifting molecular dust for depth. */
function Particles({ theme, count }: { theme: 'light' | 'dark'; count: number }) {
  const ref = useRef<THREE.Points>(null);

  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 22;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 22;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return g;
  }, [count]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.02;
  });

  return (
    <points ref={ref} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        size={0.04}
        color={theme === 'dark' ? '#EAE6DA' : '#9AA0AA'}
        transparent
        opacity={theme === 'dark' ? 0.42 : 0.22}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}

export default function DnaScene({
  progressRef,
  theme = 'light',
  lite = false,
  still = false,
}: DnaSceneProps) {
  const count = lite ? LITE_COUNT : COUNT;

  return (
    <Canvas
      dpr={lite ? [1, 1.3] : [1, 1.7]}
      camera={{ position: [0, 0.5, 12.6], fov: 40 }}
      gl={{ antialias: !lite, alpha: true, powerPreference: 'high-performance' }}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      frameloop={still ? 'demand' : 'always'}
    >
      <fog attach="fog" args={[theme === 'dark' ? '#07131F' : '#F1EEFF', 11, 24]} />
      <StudioEnvironment theme={theme} />

      {/* Cinematic studio lighting — soft key + cool fill + rim, no colour cast. */}
      <ambientLight intensity={theme === 'dark' ? 0.35 : 0.55} />
      <hemisphereLight
        intensity={theme === 'dark' ? 0.45 : 0.6}
        color="#FFFFFF"
        groundColor={theme === 'dark' ? '#0B2233' : '#EFE6D2'}
      />
      <directionalLight
        position={[7, 9, 6]}
        intensity={theme === 'dark' ? 1.6 : 2}
        color="#FFF6E8"
      />
      <directionalLight
        position={[-6, 2, 5]}
        intensity={theme === 'dark' ? 0.5 : 0.7}
        color="#DCE8F5"
      />
      <directionalLight
        position={[-2, 4, -8]}
        intensity={theme === 'dark' ? 1.2 : 1.4}
        color="#EAF1FF"
      />
      <pointLight
        position={[-6, 5, 4]}
        intensity={theme === 'dark' ? 12 : 6}
        color="#F2E2BB"
        distance={34}
        decay={2}
      />

      <Helix count={count} still={still} progressRef={progressRef} />
      {!lite && <Particles theme={theme} count={140} />}
    </Canvas>
  );
}
