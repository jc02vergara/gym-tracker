import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { askAI } from '../../utils/ai';
import { fmtNum } from '../../utils/theme';
import { unitLabelFor } from './utils';

const CACHE_KEY = 'gym-ai-coach';

const DECISIONS = {
    subir: { label: 'Subir', className: 'chip chip--success' },
    mantener: { label: 'Mantener', className: 'chip' },
    bajar: { label: 'Bajar', className: 'chip' },
    descarga: { label: 'Descarga', className: 'chip chip--accent' },
};

const readCache = () => {
    try {
        return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
    } catch {
        return {};
    }
};

// La sugerencia es para hoy: se basa en lo anterior a hoy y vale hasta que cambie eso o el día
export function CoachCard({ exercise, exerciseLogs, onApply }) {
    const todayStr = new Date().toDateString();
    const history = exerciseLogs.filter(l => new Date(l.created_at || l.date).toDateString() !== todayStr);
    const cacheKey = `${todayStr}|${history[0]?.id ?? 'sin-historial'}`;

    const [result, setResult] = useState(() => {
        const cached = readCache()[exercise.id];
        return cached?.key === cacheKey ? cached.result : null;
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const requestSuggestion = async () => {
        setLoading(true);
        setError(null);
        try {
            const suggestion = await askAI('coach', {
                exercise: { name: exercise.name, targetSets: exercise.target_sets || 4, targetReps: exercise.target_reps || '10-12' },
                history: history.slice(0, 12).map(l => ({
                    date: new Date(l.created_at || l.date).toLocaleDateString('sv-SE'),
                    weight: l.weight,
                    unit: l.unit || 'kg',
                    reps: l.reps,
                    sets: l.sets || 4,
                    completedSets: l.completedSets || 0,
                    notes: l.notes || undefined,
                })),
            });
            if (typeof suggestion?.weight !== 'number') throw new Error('La sugerencia llegó incompleta. Prueba otra vez.');
            setResult(suggestion);
            localStorage.setItem(CACHE_KEY, JSON.stringify({ ...readCache(), [exercise.id]: { key: cacheKey, result: suggestion } }));
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const decision = result && DECISIONS[result.decision];

    return (
        <section className="card stack" style={{ '--gap': '0.75rem' }} aria-labelledby="coach-title" aria-live="polite">
            <div className="row row--between">
                <h2 className="card-title row" id="coach-title" style={{ '--gap': '0.5rem' }}>
                    <Sparkles size={16} style={{ color: 'var(--primary)' }} aria-hidden="true" /> Coach
                </h2>
                {decision && <span className={decision.className}>{decision.label}</span>}
            </div>

            {result ? (
                <>
                    <div className="row row--between row--wrap">
                        <p className="big-metric">
                            {fmtNum(result.weight)} {unitLabelFor(result.unit)} × {result.reps}
                            <span className="stat__unit">{result.sets} series</span>
                        </p>
                        <button type="button" className="btn btn--primary btn--sm" onClick={() => onApply(result)}>Usar</button>
                    </div>
                    <p className="muted" style={{ margin: 0, fontSize: '0.9375rem' }}>{result.rationale}</p>
                </>
            ) : (
                <>
                    <p className="card-sub" style={{ margin: 0 }}>
                        {history.length > 0
                            ? 'Te propongo peso y repeticiones para hoy según tus últimas sesiones.'
                            : 'Aún no tienes historial en este ejercicio: te propongo un punto de partida.'}
                    </p>
                    <button type="button" className="btn btn--block" onClick={requestSuggestion} disabled={loading}>
                        <Sparkles size={16} className={loading ? 'spin-animation' : undefined} aria-hidden="true" />
                        {loading ? 'Pensando…' : 'Pedir sugerencia'}
                    </button>
                </>
            )}
            {error && <p className="muted" role="alert" style={{ margin: 0, fontSize: '0.875rem' }}>{error}</p>}
        </section>
    );
}
