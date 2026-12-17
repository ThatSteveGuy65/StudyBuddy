import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toISODate, addDays, type TaskRecord } from "@studybuddy/shared";
import { api } from "../api";
import { DashboardPage } from "./DashboardPage";

vi.mock("../api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api")>();
  return {
    ...actual,
    api: {
      listTasks: vi.fn(),
      listCourses: vi.fn(),
      saveOrder: vi.fn().mockResolvedValue(undefined),
      resetOrder: vi.fn().mockResolvedValue(undefined),
      updateTask: vi.fn(),
      deleteTask: vi.fn(),
    },
  };
});

const day = (offset: number) => toISODate(addDays(new Date(), offset));

function task(id: string, title: string, dueOffset: number, importance: 1 | 2 | 3, manualRank: number | null = null): TaskRecord {
  return {
    id, title, courseId: "c1", type: "assignment", dueDate: day(dueOffset), importance,
    estimatedHours: 2, status: "not_started", manualRank, completedAt: null, createdAt: "",
  };
}

const rowTitles = () => screen.getAllByTestId("task-row").map((r) => within(r).getAllByRole("cell")[1].textContent);

function renderDashboard() {
  return render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>
  );
}

describe("DashboardPage", () => {
  beforeEach(() => {
    vi.mocked(api.listCourses).mockResolvedValue([{ id: "c1", name: "CS 124", section: null, color: "#4f46e5" }]);
  });
  afterEach(() => vi.clearAllMocks());

  it("lists active tasks in suggested priority order with their details", async () => {
    vi.mocked(api.listTasks).mockResolvedValue([
      task("a", "Essay", 20, 1),
      task("b", "Problem set", 0, 3),
      task("c", "Lab", 1, 2),
    ]);
    renderDashboard();

    await screen.findByText("Problem set");
    expect(rowTitles()).toEqual(["Problem set", "Lab", "Essay"]);
    expect(screen.getByText("Today")).toBeInTheDocument();
    expect(screen.getAllByText("CS 124", { selector: ".course-tag" })).toHaveLength(3);
    expect(screen.queryByTestId("order-differs")).not.toBeInTheDocument();
  });

  it("flags when the user's manual order differs from the suggestion", async () => {
    vi.mocked(api.listTasks).mockResolvedValue([task("a", "Essay", 20, 1, 0), task("b", "Problem set", 0, 3, 1)]);
    renderDashboard();

    await screen.findByTestId("order-differs");
    expect(rowTitles()).toEqual(["Essay", "Problem set"]);
    expect(screen.getByText("suggested #2")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Use suggested order" }));
    expect(api.resetOrder).toHaveBeenCalled();
    expect(rowTitles()).toEqual(["Problem set", "Essay"]);
    expect(screen.queryByTestId("order-differs")).not.toBeInTheDocument();
  });

  it("moves a task up and saves the new order", async () => {
    vi.mocked(api.listTasks).mockResolvedValue([task("a", "Essay", 20, 1), task("b", "Problem set", 0, 3)]);
    renderDashboard();

    await userEvent.click(await screen.findByRole("button", { name: "Move Essay up" }));
    expect(api.saveOrder).toHaveBeenCalledWith(["a", "b"]);
    expect(rowTitles()).toEqual(["Essay", "Problem set"]);
    expect(screen.getByTestId("order-differs")).toBeInTheDocument();
  });

  it("removes a task from the dashboard when it is marked complete", async () => {
    const t = task("a", "Essay", 3, 2);
    vi.mocked(api.listTasks).mockResolvedValue([t]);
    vi.mocked(api.updateTask).mockResolvedValue({ ...t, status: "complete" });
    renderDashboard();

    await userEvent.selectOptions(await screen.findByLabelText("Status of Essay"), "complete");
    expect(api.updateTask).toHaveBeenCalledWith("a", { status: "complete" });
    expect(await screen.findByText(/moved to Completed/)).toBeInTheDocument();
    expect(screen.queryByTestId("task-row")).not.toBeInTheDocument();
  });

  it("downloads the active tasks as a calendar file", async () => {
    vi.mocked(api.listTasks).mockResolvedValue([task("a", "Essay", 3, 2)]);
    const createObjectURL = vi.fn((_blob: Blob) => "blob:ics");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    renderDashboard();

    await userEvent.click(await screen.findByRole("button", { name: "Export to calendar" }));
    expect(click).toHaveBeenCalled();
    const ics = await createObjectURL.mock.calls[0][0].text();
    expect(ics).toContain("SUMMARY:Essay (CS 124)");
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:ics");
    click.mockRestore();
    vi.unstubAllGlobals();
  });

  it("filters by title and pauses reordering", async () => {
    vi.mocked(api.listTasks).mockResolvedValue([task("a", "Essay", 20, 1), task("b", "Problem set", 0, 3)]);
    renderDashboard();

    await userEvent.type(await screen.findByLabelText("Search tasks"), "ess");
    expect(rowTitles()).toEqual(["Essay"]);
    expect(screen.getByRole("button", { name: "Move Essay up" })).toBeDisabled();
  });

  it("undoes completing a task", async () => {
    const t = { ...task("a", "Essay", 3, 2), status: "in_progress" as const };
    vi.mocked(api.listTasks).mockResolvedValue([t]);
    vi.mocked(api.updateTask).mockResolvedValueOnce({ ...t, status: "complete" }).mockResolvedValueOnce(t);
    renderDashboard();

    await userEvent.selectOptions(await screen.findByLabelText("Status of Essay"), "complete");
    await userEvent.click(await screen.findByRole("button", { name: "Undo" }));
    expect(api.updateTask).toHaveBeenLastCalledWith("a", { status: "in_progress" });
    expect(screen.getByLabelText("Status of Essay")).toHaveValue("in_progress");
  });

  it("prompts to add a course when there are none", async () => {
    vi.mocked(api.listCourses).mockResolvedValue([]);
    vi.mocked(api.listTasks).mockResolvedValue([]);
    renderDashboard();
    expect(await screen.findByRole("link", { name: "Add a course" })).toHaveAttribute("href", "/courses");
  });
});
