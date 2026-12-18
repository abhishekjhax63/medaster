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

/** The four nucleobases, each with its own hue (A/T/G/C). */
const BASE_HEX: Record<Base, string> = {
  A: '#F4689A', // adenine — rose
  T: '#4FC3F7', // thymine — sky
  G: '#34D399', // guanine — emerald
  C: '#FBBF24', // cytosine — amber
};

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
 * A realistic B-DNA double helix.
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
    const colorA = new THREE.Color();
    const colorB = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const base = bases[i];
      colorA.set(BASE_HEX[base]);
      colorB.set(BASE_HEX[complement(base)]);

      // Nucleotide spheres — one per strand, tinted per base.
      dummy.position.copy(a[i]);
      dummy.quaternion.identity();
      dummy.scale.setScalar(0.15);
      dummy.updateMatrix();
      nodesA.current?.setMatrixAt(i, dummy.matrix);
      nodesA.current?.setColorAt(i, colorA);

      dummy.position.copy(b[i]);
      dummy.updateMatrix();
      nodesB.current?.setMatrixAt(i, dummy.matrix);
      nodesB.current?.setColorAt(i, colorB);

      // Base-pair rung — split into two halves meeting at the axis, each
      // tinted by its own base so an A–T / G–C pair reads as two nucleotides.
      mid.copy(a[i]).add(b[i]).multiplyScalar(0.5);

      dir.copy(mid).sub(a[i]);
      const halfLen = dir.length();
      dummy.position.copy(a[i]).add(mid).multiplyScalar(0.5);
      dummy.quaternion.setFromUnitVectors(up, dir.normalize());
      dummy.scale.set(0.05, halfLen, 0.05);
      dummy.updateMatrix();
      rungsA.current?.setMatrixAt(i, dummy.matrix);
      rungsA.current?.setColorAt(i, colorA);

      dir.copy(b[i]).sub(mid);
      dummy.position.copy(mid).add(b[i]).multiplyScalar(0.5);
      dummy.quaternion.setFromUnitVectors(up, dir.normalize());
      dummy.scale.set(0.05, halfLen, 0.05);
      dummy.updateMatrix();
      rungsB.current?.setMatrixAt(i, dummy.matrix);
      rungsB.current?.setColorAt(i, colorB);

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
        {/* Sugar-phosphate backbones — smooth glossy tubes. */}
        <mesh geometry={tubeA} frustumCulled={false}>
          <meshPhysicalMaterial
            color="#E7D296"
            emissive="#A9822F"
            emissiveIntensity={0.35}
            metalness={0.55}
            roughness={0.22}
            clearcoat={1}
            clearcoatRoughness={0.15}
          />
        </mesh>
        <mesh geometry={tubeB} frustumCulled={false}>
          <meshPhysicalMaterial
            color="#A491DE"
            emissive="#5B4B9E"
            emissiveIntensity={0.35}
            metalness={0.45}
            roughness={0.24}
            clearcoat={1}
            clearcoatRoughness={0.18}
          />
        </mesh>

        {/* Nucleotides — glossy, wax-like spheres; colour from the per-instance tint. */}
        <instancedMesh ref={nodesA} args={[undefined, undefined, count]} frustumCulled={false}>
          <sphereGeometry args={[1, 24, 24]} />
          <meshPhysicalMaterial
            color="#ffffff"
            emissive="#2A2F4A"
            emissiveIntensity={0.25}
            metalness={0.1}
            roughness={0.2}
            clearcoat={1}
            clearcoatRoughness={0.1}
            sheen={0.6}
            sheenColor="#ffffff"
          />
        </instancedMesh>
        <instancedMesh ref={nodesB} args={[undefined, undefined, count]} frustumCulled={false}>
          <sphereGeometry args={[1, 24, 24]} />
          <meshPhysicalMaterial
            color="#ffffff"
            emissive="#2A2F4A"
            emissiveIntensity={0.25}
            metalness={0.1}
            roughness={0.2}
            clearcoat={1}
            clearcoatRoughness={0.1}
            sheen={0.6}
            sheenColor="#ffffff"
          />
        </instancedMesh>

        {/* Base-pair rungs — two halves coloured by each base of the pair. */}
        <instancedMesh ref={rungsA} args={[undefined, undefined, count]} frustumCulled={false}>
          <cylinderGeometry args={[1, 1, 1, 8]} />
          <meshPhysicalMaterial
            color="#ffffff"
            emissive="#1A1A28"
            emissiveIntensity={0.28}
            metalness={0.1}
            roughness={0.32}
            clearcoat={0.6}
          />
        </instancedMesh>
        <instancedMesh ref={rungsB} args={[undefined, undefined, count]} frustumCulled={false}>
          <cylinderGeometry args={[1, 1, 1, 8]} />
          <meshPhysicalMaterial
            color="#ffffff"
            emissive="#1A1A28"
            emissiveIntensity={0.28}
            metalness={0.1}
            roughness={0.32}
            clearcoat={0.6}
          />
        </instancedMesh>

        {/* Hydrogen bonds — bright beads between the paired bases. */}
        <instancedMesh ref={bonds} args={[undefined, undefined, count * 3]} frustumCulled={false}>
          <sphereGeometry args={[1, 10, 10]} />
          <meshBasicMaterial color="#FFFFFF" transparent opacity={0.9} />
        </instancedMesh>
      </group>
    </group>
  );
}

/** Slow-drifting molecular particles for depth. */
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
        size={0.075}
        color={theme === 'dark' ? '#F2DEA6' : '#B49A5A'}
        transparent
        opacity={theme === 'dark' ? 0.7 : 0.35}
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
      <hemisphereLight
        intensity={theme === 'dark' ? 0.5 : 0.85}
        color="#FFFFFF"
        groundColor={theme === 'dark' ? '#0B2233' : '#F3E9D2'}
      />
      <ambientLight intensity={theme === 'dark' ? 0.4 : 0.7} />
      <directionalLight position={[6, 8, 6]} intensity={theme === 'dark' ? 1.1 : 1.5} />
      <directionalLight position={[-5, -3, -6]} intensity={theme === 'dark' ? 0.4 : 0.6} color="#CFE8FF" />
      <pointLight position={[-7, 3, 5]} intensity={26} color="#E4CE8F" distance={26} />
      <pointLight position={[7, -4, 4]} intensity={20} color="#9C8AD8" distance={26} />
      <pointLight position={[0, 5, -6]} intensity={16} color="#7FD0FF" distance={30} />

      <Helix count={count} still={still} progressRef={progressRef} />
      {!lite && <Particles theme={theme} count={140} />}
    </Canvas>
  );
}
