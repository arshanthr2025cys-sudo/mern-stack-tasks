import { useEffect, useState } from "react";
import { FolderKanban, LayoutDashboard, ListTodo, LogOut, UsersRound, UserRound } from "lucide-react";
import { Link, Navigate, NavLink, Route, Routes, useNavigate } from "react-router-dom";
import {
  clearSession,
  getCurrentUser,
  logoutUser,
} from "./lib/api.js";
import {
  DashboardPage,
  ProjectsPage,
  TasksPage,
  TeamsPage,
  UsersPage,
} from "./components/ManagementPages.jsx";
import { NotificationBell, useRealtimeActivity } from "./components/RealtimeActivity.jsx";

const navigation = [
  { to: "/workspace/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/workspace/users", label: "Users", icon: UserRound, roles: ["Admin"] },
  { to: "/workspace/teams", label: "Teams", icon: UsersRound },
  { to: "/workspace/projects", label: "Projects", icon: FolderKanban },
  { to: "/workspace/tasks", label: "Tasks", icon: ListTodo },
];

export default function Workspace() {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const navigate = useNavigate();
  const realtime = useRealtimeActivity(user);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.status === 401 || requestError.status === 403) {
          clearSession();
          navigate("/login", { replace: true });
          return;
        }
        setError(requestError.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [navigate]);

  async function handleLogout() {
    setError("");
    setIsLoggingOut(true);
    try {
      await logoutUser();
      realtime.disconnect();
      clearSession();
      navigate("/login", { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoggingOut(false);
    }
  }

  if (isLoading) {
    return <main className="grid min-h-screen place-items-center bg-[#f7faf8] text-sm text-slate-500" role="status">Loading your workspace…</main>;
  }
  if (!user) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f7faf8] px-5">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
          <h1 className="font-display text-xl font-bold text-ink">Workspace unavailable</h1>
          <p className="mt-2 text-sm text-slate-500">{error || "Please sign in again to continue."}</p>
          <Link to="/login" className="mt-5 inline-flex rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white">Go to sign in</Link>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7faf8] text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link to="/workspace/dashboard" className="flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight text-ink">
            <span className="grid size-9 place-items-center rounded-xl bg-brand-700 text-white">P</span>
            pulseworks<span className="-ml-2 text-brand-700">.</span>
          </Link>
          <nav className="flex flex-wrap items-center gap-1" aria-label="Workspace navigation">
            {navigation.filter((item) => !item.roles || item.roles.includes(user.role)).map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={({ isActive }) => `inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${isActive ? "bg-brand-50 text-brand-800" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>
                <Icon size={16} />{label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <NotificationBell
              notifications={realtime.notifications}
              unreadCount={realtime.unreadCount}
              onRead={realtime.markRead}
              onReadAll={realtime.markAllRead}
            />
            <div className="hidden text-right sm:block"><p className="text-sm font-semibold text-slate-700">{user.fullName}</p><p className="text-[11px] font-medium text-slate-400">{user.role}</p></div>
            <button type="button" onClick={() => void handleLogout()} disabled={isLoggingOut} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50">
              <LogOut size={15} />{isLoggingOut ? "Signing out…" : "Log out"}
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
        {(error || realtime.error) && <p className="mb-5 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{error || realtime.error}</p>}
        <Routes>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage user={user} activities={realtime.activities} activitiesLoading={realtime.isLoading} isLive={realtime.isConnected} />} />
          <Route path="users" element={user.role === "Admin" ? <UsersPage user={user} /> : <Navigate to="/workspace/dashboard" replace />} />
          <Route path="teams" element={<TeamsPage user={user} />} />
          <Route path="projects" element={<ProjectsPage user={user} />} />
          <Route path="tasks" element={<TasksPage user={user} />} />
          <Route path="*" element={<Navigate to="dashboard" replace />} />
        </Routes>
      </main>
    </div>
  );
}
