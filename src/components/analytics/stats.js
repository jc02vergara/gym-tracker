export const MONTH_NAMES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

const SHORT_MONTHS = { '01':'Ene', '02':'Feb', '03':'Mar', '04':'Abr', '05':'May', '06':'Jun', '07':'Jul', '08':'Ago', '09':'Sep', '10':'Oct', '11':'Nov', '12':'Dic' };

export const EMPTY_STATS = { totalWorkouts: 0, totalVolume: 0, totalSets: 0, maxWeight: 0, estimatedTimeHrs: 0, currentStreak: 0, bestStreak: 0, heatmap: [], topExercises: [], weeklyDistribution: [], monthlyProgress: [] };

export const toKg = (log) => (log.unit === 'lbs' ? (log.weight || 0) / 2.20462 : (log.weight || 0));

// Nivel 0-3 para colorear casillas de heatmap/calendario según el volumen del día
export const intensityLevel = (volume, steps) => {
    if (!volume) return 0;
    if (volume < steps[0]) return 1;
    if (volume < steps[1]) return 2;
    return 3;
};

export const resolveExName = (routines, exId, fallback = 'Ejercicio') => {
    if (!exId) return fallback;
    for (const r of routines) {
        const ex = r.exercises?.find(e => e.id === exId);
        if (ex) return ex.name;
    }
    return fallback;
};

export const formatK = (n) => (n >= 1000 ? `${(n / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })} mil` : Math.round(n).toLocaleString('es-ES'));

export function computeStats(logs, routines) {
    if (!logs || logs.length === 0) return EMPTY_STATS;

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
        const weight = toKg(log);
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
        monthsVolume.set(monthStr, (monthsVolume.get(monthStr) || 0) + volume);

        // Count exercises
        if (log.exerciseId) {
            exerciseCounts.set(log.exerciseId, (exerciseCounts.get(log.exerciseId) || 0) + setsCompleted);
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

    const monthlyProgress = Array.from(monthsVolume.entries())
        .map(([month, vol]) => ({
            month: SHORT_MONTHS[month.substring(5)],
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
            const diffDays = Math.round(Math.abs(currentDate - lastDate) / (1000 * 60 * 60 * 24));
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
        const diffDays = Math.round(Math.abs(today - lastDate) / (1000 * 60 * 60 * 24));
        currentStreak = diffDays === 0 || diffDays === 1 ? tempStreak : 0;
    }

    // Top Exercises
    const topExercises = Array.from(exerciseCounts.entries())
        .map(([id, sets]) => ({ id, name: resolveExName(routines || [], id, 'Ejercicio Desconocido'), sets }))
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
        const setsCompleted = log.completedSets ?? log.sets ?? 0;
        entry.volume += toKg(log) * (log.reps || 0) * setsCompleted;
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
        topExercises,
        weeklyDistribution,
        monthlyProgress,
        yearCalendarMap,
        currentYear
    };
}
