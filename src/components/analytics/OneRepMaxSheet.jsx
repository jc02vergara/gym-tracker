import { useMemo } from 'react';
import { X } from 'lucide-react';
import { toKg } from './stats';

// Fórmula de Epley; con 1 repetición el 1RM es el propio peso
const epley = (weight, reps) => {
    const w = parseFloat(weight) || 0;
    const r = parseInt(reps) || 0;
    if (w === 0 || r === 0) return 0;
    if (r === 1) return w;
    return w * (1 + (r / 30));
};

// weight/reps viven en AnalyticsView para conservar lo escrito al cerrar y reabrir
export function OneRepMaxSheet({ logs, routines, weight, reps, onWeightChange, onRepsChange, onClose }) {
    const calculated1RM = epley(weight, reps);

    // Ejercicios con al menos un registro, sin duplicados y en orden alfabético
    const userExercises = useMemo(() => {
        const seen = new Set();
        const list = [];
        routines.forEach(r => {
            r.exercises?.forEach(e => {
                if (seen.has(e.id)) return;
                if (logs.some(l => l.exerciseId === e.id && (l.completedSets || l.sets) > 0)) {
                    seen.add(e.id);
                    list.push({ id: e.id, name: e.name });
                }
            });
        });
        return list.sort((a, b) => a.name.localeCompare(b.name));
    }, [routines, logs]);

    const handleSelectHistoricalExercise = (e) => {
        const exerciseLogs = logs.filter(l => l.exerciseId === e.target.value && (l.completedSets || l.sets) > 0);
        if (exerciseLogs.length === 0) return;

        // Best log = max weight, comparing in kg
        const bestLog = exerciseLogs.reduce((max, log) => (toKg(log) > toKg(max) ? log : max), exerciseLogs[0]);
        onWeightChange(bestLog.weight);
        onRepsChange(bestLog.reps);
    };

    return (
        <div className="overlay" onClick={onClose}>
            <div className="sheet stack" style={{ '--gap': '1.25rem' }} role="dialog" aria-modal="true" aria-labelledby="rm-title" onClick={e => e.stopPropagation()}>
                <div className="row row--between">
                    <h2 className="card-title" id="rm-title" style={{ fontSize: '1.25rem' }}>Calculadora de 1RM</h2>
                    <button className="icon-btn" onClick={onClose} aria-label="Cerrar">
                        <X size={22} />
                    </button>
                </div>

                {userExercises.length > 0 && (
                    <label className="field">
                        <span className="field__label">Usar tu mejor marca en</span>
                        <select className="input" onChange={handleSelectHistoricalExercise} defaultValue="">
                            <option value="" disabled>Elige un ejercicio</option>
                            {userExercises.map(ex => (
                                <option key={ex.id} value={ex.id}>{ex.name}</option>
                            ))}
                        </select>
                        <span className="faint" style={{ fontSize: '0.8125rem' }}>Rellena el peso más alto que tengas registrado y sus reps.</span>
                    </label>
                )}

                <div className="row" style={{ '--gap': '0.75rem' }}>
                    <label className="field grow">
                        <span className="field__label">Peso</span>
                        <input className="input input--lg" type="number" inputMode="decimal" value={weight} onChange={(e) => onWeightChange(e.target.value)} placeholder="100" style={{ textAlign: 'center' }} autoFocus />
                    </label>
                    <label className="field grow">
                        <span className="field__label">Repeticiones</span>
                        <input className="input input--lg" type="number" inputMode="numeric" value={reps} onChange={(e) => onRepsChange(e.target.value)} placeholder="5" style={{ textAlign: 'center' }} />
                    </label>
                </div>

                <div className="card card--inset" style={{ textAlign: 'center' }} aria-live="polite">
                    <p className="stat__label">1RM estimado</p>
                    <p className="stat__value" style={{ fontSize: '2.75rem' }}>{calculated1RM > 0 ? calculated1RM.toLocaleString('es-ES', { maximumFractionDigits: 1 }) : '—'}</p>
                    <p className="stat__note">En la misma unidad que el peso. Fórmula de Epley.</p>
                </div>

                {calculated1RM > 0 && (
                    <div className="stack" style={{ '--gap': '0.5rem' }}>
                        <p className="field__label" style={{ margin: 0 }}>Porcentajes de trabajo</p>
                        <div className="pct-grid">
                            {[90, 80, 75, 70].map(pct => (
                                <div key={pct}>
                                    <span className="muted">{pct}%</span>
                                    <strong className="num">{(calculated1RM * (pct / 100)).toLocaleString('es-ES', { maximumFractionDigits: 1 })}</strong>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
