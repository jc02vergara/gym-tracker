import { useState } from 'react'
import './App.css'
import { Dumbbell, LineChart, BarChart2, LogOut, Settings, RefreshCw } from 'lucide-react'
import { WorkoutView } from './components/WorkoutView'
import { ProgressView } from './components/ProgressView'
import { LoginView } from './components/LoginView'
import { ProfileView } from './components/ProfileView'
import { AnalyticsView } from './components/AnalyticsView'
import { useStore } from './hooks/useStore'
import { Toaster } from 'sonner'

const NAV_ITEMS = [
  { id: 'workout', label: 'Entrenar', Icon: Dumbbell },
  { id: 'progress', label: 'Progreso', Icon: LineChart },
  { id: 'analytics', label: 'Estadísticas', Icon: BarChart2 },
  { id: 'profile', label: 'Perfil', Icon: Settings },
];

function App() {
  const { user, logout, isSyncing } = useStore();
  const [view, setView] = useState('workout');

  if (!user) {
    return <LoginView />;
  }

  return (
    <div className="app-container">
      <Toaster position="top-center" theme="dark" toastOptions={{ className: 'app-toast' }} />
      <header className="app-header">
        <p className="app-brand">Gym Tracker</p>
        <div className="app-header__actions">
          {isSyncing && (
            <span className="app-sync" role="status">
              <RefreshCw size={14} className="spin-animation" aria-hidden="true" />
              Sincronizando
            </span>
          )}
          <button className="app-icon-button" onClick={logout} title="Cerrar sesión" aria-label="Cerrar sesión">
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <main>
        {view === 'workout' && <WorkoutView />}
        {view === 'progress' && <ProgressView />}
        {view === 'analytics' && <AnalyticsView />}
        {view === 'profile' && <ProfileView />}
      </main>

      <nav className="app-nav" aria-label="Secciones">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const NavIcon = Icon;
          return (
          <button
            key={id}
            className="app-nav__item"
            onClick={() => setView(id)}
            aria-current={view === id ? 'page' : undefined}
          >
            <NavIcon size={22} strokeWidth={view === id ? 2.25 : 1.75} aria-hidden="true" />
            <span>{label}</span>
          </button>
          );
        })}
      </nav>
    </div>
  )
}

export default App
