import { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, Trophy, X } from 'lucide-react';
import { askAI } from '../../utils/ai';
import { fmtNum } from '../../utils/theme';
import { formatK } from '../analytics/stats';
import { buildSessionData } from './sessionSummary';
import { unitLabelFor } from './utils';

export function SessionSummarySheet({ session, logs, routines, onClose }) {
    const data = useMemo(() => buildSessionData(session, logs, routines), [session, logs, routines]);
    const prs = data.exercises.filter(ex => ex.isPR);

    const [aiResult, setAiResult] = useState(null);
    const [aiError, setAiError] = useState(null);
    const requestedRef = useRef(false);

    const requestSummary = () => {
        setAiError(null);
        setAiResult(null);
        // eslint-disable-next-line no-unused-vars -- `best` es solo para la UI
        const exercises = data.exercises.map(({ best, ...ex }) => ex);
        askAI('summary', { session: { ...data, exercises } })
            .then(setAiResult)
            .catch(err => setAiError(err.message));
    };

    // Una sola petición por sesión (el ref evita repetirla en el doble montaje de StrictMode)
    useEffect(() => {
        if (requestedRef.current || data.exercises.length === 0) return;
        requestedRef.current = true;
        requestSummary();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const loading = data.exercises.length > 0 && !aiResult && !aiError;

    return (
        <div className="overlay" onClick={onClose}>
            <div className="sheet stack" style={{ '--gap': '1.25rem' }} role="dialog" aria-modal="true" aria-labelledby="summary-title" onClick={e => e.stopPropagation()}>
                <div className="row row--between" style={{ alignItems: 'flex-start' }}>
                    <div>
                        <h2 className="card-title" id="summary-title" style={{ fontSize: '1.25rem' }}>Sesión terminada</h2>
                        <p className="card-sub">{data.routineName}</p>
                    </div>
                    <button className="icon-btn" onClick={onClose} aria-label="Cerrar">
                        <X size={22} />
                    </button>
                </div>

                <div className="stat-grid stat-grid--3">
                    <div className="stat">
                        <p className="stat__label">Duración</p>
                        <p className="stat__value">{data.durationMinutes}<span className="stat__unit">min</span></p>
                    </div>
                    <div className="stat">
                        <p className="stat__label">Volumen</p>
                        <p className="stat__value">{formatK(data.totalVolumeKg)}<span className="stat__unit">kg</span></p>
                    </div>
                    <div className="stat">
                        <p className="stat__label">Series</p>
                        <p className="stat__value">{data.totalSets}</p>
                    </div>
                </div>

                {prs.length > 0 && (
                    <div className="row row--wrap" style={{ '--gap': '0.5rem' }}>
                        {prs.map(ex => (
                            <span key={ex.name} className="chip chip--accent">
                                <Trophy size={14} aria-hidden="true" />
                                Récord · {ex.name} {fmtNum(ex.best.weight)} {unitLabelFor(ex.best.unit || 'kg')}
                            </span>
                        ))}
                    </div>
                )}

                {data.exercises.length === 0 ? (
                    <p className="muted" style={{ margin: 0 }}>No registraste series en esta sesión.</p>
                ) : (
                    <section className="card card--inset stack" style={{ '--gap': '0.75rem' }} aria-live="polite" aria-busy={loading}>
                        <p className="row muted" style={{ margin: 0, '--gap': '0.5rem', fontSize: '0.875rem' }}>
                            <Sparkles size={16} className={loading ? 'spin-animation' : undefined} aria-hidden="true" />
                            {loading ? 'Analizando tu sesión…' : 'Resumen del coach'}
                        </p>
                        {aiError && (
                            <div className="stack" style={{ '--gap': '0.5rem' }}>
                                <p className="muted" style={{ margin: 0 }}>{aiError}</p>
                                <button className="btn btn--sm" style={{ alignSelf: 'flex-start' }} onClick={requestSummary}>Reintentar</button>
                            </div>
                        )}
                        {aiResult && (
                            <>
                                <h3 className="card-title" style={{ fontSize: '1.125rem' }}>{aiResult.headline}</h3>
                                <p style={{ margin: 0 }}>{aiResult.summary}</p>
                                {aiResult.highlights?.length > 0 && (
                                    <ul style={{ margin: 0, paddingLeft: '1.25rem' }} className="stack" >
                                        {aiResult.highlights.map((h, i) => <li key={i}>{h}</li>)}
                                    </ul>
                                )}
                                {aiResult.nextTime && <p className="note">Próxima vez: {aiResult.nextTime}</p>}
                            </>
                        )}
                    </section>
                )}

                <button className="btn btn--primary btn--block btn--lg" onClick={onClose}>Cerrar</button>
            </div>
        </div>
    );
}
