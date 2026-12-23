import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Shell from './components/Shell.jsx';
import { Loader, ToastProvider } from './components/ui.jsx';
import { isAdmin, useAuth } from './lib/auth.jsx';
import Home from './pages/Home.jsx';
import { Forgot, Login, Register, Reset } from './pages/Auth.jsx';
import Films from './pages/Films.jsx';
import FilmDetail from './pages/FilmDetail.jsx';
import Missions from './pages/Missions.jsx';
import MissionDetail from './pages/MissionDetail.jsx';
import Teams from './pages/Teams.jsx';
import TeamDetail from './pages/TeamDetail.jsx';
import Characters from './pages/Characters.jsx';
import CharacterProfile from './pages/CharacterProfile.jsx';
import Codex from './pages/Codex.jsx';
import Leaderboard from './pages/Leaderboard.jsx';
import Notifications from './pages/Notifications.jsx';
import Account from './pages/Account.jsx';
import CreateCharacter from './pages/CreateCharacter.jsx';
import Calendar from './pages/Calendar.jsx';
import Archive from './pages/Archive.jsx';
import Admin from './pages/Admin.jsx';
import NotFound from './pages/NotFound.jsx';

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loader label="ĐANG XÁC THỰC PHIÊN" />;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  return children;
}

function RequireAdmin({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Loader label="ĐANG XÁC THỰC QUYỀN" />;
  if (!user) return <Navigate to="/login" replace />;
  if (!isAdmin(user)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <ToastProvider>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Home />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="forgot" element={<Forgot />} />
          <Route path="reset" element={<Reset />} />
          <Route path="films" element={<Films />} />
          <Route path="films/:code" element={<FilmDetail />} />
          <Route path="missions" element={<Missions kind="mission" />} />
          <Route path="missions/:id" element={<MissionDetail />} />
          <Route path="events" element={<Missions kind="event" />} />
          <Route path="teams" element={<Teams />} />
          <Route path="teams/:code" element={<TeamDetail />} />
          <Route path="characters" element={<Characters />} />
          <Route path="characters/:code" element={<CharacterProfile />} />
          <Route path="codex" element={<Codex />} />
          <Route path="codex/:type" element={<Codex />} />
          <Route path="leaderboard" element={<Leaderboard />} />
          <Route path="notifications" element={<RequireAuth><Notifications /></RequireAuth>} />
          <Route path="account/character/new" element={<RequireAuth><CreateCharacter /></RequireAuth>} />
          <Route path="account/:tab" element={<RequireAuth><Account /></RequireAuth>} />
          <Route path="account" element={<RequireAuth><Account /></RequireAuth>} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="archive" element={<Archive />} />
          <Route path="admin" element={<RequireAdmin><Admin /></RequireAdmin>} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </ToastProvider>
  );
}
