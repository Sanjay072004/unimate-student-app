const dayMs = 86_400_000;

function localDateKey(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function groupAssignments(tasks, today = localDateKey()) {
  const weekEnd = new Date(Date.parse(today) + 6 * dayMs).toISOString().slice(0, 10);
  const groups = { overdue: [], week: [], later: [], completed: [] };

  for (const task of tasks) {
    const group = task.done ? groups.completed
      : task.due < today ? groups.overdue
      : task.due <= weekEnd ? groups.week
      : groups.later;
    group.push(task);
  }

  for (const group of Object.values(groups)) {
    group.sort((first, second) => String(first.due).localeCompare(String(second.due)));
  }
  return groups;
}

function calculateGrade(assessments, target) {
  let weight = 0;
  let earned = 0;

  for (const { mark, share } of assessments) {
    if (!Number.isFinite(mark) || !Number.isFinite(share) ||
        mark < 0 || mark > 100 || share <= 0 || share > 100) {
      throw new Error("Enter a mark from 0 to 100 and a weighting above zero for each assessment.");
    }
    weight += Math.round(share * 100);
    earned += mark * Math.round(share * 100) / 10_000;
  }

  if (weight > 10_000) throw new Error("Assessment weightings add up to more than 100%.");
  if (!Number.isFinite(target) || target < 0 || target > 100) {
    throw new Error("Enter a target from 0 to 100.");
  }

  const remaining = 1 - weight / 10_000;
  const needed = remaining > 0 ? Math.max(0, (target - earned) / remaining) : null;
  return { earned, completedAverage: weight ? earned * 10_000 / weight : null, needed };
}
