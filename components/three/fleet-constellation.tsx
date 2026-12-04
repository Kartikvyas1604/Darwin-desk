"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Line, Sparkles } from "@react-three/drei";

/**
 * FleetConstellation — the hero 3D scene.
 *
 * The darwindesk.eth core with active agent nodes orbiting it, a pruned agent
 * sinking below the plane, and a freshly spawned child trailing its parent.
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
  { angle: 0.0, radius: 2.7, y: 0.15, color: PHOSPHOR, size: 0.16, pulse: false }, // guard-01
  { angle: 1.35, radius: 3.05, y: -0.1, color: PHOSPHOR, size: 0.14, pulse: false }, // maker-02
  { angle: 2.6, radius: 2.45, y: 0.28, color: PHOSPHOR, size: 0.12, pulse: true }, // scout-03
  { angle: 4.1, radius: 3.35, y: 0.05, color: PHOSPHOR, size: 0.13, pulse: true }, // guard-04 (gen 2)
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
        <sphereGeometry args={[0.62, 32, 32]} />
        <meshBasicMaterial color={PHOSPHOR} transparent opacity={0.05} depthWrite={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.3, 32, 32]} />
        <meshBasicMaterial color={PHOSPHOR} />
      </mesh>
      <mesh ref={shell}>
        <icosahedronGeometry args={[0.52, 1]} />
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
  const ringColor = spec.color;
  return (
    <group ref={group} position={[Math.cos(spec.angle) * spec.radius, spec.y, Math.sin(spec.angle) * spec.radius]}>
      <mesh>
        <sphereGeometry args={[spec.size, 24, 24]} />
        <meshBasicMaterial color={spec.color} />
      </mesh>
      <mesh ref={ring}>
        <ringGeometry args={[spec.size * 1.5, spec.size * 1.75, 32]} />
        <meshBasicMaterial
          color={ringColor}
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
    const y = -1.15 - phase * 0.7;
    group.current.position.y = y;
    const fade = Math.max(0.12, 0.5 * (1 - phase));
    group.current.scale.setScalar(0.8 + phase * 0.4);
    const sphere = group.current.children[0] as THREE.Mesh;
    (sphere.material as THREE.MeshBasicMaterial).opacity = fade;
    const torus = group.current.children[1] as THREE.Mesh;
    (torus.material as THREE.MeshBasicMaterial).opacity = fade * 0.6;
  });
  return (
    <group ref={group} position={[2.4, -1.15, 1.4]}>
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

function Spine({ motionOk }: { motionOk: boolean }) {
  // Central helix hint — two intertwined strands (evolution motif).
  const group = useRef<THREE.Group>(null);
  const strands = useMemo(() => {
    const a: THREE.Vector3[] = [];
    const b: THREE.Vector3[] = [];
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      const y = -2.4 + t * 4.8;
      const phase = t * Math.PI * 5;
      a.push(new THREE.Vector3(Math.cos(phase) * 0.34, y, Math.sin(phase) * 0.34));
      b.push(new THREE.Vector3(Math.cos(phase + Math.PI) * 0.34, y, Math.sin(phase + Math.PI) * 0.34));
    }
    return { a, b };
  }, []);
  useFrame(({ clock }) => {
    if (motionOk && group.current) group.current.rotation.y = clock.elapsedTime * 0.1;
  });
  return (
    <group ref={group}>
      <Line points={strands.a} color={PHOSPHOR} opacity={0.22} transparent />
      <Line points={strands.b} color={INK} opacity={0.14} transparent />
    </group>
  );
}

function OrbitPath() {
  const points = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 128; i++) {
      const a = (i / 128) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * 2.9, 0.06, Math.sin(a) * 2.9));
    }
    return pts;
  }, []);
  return <Line points={points} color={INK} opacity={0.09} transparent />;
}

function SceneRig({ children, motionOk }: { children: React.ReactNode; motionOk: boolean }) {
  const group = useRef<THREE.Group>(null);
  const { target, strength } = usePointerParallax(0.12);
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
      <Sparkles count={90} scale={[9, 6, 9]} size={1.6} speed={motionOk ? 0.25 : 0} opacity={0.35} color={INK} />
      <Sparkles count={40} scale={[7, 4, 7]} size={2.6} speed={motionOk ? 0.4 : 0} opacity={0.3} color={PHOSPHOR} />
      <SceneRig motionOk={motionOk}>
        <Spine motionOk={motionOk} />
        <OrbitPath />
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
        camera={{ position: [0, 1.9, 7.4], fov: 40 }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        style={{ background: "transparent" }}
      >
        <SceneContent />
      </Canvas>
    </div>
  );
}
