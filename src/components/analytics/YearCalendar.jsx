import { useState } from 'react';
import { X } from 'lucide-react';
import { MONTH_NAMES, intensityLevel, resolveExName } from './stats';

const DAY_NAMES = ['L','M','X','J','V','S','D'];

function buildMonths(yearCalendarMap, year) {
    return Array.from({ length: 12 }, (_, mi) => {
        const firstDay = new Date(year, mi, 1);
        const lastDay = new Date(year, mi + 1, 0);
        // Monday-first offset
        const startOffset = (firstDay.getDay() + 6) % 7;
        const days = [];
        for (let i = 0; i < startOffset; i++) days.push(null);
        for (let d = 1; d <= lastDay.getDate(); d++) {
            const dateStr = new Date(year, mi, d).toLocaleDateString('sv-SE');
            days.push({ d, dateStr, data: yearCalendarMap.get(dateStr) });
        }
        return { name: MONTH_NAMES[mi], days };
    });
}

export function YearCalendar({ yearCalendarMap, year, routines }) {
    const [selectedDay, setSelectedDay] = useState(null);
    const months = buildMonths(yearCalendarMap, year);

    return (
        <section className="card stack" style={{ '--gap': '1rem' }} aria-labelledby="stats-calendar">
            <div>
                <h2 className="card-title" id="stats-calendar">Calendario {year}</h2>
                <p className="card-sub">Toca un día entrenado para ver qué hiciste.</p>
            </div>
            <div className="year-grid">
                {months.map((month) => (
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
                                        onClick={() => setSelectedDay({ dateStr: cell.dateStr, data: cell.data })}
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

            {selectedDay && (
                <DayDetailSheet
                    {...selectedDay}
                    year={year}
                    routines={routines}
                    onClose={() => setSelectedDay(null)}
                />
            )}
        </section>
    );
}

function DayDetailSheet({ dateStr, data, year, routines, onClose }) {
    const dayLogs = data.logs || [];
    // Group by exercise
    const byExercise = new Map();
    dayLogs.forEach(log => {
        const key = log.exerciseId || 'unknown';
        if (!byExercise.has(key)) byExercise.set(key, { name: resolveExName(routines, log.exerciseId), entries: [] });
        byExercise.get(key).entries.push(log);
    });
    const notes = dayLogs.filter(l => l.notes).map(l => l.notes);
    const [, month, day] = dateStr.split('-');
    const displayDate = `${parseInt(day)} de ${MONTH_NAMES[parseInt(month) - 1].toLowerCase()} de ${year}`;

    return (
        <div className="overlay" onClick={onClose}>
            <div className="sheet stack" style={{ '--gap': '1rem' }} role="dialog" aria-modal="true" aria-labelledby="day-title" onClick={e => e.stopPropagation()}>
                <div className="row row--between" style={{ alignItems: 'flex-start' }}>
                    <div>
                        <h2 className="card-title" id="day-title" style={{ fontSize: '1.25rem' }}>{displayDate}</h2>
                        <p className="card-sub num">{Math.round(data.volume).toLocaleString('es-ES')} kg de volumen</p>
                    </div>
                    <button className="icon-btn" onClick={onClose} aria-label="Cerrar" autoFocus>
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
}
