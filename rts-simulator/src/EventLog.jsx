import { useEffect, useRef } from 'react';
import { CheckCircle, AlertTriangle, Zap, Clock } from 'lucide-react';

const ICONS = {
  met: <CheckCircle size={11} color="#10b981" />,
  miss: <AlertTriangle size={11} color="#ef4444" />,
  preempt: <Zap size={11} color="#6366f1" />,
  info: <Clock size={11} color="#9ca3af" />,
};

const COLORS = {
  met: '#10b981',
  miss: '#ef4444',
  preempt: '#6366f1',
  info: 'var(--muted)',
};

export default function EventLog({ logs, currentTime }) {
  const endRef = useRef(null);
  const visible = logs.filter(l => l.t <= currentTime);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [visible.length]);

  if (!visible.length) {
    return (
      <div style={{
        height: 130, display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: 'var(--muted)', fontSize: 12, fontStyle: 'italic',
      }}>
        Run the simulation to see events
      </div>
    );
  }

  return (
    <div style={{
      height: 130, overflowY: 'auto', fontFamily: 'var(--font-mono, "Fira Code", monospace)',
      fontSize: 11, lineHeight: 1.9, display: 'flex', flexDirection: 'column',
    }}>
      {visible.map((entry, i) => (
        <div
          key={i}
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '0 2px',
            opacity: i < visible.length - 10 ? 0.5 : 1,
          }}
        >
          {ICONS[entry.type] || ICONS.info}
          <span style={{ color: 'var(--muted)', minWidth: 40 }}>t={entry.t}</span>
          <span style={{ color: COLORS[entry.type] || 'var(--fg)' }}>{entry.msg}</span>
        </div>
      ))}
      <div ref={endRef} />
    </div>
  );
}
