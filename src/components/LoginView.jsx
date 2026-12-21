import { useRef, useState } from 'react';
import { useStore } from '../hooks/useStore';
import { ArrowLeft } from 'lucide-react';
import '../styles/login.css';

export function LoginView() {
    const { sendLoginCode, verifyLoginCode } = useStore();
    const [step, setStep] = useState('email'); // 'email' | 'code'
    const [email, setEmail] = useState('');
    const [code, setCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [resent, setResent] = useState(false);
    const emailRef = useRef(null);

    const run = async (action) => {
        setLoading(true);
        setError('');
        try {
            await action();
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleSendCode = (e) => {
        e.preventDefault();
        if (!email.trim()) return;
        run(async () => {
            await sendLoginCode(email);
            setCode('');
            setResent(false);
            setStep('code');
        });
    };

    const handleResend = () => {
        run(async () => {
            await sendLoginCode(email);
            setCode('');
            setResent(true);
        });
    };

    const handleVerify = (e) => {
        e.preventDefault();
        if (!code.trim()) return;
        run(() => verifyLoginCode(email, code));
    };

    const handleChangeEmail = () => {
        setStep('email');
        setError('');
        // Wait for the email step to mount before returning focus to it
        requestAnimationFrame(() => emailRef.current?.focus());
    };

    return (
        <div className="login">
            <p className="login__brand">Gym Tracker</p>

            <main className="login__main">
                {step === 'email' ? (
                    <section className="login__step" key="email" aria-labelledby="login-title">
                        <div className="login__head">
                            <h1 className="login__title" id="login-title">Entra a tu entrenamiento</h1>
                            <p className="login__lede">Te enviamos un código a tu correo. Sin contraseña.</p>
                        </div>

                        <form className="login__form" onSubmit={handleSendCode}>
                            <div className="login__field">
                                <label className="login__label" htmlFor="login-email">Correo electrónico</label>
                                <input
                                    ref={emailRef}
                                    id="login-email"
                                    className="login__input"
                                    type="email"
                                    autoComplete="email"
                                    autoCapitalize="none"
                                    spellCheck={false}
                                    required
                                    autoFocus
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="tu@correo.com"
                                    aria-invalid={error ? 'true' : undefined}
                                    aria-describedby={error ? 'login-error' : undefined}
                                />
                            </div>

                            {error && <p className="login__error" id="login-error" role="alert">{error}</p>}

                            <button className="login__submit" type="submit" disabled={loading}>
                                {loading ? 'Enviando…' : 'Enviar código'}
                            </button>
                        </form>
                    </section>
                ) : (
                    <section className="login__step" key="code" aria-labelledby="login-title">
                        <div className="login__head">
                            <h1 className="login__title" id="login-title">Revisa tu correo</h1>
                            <p className="login__lede">
                                {resent ? 'Enviamos un código nuevo a ' : 'Enviamos un código a '}
                                <strong>{email.trim().toLowerCase()}</strong>
                            </p>
                        </div>

                        <form className="login__form" onSubmit={handleVerify}>
                            <div className="login__field">
                                <label className="login__label" htmlFor="login-code">Código</label>
                                <input
                                    id="login-code"
                                    className="login__input login__input--code"
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    maxLength={10}
                                    required
                                    autoFocus
                                    value={code}
                                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                                    aria-invalid={error ? 'true' : undefined}
                                    aria-describedby={error ? 'login-error' : undefined}
                                />
                            </div>

                            {error && <p className="login__error" id="login-error" role="alert">{error}</p>}

                            <button className="login__submit" type="submit" disabled={loading}>
                                {loading ? 'Comprobando…' : 'Entrar'}
                            </button>

                            <div className="login__row">
                                <button className="login__link" type="button" onClick={handleChangeEmail}>
                                    <ArrowLeft size={16} aria-hidden="true" /> Cambiar correo
                                </button>
                                <button className="login__link" type="button" disabled={loading} onClick={handleResend}>
                                    Reenviar código
                                </button>
                            </div>
                        </form>
                    </section>
                )}
            </main>

            <p className="login__foot">Solo para cuentas registradas.</p>
        </div>
    );
}
