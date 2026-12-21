import { supabase } from '../supabase';

// Llama a la Edge Function `ai` (Gemini). Lanza un Error con un mensaje listo para mostrar.
export async function askAI(action, payload = {}) {
    if (!navigator.onLine) throw new Error('Necesitas conexión para usar el asistente.');

    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const { data, error } = await supabase.functions.invoke('ai', { body: { action, timeZone, ...payload } });
    if (!error) return data;

    // FunctionsHttpError trae la respuesta original con el mensaje de la función
    let message = 'No se pudo contactar con el asistente.';
    try {
        const body = await error.context?.json();
        if (body?.error) message = body.error;
    } catch { /* respuesta sin JSON */ }
    throw new Error(message);
}
