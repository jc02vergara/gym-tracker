import './App.css'
import { NavLink, Navigate, Route, Routes } from 'react-router'
import { Dumbbell, LineChart, BarChart2, LogOut, Settings, RefreshCw } from 'lucide-react'
import { WorkoutView } from './components/WorkoutView'
import { ProgressView } from './components/ProgressView'
import { LoginView } from './components/LoginView'
import { ProfileView } from './components/ProfileView'
import { AnalyticsView } from './components/AnalyticsView'
import { useStore } from './hooks/useStore'
import { Toaster } from 'sonner'

const NAV_ITEMS = [
  { path: '/entrenar', label: 'Entrenar', Icon: Dumbbell, View: WorkoutView },
  { path: '/progreso', label: 'Progreso', Icon: LineChart, View: ProgressView },
  { path: '/estadisticas', label: 'Estadísticas', Icon: BarChart2, View: AnalyticsView },
  { path: '/perfil', label: 'Perfil', Icon: Settings, View: ProfileView },
];

const DEFAULT_PATH = NAV_ITEMS[0].path;

function App() {
  const { user, logout, isSyncing } = useStore();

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
        <Routes>
          {NAV_ITEMS.map(({ path, View: RouteView }) => (
            <Route key={path} path={path} element={<RouteView />} />
          ))}
          <Route path="*" element={<Navigate to={DEFAULT_PATH} replace />} />
        </Routes>
      </main>

      <nav className="app-nav" aria-label="Secciones">
        {NAV_ITEMS.map(({ path, label, Icon }) => {
          const NavIcon = Icon;
          return (
            <NavLink key={path} to={path} className="app-nav__item">
              {({ isActive }) => (
                <>
                  <NavIcon size={22} strokeWidth={isActive ? 2.25 : 1.75} aria-hidden="true" />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </div>
  )
}

export default App
