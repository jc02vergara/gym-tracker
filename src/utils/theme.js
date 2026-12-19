// Literal colours for SVG chart props, which can't resolve CSS variables reliably.
// Keep in sync with src/styles/variables.css.
export const chartColors = {
    primary: '#ee5a2b',
    secondary: '#c9b48a',
    success: '#8cc084',
    danger: '#ff8a70',
    warning: '#e8b04a',
    grid: '#2e2c28',
    axis: '#6f6b64',
    surface: '#1d1c19',
    text: '#ece8e1',
};

// Ordered series palette for charts with several lines or slices
export const seriesColors = ['#ee5a2b', '#c9b48a', '#8cc084', '#7fa7c9', '#e8b04a', '#b98fc0'];

// Spanish number formatting for display (inputs keep the raw value)
export const fmtNum = (value, maxDecimals = 2) => {
    const n = typeof value === 'number' ? value : parseFloat(value);
    if (Number.isNaN(n)) return value ?? '';
    return n.toLocaleString('es-ES', { maximumFractionDigits: maxDecimals });
};
