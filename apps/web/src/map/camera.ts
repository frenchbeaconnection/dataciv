import type { Container } from 'pixi.js';

export interface CameraOptions {
  minScale: () => number;
  maxScale: number;
  onChange: () => void;
  onTap: (x: number, y: number) => void;
  onHover: (x: number, y: number, inside: boolean) => void;
}

const TAP_TOLERANCE = 8;

/** Déplacement et zoom de `root` à la souris (glisser, molette) et au doigt (glisser, pincer). */
export function attachCamera(canvas: HTMLCanvasElement, root: Container, opts: CameraOptions): () => void {
  const pointers = new Map<number, { x: number; y: number }>();
  let travel = 0;
  let pinch: { dist: number; mx: number; my: number } | null = null;

  const local = (e: { clientX: number; clientY: number }) => {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const zoomAt = (sx: number, sy: number, factor: number) => {
    const s = root.scale.x;
    const next = Math.max(opts.minScale(), Math.min(opts.maxScale, s * factor));
    const wx = (sx - root.position.x) / s;
    const wy = (sy - root.position.y) / s;
    root.scale.set(next);
    root.position.set(sx - wx * next, sy - wy * next);
    opts.onChange();
  };

  const pinchState = () => {
    const [a, b] = [...pointers.values()];
    return { dist: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  };

  const down = (e: PointerEvent) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, local(e));
    if (pointers.size === 1) travel = 0;
    if (pointers.size === 2) pinch = pinchState();
  };

  const move = (e: PointerEvent) => {
    const p = local(e);
    const prev = pointers.get(e.pointerId);
    if (!prev) {
      if (e.pointerType === 'mouse') opts.onHover(p.x, p.y, true);
      return;
    }
    pointers.set(e.pointerId, p);
    if (pointers.size === 2 && pinch) {
      const next = pinchState();
      root.position.x += next.mx - pinch.mx;
      root.position.y += next.my - pinch.my;
      zoomAt(next.mx, next.my, next.dist / Math.max(1, pinch.dist));
      travel += TAP_TOLERANCE;
      pinch = next;
      return;
    }
    if (pointers.size === 1) {
      travel += Math.hypot(p.x - prev.x, p.y - prev.y);
      if (travel > TAP_TOLERANCE) {
        root.position.x += p.x - prev.x;
        root.position.y += p.y - prev.y;
        opts.onChange();
      }
    }
  };

  const up = (e: PointerEvent) => {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (p && pointers.size === 0 && travel <= TAP_TOLERANCE && e.type === 'pointerup') opts.onTap(p.x, p.y);
  };

  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    const p = local(e);
    zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.0015));
  };

  const leave = () => opts.onHover(0, 0, false);

  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', leave);
  canvas.addEventListener('wheel', wheel, { passive: false });
  return () => {
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', up);
    canvas.removeEventListener('pointercancel', up);
    canvas.removeEventListener('pointerleave', leave);
    canvas.removeEventListener('wheel', wheel);
  };
}
