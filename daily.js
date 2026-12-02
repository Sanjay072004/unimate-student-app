"use strict";

function weeklyDates(date, count) {
  const firstDay = Date.parse(date + "T00:00:00Z");
  return Array.from({ length: count }, (_, index) =>
    new Date(firstDay + index * 7 * dayMs).toISOString().slice(0, 10));
}

function renderDaily() {
  const today = localDateKey();
  const events = [...data.events].sort((first, second) =>
    (first.date + first.time).localeCompare(second.date + second.time));
  const formatEvent = event => '<strong>' + escape(event.title) + '</strong><p>' +
    escape([event.date, event.time, event.kind, event.location].filter(Boolean).join(" · ")) + '</p>';
  const past = events.filter(event => event.date < today);
  renderList("upcomingEvents", events.filter(event => event.date >= today), formatEvent);
  renderList("pastEvents", past.reverse(), formatEvent);
  $("pastEventsCard").hidden = past.length === 0;

  const todayItems = events.filter(event => event.date === today)
    .map(event => [event.time, event.title].filter(Boolean).join(" · "));
  const agenda = groupAssignments(data.tasks, today);
  todayItems.push(...agenda.week.filter(task => task.due === today).map(task => "Due today · " + task.name));
  if (agenda.overdue.length) todayItems.push(agenda.overdue.length + " overdue assignment(s)");
  $("todayList").innerHTML = todayItems.map(item => '<li>' + escape(item) + '</li>').join("") ||
    '<li>No events or deadlines today.</li>';
}

$("eventForm").onsubmit = event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const title = String(form.get("title")).trim();
  if (!title) return;
  const dates = weeklyDates(form.get("date"), Number(form.get("repeat")));
  for (const date of dates) {
    data.events.push({
      id: id(), date, title,
      time: form.get("time"), kind: form.get("kind"), location: form.get("location").trim(),
    });
  }
  event.currentTarget.reset();
  save();
};

document.addEventListener("click", event => {
  const button = event.target.closest('button[data-kind="upcomingEvents"],button[data-kind="pastEvents"]');
  if (!button) return;
  data.events = data.events.filter(item => item.id !== button.dataset.delete);
  save();
});

let editingNote = null;

function renderNotes() {
  const query = $("noteSearch").value.trim().toLowerCase();
  const notes = data.notes.filter(note => (note.title + " " + note.body).toLowerCase().includes(query));
  $("noteList").innerHTML = notes.map(note =>
    '<article class="row"><div><strong>' + escape(note.title) + '</strong><p class="note-text">' +
    escape(note.body) + '</p></div><div><button data-edit-note="' + escape(note.id) +
    '">Edit</button> <button class="danger" data-remove-note="' + escape(note.id) +
    '">Remove</button></div></article>').join("") || '<p>No matching notes.</p>';
}

function resetNoteForm() {
  editingNote = null;
  $("noteForm").reset();
  $("cancelNote").hidden = true;
  $("saveNote").textContent = "Save note";
}

$("noteSearch").oninput = renderNotes;
$("cancelNote").onclick = resetNoteForm;
$("noteForm").onsubmit = event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const title = form.get("title").trim();
  const body = form.get("body").trim();
  if (!title || !body) return;
  const note = data.notes.find(item => item.id === editingNote);
  if (note) Object.assign(note, { title, body });
  else data.notes.unshift({ id: id(), title, body });
  save();
  resetNoteForm();
  renderNotes();
};

$("noteList").onclick = event => {
  const button = event.target.closest("button");
  if (!button) return;
  const note = data.notes.find(item => item.id === (button.dataset.editNote || button.dataset.removeNote));
  if (!note) return;
  if (button.dataset.removeNote) {
    data.notes = data.notes.filter(item => item.id !== note.id);
    if (editingNote === note.id) resetNoteForm();
    save();
    renderNotes();
    return;
  }
  editingNote = note.id;
  $("noteForm").elements.title.value = note.title;
  $("noteForm").elements.body.value = note.body;
  $("cancelNote").hidden = false;
  $("saveNote").textContent = "Save changes";
  $("noteForm").elements.title.focus();
};

renderDaily();
renderNotes();
