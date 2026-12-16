import { Navigate, Route, Routes } from "react-router";
import { useAuth } from "./auth";
import { Layout } from "./components/Layout";
import { CompletedPage } from "./pages/CompletedPage";
import { CoursesPage } from "./pages/CoursesPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LoginPage } from "./pages/LoginPage";
import { TaskEditorPage } from "./pages/TaskEditorPage";
import { WeeklyPlanPage } from "./pages/WeeklyPlanPage";

function RequireAuth() {
  const { user, loading } = useAuth();
  if (loading) return <p className="muted center">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  return <Layout />;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route index element={<DashboardPage />} />
        <Route path="plan" element={<WeeklyPlanPage />} />
        <Route path="courses" element={<CoursesPage />} />
        <Route path="completed" element={<CompletedPage />} />
        <Route path="tasks/new" element={<TaskEditorPage />} />
        <Route path="tasks/:id/edit" element={<TaskEditorPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
