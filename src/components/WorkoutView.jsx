import { useState, useEffect } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useStore } from '../hooks/useStore';
import { ChevronRight, Plus, Trash2, Edit2, Eye, EyeOff, Play, Square, Check, Info } from 'lucide-react';
import { Timer } from './Timer';
import { ExercisePicker } from './ExercisePicker';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { toast } from 'sonner';
import { confirmAction } from '../utils/ui';
import { chartColors, fmtNum } from '../utils/theme';

    const fmtElapsed = (sec) => {
        const h = Math.floor(sec / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s = sec % 60;
        if (h > 0) return `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
        return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    };

    const parseRepsRange = (rangeStr) => {
        if (!rangeStr) return [];
        // If it's a range like "8-10"
        if (rangeStr.includes('-')) {
            const parts = rangeStr.split('-').map(s => parseInt(s.trim()));
            if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
                const options = [];
                const start = Math.min(parts[0], parts[1]);
                const end = Math.max(parts[0], parts[1]);
                // Limit to 20 options to prevent UI breakage
                for (let i = start; i <= Math.min(end, start + 20); i++) {
                    options.push(i.toString());
                }
                return options;
            }
        }
        // If it's just a number or something else, return it as a single option if it's numeric
        const singleVal = parseInt(rangeStr);
        if (!isNaN(singleVal)) return [singleVal.toString()];
        return [];
    };

export function WorkoutView() {
    const { routineId, exerciseId } = useParams();
    const navigate = useNavigate();
    const { 
        routines, logs, addLog, user, isSyncing,
        activeSession, startSession, endSession,
        addRoutine, updateRoutine, removeRoutine, reorderRoutines,
        addExerciseToRoutine, removeExerciseFromRoutine
    } = useStore();
    const [isEditingRoutines, setIsEditingRoutines] = useState(false);
    const [newRoutineName, setNewRoutineName] = useState('');
    const [editingRoutineId, setEditingRoutineId] = useState(null);
    const [editingName, setEditingName] = useState('');
    const [elapsed, setElapsed] = useState(0); // seconds

    // Live timer tick for active session
    useEffect(() => {
        if (!activeSession) { setElapsed(0); return; }
        const update = () => setElapsed(Math.floor((Date.now() - new Date(activeSession.startedAt).getTime()) / 1000));
        update();
        const id = setInterval(update, 1000);
        return () => clearInterval(id);
    }, [activeSession]);

    const activeRoutine = routines.find(r => r.id === routineId);

    const handleAddRoutine = (e) => {
        e.preventDefault();
        if (!newRoutineName.trim()) return;
        addRoutine(newRoutineName);
        setNewRoutineName('');
    };

    const startEditing = (routine) => {
        setEditingRoutineId(routine.id);
        setEditingName(routine.name);
    };

    const saveEditing = () => {
        if (editingName.trim()) {
            updateRoutine(editingRoutineId, { name: editingName });
        }
        setEditingRoutineId(null);
    };

    const handleMoveRoutine = (index, direction) => {
        const newRoutines = [...routines];
        const targetIndex = index + direction;
        
        if (targetIndex < 0 || targetIndex >= newRoutines.length) return;

        // Swap
        const temp = newRoutines[index];
        newRoutines[index] = newRoutines[targetIndex];
        newRoutines[targetIndex] = temp;

        reorderRoutines(newRoutines);
    };

    const checkRoutineCompletion = (routine) => {
        if (!routine.exercises) return false;
        
        const now = new Date();
        const startOfWeek = new Date(now);
        const day = startOfWeek.getDay() || 7; 
        if (day !== 1) startOfWeek.setHours(-24 * (day - 1)); 
        else startOfWeek.setHours(0,0,0,0);
        
        startOfWeek.setDate(now.getDate() - day + 1);
        startOfWeek.setHours(0, 0, 0, 0);

        const activeExercises = routine.exercises.filter(e => e.is_active !== false);

        if (activeExercises.length === 0) return false;

        return activeExercises.every(exercise => {
             return logs.some(log => {
                 if (log.exerciseId !== exercise.id) return false;
                 const logDate = new Date(log.created_at || log.date);
                 return logDate >= startOfWeek;
             });
        });
    };


    // URL a una rutina que no existe (borrada, de otra cuenta...): volver a la lista
    if (routineId && !activeRoutine && !isSyncing) {
        return <Navigate to="/entrenar" replace />;
    }

    if (!activeRoutine) {
        const visibleRoutines = routines.filter(r => isEditingRoutines || r.is_active !== false);
        const finishSession = async () => {
            const mins = await endSession();
            toast.success(`Sesión terminada: ${mins} min registrados.`);
        };
        return (
        <div className="stack" style={{ '--gap': '1.25rem', paddingBottom: '1rem' }}>
            {activeSession && (
                <div className="live-banner" role="status">
                    <div className="row" style={{ '--gap': '0.625rem' }}>
                        <span className="live-dot" aria-hidden="true" />
                        <span className="muted">Sesión en curso</span>
                        <span className="live-time">{fmtElapsed(elapsed)}</span>
                    </div>
                    <button className="btn btn--sm btn--primary" onClick={finishSession}>
                        <Square size={14} aria-hidden="true" /> Terminar
                    </button>
                </div>
            )}

            <div className="page-head">
                <div>
                    <p className="page-head__kicker">Hola, {user?.name || 'atleta'}</p>
                    <h1 className="page-title">Tus rutinas</h1>
                </div>
                <button
                    className={isEditingRoutines ? 'btn btn--primary' : 'btn'}
                    onClick={() => { setIsEditingRoutines(!isEditingRoutines); setEditingRoutineId(null); }}
                >
                    {isEditingRoutines ? 'Hecho' : <><Edit2 size={16} aria-hidden="true" /> Editar</>}
                </button>
            </div>

            {visibleRoutines.length === 0 ? (
                <div className="card empty">
                    <p className="empty__title">Todavía no tienes rutinas</p>
                    <p style={{ margin: 0 }}>Pulsa Editar para crear la primera.</p>
                </div>
            ) : (
            <div className="list">
            {visibleRoutines.map((routine, index) => {
                const isDoneThisWeek = checkRoutineCompletion(routine);
                const isOff = routine.is_active === false;
                const exerciseCount = routine.exercises?.filter(e => e.is_active !== false).length || 0;
                const isLive = activeSession?.routineId === routine.id;

                if (isEditingRoutines && editingRoutineId === routine.id) {
                    return (
                        <form key={routine.id} className="list-item list-item--static" onSubmit={(e) => { e.preventDefault(); saveEditing(); }}>
                            <label className="sr-only" htmlFor={`routine-name-${routine.id}`}>Nombre de la rutina</label>
                            <input
                                id={`routine-name-${routine.id}`}
                                className="input grow"
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                autoFocus
                            />
                            <button type="submit" className="btn btn--primary">Guardar</button>
                        </form>
                    );
                }

                if (isEditingRoutines) {
                    return (
                        <div key={routine.id} className={`list-item list-item--static${isOff ? ' list-item--off' : ''}`}>
                            <div className="grow">
                                <p className="list-row__title">{routine.name}</p>
                                <p className="list-row__meta">{isOff ? 'Oculta' : `${exerciseCount} ejercicios`}</p>
                            </div>
                            <button
                                className="icon-btn"
                                onClick={() => handleMoveRoutine(index, -1)}
                                disabled={index === 0}
                                aria-label={`Subir ${routine.name}`}
                            >
                                <ChevronRight size={18} style={{ transform: 'rotate(-90deg)' }} />
                            </button>
                            <button
                                className="icon-btn"
                                onClick={() => handleMoveRoutine(index, 1)}
                                disabled={index === routines.length - 1}
                                aria-label={`Bajar ${routine.name}`}
                            >
                                <ChevronRight size={18} style={{ transform: 'rotate(90deg)' }} />
                            </button>
                            <button
                                className="icon-btn"
                                onClick={() => {
                                    const newStatus = isOff;
                                    updateRoutine(routine.id, { is_active: newStatus });
                                    toast.success(newStatus ? 'Rutina visible' : 'Rutina oculta');
                                }}
                                aria-label={isOff ? `Mostrar ${routine.name}` : `Ocultar ${routine.name}`}
                                title={isOff ? 'Mostrar' : 'Ocultar'}
                            >
                                {isOff ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                            <button className="icon-btn" onClick={() => startEditing(routine)} aria-label={`Renombrar ${routine.name}`} title="Renombrar">
                                <Edit2 size={18} />
                            </button>
                        </div>
                    );
                }

                return (
                    <div key={routine.id} className="list-item">
                        <button className="list-item__main" onClick={() => navigate(`/entrenar/${routine.id}`)}>
                            <p className="list-row__title">{routine.name}</p>
                            <p className="list-row__meta">
                                {exerciseCount} ejercicios
                                {isDoneThisWeek && <span style={{ color: 'var(--success)' }}> · Hecha esta semana</span>}
                            </p>
                        </button>
                        {isLive ? (
                            <button className="btn btn--sm btn--primary num" onClick={finishSession} aria-label="Terminar sesión">
                                <Square size={12} aria-hidden="true" /> {fmtElapsed(elapsed)}
                            </button>
                        ) : !activeSession && (
                            <button
                                className="btn btn--sm"
                                onClick={() => { startSession(routine.id); toast.success('Sesión iniciada'); }}
                                aria-label={`Empezar sesión de ${routine.name}`}
                            >
                                <Play size={14} aria-hidden="true" /> Empezar
                            </button>
                        )}
                        <ChevronRight size={20} className="list-row__chevron" aria-hidden="true" />
                    </div>
                );
            })}
            </div>
            )}

            {isEditingRoutines && (
                <form onSubmit={handleAddRoutine} className="row">
                    <label className="sr-only" htmlFor="new-routine">Nombre de la nueva rutina</label>
                    <input
                        id="new-routine"
                        className="input grow"
                        type="text"
                        value={newRoutineName}
                        onChange={(e) => setNewRoutineName(e.target.value)}
                        placeholder="Nueva rutina, p. ej. Pierna"
                    />
                    <button type="submit" className="btn btn--primary" disabled={!newRoutineName.trim()}>
                        <Plus size={18} aria-hidden="true" /> Añadir
                    </button>
                </form>
            )}
        </div>
        );
    }

    return (
        <WorkoutDetails
            routine={activeRoutine}
            activeExerciseId={exerciseId}
            addLog={addLog}
            logs={logs}
        />
    );
}

function WorkoutDetails({ routine, activeExerciseId, addLog, logs }) {
    const navigate = useNavigate();
    const { 
        addExerciseToRoutine, 
        removeExerciseFromRoutine, 
        updateExercise, 
        updateLog, 
        deleteLog, 
        reorderExercises, 
        user,
        activeSession,
        startSession,
        endSession
    } = useStore();

    // Edit Mode State
    const [isEditing, setIsEditing] = useState(false);
    const [newExerciseName, setNewExerciseName] = useState('');
    const [editingExerciseId, setEditingExerciseId] = useState(null);
    const [editingLogId, setEditingLogId] = useState(null);

    // Form State
    const [weight, setWeight] = useState('');
    const [sets, setSets] = useState('4');
    const [reps, setReps] = useState('');
    const [isCustomReps, setIsCustomReps] = useState(false);
    const [unit, setUnit] = useState('kg'); // 'kg' or 'lbs'
    const [notes, setNotes] = useState('');

    // Timer logic in details view
    const [elapsed, setElapsed] = useState(0);
    useEffect(() => {
        if (!activeSession) { setElapsed(0); return; }
        const update = () => setElapsed(Math.floor((Date.now() - new Date(activeSession.startedAt).getTime()) / 1000));
        update();
        const id = setInterval(update, 1000);
        return () => clearInterval(id);
    }, [activeSession]);

    // Timer State
    const [showTimer, setShowTimer] = useState(false);
    const [activeLogIdForTimer, setActiveLogIdForTimer] = useState(null);
    const [chartMetric, setChartMetric] = useState('weight'); // 'weight' or 'volume'
    const [logsVisible, setLogsVisible] = useState(5);

    const activeExercise = routine.exercises.find(e => e.id === activeExerciseId);
    const exerciseLogs = logs
        .filter(l => l.exerciseId === activeExerciseId)
        .sort((a, b) => new Date(b.created_at || b.date) - new Date(a.created_at || a.date));
    const visibleLogs = exerciseLogs.slice(0, logsVisible);

    // Effect to prefill sets/reps when active exercise changes (User request)
    useEffect(() => {
        if (activeExercise) {
            setSets(activeExercise.target_sets || '4');
            // Check if target reps is a range or a number
            const rangeOptions = parseRepsRange(activeExercise.target_reps);
            if (rangeOptions.length > 0) {
                // Pre-fill with the first option of the range or the last log if available
                const lastLog = exerciseLogs[0];
                if (lastLog) {
                    setReps(lastLog.reps.toString());
                    // If last log reps is not in the range options, it's custom
                    setIsCustomReps(!rangeOptions.includes(lastLog.reps.toString()));
                } else {
                    setReps(rangeOptions[0]);
                    setIsCustomReps(false);
                }
            } else {
                setReps('');
                setIsCustomReps(true);
            }
        }
        setLogsVisible(5); // Reset pagination when switching exercises
    }, [activeExerciseId, activeExercise]); // activeExercise depends on routine.exercises

    const handleLogSet = (e) => {
        if (e && e.preventDefault) e.preventDefault();
        if (!weight || !reps) return;

        // NO CONVERSION - Store as entered (User request)
        let finalWeight = parseFloat(weight);
        // Round to 2 decimal places to clean up input if needed
        finalWeight = Math.round(finalWeight * 100) / 100;

        if (editingLogId) {
            updateLog(editingLogId, {
                weight: finalWeight,
                reps: parseInt(reps),
                sets: parseInt(sets || 4),
                unit: unit, // Update unit if changed
                notes: notes.trim() || null
            });
            setEditingLogId(null);
            setWeight('');
            setReps('');
            setSets('4');
            setNotes('');
            return;
        }

        const newLog = {
            id: crypto.randomUUID(),
            date: new Date().toISOString(),
            exerciseId: activeExerciseId,
            weight: finalWeight,
            reps: parseInt(reps),
            sets: parseInt(sets || 4),
            completedSets: 0,
            unit: unit, // Store the unit
            notes: notes.trim() || null
        };

        addLog(newLog);

        // Auto-start session if not active
        if (!activeSession) {
            startSession(routine.id);
            toast.success('¡Sesión de entrenamiento iniciada automáticamente!');
        }
        
        // Reset Inputs
        setWeight('');
        setReps('');
        setNotes('');
        // sets remains 4 or whatever
        
        // Timer removed from here (User request: only on check)
    };

    const handleProgressUpdate = (logId, targetSetIndex) => {
        const log = logs.find(l => l.id === logId);
        if (!log) return;

        let newCompleted = targetSetIndex;

        // Toggle logic: If clicking the exact number of sets already completed, uncheck it (go back one step)
        // Example: completed=1, click index 1 (1st box) -> targetSetIndex=1. 
        // If we want to toggle off, we set to 0.
        // But wait, the UI calls with i+1. So button 1 passes 1.
        // If log.completedSets is 1, and I click 1, I want to go to 0.
        if (log.completedSets === targetSetIndex) {
            newCompleted = targetSetIndex - 1;
        }

        updateLog(logId, { completedSets: newCompleted });

        // Only start timer if we are PROGRESSING (increasing sets)
        // And only if we haven't finished all sets (User request)
        if (newCompleted > (log.completedSets || 0) && newCompleted < (log.sets || 4)) {
             setActiveLogIdForTimer(logId);
             setShowTimer(true);
        }

        // Auto-end session logic
        if (newCompleted === (log.sets || 4) && activeSession && activeSession.routineId === routine.id) {
            const today = new Date().toDateString();
            const activeExercises = routine.exercises.filter(e => e.is_active !== false);
            const isEveryExcCompletedToday = activeExercises.every(ex => {
                const exLogs = logs.filter(l => l.exerciseId === ex.id && new Date(l.created_at || l.date).toDateString() === today);
                if (exLogs.length === 0) return false;
                // Check if any of today's logs for this exercise are finished
                // or if the one we just updated makes it finished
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

    const handleDeleteLog = (id) => {
        confirmAction('¿Eliminar este registro?', () => {
            deleteLog(id);
            toast.success('Registro eliminado');
        });
    };

    const handleMoveExercise = (index, direction) => {
         const newExercises = [...(routine.exercises || [])];
         const targetIndex = index + direction;
         
         if (targetIndex < 0 || targetIndex >= newExercises.length) return;
 
         // Swap
         const temp = newExercises[index];
         newExercises[index] = newExercises[targetIndex];
         newExercises[targetIndex] = temp;
 
         reorderExercises(routine.id, newExercises);
    };
 
    const handleBack = () => {
        // Check for unfinished sets in TODAY's log
        if (exerciseLogs.length > 0) {
            const latestLog = exerciseLogs[0];
            const isToday = new Date(latestLog.created_at).toDateString() === new Date().toDateString();
            
            if (isToday && (latestLog.completedSets || 0) < (latestLog.sets || 4)) {
                confirmAction('Tienes series pendientes. ¿Seguro que quieres terminar?', () => {
                   navigate(`/entrenar/${routine.id}`);
                });
                return;
            }
        }
        navigate(`/entrenar/${routine.id}`);
    };

    // Helper function for unit conversion (only used for consistent comparison now)
    const getNormalizedWeight = (weight, fromUnit, toUnit) => {
        if (fromUnit === toUnit || fromUnit === 'placas' || toUnit === 'placas') return weight;
        if (fromUnit === 'kg' && toUnit === 'lbs') return weight * 2.20462;
        if (fromUnit === 'lbs' && toUnit === 'kg') return weight / 2.20462;
        return weight;
    };

    // Prepare chart data (oldest to newest)
    const chartData = [...exerciseLogs]
        .sort((a, b) => new Date(a.created_at || a.date) - new Date(b.created_at || b.date))
        .map(l => {
        // Normalize chart values to the CURRENTLY selected unit so the line doesn't jump
        // but let cards display their original values
        let chartWeight = getNormalizedWeight(l.weight, l.unit || 'kg', unit);
        chartWeight = Math.round(chartWeight * 100) / 100;
        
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

    const checkExerciseCompletion = (exerciseId) => {
        const now = new Date();
        const startOfWeek = new Date(now);
        const day = startOfWeek.getDay() || 7; 
        if (day !== 1) startOfWeek.setHours(-24 * (day - 1)); 
        else startOfWeek.setHours(0,0,0,0);
        
        startOfWeek.setDate(now.getDate() - day + 1);
        startOfWeek.setHours(0, 0, 0, 0);

        return logs.some(log => {
            if (log.exerciseId !== exerciseId) return false;
            const logDate = new Date(log.created_at || log.date);
            return logDate >= startOfWeek;
        });
    };

    if (activeExerciseId && !activeExercise) {
        return <Navigate to={`/entrenar/${routine.id}`} replace />;
    }

    if (!activeExercise) {
        const sortedExercises = (routine.exercises || [])
            .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
            .filter(e => isEditing || e.is_active !== false); // Default to true if undefined
        return (
            <div className="stack" style={{ '--gap': '1.25rem' }}>
                {activeSession && (
                    <div className="live-banner" role="status">
                        <div className="row" style={{ '--gap': '0.625rem' }}>
                            <span className="live-dot" aria-hidden="true" />
                            <span className="muted">Sesión en curso</span>
                            <span className="live-time">{fmtElapsed(elapsed)}</span>
                        </div>
                        <button
                            className="btn btn--sm btn--primary"
                            onClick={async () => { const mins = await endSession(); toast.success(`Sesión terminada: ${mins} min registrados.`); }}
                        >
                            <Square size={14} aria-hidden="true" /> Terminar
                        </button>
                    </div>
                )}

                <div>
                    <button className="btn btn--ghost btn--sm" onClick={() => navigate('/entrenar')} style={{ marginLeft: '-0.75rem' }}>
                        <ChevronRight size={18} style={{ transform: 'rotate(180deg)' }} aria-hidden="true" /> Rutinas
                    </button>
                    <div className="page-head" style={{ marginTop: '0.25rem' }}>
                        <h1 className="page-title">{routine.name}</h1>
                        <button
                            className={isEditing ? 'btn btn--primary' : 'btn'}
                            onClick={() => { setIsEditing(!isEditing); setEditingExerciseId(null); }}
                        >
                            {isEditing ? 'Hecho' : <><Edit2 size={16} aria-hidden="true" /> Editar</>}
                        </button>
                    </div>
                </div>

                {sortedExercises.length === 0 && !isEditing ? (
                    <div className="card empty">
                        <p className="empty__title">Esta rutina no tiene ejercicios</p>
                        <p style={{ margin: 0 }}>Pulsa Editar para añadirlos.</p>
                    </div>
                ) : sortedExercises.length > 0 && (
                <div className="list">
                    {sortedExercises.map((exercise, index) => {
                        const isDone = checkExerciseCompletion(exercise.id);
                        const isOff = exercise.is_active === false;
                        const target = `${exercise.target_sets || 4} × ${exercise.target_reps || '10-12'}`;

                        if (isEditing && editingExerciseId === exercise.id) {
                            return (
                                <form
                                    key={exercise.id}
                                    className="stack"
                                    style={{ '--gap': '0.75rem', padding: '1rem' }}
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        if (newExerciseName.trim()) {
                                            updateExercise(exercise.id, { name: newExerciseName });
                                        }
                                        setEditingExerciseId(null);
                                    }}
                                >
                                    <label className="field">
                                        <span className="field__label">Nombre</span>
                                        <input
                                            className="input"
                                            value={newExerciseName}
                                            onChange={(e) => setNewExerciseName(e.target.value)}
                                            autoFocus
                                        />
                                    </label>
                                    <div className="row" style={{ alignItems: 'flex-end' }}>
                                        <label className="field" style={{ width: '6rem' }}>
                                            <span className="field__label">Series</span>
                                            <input
                                                className="input num"
                                                type="number"
                                                inputMode="numeric"
                                                value={exercise.target_sets || ''}
                                                onChange={(e) => updateExercise(exercise.id, { target_sets: e.target.value === '' ? '' : parseInt(e.target.value) })}
                                            />
                                        </label>
                                        <label className="field grow">
                                            <span className="field__label">Repeticiones</span>
                                            <input
                                                className="input num"
                                                type="text"
                                                value={exercise.target_reps || ''}
                                                onChange={(e) => updateExercise(exercise.id, { target_reps: e.target.value })}
                                                placeholder="p. ej. 10-12"
                                            />
                                        </label>
                                        <button type="submit" className="btn btn--primary" style={{ minHeight: '3rem' }}>Guardar</button>
                                    </div>
                                </form>
                            );
                        }

                        if (isEditing) {
                            return (
                                <div key={exercise.id} className={`list-item list-item--static${isOff ? ' list-item--off' : ''}`}>
                                    <div className="grow">
                                        <p className="list-row__title">{exercise.name}</p>
                                        <p className="list-row__meta num">{isOff ? 'Oculto' : `${target} reps`}</p>
                                    </div>
                                    <button className="icon-btn" onClick={() => handleMoveExercise(index, -1)} disabled={index === 0} aria-label={`Subir ${exercise.name}`}>
                                        <ChevronRight size={18} style={{ transform: 'rotate(-90deg)' }} />
                                    </button>
                                    <button
                                        className="icon-btn"
                                        onClick={() => handleMoveExercise(index, 1)}
                                        disabled={index === (routine.exercises?.length || 0) - 1}
                                        aria-label={`Bajar ${exercise.name}`}
                                    >
                                        <ChevronRight size={18} style={{ transform: 'rotate(90deg)' }} />
                                    </button>
                                    <button
                                        className="icon-btn"
                                        onClick={() => {
                                            const newStatus = isOff;
                                            updateExercise(exercise.id, { is_active: newStatus });
                                            toast.success(newStatus ? 'Ejercicio visible' : 'Ejercicio oculto');
                                        }}
                                        aria-label={isOff ? `Mostrar ${exercise.name}` : `Ocultar ${exercise.name}`}
                                        title={isOff ? 'Mostrar' : 'Ocultar'}
                                    >
                                        {isOff ? <EyeOff size={18} /> : <Eye size={18} />}
                                    </button>
                                    <button
                                        className="icon-btn"
                                        onClick={() => { setEditingExerciseId(exercise.id); setNewExerciseName(exercise.name); }}
                                        aria-label={`Editar ${exercise.name}`}
                                        title="Editar"
                                    >
                                        <Edit2 size={18} />
                                    </button>
                                </div>
                            );
                        }

                        return (
                            <div key={exercise.id} className="list-item">
                                <button className="list-item__main" onClick={() => navigate(`/entrenar/${routine.id}/${exercise.id}`)}>
                                    <p className="list-row__title">{exercise.name}</p>
                                    <p className="list-row__meta num">
                                        {target} reps
                                        {isDone && <span style={{ color: 'var(--success)' }}> · Hecho esta semana</span>}
                                    </p>
                                </button>
                                <ChevronRight size={20} className="list-row__chevron" aria-hidden="true" />
                            </div>
                        );
                    })}
                </div>
                )}

                {isEditing && (
                    <ExercisePicker
                        existingNames={(routine.exercises || []).map((e) => e.name)}
                        onSelect={(name) => {
                            addExerciseToRoutine(routine.id, name);
                            toast.success('Ejercicio añadido');
                        }}
                    />
                )}
            </div>
        );
    }


    const repOptions = parseRepsRange(activeExercise?.target_reps);
    const metricColor = chartMetric === 'weight' ? chartColors.primary : chartColors.secondary;
    const lastLog = exerciseLogs[0];
    const unitLabelFor = (u) => (u === 'placas' ? 'placas' : u === 'lbs' ? 'lb' : 'kg');

    return (
        <div className="stack" style={{ '--gap': '1.25rem', paddingBottom: '2rem' }}>
            <div>
                <button className="btn btn--ghost btn--sm" onClick={handleBack} style={{ marginLeft: '-0.75rem' }}>
                    <ChevronRight size={18} style={{ transform: 'rotate(180deg)' }} aria-hidden="true" /> {routine.name}
                </button>
                <h1 className="page-title" style={{ marginTop: '0.25rem' }}>{activeExercise.name}</h1>
                <p className="page-sub num">
                    Objetivo {activeExercise.target_sets || 4} × {activeExercise.target_reps || '10-12'} reps
                    {lastLog && <> · Última vez {fmtNum(lastLog.weight)} {unitLabelFor(lastLog.unit || 'kg')} × {lastLog.reps}</>}
                </p>
            </div>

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
                        Elegir del rango {activeExercise.target_reps}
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
                        <button
                            type="button"
                            className="btn btn--lg"
                            onClick={() => {
                                setEditingLogId(null);
                                setWeight('');
                                setReps('');
                                setNotes('');
                            }}
                        >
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
                    isLastSet={logs.find(l => l.id === activeLogIdForTimer)?.completedSets === (logs.find(l => l.id === activeLogIdForTimer)?.sets || 4)}
                />
            )}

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

            {chartData.length > 1 && (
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
                                                        {chartMetric === 'weight' ? `${fmtNum(data.weight)} ${unitLabel}` : `${fmtNum(data.volume, 0)} ${unitLabel} de volumen`}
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
                                    dataKey={chartMetric}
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
            )}

            {exerciseLogs.length === 0 ? (
                <div className="card empty">
                    <p className="empty__title">Sin registros todavía</p>
                    <p style={{ margin: 0 }}>Tu primera serie aparecerá aquí.</p>
                </div>
            ) : (
                <div className="stack" style={{ '--gap': '0.75rem' }}>
                    {visibleLogs.map((log, index) => {
                        const completed = log.completedSets || 0;
                        const target = log.sets || 4;
                        const isLatest = index === 0;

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

                        // Comparison Logic (updated for unit safety, convert previous log to CURRENT log's unit)
                        const prevLog = exerciseLogs[index + 1];
                        let weightDiff = null;
                        let volumeDiff = null;

                        if (prevLog) {
                            const prevUnit = prevLog.unit || 'kg';
                            const prevDisplayWeight = getNormalizedWeight(prevLog.weight, prevUnit, displayUnit);
                            const isMixedPlacas = (displayUnit === 'placas' && prevUnit !== 'placas') || (displayUnit !== 'placas' && prevUnit === 'placas');

                            if (!isMixedPlacas) {
                                const prevVolume = prevDisplayWeight * (prevLog.reps || 0) * (prevLog.completedSets || prevLog.sets || 1);
                                weightDiff = Math.round((displayWeight - prevDisplayWeight) * 100) / 100;
                                volumeDiff = logVolume - prevVolume;
                            }
                        }

                        const logDate = new Date(log.created_at || log.date);

                        return (
                            <article key={log.id} className="card stack" style={{ '--gap': '0.75rem', borderColor: isLatest ? 'var(--line-strong)' : undefined }}>
                                <div className="row row--between">
                                    <p className="muted num" style={{ margin: 0, fontSize: '0.875rem' }}>
                                        <span style={{ color: 'var(--text-main)', fontWeight: 600 }}>
                                            {logDate.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}
                                        </span>
                                        {' · '}{logDate.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                                    </p>
                                    <div className="row" style={{ '--gap': '0', marginRight: '-0.5rem', marginTop: '-0.5rem' }}>
                                        <button className="icon-btn" onClick={() => handleEditLog(log)} aria-label="Editar registro" title="Editar">
                                            <Edit2 size={17} />
                                        </button>
                                        <button className="icon-btn icon-btn--danger" onClick={() => handleDeleteLog(log.id)} aria-label="Eliminar registro" title="Eliminar">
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
                                                        onClick={() => handleProgressUpdate(log.id, i + 1)}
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
                    })}
                    {exerciseLogs.length > logsVisible && (
                        <button className="btn btn--ghost btn--block" onClick={() => setLogsVisible(v => v + 5)}>
                            Mostrar más ({exerciseLogs.length - logsVisible})
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
