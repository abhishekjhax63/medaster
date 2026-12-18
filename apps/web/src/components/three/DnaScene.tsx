'use client';

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

export interface DnaSceneProps {
  /** Live scroll progress (0 → 1) for this scene, written by the backdrop. */
  progressRef: React.MutableRefObject<number>;
  /** Pastel-friendly light fog for light sections, dark fog for cinematic ones. */
  theme?: 'light' | 'dark';
  /** Fewer nodes + no particles on small / low-power devices. */
  lite?: boolean;
  /** Reduced-motion: render a still frame instead of continuous motion. */
  still?: boolean;
}

const COUNT = 64;
const LITE_COUNT = 40;

type Base = 'A' | 'T' | 'G' | 'C';

/** The four nucleobases, each with its own hue (A/T/G/C). */
const BASE_HEX: Record<Base, string> = {
  A: '#FF6B9D', // pink
  T: '#4FC3F7', // blue
  G: '#32CE7A', // green
  C: '#FFB74D', // amber
};

/** Watson–Crick complement so paired bases are chemically plausible. */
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

/**
 * A double helix: two sugar-phosphate backbones (instanced cylinder ribbons)
 * carrying A/T/G/C nucleotides (per-instance colour) joined by hydrogen-bond
 * rungs. Everything is instanced, so it stays cheap even with many nodes.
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
  const strandA = useRef<THREE.InstancedMesh>(null);
  const strandB = useRef<THREE.InstancedMesh>(null);
  const nodesA = useRef<THREE.InstancedMesh>(null);
  const nodesB = useRef<THREE.InstancedMesh>(null);
  const rungsA = useRef<THREE.InstancedMesh>(null);
  const rungsB = useRef<THREE.InstancedMesh>(null);

  const radius = 1.75;
  const height = 16;
  const turns = 4.2;

  const { a, b, bases } = useMemo(() => {
    const aPts: THREE.Vector3[] = [];
    const bPts: THREE.Vector3[] = [];
    const baseList: Base[] = [];
    const pattern: Base[] = ['A', 'T', 'G', 'C'];
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const angle = t * Math.PI * 2 * turns;
      const y = (t - 0.5) * height;
      aPts.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
      bPts.push(
        new THREE.Vector3(
          Math.cos(angle + Math.PI) * radius,
          y,
          Math.sin(angle + Math.PI) * radius,
        ),
      );
      baseList.push(pattern[i % pattern.length]);
    }
    return { a: aPts, b: bPts, bases: baseList };
  }, [count, radius, height, turns]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3();
    const mid = new THREE.Vector3();
    const colorA = new THREE.Color();
    const colorB = new THREE.Color();

    // Backbone ribbon — one cylinder between each consecutive pair of nodes.
    for (let i = 0; i < count - 1; i++) {
      dir.copy(a[i + 1]).sub(a[i]);
      const lenA = dir.length();
      dummy.position.copy(a[i]).add(a[i + 1]).multiplyScalar(0.5);
      dummy.quaternion.setFromUnitVectors(up, dir.normalize());
      dummy.scale.set(0.075, lenA, 0.075);
      dummy.updateMatrix();
      strandA.current?.setMatrixAt(i, dummy.matrix);

      dir.copy(b[i + 1]).sub(b[i]);
      const lenB = dir.length();
      dummy.position.copy(b[i]).add(b[i + 1]).multiplyScalar(0.5);
      dummy.quaternion.setFromUnitVectors(up, dir.normalize());
      dummy.scale.set(0.075, lenB, 0.075);
      dummy.updateMatrix();
      strandB.current?.setMatrixAt(i, dummy.matrix);
    }

    for (let i = 0; i < count; i++) {
      const base = bases[i];
      colorA.set(BASE_HEX[base]);
      colorB.set(BASE_HEX[complement(base)]);

      // Nucleotide spheres — one per strand, tinted per base.
      dummy.position.copy(a[i]);
      dummy.quaternion.identity();
      dummy.scale.setScalar(0.19);
      dummy.updateMatrix();
      nodesA.current?.setMatrixAt(i, dummy.matrix);
      nodesA.current?.setColorAt(i, colorA);

      dummy.position.copy(b[i]);
      dummy.updateMatrix();
      nodesB.current?.setMatrixAt(i, dummy.matrix);
      nodesB.current?.setColorAt(i, colorB);

      // Hydrogen-bond rung — split into two halves, each tinted by its own base
      // so an A–T / G–C pair reads as two distinct nucleotides meeting.
      mid.copy(a[i]).add(b[i]).multiplyScalar(0.5);

      dir.copy(mid).sub(a[i]);
      const halfLen = dir.length();
      dummy.position.copy(a[i]).add(mid).multiplyScalar(0.5);
      dummy.quaternion.setFromUnitVectors(up, dir.normalize());
      dummy.scale.set(0.042, halfLen, 0.042);
      dummy.updateMatrix();
      rungsA.current?.setMatrixAt(i, dummy.matrix);
      rungsA.current?.setColorAt(i, colorA);

      dir.copy(b[i]).sub(mid);
      dummy.position.copy(mid).add(b[i]).multiplyScalar(0.5);
      dummy.quaternion.setFromUnitVectors(up, dir.normalize());
      dummy.scale.set(0.042, halfLen, 0.042);
      dummy.updateMatrix();
      rungsB.current?.setMatrixAt(i, dummy.matrix);
      rungsB.current?.setColorAt(i, colorB);
    }

    for (const m of [strandA.current, strandB.current, nodesA.current, nodesB.current, rungsA.current, rungsB.current]) {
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
      // Continuous gentle spin + scroll-linked extra rotation.
      group.current.rotation.y = (still ? 0.4 : t * 0.16) + p * Math.PI * 1.35;
      group.current.rotation.x = (still ? 0 : Math.sin(t * 0.11) * 0.07) + p * 0.22;
      group.current.position.y = (p - 0.5) * 2.4;
    }

    // Camera slowly travels through the molecule as the user scrolls.
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.z = 9.4 - p * 2.6;
    cam.position.y = 0.5 - p * 1.6;
    cam.position.x = Math.sin(p * Math.PI) * 1.1;
    cam.lookAt(0, 0, 0);
  });

  return (
    <group ref={group}>
      {/* Sugar-phosphate backbones (ribbon of cylinders). */}
      <instancedMesh ref={strandA} args={[undefined, undefined, Math.max(count - 1, 1)]} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 1, 10]} />
        <meshPhysicalMaterial
          color="#3FD8FF"
          emissive="#1E90FF"
          emissiveIntensity={0.55}
          metalness={0.1}
          roughness={0.28}
          clearcoat={0.9}
          clearcoatRoughness={0.2}
        />
      </instancedMesh>
      <instancedMesh ref={strandB} args={[undefined, undefined, Math.max(count - 1, 1)]} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 1, 10]} />
        <meshPhysicalMaterial
          color="#7FE3FF"
          emissive="#38BDF8"
          emissiveIntensity={0.5}
          metalness={0.1}
          roughness={0.3}
          clearcoat={0.9}
          clearcoatRoughness={0.2}
        />
      </instancedMesh>

      {/* Nucleotides — glossy, wax-like spheres; colour from the per-instance tint. */}
      <instancedMesh ref={nodesA} args={[undefined, undefined, count]} frustumCulled={false}>
        <sphereGeometry args={[1, 28, 28]} />
        <meshPhysicalMaterial
          color="#ffffff"
          emissive="#2A2F4A"
          emissiveIntensity={0.28}
          metalness={0.05}
          roughness={0.22}
          clearcoat={1}
          clearcoatRoughness={0.12}
          sheen={0.6}
          sheenColor="#ffffff"
        />
      </instancedMesh>
      <instancedMesh ref={nodesB} args={[undefined, undefined, count]} frustumCulled={false}>
        <sphereGeometry args={[1, 28, 28]} />
        <meshPhysicalMaterial
          color="#ffffff"
          emissive="#2A2F4A"
          emissiveIntensity={0.28}
          metalness={0.05}
          roughness={0.22}
          clearcoat={1}
          clearcoatRoughness={0.12}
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
          emissiveIntensity={0.3}
          metalness={0.05}
          roughness={0.35}
          clearcoat={0.6}
        />
      </instancedMesh>
      <instancedMesh ref={rungsB} args={[undefined, undefined, count]} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 1, 8]} />
        <meshPhysicalMaterial
          color="#ffffff"
          emissive="#1A1A28"
          emissiveIntensity={0.3}
          metalness={0.05}
          roughness={0.35}
          clearcoat={0.6}
        />
      </instancedMesh>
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
        color={theme === 'dark' ? '#9FE8FF' : '#5B7FB5'}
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
      camera={{ position: [0, 0.5, 9.4], fov: 42 }}
      gl={{ antialias: !lite, alpha: true, powerPreference: 'high-performance' }}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      frameloop={still ? 'demand' : 'always'}
    >
      <fog attach="fog" args={[theme === 'dark' ? '#07131F' : '#F1EEFF', 10, 22]} />
      <hemisphereLight
        intensity={theme === 'dark' ? 0.5 : 0.85}
        color="#FFFFFF"
        groundColor={theme === 'dark' ? '#0B2233' : '#DDEBFF'}
      />
      <ambientLight intensity={theme === 'dark' ? 0.4 : 0.7} />
      <directionalLight position={[6, 8, 6]} intensity={theme === 'dark' ? 1.1 : 1.5} />
      <directionalLight position={[-5, -3, -6]} intensity={theme === 'dark' ? 0.4 : 0.6} color="#CFE8FF" />
      <pointLight position={[-7, 3, 5]} intensity={26} color="#38BDF8" distance={26} />
      <pointLight position={[7, -4, 4]} intensity={20} color="#FF9A2E" distance={26} />
      <pointLight position={[0, 5, -6]} intensity={16} color="#B39DFF" distance={30} />

      <Helix count={count} still={still} progressRef={progressRef} />
      {!lite && <Particles theme={theme} count={140} />}
    </Canvas>
  );
}
