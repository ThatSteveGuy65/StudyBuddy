import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Course, TaskRecord } from "@studybuddy/shared";
import { ApiError } from "../api";
import { TaskForm } from "./TaskForm";

const courses: Course[] = [
  { id: "c1", name: "CS 124", section: null, color: "#4f46e5" },
  { id: "c2", name: "MATH 241", section: "BL1", color: null },
];

describe("TaskForm", () => {
  it("shows an error for each missing required field and does not submit", async () => {
    const onSubmit = vi.fn();
    render(<TaskForm courses={courses} submitLabel="Add task" onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole("button", { name: "Add task" }));

    expect(screen.getByText("Title is required")).toBeInTheDocument();
    expect(screen.getByText("Course is required")).toBeInTheDocument();
    expect(screen.getByText("Enter a valid due date")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveAttribute("aria-invalid", "true");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits typed values", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<TaskForm courses={courses} submitLabel="Add task" onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText("Title"), "Midterm 1");
    await userEvent.selectOptions(screen.getByLabelText("Type"), "exam");
    await userEvent.selectOptions(screen.getByLabelText("Course"), "c2");
    await userEvent.type(screen.getByLabelText("Due date"), "2026-03-12");
    await userEvent.type(screen.getByLabelText("Estimated hours"), "4.5");
    await userEvent.click(screen.getByLabelText("High"));
    await userEvent.click(screen.getByRole("button", { name: "Add task" }));

    expect(onSubmit).toHaveBeenCalledWith({
      title: "Midterm 1",
      type: "exam",
      courseId: "c2",
      dueDate: "2026-03-12",
      estimatedHours: 4.5,
      importance: 3,
    });
  });

  it("sends null when estimated hours is left blank", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const initial: TaskRecord = {
      id: "t1", title: "HW", courseId: "c1", type: "assignment", dueDate: "2026-03-10",
      importance: 1, status: "in_progress", manualRank: null, completedAt: null, createdAt: "",
    };
    render(<TaskForm courses={courses} initial={initial} submitLabel="Save" onSubmit={onSubmit} />);

    expect(screen.getByLabelText("Status")).toHaveValue("in_progress");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ estimatedHours: null, status: "in_progress", importance: 1 }));
  });

  it("shows field errors returned by the server", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new ApiError(400, "Please fix the highlighted fields", { courseId: "Choose one of your courses" }));
    render(<TaskForm courses={courses} submitLabel="Add task" onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText("Title"), "HW");
    await userEvent.selectOptions(screen.getByLabelText("Course"), "c1");
    await userEvent.type(screen.getByLabelText("Due date"), "2026-03-12");
    await userEvent.click(screen.getByRole("button", { name: "Add task" }));

    expect(await screen.findByText("Choose one of your courses")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Please fix the highlighted fields");
  });
});
