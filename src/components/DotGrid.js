import React, {useEffect, useRef} from 'react';

// The hero's cell grid, one dot per terminal cell. Dots near the cursor lean away and
// light up, a click sends a ripple across the grid. The loop runs only while something
// moves, and with reduced motion the grid is drawn once and stays still.
const REACH = 130;
const RIPPLE_WIDTH = 60;

export default function DotGrid() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas.parentElement;
    const ctx = canvas.getContext('2d');
    const css = getComputedStyle(document.documentElement);
    const dim = css.getPropertyValue('--color-glyph-1').trim() || '#2a3040';
    const lit = css.getPropertyValue('--color-accent').trim() || '#6cc4f5';
    const cellW = parseFloat(css.getPropertyValue('--cell-w')) || 9;
    const cellH = parseFloat(css.getPropertyValue('--cell-h')) || 18;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let w = 0, h = 0, cols = 0, rows = 0, raf = 0;
    let ripples = [];
    let hover = 0; // fades the cursor's pull in and out
    const mouse = {x: -1e4, y: -1e4, inside: false};

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = host.clientWidth;
      h = host.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / cellW);
      rows = Math.ceil(h / cellH);
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          // same spot as the CSS grid: the centre of each cell
          const x0 = c * cellW + cellW / 2;
          const y0 = r * cellH + cellH / 2;
          let dx = 0, dy = 0, heat = 0;

          const mx = x0 - mouse.x;
          const my = y0 - mouse.y;
          const md = Math.hypot(mx, my);
          if (hover > 0 && md < REACH && md > 0.1) {
            const f = (1 - md / REACH) * hover;
            dx += (mx / md) * f * 10;
            dy += (my / md) * f * 10;
            heat = Math.max(heat, f);
          }

          for (const p of ripples) {
            const px = x0 - p.x;
            const py = y0 - p.y;
            const pd = Math.hypot(px, py);
            const band = 1 - Math.abs(pd - p.r) / RIPPLE_WIDTH;
            if (band > 0 && pd > 0.1) {
              const f = band * p.life;
              dx += (px / pd) * f * 8;
              dy += (py / pd) * f * 8;
              heat = Math.max(heat, f);
            }
          }

          const x = x0 + dx;
          const y = y0 + dy;
          ctx.globalAlpha = 1;
          ctx.fillStyle = dim;
          ctx.fillRect(x - 1, y - 1, 2, 2);
          if (heat > 0.02) {
            const s = 2 + heat * 1.5;
            ctx.globalAlpha = heat;
            ctx.fillStyle = lit;
            ctx.fillRect(x - s / 2, y - s / 2, s, s);
          }
        }
      }
      ctx.globalAlpha = 1;
    };

    const tick = () => {
      hover += ((mouse.inside ? 1 : 0) - hover) * 0.15;
      ripples = ripples.filter((p) => ((p.r += 7), (p.life -= 0.018) > 0));
      draw();
      // stop once the cursor has left, the pull has faded and no ripple is left
      raf = mouse.inside || hover > 0.01 || ripples.length ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const local = (e) => {
      const b = host.getBoundingClientRect();
      return [e.clientX - b.left, e.clientY - b.top, b];
    };
    const onMove = (e) => {
      const [x, y, b] = local(e);
      mouse.x = x;
      mouse.y = y;
      mouse.inside = x >= 0 && y >= 0 && x <= b.width && y <= b.height;
      if (mouse.inside) wake();
    };
    const onDown = (e) => {
      const [x, y] = local(e);
      ripples.push({x, y, r: 0, life: 1});
      wake();
    };
    const onResize = () => {
      size();
      draw();
    };

    size();
    draw();
    window.addEventListener('resize', onResize);
    if (!still) {
      window.addEventListener('pointermove', onMove, {passive: true});
      host.addEventListener('pointerdown', onDown, {passive: true});
    }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerdown', onDown);
    };
  }, []);

  return <canvas ref={ref} className="lp-grid" aria-hidden="true" />;
}
