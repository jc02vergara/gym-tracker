import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useStore } from '../hooks/useStore';
import { Trash2, Edit2, Settings, Plus, X } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { confirmAction } from '../utils/ui';
import { toast } from 'sonner';
import { chartColors, seriesColors, fmtNum } from '../utils/theme';

const EMPTY_FORM = { weight: '', data: {} };

const entryToForm = (entry) => {
    const migratedData = entry.data || {
        Pecho: entry.chest,
        Glúteos: entry.waist,
        Brazos: entry.arms,
        Piernas: entry.legs
    };
    const cleanData = {};
    for(const k in migratedData) { if(migratedData[k]) cleanData[k] = migratedData[k]; }
    return { weight: entry.weight || '', data: cleanData };
};

// tab: 'add' | 'history', lo decide la ruta (/progreso/nueva, /progreso/evolucion)
export function ProgressView({ tab }) {
    const { measurements, addMeasurement, updateMeasurement, deleteMeasurement, user, updateUser, isSyncing } = useStore();
    const { measurementId: editingId } = useParams();
    const navigate = useNavigate();
    const activeTab = tab;
    const setActiveTab = (next) => navigate(next === 'add' ? '/progreso/nueva' : '/progreso/evolucion');
    
    const prefs = user?.measurement_prefs || ["Pecho", "Glúteos", "Brazos", "Piernas"];

    const editingEntry = editingId ? measurements.find(m => m.id === editingId) : null;
    const [formData, setFormData] = useState(() => editingEntry ? entryToForm(editingEntry) : EMPTY_FORM);

    // Al entrar o salir de /progreso/evolucion/:id/editar, cargar o vaciar el formulario
    const [formFor, setFormFor] = useState(editingEntry?.id ?? null);
    if ((editingEntry?.id ?? null) !== formFor) {
        setFormFor(editingEntry?.id ?? null);
        setFormData(editingEntry ? entryToForm(editingEntry) : EMPTY_FORM);
    }
    const [measVisible, setMeasVisible] = useState(5);
    const [showConfig, setShowConfig] = useState(false);
    const [newPref, setNewPref] = useState('');

    const handleSubmit = (e) => {
        e.preventDefault();
        
        // Clean empty values from data
        const cleanData = {};
        for(let key in formData.data) {
            if(formData.data[key] !== '' && formData.data[key] !== null) {
                cleanData[key] = parseFloat(formData.data[key]);
            }
        }

        if (!formData.weight && Object.keys(cleanData).length === 0) return;

        if (editingId) {
            updateMeasurement(editingId, { weight: formData.weight, data: cleanData });
            setActiveTab('history');
        } else {
            const newEntry = {
                id: crypto.randomUUID(),
                date: new Date().toISOString(),
                weight: formData.weight,
                data: cleanData
            };
            addMeasurement(newEntry);
            setActiveTab('history');
        }

        setFormData({ weight: '', data: {} });
    };

    const handleEdit = (entry) => {
        navigate(`/progreso/evolucion/${entry.id}/editar`);
    };

    const handleDelete = (id) => {
        confirmAction('¿Estás seguro de eliminar este registro?', () => {
            deleteMeasurement(id);
        });
    };

    const handleAddPref = () => {
        if (!newPref.trim() || prefs.includes(newPref.trim())) return;
        const updated = [...prefs, newPref.trim()];
        updateUser({ measurement_prefs: updated }).catch(() => toast.error('No se pudo guardar la medida'));
        setNewPref('');
    };

    const handleRemovePref = (prefToRemove) => {
        confirmAction(`¿Dejar de dar seguimiento a ${prefToRemove}? Los datos históricos se conservarán.`, () => {
            const updated = prefs.filter(p => p !== prefToRemove);
            updateUser({ measurement_prefs: updated }).catch(() => toast.error('No se pudo quitar la medida'));
        });
    };

    // Prepare data for chart (sort oldest to newest)
    const chartData = [...measurements]
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .map(m => {
            const migratedData = m.data || { Pecho: m.chest, Glúteos: m.waist, Brazos: m.arms, Piernas: m.legs };
            const parsedData = {};
            for (let key in migratedData) {
                if (migratedData[key]) parsedData[key] = parseFloat(migratedData[key]);
            }
            return {
                date: new Date(m.date).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' }),
                weight: m.weight ? parseFloat(m.weight) : null,
                ...parsedData,
                fullDate: new Date(m.date).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
            };
        });

    const chartConfigs = [
        { key: 'weight', title: 'Peso corporal', color: seriesColors[0], unit: 'kg' },
        ...prefs.map((pref, i) => ({
            key: pref, title: pref, color: seriesColors[(i + 1) % seriesColors.length], unit: 'cm'
        }))
    ];

    const [activeChart, setActiveChart] = useState('weight');

    const formatDelta = (current, previous) => {
        if (!current || !previous) return null;
        const diff = parseFloat(current) - parseFloat(previous);
        if (Math.abs(diff) < 0.05) return null;
        return `${diff > 0 ? '+' : '−'}${fmtNum(Math.abs(diff), 1)}`;
    };

    const renderChart = () => {
        const config = chartConfigs.find(c => c.key === activeChart);
        if (!config) return null;
        const validData = chartData.filter(d => d[config.key] !== null && d[config.key] !== undefined && !isNaN(d[config.key]));

        if (validData.length < 2) {
            return (
                <div className="empty">
                    <p className="empty__title">Aún no hay suficientes datos</p>
                    <p style={{ margin: 0 }}>Necesitas al menos dos registros de {config.title.toLowerCase()} para ver la curva.</p>
                </div>
            );
        }

        const latest = validData[validData.length - 1][config.key];
        const first = validData[0][config.key];
        const change = formatDelta(latest, first);
        const gradientId = `color${config.key.replace(/[^a-zA-Z0-9]/g, '')}`;

        return (
            <>
                <div style={{ padding: '0 0.75rem 0.75rem' }}>
                    <p className="stat__label">{config.title}</p>
                    <p className="stat__value">
                        {fmtNum(latest)}<span className="stat__unit">{config.unit}</span>
                    </p>
                    {change && <p className="stat__note num">{change} {config.unit} desde {validData[0].date}</p>}
                </div>
                <div className="chart-box">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={validData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                            <defs>
                                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor={config.color} stopOpacity={0.22}/>
                                    <stop offset="100%" stopColor={config.color} stopOpacity={0}/>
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
                                        return (
                                            <div className="chart-tip">
                                                <p className="chart-tip__label">{data.fullDate}</p>
                                                <p className="chart-tip__value">{fmtNum(data[config.key])} {config.unit}</p>
                                            </div>
                                        );
                                    }
                                    return null;
                                }}
                            />
                            <Area
                                type="monotone"
                                dataKey={config.key}
                                stroke={config.color}
                                strokeWidth={2}
                                fillOpacity={1}
                                fill={`url(#${gradientId})`}
                                dot={{ r: 3, fill: chartColors.surface, stroke: config.color, strokeWidth: 2 }}
                                activeDot={{ r: 5, fill: config.color, stroke: chartColors.surface, strokeWidth: 2 }}
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </>
        );
    };

    const sortedMeasurements = [...measurements].sort((a, b) => new Date(b.date) - new Date(a.date));
    const visibleMeasurements = sortedMeasurements.slice(0, measVisible);

    // URL de edición a un registro que no existe: volver a la evolución
    if (editingId && !editingEntry && !isSyncing) {
        return <Navigate to="/progreso/evolucion" replace />;
    }

    return (
        <div className="stack" style={{ '--gap': '1.25rem', paddingBottom: '2rem' }}>
            <div className="page-head">
                <div>
                    <h1 className="page-title">Progreso</h1>
                    <p className="page-sub">Peso y medidas corporales</p>
                </div>
            </div>

            <div className="segmented" role="group" aria-label="Vista" style={{ display: 'flex' }}>
                <button
                    style={{ flex: 1 }}
                    aria-pressed={activeTab === 'history'}
                    onClick={() => { setActiveTab('history'); setMeasVisible(5); }}
                >
                    Evolución
                </button>
                <button
                    style={{ flex: 1 }}
                    aria-pressed={activeTab === 'add'}
                    onClick={() => { setActiveTab('add'); setFormData(EMPTY_FORM); }}
                >
                    {editingId ? 'Editar registro' : 'Nueva medición'}
                </button>
            </div>

            {activeTab === 'add' ? (
                <form onSubmit={handleSubmit} className="stack" style={{ '--gap': '1rem' }}>
                    <div className="card stack" style={{ '--gap': '0.75rem' }}>
                        <label className="field">
                            <span className="card-title">Peso corporal</span>
                            <span className="field__label">En kilos</span>
                            <input
                                className="input input--lg"
                                name="weight"
                                type="number"
                                inputMode="decimal"
                                value={formData.weight}
                                onChange={(e) => setFormData(prev => ({ ...prev, weight: e.target.value }))}
                                placeholder="75,5"
                                style={{ marginTop: '0.25rem' }}
                            />
                        </label>
                    </div>

                    <div className="card stack" style={{ '--gap': '1rem' }}>
                        <div className="row row--between">
                            <div>
                                <h2 className="card-title">Medidas</h2>
                                <p className="card-sub">En centímetros. Rellena solo las que quieras.</p>
                            </div>
                            <button
                                type="button"
                                className={showConfig ? 'btn btn--sm' : 'btn btn--ghost btn--sm'}
                                onClick={() => setShowConfig(!showConfig)}
                                aria-expanded={showConfig}
                            >
                                <Settings size={16} aria-hidden="true" /> {showConfig ? 'Listo' : 'Elegir'}
                            </button>
                        </div>

                        {showConfig && (
                            <div className="card card--inset stack" style={{ '--gap': '0.75rem', padding: '1rem' }}>
                                <p className="field__label" style={{ margin: 0 }}>Medidas que sigues</p>
                                <div className="row row--wrap" style={{ '--gap': '0.375rem' }}>
                                    {prefs.map(pref => (
                                        <span key={pref} className="chip" style={{ paddingRight: '0.125rem', color: 'var(--text-main)' }}>
                                            {pref}
                                            <button
                                                type="button"
                                                className="icon-btn icon-btn--danger"
                                                style={{ width: '1.75rem', height: '1.75rem' }}
                                                onClick={() => handleRemovePref(pref)}
                                                aria-label={`Dejar de seguir ${pref}`}
                                            >
                                                <X size={14} />
                                            </button>
                                        </span>
                                    ))}
                                </div>
                                <div className="row">
                                    <label className="sr-only" htmlFor="new-pref">Nueva medida</label>
                                    <input
                                        id="new-pref"
                                        className="input grow"
                                        type="text"
                                        value={newPref}
                                        onChange={(e) => setNewPref(e.target.value)}
                                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddPref(); } }}
                                        placeholder="p. ej. Antebrazos"
                                    />
                                    <button type="button" className="btn" onClick={handleAddPref} disabled={!newPref.trim()}>
                                        <Plus size={16} aria-hidden="true" /> Añadir
                                    </button>
                                </div>
                            </div>
                        )}

                        <div className="measure-grid">
                            {prefs.map(pref => (
                                <label key={pref} className="field">
                                    <span className="field__label">{pref}</span>
                                    <input
                                        className="input num"
                                        type="number"
                                        inputMode="decimal"
                                        value={formData.data[pref] || ''}
                                        onChange={(e) => setFormData(prev => ({ ...prev, data: { ...prev.data, [pref]: e.target.value } }))}
                                        placeholder="—"
                                        style={{ fontSize: '1.125rem', fontWeight: 600 }}
                                    />
                                </label>
                            ))}
                        </div>
                    </div>

                    <button type="submit" className="btn btn--primary btn--lg btn--block">
                        {editingId ? 'Guardar cambios' : 'Guardar medición'}
                    </button>
                    {editingId && (
                        <button type="button" className="btn btn--ghost btn--block" onClick={() => setActiveTab('history')}>
                            Cancelar
                        </button>
                    )}
                </form>
            ) : measurements.length === 0 ? (
                <div className="card empty">
                    <p className="empty__title">Sin mediciones todavía</p>
                    <p style={{ margin: '0 0 1rem' }}>Apunta tu peso para empezar a ver la evolución.</p>
                    <button className="btn btn--primary" onClick={() => setActiveTab('add')}>Nueva medición</button>
                </div>
            ) : (
                <>
                    <div className="chip-scroll" role="group" aria-label="Métrica" style={{ margin: '0 -1rem', padding: '0 1rem 2px' }}>
                        {chartConfigs.map(config => (
                            <button
                                key={config.key}
                                className={activeChart === config.key ? 'chip chip--accent' : 'chip'}
                                aria-pressed={activeChart === config.key}
                                onClick={() => setActiveChart(config.key)}
                            >
                                {config.title}
                            </button>
                        ))}
                    </div>

                    <div className="card" style={{ padding: '1.25rem 0.5rem 0.5rem' }}>
                        {renderChart()}
                    </div>

                    <div className="section-head">
                        <h2 className="section-title">Registros</h2>
                        <span className="section-meta num">{measurements.length}</span>
                    </div>

                    <div className="list">
                        {visibleMeasurements.map((entry, index) => {
                            const prev = sortedMeasurements[index + 1];
                            const entryData = entry.data || { Pecho: entry.chest, Glúteos: entry.waist, Brazos: entry.arms, Piernas: entry.legs };
                            const prevData = prev?.data || { Pecho: prev?.chest, Glúteos: prev?.waist, Brazos: prev?.arms, Piernas: prev?.legs };
                            const weightDelta = formatDelta(entry.weight, prev?.weight);
                            const measures = Object.keys(entryData).filter(k => entryData[k] && parseFloat(entryData[k]) > 0);

                            return (
                                <article key={entry.id} className="stack" style={{ '--gap': '0.75rem', padding: '1rem' }}>
                                    <div className="row row--between">
                                        <p style={{ margin: 0, fontWeight: 600 }}>
                                            {new Date(entry.date).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                                        </p>
                                        <div className="row" style={{ '--gap': '0', margin: '-0.5rem -0.5rem -0.5rem 0' }}>
                                            <button className="icon-btn" onClick={() => handleEdit(entry)} aria-label="Editar medición" title="Editar">
                                                <Edit2 size={17} />
                                            </button>
                                            <button className="icon-btn icon-btn--danger" onClick={() => handleDelete(entry.id)} aria-label="Eliminar medición" title="Eliminar">
                                                <Trash2 size={17} />
                                            </button>
                                        </div>
                                    </div>
                                    {entry.weight && (
                                        <p className="big-metric" style={{ fontSize: '1.625rem' }}>
                                            {fmtNum(entry.weight)}<small>kg</small>
                                            {weightDelta && <span className="muted num" style={{ fontSize: '0.9375rem', fontWeight: 500, marginLeft: '0.625rem', letterSpacing: 0 }}>{weightDelta}</span>}
                                        </p>
                                    )}
                                    {measures.length > 0 && (
                                        <dl className="measure-list">
                                            {measures.map(k => {
                                                const delta = formatDelta(entryData[k], prevData[k]);
                                                return (
                                                    <div key={k}>
                                                        <dt>{k}</dt>
                                                        <dd className="num">
                                                            {fmtNum(entryData[k])} cm
                                                            {delta && <span className="faint"> {delta}</span>}
                                                        </dd>
                                                    </div>
                                                );
                                            })}
                                        </dl>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                    {sortedMeasurements.length > measVisible && (
                        <button className="btn btn--ghost btn--block" onClick={() => setMeasVisible(v => v + 5)}>
                            Mostrar más ({sortedMeasurements.length - measVisible})
                        </button>
                    )}
                </>
            )}
        </div>
    );
}
