import React, { useState } from 'react';
import { useStore } from '../hooks/useStore';
import { FileText, Download, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { ProfileSummary } from './profile/ProfileSummary';
import { ReportAnalysis } from './profile/ReportAnalysis';
import { buildReportData, periodRange } from './profile/reportData';
import { createReportPdf } from './profile/pdfReport';
import { EXERCISE_CATALOG } from '../data/exerciseCatalog';
import { askAI } from '../utils/ai';

// Para añadir grupo muscular a los ejercicios elegidos del catálogo
const CATALOG_BY_NAME = new Map(EXERCISE_CATALOG.map(e => [e.name.toLowerCase(), e]));

const isMobileDevice = () =>
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth <= 768;

const STAGE_LABELS = { analyzing: 'Analizando tu historial con IA…', pdf: 'Generando PDF…' };

// Valores del formulario a partir del usuario guardado
const profileFromUser = (user) => ({
    name: user?.name || '',
    age: user?.age ?? '',
    height: user?.height ?? '',
    weight: user?.weight ?? '',
    start_date: user?.start_date || new Date().toISOString().split('T')[0],
    goal: user?.goal || 'hipertrofia',
    observations: user?.observations || '',
    rest_time: user?.rest_time ?? 180,
});

export function ProfileView() {
    const { user, updateUser, logs, routines, measurements, sessions } = useStore();
    const [reportTimeframe, setReportTimeframe] = useState('todo'); // 'todo', 'dia', 'semana', 'mes', 'año'
    const [useAI, setUseAI] = useState(true);
    const [stage, setStage] = useState(null); // null | 'analyzing' | 'pdf'
    const [report, setReport] = useState(null); // { url, file } del último PDF
    const [analysis, setAnalysis] = useState(null);
    const [aiError, setAiError] = useState(null);
    const isGenerating = stage !== null;
    
    // Cambios sin guardar. Mientras sea null, el formulario sigue al usuario guardado,
    // así se rellena aunque los datos lleguen del servidor después de abrir la página.
    const [draft, setDraft] = useState(null);
    const [isSaving, setIsSaving] = useState(false);
    const profileData = draft ?? profileFromUser(user);

    const handleProfileChange = (e) => {
        const { name, value } = e.target;
        setDraft(prev => ({ ...(prev ?? profileFromUser(user)), [name]: value }));
    };

    const saveProfile = async (e) => {
        e.preventDefault();
        if (!draft) return;
        setIsSaving(true);
        try {
            // Un número vacío se guarda como null: la base de datos rechaza ''
            const toSave = { ...draft };
            for (const key of ['age', 'height', 'weight', 'rest_time']) {
                if (toSave[key] === '') toSave[key] = null;
            }
            const result = await updateUser(toSave);
            setDraft(null);
            if (result === 'queued') toast.success('Guardado en el móvil. Se sincronizará cuando haya conexión.');
            else toast.success('Perfil actualizado');
        } catch {
            toast.error('No se pudo guardar el perfil. Revisa los datos e inténtalo de nuevo.');
        } finally {
            setIsSaving(false);
        }
    };

    const generateReport = async () => {
        setStage(useAI ? 'analyzing' : 'pdf');
        setAnalysis(null);
        setAiError(null);
        if (report?.url) URL.revokeObjectURL(report.url);
        setReport(null);
        try {
            const { start } = periodRange(reportTimeframe);
            const periodLogs = logs.filter(l => new Date(l.created_at || l.date) >= start);
            const periodMeasurements = measurements.filter(m => new Date(m.date) >= start);
            const data = buildReportData({ timeframe: reportTimeframe, profile: profileData, logs, measurements, routines, sessions, catalog: CATALOG_BY_NAME });

            // Sin IA el informe sale igual, solo sin la sección de análisis
            let aiResult = null;
            let aiFailure = null;
            if (useAI) {
                try {
                    aiResult = await askAI('report', { report: data });
                    setAnalysis({ ...aiResult, periodLabel: data.period.label });
                } catch (err) {
                    aiFailure = err.message;
                    setAiError(err.message);
                    toast.error('El informe se creó sin el análisis de IA.', { description: err.message });
                }
            }

            setStage('pdf');
            const doc = createReportPdf({ profile: profileData, data, analysis: aiResult, aiError: aiFailure, periodLogs, periodMeasurements, routines });
            const fileName = `Informe_Gym_${new Date().toISOString().split('T')[0]}.pdf`;
            const blob = doc.output('blob');
            setReport({ url: URL.createObjectURL(blob), file: new File([blob], fileName, { type: 'application/pdf' }) });

            // En el móvil, compartir necesita un toque reciente del usuario: tras esperar a la IA ya no lo hay
            if (isMobileDevice()) {
                toast.success('Informe listo. Pulsa Compartir o Abrir.');
            } else {
                doc.save(fileName);
                toast.success('Informe PDF descargado');
            }
        } catch (error) {
            console.error('PDF error', error);
            toast.error('Error al generar el informe');
        } finally {
            setStage(null);
        }
    };

    const shareReport = async () => {
        try {
            if (navigator.canShare?.({ files: [report.file] })) {
                await navigator.share({ title: 'Informe de progreso', text: 'Mi informe de progreso del gimnasio', files: [report.file] });
            } else {
                window.open(report.url, '_blank');
            }
        } catch (err) {
            if (err?.name === 'AbortError') return; // el usuario canceló el menú de compartir
            console.error('Share error', err);
            window.open(report.url, '_blank');
        }
    };

    return (
        <div className="stack" style={{ '--gap': '1.25rem', paddingBottom: '2rem' }}>
            <div className="page-head">
                <div>
                    <h1 className="page-title">Perfil</h1>
                    <p className="page-sub">{user?.email || 'Tus datos y tu informe'}</p>
                </div>
            </div>

            <ProfileSummary user={user} logs={logs} measurements={measurements} routines={routines} />

            <form onSubmit={saveProfile} className="card stack" style={{ '--gap': '1rem' }}>
                <div>
                    <h2 className="card-title">Punto de partida</h2>
                    <p className="card-sub">Sale en el informe PDF para dar contexto a tu progreso.</p>
                </div>

                <label className="field">
                    <span className="field__label">Nombre</span>
                    <input className="input" type="text" name="name" autoComplete="name" value={profileData.name} onChange={handleProfileChange} placeholder="Tu nombre" />
                </label>

                <div className="profile-grid">
                    <label className="field">
                        <span className="field__label">Edad</span>
                        <input className="input num" type="number" inputMode="numeric" name="age" value={profileData.age} onChange={handleProfileChange} placeholder="25" />
                    </label>
                    <label className="field">
                        <span className="field__label">Estatura (cm)</span>
                        <input className="input num" type="number" inputMode="numeric" name="height" value={profileData.height} onChange={handleProfileChange} placeholder="175" />
                    </label>
                    <label className="field">
                        <span className="field__label">Peso inicial (kg)</span>
                        <input className="input num" type="number" inputMode="decimal" name="weight" value={profileData.weight} onChange={handleProfileChange} placeholder="70,5" />
                    </label>
                    <label className="field">
                        <span className="field__label">Fecha de inicio</span>
                        <input className="input" type="date" name="start_date" value={profileData.start_date} onChange={handleProfileChange} />
                    </label>
                </div>

                <label className="field">
                    <span className="field__label">Objetivo principal</span>
                    <select className="input" name="goal" value={profileData.goal} onChange={handleProfileChange}>
                        <option value="hipertrofia">Hipertrofia</option>
                        <option value="mejora estética">Mejora estética</option>
                        <option value="fuerza">Ganar fuerza</option>
                        <option value="pérdida de peso">Perder peso</option>
                        <option value="salud">Salud general</option>
                    </select>
                </label>

                <label className="field">
                    <span className="field__label">Descanso entre series (segundos)</span>
                    <input className="input num" type="number" inputMode="numeric" name="rest_time" value={profileData.rest_time} onChange={handleProfileChange} placeholder="180" />
                    <span className="faint" style={{ fontSize: '0.8125rem' }}>El temporizador arranca con este tiempo al marcar una serie. 90 = 1,5 min.</span>
                </label>

                <label className="field">
                    <span className="field__label">Observaciones (lesiones, experiencia)</span>
                    <textarea className="input" name="observations" value={profileData.observations} onChange={handleProfileChange} placeholder="Principiante, molestia en el hombro derecho…" />
                </label>

                <button type="submit" className="btn btn--block" disabled={!draft || isSaving}>
                    {isSaving ? 'Guardando…' : draft ? 'Guardar cambios' : 'Sin cambios'}
                </button>
            </form>

            <section className="card stack" style={{ '--gap': '1rem' }} aria-labelledby="report-title">
                <div>
                    <h2 className="card-title" id="report-title">Informe en PDF</h2>
                    <p className="card-sub">Tu evolución, medidas y registros en un documento, con un análisis de la IA: qué has mejorado, qué falla y qué hacer ahora.</p>
                </div>

                <label className="field">
                    <span className="field__label">Periodo</span>
                    <select className="input" value={reportTimeframe} onChange={(e) => setReportTimeframe(e.target.value)}>
                        <option value="todo">Todo el historial</option>
                        <option value="dia">Hoy</option>
                        <option value="semana">Esta semana</option>
                        <option value="mes">Este mes</option>
                        <option value="año">Este año</option>
                    </select>
                </label>

                <label className="row" style={{ '--gap': '0.625rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={useAI} onChange={(e) => setUseAI(e.target.checked)} style={{ width: '1.125rem', height: '1.125rem', accentColor: 'var(--primary)' }} />
                    <span>Incluir análisis con IA <span className="faint" style={{ fontSize: '0.8125rem' }}>(gasta 1 consulta)</span></span>
                </label>

                <button className="btn btn--primary btn--lg btn--block" onClick={generateReport} disabled={isGenerating}>
                    <FileText size={20} aria-hidden="true" />
                    {isGenerating ? STAGE_LABELS[stage] : 'Crear informe'}
                </button>

                {report && !isGenerating && (
                    <div className="row">
                        <button className="btn btn--lg grow" onClick={shareReport}>
                            <Share2 size={20} aria-hidden="true" /> Compartir
                        </button>
                        <a className="btn btn--lg grow" href={report.url} target="_blank" rel="noreferrer">
                            <Download size={20} aria-hidden="true" /> Abrir
                        </a>
                    </div>
                )}
                {aiError && !isGenerating && (
                    <p className="muted" role="alert" style={{ margin: 0, fontSize: '0.875rem' }}>Análisis no incluido: {aiError}</p>
                )}
            </section>

            {analysis && <ReportAnalysis analysis={analysis} periodLabel={analysis.periodLabel} />}
        </div>
    );
}
