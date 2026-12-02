"use strict";

function parseTimetable(text, today, calendar = ICAL) {
  const root = new calendar.Component(calendar.parse(text));
  if (root.name !== "vcalendar") throw new Error("Choose an iCalendar timetable file.");
  const end = new Date(Date.parse(today) + 179 * dayMs).toISOString().slice(0, 10);
  const masterEvents = new Map();
  const exceptions = new Map();
  const imported = new Map();
  const zones = [];
  let skipped = 0;

  try {
    for (const definition of root.getAllSubcomponents("vtimezone")) {
      const name = definition.getFirstPropertyValue("tzid");
      if (name && !calendar.TimezoneService.has(name)) {
        calendar.TimezoneService.register(new calendar.Timezone(definition));
        zones.push(name);
      }
    }
    for (const component of root.getAllSubcomponents("vevent")) {
      const event = new calendar.Event(component, { exceptions: [] });
      if (!event.uid) {
        skipped += 1;
      } else if (event.isRecurrenceException()) {
        if (!exceptions.has(event.uid)) exceptions.set(event.uid, []);
        exceptions.get(event.uid).push(event);
      } else {
        masterEvents.set(event.uid, event);
      }
    }

    function add(event, start, recurrence) {
      if (event.component.getFirstPropertyValue("status") === "CANCELLED") return;
      const title = String(event.summary || "University event").slice(0, 120);
      const local = start.isDate ? null : start.toJSDate();
      const date = local ? localDateKey(local) : start.toString();
      if (date < today || date > end) return;
      const time = local ? local.toTimeString().slice(0, 5) : "";
      const importKey = JSON.stringify([event.uid, recurrence]);
      imported.set(importKey, {
        importKey, title, date, time, kind: "University",
        location: String(event.location || "").slice(0, 120),
      });
      if (imported.size > 1500) throw new Error("This timetable has more than 1,500 upcoming events.");
    }

    for (const event of masterEvents.values()) {
      const start = event.startDate;
      const tzid = event.component.getFirstProperty("dtstart")?.getParameter("tzid");
      if (!start || (tzid && !calendar.TimezoneService.has(tzid))) {
        skipped += 1;
        continue;
      }
      if (event.component.getFirstPropertyValue("status") === "CANCELLED") continue;
      if (!event.isRecurring()) {
        add(event, start, "");
        continue;
      }
      for (const exception of exceptions.get(event.uid) || []) event.relateException(exception);
      const iterator = event.iterator();
      for (let count = 0; count <= 10000; count += 1) {
        const occurrence = iterator.next();
        if (!occurrence || occurrence.toString().slice(0, 10) > end) break;
        if (count === 10000) throw new Error("A recurring event in this timetable is too long to expand.");
        const details = event.getOccurrenceDetails(occurrence);
        if (details.startDate) add(details.item, details.startDate, occurrence.toString());
      }
    }
  } finally {
    for (const name of zones) calendar.TimezoneService.remove(name);
  }

  return { events: [...imported.values()], skipped };
}

$("calendarImport").onsubmit = async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const file = form.elements.calendar.files[0];
  const status = $("calendarStatus");
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    status.textContent = "Choose an .ics file under 2 MB.";
    return;
  }
  const submit = form.querySelector("button");
  submit.disabled = true;
  let before;
  try {
    const { events, skipped } = parseTimetable(await file.text(), localDateKey());
    before = data.events;
    const existing = new Map(before.filter(item => item.importKey).map(item => [item.importKey, item]));
    for (const item of events) {
      existing.set(item.importKey, { ...item, id: existing.get(item.importKey)?.id || id() });
    }
    data.events = before.filter(item => !item.importKey).concat([...existing.values()]);
    save();
    form.reset();
    status.textContent = events.length + " events imported or updated." +
      (skipped ? " Skipped " + skipped + " events with missing or unsupported details." : "");
  } catch (error) {
    if (before) data.events = before;
    status.textContent = "Could not import this timetable. " + error.message;
  } finally {
    submit.disabled = false;
  }
};
