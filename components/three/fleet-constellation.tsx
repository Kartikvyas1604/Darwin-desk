"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Line, Sparkles } from "@react-three/drei";

/**
 * FleetConstellation — the hero 3D scene.
 *
 * One cohesive cluster: the darwindesk.eth core with all agent nodes on a
 * single orbit plus a faint tilted inner ring for depth, and a pruned agent
 * sinking below the plane. Everything is sized to fit the narrow right-side
 * canvas with margin — no clipped arcs, no sliced halves. A radial CSS mask
 * dissolves the canvas edges softly.
 *
 * Free/open components only (three + R3F + drei). Pointer parallax is
 * window-level (canvas stays pointer-events: none). All motion stops for
 * prefers-reduced-motion.
 */

const PHOSPHOR = "#3bf08b";
const PRUNED = "#ff5d5d";
const INK = "#e6f1e8";

type NodeSpec = {
  angle: number;
  radius: number;
  y: number;
  color: string;
  size: number;
  pulse: boolean;
};

const ACTIVE_NODES: NodeSpec[] = [
  { angle: 0.0, radius: 2.3, y: 0.12, color: PHOSPHOR, size: 0.16, pulse: false }, // guard-01
  { angle: 1.35, radius: 2.48, y: -0.08, color: PHOSPHOR, size: 0.14, pulse: false }, // maker-02
  { angle: 2.6, radius: 2.12, y: 0.25, color: PHOSPHOR, size: 0.12, pulse: true }, // scout-03
  { angle: 4.1, radius: 2.4, y: 0.02, color: PHOSPHOR, size: 0.13, pulse: true }, // guard-04 (gen 2)
];

function usePointerParallax(strength: number) {
  const target = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      target.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      target.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);
  return { target, strength };
}

function CoreNode({ motionOk }: { motionOk: boolean }) {
  const shell = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!motionOk) return;
    const t = clock.elapsedTime;
    if (shell.current) shell.current.rotation.y = t * 0.14;
    if (halo.current) {
      const s = 1 + Math.sin(t * 1.1) * 0.035;
      halo.current.scale.setScalar(s);
    }
  });
  return (
    <group>
      <mesh ref={halo}>
        <sphereGeometry args={[0.58, 32, 32]} />
        <meshBasicMaterial color={PHOSPHOR} transparent opacity={0.05} depthWrite={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.28, 32, 32]} />
        <meshBasicMaterial color={PHOSPHOR} />
      </mesh>
      <mesh ref={shell}>
        <icosahedronGeometry args={[0.48, 1]} />
        <meshBasicMaterial color={PHOSPHOR} wireframe transparent opacity={0.28} />
      </mesh>
    </group>
  );
}

function AgentNode({ spec, motionOk }: { spec: NodeSpec; motionOk: boolean }) {
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!motionOk) return;
    const t = clock.elapsedTime;
    if (group.current) {
      const bob = Math.sin(t * 0.9 + spec.angle * 3) * 0.05;
      group.current.position.y = spec.y + bob;
    }
    if (ring.current && spec.pulse) {
      const phase = (t * 0.7) % 1;
      const s = 1 + phase * 1.6;
      ring.current.scale.setScalar(s);
      (ring.current.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - phase);
    }
  });
  return (
    <group ref={group} position={[Math.cos(spec.angle) * spec.radius, spec.y, Math.sin(spec.angle) * spec.radius]}>
      <mesh>
        <sphereGeometry args={[spec.size, 24, 24]} />
        <meshBasicMaterial color={spec.color} />
      </mesh>
      <mesh ref={ring}>
        <ringGeometry args={[spec.size * 1.5, spec.size * 1.75, 32]} />
        <meshBasicMaterial
          color={spec.color}
          transparent
          opacity={spec.pulse ? 0.5 : 0.18}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh rotation={[Math.PI / 2.4, 0.3, 0]}>
        <torusGeometry args={[spec.size * 2.6, 0.004, 8, 48]} />
        <meshBasicMaterial color={spec.color} transparent opacity={0.35} />
      </mesh>
    </group>
  );
}

function PrunedNode({ motionOk }: { motionOk: boolean }) {
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!motionOk || !group.current) return;
    const t = clock.elapsedTime;
    // Slow sink + drift, endlessly fading at the bottom of the fall.
    const phase = ((t * 0.05) % 1 + 1) % 1;
    const y = -0.95 - phase * 0.55;
    group.current.position.y = y;
    const fade = Math.max(0.12, 0.5 * (1 - phase));
    group.current.scale.setScalar(0.8 + phase * 0.4);
    const sphere = group.current.children[0] as THREE.Mesh;
    (sphere.material as THREE.MeshBasicMaterial).opacity = fade;
    const torus = group.current.children[1] as THREE.Mesh;
    (torus.material as THREE.MeshBasicMaterial).opacity = fade * 0.6;
  });
  return (
    <group ref={group} position={[1.6, -0.95, 1.05]}>
      <mesh>
        <sphereGeometry args={[0.09, 16, 16]} />
        <meshBasicMaterial color={PRUNED} transparent opacity={0.4} />
      </mesh>
      <mesh rotation={[Math.PI / 3, 0.4, 0]}>
        <torusGeometry args={[0.16, 0.003, 8, 32]} />
        <meshBasicMaterial color={PRUNED} transparent opacity={0.25} />
      </mesh>
    </group>
  );
}

function OrbitPath({ radius, tilt, opacity }: { radius: number; tilt?: number; opacity: number }) {
  const points = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 128; i++) {
      const a = (i / 128) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
    }
    return pts;
  }, [radius]);
  return (
    <group rotation={tilt ? [tilt, 0, 0] : undefined}>
      <Line points={points} color={INK} opacity={opacity} transparent />
    </group>
  );
}

function SceneRig({ children, motionOk }: { children: React.ReactNode; motionOk: boolean }) {
  const group = useRef<THREE.Group>(null);
  const { target, strength } = usePointerParallax(0.09);
  useFrame((_, delta) => {
    if (!motionOk || !group.current) return;
    group.current.rotation.y += delta * 0.05;
    const rx = THREE.MathUtils.lerp(group.current.rotation.x, -target.current.y * strength, 0.04);
    const rz = THREE.MathUtils.lerp(group.current.rotation.z, target.current.x * strength * 0.6, 0.04);
    group.current.rotation.x = rx;
    group.current.rotation.z = rz;
  });
  return (
    <group ref={group} rotation={[0.42, 0, -0.12]}>
      {children}
    </group>
  );
}

function SceneContent() {
  // Canvas contents render client-side only (loaded via next/dynamic ssr:false),
  // so reading the media query in the initializer is hydration-safe.
  const [motionOk] = useState(
    () =>
      typeof window !== "undefined" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  return (
    <>
      <ambientLight intensity={0.4} />
      <pointLight position={[4, 4, 4]} intensity={0.6} color={PHOSPHOR} />
      <Sparkles count={80} scale={[6, 4.4, 6]} size={1.6} speed={motionOk ? 0.25 : 0} opacity={0.35} color={INK} />
      <Sparkles count={36} scale={[4.6, 3.2, 4.6]} size={2.6} speed={motionOk ? 0.4 : 0} opacity={0.3} color={PHOSPHOR} />
      <SceneRig motionOk={motionOk}>
        {/* Main orbit — all agents on one plane around the core */}
        <OrbitPath radius={2.32} opacity={0.1} />
        {/* Faint tilted inner ring for depth — concentric, keeps one object reading */}
        <OrbitPath radius={1.55} tilt={0.5} opacity={0.055} />
        <CoreNode motionOk={motionOk} />
        {ACTIVE_NODES.map((spec, i) => (
          <AgentNode key={i} spec={spec} motionOk={motionOk} />
        ))}
        <PrunedNode motionOk={motionOk} />
      </SceneRig>
    </>
  );
}

export default function FleetConstellation({ className }: { className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      <Canvas
        camera={{ position: [0, 1.7, 8.8], fov: 38 }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        style={{ background: "transparent" }}
      >
        <SceneContent />
      </Canvas>
    </div>
  );
}
