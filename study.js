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
