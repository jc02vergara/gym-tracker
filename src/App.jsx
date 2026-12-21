import './App.css'
import { NavLink, Navigate, Route, Routes } from 'react-router'
import { Dumbbell, LineChart, BarChart2, LogOut, Settings, RefreshCw } from 'lucide-react'
import { WorkoutView } from './components/WorkoutView'
import { ProgressView } from './components/ProgressView'
import { LoginView } from './components/LoginView'
import { ProfileView } from './components/ProfileView'
import { AnalyticsView } from './components/AnalyticsView'
import { SessionSummarySheet } from './components/workout/SessionSummarySheet'
import { useStore } from './hooks/useStore'
import { Toaster } from 'sonner'

const NAV_ITEMS = [
  { path: '/entrenar', label: 'Entrenar', Icon: Dumbbell },
  { path: '/progreso', label: 'Progreso', Icon: LineChart },
  { path: '/estadisticas', label: 'Estadísticas', Icon: BarChart2 },
  { path: '/perfil', label: 'Perfil', Icon: Settings },
];

const DEFAULT_PATH = NAV_ITEMS[0].path;

function AppRoutes() {
  return (
    <Routes>
      <Route path="/entrenar">
        <Route index element={<WorkoutView />} />
        <Route path=":routineId" element={<WorkoutView />} />
        <Route path=":routineId/:exerciseId" element={<WorkoutView />} />
      </Route>

      <Route path="/progreso">
        <Route index element={<Navigate to="nueva" replace />} />
        <Route path="nueva" element={<ProgressView tab="add" />} />
        <Route path="evolucion" element={<ProgressView tab="history" />} />
        <Route path="evolucion/:measurementId/editar" element={<ProgressView tab="add" />} />
      </Route>

      <Route path="/estadisticas" element={<AnalyticsView />} />
      <Route path="/perfil" element={<ProfileView />} />
      <Route path="*" element={<Navigate to={DEFAULT_PATH} replace />} />
    </Routes>
  );
}

function App() {
  const { user, logout, isSyncing, finishedSession, clearFinishedSession, logs, routines } = useStore();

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
        <AppRoutes />
      </main>

      {finishedSession && (
        <SessionSummarySheet key={finishedSession.id} session={finishedSession} logs={logs} routines={routines} onClose={clearFinishedSession} />
      )}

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
