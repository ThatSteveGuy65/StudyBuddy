import { useState, type FormEvent } from "react";
import { courseInputSchema, fieldErrors, type Course, type CourseInput } from "@studybuddy/shared";
import { ApiError } from "../api";
import { Field } from "./Field";

export const COURSE_COLORS = ["#4f46e5", "#0891b2", "#059669", "#d97706", "#dc2626", "#db2777", "#7c3aed", "#475569"];

interface Props {
  initial?: Course;
  submitLabel: string;
  onSubmit: (input: CourseInput) => Promise<void>;
  onCancel?: () => void;
}

export function CourseForm({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [section, setSection] = useState(initial?.section ?? "");
  const [color, setColor] = useState(initial?.color ?? COURSE_COLORS[0]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const idPrefix = initial ? `course-${initial.id}` : "course-new";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const input = { name, section, color };
    const parsed = courseInputSchema.safeParse(input);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    setSaving(true);
    try {
      await onSubmit(input);
      if (!initial) {
        setName("");
        setSection("");
      }
    } catch (err) {
      setErrors(err instanceof ApiError ? { ...err.fields, _form: err.message } : { _form: "Could not save the course" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="form course-form" onSubmit={handleSubmit} noValidate>
      {errors._form && <div className="banner banner-error" role="alert">{errors._form}</div>}
      <div className="form-row">
        <Field id={`${idPrefix}-name`} label="Course name" error={errors.name}>
          <input id={`${idPrefix}-name`} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. CS 124" />
        </Field>
        <Field id={`${idPrefix}-section`} label="Section" error={errors.section} hint="Optional">
          <input id={`${idPrefix}-section`} value={section} onChange={(e) => setSection(e.target.value)} placeholder="e.g. AL1" />
        </Field>
      </div>
      <fieldset className="field">
        <legend>Color</legend>
        <div className="swatches">
          {COURSE_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className={`swatch${c === color ? " selected" : ""}`}
              style={{ background: c }}
              aria-label={`Color ${c}`}
              aria-pressed={c === color}
              onClick={() => setColor(c)}
            />
          ))}
        </div>
      </fieldset>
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
