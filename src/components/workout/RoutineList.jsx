import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ChevronRight, Plus, Edit2, Eye, EyeOff, Play, Square } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../hooks/useStore';
import { SessionBanner } from './SessionBanner';
import { useElapsed, useFinishSession } from './session';
import { fmtElapsed, loggedSince, startOfWeek } from './utils';

export function RoutineList() {
    const navigate = useNavigate();
    const {
        routines, logs, user,
        activeSession, startSession,
        addRoutine, updateRoutine, reorderRoutines,
    } = useStore();
    const [isEditingRoutines, setIsEditingRoutines] = useState(false);
    const [newRoutineName, setNewRoutineName] = useState('');
    const [editingRoutineId, setEditingRoutineId] = useState(null);
    const [editingName, setEditingName] = useState('');
    const elapsed = useElapsed(activeSession?.startedAt);
    const finishSession = useFinishSession();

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
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= routines.length) return;

        const newRoutines = [...routines];
        [newRoutines[index], newRoutines[targetIndex]] = [newRoutines[targetIndex], newRoutines[index]];
        reorderRoutines(newRoutines);
    };

    // Hecha esta semana = todos sus ejercicios visibles tienen algún registro desde el lunes
    const weekStart = startOfWeek();
    const isDoneThisWeek = (routine) => {
        const activeExercises = (routine.exercises || []).filter(e => e.is_active !== false);
        return activeExercises.length > 0 && activeExercises.every(ex => loggedSince(logs, ex.id, weekStart));
    };

    const visibleRoutines = routines.filter(r => isEditingRoutines || r.is_active !== false);

    return (
        <div className="stack" style={{ '--gap': '1.25rem', paddingBottom: '1rem' }}>
            {activeSession && <SessionBanner session={activeSession} />}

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
                                {isDoneThisWeek(routine) && <span style={{ color: 'var(--success)' }}> · Hecha esta semana</span>}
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
