import { useMemo, useState } from 'react';
import { useStore } from '../hooks/useStore';
import { Calculator, X } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, AreaChart, Area, CartesianGrid } from 'recharts';
import { chartColors } from '../utils/theme';

export function AnalyticsView() {
    const { logs, routines, sessions } = useStore();

    // 1RM Calculator State
    const [show1RMModal, setShow1RMModal] = useState(false);
    const [rmWeight, setRmWeight] = useState('');
    const [rmReps, setRmReps] = useState('');
    const [selectedCalDay, setSelectedCalDay] = useState(null);

    const calculated1RM = useMemo(() => {
        const w = parseFloat(rmWeight) || 0;
        const r = parseInt(rmReps) || 0;
        if (w === 0 || r === 0) return 0;
        if (r === 1) return w;
        return w * (1 + (r / 30));
    }, [rmWeight, rmReps]);

    const userExercises = useMemo(() => {
        const list = [];
        routines.forEach(r => {
            r.exercises?.forEach(e => {
                // Solo si tiene logs
                if (logs.some(l => l.exerciseId === e.id && (l.completedSets || l.sets) > 0)) {
                    list.push({ id: e.id, name: e.name, routineName: r.name });
                }
            });
        });
        const unique = [];
        const seen = new Set();
        list.forEach(item => {
            if (!seen.has(item.id)) {
                seen.add(item.id);
                unique.push(item);
            }
        });
        // Sort alphabetically
        return unique.sort((a,b) => a.name.localeCompare(b.name));
    }, [routines, logs]);

    const handleSelectHistoricalExercise = (e) => {
        const exerciseId = e.target.value;
        if (!exerciseId) return;
        
        const exerciseLogs = logs.filter(l => l.exerciseId === exerciseId && (l.completedSets || l.sets) > 0);
        if (exerciseLogs.length === 0) return;
        
        // Find best log (Max weight)
        const bestLog = exerciseLogs.reduce((max, log) => {
           const logWeightKg = log.unit === 'lbs' ? (log.weight || 0) / 2.20462 : (log.weight || 0);
           const maxWeightKg = max.unit === 'lbs' ? (max.weight || 0) / 2.20462 : (max.weight || 0);
           if (logWeightKg > maxWeightKg) return log;
           return max;
        }, exerciseLogs[0]);
        
        if (bestLog) {
            setRmWeight(bestLog.weight);
            setRmReps(bestLog.reps);
        }
    };

    // 1. Process data for stats
    const stats = useMemo(() => {
        if (!logs || logs.length === 0) return { totalWorkouts: 0, totalVolume: 0, totalSets: 0, maxWeight: 0, estimatedTimeHrs: 0, currentStreak: 0, bestStreak: 0, heatmap: [], topExercises: [], weeklyDistribution: [], monthlyProgress: [] };

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Sort logs by date ascending
        const sortedLogs = [...logs].sort((a, b) => new Date(a.created_at || a.date) - new Date(b.created_at || b.date));

        const daysMap = new Map();
        let totalVolume = 0;
        let totalSets = 0;
        let maxWeight = 0;
        const exerciseCounts = new Map(); // exerciseId -> count of sets

        const weekDaysCount = [0, 0, 0, 0, 0, 0, 0]; // Sun to Sat
        const monthsVolume = new Map(); // YYYY-MM -> volume

        sortedLogs.forEach(log => {
            const date = new Date(log.created_at || log.date);
            // Local date string YYYY-MM-DD
            const dateStr = date.toLocaleDateString('sv-SE'); 

            if (!daysMap.has(dateStr)) {
                daysMap.set(dateStr, { count: 0, volume: 0, logs: [] });
            }

            const dayData = daysMap.get(dateStr);
            dayData.count += 1;
            dayData.logs.push(log);
            
            // Calculate Volume & Sets
            const weight = (log.unit === 'lbs') ? (log.weight / 2.20462) : (log.weight || 0);
            const setsCompleted = log.completedSets ?? log.sets ?? 0;
            const volume = weight * (log.reps || 0) * setsCompleted;
            
            dayData.volume += volume;
            totalVolume += volume;
            totalSets += setsCompleted;

            if (weight > maxWeight && setsCompleted > 0) {
                maxWeight = weight;
            }

            // Weekly
            weekDaysCount[date.getDay()] += setsCompleted;

            // Monthly
            const monthStr = dateStr.substring(0, 7); // YYYY-MM
            if (!monthsVolume.has(monthStr)) monthsVolume.set(monthStr, 0);
            monthsVolume.set(monthStr, monthsVolume.get(monthStr) + volume);

            // Count exercises
            if (log.exerciseId) {
                const currentCount = exerciseCounts.get(log.exerciseId) || 0;
                exerciseCounts.set(log.exerciseId, currentCount + setsCompleted);
            }
        });

        // Weekly Array (Mon-Sun)
        const weeklyDistribution = [
            { day: 'Lun', sets: weekDaysCount[1] },
            { day: 'Mar', sets: weekDaysCount[2] },
            { day: 'Mié', sets: weekDaysCount[3] },
            { day: 'Jue', sets: weekDaysCount[4] },
            { day: 'Vie', sets: weekDaysCount[5] },
            { day: 'Sáb', sets: weekDaysCount[6] },
            { day: 'Dom', sets: weekDaysCount[0] }
        ];

        // Monthly Array
        const monthNamesMap = { '01':'Ene', '02':'Feb', '03':'Mar', '04':'Abr', '05':'May', '06':'Jun', '07':'Jul', '08':'Ago', '09':'Sep', '10':'Oct', '11':'Nov', '12':'Dic' };
        const monthlyProgress = Array.from(monthsVolume.entries())
            .map(([month, vol]) => ({ 
                month: monthNamesMap[month.substring(5)], 
                fullMonth: month, 
                volume: Math.round(vol) 
            }))
            .sort((a, b) => a.fullMonth.localeCompare(b.fullMonth))
            .slice(-6); // Last 6 months

        // Calculate Streaks
        const trainedDays = Array.from(daysMap.keys()).sort();
        let currentStreak = 0;
        let bestStreak = 0;
        let tempStreak = 0;
        let lastDate = null;

        for (let i = 0; i < trainedDays.length; i++) {
            const currentDate = new Date(trainedDays[i] + 'T00:00:00');
            currentDate.setHours(0, 0, 0, 0);

            if (!lastDate) {
                tempStreak = 1;
            } else {
                const diffTime = Math.abs(currentDate - lastDate);
                const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

                if (diffDays === 1) {
                    tempStreak += 1;
                } else if (diffDays > 1) {
                    tempStreak = 1;
                }
            }

            if (tempStreak > bestStreak) {
                bestStreak = tempStreak;
            }

            lastDate = currentDate;
        }

        // Current streak logic: check if the streak is still alive (trained today or yesterday)
        if (lastDate) {
            const diffTime = Math.abs(today - lastDate);
            const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
            if (diffDays === 0 || diffDays === 1) {
                currentStreak = tempStreak;
            } else {
                currentStreak = 0;
            }
        }

        // Top Exercises
        const topExercisesArray = Array.from(exerciseCounts.entries())
            .map(([id, sets]) => {
                let name = 'Ejercicio Desconocido';
                if (routines) {
                    for (const routine of routines) {
                        const exercise = routine.exercises?.find(e => e.id === id);
                        if (exercise) {
                            name = exercise.name;
                            break;
                        }
                    }
                }
                return { id, name, sets };
            })
            .sort((a, b) => b.sets - a.sets)
            .slice(0, 5);

        // Heatmap for last 90 days
        const heatmap = [];
        for (let i = 89; i >= 0; i--) {
            const d = new Date(today);
            d.setDate(today.getDate() - i);
            const dStr = d.toLocaleDateString('sv-SE');
            heatmap.push({
                date: d,
                dateStr: dStr,
                trained: daysMap.has(dStr),
                volume: daysMap.get(dStr)?.volume || 0
            });
        }

        // Year Calendar Map (current year)
        const currentYear = today.getFullYear();
        const yearCalendarMap = new Map();
        sortedLogs.forEach(log => {
            const date = new Date(log.created_at || log.date);
            if (date.getFullYear() !== currentYear) return;
            const dateStr = date.toLocaleDateString('sv-SE');
            if (!yearCalendarMap.has(dateStr)) yearCalendarMap.set(dateStr, { volume: 0, logs: [] });
            const entry = yearCalendarMap.get(dateStr);
            const weight = (log.unit === 'lbs') ? (log.weight / 2.20462) : (log.weight || 0);
            const setsCompleted = log.completedSets ?? log.sets ?? 0;
            entry.volume += weight * (log.reps || 0) * setsCompleted;
            entry.logs.push(log);
        });
        return {
            totalWorkouts: trainedDays.length,
            totalVolume: Math.round(totalVolume),
            totalSets,
            maxWeight: Math.round(maxWeight * 10) / 10,
            estimatedTimeHrs: Math.round((totalSets * 2.5) / 60),
            currentStreak,
            bestStreak,
            heatmap,
            topExercises: topExercisesArray,
            weeklyDistribution,
            monthlyProgress,
            yearCalendarMap,
            currentYear
        };
    }, [logs, routines]);

    // Real session hours (null when no sessions tracked yet)
    const totalSessionHrs = useMemo(() => {
        if (!sessions || sessions.length === 0) return null;
        const totalMins = sessions.reduce((sum, s) => sum + (s.duration_minutes || 0), 0);
        return (totalMins / 60).toFixed(1);
    }, [sessions]);


    // Helpers
    const intensityLevel = (volume, steps) => {
        if (!volume) return 0;
        if (volume < steps[0]) return 1;
        if (volume < steps[1]) return 2;
        return 3;
    };

    const MONTH_NAMES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
    const DAY_NAMES = ['L','M','X','J','V','S','D'];

    // Resolve exercise name helper
    const resolveExName = (exId) => {
        if (!exId) return 'Ejercicio';
        for (const r of routines) {
            const ex = r.exercises?.find(e => e.id === exId);
            if (ex) return ex.name;
        }
        return 'Ejercicio';
    };

    const { yearCalendarMap, currentYear } = stats;
    const calendarMonths = yearCalendarMap ? Array.from({ length: 12 }, (_, mi) => {
        const firstDay = new Date(currentYear, mi, 1);
        const lastDay = new Date(currentYear, mi + 1, 0);
        // Monday-first offset
        const startOffset = (firstDay.getDay() + 6) % 7;
        const days = [];
        for (let i = 0; i < startOffset; i++) days.push(null);
        for (let d = 1; d <= lastDay.getDate(); d++) {
            const dateStr = new Date(currentYear, mi, d).toLocaleDateString('sv-SE');
            days.push({ d, dateStr, data: yearCalendarMap.get(dateStr) });
        }
        return { name: MONTH_NAMES[mi], days };
    }) : [];

    // Heatmap laid out in week columns, Monday on top
    const heatmapOffset = stats.heatmap.length ? (stats.heatmap[0].date.getDay() + 6) % 7 : 0;
    const topMax = stats.topExercises[0]?.sets || 1;
    const formatK = (n) => (n >= 1000 ? `${(n / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })} mil` : Math.round(n).toLocaleString('es-ES'));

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

            <section className="card" style={{ padding: '1.25rem 0.5rem 0.5rem' }} aria-labelledby="stats-monthly">
                <div style={{ padding: '0 0.75rem 0.75rem' }}>
                    <h2 className="card-title" id="stats-monthly">Volumen por mes</h2>
                    <p className="card-sub">Últimos 6 meses, en kg</p>
                </div>
                {stats.monthlyProgress.length === 0 ? (
                    <p className="muted" style={{ padding: '0 0.75rem 0.75rem', margin: 0 }}>No hay datos aún.</p>
                ) : (
                    <div className="chart-box" style={{ height: 200 }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={stats.monthlyProgress} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="colorMonth" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor={chartColors.primary} stopOpacity={0.22}/>
                                        <stop offset="100%" stopColor={chartColors.primary} stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid stroke={chartColors.grid} vertical={false} />
                                <XAxis dataKey="month" stroke={chartColors.axis} fontSize={12} tickLine={false} axisLine={false} dy={8} />
                                <YAxis stroke={chartColors.axis} fontSize={12} tickLine={false} axisLine={false} width={44} tickFormatter={(val) => (val >= 1000 ? `${Math.round(val / 1000)}k` : val)} />
                                <Tooltip
                                    cursor={{ stroke: chartColors.axis, strokeWidth: 1 }}
                                    content={({ active, payload }) => {
                                        if (active && payload && payload.length) {
                                            const { month, fullMonth } = payload[0].payload;
                                            return (
                                                <div className="chart-tip">
                                                    <p className="chart-tip__label">{month} {fullMonth.slice(0, 4)}</p>
                                                    <p className="chart-tip__value">{Math.round(payload[0].value).toLocaleString('es-ES')} kg</p>
                                                </div>
                                            );
                                        }
                                        return null;
                                    }}
                                />
                                <Area type="monotone" dataKey="volume" stroke={chartColors.primary} strokeWidth={2} fillOpacity={1} fill="url(#colorMonth)" dot={{ r: 3, fill: chartColors.surface, stroke: chartColors.primary, strokeWidth: 2 }} activeDot={{ r: 5, fill: chartColors.primary, stroke: chartColors.surface, strokeWidth: 2 }} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                )}
            </section>

            <section className="card" style={{ padding: '1.25rem 0.5rem 0.5rem' }} aria-labelledby="stats-weekly">
                <div style={{ padding: '0 0.75rem 0.75rem' }}>
                    <h2 className="card-title" id="stats-weekly">Qué días entrenas</h2>
                    <p className="card-sub">Series hechas por día de la semana, en total</p>
                </div>
                <div className="chart-box" style={{ height: 180 }}>
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stats.weeklyDistribution} margin={{ top: 4, right: 12, left: -12, bottom: 0 }}>
                            <CartesianGrid stroke={chartColors.grid} vertical={false} />
                            <XAxis dataKey="day" stroke={chartColors.axis} fontSize={12} tickLine={false} axisLine={false} dy={8} />
                            <YAxis stroke={chartColors.axis} fontSize={12} tickLine={false} axisLine={false} width={44} allowDecimals={false} />
                            <Tooltip
                                cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                                content={({ active, payload }) => {
                                    if (active && payload && payload.length) {
                                        return (
                                            <div className="chart-tip">
                                                <p className="chart-tip__label">{payload[0].payload.day}</p>
                                                <p className="chart-tip__value">{payload[0].value} series</p>
                                            </div>
                                        );
                                    }
                                    return null;
                                }}
                            />
                            <Bar dataKey="sets" fill={chartColors.secondary} radius={[4, 4, 0, 0]} maxBarSize={36} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </section>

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

            <section className="card stack" style={{ '--gap': '1rem' }} aria-labelledby="stats-calendar">
                <div>
                    <h2 className="card-title" id="stats-calendar">Calendario {currentYear}</h2>
                    <p className="card-sub">Toca un día entrenado para ver qué hiciste.</p>
                </div>
                <div className="year-grid">
                    {calendarMonths.map((month) => (
                        <div key={month.name}>
                            <p className="year-grid__month">{month.name}</p>
                            <div className="month-grid">
                                {DAY_NAMES.map((dn, i) => (
                                    <span key={i} className="month-grid__dow" aria-hidden="true">{dn}</span>
                                ))}
                                {month.days.map((cell, ci) => {
                                    if (!cell) return <span key={`e-${ci}`} />;
                                    const trained = !!cell.data;
                                    const hasNote = cell.data?.logs?.some(l => l.notes);
                                    if (!trained) {
                                        return <span key={cell.dateStr} className="cal-day">{cell.d}</span>;
                                    }
                                    return (
                                        <button
                                            key={cell.dateStr}
                                            className="cal-day cal-day--on"
                                            data-level={intensityLevel(cell.data.volume, [3000, 8000])}
                                            onClick={() => setSelectedCalDay({ dateStr: cell.dateStr, data: cell.data })}
                                            aria-label={`${cell.d} de ${month.name}${hasNote ? ', con nota' : ''}`}
                                        >
                                            {cell.d}
                                            {hasNote && <span className="cal-day__note" aria-hidden="true" />}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
                <div className="heat-legend" style={{ justifyContent: 'flex-start' }}>
                    <span className="row" style={{ '--gap': '0.375rem' }}><span className="heat-cell" data-level="1" /> Ligero</span>
                    <span className="row" style={{ '--gap': '0.375rem' }}><span className="heat-cell" data-level="3" /> Intenso</span>
                    <span className="row" style={{ '--gap': '0.375rem' }}><span className="cal-day__note" style={{ position: 'static' }} /> Con nota</span>
                </div>
            </section>

            <section className="card stack" style={{ '--gap': '0.75rem' }} aria-labelledby="stats-tools">
                <div>
                    <h2 className="card-title" id="stats-tools">Calcular tu 1RM</h2>
                    <p className="card-sub">Estima el peso máximo que levantarías una vez y tus porcentajes de trabajo.</p>
                </div>
                <button className="btn btn--block" onClick={() => setShow1RMModal(true)}>
                    <Calculator size={18} aria-hidden="true" /> Abrir calculadora
                </button>
            </section>

            {selectedCalDay && (() => {
                const { dateStr, data } = selectedCalDay;
                const dayLogs = data.logs || [];
                // Group by exercise
                const byExercise = new Map();
                dayLogs.forEach(log => {
                    const key = log.exerciseId || 'unknown';
                    if (!byExercise.has(key)) byExercise.set(key, { name: resolveExName(log.exerciseId), entries: [] });
                    byExercise.get(key).entries.push(log);
                });
                const notes = dayLogs.filter(l => l.notes).map(l => l.notes);
                const [, month, day] = dateStr.split('-');
                const displayDate = `${parseInt(day)} de ${MONTH_NAMES[parseInt(month) - 1].toLowerCase()} de ${currentYear}`;

                return (
                    <div className="overlay" onClick={() => setSelectedCalDay(null)}>
                        <div className="sheet stack" style={{ '--gap': '1rem' }} role="dialog" aria-modal="true" aria-labelledby="day-title" onClick={e => e.stopPropagation()}>
                            <div className="row row--between" style={{ alignItems: 'flex-start' }}>
                                <div>
                                    <h2 className="card-title" id="day-title" style={{ fontSize: '1.25rem' }}>{displayDate}</h2>
                                    <p className="card-sub num">{Math.round(data.volume).toLocaleString('es-ES')} kg de volumen</p>
                                </div>
                                <button className="icon-btn" onClick={() => setSelectedCalDay(null)} aria-label="Cerrar" autoFocus>
                                    <X size={22} />
                                </button>
                            </div>

                            {Array.from(byExercise.values()).map((ex, ei) => (
                                <div key={ei} className="stack" style={{ '--gap': '0.375rem' }}>
                                    <p style={{ margin: 0, fontWeight: 600 }}>{ex.name}</p>
                                    <table className="mini-table num">
                                        <thead>
                                            <tr><th>Peso</th><th>Reps</th><th>Series</th></tr>
                                        </thead>
                                        <tbody>
                                            {ex.entries.map((log, li) => (
                                                <tr key={li}>
                                                    <td>{log.weight ? `${log.weight} ${log.unit === 'lbs' ? 'lb' : (log.unit || 'kg')}` : '—'}</td>
                                                    <td>{log.reps || '—'}</td>
                                                    <td>{log.completedSets ?? log.sets ?? '—'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ))}

                            {notes.length > 0 && (
                                <div className="stack" style={{ '--gap': '0.375rem' }}>
                                    <p className="field__label" style={{ margin: 0 }}>Notas</p>
                                    {notes.map((n, i) => <p key={i} className="note">{n}</p>)}
                                </div>
                            )}
                        </div>
                    </div>
                );
            })()}

            {show1RMModal && (
                <div className="overlay" onClick={() => setShow1RMModal(false)}>
                    <div className="sheet stack" style={{ '--gap': '1.25rem' }} role="dialog" aria-modal="true" aria-labelledby="rm-title" onClick={e => e.stopPropagation()}>
                        <div className="row row--between">
                            <h2 className="card-title" id="rm-title" style={{ fontSize: '1.25rem' }}>Calculadora de 1RM</h2>
                            <button className="icon-btn" onClick={() => setShow1RMModal(false)} aria-label="Cerrar">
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
                                <input className="input input--lg" type="number" inputMode="decimal" value={rmWeight} onChange={(e) => setRmWeight(e.target.value)} placeholder="100" style={{ textAlign: 'center' }} autoFocus />
                            </label>
                            <label className="field grow">
                                <span className="field__label">Repeticiones</span>
                                <input className="input input--lg" type="number" inputMode="numeric" value={rmReps} onChange={(e) => setRmReps(e.target.value)} placeholder="5" style={{ textAlign: 'center' }} />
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
            )}
        </div>
    );
}
