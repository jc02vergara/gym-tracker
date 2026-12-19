import { Square } from 'lucide-react';
import { fmtElapsed } from './utils';
import { useElapsed, useFinishSession } from './session';

export function SessionBanner({ session }) {
    const elapsed = useElapsed(session.startedAt);
    const finishSession = useFinishSession();

    return (
        <div className="live-banner" role="status">
            <div className="row" style={{ '--gap': '0.625rem' }}>
                <span className="live-dot" aria-hidden="true" />
                <span className="muted">Sesión en curso</span>
                <span className="live-time">{fmtElapsed(elapsed)}</span>
            </div>
            <button className="btn btn--sm btn--primary" onClick={finishSession}>
                <Square size={14} aria-hidden="true" /> Terminar
            </button>
        </div>
    );
}
