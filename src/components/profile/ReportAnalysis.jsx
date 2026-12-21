import { Sparkles } from 'lucide-react';
import { PRIORITY_LABELS, RATING_LABELS, TREND_LABELS } from './pdfReport';

const RATING_CHIPS = { excelente: 'chip chip--success', bueno: 'chip chip--success', mejorable: 'chip chip--accent', insuficiente: 'chip chip--accent' };
const TREND_CHIPS = { mejora: 'chip chip--success', retroceso: 'chip chip--accent' };

function BulletSection({ title, items }) {
    if (!items?.length) return null;
    return (
        <div className="stack" style={{ '--gap': '0.375rem' }}>
            <h3 className="card-title" style={{ fontSize: '0.9375rem' }}>{title}</h3>
            <ul className="stack" style={{ '--gap': '0.375rem', margin: 0, paddingLeft: '1.25rem', fontSize: '0.9375rem' }}>
                {items.map((item, i) => <li key={i}>{item}</li>)}
            </ul>
        </div>
    );
}

// Lo mismo que el análisis del PDF, para leerlo sin abrir el documento
export function ReportAnalysis({ analysis, periodLabel }) {
    return (
        <section className="card stack" style={{ '--gap': '1rem' }} aria-labelledby="analysis-title">
            <div className="row row--between" style={{ alignItems: 'flex-start' }}>
                <div>
                    <h2 className="card-title row" id="analysis-title" style={{ '--gap': '0.5rem' }}>
                        <Sparkles size={16} style={{ color: 'var(--primary)' }} aria-hidden="true" /> Análisis del coach
                    </h2>
                    <p className="card-sub">{periodLabel}</p>
                </div>
                <span className={RATING_CHIPS[analysis.rating] || 'chip'}>{RATING_LABELS[analysis.rating] || analysis.rating}</span>
            </div>

            <p style={{ margin: 0 }}>{analysis.overview}</p>

            <BulletSection title="En qué has mejorado" items={analysis.strengths} />
            <BulletSection title="Qué debes mejorar" items={analysis.weaknesses} />
            <BulletSection title="Errores detectados" items={analysis.mistakes} />

            {analysis.bodyComposition && (
                <div className="stack" style={{ '--gap': '0.375rem' }}>
                    <h3 className="card-title" style={{ fontSize: '0.9375rem' }}>Peso y medidas</h3>
                    <p className="muted" style={{ margin: 0, fontSize: '0.9375rem' }}>{analysis.bodyComposition}</p>
                </div>
            )}

            {analysis.exercises?.length > 0 && (
                <div className="stack" style={{ '--gap': '0.5rem' }}>
                    <h3 className="card-title" style={{ fontSize: '0.9375rem' }}>Ejercicios clave</h3>
                    {analysis.exercises.map((ex, i) => (
                        <div key={i} className="stack" style={{ '--gap': '0.25rem' }}>
                            <div className="row row--between" style={{ '--gap': '0.5rem' }}>
                                <span style={{ fontWeight: 600 }}>{ex.name}</span>
                                <span className={TREND_CHIPS[ex.trend] || 'chip'}>{TREND_LABELS[ex.trend] || ex.trend}</span>
                            </div>
                            <p className="muted" style={{ margin: 0, fontSize: '0.875rem' }}>{ex.comment}</p>
                        </div>
                    ))}
                </div>
            )}

            {analysis.recommendations?.length > 0 && (
                <div className="stack" style={{ '--gap': '0.5rem' }}>
                    <h3 className="card-title" style={{ fontSize: '0.9375rem' }}>Recomendaciones</h3>
                    {analysis.recommendations.map((rec, i) => (
                        <div key={i} className="card card--inset stack" style={{ '--gap': '0.25rem', padding: '0.75rem' }}>
                            <div className="row row--between" style={{ '--gap': '0.5rem' }}>
                                <span style={{ fontWeight: 600 }}>{rec.title}</span>
                                <span className={rec.priority === 'alta' ? 'chip chip--accent' : 'chip'}>{PRIORITY_LABELS[rec.priority] || rec.priority}</span>
                            </div>
                            <p className="muted" style={{ margin: 0, fontSize: '0.875rem' }}>{rec.detail}</p>
                        </div>
                    ))}
                </div>
            )}

            <BulletSection title="Objetivos para las próximas 4 semanas" items={analysis.nextGoals} />

            <p className="faint" style={{ margin: 0, fontSize: '0.8125rem' }}>Generado con IA a partir de tus registros. Orientativo: no sustituye el consejo de un profesional.</p>
        </section>
    );
}
