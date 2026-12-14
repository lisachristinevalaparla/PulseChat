import React, { useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import {
  Float,
  Environment,
  Lightformer,
  RoundedBox,
  Text,
  Sparkles,
} from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';

function ChatBubble({
  position,
  args,
  radius = 0.24,
  color,
  label,
  fontSize = 0.22,
  floatSpeed = 2,
  floatIntensity = 0.8,
  mouseRef,
  tiltFactor = 0.18,
}) {
  const bubbleRef = useRef(null);

  useFrame((state) => {
    if (!bubbleRef.current) return;
    const mx = mouseRef.current?.x || 0;
    const my = mouseRef.current?.y || 0;
    const t = state.clock.elapsedTime;
    const targetX = -my * tiltFactor + Math.sin(t * 0.6) * 0.05;
    const targetY = mx * tiltFactor + Math.cos(t * 0.5) * 0.06;
    bubbleRef.current.rotation.x = THREE.MathUtils.lerp(bubbleRef.current.rotation.x, targetX, 0.06);
    bubbleRef.current.rotation.y = THREE.MathUtils.lerp(bubbleRef.current.rotation.y, targetY, 0.06);
  });

  return (
    <Float speed={floatSpeed} rotationIntensity={0.25} floatIntensity={floatIntensity}>
      <group ref={bubbleRef} position={position}>
        <RoundedBox args={args} radius={radius} smoothness={4}>
          <meshPhysicalMaterial
            color={color}
            roughness={0.16}
            metalness={0.18}
            clearcoat={1}
            clearcoatRoughness={0.12}
            iridescence={0.65}
            iridescenceIOR={1.3}
          />
        </RoundedBox>
        {label && (
          <Text
            position={[0, 0, args[2] / 2 + 0.02]}
            fontSize={fontSize}
            color="#ffffff"
            anchorX="center"
            anchorY="middle"
            maxWidth={args[0] * 0.85}
          >
            {label}
          </Text>
        )}
      </group>
    </Float>
  );
}

function FloatingWord({ text, position, color = '#c7d2fe', speed = 1.4, fontSize = 0.24 }) {
  return (
    <Float speed={speed} rotationIntensity={0.15} floatIntensity={0.7}>
      <Text position={position} fontSize={fontSize} anchorX="center" anchorY="middle">
        {text}
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.85}
          toneMapped={false}
        />
      </Text>
    </Float>
  );
}

function SceneRig({ mouseRef }) {
  const groupRef = useRef(null);
  const torusRef = useRef(null);

  useFrame((_, delta) => {
    if (groupRef.current && mouseRef.current) {
      const { x, y } = mouseRef.current;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, x * 0.28, 0.05);
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, -y * 0.18, 0.05);
      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, x * 0.18, 0.05);
      groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, -y * 0.12, 0.05);
    }
    if (torusRef.current) {
      torusRef.current.rotation.z += delta * 0.18;
      torusRef.current.rotation.x += delta * 0.08;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Main labeled chat bubbles */}
      <ChatBubble
        position={[-0.7, 0.65, 0.2]}
        args={[1.6, 0.82, 0.36]}
        color="#6366f1"
        label="Hey!"
        fontSize={0.24}
        floatSpeed={1.9}
        mouseRef={mouseRef}
      />
      <ChatBubble
        position={[0.8, -0.15, 0.45]}
        args={[1.5, 0.78, 0.34]}
        color="#ec4899"
        label="Pulse"
        fontSize={0.23}
        floatSpeed={2.3}
        mouseRef={mouseRef}
      />
      <ChatBubble
        position={[-0.35, -0.95, 0.15]}
        args={[1.65, 0.72, 0.32]}
        color="#8b5cf6"
        label="Typing..."
        fontSize={0.2}
        floatSpeed={1.7}
        mouseRef={mouseRef}
      />

      {/* 3 smaller accent bubbles */}
      <ChatBubble
        position={[1.35, 0.95, -0.35]}
        args={[0.85, 0.48, 0.24]}
        radius={0.16}
        color="#06b6d4"
        floatSpeed={2.6}
        mouseRef={mouseRef}
      />
      <ChatBubble
        position={[-1.55, -0.2, -0.4]}
        args={[0.78, 0.44, 0.22]}
        radius={0.15}
        color="#f59e0b"
        floatSpeed={2.2}
        mouseRef={mouseRef}
      />
      <ChatBubble
        position={[0.25, 1.35, -0.6]}
        args={[0.72, 0.4, 0.2]}
        radius={0.14}
        color="#a855f7"
        floatSpeed={2.8}
        mouseRef={mouseRef}
      />

      {/* 3D Floating emissive words */}
      <FloatingWord text="Real-time" position={[1.45, 0.48, -0.2]} color="#a5b4fc" speed={1.5} />
      <FloatingWord text="Secure" position={[-1.5, 1.2, -0.5]} color="#6ee7b7" speed={1.8} />
      <FloatingWord text="Chat" position={[1.15, -1.15, -0.25]} color="#f9a8d4" speed={2.1} />

      {/* Glossy Torus Ring */}
      <mesh ref={torusRef} position={[0, 0, -0.8]} rotation={[0.6, 0.4, 0]}>
        <torusGeometry args={[1.65, 0.045, 24, 96]} />
        <meshPhysicalMaterial
          color="#818cf8"
          roughness={0.15}
          metalness={0.5}
          clearcoat={1}
          iridescence={0.8}
        />
      </mesh>

      {/* Depth spheres */}
      {[
        { pos: [-1.9, -1.1, -0.9], r: 0.2, color: '#38bdf8', speed: 2.4 },
        { pos: [1.9, -0.65, -1.1], r: 0.24, color: '#a855f7', speed: 1.9 },
        { pos: [0.1, 0.15, -1.5], r: 0.28, color: '#f472b6', speed: 1.6 },
        { pos: [-0.95, 1.45, -1.2], r: 0.16, color: '#fbbf24', speed: 2.7 },
      ].map((s, idx) => (
        <Float key={idx} speed={s.speed} floatIntensity={0.9}>
          <mesh position={s.pos}>
            <sphereGeometry args={[s.r, 28, 28]} />
            <meshPhysicalMaterial
              color={s.color}
              roughness={0.12}
              metalness={0.35}
              clearcoat={1}
              iridescence={0.7}
            />
          </mesh>
        </Float>
      ))}

      {/* Drifting Sparkles starfield */}
      <Sparkles
        count={70}
        scale={[6.5, 4.5, 4]}
        size={2.2}
        speed={0.28}
        opacity={0.65}
        color="#c7d2fe"
      />
    </group>
  );
}

export default function HeroSceneCanvas({ isVisible, mouseRef }) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={isVisible ? 'always' : 'never'}
      camera={{ position: [0, 0, 5.2], fov: 45 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      style={{ width: '100%', height: '100%' }}
    >
      <ambientLight intensity={0.6} />
      <directionalLight position={[4, 5, 4]} intensity={1.35} color="#ffffff" />
      {/* Rim light */}
      <directionalLight position={[-4, 2, -4]} intensity={1.4} color="#a855f7" />
      <pointLight position={[3, -3, 2]} intensity={0.85} color="#38bdf8" />

      <Environment resolution={64}>
        <Lightformer form="circle" intensity={2} position={[3, 4, 4]} scale={3} color="#a5b4fc" />
        <Lightformer form="rect" intensity={1.5} position={[-4, -2, 3]} scale={[4, 2, 1]} color="#f472b6" />
      </Environment>

      <SceneRig mouseRef={mouseRef} />

      <EffectComposer multisampling={0}>
        <Bloom luminanceThreshold={0.85} mipmapBlur intensity={0.35} />
      </EffectComposer>
    </Canvas>
  );
}
