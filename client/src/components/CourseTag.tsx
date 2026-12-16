import type { Course } from "@studybuddy/shared";

export const DEFAULT_COURSE_COLOR = "#6b7280";

export function CourseTag({ course }: { course: Course | undefined }) {
  if (!course) return <span className="muted">Unknown course</span>;
  return (
    <span className="course-tag">
      <span className="dot" style={{ background: course.color ?? DEFAULT_COURSE_COLOR }} aria-hidden />
      {course.name}
      {course.section && <span className="muted"> · {course.section}</span>}
    </span>
  );
}
