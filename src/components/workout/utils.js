export const fmtElapsed = (sec) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
};

// "8-10" -> ['8','9','10'] (máx. 21 opciones), "12" -> ['12'], texto libre -> []
export const parseRepsRange = (rangeStr) => {
    if (!rangeStr) return [];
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
    const singleVal = parseInt(rangeStr);
    if (!isNaN(singleVal)) return [singleVal.toString()];
    return [];
};

// Lunes de esta semana a las 00:00 (hora local)
export const startOfWeek = () => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() || 7) - 1));
    return d;
};

export const loggedSince = (logs, exerciseId, since) =>
    logs.some(log => log.exerciseId === exerciseId && new Date(log.created_at || log.date) >= since);

// Solo para comparar registros en otra unidad; las placas no se convierten
export const getNormalizedWeight = (weight, fromUnit, toUnit) => {
    if (fromUnit === toUnit || fromUnit === 'placas' || toUnit === 'placas') return weight;
    if (fromUnit === 'kg' && toUnit === 'lbs') return weight * 2.20462;
    if (fromUnit === 'lbs' && toUnit === 'kg') return weight / 2.20462;
    return weight;
};

export const unitLabelFor = (u) => (u === 'placas' ? 'placas' : u === 'lbs' ? 'lb' : 'kg');
