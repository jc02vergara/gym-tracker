// Asistente de IA (Gemini) de Gym Tracker.
// Acciones: "summary" (resumen post-entreno), "coach" (sugerencia de progresión) y "chat" (preguntas sobre tus datos).
// La clave de Gemini solo vive aquí. Los datos se leen con el JWT del usuario, así que RLS sigue aplicando.

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.91.0";

const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
// Modelos en orden de preferencia: si uno está saturado se pasa al siguiente.
// El principal es el alias que Google mantiene apuntando al Flash más reciente (secreto GEMINI_MODEL).
const GEMINI_MODELS = [...new Set([
  Deno.env.get("GEMINI_MODEL") ?? "gemini-flash-latest",
  ...(Deno.env.get("GEMINI_FALLBACK_MODELS") ?? "gemini-flash-lite-latest,gemini-2.5-flash").split(","),
].map((m) => m.trim()).filter(Boolean))];
// Saturación o fallo temporal de Google: se reintenta con espera y luego con el siguiente modelo
const RETRYABLE_STATUS = new Set([429, 500, 503, 504]);
const RETRY_DELAYS_MS = [800, 2000];
const DAILY_LIMIT = Number(Deno.env.get("AI_DAILY_LIMIT") ?? 40);

const ACTIONS = new Set(["summary", "coach", "chat", "report"]);
const MAX_TOOL_ROUNDS = 5;
const MAX_INPUT_CHARS = 30000;
// El informe lleva el historial resumido de todos los ejercicios
const MAX_REPORT_CHARS = 90000;
const PAGE_SIZE = 1000;
const MAX_LOG_ROWS = 10000;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método no permitido." }, 405);

  try {
    if (!GEMINI_API_KEY) throw new HttpError(500, "Falta configurar GEMINI_API_KEY en Supabase.");

    const authHeader = req.headers.get("Authorization") ?? "";
    // La clave publicable que envía la app; la anon heredada solo como respaldo
    const apiKey = req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, apiKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });

    const { data: { user }, error: authError } = await supabase.auth.getUser(authHeader.replace(/^Bearer\s+/i, ""));
    if (authError || !user) throw new HttpError(401, "Inicia sesión para usar el asistente.");

    const body = await req.json().catch(() => null);
    if (!body || !ACTIONS.has(body.action)) throw new HttpError(400, "Petición inválida.");
    const maxChars = body.action === "report" ? MAX_REPORT_CHARS : MAX_INPUT_CHARS;
    if (JSON.stringify(body).length > maxChars) throw new HttpError(413, "La petición es demasiado grande.");

    const { data: allowed, error: quotaError } = await supabase.rpc("consume_ai_quota", { p_limit: DAILY_LIMIT });
    if (quotaError) throw quotaError;
    if (!allowed) throw new HttpError(429, `Has llegado al límite de ${DAILY_LIMIT} consultas de hoy. Vuelve mañana.`);

    const timeZone = validTimeZone(body.timeZone);
    if (body.action === "summary") return json(await sessionSummary(body.session));
    if (body.action === "coach") return json(await coachSuggestion(body.exercise, body.history, timeZone));
    if (body.action === "report") return json(await progressReport(body.report, timeZone));
    return json(await chatWithData(supabase, body.messages, timeZone));
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    console.error(err);
    return json({ error: "El asistente no está disponible ahora mismo." }, 502);
  }
});

/* Gemini */

type Part = { text?: string; thought?: boolean; functionCall?: { id?: string; name: string; args?: Record<string, unknown> }; [key: string]: unknown };
type Content = { role: string; parts: Part[] };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function gemini(payload: Record<string, unknown>): Promise<Content> {
  const body = JSON.stringify(payload);
  let lastStatus = 0;

  for (const model of GEMINI_MODELS) {
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_API_KEY! },
        body,
      });
      if (res.ok) {
        const data = await res.json();
        const content = data.candidates?.[0]?.content;
        if (!content?.parts?.length) throw new HttpError(502, "El asistente no devolvió ninguna respuesta.");
        return content;
      }

      lastStatus = res.status;
      console.error("Gemini error", model, res.status, await res.text());
      if (res.status === 401 || res.status === 403) throw new HttpError(500, "La clave de Gemini no es válida o no tiene permiso.");
      // 404: el modelo no existe (o se retiró), se prueba el siguiente
      if (!RETRYABLE_STATUS.has(res.status)) break;
      if (attempt < RETRY_DELAYS_MS.length) await sleep(RETRY_DELAYS_MS[attempt]);
    }
  }

  if (RETRYABLE_STATUS.has(lastStatus)) throw new HttpError(503, "Gemini está saturado ahora mismo. Prueba de nuevo en un minuto.");
  throw new HttpError(502, "El asistente no está disponible ahora mismo.");
}

// Texto visible de la respuesta, sin las partes de razonamiento
const textOf = (content: Content) =>
  content.parts.filter((p) => typeof p.text === "string" && !p.thought).map((p) => p.text).join("");

async function geminiJson(system: string, prompt: string, schema: Record<string, unknown>) {
  const content = await gemini({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: "application/json", responseSchema: schema },
  });
  try {
    return JSON.parse(textOf(content));
  } catch {
    throw new HttpError(502, "No se pudo leer la respuesta del asistente.");
  }
}

/* #3 Resumen post-entreno */

const SUMMARY_SCHEMA = {
  type: "OBJECT",
  properties: {
    headline: { type: "STRING", description: "Titular breve y motivador, máximo 8 palabras" },
    summary: { type: "STRING", description: "2-3 frases sobre la sesión" },
    highlights: { type: "ARRAY", items: { type: "STRING" }, description: "1-3 logros o datos concretos" },
    nextTime: { type: "STRING", description: "Un consejo concreto para la próxima sesión" },
  },
  required: ["headline", "summary", "highlights", "nextTime"],
};

async function sessionSummary(session: unknown) {
  if (!session || typeof session !== "object") throw new HttpError(400, "Faltan los datos de la sesión.");
  return await geminiJson(
    `Eres un entrenador personal que comenta la sesión de gimnasio que acaba de terminar el usuario.
Escribe en español de España, tuteando, con tono cercano y directo, sin exagerar.
Usa solo los datos recibidos: no inventes ejercicios, pesos ni récords.
"isPR" marca un récord de peso en ese ejercicio. "previous" es la última vez que hizo ese ejercicio antes de hoy.
Compara con "previous" cuando exista. Sin markdown ni emojis.`,
    `Datos de la sesión (JSON):\n${JSON.stringify(session)}`,
    SUMMARY_SCHEMA,
  );
}

/* #1 Coach de progresión */

const COACH_SCHEMA = {
  type: "OBJECT",
  properties: {
    weight: { type: "NUMBER", description: "Peso recomendado para hoy, en la unidad indicada" },
    unit: { type: "STRING", enum: ["kg", "lbs", "placas"] },
    reps: { type: "INTEGER" },
    sets: { type: "INTEGER" },
    decision: { type: "STRING", enum: ["subir", "mantener", "bajar", "descarga"] },
    rationale: { type: "STRING", description: "1-2 frases que expliquen la recomendación con los datos" },
  },
  required: ["weight", "unit", "reps", "sets", "decision", "rationale"],
};

async function coachSuggestion(exercise: unknown, history: unknown, timeZone: string) {
  if (!exercise || typeof exercise !== "object") throw new HttpError(400, "Falta el ejercicio.");
  const logs = Array.isArray(history) ? history.slice(0, 15) : [];
  return await geminiJson(
    `Eres un entrenador de fuerza que aplica sobrecarga progresiva. Recomienda peso, repeticiones y series para el ejercicio de HOY.
Reglas:
- Si en la última sesión completó todas las series ("completedSets" >= "sets") en el tope del rango de repeticiones objetivo, sube el peso al siguiente salto razonable (normalmente 2,5 kg en ejercicios grandes, 1-2 kg en aislamiento; en placas, 1 placa).
- Si completó las series pero no en el tope del rango, mantén el peso y sube repeticiones.
- Si no completó las series, mantén o baja el peso.
- Si lleva 3 o más sesiones sin progresar o las notas mencionan dolor, fatiga o molestias, propone una descarga (bajar un 10-15 %) y dilo.
- Si no hay historial, propone un punto de partida prudente y dilo en la explicación.
- Usa la misma unidad que el último registro. Respeta las series y el rango de repeticiones objetivo.
Escribe la explicación en español de España, tuteando, sin markdown. Hoy es ${today(timeZone)}.`,
    `Ejercicio: ${JSON.stringify(exercise)}\nHistorial (más reciente primero): ${JSON.stringify(logs)}`,
    COACH_SCHEMA,
  );
}

/* Informe de progreso (PDF de Perfil) */

const REPORT_SCHEMA = {
  type: "OBJECT",
  properties: {
    rating: { type: "STRING", enum: ["excelente", "bueno", "mejorable", "insuficiente"], description: "Valoración global del progreso respecto al objetivo" },
    overview: { type: "STRING", description: "Resumen ejecutivo de 3-5 frases con las cifras clave" },
    strengths: { type: "ARRAY", items: { type: "STRING" }, description: "2-5 puntos en los que ha mejorado, con datos" },
    weaknesses: { type: "ARRAY", items: { type: "STRING" }, description: "2-5 puntos que debe mejorar, con datos" },
    mistakes: { type: "ARRAY", items: { type: "STRING" }, description: "0-4 errores concretos detectados en los datos (estancamientos, series sin completar, huecos, desequilibrios)" },
    bodyComposition: { type: "STRING", description: "Evolución del peso y las medidas, interpretada según el objetivo. Si no hay datos, dilo y sugiere registrarlos" },
    exercises: {
      type: "ARRAY",
      description: "Los ejercicios más relevantes (máximo 8)",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          trend: { type: "STRING", enum: ["mejora", "estancado", "retroceso", "sin datos"] },
          comment: { type: "STRING", description: "1 frase con la evolución y qué hacer" },
        },
        required: ["name", "trend", "comment"],
      },
    },
    recommendations: {
      type: "ARRAY",
      description: "3-6 recomendaciones accionables, ordenadas por prioridad",
      items: {
        type: "OBJECT",
        properties: {
          priority: { type: "STRING", enum: ["alta", "media", "baja"] },
          title: { type: "STRING", description: "Máximo 8 palabras" },
          detail: { type: "STRING", description: "1-2 frases concretas (series, cargas, frecuencia)" },
        },
        required: ["priority", "title", "detail"],
      },
    },
    nextGoals: { type: "ARRAY", items: { type: "STRING" }, description: "3-4 objetivos medibles para las próximas 4 semanas" },
  },
  required: ["rating", "overview", "strengths", "weaknesses", "mistakes", "bodyComposition", "exercises", "recommendations", "nextGoals"],
};

async function progressReport(report: unknown, timeZone: string) {
  if (!report || typeof report !== "object") throw new HttpError(400, "Faltan los datos del informe.");
  return await geminiJson(
    `Eres un entrenador personal y analista de rendimiento. Redactas la parte de análisis de un informe de progreso en PDF.
Hoy es ${today(timeZone)}. Escribe en español de España, tuteando, con tono profesional, honesto y motivador. Sin markdown ni emojis.
Cómo leer los datos:
- "profile.goal" es el objetivo del usuario: evalúa todo en función de él (hipertrofia, fuerza, pérdida de peso, estética, salud).
- "totals" es el periodo del informe y "previousPeriod" el periodo anterior de la misma duración (null si el informe cubre todo el historial).
- En "exercises", "est1RMChangePct" es el cambio del 1RM estimado entre el primer y el último registro del periodo; "completionRatePct" es el % de series planificadas que se completaron; "newRecordInPeriod" indica récord frente al historial anterior.
- "notTrainedInPeriod" son ejercicios de sus rutinas que no ha hecho en el periodo.
- "consistency" mide la frecuencia (días por semana, mayor hueco sin entrenar, días desde el último entreno).
- "body" contiene el peso corporal y las medidas en cm; "profile.startWeightKg" es el peso con el que empezó.
- Las notas del usuario pueden mencionar dolor o fatiga: tenlo en cuenta y, si hay dolor, recomienda consultar a un profesional.
Reglas:
- Usa solo los datos recibidos y cita cifras concretas. No inventes ejercicios ni valores.
- Si hay pocos datos (periodo corto o pocos registros), dilo con claridad y céntrate en lo que sí se puede concluir.
- Detecta desequilibrios entre grupos musculares a partir de "bodyPart"/"muscle" o del nombre del ejercicio.
- Las recomendaciones deben ser accionables: cargas, series, repeticiones, frecuencia, descanso, registro de medidas.`,
    `Datos del informe (JSON):\n${JSON.stringify(report)}`,
    REPORT_SCHEMA,
  );
}

/* #6 Pregunta a tus datos */

const CHAT_TOOLS = [
  {
    name: "list_exercises",
    description: "Lista los ejercicios del usuario con su rutina, cuántos registros tiene y la fecha del último.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "get_exercise_history",
    description: "Historial de registros de un ejercicio (peso, reps, series, notas y 1RM estimado), con resumen de mejores marcas.",
    parameters: {
      type: "OBJECT",
      properties: {
        exercise: { type: "STRING", description: "Nombre o parte del nombre del ejercicio" },
        from: { type: "STRING", description: "Fecha inicial AAAA-MM-DD (opcional)" },
        to: { type: "STRING", description: "Fecha final AAAA-MM-DD, incluida (opcional)" },
      },
      required: ["exercise"],
    },
  },
  {
    name: "get_training_summary",
    description: "Resumen del entrenamiento en un periodo: días entrenados, volumen, series, sesiones, desglose por ejercicio y por semana.",
    parameters: {
      type: "OBJECT",
      properties: {
        from: { type: "STRING", description: "Fecha inicial AAAA-MM-DD (opcional)" },
        to: { type: "STRING", description: "Fecha final AAAA-MM-DD, incluida (opcional)" },
      },
    },
  },
  {
    name: "get_body_measurements",
    description: "Peso corporal y medidas corporales registradas por el usuario.",
    parameters: {
      type: "OBJECT",
      properties: {
        from: { type: "STRING", description: "Fecha inicial AAAA-MM-DD (opcional)" },
        to: { type: "STRING", description: "Fecha final AAAA-MM-DD, incluida (opcional)" },
      },
    },
  },
];

type ChatMessage = { role: "user" | "model"; text: string };

async function chatWithData(supabase: SupabaseClient, messages: unknown, timeZone: string) {
  if (!Array.isArray(messages) || messages.length === 0) throw new HttpError(400, "Escribe una pregunta.");

  const contents: Content[] = (messages as ChatMessage[]).slice(-12).map((m) => ({
    role: m.role === "model" ? "model" : "user",
    parts: [{ text: String(m.text ?? "").slice(0, 2000) }],
  }));
  const systemInstruction = {
    parts: [{
      text: `Eres el asistente de análisis de Gym Tracker. Respondes preguntas del usuario sobre SUS propios datos de entrenamiento.
Hoy es ${today(timeZone)} (zona horaria ${timeZone}).
- Consulta siempre los datos con las herramientas antes de dar cifras; nunca inventes números.
- Si un ejercicio no aparece, usa list_exercises para ver los nombres reales.
- Los pesos de volumen están en kg; "placas" es una unidad aparte que no se convierte.
- Responde en español de España, tuteando, breve (máximo unas 6 frases o una lista corta con guiones). Sin markdown con asteriscos ni almohadillas.
- No des consejos médicos; ante dolor o lesión, recomienda consultar a un profesional.`,
    }],
  };
  const tools = dataTools(supabase, timeZone);

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const content = await gemini({
      systemInstruction,
      contents,
      tools: [{ functionDeclarations: CHAT_TOOLS }],
      // En la última vuelta se obliga a responder con lo que ya tiene
      ...(round === MAX_TOOL_ROUNDS ? { toolConfig: { functionCallingConfig: { mode: "NONE" } } } : {}),
    });
    // Se devuelve tal cual: Gemini necesita sus firmas de razonamiento en el siguiente turno
    contents.push(content);

    const calls = content.parts.filter((p) => p.functionCall);
    if (calls.length === 0) return { reply: textOf(content).trim() || "No he encontrado una respuesta." };

    const responses = await Promise.all(calls.map(async ({ functionCall }) => {
      let response: unknown;
      try {
        response = await tools.run(functionCall!.name, functionCall!.args ?? {});
      } catch (err) {
        console.error("Tool error", functionCall!.name, err);
        response = { error: "No se pudieron leer los datos." };
      }
      return {
        functionResponse: {
          ...(functionCall!.id ? { id: functionCall!.id } : {}),
          name: functionCall!.name,
          response: { result: response },
        },
      };
    }));
    contents.push({ role: "user", parts: responses });
  }
  throw new HttpError(502, "El asistente no llegó a una respuesta.");
}

/* Lectura de datos para las herramientas */

type LogRow = {
  exercise_id: string;
  weight: number;
  reps: number;
  sets: number | null;
  completed_sets: number | null;
  unit: string | null;
  notes: string | null;
  created_at: string;
};

const toKg = (log: LogRow) => (log.unit === "lbs" ? (log.weight || 0) / 2.20462 : log.weight || 0);
const setsDone = (log: LogRow) => log.completed_sets || log.sets || 0;
const epley = (weight: number, reps: number) => (reps <= 1 ? weight : weight * (1 + reps / 30));
const round1 = (n: number) => Math.round(n * 10) / 10;
const normalize = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

function dataTools(supabase: SupabaseClient, timeZone: string) {
  const localDay = (iso: string) => new Date(iso).toLocaleDateString("sv-SE", { timeZone });
  const inRange = (day: string, from?: string, to?: string) => (!from || day >= from) && (!to || day <= to);

  let exercisesPromise: Promise<{ id: string; name: string; routine: string }[]> | undefined;
  const exercises = () =>
    exercisesPromise ??= (async () => {
      const { data, error } = await supabase.from("exercises").select("id, name, routines(name)");
      if (error) throw error;
      return (data ?? []).map((e: any) => ({ id: e.id, name: e.name, routine: e.routines?.name ?? "" }));
    })();

  // Pide un día de margen por cada lado y filtra después por el día local del usuario
  async function fetchLogs({ from, to, exerciseIds }: { from?: string; to?: string; exerciseIds?: string[] }) {
    const rows: LogRow[] = [];
    for (let offset = 0; offset < MAX_LOG_ROWS; offset += PAGE_SIZE) {
      let query = supabase
        .from("logs")
        .select("exercise_id, weight, reps, sets, completed_sets, unit, notes, created_at")
        .order("created_at")
        .order("id")
        .range(offset, offset + PAGE_SIZE - 1);
      if (from) query = query.gte("created_at", shiftDay(from, -1));
      if (to) query = query.lt("created_at", shiftDay(to, 2));
      if (exerciseIds) query = query.in("exercise_id", exerciseIds);
      const { data, error } = await query;
      if (error) throw error;
      rows.push(...(data as LogRow[]));
      if (data.length < PAGE_SIZE) break;
    }
    return rows.filter((log) => inRange(localDay(log.created_at), from, to));
  }

  async function listExercises() {
    const [list, logs] = await Promise.all([exercises(), fetchLogs({})]);
    return list.map((ex) => {
      const own = logs.filter((l) => l.exercise_id === ex.id);
      return { name: ex.name, routine: ex.routine, logs: own.length, lastDate: own.length ? localDay(own[own.length - 1].created_at) : null };
    });
  }

  async function exerciseHistory({ exercise, from, to }: { exercise?: string; from?: string; to?: string }) {
    const list = await exercises();
    const wanted = normalize(String(exercise ?? ""));
    const matches = list.filter((ex) => normalize(ex.name).includes(wanted));
    if (!wanted || matches.length === 0) {
      return { error: `No hay ningún ejercicio que coincida con "${exercise}".`, available: [...new Set(list.map((e) => e.name))] };
    }

    const nameById = new Map(matches.map((ex) => [ex.id, ex.name]));
    const logs = await fetchLogs({ from, to, exerciseIds: matches.map((ex) => ex.id) });
    const entries = logs.map((log) => ({
      date: localDay(log.created_at),
      exercise: nameById.get(log.exercise_id),
      weight: log.weight,
      unit: log.unit || "kg",
      reps: log.reps,
      sets: log.sets,
      completedSets: log.completed_sets,
      notes: log.notes || undefined,
      est1RMkg: round1(epley(toKg(log), log.reps)),
    }));
    const best = (key: "weight" | "est1RMkg") =>
      entries.reduce<typeof entries[number] | null>((b, e) => (!b || e[key] > b[key] ? e : b), null);

    return {
      matched: [...new Set(matches.map((ex) => ex.name))],
      totalLogs: entries.length,
      first: entries[0] ?? null,
      last: entries[entries.length - 1] ?? null,
      bestWeight: best("weight"),
      best1RM: best("est1RMkg"),
      // Los 150 más recientes bastan para tendencias; el resumen de arriba cubre todo el periodo
      logs: entries.slice(-150),
    };
  }

  async function trainingSummary({ from, to }: { from?: string; to?: string }) {
    const [list, logs, sessionsRes] = await Promise.all([
      exercises(),
      fetchLogs({ from, to }),
      supabase.from("workout_sessions").select("started_at, duration_minutes"),
    ]);
    if (sessionsRes.error) throw sessionsRes.error;
    const nameById = new Map(list.map((ex) => [ex.id, ex.name]));

    const days = new Set<string>();
    const perExercise = new Map<string, { sets: number; volumeKg: number; maxWeightKg: number }>();
    const perWeek = new Map<string, { days: Set<string>; volumeKg: number }>();
    let volumeKg = 0;
    let sets = 0;

    for (const log of logs) {
      const day = localDay(log.created_at);
      const vol = toKg(log) * (log.reps || 0) * setsDone(log);
      days.add(day);
      volumeKg += vol;
      sets += setsDone(log);

      const name = nameById.get(log.exercise_id) ?? "Ejercicio borrado";
      const ex = perExercise.get(name) ?? { sets: 0, volumeKg: 0, maxWeightKg: 0 };
      ex.sets += setsDone(log);
      ex.volumeKg += vol;
      ex.maxWeightKg = Math.max(ex.maxWeightKg, toKg(log));
      perExercise.set(name, ex);

      const week = mondayOf(day);
      const w = perWeek.get(week) ?? { days: new Set(), volumeKg: 0 };
      w.days.add(day);
      w.volumeKg += vol;
      perWeek.set(week, w);
    }

    const sessions = (sessionsRes.data ?? []).filter((s: any) => inRange(localDay(s.started_at), from, to));
    return {
      period: { from: from ?? "inicio", to: to ?? today(timeZone) },
      daysTrained: days.size,
      totalSets: sets,
      totalVolumeKg: Math.round(volumeKg),
      sessions: sessions.length,
      sessionMinutes: sessions.reduce((sum: number, s: any) => sum + (s.duration_minutes || 0), 0),
      byExercise: [...perExercise].map(([name, v]) => ({ name, sets: v.sets, volumeKg: Math.round(v.volumeKg), maxWeightKg: round1(v.maxWeightKg) }))
        .sort((a, b) => b.sets - a.sets),
      byWeek: [...perWeek].map(([weekStart, v]) => ({ weekStart, days: v.days.size, volumeKg: Math.round(v.volumeKg) }))
        .sort((a, b) => a.weekStart.localeCompare(b.weekStart))
        .slice(-26),
    };
  }

  async function bodyMeasurements({ from, to }: { from?: string; to?: string }) {
    const { data, error } = await supabase.from("measurements").select("date, weight, data").order("date");
    if (error) throw error;
    return (data ?? [])
      .map((m: any) => ({ date: localDay(m.date), bodyWeightKg: m.weight ?? null, ...(m.data ?? {}) }))
      .filter((m) => inRange(m.date, from, to));
  }

  const handlers: Record<string, (args: any) => Promise<unknown>> = {
    list_exercises: listExercises,
    get_exercise_history: exerciseHistory,
    get_training_summary: trainingSummary,
    get_body_measurements: bodyMeasurements,
  };

  return {
    run(name: string, args: Record<string, unknown>) {
      const handler = handlers[name];
      if (!handler) return Promise.resolve({ error: `Herramienta desconocida: ${name}` });
      return handler({ ...args, from: validDay(args.from), to: validDay(args.to) });
    },
  };
}

/* Fechas */

function validTimeZone(tz: unknown) {
  try {
    if (typeof tz === "string") {
      new Intl.DateTimeFormat("es-ES", { timeZone: tz });
      return tz;
    }
  } catch { /* zona inválida: se usa la de por defecto */ }
  return "Europe/Madrid";
}

const validDay = (value: unknown) => (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined);

const today = (timeZone: string) => new Date().toLocaleDateString("sv-SE", { timeZone });

// "AAAA-MM-DD" desplazado n días, como ISO en UTC
function shiftDay(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString();
}

function mondayOf(day: string) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() || 7) - 1));
  return d.toISOString().slice(0, 10);
}
