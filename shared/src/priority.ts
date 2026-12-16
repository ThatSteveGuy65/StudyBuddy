import { rankTasks, type Task } from "./rankTasks";

export interface ManualRanked extends Task {
  manualRank: number | null;
}

export interface PriorityView<T> {
  /** Active tasks in the order the user sees (their manual order if they set one). */
  ordered: T[];
  /** Active tasks in the system's suggested order. */
  suggested: T[];
  /** 1-based suggested position for each task id. */
  suggestedPosition: Map<string, number>;
  /** True when `ordered` differs from `suggested`. */
  differs: boolean;
}

/**
 * Applies the user's manual order on top of the suggested ranking.
 *
 * Tasks the user has never ranked (manualRank === null, e.g. created after they
 * last reordered) keep their suggested slot. Manually ranked tasks are rearranged
 * among the slots they occupy in the suggested order. This way a new urgent task
 * still shows near the top instead of being buried under an old manual order.
 */
export function buildPriorityView<T extends ManualRanked>(tasks: T[], today: Date): PriorityView<T> {
  const suggested = rankTasks(tasks, today);
  const manualInOrder = suggested
    .filter((t) => t.manualRank !== null)
    .sort((a, b) => a.manualRank! - b.manualRank!);

  let next = 0;
  const ordered = suggested.map((t) => (t.manualRank !== null ? manualInOrder[next++] : t));

  const suggestedPosition = new Map(suggested.map((t, i) => [t.id, i + 1]));
  const differs = ordered.some((t, i) => t.id !== suggested[i].id);
  return { ordered, suggested, suggestedPosition, differs };
}

/** Returns a copy of `ids` with the item at `from` moved to `to`. */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  const copy = items.slice();
  if (to < 0 || to >= copy.length || from === to) return copy;
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}
