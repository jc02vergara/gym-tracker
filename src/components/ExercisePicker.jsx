import { useState, useMemo } from 'react';
import { Search, X, Plus } from 'lucide-react';
import { EXERCISE_CATALOG, BODY_PART_ES, EQUIPMENT_ES, BODY_PARTS } from '../data/exerciseCatalog';

const RESULTS_LIMIT = 30;

function normalize(str) {
    return (str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '');
}

// Search-and-select catalog picker, backed by the exercises-dataset text data
// (names/muscle groups only, no media — see src/data/exerciseCatalog.js).
export function ExercisePicker({ onSelect, existingNames = [] }) {
    const [query, setQuery] = useState('');
    const [bodyPart, setBodyPart] = useState('');
    const [showCustom, setShowCustom] = useState(false);
    const [customName, setCustomName] = useState('');

    const existingSet = useMemo(
        () => new Set(existingNames.map((n) => normalize(n))),
        [existingNames]
    );

    const hasFilter = query.trim().length > 0 || bodyPart !== '';

    const results = useMemo(() => {
        if (!hasFilter) return [];
        const q = normalize(query);
        return EXERCISE_CATALOG.filter((e) => !bodyPart || e.bodyPart === bodyPart).filter((e) => {
            if (!q) return true;
            return (
                normalize(e.name).includes(q) ||
                normalize(e.target).includes(q) ||
                normalize(e.muscleGroup).includes(q) ||
                normalize(BODY_PART_ES[e.bodyPart] || '').includes(q) ||
                normalize(EQUIPMENT_ES[e.equipment] || e.equipment).includes(q)
            );
        });
    }, [query, bodyPart, hasFilter]);

    const visibleResults = results.slice(0, RESULTS_LIMIT);

    const handlePick = (exercise) => {
        onSelect(exercise.name);
        setQuery('');
    };

    const handleAddCustom = () => {
        if (!customName.trim()) return;
        onSelect(customName.trim());
        setCustomName('');
        setShowCustom(false);
    };

    return (
        <section className="card stack" style={{ '--gap': '0.875rem' }} aria-labelledby="picker-title">
            <h2 className="card-title" id="picker-title">Añadir ejercicio</h2>

            <div className="picker-search">
                <Search size={18} className="picker-search__icon" aria-hidden="true" />
                <label className="sr-only" htmlFor="picker-query">Buscar ejercicio</label>
                <input
                    id="picker-query"
                    className="input"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Press banca, sentadilla, remo…"
                />
                {query && (
                    <button className="icon-btn picker-search__clear" onClick={() => setQuery('')} aria-label="Borrar búsqueda">
                        <X size={16} />
                    </button>
                )}
            </div>

            <div className="chip-scroll" role="group" aria-label="Grupo muscular">
                <button className={bodyPart === '' ? 'chip chip--accent' : 'chip'} aria-pressed={bodyPart === ''} onClick={() => setBodyPart('')}>
                    Todos
                </button>
                {BODY_PARTS.map((bp) => (
                    <button
                        key={bp}
                        className={bodyPart === bp ? 'chip chip--accent' : 'chip'}
                        aria-pressed={bodyPart === bp}
                        onClick={() => setBodyPart(bp === bodyPart ? '' : bp)}
                    >
                        {BODY_PART_ES[bp] || bp}
                    </button>
                ))}
            </div>

            {!hasFilter && (
                <p className="muted" style={{ margin: 0, fontSize: '0.9375rem' }}>
                    Escribe un nombre o elige un grupo muscular.
                </p>
            )}
            {hasFilter && results.length === 0 && (
                <p className="muted" style={{ margin: 0, fontSize: '0.9375rem' }}>
                    Ningún ejercicio coincide. Prueba otra palabra o añade uno propio abajo.
                </p>
            )}
            {visibleResults.length > 0 && (
                <div className="list" style={{ maxHeight: '320px', overflowY: 'auto', background: 'var(--bg-inset)' }}>
                    {visibleResults.map((ex) => {
                        const already = existingSet.has(normalize(ex.name));
                        return (
                            <button
                                key={ex.id}
                                className="list-row"
                                style={{ minHeight: '3.5rem', opacity: already ? 0.5 : 1, cursor: already ? 'default' : 'pointer' }}
                                onClick={() => !already && handlePick(ex)}
                                disabled={already}
                            >
                                <span className="grow">
                                    <span className="list-row__title" style={{ display: 'block', fontSize: '0.9375rem', textTransform: 'capitalize' }}>{ex.name}</span>
                                    <span className="list-row__meta" style={{ display: 'block' }}>
                                        {BODY_PART_ES[ex.bodyPart] || ex.bodyPart} · {EQUIPMENT_ES[ex.equipment] || ex.equipment}
                                    </span>
                                </span>
                                {already ? (
                                    <span className="faint" style={{ fontSize: '0.8125rem' }}>Ya está</span>
                                ) : (
                                    <Plus size={18} color="var(--primary)" aria-hidden="true" />
                                )}
                            </button>
                        );
                    })}
                </div>
            )}
            {results.length > RESULTS_LIMIT && (
                <p className="faint" style={{ margin: 0, fontSize: '0.8125rem' }}>
                    Y {results.length - RESULTS_LIMIT} más. Escribe algo más concreto para verlos.
                </p>
            )}

            <hr className="divider" />
            {!showCustom ? (
                <button className="btn btn--ghost btn--sm" style={{ alignSelf: 'flex-start', marginLeft: '-0.75rem' }} onClick={() => setShowCustom(true)}>
                    <Plus size={16} aria-hidden="true" /> Añadir uno propio
                </button>
            ) : (
                <form className="row" onSubmit={(e) => { e.preventDefault(); handleAddCustom(); }}>
                    <label className="sr-only" htmlFor="picker-custom">Nombre del ejercicio</label>
                    <input
                        id="picker-custom"
                        className="input grow"
                        type="text"
                        value={customName}
                        onChange={(e) => setCustomName(e.target.value)}
                        placeholder="Nombre del ejercicio"
                        autoFocus
                    />
                    <button type="submit" className="btn btn--primary" disabled={!customName.trim()}>Añadir</button>
                </form>
            )}
        </section>
    );
}
