import { toKg } from '../analytics/stats';

// Datos del informe calculados en el cliente: sirven para las tablas del PDF y como contexto para la IA

export const TIMEFRAME_LABELS = { todo: 'Todo el historial', dia: 'Hoy', semana: 'Esta semana', mes: 'Este mes', 'año': 'Este año' };

const MAX_EXERCISES = 25;
const MAX_BODY_POINTS = 40;
const MAX_WEEKS = 16;
const DAY_MS = 86_400_000;

const logTime = (log) => new Date(log.created_at || log.date);
const dayStr = (date) => date.toLocaleDateString('sv-SE');
const setsDone = (log) => log.completedSets || log.sets || 0;
const epley = (weight, reps) => (reps <= 1 ? weight : weight * (1 + reps / 30));
const round1 = (n) => Math.round(n * 10) / 10;
const pctChange = (from, to) => (from > 0 ? Math.round(((to - from) / from) * 1000) / 10 : null);
const brief = (log) => ({
    date: dayStr(logTime(log)),
    weight: log.weight,
    unit: log.unit || 'kg',
    reps: log.reps,
    sets: log.sets || 4,
    completedSets: log.completedSets || 0,
});

// Inicio del periodo y del periodo anterior de la misma duración (null en "todo")
export function periodRange(timeframe, now = new Date()) {
    const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
    if (timeframe === 'dia') return { start: new Date(y, m, d), prevStart: new Date(y, m, d - 1) };
    if (timeframe === 'semana') {
        const offset = (now.getDay() || 7) - 1;
        return { start: new Date(y, m, d - offset), prevStart: new Date(y, m, d - offset - 7) };
    }
    if (timeframe === 'mes') return { start: new Date(y, m, 1), prevStart: new Date(y, m - 1, 1) };
    if (timeframe === 'año') return { start: new Date(y, 0, 1), prevStart: new Date(y - 1, 0, 1) };
    return { start: new Date(0), prevStart: null };
}

function totals(logs) {
    return {
        daysTrained: new Set(logs.map(l => dayStr(logTime(l)))).size,
        logs: logs.length,
        sets: logs.reduce((sum, l) => sum + setsDone(l), 0),
        volumeKg: Math.round(logs.reduce((sum, l) => sum + toKg(l) * (l.reps || 0) * setsDone(l), 0)),
    };
}

function consistency(periodLogs, start, now) {
    const days = [...new Set(periodLogs.map(l => dayStr(logTime(l))))].sort();
    if (days.length === 0) return { avgDaysPerWeek: 0, longestGapDays: null, daysSinceLastWorkout: null };

    // En "todo" el periodo empieza el primer día entrenado, no en 1970
    const from = Math.max(start.getTime(), new Date(`${days[0]}T00:00:00`).getTime());
    const weeks = Math.max(1, (now - from) / (7 * DAY_MS));
    let longestGap = 0;
    for (let i = 1; i < days.length; i++) {
        const gap = Math.round((new Date(`${days[i]}T00:00:00`) - new Date(`${days[i - 1]}T00:00:00`)) / DAY_MS) - 1;
        longestGap = Math.max(longestGap, gap);
    }
    return {
        avgDaysPerWeek: round1(days.length / weeks),
        longestGapDays: longestGap,
        daysSinceLastWorkout: Math.floor((now - new Date(`${days[days.length - 1]}T00:00:00`)) / DAY_MS),
    };
}

function exerciseProgress(periodLogs, allLogs, routines, catalog, start, now) {
    const byExercise = new Map();
    periodLogs.forEach(log => {
        if (!byExercise.has(log.exerciseId)) byExercise.set(log.exerciseId, []);
        byExercise.get(log.exerciseId).push(log);
    });

    const located = new Map();
    routines.forEach(r => r.exercises?.forEach(e => located.set(e.id, { name: e.name, routine: r.name, target: e.target_reps })));

    return [...byExercise].map(([exerciseId, exLogs]) => {
        const sorted = [...exLogs].sort((a, b) => logTime(a) - logTime(b));
        const first = sorted[0];
        const last = sorted[sorted.length - 1];
        const info = located.get(exerciseId) || { name: 'Ejercicio borrado', routine: '' };
        const meta = catalog.get(info.name.toLowerCase());

        // Las placas no se convierten a kg: solo se comparan entre sí
        const comparable = sorted.filter(l => l.unit !== 'placas');
        const pool = comparable.length > 0 ? comparable : sorted;
        const best = pool.reduce((b, l) => (toKg(l) > toKg(b) ? l : b), pool[0]);
        const e1rm = (l) => epley(toKg(l), l.reps || 0);
        const firstE1rm = e1rm(pool[0]);
        const lastE1rm = e1rm(pool[pool.length - 1]);

        const before = allLogs.filter(l => l.exerciseId === exerciseId && logTime(l) < start && l.unit !== 'placas');
        const bestBefore = before.reduce((max, l) => Math.max(max, e1rm(l)), 0);
        const plannedSets = sorted.reduce((sum, l) => sum + (l.sets || 4), 0);

        return {
            name: info.name,
            routine: info.routine,
            targetReps: info.target,
            bodyPart: meta?.bodyPart,
            muscle: meta?.target,
            sessions: new Set(sorted.map(l => dayStr(logTime(l)))).size,
            first: brief(first),
            last: brief(last),
            best: brief(best),
            est1RMFirstKg: round1(firstE1rm),
            est1RMLastKg: round1(lastE1rm),
            est1RMChangePct: pool.length > 1 ? pctChange(firstE1rm, lastE1rm) : null,
            newRecordInPeriod: before.length > 0 && sorted.some(l => l.unit !== 'placas' && e1rm(l) > bestBefore),
            completionRatePct: plannedSets > 0 ? Math.round((sorted.reduce((sum, l) => sum + (l.completedSets || 0), 0) / plannedSets) * 100) : null,
            daysSinceLast: Math.floor((now - logTime(last)) / DAY_MS),
            recent: sorted.slice(-6).map(brief),
            notes: sorted.filter(l => l.notes).slice(-3).map(l => ({ date: dayStr(logTime(l)), note: l.notes })),
        };
    })
        .sort((a, b) => b.sessions - a.sessions)
        .slice(0, MAX_EXERCISES);
}

// Reparte n puntos a lo largo de la lista conservando el primero y el último
function sample(list, n) {
    if (list.length <= n) return list;
    return Array.from({ length: n }, (_, i) => list[Math.round((i * (list.length - 1)) / (n - 1))]);
}

function bodyEvolution(periodMeasurements, startWeight) {
    const sorted = [...periodMeasurements].sort((a, b) => new Date(a.date) - new Date(b.date));
    const entries = sorted.map(m => ({ date: dayStr(new Date(m.date)), weightKg: m.weight ? Number(m.weight) : null, ...(m.data || {}) }));
    const withWeight = entries.filter(e => e.weightKg);

    const keys = new Set();
    entries.forEach(e => Object.keys(e).forEach(k => { if (k !== 'date' && k !== 'weightKg') keys.add(k); }));
    const measureChanges = [...keys].map(key => {
        const values = entries.filter(e => e[key] != null && e[key] !== '').map(e => Number(e[key]));
        return values.length > 1 ? { measure: key, fromCm: values[0], toCm: values[values.length - 1], changeCm: round1(values[values.length - 1] - values[0]) } : null;
    }).filter(Boolean);

    const firstWeight = withWeight[0]?.weightKg ?? null;
    const lastWeight = withWeight[withWeight.length - 1]?.weightKg ?? null;
    return {
        records: entries.length,
        profileStartWeightKg: startWeight ? Number(startWeight) : null,
        firstWeightKg: firstWeight,
        lastWeightKg: lastWeight,
        weightChangeKg: firstWeight != null && lastWeight != null ? round1(lastWeight - firstWeight) : null,
        measureChanges,
        entries: sample(entries, MAX_BODY_POINTS),
    };
}

function weeklyTrend(periodLogs) {
    const weeks = new Map();
    periodLogs.forEach(log => {
        const d = logTime(log);
        const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() || 7) - 1));
        const key = dayStr(monday);
        const w = weeks.get(key) ?? { days: new Set(), sets: 0, volumeKg: 0 };
        w.days.add(dayStr(d));
        w.sets += setsDone(log);
        w.volumeKg += toKg(log) * (log.reps || 0) * setsDone(log);
        weeks.set(key, w);
    });
    return [...weeks]
        .map(([weekStart, w]) => ({ weekStart, days: w.days.size, sets: w.sets, volumeKg: Math.round(w.volumeKg) }))
        .sort((a, b) => a.weekStart.localeCompare(b.weekStart))
        .slice(-MAX_WEEKS);
}

export function buildReportData({ timeframe, profile, logs, measurements, routines, sessions, catalog = new Map(), now = new Date() }) {
    const { start, prevStart } = periodRange(timeframe, now);
    const periodLogs = logs.filter(l => logTime(l) >= start);
    const periodMeasurements = measurements.filter(m => new Date(m.date) >= start);
    const periodSessions = (sessions || []).filter(s => new Date(s.startedAt) >= start);
    const previousLogs = prevStart ? logs.filter(l => logTime(l) >= prevStart && logTime(l) < start) : null;

    const loggedIds = new Set(periodLogs.map(l => l.exerciseId));
    const notTrained = routines
        .filter(r => r.is_active !== false)
        .flatMap(r => (r.exercises || []).filter(e => e.is_active !== false && !loggedIds.has(e.id)).map(e => `${e.name} (${r.name})`));

    return {
        profile: {
            name: profile.name || undefined,
            age: profile.age || undefined,
            heightCm: profile.height || undefined,
            startWeightKg: profile.weight || undefined,
            startDate: profile.start_date || undefined,
            goal: profile.goal,
            observations: profile.observations || undefined,
        },
        period: { label: TIMEFRAME_LABELS[timeframe], from: timeframe === 'todo' ? null : dayStr(start), to: dayStr(now) },
        totals: totals(periodLogs),
        previousPeriod: previousLogs ? totals(previousLogs) : null,
        consistency: consistency(periodLogs, start, now),
        sessions: {
            count: periodSessions.length,
            avgMinutes: periodSessions.length ? Math.round(periodSessions.reduce((sum, s) => sum + (s.duration_minutes || 0), 0) / periodSessions.length) : null,
        },
        exercises: exerciseProgress(periodLogs, logs, routines, catalog, start, now),
        notTrainedInPeriod: notTrained.slice(0, 30),
        weekly: weeklyTrend(periodLogs),
        body: bodyEvolution(periodMeasurements, profile.weight),
    };
}
