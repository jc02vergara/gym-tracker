import { Navigate, useParams } from 'react-router';
import { useStore } from '../hooks/useStore';
import { RoutineList } from './workout/RoutineList';
import { RoutineExercises } from './workout/RoutineExercises';
import { ExerciseLogger } from './workout/ExerciseLogger';

// /entrenar → rutinas, /entrenar/:routineId → sus ejercicios, /entrenar/:routineId/:exerciseId → registrar series
export function WorkoutView() {
    const { routineId, exerciseId } = useParams();
    const { routines, isSyncing } = useStore();

    const routine = routineId ? routines.find(r => r.id === routineId) : null;

    if (!routine) {
        // URL a una rutina que no existe (borrada, de otra cuenta...): volver a la lista
        if (routineId && !isSyncing) return <Navigate to="/entrenar" replace />;
        return <RoutineList />;
    }

    if (!exerciseId) return <RoutineExercises routine={routine} />;

    const exercise = routine.exercises?.find(e => e.id === exerciseId);
    if (!exercise) return <Navigate to={`/entrenar/${routine.id}`} replace />;

    return <ExerciseLogger key={exercise.id} routine={routine} exercise={exercise} />;
}
