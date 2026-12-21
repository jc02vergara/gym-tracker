import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../hooks/useStore';
import { confirmAction } from '../../utils/ui';
import { fmtNum } from '../../utils/theme';
import { Timer } from '../Timer';
import { ExerciseHistory } from './ExerciseHistory';
import { CoachCard } from './CoachCard';
import { parseRepsRange, unitLabelFor } from './utils';

// Reps iniciales: las de la última vez, o el primer valor del rango objetivo
function initialReps(exercise, lastLog) {
    const options = parseRepsRange(exercise.target_reps);
    if (options.length === 0) return { reps: '', isCustom: true };
    if (lastLog) {
        const last = String(lastLog.reps ?? '');
        return { reps: last, isCustom: !options.includes(last) };
    }
    return { reps: options[0], isCustom: false };
}

// Se monta con key={exercise.id}: al cambiar de ejercicio el formulario arranca de cero
export function ExerciseLogger({ routine, exercise }) {
    const navigate = useNavigate();
    const { logs, addLog, updateLog, deleteLog, user, activeSession, startSession, endSession } = useStore();

    const exerciseLogs = logs
        .filter(l => l.exerciseId === exercise.id)
        .sort((a, b) => new Date(b.created_at || b.date) - new Date(a.created_at || a.date));
    const lastLog = exerciseLogs[0];

    // Form State
    const [editingLogId, setEditingLogId] = useState(null);
    const [weight, setWeight] = useState('');
    const [sets, setSets] = useState(exercise.target_sets || '4');
    const [reps, setReps] = useState(() => initialReps(exercise, lastLog).reps);
    const [isCustomReps, setIsCustomReps] = useState(() => initialReps(exercise, lastLog).isCustom);
    const [unit, setUnit] = useState('kg'); // 'kg', 'lbs' or 'placas'
    const [notes, setNotes] = useState('');

    // Rest timer
    const [showTimer, setShowTimer] = useState(false);
    const [activeLogIdForTimer, setActiveLogIdForTimer] = useState(null);

    const repOptions = parseRepsRange(exercise.target_reps);

    const resetForm = () => {
        setEditingLogId(null);
        setWeight('');
        setReps('');
        setNotes('');
    };

    const handleLogSet = (e) => {
        e.preventDefault();
        if (!weight || !reps) return;

        // Stored as entered, rounded to 2 decimals
        const finalWeight = Math.round(parseFloat(weight) * 100) / 100;

        if (editingLogId) {
            updateLog(editingLogId, {
                weight: finalWeight,
                reps: parseInt(reps),
                sets: parseInt(sets || 4),
                unit,
                notes: notes.trim() || null
            });
            resetForm();
            setSets('4');
            return;
        }

        addLog({
            id: crypto.randomUUID(),
            date: new Date().toISOString(),
            exerciseId: exercise.id,
            weight: finalWeight,
            reps: parseInt(reps),
            sets: parseInt(sets || 4),
            completedSets: 0,
            unit,
            notes: notes.trim() || null
        });

        // Auto-start session if not active
        if (!activeSession) {
            startSession(routine.id);
            toast.success('¡Sesión de entrenamiento iniciada automáticamente!');
        }

        resetForm();
    };

    const handleProgressUpdate = (logId, targetSetIndex) => {
        const log = logs.find(l => l.id === logId);
        if (!log) return;

        // Tocar la última serie marcada la desmarca
        const newCompleted = log.completedSets === targetSetIndex ? targetSetIndex - 1 : targetSetIndex;
        updateLog(logId, { completedSets: newCompleted });

        // Rest timer only when progressing and sets remain
        if (newCompleted > (log.completedSets || 0) && newCompleted < (log.sets || 4)) {
            setActiveLogIdForTimer(logId);
            setShowTimer(true);
        }

        // Auto-end the session once every visible exercise has a finished log today
        if (newCompleted === (log.sets || 4) && activeSession && activeSession.routineId === routine.id) {
            const today = new Date().toDateString();
            const activeExercises = routine.exercises.filter(e => e.is_active !== false);
            const isEveryExcCompletedToday = activeExercises.every(ex => {
                const exLogs = logs.filter(l => l.exerciseId === ex.id && new Date(l.created_at || l.date).toDateString() === today);
                return exLogs.some(l => {
                    const comp = l.id === logId ? newCompleted : (l.completedSets || 0);
                    return comp >= (l.sets || 4);
                });
            });

            if (isEveryExcCompletedToday) {
                setTimeout(async () => {
                    const mins = await endSession();
                    toast.success(`¡Misión cumplida! Entrenamiento terminado automáticamente: ${mins} min registrados.`);
                }, 500); // Small delay for UX
            }
        }

        if (newCompleted === (log.sets || 4)) {
            toast.success('¡Serie completada!');
        }
    };

    const handleEditLog = (log) => {
        setEditingLogId(log.id);
        setWeight(log.weight);
        setReps(log.reps);
        setSets(log.sets || 4);
        setUnit(log.unit || 'kg');
        setNotes(log.notes || '');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleApplySuggestion = (suggestion) => {
        const suggestedReps = String(suggestion.reps);
        setEditingLogId(null);
        setWeight(String(suggestion.weight));
        setSets(String(suggestion.sets));
        setUnit(suggestion.unit);
        setReps(suggestedReps);
        setIsCustomReps(!repOptions.includes(suggestedReps));
        toast.success('Sugerencia aplicada. Revísala y pulsa Registrar.');
    };

    const handleDeleteLog = (id) => {
        confirmAction('¿Eliminar este registro?', () => {
            deleteLog(id);
            toast.success('Registro eliminado');
        });
    };

    const handleBack = () => {
        // Warn about unfinished sets in today's latest log
        if (lastLog) {
            const isToday = new Date(lastLog.created_at).toDateString() === new Date().toDateString();
            if (isToday && (lastLog.completedSets || 0) < (lastLog.sets || 4)) {
                confirmAction('Tienes series pendientes. ¿Seguro que quieres terminar?', () => {
                    navigate(`/entrenar/${routine.id}`);
                });
                return;
            }
        }
        navigate(`/entrenar/${routine.id}`);
    };

    const timerLog = logs.find(l => l.id === activeLogIdForTimer);

    return (
        <div className="stack" style={{ '--gap': '1.25rem', paddingBottom: '2rem' }}>
            <div>
                <button className="btn btn--ghost btn--sm" onClick={handleBack} style={{ marginLeft: '-0.75rem' }}>
                    <ChevronRight size={18} style={{ transform: 'rotate(180deg)' }} aria-hidden="true" /> {routine.name}
                </button>
                <h1 className="page-title" style={{ marginTop: '0.25rem' }}>{exercise.name}</h1>
                <p className="page-sub num">
                    Objetivo {exercise.target_sets || 4} × {exercise.target_reps || '10-12'} reps
                    {lastLog && <> · Última vez {fmtNum(lastLog.weight)} {unitLabelFor(lastLog.unit || 'kg')} × {lastLog.reps}</>}
                </p>
            </div>

            <CoachCard exercise={exercise} exerciseLogs={exerciseLogs} onApply={handleApplySuggestion} />

            <form className="card stack" style={{ '--gap': '1rem' }} onSubmit={handleLogSet}>
                <div className="row row--between row--wrap">
                    <h2 className="card-title">{editingLogId ? 'Editar registro' : 'Nueva serie'}</h2>
                    <div className="segmented" role="group" aria-label="Unidad de peso">
                        {[['kg', 'kg'], ['lbs', 'lb'], ['placas', 'Placas']].map(([value, label]) => (
                            <button key={value} type="button" aria-pressed={unit === value} onClick={() => setUnit(value)}>{label}</button>
                        ))}
                    </div>
                </div>

                <div className="log-fields">
                    <label className="field">
                        <span className="field__label">{unit === 'placas' ? 'Placas' : `Peso (${unitLabelFor(unit)})`}</span>
                        <input
                            className="input input--lg"
                            type="number"
                            inputMode="decimal"
                            value={weight}
                            onChange={(e) => setWeight(e.target.value)}
                            placeholder={lastLog ? String(lastLog.weight) : '0'}
                        />
                    </label>
                    <label className="field">
                        <span className="field__label">Series</span>
                        <input
                            className="input input--lg"
                            type="number"
                            inputMode="numeric"
                            value={sets}
                            onChange={(e) => setSets(e.target.value)}
                            placeholder="4"
                        />
                    </label>
                    <div className="field">
                        <label className="field__label" htmlFor="log-reps">Reps</label>
                        {!isCustomReps ? (
                            <select
                                id="log-reps"
                                className="input input--lg"
                                value={reps}
                                onChange={(e) => {
                                    if (e.target.value === 'custom') {
                                        setIsCustomReps(true);
                                        setReps('');
                                    } else {
                                        setReps(e.target.value);
                                    }
                                }}
                            >
                                {repOptions.map(opt => (
                                    <option key={opt} value={opt}>{opt}</option>
                                ))}
                                <option value="custom">Otro…</option>
                            </select>
                        ) : (
                            <input
                                id="log-reps"
                                className="input input--lg"
                                type="number"
                                inputMode="numeric"
                                value={reps}
                                onChange={(e) => setReps(e.target.value)}
                                placeholder="0"
                                autoFocus={repOptions.length > 0}
                            />
                        )}
                    </div>
                </div>
                {isCustomReps && repOptions.length > 0 && (
                    <button type="button" className="btn btn--ghost btn--sm" style={{ alignSelf: 'flex-end', marginTop: '-0.5rem' }} onClick={() => setIsCustomReps(false)}>
                        Elegir del rango {exercise.target_reps}
                    </button>
                )}

                <label className="field">
                    <span className="field__label">Notas (opcional)</span>
                    <textarea
                        className="input"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Cómo te has sentido, técnica, molestias…"
                        rows="2"
                        style={{ minHeight: '3.5rem' }}
                    />
                </label>

                <div className="row">
                    <button type="submit" className="btn btn--primary btn--lg grow" disabled={showTimer || !weight || !reps}>
                        {showTimer ? 'Descansando…' : (editingLogId ? 'Guardar cambios' : 'Registrar')}
                    </button>
                    {editingLogId && (
                        <button type="button" className="btn btn--lg" onClick={resetForm}>
                            Cancelar
                        </button>
                    )}
                </div>
            </form>

            {showTimer && (
                <Timer
                    initialSeconds={user?.rest_time || 180}
                    onClose={() => setShowTimer(false)}
                    onComplete={() => setShowTimer(false)}
                    isLastSet={timerLog?.completedSets === (timerLog?.sets || 4)}
                />
            )}

            <ExerciseHistory
                logs={exerciseLogs}
                unit={unit}
                onEdit={handleEditLog}
                onDelete={handleDeleteLog}
                onToggleSet={handleProgressUpdate}
            />
        </div>
    );
}
