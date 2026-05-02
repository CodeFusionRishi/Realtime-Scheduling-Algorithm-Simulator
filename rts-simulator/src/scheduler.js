// ─── Scheduling Engine ────────────────────────────────────────────────────────

export const TASK_COLORS = [
  { bg: '#6366f1', light: 'rgba(99,102,241,.15)', border: '#4f46e5' },
  { bg: '#f97316', light: 'rgba(249,115,22,.15)',  border: '#ea580c' },
  { bg: '#10b981', light: 'rgba(16,185,129,.15)',  border: '#059669' },
  { bg: '#ec4899', light: 'rgba(236,72,153,.15)',  border: '#db2777' },
  { bg: '#8b5cf6', light: 'rgba(139,92,246,.15)',  border: '#7c3aed' },
  { bg: '#14b8a6', light: 'rgba(20,184,166,.15)',  border: '#0d9488' },
];

function gcd(a, b) { return b === 0 ? a : gcd(b, a % b); }
function lcm(a, b) { return (a / gcd(a, b)) * b; }

export function computeHyperperiod(tasks, cap = 240) {
  if (!tasks.length) return 0;
  return Math.min(tasks.reduce((h, t) => lcm(h, t.period), 1), cap);
}

export function computeUtilization(tasks) {
  return tasks.reduce((s, t) => s + t.exec / t.period, 0);
}

export function rmSchedulabilityBound(n) {
  return n * (Math.pow(2, 1 / n) - 1);
}

/**
 * Run full schedule simulation.
 * Returns { segments, deadlineMarkers, stats, log }
 */
export function runSchedule(tasks, algo) {
  if (!tasks.length) return { segments: [], deadlineMarkers: [], stats: {}, log: [] };

  const H = computeHyperperiod(tasks);
  const segments = [];
  const deadlineMarkers = [];
  const log = [];
  const stats = { missed: 0, met: 0, preemptions: 0, idleTime: 0 };

  // Build all job instances up front
  let instances = [];
  tasks.forEach((t, ti) => {
    for (let rel = 0; rel < H; rel += t.period) {
      instances.push({
        taskIdx: ti,
        released: rel,
        deadline: rel + t.deadline,
        remaining: t.exec,
        done: false,
        key: `T${ti + 1}@${rel}`,
        // track if we've added a deadline marker
        markerAdded: false,
      });
    }
  });

  // Collect all future event times
  function getNextEvents(t) {
    const evs = new Set();
    instances.forEach(j => {
      if (!j.done) {
        if (j.released > t) evs.add(j.released);
        if (j.released <= t && j.remaining > 0) evs.add(t + j.remaining);
        if (j.deadline > t) evs.add(j.deadline);
      }
    });
    tasks.forEach(tk => {
      for (let r = t + tk.period - ((t % tk.period) || tk.period); r <= H; r += tk.period) {
        if (r > t) evs.add(r); break;
      }
    });
    evs.add(H);
    return [...evs].filter(e => e > t).sort((a, b) => a - b);
  }

  let t = 0;
  let prevRunIdx = -2;

  while (t < H) {
    const ready = instances.filter(j => j.released <= t && !j.done && j.remaining > 0);

    let chosen = null;
    if (algo === 'RM') {
      ready.sort((a, b) => tasks[a.taskIdx].period - tasks[b.taskIdx].period);
      chosen = ready[0] || null;
    } else if (algo === 'EDF') {
      ready.sort((a, b) => a.deadline - b.deadline);
      chosen = ready[0] || null;
    } else if (algo === 'FIFO') {
      ready.sort((a, b) => a.released - b.released);
      chosen = ready[0] || null;
    } else if (algo === 'LST') {
      // Least Slack Time
      ready.sort((a, b) => {
        const slackA = a.deadline - t - a.remaining;
        const slackB = b.deadline - t - b.remaining;
        return slackA - slackB;
      });
      chosen = ready[0] || null;
    }

    const runIdx = chosen ? chosen.taskIdx : -1;

    if (runIdx !== -2 && runIdx !== prevRunIdx && prevRunIdx !== -2 && runIdx !== -1) {
      stats.preemptions++;
      log.push({ t, type: 'preempt', msg: `T${prevRunIdx + 1} preempted by T${runIdx + 1} at t=${t}` });
    }
    prevRunIdx = runIdx;

    const evs = getNextEvents(t);
    const nextT = evs[0];
    if (!nextT || nextT <= t) break;

    const step = nextT - t;
    segments.push({ t, end: nextT, taskIdx: runIdx, step });

    if (runIdx === -1) {
      stats.idleTime += step;
    } else {
      chosen.remaining -= step;
      if (chosen.remaining <= 0.001) {
        chosen.done = true;
        const met = nextT <= chosen.deadline + 0.001;
        if (met) {
          stats.met++;
          log.push({ t: nextT, type: 'met', msg: `T${chosen.taskIdx + 1} completed at t=${nextT} (deadline=${chosen.deadline}) ✓` });
        } else {
          stats.missed++;
          log.push({ t: nextT, type: 'miss', msg: `T${chosen.taskIdx + 1} completed LATE at t=${nextT} (deadline=${chosen.deadline}) ✗` });
        }
      }
    }

    // Check for deadline misses at this time point
    instances.forEach(j => {
      if (!j.done && j.remaining > 0 && Math.abs(j.deadline - nextT) < 0.001) {
        // still running past deadline
        deadlineMarkers.push({ t: j.deadline, taskIdx: j.taskIdx, missed: true, key: `miss-${j.key}` });
        stats.missed++;
        j.done = true;
        log.push({ t: nextT, type: 'miss', msg: `T${j.taskIdx + 1} MISSED deadline at t=${nextT} ✗` });
      } else if (!j.markerAdded && Math.abs(j.deadline - nextT) < 0.001) {
        deadlineMarkers.push({ t: j.deadline, taskIdx: j.taskIdx, missed: false, key: `dl-${j.key}` });
        j.markerAdded = true;
      }
    });

    // Add deadline markers for deadlines falling at this time
    instances.forEach(j => {
      if (!j.markerAdded && j.deadline === nextT && j.done && j.remaining <= 0) {
        deadlineMarkers.push({ t: j.deadline, taskIdx: j.taskIdx, missed: false, key: `dlm-${j.key}` });
        j.markerAdded = true;
      }
    });

    t = nextT;
    if (segments.length > 5000) break;
  }

  return { segments, deadlineMarkers, stats, log, hyperperiod: H };
}
