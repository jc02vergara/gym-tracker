import { useState } from 'react';
import { Edit2, Trash2, Check, Info } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { toast } from 'sonner';
import { chartColors, fmtNum } from '../../utils/theme';
import { getNormalizedWeight, unitLabelFor } from './utils';

// Gráfico y tarjetas de registros de un ejercicio. `logs` viene ordenado del más nuevo al más viejo.
export function ExerciseHistory({ logs, unit, onEdit, onDelete, onToggleSet }) {
    const [chartMetric, setChartMetric] = useState('weight'); // 'weight' or 'volume'
    const [logsVisible, setLogsVisible] = useState(5);

    return (
        <>
            <div className="section-head">
                <h2 className="section-title">Historial</h2>
                <div className="row" style={{ '--gap': '0.25rem' }}>
                    <button
                        className="icon-btn"
                        onClick={() => toast('Peso: la carga de cada registro. Volumen: peso × reps × series hechas.', { duration: 5000 })}
                        aria-label="Qué significan peso y volumen"
                        title="Qué significan peso y volumen"
                    >
                        <Info size={18} />
                    </button>
                    <div className="segmented" role="group" aria-label="Métrica del gráfico">
                        <button type="button" aria-pressed={chartMetric === 'weight'} onClick={() => setChartMetric('weight')}>Peso</button>
                        <button type="button" aria-pressed={chartMetric === 'volume'} onClick={() => setChartMetric('volume')}>Volumen</button>
                    </div>
                </div>
            </div>

            <HistoryChart logs={logs} unit={unit} metric={chartMetric} />

            {logs.length === 0 ? (
                <div className="card empty">
                    <p className="empty__title">Sin registros todavía</p>
                    <p style={{ margin: 0 }}>Tu primera serie aparecerá aquí.</p>
                </div>
            ) : (
                <div className="stack" style={{ '--gap': '0.75rem' }}>
                    {logs.slice(0, logsVisible).map((log, index) => (
                        <LogCard
                            key={log.id}
                            log={log}
                            prevLog={logs[index + 1]}
                            isLatest={index === 0}
                            onEdit={onEdit}
                            onDelete={onDelete}
                            onToggleSet={onToggleSet}
                        />
                    ))}
                    {logs.length > logsVisible && (
                        <button className="btn btn--ghost btn--block" onClick={() => setLogsVisible(v => v + 5)}>
                            Mostrar más ({logs.length - logsVisible})
                        </button>
                    )}
                </div>
            )}
        </>
    );
}

function HistoryChart({ logs, unit, metric }) {
    // Oldest to newest, normalized to the unit selected in the form so the line doesn't jump
    const chartData = [...logs]
        .sort((a, b) => new Date(a.created_at || a.date) - new Date(b.created_at || b.date))
        .map(l => {
            const chartWeight = Math.round(getNormalizedWeight(l.weight, l.unit || 'kg', unit) * 100) / 100;
            const volume = chartWeight * (l.reps || 0) * (l.completedSets > 0 ? l.completedSets : (l.sets || 1));
            return {
                date: new Date(l.created_at || l.date).toLocaleDateString('es-ES', { weekday: 'short', day: '2-digit', month: '2-digit' }),
                weight: chartWeight,
                volume: Math.round(volume),
                reps: l.reps,
                sets: l.sets || 1,
                unit: unit !== 'placas' && l.unit === 'placas' ? 'placas' : unit, // Keep placas as placas
                fullDate: new Date(l.created_at || l.date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
            };
        });

    if (chartData.length < 2) return null;
    const metricColor = metric === 'weight' ? chartColors.primary : chartColors.secondary;

    return (
        <div className="card" style={{ padding: '1rem 0.5rem 0.5rem' }}>
            <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                        <defs>
                            <linearGradient id="colorMetric" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={metricColor} stopOpacity={0.22}/>
                                <stop offset="100%" stopColor={metricColor} stopOpacity={0}/>
                            </linearGradient>
                        </defs>
                        <CartesianGrid stroke={chartColors.grid} vertical={false} />
                        <XAxis dataKey="date" stroke={chartColors.axis} fontSize={12} tickLine={false} axisLine={false} dy={8} minTickGap={16} />
                        <YAxis stroke={chartColors.axis} fontSize={12} domain={['auto', 'auto']} tickLine={false} axisLine={false} width={44} tickFormatter={(val) => Math.round(val)} />
                        <Tooltip
                            cursor={{ stroke: chartColors.axis, strokeWidth: 1 }}
                            content={({ active, payload }) => {
                                if (active && payload && payload.length) {
                                    const data = payload[0].payload;
                                    const unitLabel = unitLabelFor(data.unit);
                                    return (
                                        <div className="chart-tip">
                                            <p className="chart-tip__label">{data.fullDate}</p>
                                            <p className="chart-tip__value">
                                                {metric === 'weight' ? `${fmtNum(data.weight)} ${unitLabel}` : `${fmtNum(data.volume, 0)} ${unitLabel} de volumen`}
                                            </p>
                                            <p className="chart-tip__label num" style={{ margin: '0.25rem 0 0' }}>{data.sets} × {data.reps} reps</p>
                                        </div>
                                    );
                                }
                                return null;
                            }}
                        />
                        <Area
                            type="monotone"
                            dataKey={metric}
                            stroke={metricColor}
                            strokeWidth={2}
                            fillOpacity={1}
                            fill="url(#colorMetric)"
                            dot={{ r: 3, fill: chartColors.surface, stroke: metricColor, strokeWidth: 2 }}
                            activeDot={{ r: 5, fill: metricColor, stroke: chartColors.surface, strokeWidth: 2 }}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}

function LogCard({ log, prevLog, isLatest, onEdit, onDelete, onToggleSet }) {
    const completed = log.completedSets || 0;
    const target = log.sets || 4;

    // Convert to kg if lbs, and keep original lbs for display
    let displayWeight = log.weight;
    let displayUnit = log.unit || 'kg';
    let originalLbs = null;

    if (displayUnit === 'lbs') {
        originalLbs = displayWeight;
        displayWeight = Math.round(displayWeight / 2.20462 * 100) / 100;
        displayUnit = 'kg';
    }

    const logVolume = (displayWeight || 0) * (log.reps || 0) * (completed > 0 ? completed : target);
    const logUnitLabel = unitLabelFor(displayUnit);

    // Comparison with the previous log, converted to this log's unit
    let weightDiff = null;
    let volumeDiff = null;

    if (prevLog) {
        const prevUnit = prevLog.unit || 'kg';
        const prevDisplayWeight = getNormalizedWeight(prevLog.weight, prevUnit, displayUnit);
        const isMixedPlacas = (displayUnit === 'placas') !== (prevUnit === 'placas');

        if (!isMixedPlacas) {
            const prevVolume = prevDisplayWeight * (prevLog.reps || 0) * (prevLog.completedSets || prevLog.sets || 1);
            weightDiff = Math.round((displayWeight - prevDisplayWeight) * 100) / 100;
            volumeDiff = logVolume - prevVolume;
        }
    }

    const logDate = new Date(log.created_at || log.date);

    return (
        <article className="card stack" style={{ '--gap': '0.75rem', borderColor: isLatest ? 'var(--line-strong)' : undefined }}>
            <div className="row row--between">
                <p className="muted num" style={{ margin: 0, fontSize: '0.875rem' }}>
                    <span style={{ color: 'var(--text-main)', fontWeight: 600 }}>
                        {logDate.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}
                    </span>
                    {' · '}{logDate.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                </p>
                <div className="row" style={{ '--gap': '0', marginRight: '-0.5rem', marginTop: '-0.5rem' }}>
                    <button className="icon-btn" onClick={() => onEdit(log)} aria-label="Editar registro" title="Editar">
                        <Edit2 size={17} />
                    </button>
                    <button className="icon-btn icon-btn--danger" onClick={() => onDelete(log.id)} aria-label="Eliminar registro" title="Eliminar">
                        <Trash2 size={17} />
                    </button>
                </div>
            </div>

            <div className="row row--wrap" style={{ alignItems: 'baseline', '--gap': '0.5rem 0.875rem' }}>
                <p className="big-metric">
                    {fmtNum(displayWeight)}<small>{logUnitLabel}</small>
                    <span className="times">×</span>
                    {log.reps}<small>reps</small>
                </p>
                {weightDiff !== null && Math.abs(weightDiff) > 0 && (
                    <span
                        className={`num ${weightDiff > 0 ? 'delta-up' : 'delta-down'}`}
                        style={{ fontSize: '0.9375rem', fontWeight: 600 }}
                        title="Diferencia de peso con el registro anterior"
                    >
                        {weightDiff > 0 ? '+' : '−'}{fmtNum(Math.abs(weightDiff))} {logUnitLabel}
                    </span>
                )}
            </div>

            <p className="muted num" style={{ margin: 0, fontSize: '0.875rem' }}>
                Volumen {fmtNum(logVolume, 0)}
                {volumeDiff !== null && Math.abs(volumeDiff) > 0 && (
                    <span className={volumeDiff > 0 ? 'delta-up' : 'delta-down'}> ({volumeDiff > 0 ? '+' : '−'}{fmtNum(Math.abs(volumeDiff), 0)})</span>
                )}
                {originalLbs !== null && <> · Registrado como {fmtNum(originalLbs)} lb</>}
                {log.difficulty && <> · {log.difficulty}</>}
                {log.feeling && <> · {log.feeling}</>}
            </p>

            {isLatest ? (
                <div className="stack" style={{ '--gap': '0.5rem' }}>
                    <p className="field__label num" style={{ margin: 0 }}>
                        Series hechas: <span style={{ color: 'var(--text-main)' }}>{completed} de {target}</span>
                    </p>
                    <div className="set-boxes" role="group" aria-label="Marca las series que has terminado">
                        {Array.from({ length: target }).map((_, i) => {
                            const isCompleted = i < completed;
                            return (
                                <button
                                    key={i}
                                    type="button"
                                    className="set-box"
                                    aria-pressed={isCompleted}
                                    aria-label={`Serie ${i + 1}`}
                                    onClick={() => onToggleSet(log.id, i + 1)}
                                >
                                    {isCompleted ? <Check size={18} strokeWidth={2.5} aria-hidden="true" /> : i + 1}
                                </button>
                            );
                        })}
                    </div>
                </div>
            ) : (
                <p className="num" style={{ margin: 0, fontSize: '0.875rem', color: completed >= target ? 'var(--success)' : 'var(--text-muted)' }}>
                    {completed} de {target} series{completed >= target ? ' · completo' : ''}
                </p>
            )}

            {log.notes && <p className="note">{log.notes}</p>}
        </article>
    );
}
