import { Link, NavLink, Outlet } from "react-router";
import { useAuth } from "../auth";
import { ThemeToggle } from "./ThemeToggle";

export function Layout() {
  const { user, logout } = useAuth();
  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand">
          📚 StudyBuddy
        </Link>
        <nav>
          <NavLink to="/" end>
            Dashboard
          </NavLink>
          <NavLink to="/plan">Weekly plan</NavLink>
          <NavLink to="/courses">Courses</NavLink>
          <NavLink to="/completed">Completed</NavLink>
        </nav>
        <div className="topbar-right">
          <Link to="/tasks/new" className="btn btn-primary btn-small">
            + New task
          </Link>
          <ThemeToggle />
          <span className="muted user-email">{user?.email}</span>
          <button type="button" className="btn btn-small btn-ghost" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
