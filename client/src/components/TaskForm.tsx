import { useState, type FormEvent } from "react";
import {
  fieldErrors,
  IMPORTANCE_LABELS,
  STATUS_LABELS,
  TASK_STATUSES,
  taskInputSchema,
  type Course,
  type TaskInput,
  type TaskRecord,
} from "@studybuddy/shared";
import { ApiError } from "../api";
import { Field } from "./Field";

interface Props {
  courses: Course[];
  initial?: TaskRecord;
  submitLabel: string;
  onSubmit: (input: TaskInput) => Promise<void>;
  onCancel?: () => void;
}

/** Create/edit form for assignments and exams. Validates with the same schema the API uses. */
export function TaskForm({ courses, initial, submitLabel, onSubmit, onCancel }: Props) {
  const [values, setValues] = useState({
    title: initial?.title ?? "",
    courseId: initial?.courseId ?? (courses.length === 1 ? courses[0].id : ""),
    type: initial?.type ?? "assignment",
    dueDate: initial?.dueDate ?? "",
    estimatedHours: initial?.estimatedHours?.toString() ?? "",
    importance: String(initial?.importance ?? 2),
    status: initial?.status ?? "not_started",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const hours = values.estimatedHours.trim();
    const candidate = {
      title: values.title,
      courseId: values.courseId,
      type: values.type,
      dueDate: values.dueDate,
      estimatedHours: hours === "" ? null : Number(hours),
      importance: Number(values.importance),
      ...(initial && { status: values.status }),
    };
    const parsed = taskInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      setFormError(null);
      return;
    }
    setErrors({});
    setFormError(null);
    setSaving(true);
    try {
      await onSubmit(candidate as TaskInput);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fields);
        setFormError(err.message);
      } else {
        setFormError("Could not save the task");
      }
    } finally {
      setSaving(false);
    }
  }

  const invalid = (key: string) => ({
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": errors[key] ? `${key}-error` : undefined,
  });

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      {formError && (
        <div className="banner banner-error" role="alert">
          {formError}
        </div>
      )}

      <Field id="title" label="Title" error={errors.title}>
        <input id="title" value={values.title} onChange={set("title")} placeholder="e.g. Problem set 4" {...invalid("title")} />
      </Field>

      <div className="form-row">
        <Field id="type" label="Type" error={errors.type}>
          <select id="type" value={values.type} onChange={set("type")} {...invalid("type")}>
            <option value="assignment">Assignment</option>
            <option value="exam">Exam</option>
          </select>
        </Field>
        <Field id="courseId" label="Course" error={errors.courseId}>
          <select id="courseId" value={values.courseId} onChange={set("courseId")} {...invalid("courseId")}>
            <option value="">Choose a course…</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.section ? ` (${c.section})` : ""}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="form-row">
        <Field id="dueDate" label="Due date" error={errors.dueDate}>
          <input id="dueDate" type="date" value={values.dueDate} onChange={set("dueDate")} {...invalid("dueDate")} />
        </Field>
        <Field id="estimatedHours" label="Estimated hours" error={errors.estimatedHours} hint="Optional">
          <input
            id="estimatedHours"
            type="number"
            min="0"
            step="0.5"
            inputMode="decimal"
            value={values.estimatedHours}
            onChange={set("estimatedHours")}
            {...invalid("estimatedHours")}
          />
        </Field>
      </div>

      <fieldset className="field">
        <legend>Importance</legend>
        <div className="segmented">
          {([1, 2, 3] as const).map((level) => (
            <label key={level} className={values.importance === String(level) ? "selected" : ""}>
              <input
                type="radio"
                name="importance"
                value={level}
                checked={values.importance === String(level)}
                onChange={set("importance")}
              />
              {IMPORTANCE_LABELS[level]}
            </label>
          ))}
        </div>
        {errors.importance && <small className="field-error">{errors.importance}</small>}
      </fieldset>

      {initial && (
        <Field id="status" label="Status" error={errors.status}>
          <select id="status" value={values.status} onChange={set("status")}>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </Field>
      )}

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
