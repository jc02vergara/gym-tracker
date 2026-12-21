import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { fmtNum } from '../../utils/theme';
import { unitLabelFor } from '../workout/utils';

const ACCENT = [214, 77, 33];
const DARK = [29, 28, 25];
const TEXT = [40, 40, 40];
const MUTED = [110, 110, 110];
const MARGIN = 14;
const PAGE_BOTTOM = 280;

export const RATING_LABELS = { excelente: 'Excelente', bueno: 'Bueno', mejorable: 'Mejorable', insuficiente: 'Insuficiente' };
export const TREND_LABELS = { mejora: 'Mejora', estancado: 'Estancado', retroceso: 'Retroceso', 'sin datos': 'Sin datos' };
export const PRIORITY_LABELS = { alta: 'Alta', media: 'Media', baja: 'Baja' };

// Las fuentes estándar de jsPDF solo cubren Latin-1: se sustituyen comillas tipográficas, guiones largos, etc.
const pdfSafe = (text) => String(text ?? '')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/≈/g, '~')
    .replace(/[Ā-‡‣-￿]/g, '');

const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    // "AAAA-MM-DD" sin hora se leería como UTC y saldría el día anterior
    const date = typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? new Date(`${dateStr}T00:00:00`) : new Date(dateStr);
    const formatted = date.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
};
const signed = (n, unit = '') => (n == null ? '-' : `${n > 0 ? '+' : ''}${fmtNum(n, 1)}${unit}`);
const setLabel = (s) => (s ? `${fmtNum(s.weight)} ${unitLabelFor(s.unit)} x ${s.reps}` : '-');

// Escritura con salto de página automático
function createWriter(doc) {
    const pageWidth = doc.internal.pageSize.getWidth();
    const width = pageWidth - MARGIN * 2;
    let y = 20;

    const ensure = (height) => {
        if (y + height > PAGE_BOTTOM) {
            doc.addPage();
            y = 20;
        }
    };

    const lines = (text, size, indent, color, x0 = MARGIN) => {
        doc.setFontSize(size);
        doc.setTextColor(...color);
        const wrapped = doc.splitTextToSize(pdfSafe(text), width - indent - (x0 - MARGIN));
        wrapped.forEach(line => {
            ensure(size * 0.5);
            doc.text(line, x0 + indent, y);
            y += size * 0.5;
        });
    };

    return {
        pageWidth,
        get y() { return y; },
        set y(value) { y = value; },
        ensure,
        title(text, subtitle) {
            doc.setFont(undefined, 'bold');
            doc.setFontSize(20);
            doc.setTextColor(...ACCENT);
            doc.text(pdfSafe(text), pageWidth / 2, y, { align: 'center' });
            doc.setFont(undefined, 'normal');
            y += 7;
            doc.setFontSize(10);
            doc.setTextColor(...MUTED);
            doc.text(pdfSafe(subtitle), pageWidth / 2, y, { align: 'center' });
            y += 10;
        },
        section(text) {
            ensure(36);
            y += 4;
            doc.setFont(undefined, 'normal');
            doc.setFontSize(13);
            doc.setFillColor(...DARK);
            doc.rect(MARGIN, y - 6, width, 8.5, 'F');
            doc.setTextColor(255, 255, 255);
            doc.text(pdfSafe(text), MARGIN + 2, y);
            y += 10;
        },
        // keepWith: espacio mínimo para lo que sigue, así el título no queda solo al pie de la página
        subheading(text, keepWith = 14) {
            ensure(keepWith);
            y += 2;
            doc.setFont(undefined, 'bold');
            doc.setFontSize(11);
            doc.setTextColor(...ACCENT);
            doc.text(pdfSafe(text), MARGIN, y);
            doc.setFont(undefined, 'normal');
            y += 6;
        },
        paragraph(text, { size = 10, color = TEXT } = {}) {
            lines(text, size, 0, color);
            y += 2;
        },
        bullets(items, { size = 10, color = TEXT } = {}) {
            items.forEach(item => {
                ensure(size * 0.5);
                doc.setFontSize(size);
                doc.setTextColor(...ACCENT);
                doc.text('•', MARGIN + 1, y);
                lines(item, size, 5, color);
                y += 1.5;
            });
            y += 1;
        },
        table(options) {
            ensure(24);
            autoTable(doc, {
                startY: y,
                margin: { left: MARGIN, right: MARGIN },
                theme: 'grid',
                styles: { fontSize: 8, cellPadding: 2 },
                headStyles: { fillColor: ACCENT, textColor: 255, fontSize: 8 },
                ...options,
                head: options.head?.map(row => row.map(pdfSafe)),
                body: options.body.map(row => row.map(pdfSafe)),
            });
            y = doc.lastAutoTable.finalY + 8;
        },
    };
}

function writeProfile(w, doc, profile) {
    w.section('1. Datos personales y contexto');
    doc.setFontSize(10);
    doc.setTextColor(...TEXT);
    const rows = [
        [`Nombre: ${profile.name || 'Usuario'}`, `Edad: ${profile.age || 'No especificada'}`],
        [`Estatura: ${profile.height ? `${profile.height} cm` : 'No especificada'}`, `Peso inicial: ${profile.weight ? `${profile.weight} kg` : 'No especificado'}`],
        [`Fecha de inicio: ${formatDate(profile.start_date)}`, `Objetivo principal: ${(profile.goal || '').toUpperCase()}`],
    ];
    rows.forEach(([left, right]) => {
        doc.text(pdfSafe(left), MARGIN, w.y);
        doc.text(pdfSafe(right), 110, w.y);
        w.y += 6;
    });
    w.paragraph(`Observaciones: ${profile.observations || 'Ninguna'}`);
}

function writeSummary(w, data) {
    w.section('2. Resumen del periodo');
    const prev = data.previousPeriod;
    // Del periodo anterior solo se conocen los totales; el resto de filas lleva un guion
    const row = (label, value, prevValue = '-') => (prev ? [label, value, prevValue] : [label, value]);
    const body = [
        row('Días entrenados', String(data.totals.daysTrained), prev && String(prev.daysTrained)),
        row('Series realizadas', String(data.totals.sets), prev && String(prev.sets)),
        row('Volumen total', `${fmtNum(data.totals.volumeKg, 0)} kg`, prev && `${fmtNum(prev.volumeKg, 0)} kg`),
        row('Sesiones cronometradas', data.sessions.count ? `${data.sessions.count} (media ${data.sessions.avgMinutes} min)` : '-'),
        row('Media de días por semana', fmtNum(data.consistency.avgDaysPerWeek, 1)),
        row('Mayor hueco sin entrenar', data.consistency.longestGapDays != null ? `${data.consistency.longestGapDays} días` : '-'),
        row('Cambio de peso corporal', signed(data.body.weightChangeKg, ' kg')),
    ];
    w.table({
        head: [prev ? ['Indicador', 'Este periodo', 'Periodo anterior'] : ['Indicador', 'Valor']],
        body,
        columnStyles: { 0: { fontStyle: 'bold' } },
    });
}

function writeAnalysis(w, analysis, aiError) {
    w.section('3. Análisis del coach (IA)');
    if (!analysis) {
        w.paragraph(`El análisis con IA no estaba disponible al generar este informe${aiError ? ` (${aiError})` : ''}. Vuelve a crear el informe más tarde para incluirlo.`, { color: MUTED });
        return;
    }

    w.paragraph(`Valoración global: ${RATING_LABELS[analysis.rating] || analysis.rating}`, { size: 11, color: ACCENT });
    w.paragraph(analysis.overview);

    if (analysis.strengths?.length) {
        w.subheading('En qué has mejorado');
        w.bullets(analysis.strengths);
    }
    if (analysis.weaknesses?.length) {
        w.subheading('Qué debes mejorar');
        w.bullets(analysis.weaknesses);
    }
    if (analysis.mistakes?.length) {
        w.subheading('Errores detectados');
        w.bullets(analysis.mistakes);
    }
    if (analysis.bodyComposition) {
        w.subheading('Evolución del peso y las medidas');
        w.paragraph(analysis.bodyComposition);
    }
    if (analysis.exercises?.length) {
        w.subheading('Ejercicios clave', 36);
        w.table({
            head: [['Ejercicio', 'Tendencia', 'Comentario']],
            body: analysis.exercises.map(e => [e.name, TREND_LABELS[e.trend] || e.trend, e.comment]),
            columnStyles: { 0: { cellWidth: 40, fontStyle: 'bold' }, 1: { cellWidth: 22 } },
        });
    }
    if (analysis.recommendations?.length) {
        w.subheading('Recomendaciones', 36);
        w.table({
            head: [['Prioridad', 'Recomendación', 'Cómo aplicarla']],
            body: analysis.recommendations.map(r => [PRIORITY_LABELS[r.priority] || r.priority, r.title, r.detail]),
            columnStyles: { 0: { cellWidth: 18 }, 1: { cellWidth: 48, fontStyle: 'bold' } },
        });
    }
    if (analysis.nextGoals?.length) {
        w.subheading('Objetivos para las próximas 4 semanas');
        w.bullets(analysis.nextGoals);
    }
    w.paragraph('Análisis generado con IA a partir de tus registros. Orientativo: no sustituye el consejo de un profesional.', { size: 8, color: MUTED });
}

function writeExerciseProgress(w, data) {
    w.section('4. Progreso por ejercicio');
    if (data.exercises.length === 0) {
        w.paragraph('No hay ejercicios registrados en este periodo.', { color: MUTED });
        return;
    }
    w.table({
        head: [['Ejercicio', 'Sesiones', 'Primera', 'Última', 'Mejor', '1RM est.', 'Series hechas']],
        body: data.exercises.map(e => [
            e.name,
            String(e.sessions),
            setLabel(e.first),
            setLabel(e.last),
            setLabel(e.best),
            `${fmtNum(e.est1RMLastKg, 1)} kg (${signed(e.est1RMChangePct, '%')})`,
            e.completionRatePct != null ? `${e.completionRatePct}%` : '-',
        ]),
        columnStyles: { 0: { cellWidth: 38, fontStyle: 'bold' } },
    });
    if (data.notTrainedInPeriod.length > 0) {
        w.paragraph(`Sin registrar en este periodo: ${data.notTrainedInPeriod.join(', ')}.`, { size: 9, color: MUTED });
    }
}

function writeMeasurements(w, measurements) {
    w.section('5. Indicadores físicos');
    const recent = [...measurements].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 10);
    if (recent.length === 0) {
        w.paragraph('No hay registros de medidas corporales.', { color: MUTED });
        return;
    }
    const dataOf = (m) => m.data || { Pecho: m.chest, Glúteos: m.waist, Brazos: m.arms, Piernas: m.legs };
    const keys = new Set();
    recent.forEach(m => Object.entries(dataOf(m)).forEach(([k, v]) => { if (v) keys.add(k); }));
    const sortedKeys = [...keys].sort();
    w.table({
        head: [['Fecha', 'Peso (kg)', ...sortedKeys]],
        body: recent.map(m => [
            formatDate(m.date),
            m.weight ? `${m.weight} kg` : '-',
            ...sortedKeys.map(k => (dataOf(m)[k] ? `${dataOf(m)[k]} cm` : '-')),
        ]),
        styles: { fontSize: 7, cellPadding: 2 },
    });
}

function writeTrainingLog(w, doc, logs, routines, timeframeLabel) {
    w.section(`6. Registro de entrenamiento (${timeframeLabel})`);
    const recent = [...logs].sort((a, b) => new Date(b.created_at || b.date) - new Date(a.created_at || a.date));
    if (recent.length === 0) {
        w.paragraph('No hay registros de entrenamiento en este periodo.', { color: MUTED });
        return;
    }

    const weekLabel = (date) => {
        const monday = new Date(date);
        monday.setDate(date.getDate() - (date.getDay() || 7) + 1);
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        return `Semana del ${formatDate(monday)} al ${formatDate(sunday)}`;
    };

    const grouped = new Map(); // semana -> rutina -> filas
    recent.forEach(l => {
        const date = new Date(l.created_at || l.date);
        let routineName = 'Rutina general';
        let exName = 'Ejercicio desconocido';
        routines.forEach(r => {
            const ex = r.exercises?.find(e => e.id === l.exerciseId);
            if (ex) {
                routineName = r.name || 'Rutina general';
                exName = ex.name;
            }
        });
        const week = weekLabel(date);
        if (!grouped.has(week)) grouped.set(week, new Map());
        const byRoutine = grouped.get(week);
        if (!byRoutine.has(routineName)) byRoutine.set(routineName, []);
        byRoutine.get(routineName).push([formatDate(date), exName, `${l.completedSets || l.sets} x ${l.reps}`, `${l.weight} ${l.unit}`]);
    });

    grouped.forEach((byRoutine, week) => {
        w.subheading(week, 44);
        byRoutine.forEach((rows, routineName) => {
            w.ensure(20);
            doc.setFontSize(10);
            doc.setFillColor(46, 44, 40);
            doc.rect(MARGIN, w.y - 5, w.pageWidth - MARGIN * 2, 7, 'F');
            doc.setTextColor(255, 255, 255);
            doc.text(pdfSafe(`Rutina: ${routineName}`), MARGIN + 2, w.y);
            w.y += 4;
            w.table({
                head: [['Fecha', 'Ejercicio', 'Series x reps', 'Peso']],
                body: rows,
                headStyles: { fillColor: [74, 71, 64], textColor: 255 },
            });
        });
    });
}

// Informe completo; analysis puede ser null si la IA no respondió
export function createReportPdf({ profile, data, analysis, aiError, periodLogs, periodMeasurements, routines }) {
    const doc = new jsPDF();
    const w = createWriter(doc);
    const generatedAt = new Date().toLocaleString('es-ES');

    w.title('INFORME DE PROGRESO - GYM TRACKER', `Periodo: ${data.period.label} · Generado el ${generatedAt}`);
    writeProfile(w, doc, profile);
    writeSummary(w, data);
    writeAnalysis(w, analysis, aiError);
    writeExerciseProgress(w, data);
    writeMeasurements(w, periodMeasurements);
    writeTrainingLog(w, doc, periodLogs, routines, data.period.label.toUpperCase());

    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.text(pdfSafe(`Gym Tracker · ${generatedAt} · Página ${i} de ${pages}`), w.pageWidth / 2, 290, { align: 'center' });
    }
    return doc;
}
