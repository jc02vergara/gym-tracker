import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "../supabase";
import { StoreContext } from "./context";

const SYNC_QUEUE_KEY = "gym_sync_queue";

// Un cambio rechazado por el servidor (datos inválidos, permisos) se descarta tras estos intentos
const MAX_SYNC_ATTEMPTS = 5;

// Fallos que se arreglan solos: sin red (status 0), sesión por refrescar, saturación o servidor caído
const isTransientError = (status) => !status || status === 401 || status === 408 || status === 429 || status >= 500;

// Todo lo que la app guarda en localStorage para la sesión de un usuario
const LOCAL_KEYS = ["gym-user", "gym-routines", "gym-logs", "gym-measurements", "gym-sessions", "gym-active-session", "gym-ai-coach", SYNC_QUEUE_KEY];

// Supabase devuelve como máximo 1000 filas por consulta: pedir por páginas hasta agotar.
// El orden por id desempata para que las páginas no se solapen ni salten filas.
const PAGE_SIZE = 1000;
async function fetchAll(buildQuery) {
    const rows = [];
    for (let from = 0; ; from += PAGE_SIZE) {
        const { data, error } = await buildQuery().order('id').range(from, from + PAGE_SIZE - 1);
        if (error) throw error;
        rows.push(...data);
        if (data.length < PAGE_SIZE) return rows;
    }
}

export function StoreProvider({ children }) {
    /* Auth State */
    const [user, setUser] = useState(() => {
        const saved = localStorage.getItem("gym-user");
        return saved ? JSON.parse(saved) : null;
    });

    const [routines, setRoutines] = useState(() => {
        const saved = localStorage.getItem("gym-routines");
        return saved ? JSON.parse(saved) : [];
    });
    const [logs, setLogs] = useState(() => {
        const saved = localStorage.getItem("gym-logs");
        return saved ? JSON.parse(saved) : [];
    });
    const [measurements, setMeasurements] = useState(() => {
        const saved = localStorage.getItem("gym-measurements");
        return saved ? JSON.parse(saved) : [];
    });
    const [sessions, setSessions] = useState(() => {
        const saved = localStorage.getItem("gym-sessions");
        return saved ? JSON.parse(saved) : [];
    });
    const [activeSession, setActiveSession] = useState(() => {
        const saved = localStorage.getItem("gym-active-session");
        return saved ? JSON.parse(saved) : null;
    });
    // Sesión recién terminada, para mostrar su resumen (no se persiste)
    const [finishedSession, setFinishedSession] = useState(null);

    // Sync UI State
    const [isSyncing, setIsSyncing] = useState(false);
    const isLoggedOutRef = useRef(false);

    /* Persistence Helpers */
    const saveToLocal = (key, data) => {
        localStorage.setItem(key, JSON.stringify(data));
    };

    /* Sync Queue Helper */
    const addToQueue = (action) => {
        const queue = JSON.parse(localStorage.getItem(SYNC_QUEUE_KEY) || "[]");
        queue.push({ ...action, timestamp: Date.now() });
        localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
    };

    const processSyncQueue = async () => {
        if (!navigator.onLine) return;
        const queue = JSON.parse(localStorage.getItem(SYNC_QUEUE_KEY) || "[]");
        if (queue.length === 0) return;

        console.log("Processing sync queue...", queue.length);
        setIsSyncing(true);
        const startTime = Date.now();
        const newQueue = [];

        let dropped = 0;

        for (const item of queue) {
            const { table, type, data, id } = item;
            let result;
            try {
                if (type === 'INSERT') result = await supabase.from(table).insert(data);
                else if (type === 'UPDATE') result = await supabase.from(table).update(data).eq('id', id);
                else if (type === 'DELETE') result = await supabase.from(table).delete().eq('id', id);
            } catch (err) {
                result = { error: err, status: 0 };
            }
            if (!result?.error) continue;

            console.error("Sync error:", result.error);
            if (isTransientError(result.status)) {
                // Sin red o servidor caído: reintentar más tarde sin gastar intentos
                newQueue.push(item);
            } else if ((item.attempts || 0) + 1 < MAX_SYNC_ATTEMPTS) {
                newQueue.push({ ...item, attempts: (item.attempts || 0) + 1 });
            } else {
                dropped++;
            }
        }
        localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(newQueue));
        if (dropped > 0) {
            toast.error(`No se pudieron guardar ${dropped} cambio(s) en el servidor.`, {
                description: "Recarga la app para ver los datos guardados.",
            });
        }
        
        // Ensure the sync icon is visible for at least 1.5 seconds
        const elapsed = Date.now() - startTime;
        if (elapsed < 1500) {
            await new Promise(r => setTimeout(r, 1500 - elapsed));
        }
        
        setIsSyncing(false);
    };

    // Listen for online status
    useEffect(() => {
        window.addEventListener('online', processSyncQueue);
        // Also check periodically
        const interval = setInterval(processSyncQueue, 30000); // Check every 30s
        processSyncQueue();
        return () => {
            window.removeEventListener('online', processSyncQueue);
            clearInterval(interval);
        };
    }, []);

    /* Initial Load */
    useEffect(() => {
        if (user?.id) {
            localStorage.setItem("gym-user", JSON.stringify(user));
            loadUserData(user.id);
        } else if (!user) {
            localStorage.removeItem("gym-user");
        }
    }, [user?.id]); // Only fires on login/logout, not on every setUser() update


    // Persist state changes
    useEffect(() => { saveToLocal("gym-routines", routines); }, [routines]);
    useEffect(() => { saveToLocal("gym-logs", logs); }, [logs]);
    useEffect(() => { saveToLocal("gym-measurements", measurements); }, [measurements]);

    const loadUserData = async (userId) => {
        if (!navigator.onLine) return; // Rely on local data if offline

        try {
            const [{ data: userData }, routinesData, logsData, measureData, sessionsData] = await Promise.all([
                supabase.from('users').select('*').eq('id', userId).single(),
                fetchAll(() => supabase.from('routines').select('*, exercises(*)').eq('user_id', userId)),
                fetchAll(() => supabase.from('logs').select('*').eq('user_id', userId).order('created_at', { ascending: false })),
                fetchAll(() => supabase.from('measurements').select('*').eq('user_id', userId)),
                fetchAll(() => supabase.from('workout_sessions').select('*').eq('user_id', userId).order('started_at', { ascending: false })),
            ]);

            if (userData && !isLoggedOutRef.current) {
                const prefs = userData.measurement_prefs || ["Pecho", "Glúteos", "Brazos", "Piernas"];
                setUser(prev => ({ ...prev, ...userData, name: userData.username, measurement_prefs: prefs }));
                localStorage.setItem("gym-user", JSON.stringify({ ...user, ...userData, name: userData.username, measurement_prefs: prefs }));
            }

            if (routinesData) {

                const sorted = routinesData.map(r => ({
                    ...r,
                    exercises: r.exercises ? r.exercises.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)) : [],
                    scheduled_days: r.scheduled_days || []
                })).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
                setRoutines(sorted);
            }
            if (logsData) {
                const normalizedLogs = logsData.map(log => ({ 
                    ...log, 
                    exerciseId: log.exercise_id,
                    sets: log.sets || 4, // Default to 4 if new field missing
                    completedSets: log.completed_sets || 0,
                    unit: log.unit || 'kg'
                }));
                setLogs(normalizedLogs);
            }
            if (measureData) setMeasurements(measureData);
            if (sessionsData && !isLoggedOutRef.current) {
                const normalized = sessionsData.map(s => ({
                    id: s.id,
                    routineId: s.routine_id,
                    startedAt: s.started_at,
                    endedAt: s.ended_at,
                    duration_minutes: s.duration_minutes
                }));
                setSessions(normalized);
                localStorage.setItem("gym-sessions", JSON.stringify(normalized));
            }
        } catch (error) {
            console.error("Using local data due to error", error);
            toast.error("No se pudieron cargar tus datos del servidor.", {
                description: "Se muestran los guardados en este dispositivo.",
            });
        }
    };

    /* Auth (Supabase OTP por correo) */
    // Vincula la sesión de Supabase Auth con el registro de la tabla `users` por email
    const linkAuthUser = async (authUser) => {
        const email = authUser.email?.toLowerCase();
        const { data: userRecord, error } = await supabase
            .from('users')
            .select('*')
            .eq('email', email)
            .maybeSingle();

        if (error || !userRecord) {
            await supabase.auth.signOut();
            throw new Error("Este correo no está vinculado a ninguna cuenta.");
        }

        setUser(prev => prev?.id === userRecord.id ? prev : { id: userRecord.id, name: userRecord.username, email });
    };

    // Restaurar sesión existente y reaccionar a cierres de sesión (p. ej. token revocado)
    useEffect(() => {
        supabase.auth.getSession().then(({ data: { session } }) => {
            if (session?.user) {
                linkAuthUser(session.user).catch(err => console.log(err.message));
            } else if (navigator.onLine) {
                // Sin sesión válida de Supabase: descartar usuario en caché
                setUser(null);
            }
        });

        const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
            if (event === 'SIGNED_OUT') setUser(null);
        });
        return () => subscription.unsubscribe();
    }, []);

    const sendLoginCode = async (email) => {
        if (!navigator.onLine) throw new Error("Necesitas internet para iniciar sesión.");
        const { error } = await supabase.auth.signInWithOtp({
            email: email.trim().toLowerCase(),
            options: { shouldCreateUser: false } // Solo correos ya registrados
        });
        if (error) {
            if (error.status === 422 || /signups not allowed|not found/i.test(error.message)) {
                throw new Error("Este correo no está registrado.");
            }
            throw new Error(error.message);
        }
    };

    const verifyLoginCode = async (email, token) => {
        const { data, error } = await supabase.auth.verifyOtp({
            email: email.trim().toLowerCase(),
            token: token.trim(),
            type: 'email'
        });
        if (error) throw new Error("Código inválido o expirado.");
        await linkAuthUser(data.user);
    };

    const pendingSyncCount = () => JSON.parse(localStorage.getItem(SYNC_QUEUE_KEY) || "[]").length;

    const logout = async () => {
        // Subir lo pendiente antes de cerrar la sesión (después RLS ya no lo aceptaría)
        if (pendingSyncCount() > 0) await processSyncQueue();
        const pending = pendingSyncCount();
        if (pending > 0 && !window.confirm(`Hay ${pending} cambio(s) sin sincronizar que se perderán. ¿Cerrar sesión igualmente?`)) {
            return;
        }

        supabase.auth.signOut();
        isLoggedOutRef.current = true;
        // Borrar todo para que el siguiente usuario del dispositivo no vea ni suba datos ajenos
        LOCAL_KEYS.forEach(key => localStorage.removeItem(key));
        setUser(null);
        setRoutines([]);
        setLogs([]);
        setMeasurements([]);
        setSessions([]);
        setActiveSession(null);
        setFinishedSession(null);
        // Reset after state settles
        setTimeout(() => { isLoggedOutRef.current = false; }, 500);
    };

    // Devuelve 'saved' o 'queued' (sin conexión, se sincroniza después).
    // Lanza si el servidor rechaza el cambio, y entonces deshace el cambio local.
    const updateUser = async (updates) => {
        if (!user) return;

        const safeUpdates = { ...updates };
        delete safeUpdates.id;
        delete safeUpdates.username;
        delete safeUpdates.email;
        delete safeUpdates.password_hash;

        // En la app es `name`; en la tabla es `username`
        const dbUpdates = { ...safeUpdates };
        if ('name' in dbUpdates) {
            const name = String(dbUpdates.name || '').trim();
            delete dbUpdates.name;
            delete safeUpdates.name;
            if (name) {
                dbUpdates.username = name;
                safeUpdates.name = name;
            }
        }

        const previous = user;
        setUser(prev => ({ ...prev, ...safeUpdates }));

        let result;
        try {
            result = await supabase.from('users').update(dbUpdates).eq('id', user.id);
        } catch (err) {
            result = { error: err, status: 0 };
        }
        if (!result.error) return 'saved';

        if (isTransientError(result.status)) {
            addToQueue({ table: 'users', type: 'UPDATE', id: user.id, data: dbUpdates });
            return 'queued';
        }
        setUser(previous);
        throw result.error;
    };

    const addRoutine = async (name) => {
        if (!user) return;
        const newId = crypto.randomUUID();
        const newRoutine = { id: newId, user_id: user.id, name, is_active: true, scheduled_days: [] }; // exercises separate

        setRoutines(prev => [...prev, { ...newRoutine, exercises: [] }]);

        try {
            const { error } = await supabase.from('routines').insert(newRoutine);
            if (error) throw error;
        } catch {
            addToQueue({ table: 'routines', type: 'INSERT', data: newRoutine });
        }
    };

    const updateRoutine = async (id, updates) => {
        setRoutines(prev => prev.map(r => r.id === id ? { ...r, ...updates } : r));
        try {
            const { error } = await supabase.from('routines').update(updates).eq('id', id);
            if (error) throw error;
        } catch {
            addToQueue({ table: 'routines', type: 'UPDATE', id, data: updates });
        }
    };

    const removeRoutine = async (id) => {
        setRoutines(prev => prev.filter(r => r.id !== id));
        try {
            const { error } = await supabase.from('routines').delete().eq('id', id);
            if (error) throw error;
        } catch {
            addToQueue({ table: 'routines', type: 'DELETE', id });
        }
    };

    const reorderRoutines = async (newRoutines) => {
        // Update local state immediately with updated sort_order to prevent render jumps
        const updatedRoutines = newRoutines.map((routine, index) => ({
            ...routine,
            sort_order: index
        }));
        
        setRoutines(updatedRoutines);

        // Sync to DB (update sort_order for all)
        updatedRoutines.forEach(async (routine, index) => {
            try {
                const { error } = await supabase.from('routines').update({ sort_order: index }).eq('id', routine.id);
                if (error) throw error;
            } catch {
                addToQueue({ table: 'routines', type: 'UPDATE', id: routine.id, data: { sort_order: index } });
            }
        });
    };

    const addExerciseToRoutine = async (routineId, exerciseName) => {
        const newId = crypto.randomUUID();
        const newExercise = {
            id: newId,
            routine_id: routineId,
            name: exerciseName,
            target_sets: 4,
            target_reps: '10-12'
        };

        setRoutines((prev) =>
            prev.map((r) => {
                if (r.id === routineId) {
                    return { ...r, exercises: [...(r.exercises || []), newExercise] };
                }
                return r;
            }),
        );

        try {
            const { error } = await supabase.from('exercises').insert(newExercise);
            if (error) throw error;
        } catch {
            addToQueue({ table: 'exercises', type: 'INSERT', data: newExercise });
        }
    };

    const removeExerciseFromRoutine = async (routineId, exerciseId) => {
        setRoutines((prev) =>
            prev.map((r) => {
                if (r.id === routineId) {
                    return { ...r, exercises: r.exercises.filter((e) => e.id !== exerciseId) };
                }
                return r;
            }),
        );

        try {
            const { error } = await supabase.from('exercises').delete().eq('id', exerciseId);
            if (error) throw error;
        } catch {
            addToQueue({ table: 'exercises', type: 'DELETE', id: exerciseId });
        }
    };

    const updateExercise = async (id, updates) => {
        setRoutines(prev => prev.map(r => ({
            ...r,
            exercises: r.exercises ? r.exercises.map(e => e.id === id ? { ...e, ...updates } : e) : []
        })));

        try {
            const { error } = await supabase.from('exercises').update(updates).eq('id', id);
            if (error) throw error;
        } catch {
             addToQueue({ table: 'exercises', type: 'UPDATE', id, data: updates });
        }
    };

    const reorderExercises = async (routineId, newExercises) => {
        // Update local state immediately with updated sort_order to prevent render jumps
        const updatedExercises = newExercises.map((exercise, index) => ({
            ...exercise,
            sort_order: index
        }));

        setRoutines(prev => prev.map(r => {
            if (r.id === routineId) {
                return { ...r, exercises: updatedExercises };
            }
            return r;
        }));

        updatedExercises.forEach(async (exercise, index) => {
            try {
                const { error } = await supabase.from('exercises').update({ sort_order: index }).eq('id', exercise.id);
                if (error) throw error;
            } catch {
                addToQueue({ table: 'exercises', type: 'UPDATE', id: exercise.id, data: { sort_order: index } });
            }
        });
    };

    const addLog = async (log) => {
        const logData = {
            id: crypto.randomUUID(),
            user_id: user.id,
            exercise_id: log.exerciseId,
            weight: log.weight,
            reps: log.reps,
            sets: log.sets || 4,
            completed_sets: log.completedSets || 0,
            unit: log.unit || 'kg',
            notes: log.notes || null,
            created_at: new Date().toISOString()
        };
        // Local state
        setLogs((prev) => [{ ...logData, exerciseId: logData.exercise_id, completedSets: logData.completed_sets }, ...prev]);

        try {
            const { error } = await supabase.from('logs').insert(logData);
            if (error) throw error;
        } catch {
            addToQueue({ table: 'logs', type: 'INSERT', data: logData });
        }
    };

    const updateLog = async (id, updates) => {
        setLogs(prev => prev.map(l => l.id === id ? { ...l, ...updates } : l));

        // Map to DB columns if needed
        const dbUpdates = { ...updates };
        if (dbUpdates.exerciseId) {
            dbUpdates.exercise_id = dbUpdates.exerciseId;
            delete dbUpdates.exerciseId;
        }
        if (dbUpdates.completedSets !== undefined) {
            dbUpdates.completed_sets = dbUpdates.completedSets;
            delete dbUpdates.completedSets;
        }
        if (dbUpdates.notes !== undefined) {
            // Mapping handled directly unless specific transform is needed for Supabase.
            // Ensure null or proper text is sent.
        }
        if (dbUpdates.unit) {
             // unit column name matches - supabase handles mapping if key matches column
             // But we need to ensure it's in the data object for the queue
        }

        try {
            const { error } = await supabase.from('logs').update(dbUpdates).eq('id', id);
            if (error) throw error;
        } catch {
            console.log("Offline update queued");
            addToQueue({ table: 'logs', type: 'UPDATE', id, data: dbUpdates });
        }
    };

    const deleteLog = async (id) => {
        setLogs(prev => prev.filter(l => l.id !== id));
        try {
            const { error } = await supabase.from('logs').delete().eq('id', id);
            if (error) throw error;
        } catch {
            addToQueue({ table: 'logs', type: 'DELETE', id });
        }
    };

    const addMeasurement = async (measurement) => {
        // Measurement object from UI should now match: { weight, date, data }
        const mData = {
            id: crypto.randomUUID(),
            user_id: user.id,
            data: {}, // Default empty if not provided
            ...measurement
        };
        setMeasurements((prev) => [mData, ...prev]);

        try {
             // Ensure we are sending the correct columns to Supabase
             const { error } = await supabase.from('measurements').insert(mData);
             if (error) throw error;
        } catch {
             addToQueue({ table: 'measurements', type: 'INSERT', data: mData });
        }
    };

    const updateMeasurement = async (id, updates) => {
        setMeasurements(prev => prev.map(m => m.id === id ? { ...m, ...updates } : m));
        try {
            const { error } = await supabase.from('measurements').update(updates).eq('id', id);
            if (error) throw error;
        } catch {
            addToQueue({ table: 'measurements', type: 'UPDATE', id, data: updates });
        }
    };

    const deleteMeasurement = async (id) => {
        setMeasurements(prev => prev.filter(m => m.id !== id));
        try {
            const { error } = await supabase.from('measurements').delete().eq('id', id);
            if (error) throw error;
        } catch {
            addToQueue({ table: 'measurements', type: 'DELETE', id });
        }
    };

    const startSession = (routineId) => {
        const session = { id: crypto.randomUUID(), routineId, startedAt: new Date().toISOString() };
        localStorage.setItem("gym-active-session", JSON.stringify(session));
        setActiveSession(session);
    };

    const endSession = async () => {
        if (!activeSession) return;
        const endedAt = new Date().toISOString();
        const duration_minutes = Math.round((new Date(endedAt) - new Date(activeSession.startedAt)) / 60000);
        const completedSession = { ...activeSession, endedAt, duration_minutes };

        const dbSession = {
            id: completedSession.id,
            user_id: user.id,
            routine_id: completedSession.routineId,
            started_at: completedSession.startedAt,
            ended_at: endedAt,
            duration_minutes
        };

        // Save to Supabase
        try {
            const { error } = await supabase.from('workout_sessions').insert(dbSession);
            if (error) throw error;
        } catch (err) {
            console.warn('Could not save session to Supabase, stored locally only', err);
            addToQueue({ table: 'workout_sessions', type: 'INSERT', data: dbSession });
        }

        const updatedSessions = [completedSession, ...sessions];
        setSessions(updatedSessions);
        localStorage.setItem("gym-sessions", JSON.stringify(updatedSessions));
        localStorage.removeItem("gym-active-session");
        setActiveSession(null);
        setFinishedSession(completedSession);
        return duration_minutes;
    };


    const value = {
        routines, logs, measurements, sessions, activeSession, user, isSyncing,
        sendLoginCode, verifyLoginCode, logout, updateUser,
        startSession, endSession, finishedSession, clearFinishedSession: () => setFinishedSession(null),
        syncNow: processSyncQueue,
        addLog, addMeasurement, updateLog, deleteLog, updateMeasurement, deleteMeasurement,
        addExerciseToRoutine, removeExerciseFromRoutine, updateExercise, addRoutine, updateRoutine, removeRoutine, reorderRoutines, reorderExercises,
    };

    return (
        <StoreContext.Provider value={value}>
            {children}
        </StoreContext.Provider>
    );
}
