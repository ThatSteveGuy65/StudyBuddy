import { useMemo, useState } from "react";
import { Link } from "react-router";
import {
  buildCalendar,
  buildPriorityView,
  daysUntilDue,
  IMPORTANCE_LABELS,
  moveItem,
  STATUS_LABELS,
  TASK_STATUSES,
  type Course,
  type TaskRecord,
} from "@studybuddy/shared";
import { api } from "../api";
import { CourseTag } from "../components/CourseTag";
import { ErrorBanner } from "../components/ErrorBanner";
import { dueTone, formatDate, formatHours, relativeDue } from "../format";
import { useLoad } from "../useLoad";

export function DashboardPage() {
  const { data, setData, error, setError, loading, reload } = useLoad(async () => {
    const [tasks, courses] = await Promise.all([api.listTasks("active"), api.listCourses()]);
    return { tasks, courses };
  });
  const [completed, setCompleted] = useState<TaskRecord | null>(null);
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const today = useMemo(() => new Date(), []);

  if (loading && !data) return <p className="muted">Loading…</p>;
  if (!data) return <ErrorBanner message={error} onRetry={reload} />;

  const { tasks, courses } = data;
  const courseById = new Map<string, Course>(courses.map((c) => [c.id, c]));
  const view = buildPriorityView(tasks, today);

  const setTasks = (next: TaskRecord[]) => setData({ courses, tasks: next });

  const query = search.trim().toLowerCase();
  const filtering = query !== "" || courseFilter !== "";
  const matches = (t: TaskRecord) =>
    (!courseFilter || t.courseId === courseFilter) && t.title.toLowerCase().includes(query);
  const anyMatch = view.ordered.some(matches);

  async function undoComplete(task: TaskRecord) {
    try {
      const restored = await api.updateTask(task.id, { status: task.status });
      setTasks([...tasks.filter((t) => t.id !== task.id), restored]);
      setCompleted(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not undo");
    }
  }

  async function move(index: number, delta: number) {
    const reordered = moveItem(view.ordered, index, index + delta);
    const ranks = new Map(reordered.map((t, i) => [t.id, i]));
    setTasks(tasks.map((t) => ({ ...t, manualRank: ranks.get(t.id) ?? null })));
    try {
      await api.saveOrder(reordered.map((t) => t.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your order");
      void reload();
    }
  }

  async function resetOrder() {
    setTasks(tasks.map((t) => ({ ...t, manualRank: null })));
    try {
      await api.resetOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset your order");
      void reload();
    }
  }


  
  async function changeStatus(task: TaskRecord, status: TaskRecord["status"]) {
    try {
      const updated = await api.updateTask(task.id, { status });
      if (status === "complete") {
        setTasks(tasks.filter((t) => t.id !== task.id));
        setCompleted(task); // keeps the previous status for Undo
      } else {
        setTasks(tasks.map((t) => (t.id === task.id ? updated : t)));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the task");
    }
  }

  async function remove(task: TaskRecord) {
    if (!window.confirm(`Delete “${task.title}”? This cannot be undone.`)) return;
    try {
      await api.deleteTask(task.id);
      setTasks(tasks.filter((t) => t.id !== task.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the task");
    }
  }

  const overdue = tasks.filter((t) => daysUntilDue(t.dueDate, today) < 0).length;
  const dueThisWeek = tasks.filter((t) => {
    const d = daysUntilDue(t.dueDate, today);
    return d >= 0 && d <= 7;
  }).length;
  const totalHours = tasks.reduce((sum, t) => sum + (t.estimatedHours ?? 0), 0);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Upcoming work</h1>
          <p className="muted">All your active assignments and exams, most important first.</p>
        </div>
        {tasks.length > 0 && (
          <button
            type="button"
            className="btn"
            onClick={() => downloadCalendar(tasks, courses)}
            title="Download a .ics file to import into Google, Apple or Outlook Calendar"
          >
            Export to calendar
          </button>
        )}
      </div>

      <ErrorBanner message={error} />
      {completed && (
        <div className="banner banner-success" role="status">
          <span>
            “{completed.title}” moved to Completed. <Link to="/completed">View completed</Link>
          </span>
          <button type="button" className="btn btn-small" onClick={() => undoComplete(completed)}>
            Undo
          </button>
          <button type="button" className="btn btn-small btn-ghost" onClick={() => setCompleted(null)} aria-label="Dismiss">
            ✕
          </button>
        </div>
      )}

      <div className="stats">
        <Stat label="Active tasks" value={tasks.length} />
        <Stat label="Due in 7 days" value={dueThisWeek} />
        <Stat label="Overdue" value={overdue} tone={overdue ? "danger" : undefined} />
        <Stat label="Estimated work" value={formatHours(totalHours)} />
      </div>

      {courses.length === 0 ? (
        <div className="empty card">
          <h2>Welcome! Start by adding a course.</h2>
          <p className="muted">Every assignment and exam belongs to a course.</p>
          <Link to="/courses" className="btn btn-primary">
            Add a course
          </Link>
        </div>
      ) : tasks.length === 0 ? (
        <div className="empty card">
          <h2>Nothing on your plate 🎉</h2>
          <p className="muted">Add an assignment or exam to see it here.</p>
          <Link to="/tasks/new" className="btn btn-primary">
            + New task
          </Link>
        </div>
      ) : (
        <>
          {view.differs && (
            <div className="banner banner-info" role="status" data-testid="order-differs">
              <span>
                <strong>Custom order.</strong> Your order differs from StudyBuddy's suggested priority. Tasks marked
                “suggested #” show where they would rank otherwise.
              </span>
              <button type="button" className="btn btn-small" onClick={resetOrder}>
                Use suggested order
              </button>
            </div>
          )}
          <div className="filters">
            <input
              type="search"
              placeholder="Search tasks"
              aria-label="Search tasks"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select aria-label="Filter by course" value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)}>
              <option value="">All courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.section ? ` (${c.section})` : ""}
                </option>
              ))}
            </select>
            {filtering && <small className="muted">Clear the filters to reorder tasks.</small>}
          </div>
          {!anyMatch && <p className="muted">No tasks match your filters.</p>}
          <div className="card table-card">
            <table className="task-table">
              <thead>
                <tr>
                  <th className="col-rank">#</th>
                  <th>Task</th>
                  <th>Course</th>
                  <th>Due</th>
                  <th>Status</th>
                  <th className="col-num">Est.</th>
                  <th>Importance</th>
                  <th className="col-actions">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {view.ordered.map((task, i) => {
                  const suggested = view.suggestedPosition.get(task.id)!;
                  if (!matches(task)) return null;
                  return (
                    <tr key={task.id} data-testid="task-row">
                      <td className="col-rank">
                        <span className="rank">{i + 1}</span>
                        {suggested !== i + 1 && (
                          <span className="chip chip-muted" title="Where StudyBuddy would rank this task">
                            suggested #{suggested}
                          </span>
                        )}
                      </td>
                      <td>
                        <span className="task-title">{task.title}</span>
                        {task.type === "exam" && <span className="chip chip-exam">Exam</span>}
                      </td>
                      <td>
                        <CourseTag course={courseById.get(task.courseId)} />
                      </td>
                      <td>
                        <div className={`due due-${dueTone(task.dueDate, today)}`}>{relativeDue(task.dueDate, today)}</div>
                        <small className="muted">{formatDate(task.dueDate)}</small>
                      </td>
                      <td>
                        <select
                          className={`status status-${task.status}`}
                          value={task.status}
                          aria-label={`Status of ${task.title}`}
                          onChange={(e) => changeStatus(task, e.target.value as TaskRecord["status"])}
                        >
                          {TASK_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {STATUS_LABELS[s]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="col-num">{formatHours(task.estimatedHours)}</td>
                      <td>
                        <span className={`importance importance-${task.importance}`}>{IMPORTANCE_LABELS[task.importance]}</span>
                      </td>
                      <td className="col-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => move(i, -1)}
                          disabled={filtering || i === 0}
                          aria-label={`Move ${task.title} up`}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => move(i, 1)}
                          disabled={filtering || i === view.ordered.length - 1}
                          aria-label={`Move ${task.title} down`}
                        >
                          ↓
                        </button>
                        <Link to={`/tasks/${task.id}/edit`} className="icon-btn" aria-label={`Edit ${task.title}`}>
                          ✎
                        </Link>
                        <button type="button" className="icon-btn danger" onClick={() => remove(task)} aria-label={`Delete ${task.title}`}>
                          🗑
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function downloadCalendar(tasks: TaskRecord[], courses: Course[]) {
  const blob = new Blob([buildCalendar(tasks, courses)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "studybuddy.ics";
  link.click();
  URL.revokeObjectURL(url);
}

function Stat({ label, value, tone }: { label: string; value: string | number; tone?: "danger" }) {
  return (
    <div className={`stat card${tone ? ` stat-${tone}` : ""}`}>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
