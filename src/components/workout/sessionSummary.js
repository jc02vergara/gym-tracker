import { resolveExName, toKg } from '../analytics/stats';

// El primer registro arranca la sesión automáticamente, así que llega unos ms antes que startedAt
const SESSION_MARGIN_MS = 60_000;

const logTime = (log) => new Date(log.created_at || log.date).getTime();
const setsDone = (log) => log.completedSets || log.sets || 0;
const brief = (log) => ({ weight: log.weight, unit: log.unit || 'kg', reps: log.reps, sets: log.sets, completedSets: log.completedSets || 0 });

// Agrupa por ejercicio los registros de la sesión y los compara con la vez anterior
export function buildSessionData(session, logs, routines) {
    const start = new Date(session.startedAt).getTime() - SESSION_MARGIN_MS;
    const end = new Date(session.endedAt).getTime() + SESSION_MARGIN_MS;
    const sessionLogs = logs
        .filter(l => logTime(l) >= start && logTime(l) <= end)
        .sort((a, b) => logTime(a) - logTime(b));

    const byExercise = new Map();
    sessionLogs.forEach(log => {
        if (!byExercise.has(log.exerciseId)) byExercise.set(log.exerciseId, []);
        byExercise.get(log.exerciseId).push(log);
    });

    const exercises = [...byExercise].map(([exerciseId, exLogs]) => {
        const before = logs.filter(l => l.exerciseId === exerciseId && logTime(l) < start);
        const previous = before.reduce((last, l) => (!last || logTime(l) > logTime(last) ? l : last), null);
        // Récord solo si ya había historial y en unidades comparables (las placas no se convierten)
        const comparable = exLogs.filter(l => l.unit !== 'placas');
        const best = comparable.reduce((b, l) => (!b || toKg(l) > toKg(b) ? l : b), null);
        const prevMax = Math.max(0, ...before.filter(l => l.unit !== 'placas').map(toKg));
        return {
            name: resolveExName(routines, exerciseId),
            sets: exLogs.map(l => ({ ...brief(l), notes: l.notes || undefined })),
            previous: previous ? brief(previous) : null,
            isPR: Boolean(best && before.length > 0 && toKg(best) > prevMax),
            best,
        };
    });

    return {
        routineName: routines.find(r => r.id === session.routineId)?.name || 'Entrenamiento',
        durationMinutes: session.duration_minutes,
        totalSets: sessionLogs.reduce((sum, l) => sum + setsDone(l), 0),
        totalVolumeKg: Math.round(sessionLogs.reduce((sum, l) => sum + toKg(l) * (l.reps || 0) * setsDone(l), 0)),
        exercises,
    };
}
