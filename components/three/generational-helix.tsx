"use client";

import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Line, Sparkles } from "@react-three/drei";

/**
 * GenerationalHelix — evolution-page scene. Two intertwined strands with
 * rungs; each rung is a generation. Alive rungs glow phosphor, pruned ones
 * sink and dim red. Free stack only (three + R3F + drei), reduced-motion aware.
 */

const PHOSPHOR = "#3bf08b";
const PRUNED = "#ff5d5d";
const INK = "#e6f1e8";

const RUNGS = 14;
const PRUNED_AT = [4, 9]; // generation indices that died

function Helix({ motionOk }: { motionOk: boolean }) {
  const group = useRef<THREE.Group>(null);
  const strands = useMemo(() => {
    const a: THREE.Vector3[] = [];
    const b: THREE.Vector3[] = [];
    for (let i = 0; i <= 120; i++) {
      const t = i / 120;
      const y = -3 + t * 6;
      const phase = t * Math.PI * 4.5;
      a.push(new THREE.Vector3(Math.cos(phase) * 0.85, y, Math.sin(phase) * 0.85));
      b.push(new THREE.Vector3(Math.cos(phase + Math.PI) * 0.85, y, Math.sin(phase + Math.PI) * 0.85));
    }
    return { a, b };
  }, []);

  const rungs = useMemo(() => {
    return Array.from({ length: RUNGS }, (_, gen) => {
      const t = gen / (RUNGS - 1);
      const y = -2.7 + t * 5.4;
      const phase = ((y + 3) / 6) * Math.PI * 4.5;
      const p1 = new THREE.Vector3(Math.cos(phase) * 0.85, y, Math.sin(phase) * 0.85);
      const p2 = new THREE.Vector3(Math.cos(phase + Math.PI) * 0.85, y, Math.sin(phase + Math.PI) * 0.85);
      const dead = PRUNED_AT.includes(gen);
      return { gen, p1, p2, dead, y };
    });
  }, []);

  useFrame(({ clock }) => {
    if (motionOk && group.current) {
      group.current.rotation.y = clock.elapsedTime * 0.16;
      group.current.rotation.x = Math.sin(clock.elapsedTime * 0.2) * 0.06;
    }
  });

  return (
    <group ref={group}>
      <Line points={strands.a} color={PHOSPHOR} opacity={0.5} transparent />
      <Line points={strands.b} color={INK} opacity={0.3} transparent />
      {rungs.map((r) => (
        <group key={r.gen} position={[0, r.y, 0]}>
          <Line
            points={[r.p1, r.p2]}
            color={r.dead ? PRUNED : PHOSPHOR}
            opacity={r.dead ? 0.2 : 0.45}
            transparent
          />
          <mesh position={[r.p1.x, 0, r.p1.z]}>
            <sphereGeometry args={[0.055, 12, 12]} />
            <meshBasicMaterial color={r.dead ? PRUNED : PHOSPHOR} transparent opacity={r.dead ? 0.35 : 0.95} />
          </mesh>
          <mesh position={[r.p2.x, 0, r.p2.z]}>
            <sphereGeometry args={[0.055, 12, 12]} />
            <meshBasicMaterial color={r.dead ? PRUNED : PHOSPHOR} transparent opacity={r.dead ? 0.35 : 0.95} />
          </mesh>
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[0.028, 8, 8]} />
            <meshBasicMaterial color={r.dead ? PRUNED : INK} transparent opacity={r.dead ? 0.3 : 0.8} />
          </mesh>
        </group>
      ))}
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
      <ambientLight intensity={0.5} />
      <Sparkles count={60} scale={[5, 8, 5]} size={1.8} speed={motionOk ? 0.2 : 0} opacity={0.3} color={INK} />
      <Helix motionOk={motionOk} />
    </>
  );
}

export default function GenerationalHelix({ className }: { className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      <Canvas
        camera={{ position: [0, 0, 6.4], fov: 42 }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true }}
        style={{ background: "transparent" }}
      >
        <SceneContent />
      </Canvas>
    </div>
  );
}
