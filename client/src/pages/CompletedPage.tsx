import { useState } from "react";
import { Link } from "react-router";
import type { Course, TaskRecord } from "@studybuddy/shared";
import { api, ApiError } from "../api";
import { CourseTag } from "../components/CourseTag";
import { ErrorBanner } from "../components/ErrorBanner";
import { formatDate } from "../format";
import { useLoad } from "../useLoad";

export function CompletedPage() {
  const { data, setData, error, setError, loading, reload } = useLoad(async () => {
    const [tasks, courses] = await Promise.all([api.listTasks("complete"), api.listCourses()]);
    return { tasks, courses };
  });

  if (loading && !data) return <p className="muted">Loading…</p>;
  if (!data) return <ErrorBanner message={error} onRetry={reload} />;

  const courseById = new Map<string, Course>(data.courses.map((c) => [c.id, c]));
  const tasks = [...data.tasks].sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  const drop = (task: TaskRecord) => setData({ ...data, tasks: data.tasks.filter((t) => t.id !== task.id) });

  async function reopen(task: TaskRecord) {
    try {
      await api.updateTask(task.id, { status: "in_progress" });
      drop(task);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reopen the task");
    }
  }

  async function saveGrade(task: TaskRecord, grade: number | null) {
    try {
      const updated = await api.updateTask(task.id, { grade });
      // Functional update so two quick saves don't overwrite each other.
      setData((d) => d && { ...d, tasks: d.tasks.map((t) => (t.id === updated.id ? updated : t)) });
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? (err.fields.grade ?? err.message) : "Could not save the grade");
    }
  }

  async function remove(task: TaskRecord) {
    if (!window.confirm(`Delete “${task.title}”? This cannot be undone.`)) return;
    try {
      await api.deleteTask(task.id);
      drop(task);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the task");
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Completed</h1>
          <p className="muted">Finished work stays here. Reopen anything you need to revisit.</p>
        </div>
      </div>
      <ErrorBanner message={error} />
      {tasks.length === 0 ? (
        <div className="empty card">
          <h2>No completed tasks yet</h2>
          <p className="muted">
            Mark a task <em>Complete</em> on the <Link to="/">dashboard</Link> and it will move here.
          </p>
        </div>
      ) : (
        <div className="card table-card">
          <table className="task-table">
            <thead>
              <tr>
                <th>Task</th>
                <th>Course</th>
                <th>Was due</th>
                <th>Completed</th>
                <th>Grade (%)</th>
                <th className="col-actions">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => (
                <tr key={task.id}>
                  <td>
                    <span className="task-title done">{task.title}</span>
                    {task.type === "exam" && <span className="chip chip-exam">Exam</span>}
                  </td>
                  <td>
                    <CourseTag course={courseById.get(task.courseId)} />
                  </td>
                  <td>{formatDate(task.dueDate)}</td>
                  <td>{task.completedAt ? new Date(task.completedAt).toLocaleDateString() : "—"}</td>
                  <td>
                    <GradeInput task={task} onSave={(grade) => saveGrade(task, grade)} />
                  </td>
                  <td className="col-actions">
                    <button type="button" className="btn btn-small" onClick={() => reopen(task)}>
                      Reopen
                    </button>
                    <button type="button" className="icon-btn danger" onClick={() => remove(task)} aria-label={`Delete ${task.title}`}>
                      🗑
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Saves when the field loses focus or on Enter. Clearing it removes the grade. */
function GradeInput({ task, onSave }: { task: TaskRecord; onSave: (grade: number | null) => void }) {
  const saved = task.grade?.toString() ?? "";
  const [value, setValue] = useState(saved);

  function commit(input: HTMLInputElement) {
    // A number input reports "" for unreadable text, which must not erase the grade.
    if (input.validity.badInput || value === saved) return;
    onSave(value === "" ? null : Number(value));
  }

  return (
    <input
      className="grade-input"
      type="number"
      min="0"
      max="150"
      step="any"
      inputMode="decimal"
      placeholder="—"
      aria-label={`Grade for ${task.title}`}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={(e) => commit(e.target)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}
