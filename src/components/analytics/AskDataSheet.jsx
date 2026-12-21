import { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, X } from 'lucide-react';
import { useStore } from '../../hooks/useStore';
import { askAI } from '../../utils/ai';

const SUGGESTIONS = [
    '¿Cuánto ha subido mi fuerza en el último mes?',
    '¿Qué ejercicio llevo más tiempo sin hacer?',
    '¿Cuántos días entrené el mes pasado?',
    '¿Cómo ha cambiado mi peso corporal?',
];

// messages vive en AnalyticsView para conservar la conversación al cerrar y reabrir
export function AskDataSheet({ messages, onMessagesChange, onClose }) {
    const { syncNow } = useStore();
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const endRef = useRef(null);

    useEffect(() => {
        endRef.current?.scrollIntoView({ block: 'end' });
    }, [messages, loading]);

    const send = async (text) => {
        const question = text.trim();
        if (!question || loading) return;
        const next = [...messages, { role: 'user', text: question }];
        onMessagesChange(next);
        setInput('');
        setError(null);
        setLoading(true);
        try {
            // El asistente lee del servidor: subir antes lo pendiente
            await syncNow();
            const { reply } = await askAI('chat', { messages: next });
            onMessagesChange([...next, { role: 'model', text: reply }]);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="overlay" onClick={onClose}>
            <div className="sheet stack" style={{ '--gap': '1rem' }} role="dialog" aria-modal="true" aria-labelledby="ask-title" onClick={e => e.stopPropagation()}>
                <div className="row row--between">
                    <h2 className="card-title row" id="ask-title" style={{ fontSize: '1.25rem', '--gap': '0.5rem' }}>
                        <Sparkles size={18} style={{ color: 'var(--primary)' }} aria-hidden="true" /> Pregunta a tus datos
                    </h2>
                    <button className="icon-btn" onClick={onClose} aria-label="Cerrar">
                        <X size={22} />
                    </button>
                </div>

                {messages.length === 0 ? (
                    <div className="stack" style={{ '--gap': '0.5rem' }}>
                        <p className="card-sub" style={{ margin: 0 }}>Pregunta lo que quieras sobre tus entrenamientos y medidas. Prueba con:</p>
                        <div className="row row--wrap" style={{ '--gap': '0.5rem' }}>
                            {SUGGESTIONS.map(s => (
                                <button key={s} type="button" className="chip" onClick={() => send(s)}>{s}</button>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="chat-log" aria-live="polite">
                        {messages.map((m, i) => (
                            <p key={i} className={m.role === 'user' ? 'chat-msg chat-msg--user' : 'chat-msg'}>{m.text}</p>
                        ))}
                        {loading && <p className="chat-msg muted">Consultando tus datos…</p>}
                        <div ref={endRef} />
                    </div>
                )}

                {error && <p className="muted" role="alert" style={{ margin: 0, fontSize: '0.875rem' }}>{error}</p>}

                <form className="chat-form" onSubmit={e => { e.preventDefault(); send(input); }}>
                    <input
                        className="input grow"
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        placeholder="Escribe tu pregunta…"
                        maxLength={500}
                        aria-label="Pregunta"
                    />
                    <button type="submit" className="btn btn--primary" disabled={loading || !input.trim()} aria-label="Enviar">
                        <Send size={18} aria-hidden="true" />
                    </button>
                </form>
            </div>
        </div>
    );
}
