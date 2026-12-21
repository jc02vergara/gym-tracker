import { useMemo, useState } from 'react';
import { useStore } from '../hooks/useStore';
import { Calculator, Sparkles } from 'lucide-react';
import { computeStats, formatK, intensityLevel } from './analytics/stats';
import { MonthlyVolumeChart, WeeklyDistributionChart } from './analytics/VolumeCharts';
import { YearCalendar } from './analytics/YearCalendar';
import { OneRepMaxSheet } from './analytics/OneRepMaxSheet';
import { AskDataSheet } from './analytics/AskDataSheet';

export function AnalyticsView() {
    const { logs, routines, sessions } = useStore();

    // 1RM Calculator State
    const [show1RMModal, setShow1RMModal] = useState(false);
    const [rmWeight, setRmWeight] = useState('');
    const [rmReps, setRmReps] = useState('');

    // Ask-your-data chat
    const [showAskSheet, setShowAskSheet] = useState(false);
    const [askMessages, setAskMessages] = useState([]);

    const stats = useMemo(() => computeStats(logs, routines), [logs, routines]);

    // Real session hours (null when no sessions tracked yet)
    const totalSessionHrs = useMemo(() => {
        if (!sessions || sessions.length === 0) return null;
        const totalMins = sessions.reduce((sum, s) => sum + (s.duration_minutes || 0), 0);
        return (totalMins / 60).toFixed(1);
    }, [sessions]);

    // Heatmap laid out in week columns, Monday on top
    const heatmapOffset = stats.heatmap.length ? (stats.heatmap[0].date.getDay() + 6) % 7 : 0;
    const topMax = stats.topExercises[0]?.sets || 1;

    if (!logs || logs.length === 0) {
        return (
            <div className="stack" style={{ '--gap': '1.25rem', paddingBottom: '2rem' }}>
                <div className="page-head">
                    <div>
                        <h1 className="page-title">Estadísticas</h1>
                        <p className="page-sub">Tu historial en números</p>
                    </div>
                </div>
                <div className="card empty">
                    <p className="empty__title">Todavía no hay datos</p>
                    <p style={{ margin: 0 }}>Registra tu primera serie en Entrenar y aquí verás tu constancia y tu carga.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="stack" style={{ '--gap': '1.25rem', paddingBottom: '2rem' }}>
            <div className="page-head">
                <div>
                    <h1 className="page-title">Estadísticas</h1>
                    <p className="page-sub">Tu historial en números</p>
                </div>
            </div>

            <section className="card stack" style={{ '--gap': '0.75rem' }} aria-labelledby="stats-ask">
                <div>
                    <h2 className="card-title" id="stats-ask">Pregunta a tus datos</h2>
                    <p className="card-sub">"¿Cuánto ha subido mi sentadilla?", "¿Qué entreno menos?"… El asistente lo consulta por ti.</p>
                </div>
                <button className="btn btn--block" onClick={() => setShowAskSheet(true)}>
                    <Sparkles size={18} aria-hidden="true" /> {askMessages.length > 0 ? 'Seguir conversación' : 'Preguntar'}
                </button>
            </section>

            <section className="stack" style={{ '--gap': '0.75rem' }} aria-labelledby="stats-consistency">
                <div className="section-head"><h2 className="section-title" id="stats-consistency">Constancia</h2></div>
                <div className="stat-grid stat-grid--2">
                    <div className="stat">
                        <p className="stat__label">Racha actual</p>
                        <p className="stat__value" style={{ color: stats.currentStreak > 0 ? 'var(--primary)' : undefined }}>
                            {stats.currentStreak}<span className="stat__unit">{stats.currentStreak === 1 ? 'día' : 'días'}</span>
                        </p>
                        <p className="stat__note">Seguidos. Se corta tras dos días sin entrenar.</p>
                    </div>
                    <div className="stat">
                        <p className="stat__label">Mejor racha</p>
                        <p className="stat__value">{stats.bestStreak}<span className="stat__unit">{stats.bestStreak === 1 ? 'día' : 'días'}</span></p>
                        <p className="stat__note">Tu récord de días seguidos.</p>
                    </div>
                    <div className="stat">
                        <p className="stat__label">Días entrenados</p>
                        <p className="stat__value">{stats.totalWorkouts}<span className="stat__unit">días</span></p>
                        <p className="stat__note">Con al menos un ejercicio registrado.</p>
                    </div>
                    <div className="stat">
                        <p className="stat__label">{totalSessionHrs !== null ? 'Tiempo entrenado' : 'Tiempo estimado'}</p>
                        <p className="stat__value">
                            {totalSessionHrs !== null ? Number(totalSessionHrs).toLocaleString('es-ES') : stats.estimatedTimeHrs}<span className="stat__unit">h</span>
                        </p>
                        <p className="stat__note">
                            {totalSessionHrs !== null
                                ? `Suma de ${sessions?.length || 0} sesiones.`
                                : 'Calculado a 2,5 min por serie. Usa Empezar para medirlo.'}
                        </p>
                    </div>
                </div>
            </section>

            <section className="card stack" style={{ '--gap': '0.875rem' }} aria-labelledby="stats-heatmap">
                <div>
                    <h2 className="card-title" id="stats-heatmap">Últimos 90 días</h2>
                    <p className="card-sub">Cada casilla es un día. Más oscura, más volumen.</p>
                </div>
                <div className="heatmap" role="img" aria-label={`${stats.heatmap.filter(d => d.trained).length} días entrenados en los últimos 90`}>
                    {Array.from({ length: heatmapOffset }).map((_, i) => <span key={`o-${i}`} className="heat-cell heat-cell--empty" />)}
                    {stats.heatmap.map((day) => (
                        <span
                            key={day.dateStr}
                            className="heat-cell"
                            data-level={intensityLevel(day.volume, [5000, 10000])}
                            title={`${day.date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}: ${day.trained ? `${Math.round(day.volume).toLocaleString('es-ES')} kg` : 'descanso'}`}
                        />
                    ))}
                </div>
                <div className="heat-legend" aria-hidden="true">
                    <span>Menos</span>
                    {[0, 1, 2, 3].map(l => <span key={l} className="heat-cell" data-level={l} />)}
                    <span>Más</span>
                </div>
            </section>

            <section className="stack" style={{ '--gap': '0.75rem' }} aria-labelledby="stats-load">
                <div className="section-head"><h2 className="section-title" id="stats-load">Carga</h2></div>
                <div className="stat-grid stat-grid--3">
                    <div className="stat">
                        <p className="stat__label">Volumen total</p>
                        <p className="stat__value">{formatK(stats.totalVolume)}<span className="stat__unit">kg</span></p>
                        <p className="stat__note">Peso × reps × series.</p>
                    </div>
                    <div className="stat">
                        <p className="stat__label">Series hechas</p>
                        <p className="stat__value">{stats.totalSets.toLocaleString('es-ES')}</p>
                    </div>
                    <div className="stat">
                        <p className="stat__label">Peso máximo</p>
                        <p className="stat__value">{stats.maxWeight.toLocaleString('es-ES')}<span className="stat__unit">kg</span></p>
                        <p className="stat__note">En un solo ejercicio.</p>
                    </div>
                </div>
            </section>

            <MonthlyVolumeChart data={stats.monthlyProgress} />
            <WeeklyDistributionChart data={stats.weeklyDistribution} />

            <section className="card stack" style={{ '--gap': '0.875rem' }} aria-labelledby="stats-top">
                <div>
                    <h2 className="card-title" id="stats-top">Ejercicios más trabajados</h2>
                    <p className="card-sub">Por series hechas</p>
                </div>
                {stats.topExercises.length === 0 ? (
                    <p className="muted" style={{ margin: 0 }}>No hay datos suficientes aún.</p>
                ) : (
                    <ol className="rank-list">
                        {stats.topExercises.map((ex, index) => (
                            <li key={ex.id}>
                                <div className="row row--between" style={{ '--gap': '0.75rem' }}>
                                    <span className="rank-list__name">{ex.name}</span>
                                    <span className="num muted" style={{ fontSize: '0.875rem' }}>{ex.sets}</span>
                                </div>
                                <div className="rank-list__bar" aria-hidden="true">
                                    <span style={{ width: `${(ex.sets / topMax) * 100}%`, background: index === 0 ? 'var(--primary)' : 'var(--line-strong)' }} />
                                </div>
                            </li>
                        ))}
                    </ol>
                )}
            </section>

            <YearCalendar yearCalendarMap={stats.yearCalendarMap} year={stats.currentYear} routines={routines} />

            <section className="card stack" style={{ '--gap': '0.75rem' }} aria-labelledby="stats-tools">
                <div>
                    <h2 className="card-title" id="stats-tools">Calcular tu 1RM</h2>
                    <p className="card-sub">Estima el peso máximo que levantarías una vez y tus porcentajes de trabajo.</p>
                </div>
                <button className="btn btn--block" onClick={() => setShow1RMModal(true)}>
                    <Calculator size={18} aria-hidden="true" /> Abrir calculadora
                </button>
            </section>

            {show1RMModal && (
                <OneRepMaxSheet
                    logs={logs}
                    routines={routines}
                    weight={rmWeight}
                    reps={rmReps}
                    onWeightChange={setRmWeight}
                    onRepsChange={setRmReps}
                    onClose={() => setShow1RMModal(false)}
                />
            )}

            {showAskSheet && (
                <AskDataSheet messages={askMessages} onMessagesChange={setAskMessages} onClose={() => setShowAskSheet(false)} />
            )}
        </div>
    );
}
