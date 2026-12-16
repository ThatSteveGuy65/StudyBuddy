import { Link, useNavigate, useParams } from "react-router";
import { api } from "../api";
import { ErrorBanner } from "../components/ErrorBanner";
import { TaskForm } from "../components/TaskForm";
import { useLoad } from "../useLoad";

/** /tasks/new and /tasks/:id/edit */
export function TaskEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, error, loading, reload } = useLoad(async () => {
    const [courses, task] = await Promise.all([api.listCourses(), id ? api.getTask(id) : Promise.resolve(undefined)]);
    return { courses, task };
  });

  if (loading && !data) return <p className="muted">Loading…</p>;
  if (!data) return <ErrorBanner message={error} onRetry={reload} />;

  const goBack = () => navigate(data.task?.status === "complete" ? "/completed" : "/");

  return (
    <div className="page page-narrow">
      <div className="page-header">
        <h1>{id ? "Edit task" : "New task"}</h1>
      </div>
      {data.courses.length === 0 ? (
        <div className="empty card">
          <h2>Add a course first</h2>
          <p className="muted">Every assignment and exam belongs to a course.</p>
          <Link to="/courses" className="btn btn-primary">
            Go to courses
          </Link>
        </div>
      ) : (
        <div className="card">
          <TaskForm
            courses={data.courses}
            initial={data.task}
            submitLabel={id ? "Save changes" : "Add task"}
            onCancel={goBack}
            onSubmit={async (input) => {
              if (id) await api.updateTask(id, input);
              else await api.createTask(input);
              goBack();
            }}
          />
        </div>
      )}
    </div>
  );
}
