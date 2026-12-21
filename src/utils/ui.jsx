import { toast } from 'sonner';

export const confirmAction = (message, onConfirm) => {
    toast.custom((t) => (
        <div className="card stack" role="alertdialog" aria-label={message} style={{ '--gap': '1rem', minWidth: '300px', boxShadow: '0 16px 40px rgba(0,0,0,0.5)', borderColor: 'var(--line-strong)' }}>
            <p style={{ margin: 0, fontSize: '1rem', fontWeight: 550 }}>{message}</p>
            <div className="row">
                <button className="btn grow" onClick={() => toast.dismiss(t)} autoFocus>
                    Cancelar
                </button>
                <button
                    className="btn btn--danger grow"
                    onClick={() => {
                        onConfirm();
                        toast.dismiss(t);
                    }}
                >
                    Confirmar
                </button>
            </div>
        </div>
    ), { duration: Infinity, position: 'top-center' }); // Keep until interacted
};
