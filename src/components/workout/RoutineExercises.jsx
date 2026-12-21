import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ChevronRight, Edit2, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../hooks/useStore';
import { ExercisePicker } from '../ExercisePicker';
import { SessionBanner } from './SessionBanner';
import { loggedSince, startOfWeek } from './utils';

export function RoutineExercises({ routine }) {
    const navigate = useNavigate();
    const { logs, activeSession, addExerciseToRoutine, updateExercise, reorderExercises } = useStore();
    const [isEditing, setIsEditing] = useState(false);
    const [newExerciseName, setNewExerciseName] = useState('');
    const [editingExerciseId, setEditingExerciseId] = useState(null);

    // Copia ordenada: no mutar el array del store
    const orderedExercises = [...(routine.exercises || [])].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    const sortedExercises = orderedExercises.filter(e => isEditing || e.is_active !== false);
    const weekStart = startOfWeek();

    const handleMoveExercise = (index, direction) => {
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= orderedExercises.length) return;

        const newExercises = [...orderedExercises];
        [newExercises[index], newExercises[targetIndex]] = [newExercises[targetIndex], newExercises[index]];
        reorderExercises(routine.id, newExercises);
    };

    return (
        <div className="stack" style={{ '--gap': '1.25rem' }}>
            {activeSession && <SessionBanner session={activeSession} />}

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
                                    disabled={index === orderedExercises.length - 1}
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
                                    {loggedSince(logs, exercise.id, weekStart) && <span style={{ color: 'var(--success)' }}> · Hecho esta semana</span>}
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
