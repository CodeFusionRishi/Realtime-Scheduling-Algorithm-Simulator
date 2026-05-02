import { useEffect, useRef, useCallback } from 'react';
import { TASK_COLORS } from './scheduler';

const LABEL_W = 52;
const ROW_H = 38;
const TICK_H = 22;
const PAD = 12;

export default function GanttChart({ tasks, segments, deadlineMarkers, currentTime, hyperperiod }) {
  const canvasRef = useRef(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !tasks.length) return;

    const dpr = window.devicePixelRatio || 1;
    const W = canvas.parentElement.clientWidth;
    const nRows = tasks.length;
    const H_canvas = nRows * ROW_H + TICK_H + PAD * 2;

    canvas.width = W * dpr;
    canvas.height = H_canvas * dpr;
    canvas.style.width = W + 'px';
    canvas.style.height = H_canvas + 'px';

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H_canvas);

    const drawW = W - LABEL_W - PAD;
    const H = hyperperiod || 1;
    const isDark = matchMedia('(prefers-color-scheme: dark)').matches;

    const colors = {
      text: isDark ? '#c2c0b6' : '#374151',
      textMuted: isDark ? '#6b6960' : '#9ca3af',
      grid: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)',
      rowAlt: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)',
      border: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
      idle: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
      cursor: '#6366f1',
      missRed: '#ef4444',
      deadlineMark: isDark ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.25)',
      shadow: isDark ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.12)',
    };

    const tX = (t) => LABEL_W + (t / H) * drawW;

    // Background rows
    tasks.forEach((_, ti) => {
      const y = PAD + ti * ROW_H;
      if (ti % 2 === 0) {
        ctx.fillStyle = colors.rowAlt;
        ctx.fillRect(0, y, W, ROW_H);
      }
      // Grid fill
      ctx.fillStyle = colors.grid;
      ctx.fillRect(LABEL_W, y, drawW, ROW_H);
    });

    // Vertical grid lines
    const tickStep = H <= 60 ? 5 : H <= 120 ? 10 : H <= 240 ? 20 : 40;
    for (let t = 0; t <= H; t += tickStep) {
      const x = tX(t);
      ctx.strokeStyle = colors.border;
      ctx.lineWidth = 0.5;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(x, PAD);
      ctx.lineTo(x, PAD + tasks.length * ROW_H);
      ctx.stroke();
    }

    // Segments
    segments.forEach(seg => {
      if (seg.end > currentTime) return;
      const x = tX(seg.t);
      const w = tX(seg.end) - x;
      if (w < 0.5) return;

      if (seg.taskIdx < 0) {
        // Idle
        const y = PAD;
        const totalH = tasks.length * ROW_H;
        ctx.fillStyle = colors.idle;
        ctx.fillRect(x + 0.5, y, w - 1, totalH);
      } else {
        const ti = seg.taskIdx;
        const y = PAD + ti * ROW_H;
        const color = TASK_COLORS[ti % TASK_COLORS.length];

        // Shadow
        ctx.fillStyle = colors.shadow;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x + 1, y + 4, w - 1, ROW_H - 6, 4);
        else ctx.rect(x + 1, y + 4, w - 1, ROW_H - 6);
        ctx.fill();

        // Main block
        ctx.fillStyle = color.bg;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x + 0.5, y + 2, w - 1, ROW_H - 5, 4);
        else ctx.rect(x + 0.5, y + 2, w - 1, ROW_H - 5);
        ctx.fill();

        // Shine strip
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x + 0.5, y + 2, w - 1, 6, [4, 4, 0, 0]);
        else ctx.rect(x + 0.5, y + 2, w - 1, 6);
        ctx.fill();

        // Label if wide enough
        if (w > 24) {
          ctx.fillStyle = '#fff';
          ctx.font = `500 10px system-ui`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const label = `T${ti + 1}`;
          ctx.fillText(label, x + w / 2, y + ROW_H / 2 - 1, w - 4);
        }
      }
    });

    // Deadline markers
    deadlineMarkers.forEach(ev => {
      if (ev.t > currentTime) return;
      const x = tX(ev.t);
      const ti = ev.taskIdx;
      const y = PAD + ti * ROW_H;

      ctx.save();
      if (ev.missed) {
        ctx.strokeStyle = colors.missRed;
        ctx.lineWidth = 2;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(x, y + 1);
        ctx.lineTo(x, y + ROW_H - 2);
        ctx.stroke();
        // Red X cap
        ctx.fillStyle = colors.missRed;
        ctx.beginPath();
        ctx.moveTo(x - 5, y + 2);
        ctx.lineTo(x + 5, y + 2);
        ctx.lineTo(x, y + 10);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.strokeStyle = colors.deadlineMark;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(x, y + 1);
        ctx.lineTo(x, y + ROW_H - 2);
        ctx.stroke();
        // Small D marker
        ctx.setLineDash([]);
        ctx.fillStyle = colors.deadlineMark;
        ctx.beginPath();
        ctx.moveTo(x - 3, y + ROW_H - 4);
        ctx.lineTo(x + 3, y + ROW_H - 4);
        ctx.lineTo(x, y + ROW_H - 10);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    });

    // Current time cursor
    if (currentTime > 0 && currentTime < H) {
      const cx = tX(currentTime);
      ctx.save();
      ctx.strokeStyle = colors.cursor;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([]);
      ctx.shadowColor = colors.cursor;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.moveTo(cx, PAD);
      ctx.lineTo(cx, PAD + tasks.length * ROW_H);
      ctx.stroke();
      ctx.restore();
    }

    // Task labels (left)
    tasks.forEach((t, ti) => {
      const y = PAD + ti * ROW_H;
      const color = TASK_COLORS[ti % TASK_COLORS.length];
      ctx.fillStyle = color.bg;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(4, y + ROW_H / 2 - 8, 28, 16, 4);
      else ctx.rect(4, y + ROW_H / 2 - 8, 28, 16);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '500 10px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`T${ti + 1}`, 18, y + ROW_H / 2);
    });

    // Tick axis
    const axisY = PAD + tasks.length * ROW_H;
    ctx.strokeStyle = colors.border;
    ctx.lineWidth = 0.5;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(LABEL_W, axisY);
    ctx.lineTo(W, axisY);
    ctx.stroke();

    ctx.fillStyle = colors.textMuted;
    ctx.font = '10px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let t = 0; t <= H; t += tickStep) {
      const x = tX(t);
      ctx.beginPath();
      ctx.moveTo(x, axisY);
      ctx.lineTo(x, axisY + 4);
      ctx.strokeStyle = colors.border;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillText(t, x, axisY + 6);
    }
    ctx.fillStyle = colors.textMuted;
    ctx.font = '10px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('ms', W - 12, axisY + 6);

  }, [tasks, segments, deadlineMarkers, currentTime, hyperperiod]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const obs = new ResizeObserver(draw);
    if (canvasRef.current?.parentElement) obs.observe(canvasRef.current.parentElement);
    return () => obs.disconnect();
  }, [draw]);

  return (
    <canvas
      ref={canvasRef}
      style={{ display: 'block', width: '100%', borderRadius: 8 }}
    />
  );
}
