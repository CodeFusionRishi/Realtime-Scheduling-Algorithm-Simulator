import { useState } from 'react';
import { Plus, Trash2, Info } from 'lucide-react';
import { TASK_COLORS } from './scheduler';

function NumInput({ value, min, max, onChange, label }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {label && <span style={{ fontSize: 10, color: 'var(--muted)', letterSpacing: '.4px', textTransform: 'uppercase' }}>{label}</span>}
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={e => onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))}
        style={{
          width: 62, padding: '5px 8px', fontSize: 13, fontFamily: 'inherit',
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 6, color: 'var(--fg)', textAlign: 'center',
          outline: 'none', transition: 'border-color .15s',
        }}
        onFocus={e => e.target.style.borderColor = '#6366f1'}
        onBlur={e => e.target.style.borderColor = 'var(--border)'}
      />
    </div>
  );
}

export default function TaskEditor({ tasks, setTasks }) {
  const [hoveredRow, setHoveredRow] = useState(null);

  function updateTask(id, key, val) {
    setTasks(prev => prev.map(t => {
      if (t.id !== id) return t;
      const updated = { ...t, [key]: val };
      // Keep deadline <= period by default if deadline was tied to period
      return updated;
    }));
  }

  function addTask() {
    if (tasks.length >= 6) return;
    const id = Date.now();
    const defaultPeriods = [20, 30, 60, 40, 50, 80];
    const defaultExecs = [5, 8, 12, 6, 10, 15];
    const i = tasks.length;
    setTasks(prev => [...prev, {
      id, name: `T${prev.length + 1}`,
      period: defaultPeriods[i] || 40,
      exec: defaultExecs[i] || 8,
      deadline: defaultPeriods[i] || 40,
    }]);
  }

  function removeTask(id) {
    if (tasks.length <= 1) return;
    setTasks(prev => prev.filter(t => t.id !== id));
  }

  return (
    <div>
      <div style={{
        display: 'grid',
        gridTemplateColumns: '32px 1fr 70px 70px 70px 32px',
        gap: 6,
        alignItems: 'center',
        marginBottom: 8,
        padding: '0 4px',
      }}>
        <span />
        <span style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '.5px', color: 'var(--muted)' }}>Task</span>
        <span style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '.5px', color: 'var(--muted)', textAlign: 'center' }}>Period</span>
        <span style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '.5px', color: 'var(--muted)', textAlign: 'center' }}>WCET</span>
        <span style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '.5px', color: 'var(--muted)', textAlign: 'center' }}>Deadline</span>
        <span />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {tasks.map((task, i) => {
          const color = TASK_COLORS[i % TASK_COLORS.length];
          const isOver = hoveredRow === task.id;
          const util = task.exec / task.period;
          return (
            <div
              key={task.id}
              onMouseEnter={() => setHoveredRow(task.id)}
              onMouseLeave={() => setHoveredRow(null)}
              style={{
                display: 'grid',
                gridTemplateColumns: '32px 1fr 70px 70px 70px 32px',
                gap: 6,
                alignItems: 'center',
                padding: '8px 4px',
                borderRadius: 8,
                background: isOver ? 'var(--bg2)' : 'transparent',
                transition: 'background .12s',
              }}
            >
              {/* Color dot */}
              <div style={{
                width: 24, height: 24, borderRadius: 6,
                background: color.bg, display: 'flex', alignItems: 'center',
                justifyContent: 'center', fontSize: 10, fontWeight: 600, color: '#fff',
              }}>
                {i + 1}
              </div>

              {/* Utilization bar */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div style={{ height: 4, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
                  <div style={{
                    height: '100%', width: `${Math.min(util * 100, 100)}%`,
                    background: util > 0.8 ? '#ef4444' : util > 0.5 ? '#f97316' : color.bg,
                    borderRadius: 2, transition: 'width .3s, background .3s',
                  }} />
                </div>
                <span style={{ fontSize: 10, color: 'var(--muted)' }}>
                  U = {(util * 100).toFixed(0)}%
                </span>
              </div>

              <NumInput value={task.period} min={1} max={200}
                onChange={v => updateTask(task.id, 'period', v)} />
              <NumInput value={task.exec} min={1} max={task.period}
                onChange={v => updateTask(task.id, 'exec', Math.min(v, task.period))} />
              <NumInput value={task.deadline} min={1} max={task.period * 2}
                onChange={v => updateTask(task.id, 'deadline', v)} />

              <button
                onClick={() => removeTask(task.id)}
                disabled={tasks.length <= 1}
                title="Remove task"
                style={{
                  background: 'none', border: 'none', cursor: tasks.length > 1 ? 'pointer' : 'not-allowed',
                  color: tasks.length > 1 ? (isOver ? '#ef4444' : 'var(--muted)') : 'var(--border)',
                  padding: 4, borderRadius: 4, display: 'flex', alignItems: 'center',
                  transition: 'color .15s',
                }}
              >
                <Trash2 size={13} />
              </button>
            </div>
          );
        })}
      </div>

      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border)',
      }}>
        <button
          onClick={addTask}
          disabled={tasks.length >= 6}
          style={{
            display: 'flex', alignItems: 'center', gap: 5,
            background: tasks.length >= 6 ? 'var(--bg2)' : 'rgba(99,102,241,.1)',
            border: '1px solid ' + (tasks.length >= 6 ? 'var(--border)' : 'rgba(99,102,241,.3)'),
            borderRadius: 6, padding: '6px 12px', fontSize: 12, fontFamily: 'inherit',
            color: tasks.length >= 6 ? 'var(--muted)' : '#6366f1',
            cursor: tasks.length >= 6 ? 'not-allowed' : 'pointer', transition: 'all .15s',
          }}
        >
          <Plus size={13} />
          Add Task {tasks.length >= 6 && '(max 6)'}
        </button>

        <div style={{ fontSize: 10, color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 3 }}>
          <Info size={10} />
          ms units
        </div>
      </div>
    </div>
  );
}
