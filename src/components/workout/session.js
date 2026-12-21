import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useStore } from '../../hooks/useStore';

// Segundos transcurridos desde startedAt, actualizados cada segundo (0 sin sesión)
export function useElapsed(startedAt) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        if (!startedAt) return;
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
    }, [startedAt]);
    if (!startedAt) return 0;
    return Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000));
}

export function useFinishSession() {
    const { endSession } = useStore();
    return async () => {
        const mins = await endSession();
        toast.success(`Sesión terminada: ${mins} min registrados.`);
    };
}
