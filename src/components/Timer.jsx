import { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, X } from 'lucide-react';
import { scheduleNotification, cancelNotification } from '../utils/notifications';

export function Timer({ initialSeconds = 180, onComplete, onClose, isLastSet }) {
    const [endTime, setEndTime] = useState(() => Date.now() + initialSeconds * 1000);
    const [timeLeft, setTimeLeft] = useState(initialSeconds);
    const [isActive, setIsActive] = useState(true);

    const TIMER_ID = 100; // Constant ID for the timer notification

    // Effect to handle scheduling/canceling notifications on state change
    useEffect(() => {
        if (isActive) {
            // Schedule notification for the remaining time
            const secondsRemaining = Math.ceil((endTime - Date.now()) / 1000);
            if (secondsRemaining > 0) {
                const title = isLastSet ? '¡Ejercicio Completado!' : '¡Tiempo Terminado!';
                const body = isLastSet ? 'Has terminado todos los sets. ¡Buen trabajo!' : 'Prepárate para el siguiente set.';
                scheduleNotification(title, body, TIMER_ID, secondsRemaining);
            }
        } else {
            // Cancel if paused or inactive
            cancelNotification(TIMER_ID);
        }

        return () => {
             // Cleanup: cancel if component unmounts (e.g. user closes timer manually)
             // But valid case: user closes app? No, component unmounts only on close.
             // If user backgrounds app, component is still mounted.
             // If user Closes timer with X button, we should cancel.
        };
    }, [isActive, endTime, isLastSet]);

    // Handle close button specifically to cancel
    const handleClose = () => {
        cancelNotification(TIMER_ID);
        if (onClose) onClose();
    };

    useEffect(() => {
        if (!isActive) return;

        const interval = setInterval(() => {
            const now = Date.now();
            const diff = Math.ceil((endTime - now) / 1000);

            if (diff <= 0) {
                setTimeLeft(0);
                setIsActive(false);
                
                // Notification already scheduled natively!
                // But for web or if app is open, we might want to play sound or something?
                // The native notification will handle sound.
                // We don't need to call scheduleNotification here anymore for Native.
                // However, for Web fallback, scheduleNotification was just a setTimeout so it might have triggered?
                // Actually, let's leave it to the native scheduler.
                
                if (onComplete) onComplete();
                clearInterval(interval);
            } else {
                setTimeLeft(diff);
            }
        }, 200);

        return () => clearInterval(interval);
    }, [isActive, endTime, onComplete]);

    const toggle = () => {
        if (isActive) {
            // Pause
            setIsActive(false);
            // Notification canceled by useEffect
        } else {
            // Resume
            setEndTime(Date.now() + timeLeft * 1000);
            setIsActive(true);
            // Notification scheduled by useEffect
        }
    };

    const reset = () => {
        const newSeconds = initialSeconds;
        setEndTime(Date.now() + newSeconds * 1000);
        setTimeLeft(newSeconds);
        setIsActive(true);
    };

    const formatTime = (secs) => {
        const m = Math.floor(secs / 60);
        const s = secs % 60;
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    };

    const progress = ((initialSeconds - timeLeft) / initialSeconds) * 100;

    return (
        <div className="rest-timer" role="timer" aria-label="Descanso">
            <div className="rest-timer__track" aria-hidden="true">
                <div className="rest-timer__fill" style={{ width: `${100 - progress}%` }} />
            </div>
            <div className="grow">
                <p className="rest-timer__label">{isActive ? 'Descanso' : timeLeft === 0 ? 'A por la siguiente' : 'En pausa'}</p>
                <p className="rest-timer__time">{formatTime(timeLeft)}</p>
            </div>
            <button className="icon-btn icon-btn--boxed" onClick={toggle} aria-label={isActive ? 'Pausar' : 'Seguir'}>
                {isActive ? <Pause size={18} /> : <Play size={18} />}
            </button>
            <button className="icon-btn icon-btn--boxed" onClick={reset} aria-label="Reiniciar descanso">
                <RotateCcw size={18} />
            </button>
            <button className="icon-btn" onClick={handleClose} aria-label="Cerrar temporizador">
                <X size={20} />
            </button>
        </div>
    );
}
