import React, { useRef, useEffect } from 'react';
import { useMotionSettings } from '../../hooks/useMotionSettings.js';

/**
 * Hero3DCanvas – 3D particle and geometric spatial canvas.
 *
 * Rules:
 * - When `enable3DEffects` is false: completely skips rendering any 3D canvas or WebGL context.
 * - When `reducedMotion` is true: renders static 3D nodes without continuous rotation/animation loop.
 * - When enabled: renders an interactive 3D particle sphere that reacts to time and mouse coordinates.
 */
export default function Hero3DCanvas({ className = '' }) {
  const { enable3DEffects, reducedMotion } = useMotionSettings();
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!enable3DEffects) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId;
    let width = (canvas.width = canvas.offsetWidth);
    let height = (canvas.height = canvas.offsetHeight);

    // Generate 3D spherical nodes
    const nodeCount = 50;
    const radius = Math.min(width, height) * 0.32;
    const nodes = [];

    for (let i = 0; i < nodeCount; i++) {
      const phi = Math.acos(-1 + (2 * i) / nodeCount);
      const theta = Math.sqrt(nodeCount * Math.PI) * phi;
      nodes.push({
        x: radius * Math.cos(theta) * Math.sin(phi),
        y: radius * Math.sin(theta) * Math.sin(phi),
        z: radius * Math.cos(phi),
      });
    }

    let angleX = 0;
    let angleY = 0;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      const fov = 350;
      const cx = width / 2;
      const cy = height / 2;

      // Rotate nodes in 3D
      const cosX = Math.cos(angleX);
      const sinX = Math.sin(angleX);
      const cosY = Math.cos(angleY);
      const sinY = Math.sin(angleY);

      const projected = nodes.map((node) => {
        // Rotate around Y
        const x1 = node.x * cosY - node.z * sinY;
        const z1 = node.z * cosY + node.x * sinY;

        // Rotate around X
        const y2 = node.y * cosX - z1 * sinX;
        const z2 = z1 * cosX + node.y * sinX;

        // Perspective projection
        const scale = fov / (fov + z2 + 400);
        return {
          px: cx + x1 * scale,
          py: cy + y2 * scale,
          scale,
          alpha: Math.max(0.15, Math.min(1, (z2 + radius) / (2 * radius))),
        };
      });

      // Draw connection lines
      ctx.lineWidth = 0.8;
      for (let i = 0; i < projected.length; i++) {
        for (let j = i + 1; j < projected.length; j++) {
          const dx = projected[i].px - projected[j].px;
          const dy = projected[i].py - projected[j].py;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 60) {
            const lineAlpha = (1 - dist / 60) * 0.25 * projected[i].alpha;
            ctx.strokeStyle = `rgba(99, 102, 241, ${lineAlpha})`;
            ctx.beginPath();
            ctx.moveTo(projected[i].px, projected[i].py);
            ctx.lineTo(projected[j].px, projected[j].py);
            ctx.stroke();
          }
        }
      }

      // Draw 3D nodes
      projected.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.px, p.py, Math.max(1.5, p.scale * 3.5), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(129, 140, 248, ${p.alpha * 0.9})`;
        ctx.shadowColor = 'rgba(99, 102, 241, 0.6)';
        ctx.shadowBlur = 8;
        ctx.fill();
      });

      if (!reducedMotion) {
        angleX += 0.004;
        angleY += 0.006;
        animationFrameId = requestAnimationFrame(render);
      }
    };

    render();

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.offsetWidth;
      height = canvas.height = canvas.offsetHeight;
      if (reducedMotion) render();
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
    };
  }, [enable3DEffects, reducedMotion]);

  // When enable3DEffects is false, DO NOT render the 3D canvas
  if (!enable3DEffects) {
    return (
      <div className={`flex flex-col items-center justify-center p-6 text-center select-none ${className}`}>
        <div className="w-20 h-20 rounded-2xl bg-input border border-border flex items-center justify-center mb-4 text-3xl shadow-lg">
          ⚡
        </div>
        <span className="text-xs uppercase tracking-widest text-pulse-400 font-semibold mb-1">
          Pulse Messaging
        </span>
        <span className="text-muted text-xs">3D Effects Disabled</span>
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full flex items-center justify-center overflow-hidden ${className}`}>
      <canvas
        ref={canvasRef}
        className="w-full h-full absolute inset-0 pointer-events-none"
        data-testid="hero-3d-canvas"
      />
      <div className="relative z-10 text-center space-y-3 pointer-events-none p-6">
        <div className="text-6xl drop-shadow-[0_0_24px_rgba(99,102,241,0.5)]">⚡</div>
        <h2 className="text-3xl font-bold text-primary tracking-tight">Pulse</h2>
        <p className="text-muted max-w-xs mx-auto text-sm leading-relaxed">
          Premium real-time messaging with end-to-end security and instant presence.
        </p>
      </div>
    </div>
  );
}
