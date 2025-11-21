"use client";

import { useEffect, useRef } from "react";

interface Props {
  multiplier: number;
  phase: string;
}

export function CrashCanvas({ multiplier, phase }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const historyRef = useRef<{ t: number; m: number }[]>([]);

  useEffect(() => {
    if (phase === "BETTING") {
      historyRef.current = [];
    }
  }, [phase]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let frameId: number;

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;

      // Background
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, "#0f0c29");
      gradient.addColorStop(0.5, "#302b63");
      gradient.addColorStop(1, "#24243e");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);

      // Grid
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Update history
      const now = performance.now();
      historyRef.current.push({ t: now, m: multiplier });
      const cutoff = now - 20000;
      historyRef.current = historyRef.current.filter((p) => p.t >= cutoff);

      // Draw multiplier curve
      if (historyRef.current.length > 1) {
        const minT = historyRef.current[0].t;
        const maxT = historyRef.current[historyRef.current.length - 1].t;
        const dt = maxT - minT || 1;

        ctx.beginPath();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "rgba(255,255,255,0.5)";

        historyRef.current.forEach((p, idx) => {
          const x = ((p.t - minT) / dt) * (w - 80) + 40;
          const scaleM = Math.min(p.m, 20);
          const y = h - 40 - (scaleM / 20) * (h - 80);

          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });

        ctx.stroke();
      }

      // Plane position
      const baseX = 140;
      const baseY = 330;
      const m = Math.max(1, multiplier);
      const t = m - 1;
      const planeX = baseX + t * 90;
      const planeY = baseY - t * 55;

      if (phase === "IN_PROGRESS") {
        ctx.strokeStyle = "rgba(255,80,80,0.7)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(planeX - 30, planeY + 5);
        ctx.lineTo(planeX - 90, planeY + 30);
        ctx.stroke();

        ctx.save();
        ctx.translate(planeX, planeY);
        ctx.fillStyle = "white";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(24, 6);
        ctx.lineTo(0, 12);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (phase === "CRASHED") {
        ctx.fillStyle = "rgba(255,80,80,0.9)";
        ctx.beginPath();
        ctx.arc(planeX, planeY, 26, 0, Math.PI * 2);
        ctx.fill();
      }

      frameId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(frameId);
  }, [multiplier, phase]);

  return (
    <canvas
      ref={canvasRef}
      width={900}
      height={450}
      className="rounded-xl shadow-xl border border-white/10"
    />
  );
}
