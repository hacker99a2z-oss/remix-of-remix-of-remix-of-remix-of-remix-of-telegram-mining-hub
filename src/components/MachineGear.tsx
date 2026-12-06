import { useEffect, useRef } from "react";
import mapImage from "@/assets/mining_pond_map.png.asset.json";

// The whole conical top plate, not the small vent: native map coordinates.
const CAP = { cx: 355, cy: 244, rx: 42, ry: 20, rise: 8 };
const BOX = { left: 308, top: 218, width: 94, height: 62 };
const SCALE = 3;
const MAX_SPEED = 4.5;

export function MachineGear({ on }: { on: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onRef = useRef(on);
  onRef.current = on;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let raf = 0;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const source = document.createElement("canvas");
      source.width = img.naturalWidth;
      source.height = img.naturalHeight;
      const sourceContext = source.getContext("2d");
      if (!sourceContext) return;
      sourceContext.drawImage(img, 0, 0);
      const pixels = sourceContext.getImageData(0, 0, source.width, source.height).data;
      canvas.width = BOX.width * SCALE;
      canvas.height = BOX.height * SCALE;
      const output = ctx.createImageData(canvas.width, canvas.height);
      // Recover the radius on the sloping cap, keeping the perspective fixed.
      const geometry: { offset: number; radius: number; theta: number; alpha: number }[] = [];
      const k = CAP.rise / CAP.ry;
      for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < canvas.width; x++) {
          const u = (BOX.left + (x + 0.5) / SCALE - CAP.cx) / CAP.rx;
          const v = (BOX.top + (y + 0.5) / SCALE - CAP.cy) / CAP.ry;
          const radius = (-k * v + Math.sqrt(v * v + (1 - k * k) * u * u)) / (1 - k * k);
          // Leave the raised central bearing and the outside rim untouched.
          const bearing = ((u * CAP.rx + 1) / 16) ** 2 + ((v * CAP.ry) / 10) ** 2;
          if (radius <= 0.4 || radius >= 0.96 || bearing < 1) continue;
          geometry.push({
            offset: (y * canvas.width + x) * 4,
            radius,
            theta: Math.atan2(v - k * radius, u),
            alpha: Math.min(1, (radius - 0.4) * 35, (0.96 - radius) * 60, (bearing - 1) * 10),
          });
        }
      }
      const draw = (angle: number) => {
        for (const point of geometry) {
          const theta = point.theta - angle;
          let sx = CAP.cx + CAP.rx * point.radius * Math.cos(theta);
          let sy = CAP.cy + CAP.rise * point.radius + CAP.ry * point.radius * Math.sin(theta);
          // The raised bearing occludes the back of the photographed gear.
          // Use the matching front metal there rather than rotating the hole
          // and its shadow into the plate. The original bearing stays fixed.
          if (((sx - 354) / 17) ** 2 + ((sy - 244) / 11) ** 2 < 1.15) {
            sx = CAP.cx + CAP.rx * point.radius * Math.cos(theta);
            sy = CAP.cy + CAP.rise * point.radius + CAP.ry * point.radius * Math.abs(Math.sin(theta));
          }
          const x = Math.floor(sx), y = Math.floor(sy);
          const fx = sx - x, fy = sy - y;
          for (let channel = 0; channel < 3; channel++) {
            const sample = (xx: number, yy: number) => pixels[(yy * source.width + xx) * 4 + channel] ?? 0;
            output.data[point.offset + channel] =
              (sample(x, y) * (1 - fx) + sample(x + 1, y) * fx) * (1 - fy) +
              (sample(x, y + 1) * (1 - fx) + sample(x + 1, y + 1) * fx) * fy;
          }
          output.data[point.offset + 3] = point.alpha * 255;
        }
        ctx.putImageData(output, 0, 0);
        canvas.dataset['angle'] = String(angle);
      };
      let angle = 0, speed = 0, last = performance.now();
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      const tick = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const target = onRef.current && !reducedMotion.matches ? MAX_SPEED : 0;
        speed += (target - speed) * Math.min(1, dt * 3.2);
        if (speed > 0.005) {
          angle = (angle + speed * dt) % (Math.PI * 2);
          draw(angle);
        } else {
          speed = 0;
        }
        raf = requestAnimationFrame(tick);
      };
      draw(0);
      raf = requestAnimationFrame(tick);
    };
    img.src = mapImage.url;
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" data-testid="machine-gear" className="pointer-events-none absolute" style={BOX} />;
}
