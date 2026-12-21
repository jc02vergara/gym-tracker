import React, { useState } from 'react';
import { useStore } from '../hooks/useStore';
import { FileText, Download } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { toast } from 'sonner';
import { ProfileSummary } from './profile/ProfileSummary';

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
    const { user, updateUser, logs, routines, measurements } = useStore();
    const [isGenerating, setIsGenerating] = useState(false);
    const [reportTimeframe, setReportTimeframe] = useState('todo'); // 'todo', 'dia', 'semana', 'mes', 'año'
    const [pdfUrl, setPdfUrl] = useState(null);
    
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

    const generatePdfReport = async () => {
        setIsGenerating(true);
        setPdfUrl(null);
        try {
            const formatDate = (dateStr) => {
                if (!dateStr) return '-';
                const date = new Date(dateStr);
                const options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
                const formatted = date.toLocaleDateString('es-ES', options);
                return formatted.charAt(0).toUpperCase() + formatted.slice(1);
            };

            const doc = new jsPDF();
            const pageWidth = doc.internal.pageSize.getWidth();
            
            // Título
            doc.setFontSize(22);
            doc.setTextColor(214, 77, 33); // Accent
            doc.text('REPORTE DE PROGRESO - GYM TRACKER', pageWidth / 2, 20, { align: 'center' });
            
            let yPos = 35;
            
            // 1. Datos personales y contexto
            doc.setFontSize(14);
            doc.setTextColor(255, 255, 255);
            doc.setFillColor(29, 28, 25);
            doc.rect(14, yPos - 6, pageWidth - 28, 8, 'F');
            doc.text('1. Datos Personales y Contexto', 16, yPos);
            yPos += 10;
            
            doc.setFontSize(10);
            doc.setTextColor(40, 40, 40);
            doc.text(`Nombre: ${profileData.name || 'Usuario'}`, 14, yPos);
            doc.text(`Edad: ${profileData.age || 'No especificada'}`, 100, yPos);
            yPos += 6;
            doc.text(`Estatura: ${profileData.height ? profileData.height + ' cm' : 'No especificada'}`, 14, yPos);
            doc.text(`Peso Inicial/Actual: ${profileData.weight ? profileData.weight + ' kg' : 'No especificado'}`, 100, yPos);
            yPos += 6;
            doc.text(`Fecha de inicio: ${formatDate(profileData.start_date)}`, 14, yPos);
            doc.text(`Objetivo Principal: ${profileData.goal.toUpperCase()}`, 100, yPos);
            yPos += 6;
            doc.text(`Observaciones generales: ${profileData.observations || 'Ninguna'}`, 14, yPos);
            
            yPos += 15;

            // Filter data based on timeframe
            const now = new Date();
            let startDate = new Date(0); // Default 'todo' (1970)

            if (reportTimeframe === 'dia') {
                startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            } else if (reportTimeframe === 'semana') {
                const day = now.getDay() || 7; // lunes = 1 … domingo = 7
                startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (day - 1));
            } else if (reportTimeframe === 'mes') {
                startDate = new Date(now.getFullYear(), now.getMonth(), 1);
            } else if (reportTimeframe === 'año') {
                startDate = new Date(now.getFullYear(), 0, 1);
            }

            const filteredMeasurements = measurements.filter(m => new Date(m.date) >= startDate);
            const filteredLogs = logs.filter(l => new Date(l.created_at || l.date) >= startDate);

            // 3. Indicadores Físicos Dinámicos
            const recentMeasurements = [...filteredMeasurements].sort((a,b) => new Date(b.date) - new Date(a.date)).slice(0, 10);
            
            doc.setFontSize(14);
            doc.setFillColor(29, 28, 25);
            doc.rect(14, yPos - 6, pageWidth - 28, 8, 'F');
            doc.setTextColor(255, 255, 255);
            doc.text('2. Indicadores Físicos (Historial de Progreso)', 16, yPos);
            yPos += 5;
            
            if (recentMeasurements.length > 0) {
                // Determine all unique keys in 'data'
                const measureKeys = new Set();
                recentMeasurements.forEach(m => {
                    const mData = m.data || { Pecho: m.chest, Glúteos: m.waist, Brazos: m.arms, Piernas: m.legs };
                    Object.keys(mData).forEach(k => { if(mData[k]) measureKeys.add(k); });
                });
                const sortedKeys = Array.from(measureKeys).sort();

                const measHead = [['Fecha', 'Peso (kg)', ...sortedKeys]];
                const measBody = recentMeasurements.map(m => {
                    const mData = m.data || { Pecho: m.chest, Glúteos: m.waist, Brazos: m.arms, Piernas: m.legs };
                    return [
                        formatDate(m.date),
                        m.weight ? `${m.weight} kg` : '-',
                        ...sortedKeys.map(k => mData[k] ? `${mData[k]} cm` : '-')
                    ];
                });
                
                autoTable(doc, {
                    startY: yPos,
                    head: measHead,
                    body: measBody,
                    theme: 'grid',
                    headStyles: { fillColor: [214, 77, 33], textColor: 255, fontSize: 8 },
                    styles: { fontSize: 7, cellPadding: 2 }
                });
                yPos = doc.lastAutoTable.finalY + 15;
            } else {
                yPos += 5;
                doc.setFontSize(10);
                doc.setTextColor(100, 100, 100);
                doc.text('No hay registros de medidas corporales.', 14, yPos);
                yPos += 15;
            }

            // 4. Registro de Entrenamiento (Últimos entrenamientos)
            doc.setFontSize(14);
            doc.setFillColor(29, 28, 25);
            doc.rect(14, yPos - 6, pageWidth - 28, 8, 'F');
            doc.setTextColor(255, 255, 255);
            doc.text(`3. Registro de Entrenamiento (${reportTimeframe.toUpperCase()})`, 16, yPos);
            yPos += 5;

            const recentLogs = [...filteredLogs].sort((a,b) => new Date(b.created_at || b.date) - new Date(a.created_at || a.date));
            
            if (recentLogs.length > 0) {
                const groupedLogs = new Map(); // Week -> Map(Routine -> Logs)
                const getWeekLabel = (d) => {
                    const logDate = new Date(d);
                    const day = logDate.getDay() || 7; 
                    const monday = new Date(logDate);
                    monday.setDate(logDate.getDate() - day + 1);
                    const sunday = new Date(monday);
                    sunday.setDate(monday.getDate() + 6);
                    return `Semana del ${formatDate(monday)} al ${formatDate(sunday)}`;
                };

                recentLogs.forEach(l => {
                    const logDate = new Date(l.created_at || l.date);
                    const weekStr = getWeekLabel(logDate);
                    
                    let routineName = 'Rutina General';
                    let exName = 'Ejercicio Desconocido';
                    routines.forEach(r => {
                        const ex = r.exercises?.find(e => e.id === l.exerciseId);
                        if (ex) {
                            routineName = r.name || 'Rutina General';
                            exName = ex.name;
                        }
                    });

                    if (!groupedLogs.has(weekStr)) groupedLogs.set(weekStr, new Map());
                    const weekGroup = groupedLogs.get(weekStr);
                    if (!weekGroup.has(routineName)) weekGroup.set(routineName, []);
                    
                    weekGroup.get(routineName).push([
                        formatDate(logDate),
                        exName,
                        `${l.completedSets || l.sets} x ${l.reps}`,
                        `${l.weight} ${l.unit}`
                    ]);
                });

                groupedLogs.forEach((routinesMap, weekLabel) => {
                    if (yPos > 250) { doc.addPage(); yPos = 20; }
                    
                    doc.setFontSize(12);
                    doc.setTextColor(214, 77, 33);
                    doc.text(weekLabel, 14, yPos);
                    yPos += 8;

                    routinesMap.forEach((logsBody, routineName) => {
                        if (yPos > 260) { doc.addPage(); yPos = 20; }
                        
                        doc.setFontSize(10);
                        doc.setTextColor(255, 255, 255);
                        doc.setFillColor(46, 44, 40);
                        doc.rect(14, yPos - 5, pageWidth - 28, 7, 'F');
                        doc.text(`Rutina: ${routineName}`, 16, yPos);
                        yPos += 4;

                        autoTable(doc, {
                            startY: yPos,
                            head: [['Fecha', 'Ejercicio', 'SeriesxReps', 'Peso']],
                            body: logsBody,
                            theme: 'grid',
                            headStyles: { fillColor: [74, 71, 64], textColor: 255 },
                            styles: { fontSize: 8 }
                        });
                        yPos = doc.lastAutoTable.finalY + 10;
                    });
                    yPos += 5; // Extra space between weeks
                });

            } else {
                yPos += 5;
                doc.setFontSize(10);
                doc.setTextColor(100, 100, 100);
                doc.text('No hay registros de entrenamiento recientes.', 14, yPos);
                yPos += 15;
            }
            
            // 5. Análisis y Rendimiento
            if (yPos > 240) { doc.addPage(); yPos = 20; }
            doc.setFontSize(14);
            doc.setFillColor(29, 28, 25);
            doc.rect(14, yPos - 6, pageWidth - 28, 8, 'F');
            doc.setTextColor(255, 255, 255);
            doc.text('4. Análisis y Observaciones', 16, yPos);
            yPos += 10;
            
            doc.setFontSize(10);
            doc.setTextColor(40, 40, 40);
            
            // Calculate total workouts, volume, etc. based on filter
            const totalWorkouts = filteredLogs.length;
            const uniqueExercises = new Set(filteredLogs.map(l => l.exerciseId)).size;
            
            doc.text(`Total de series registradas en este periodo: ${totalWorkouts}`, 14, yPos);
            yPos += 6;
            doc.text(`Ejercicios distintos practicados: ${uniqueExercises}`, 14, yPos);
            yPos += 10;
            
            doc.setFont(undefined, 'bold');
            doc.text('Recomendaciones generadas:', 14, yPos);
            doc.setFont(undefined, 'normal');
            yPos += 6;
            
            const lines = doc.splitTextToSize(
                "• Mantener el registro constante para evaluar la progresión de cargas en ejercicios compuestos.\n" +
                "• Comparar el incremento de medidas versus el peso para verificar la composición corporal.", 
                pageWidth - 28
            );
            doc.text(lines, 14, yPos);
            
            // Footer
            doc.setFontSize(8);
            doc.setTextColor(150, 150, 150);
            doc.text(`Generado el ${new Date().toLocaleString()} por Gym Tracker App`, pageWidth / 2, 290, { align: 'center' });

            const fileName = `Reporte_Gym_${new Date().toISOString().split('T')[0]}.pdf`;
            const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth <= 768;
            
            if (isMobile) {
                const blob = doc.output('blob');
                const file = new File([blob], fileName, { type: 'application/pdf' });

                try {
                    // Web Share API (compartir archivo desde el navegador móvil)
                    if (navigator.canShare && navigator.canShare({ files: [file] })) {
                        await navigator.share({
                            title: 'Reporte de Gimnasio',
                            text: 'Aquí está mi reporte de progreso',
                            files: [file],
                        });
                    } else {
                        doc.save(fileName);
                    }
                    toast.success('Reporte listo. Revisa tu visor de PDF o menú de compartir.');
                } catch (err) {
                    if (err?.name === 'AbortError') return; // el usuario canceló el menú de compartir
                    console.error('Share error', err);
                    const url = URL.createObjectURL(blob);
                    setPdfUrl(url);
                    window.open(url, '_blank');
                    toast.error('No se pudo compartir, abriendo el PDF en una pestaña...');
                }
            } else {
                doc.save(fileName);
                toast.success('Reporte PDF generado exitosamente');
            }
        } catch (error) {
            console.error('PDF error', error);
            toast.error('Error al generar el PDF');
        } finally {
            setIsGenerating(false);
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
                    <p className="card-sub">Tus datos, medidas y registros de entrenamiento en un documento.</p>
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

                <button className="btn btn--primary btn--lg btn--block" onClick={generatePdfReport} disabled={isGenerating}>
                    <FileText size={20} aria-hidden="true" />
                    {isGenerating ? 'Generando…' : 'Crear informe'}
                </button>

                {pdfUrl && !isGenerating && (
                    <a className="btn btn--lg btn--block" href={pdfUrl} target="_blank" rel="noreferrer">
                        <Download size={20} aria-hidden="true" /> Abrir informe
                    </a>
                )}
            </section>
        </div>
    );
}
