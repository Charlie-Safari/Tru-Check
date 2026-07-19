const assert = require("node:assert/strict");

function minutesBetween(startIso, endIso) {
  return Math.max(0, (new Date(endIso) - new Date(startIso)) / 60000);
}

function eventPairsMinutes(events, startType, endType, now, minCompletedMinutes = 0) {
  let total = 0;
  let activeStart = null;

  events.forEach((event) => {
    if (event.type === startType && !activeStart) activeStart = event.at;
    if (event.type === endType && activeStart) {
      total += Math.max(minutesBetween(activeStart, event.at), minCompletedMinutes);
      activeStart = null;
    }
  });

  if (activeStart) total += minutesBetween(activeStart, now.toISOString());
  return total;
}

function totalMinutes(shift, now) {
  const clocked = eventPairsMinutes(shift.events, "clockIn", "clockOut", now);
  const meal = eventPairsMinutes(shift.events, "mealIn", "mealOut", now);
  return Math.max(0, clocked - meal);
}

const shift = {
  events: [
    { type: "clockIn", at: "2026-07-19T09:00:00.000Z" },
    { type: "mealIn", at: "2026-07-19T12:00:00.000Z" },
    { type: "mealOut", at: "2026-07-19T12:10:00.000Z" },
  ],
};

assert.equal(totalMinutes(shift, new Date("2026-07-19T12:30:00.000Z")), 200);
assert.equal(totalMinutes(shift, new Date("2026-07-19T17:00:00.000Z")), 470);

console.log("Pay logic checks passed");
