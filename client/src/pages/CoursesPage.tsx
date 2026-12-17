import { useState } from "react";
import type { Course } from "@studybuddy/shared";
import { api } from "../api";
import { CourseForm } from "../components/CourseForm";
import { DEFAULT_COURSE_COLOR } from "../components/CourseTag";
import { ErrorBanner } from "../components/ErrorBanner";
import { useLoad } from "../useLoad";

export function CoursesPage() {
  const { data, setData, error, setError, loading, reload } = useLoad(async () => {
    const [courses, tasks] = await Promise.all([api.listCourses(), api.listTasks()]);
    return { courses, tasks };
  });
  const [editingId, setEditingId] = useState<string | null>(null);

  if (loading && !data) return <p className="muted">Loading…</p>;
  if (!data) return <ErrorBanner message={error} onRetry={reload} />;

  const activeCount = (courseId: string) => data.tasks.filter((t) => t.courseId === courseId && t.status !== "complete").length;
  // Unweighted mean of the graded, completed tasks.
  const averageGrade = (courseId: string) => {
    const grades = data.tasks.flatMap((t) =>
      t.courseId === courseId && t.status === "complete" && t.grade !== undefined ? [t.grade] : []
    );
    return grades.length ? Math.round((grades.reduce((a, b) => a + b, 0) / grades.length) * 10) / 10 : null;
  };
  const sortCourses = (list: Course[]) => [...list].sort((a, b) => a.name.localeCompare(b.name));

  async function remove(course: Course) {
    if (!window.confirm(`Delete ${course.name}? All of its assignments and exams will be deleted too.`)) return;
    try {
      await api.deleteCourse(course.id);
      setData({ courses: data!.courses.filter((c) => c.id !== course.id), tasks: data!.tasks.filter((t) => t.courseId !== course.id) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the course");
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Courses</h1>
          <p className="muted">Each assignment and exam belongs to one of your courses.</p>
        </div>
      </div>
      <ErrorBanner message={error} />

      <section className="card">
        <h2>Add a course</h2>
        <CourseForm
          submitLabel="Add course"
          onSubmit={async (input) => {
            const created = await api.createCourse(input);
            setData({ ...data, courses: sortCourses([...data.courses, created]) });
          }}
        />
      </section>

      {data.courses.length === 0 ? (
        <p className="muted">No courses yet.</p>
      ) : (
        <ul className="course-list">
          {data.courses.map((course) => (
            <li key={course.id} className="card course-item" style={{ borderLeftColor: course.color ?? DEFAULT_COURSE_COLOR }}>
              {editingId === course.id ? (
                <CourseForm
                  initial={course}
                  submitLabel="Save"
                  onCancel={() => setEditingId(null)}
                  onSubmit={async (input) => {
                    const updated = await api.updateCourse(course.id, input);
                    setData({ ...data, courses: sortCourses(data.courses.map((c) => (c.id === course.id ? updated : c))) });
                    setEditingId(null);
                  }}
                />
              ) : (
                <div className="course-row">
                  <div>
                    <h3>{course.name}</h3>
                    <p className="muted">
                      {course.section ? `Section ${course.section} · ` : ""}
                      {activeCount(course.id)} active task{activeCount(course.id) === 1 ? "" : "s"}
                      {averageGrade(course.id) !== null && ` · Average grade ${averageGrade(course.id)}%`}
                    </p>
                  </div>
                  <div className="row-actions">
                    <button type="button" className="btn btn-small" onClick={() => setEditingId(course.id)}>
                      Edit
                    </button>
                    <button type="button" className="btn btn-small btn-danger" onClick={() => remove(course)}>
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
