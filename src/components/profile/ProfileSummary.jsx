import { useMemo } from 'react';
import { toKg, resolveExName } from '../analytics/stats';
import { fmtNum } from '../../utils/theme';

const DAY_MS = 24 * 60 * 60 * 1000;

const parseLocalDate = (str) => (str ? new Date(`${str.slice(0, 10)}T00:00:00`) : null);

// Lunes (00:00) de la semana de una fecha, como YYYY-MM-DD
const mondayKey = (date) => {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.toLocaleDateString('sv-SE');
};

// Semanas seguidas con al menos un entreno. Sigue viva si aún no has entrenado esta semana pero sí la anterior.
function weekStreak(logs) {
    const weeks = new Set(logs.map(l => mondayKey(new Date(l.created_at || l.date))));
    const cursor = new Date();
    cursor.setHours(0, 0, 0, 0);
    if (!weeks.has(mondayKey(cursor))) cursor.setDate(cursor.getDate() - 7);
    let streak = 0;
    while (weeks.has(mondayKey(cursor))) {
        streak++;
        cursor.setDate(cursor.getDate() - 7);
    }
    return streak;
}

function bmiLabel(bmi) {
    if (bmi < 18.5) return 'Por debajo del rango normal';
    if (bmi < 25) return 'Rango normal';
    if (bmi < 30) return 'Sobrepeso';
    return 'Obesidad';
}

const formatShortDate = (date) => date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

function computeProfileSummary({ user, logs, measurements, routines }) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const start = parseLocalDate(user?.start_date);
    const daysSinceStart = start && start <= today ? Math.floor((today - start) / DAY_MS) : null;

    const trainedDays = new Set(logs.map(l => new Date(l.created_at || l.date).toLocaleDateString('sv-SE'))).size;

    const weighed = measurements
        .filter(m => parseFloat(m.weight) > 0)
        .sort((a, b) => new Date(a.date) - new Date(b.date));
    const latest = weighed[weighed.length - 1];
    const initialWeight = parseFloat(user?.weight) || (weighed[0] ? parseFloat(weighed[0].weight) : null);
    const currentWeight = latest ? parseFloat(latest.weight) : initialWeight;
    const weightChange = initialWeight && currentWeight && latest ? currentWeight - initialWeight : null;

    const heightM = parseFloat(user?.height) / 100;
    const bmi = heightM > 0 && currentWeight ? currentWeight / (heightM * heightM) : null;

    // Mayor peso por ejercicio con al menos una serie hecha
    const best = new Map();
    logs.forEach(log => {
        const sets = log.completedSets ?? log.sets ?? 0;
        const kg = toKg(log);
        if (!log.exerciseId || sets <= 0 || kg <= 0) return;
        const prev = best.get(log.exerciseId);
        if (!prev || kg > prev.kg) best.set(log.exerciseId, { kg, reps: log.reps, date: new Date(log.created_at || log.date) });
    });
    const records = Array.from(best.entries())
        .map(([exId, r]) => ({ ...r, exId, name: resolveExName(routines, exId, null) }))
        .filter(r => r.name)
        .sort((a, b) => b.kg - a.kg)
        .slice(0, 3);

    return {
        daysSinceStart, start, trainedDays, weekStreak: weekStreak(logs),
        initialWeight, currentWeight, weightChange, latestWeighDate: latest ? new Date(latest.date) : null,
        bmi, records,
    };
}

export function ProfileSummary({ user, logs, measurements, routines }) {
    const s = useMemo(
        () => computeProfileSummary({ user, logs, measurements, routines }),
        [user, logs, measurements, routines]
    );

    const changeText = s.weightChange === null
        ? null
        : `${s.weightChange > 0 ? '+' : ''}${fmtNum(s.weightChange, 1)} kg desde el inicio`;

    return (
        <section className="stack" style={{ '--gap': '0.75rem' }} aria-labelledby="profile-summary">
            <div className="section-head"><h2 className="section-title" id="profile-summary">Tu progreso</h2></div>

            <div className="stat-grid stat-grid--2">
                <div className="stat">
                    <p className="stat__label">Desde que empezaste</p>
                    <p className="stat__value">
                        {s.daysSinceStart ?? '—'}{s.daysSinceStart !== null && <span className="stat__unit">{s.daysSinceStart === 1 ? 'día' : 'días'}</span>}
                    </p>
                    <p className="stat__note">{s.start ? `Inicio: ${formatShortDate(s.start)}` : 'Indica tu fecha de inicio abajo.'}</p>
                </div>
                <div className="stat">
                    <p className="stat__label">Días entrenados</p>
                    <p className="stat__value">{s.trainedDays}<span className="stat__unit">{s.trainedDays === 1 ? 'día' : 'días'}</span></p>
                    <p className="stat__note">Con al menos un ejercicio registrado.</p>
                </div>
                <div className="stat">
                    <p className="stat__label">Peso actual</p>
                    <p className="stat__value">
                        {s.currentWeight ? fmtNum(s.currentWeight, 1) : '—'}{s.currentWeight && <span className="stat__unit">kg</span>}
                    </p>
                    <p className="stat__note num">
                        {changeText ?? (s.currentWeight ? 'Registra tu peso en Progreso para ver el cambio.' : 'Añade tu peso inicial abajo.')}
                    </p>
                </div>
                <div className="stat">
                    <p className="stat__label">Semanas seguidas</p>
                    <p className="stat__value" style={{ color: s.weekStreak > 0 ? 'var(--primary)' : undefined }}>
                        {s.weekStreak}<span className="stat__unit">{s.weekStreak === 1 ? 'semana' : 'semanas'}</span>
                    </p>
                    <p className="stat__note">Entrenando al menos un día cada semana.</p>
                </div>
            </div>

            {s.bmi && (
                <div className="stat">
                    <p className="stat__label">Índice de masa corporal</p>
                    <p className="stat__value">{fmtNum(s.bmi, 1)}</p>
                    <p className="stat__note">{bmiLabel(s.bmi)}. Orientativo: no distingue músculo de grasa.</p>
                </div>
            )}

            {s.records.length > 0 && (
                <div className="stack" style={{ '--gap': '0.5rem' }}>
                    <h3 className="field__label" style={{ margin: 0 }}>Tus récords de peso</h3>
                    <div className="list">
                        {s.records.map(r => (
                            <div key={r.exId} className="list-row">
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <p className="list-row__title" style={{ textTransform: 'capitalize' }}>{r.name}</p>
                                    <p className="list-row__meta">{formatShortDate(r.date)}</p>
                                </div>
                                <p className="list-row__title num" style={{ whiteSpace: 'nowrap' }}>
                                    {fmtNum(r.kg, 1)} kg <span className="muted" style={{ fontWeight: 500 }}>× {r.reps}</span>
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
}
