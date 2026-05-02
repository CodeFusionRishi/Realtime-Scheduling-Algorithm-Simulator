import { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, SkipForward, RefreshCw, ChevronDown } from 'lucide-react';
import GanttChart from './GanttChart';
import TaskEditor from './TaskEditor';
import StatsPanel from './StatsPanel';
import EventLog from './EventLog';
import { runSchedule, computeHyperperiod, TASK_COLORS } from './scheduler';

const ALGOS = [
  { id: 'RM', label: 'Rate Monotonic', short: 'RM' },
  { id: 'EDF', label: 'Earliest Deadline First', short: 'EDF' },
  { id: 'LST', label: 'Least Slack Time', short: 'LST' },
  { id: 'FIFO', label: 'First-In First-Out', short: 'FIFO' },
];

const DEFAULT_TASKS = [
  { id: 1, period: 20, exec: 5, deadline: 20 },
  { id: 2, period: 30, exec: 8, deadline: 30 },
  { id: 3, period: 60, exec: 12, deadline: 60 },
];

export default function App() {
  const [algo, setAlgo] = useState('RM');
  const [tasks, setTasks] = useState(DEFAULT_TASKS);
  const [simResult, setSimResult] = useState(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(5);
  const [showAlgoMenu, setShowAlgoMenu] = useState(false);
  const [tab, setTab] = useState('gantt');
  const timerRef = useRef(null);
  const isDark = matchMedia('(prefers-color-scheme: dark)').matches;

  // Build schedule whenever tasks or algo change
  useEffect(() => {
    const result = runSchedule(tasks, algo);
    setSimResult(result);
    setCurrentTime(0);
    setPlaying(false);
  }, [tasks, algo]);

  const hyperperiod = computeHyperperiod(tasks);

  // Animation loop
  const advance = useCallback(() => {
    if (!simResult) return;
    const H = simResult.hyperperiod;
    setCurrentTime(prev => {
      const next = prev + speed * 0.8;
      if (next >= H) {
        setPlaying(false);
        return H;
      }
      return next;
    });
  }, [simResult, speed]);

  useEffect(() => {
    if (playing) {
      timerRef.current = setInterval(advance, 60);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [playing, advance]);

  function togglePlay() {
    if (!simResult) return;
    if (currentTime >= simResult.hyperperiod) {
      setCurrentTime(0);
      setPlaying(true);
      return;
    }
    setPlaying(p => !p);
  }

  function stepForward() {
    if (!simResult) return;
    const H = simResult.hyperperiod;
    // Jump to next segment end
    const nextSeg = simResult.segments.find(s => s.end > currentTime + 0.1);
    if (nextSeg) setCurrentTime(Math.min(nextSeg.end, H));
    else setCurrentTime(H);
    setPlaying(false);
  }

  function reset() {
    setCurrentTime(0);
    setPlaying(false);
  }

  const currentSeg = simResult?.segments.find(s => s.t <= currentTime && s.end > currentTime);
  const activeTask = currentSeg && currentSeg.taskIdx >= 0 ? tasks[currentSeg.taskIdx] : null;
  const activeColor = activeTask ? TASK_COLORS[tasks.indexOf(activeTask) % TASK_COLORS.length] : null;

  const currentAlgo = ALGOS.find(a => a.id === algo);

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--bg)',
      color: 'var(--fg)',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: 13,
    }}>
      {/* Top bar */}
      <header style={{
        borderBottom: '1px solid var(--border)',
        padding: '0 24px',
        height: 52,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'sticky', top: 0, zIndex: 100,
        background: 'var(--bg)',
        backdropFilter: 'blur(8px)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 8,
            background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <span style={{ fontSize: 14 }}>⏱</span>
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1 }}>RT Scheduler</div>
            <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 2 }}>Real-Time Scheduling Simulator</div>
          </div>
        </div>

        {/* Active task indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {activeTask ? (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 7,
              background: activeColor.light,
              border: `1px solid ${activeColor.border}`,
              borderRadius: 20, padding: '4px 12px',
            }}>
              <div style={{ width: 7, height: 7, borderRadius: '50%', background: activeColor.bg, animation: 'pulse 1s infinite' }} />
              <span style={{ fontSize: 12, fontWeight: 500, color: activeColor.bg }}>
                T{tasks.indexOf(activeTask) + 1} running
              </span>
            </div>
          ) : (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 7,
              background: 'var(--bg2)', border: '1px solid var(--border)',
              borderRadius: 20, padding: '4px 12px',
            }}>
              <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--muted)' }} />
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                {currentTime >= hyperperiod ? 'Complete' : 'Idle / Stopped'}
              </span>
            </div>
          )}

          <div style={{
            fontSize: 12, fontFamily: 'monospace', fontWeight: 500,
            background: 'var(--bg2)', border: '1px solid var(--border)',
            borderRadius: 8, padding: '4px 10px', color: '#6366f1',
          }}>
            t = {Math.round(currentTime)} ms
          </div>
        </div>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: 0, minHeight: 'calc(100vh - 52px)' }}>
        {/* Left sidebar */}
        <aside style={{
          borderRight: '1px solid var(--border)',
          overflowY: 'auto',
          padding: '16px',
          display: 'flex', flexDirection: 'column', gap: 20,
        }}>

          {/* Algorithm picker */}
          <div>
            <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '.5px', color: 'var(--muted)', marginBottom: 8 }}>Algorithm</div>
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => setShowAlgoMenu(m => !m)}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  background: 'rgba(99,102,241,.1)', border: '1px solid rgba(99,102,241,.3)',
                  borderRadius: 8, padding: '9px 12px', cursor: 'pointer',
                  color: '#6366f1', fontWeight: 600, fontSize: 13, fontFamily: 'inherit',
                }}
              >
                <span>{currentAlgo?.label}</span>
                <ChevronDown size={14} style={{ transition: 'transform .2s', transform: showAlgoMenu ? 'rotate(180deg)' : '' }} />
              </button>
              {showAlgoMenu && (
                <div style={{
                  position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50,
                  background: 'var(--bg)', border: '1px solid var(--border)',
                  borderRadius: 8, overflow: 'hidden', marginTop: 4,
                  boxShadow: '0 8px 24px rgba(0,0,0,.15)',
                }}>
                  {ALGOS.map(a => (
                    <button
                      key={a.id}
                      onClick={() => { setAlgo(a.id); setShowAlgoMenu(false); }}
                      style={{
                        width: '100%', textAlign: 'left', display: 'block',
                        padding: '9px 12px', background: a.id === algo ? 'rgba(99,102,241,.08)' : 'none',
                        border: 'none', cursor: 'pointer', fontSize: 13, fontFamily: 'inherit',
                        color: a.id === algo ? '#6366f1' : 'var(--fg)',
                        fontWeight: a.id === algo ? 600 : 400,
                        borderBottom: '1px solid var(--border)',
                      }}
                    >
                      <div>{a.label}</div>
                      <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 2 }}>
                        {a.id === 'RM' && 'Fixed priority · optimal'}
                        {a.id === 'EDF' && 'Dynamic priority · optimal'}
                        {a.id === 'LST' && 'Dynamic · laxity-based'}
                        {a.id === 'FIFO' && 'Non-preemptive · arrival order'}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Task Editor */}
          <div>
            <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '.5px', color: 'var(--muted)', marginBottom: 10 }}>Task Set</div>
            <TaskEditor tasks={tasks} setTasks={setTasks} />
          </div>

          {/* Playback controls */}
          <div>
            <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '.5px', color: 'var(--muted)', marginBottom: 10 }}>Controls</div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
              <button onClick={togglePlay} style={{
                flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                background: '#6366f1', border: 'none', borderRadius: 8, padding: '9px',
                color: '#fff', fontWeight: 500, cursor: 'pointer', fontSize: 12, fontFamily: 'inherit',
              }}>
                {playing ? <><Pause size={13} /> Pause</> : <><Play size={13} /> {currentTime >= hyperperiod ? 'Replay' : 'Play'}</>}
              </button>
              <button onClick={stepForward} title="Step to next segment" style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8,
                padding: '9px 12px', cursor: 'pointer', color: 'var(--fg)',
              }}>
                <SkipForward size={13} />
              </button>
              <button onClick={reset} title="Reset" style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 8,
                padding: '9px 12px', cursor: 'pointer', color: 'var(--fg)',
              }}>
                <RefreshCw size={13} />
              </button>
            </div>

            {/* Speed slider */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--muted)' }}>
                <span>Playback speed</span>
                <span style={{ fontWeight: 600, color: 'var(--fg)' }}>{speed}×</span>
              </div>
              <input type="range" min={1} max={20} step={1} value={speed}
                onChange={e => setSpeed(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </div>

            {/* Progress bar */}
            <div style={{ marginTop: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--muted)', marginBottom: 4 }}>
                <span>Progress</span>
                <span>{hyperperiod > 0 ? Math.round(currentTime / hyperperiod * 100) : 0}%</span>
              </div>
              <div style={{ height: 4, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
                <div style={{
                  height: '100%', borderRadius: 2,
                  width: `${hyperperiod > 0 ? Math.min(currentTime / hyperperiod * 100, 100) : 0}%`,
                  background: 'linear-gradient(90deg, #6366f1, #8b5cf6)',
                  transition: 'width .1s',
                }} />
              </div>
            </div>
          </div>

          <StatsPanel tasks={tasks} algo={algo} simResult={simResult} simTime={currentTime} />
        </aside>

        {/* Main content */}
        <main style={{ overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* Tabs */}
          <div style={{ display: 'flex', gap: 2, background: 'var(--bg2)', borderRadius: 10, padding: 3, width: 'fit-content' }}>
            {['gantt', 'analysis', 'comparison'].map(t => (
              <button key={t} onClick={() => setTab(t)} style={{
                padding: '6px 16px', borderRadius: 8, border: 'none', cursor: 'pointer',
                background: tab === t ? 'var(--bg)' : 'transparent',
                color: tab === t ? 'var(--fg)' : 'var(--muted)',
                fontWeight: tab === t ? 600 : 400, fontSize: 12, fontFamily: 'inherit',
                boxShadow: tab === t ? '0 1px 4px rgba(0,0,0,.1)' : 'none',
                transition: 'all .15s',
                textTransform: 'capitalize',
              }}>
                {t === 'gantt' ? 'Gantt Chart' : t === 'analysis' ? 'Timeline Analysis' : 'RM vs EDF'}
              </button>
            ))}
          </div>

          {tab === 'gantt' && (
            <>
              {/* Gantt */}
              <div style={{
                background: 'var(--bg)', border: '1px solid var(--border)',
                borderRadius: 12, padding: '16px 16px 12px', overflow: 'hidden',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>Gantt Chart</div>
                  <div style={{ fontSize: 11, color: 'var(--muted)' }}>Hyperperiod: {hyperperiod}ms</div>
                </div>
                <GanttChart
                  tasks={tasks}
                  segments={simResult?.segments || []}
                  deadlineMarkers={simResult?.deadlineMarkers || []}
                  currentTime={currentTime}
                  hyperperiod={hyperperiod}
                />
                {/* Legend */}
                <div style={{ display: 'flex', gap: 14, marginTop: 12, flexWrap: 'wrap' }}>
                  {tasks.map((t, i) => {
                    const c = TASK_COLORS[i % TASK_COLORS.length];
                    return (
                      <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--muted)' }}>
                        <div style={{ width: 10, height: 10, borderRadius: 3, background: c.bg }} />
                        T{i + 1} (P={t.period}, E={t.exec})
                      </div>
                    );
                  })}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--muted)' }}>
                    <div style={{ width: 2, height: 10, borderLeft: '2px dashed rgba(150,150,150,.5)' }} />
                    Deadline
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: '#ef4444' }}>
                    <div style={{ width: 2, height: 10, borderLeft: '2px solid #ef4444' }} />
                    Missed
                  </div>
                </div>
              </div>

              {/* Event log */}
              <div style={{
                background: 'var(--bg)', border: '1px solid var(--border)',
                borderRadius: 12, padding: '14px 16px',
              }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>Event Log</div>
                <EventLog logs={simResult?.log || []} currentTime={currentTime} />
              </div>
            </>
          )}

          {tab === 'analysis' && (
            <TimelineAnalysis tasks={tasks} simResult={simResult} currentTime={currentTime} />
          )}

          {tab === 'comparison' && (
            <AlgoComparison tasks={tasks} />
          )}
        </main>
      </div>

      <style>{`
        :root {
          --bg: #ffffff; --bg2: #f9fafb; --fg: #111827;
          --muted: #9ca3af; --border: #e5e7eb;
        }
        @media (prefers-color-scheme: dark) {
          :root { --bg: #0f0f11; --bg2: #18181b; --fg: #f4f4f5; --muted: #71717a; --border: #27272a; }
        }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: var(--bg); }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.4} }
        input[type=range] {
          -webkit-appearance: none; height: 4px;
          background: var(--border); border-radius: 2; cursor: pointer;
        }
        input[type=range]::-webkit-slider-thumb {
          -webkit-appearance: none; width: 14px; height: 14px;
          border-radius: 50%; background: #6366f1; cursor: pointer;
        }
        ::-webkit-scrollbar { width: 5px; height: 5px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }
      `}</style>
    </div>
  );
}

// ─── Timeline Analysis Tab ────────────────────────────────────────────────────
function TimelineAnalysis({ tasks, simResult, currentTime }) {
  if (!simResult) return null;
  const { segments, stats, hyperperiod: H } = simResult;

  const taskTime = tasks.map((_, ti) =>
    segments.filter(s => s.taskIdx === ti && s.end <= currentTime).reduce((a, s) => a + s.step, 0)
  );
  const idleTime = segments.filter(s => s.taskIdx < 0 && s.end <= currentTime).reduce((a, s) => a + s.step, 0);
  const totalTime = Math.min(currentTime, H);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 12, padding: 16 }}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 14 }}>CPU Time Distribution</div>
        <div style={{ display: 'flex', height: 28, borderRadius: 6, overflow: 'hidden', gap: 1 }}>
          {tasks.map((t, i) => {
            const frac = totalTime > 0 ? taskTime[i] / totalTime : 0;
            const color = TASK_COLORS[i % TASK_COLORS.length];
            return frac > 0.01 ? (
              <div key={t.id} style={{
                flex: frac, background: color.bg, display: 'flex',
                alignItems: 'center', justifyContent: 'center',
                fontSize: 10, fontWeight: 600, color: '#fff', minWidth: 0,
                transition: 'flex .3s',
              }}>
                {frac > 0.08 ? `T${i + 1} ${(frac * 100).toFixed(0)}%` : ''}
              </div>
            ) : null;
          })}
          {idleTime > 0 && (
            <div style={{
              flex: totalTime > 0 ? idleTime / totalTime : 0,
              background: 'var(--bg2)', border: '1px solid var(--border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 10, color: 'var(--muted)', minWidth: 0, transition: 'flex .3s',
            }}>
              {totalTime > 0 && idleTime / totalTime > 0.08 ? `Idle ${(idleTime / totalTime * 100).toFixed(0)}%` : ''}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
          {tasks.map((t, i) => {
            const frac = totalTime > 0 ? taskTime[i] / totalTime : 0;
            const color = TASK_COLORS[i % TASK_COLORS.length];
            return (
              <div key={t.id} style={{ display: 'grid', gridTemplateColumns: '60px 1fr 60px 60px', gap: 8, alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <div style={{ width: 8, height: 8, borderRadius: 2, background: color.bg, flexShrink: 0 }} />
                  <span style={{ fontSize: 12, fontWeight: 600 }}>T{i + 1}</span>
                </div>
                <div style={{ height: 5, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${frac * 100}%`, background: color.bg, borderRadius: 3, transition: 'width .3s' }} />
                </div>
                <span style={{ fontSize: 11, color: 'var(--muted)', textAlign: 'right' }}>{taskTime[i].toFixed(0)}ms</span>
                <span style={{ fontSize: 11, color: 'var(--muted)', textAlign: 'right' }}>{(frac * 100).toFixed(1)}%</span>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 12, padding: 16 }}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>Task Parameters</div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)' }}>
              {['Task', 'Period', 'WCET', 'Deadline', 'Utilization', 'Priority (RM)'].map(h => (
                <th key={h} style={{ padding: '6px 10px', textAlign: 'left', fontWeight: 500, color: 'var(--muted)', fontSize: 10, textTransform: 'uppercase', letterSpacing: '.4px' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tasks.map((t, i) => {
              const u = t.exec / t.period;
              const color = TASK_COLORS[i % TASK_COLORS.length];
              const sortedByPeriod = [...tasks].sort((a, b) => a.period - b.period);
              const rmPriority = sortedByPeriod.indexOf(t) + 1;
              return (
                <tr key={t.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '8px 10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div style={{ width: 8, height: 8, borderRadius: 2, background: color.bg }} />
                      <span style={{ fontWeight: 600 }}>T{i + 1}</span>
                    </div>
                  </td>
                  <td style={{ padding: '8px 10px' }}>{t.period}ms</td>
                  <td style={{ padding: '8px 10px' }}>{t.exec}ms</td>
                  <td style={{ padding: '8px 10px' }}>{t.deadline}ms</td>
                  <td style={{ padding: '8px 10px' }}>
                    <span style={{ color: u > 0.5 ? '#f97316' : '#10b981', fontWeight: 500 }}>
                      {(u * 100).toFixed(1)}%
                    </span>
                  </td>
                  <td style={{ padding: '8px 10px' }}>#{rmPriority}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── RM vs EDF Comparison Tab ─────────────────────────────────────────────────
function AlgoComparison({ tasks }) {
  const rmResult = runSchedule(tasks, 'RM');
  const edfResult = runSchedule(tasks, 'EDF');
  const lstResult = runSchedule(tasks, 'LST');

  const results = [
    { algo: 'RM', label: 'Rate Monotonic', result: rmResult, color: '#6366f1' },
    { algo: 'EDF', label: 'Earliest Deadline First', result: edfResult, color: '#10b981' },
    { algo: 'LST', label: 'Least Slack Time', result: lstResult, color: '#f97316' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
        {results.map(({ algo, label, result, color }) => {
          const { stats } = result;
          const missRate = (stats.met + stats.missed) > 0
            ? ((stats.missed / (stats.met + stats.missed)) * 100).toFixed(0)
            : 0;
          return (
            <div key={algo} style={{
              background: 'var(--bg)', border: `1px solid ${color}30`,
              borderRadius: 12, padding: 14, borderTop: `3px solid ${color}`,
            }}>
              <div style={{ fontSize: 12, fontWeight: 700, color, marginBottom: 4 }}>{algo}</div>
              <div style={{ fontSize: 10, color: 'var(--muted)', marginBottom: 12 }}>{label}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span style={{ color: 'var(--muted)' }}>Missed</span>
                  <span style={{ fontWeight: 600, color: stats.missed > 0 ? '#ef4444' : '#10b981' }}>{stats.missed}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span style={{ color: 'var(--muted)' }}>Met</span>
                  <span style={{ fontWeight: 600, color: '#10b981' }}>{stats.met}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span style={{ color: 'var(--muted)' }}>Preemptions</span>
                  <span style={{ fontWeight: 600 }}>{stats.preemptions}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span style={{ color: 'var(--muted)' }}>Miss rate</span>
                  <span style={{ fontWeight: 600, color: missRate > 0 ? '#ef4444' : '#10b981' }}>{missRate}%</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 12, padding: 16 }}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 14 }}>Side-by-side Gantt (full hyperperiod)</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {results.map(({ algo, label, result, color }) => (
            <div key={algo}>
              <div style={{ fontSize: 11, fontWeight: 600, color, marginBottom: 6 }}>{algo} — {label}</div>
              <GanttChart
                tasks={tasks}
                segments={result.segments}
                deadlineMarkers={result.deadlineMarkers}
                currentTime={result.hyperperiod}
                hyperperiod={result.hyperperiod}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
