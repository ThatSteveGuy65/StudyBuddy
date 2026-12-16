import { useMemo, useState } from "react";
import { Link } from "react-router";
import { buildWeeklyPlan, IMPORTANCE_LABELS, STATUS_LABELS, type Course } from "@studybuddy/shared";
import { api } from "../api";
import { CourseTag } from "../components/CourseTag";
import { ErrorBanner } from "../components/ErrorBanner";
import { formatDate, formatHours } from "../format";
import { useLoad } from "../useLoad";

export function WeeklyPlanPage() {
  const { data, error, loading, reload } = useLoad(async () => {
    const [tasks, courses] = await Promise.all([api.listTasks("active"), api.listCourses()]);
    return { tasks, courses };
  });
  const [weekOffset, setWeekOffset] = useState(0);
  const today = useMemo(() => new Date(), []);

  if (loading && !data) return <p className="muted">Loading…</p>;
  if (!data) return <ErrorBanner message={error} onRetry={reload} />;

  const courseById = new Map<string, Course>(data.courses.map((c) => [c.id, c]));
  const plan = buildWeeklyPlan(data.tasks, today, weekOffset);
  const title = weekOffset === 0 ? "This week" : weekOffset === 1 ? "Next week" : weekOffset === -1 ? "Last week" : "Week of";

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Weekly plan</h1>
          <p className="muted">What's due each day, with the highest-priority work listed first.</p>
        </div>
        <div className="week-nav">
          <button type="button" className="btn btn-small" onClick={() => setWeekOffset((w) => w - 1)} aria-label="Previous week">
            ←
          </button>
          <button type="button" className="btn btn-small" onClick={() => setWeekOffset(0)} disabled={weekOffset === 0}>
            This week
          </button>
          <button type="button" className="btn btn-small" onClick={() => setWeekOffset((w) => w + 1)} aria-label="Next week">
            →
          </button>
        </div>
      </div>

      <div className="card week-summary">
        <strong>
          {title} · {formatDate(plan.weekStart)} – {formatDate(plan.weekEnd)}
        </strong>
        <span className="muted">
          {plan.totalTasks} task{plan.totalTasks === 1 ? "" : "s"} · {formatHours(plan.totalHours)} estimated
        </span>
      </div>

      <div className="plan-groups">
        {plan.groups.map((group) => (
          <section key={group.key} className={`card plan-group${group.key === "overdue" ? " plan-overdue" : ""}`}>
            <header>
              <h2>{group.label}</h2>
              {group.tasks.length > 0 && (
                <span className="muted">
                  {group.tasks.length} · {formatHours(group.hours)}
                </span>
              )}
            </header>
            {group.tasks.length === 0 ? (
              <p className="muted small">Nothing due.</p>
            ) : (
              <ol className="plan-list">
                {group.tasks.map((task) => (
                  <li key={task.id}>
                    <Link to={`/tasks/${task.id}/edit`} className="plan-task">
                      <span className="task-title">
                        {task.title}
                        {task.type === "exam" && <span className="chip chip-exam">Exam</span>}
                      </span>
                      <span className="plan-meta">
                        <CourseTag course={courseById.get(task.courseId)} />
                        {group.key === "overdue" && <span className="due due-overdue">due {formatDate(task.dueDate)}</span>}
                        <span className={`importance importance-${task.importance}`}>{IMPORTANCE_LABELS[task.importance]}</span>
                        <span className="muted">{formatHours(task.estimatedHours)}</span>
                        <span className="muted">{STATUS_LABELS[task.status]}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
