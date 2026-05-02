import { computeUtilization, rmSchedulabilityBound, TASK_COLORS } from './scheduler';
import { CheckCircle, XCircle, AlertCircle } from 'lucide-react';

function StatCard({ label, value, color, sub }) {
  return (
    <div style={{
      background: 'var(--bg2)', borderRadius: 10, padding: '12px 14px',
      display: 'flex', flexDirection: 'column', gap: 4,
    }}>
      <span style={{ fontSize: 10, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.5px' }}>{label}</span>
      <span style={{ fontSize: 22, fontWeight: 600, color: color || 'var(--fg)', lineHeight: 1 }}>{value}</span>
      {sub && <span style={{ fontSize: 10, color: 'var(--muted)' }}>{sub}</span>}
    </div>
  );
}

export default function StatsPanel({ tasks, algo, simResult, simTime }) {
  const util = computeUtilization(tasks);
  const n = tasks.length;
  const rmBound = rmSchedulabilityBound(n);
  const edfBound = 1.0;

  const isSchedRM = util <= rmBound;
  const isSchedEDF = util <= edfBound;
  const currentBound = algo === 'RM' ? rmBound : edfBound;
  const isSchedulable = algo === 'RM' ? isSchedRM : isSchedEDF;

  const { stats = {} } = simResult || {};

  const H = simResult?.hyperperiod || 1;
  const busyRatio = simTime > 0 ? Math.min(simTime / H, 1) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

      {/* Utilization meter */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.5px' }}>CPU Utilization</span>
          <span style={{ fontSize: 13, fontWeight: 600, color: util > 1 ? '#ef4444' : util > currentBound ? '#f97316' : '#10b981' }}>
            {(util * 100).toFixed(1)}%
          </span>
        </div>

        <div style={{ position: 'relative', height: 10, background: 'var(--border)', borderRadius: 5, overflow: 'hidden' }}>
          {/* Utilization fill */}
          <div style={{
            position: 'absolute', left: 0, top: 0, bottom: 0,
            width: `${Math.min(util * 100, 100)}%`,
            background: util > 1 ? '#ef4444' : util > currentBound ? '#f97316' : '#6366f1',
            borderRadius: 5, transition: 'width .4s, background .3s',
          }} />
          {/* RM bound marker */}
          <div style={{
            position: 'absolute', top: 0, bottom: 0,
            left: `${rmBound * 100}%`, width: 2,
            background: '#f97316', opacity: .8,
          }} />
          {/* EDF bound marker (100%) */}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, fontSize: 10, color: 'var(--muted)' }}>
          <span>0%</span>
          <span style={{ color: '#f97316' }}>RM {(rmBound * 100).toFixed(0)}%</span>
          <span>EDF 100%</span>
        </div>
      </div>

      {/* Per-task bars */}
      <div>
        <div style={{ fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.5px', marginBottom: 8 }}>Per-task load</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {tasks.map((t, i) => {
            const u = t.exec / t.period;
            const color = TASK_COLORS[i % TASK_COLORS.length];
            return (
              <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 20, fontSize: 10, fontWeight: 600, color: color.bg }}>T{i+1}</div>
                <div style={{ flex: 1, height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{
                    height: '100%', width: `${Math.min(u * 100, 100)}%`,
                    background: color.bg, borderRadius: 3, transition: 'width .3s',
                  }} />
                </div>
                <div style={{ width: 34, fontSize: 10, color: 'var(--muted)', textAlign: 'right' }}>
                  {(u * 100).toFixed(0)}%
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Schedulability verdict */}
      <div style={{
        padding: '10px 12px', borderRadius: 8,
        background: isSchedulable ? 'rgba(16,185,129,.08)' : 'rgba(239,68,68,.08)',
        border: `1px solid ${isSchedulable ? 'rgba(16,185,129,.2)' : 'rgba(239,68,68,.2)'}`,
        display: 'flex', alignItems: 'flex-start', gap: 8,
      }}>
        {isSchedulable
          ? <CheckCircle size={15} color="#10b981" style={{ flexShrink: 0, marginTop: 1 }} />
          : <XCircle size={15} color="#ef4444" style={{ flexShrink: 0, marginTop: 1 }} />
        }
        <div style={{ fontSize: 12, lineHeight: 1.5 }}>
          <div style={{ fontWeight: 600, color: isSchedulable ? '#10b981' : '#ef4444' }}>
            {isSchedulable ? 'Schedulable' : 'May miss deadlines'}
          </div>
          <div style={{ color: 'var(--muted)', fontSize: 11 }}>
            {algo === 'RM'
              ? `Liu & Layland bound: ${(rmBound * 100).toFixed(1)}%`
              : `EDF optimal bound: 100%`}
          </div>
        </div>
      </div>

      {/* Stats grid */}
      {simResult && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <StatCard
            label="Missed"
            value={stats.missed || 0}
            color={(stats.missed || 0) > 0 ? '#ef4444' : 'var(--fg)'}
          />
          <StatCard
            label="Met"
            value={stats.met || 0}
            color={(stats.met || 0) > 0 ? '#10b981' : 'var(--fg)'}
          />
          <StatCard
            label="Preemptions"
            value={stats.preemptions || 0}
            color="#6366f1"
          />
          <StatCard
            label="Hyperperiod"
            value={`${simResult.hyperperiod}ms`}
          />
        </div>
      )}

      {/* Algorithm explanation */}
      <div style={{
        padding: '10px 12px', borderRadius: 8,
        background: 'var(--bg2)', border: '1px solid var(--border)',
        fontSize: 11, lineHeight: 1.7, color: 'var(--muted)',
      }}>
        {algo === 'RM' && <>
          <strong style={{ color: 'var(--fg)' }}>Rate Monotonic</strong> assigns fixed priorities inversely proportional to period. Shorter period = higher priority. Optimal among fixed-priority algorithms.
        </>}
        {algo === 'EDF' && <>
          <strong style={{ color: 'var(--fg)' }}>Earliest Deadline First</strong> dynamically assigns priorities by absolute deadline. Always picks the job with the soonest deadline. Optimal for preemptive uniprocessor scheduling.
        </>}
        {algo === 'LST' && <>
          <strong style={{ color: 'var(--fg)' }}>Least Slack Time</strong> preempts to the job with the smallest laxity: (deadline − t − remaining). Can cause thrashing near ties.
        </>}
        {algo === 'FIFO' && <>
          <strong style={{ color: 'var(--fg)' }}>First-In First-Out</strong> schedules jobs in arrival order without preemption. Non-optimal for real-time but illustrates priority effects clearly.
        </>}
      </div>
    </div>
  );
}
