const storeKey = "tru-check-state";
const dayMs = 24 * 60 * 60 * 1000;

const els = {
  setupPanel: document.querySelector("#setupPanel"),
  setupForm: document.querySelector("#setupForm"),
  settingsButton: document.querySelector("#settingsButton"),
  payRate: document.querySelector("#payRate"),
  state: document.querySelector("#state"),
  city: document.querySelector("#city"),
  job: document.querySelector("#job"),
  title: document.querySelector("#title"),
  frequency: document.querySelector("#frequency"),
  periodStartDay: document.querySelector("#periodStartDay"),
  anchorDate: document.querySelector("#anchorDate"),
  taxRate: document.querySelector("#taxRate"),
  todayDate: document.querySelector("#todayDate"),
  clockToggle: document.querySelector("#clockToggle"),
  mealToggle: document.querySelector("#mealToggle"),
  breakMinus: document.querySelector("#breakMinus"),
  breakPlus: document.querySelector("#breakPlus"),
  breakMinutes: document.querySelector("#breakMinutes"),
  saveBreak: document.querySelector("#saveBreak"),
  submitDay: document.querySelector("#submitDay"),
  dayHours: document.querySelector("#dayHours"),
  dayPay: document.querySelector("#dayPay"),
  timeline: document.querySelector("#timeline"),
  periodRange: document.querySelector("#periodRange"),
  periodHours: document.querySelector("#periodHours"),
  grossPay: document.querySelector("#grossPay"),
  netPay: document.querySelector("#netPay"),
};

const state = loadState();

function defaultState() {
  const today = dateKey(new Date());
  return {
    setup: {
      payRate: "",
      state: "",
      city: "",
      job: "",
      title: "",
      frequency: "weekly",
      periodStartDay: "1",
      anchorDate: today,
      taxRate: "18",
    },
    shifts: {},
  };
}

function loadState() {
  try {
    return { ...defaultState(), ...JSON.parse(localStorage.getItem(storeKey)) };
  } catch {
    return defaultState();
  }
}

function saveState() {
  localStorage.setItem(storeKey, JSON.stringify(state));
}

function dateKey(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

function todayShift() {
  const key = dateKey(new Date());
  state.shifts[key] ||= { events: [], breakMinutes: 0, submitted: false };
  return state.shifts[key];
}

function minutesBetween(startIso, endIso) {
  return Math.max(0, (new Date(endIso) - new Date(startIso)) / 60000);
}

function totalMinutes(shift, now = new Date()) {
  let clocked = 0;
  let activeClockIn = null;
  let meal = 0;
  let activeMealIn = null;

  shift.events.forEach((event) => {
    if (event.type === "clockIn") activeClockIn = event.at;
    if (event.type === "clockOut" && activeClockIn) {
      clocked += minutesBetween(activeClockIn, event.at);
      activeClockIn = null;
    }
    if (event.type === "mealIn") activeMealIn = event.at;
    if (event.type === "mealOut" && activeMealIn) {
      meal += minutesBetween(activeMealIn, event.at);
      activeMealIn = null;
    }
  });

  if (activeClockIn) clocked += minutesBetween(activeClockIn, now.toISOString());
  if (activeMealIn) meal += minutesBetween(activeMealIn, now.toISOString());

  return Math.max(0, clocked - meal - Number(shift.breakMinutes || 0));
}

function isActive(shift, type) {
  const last = [...shift.events].reverse().find((event) => event.type === `${type}In` || event.type === `${type}Out`);
  return last?.type === `${type}In`;
}

function addEvent(type) {
  todayShift().events.push({ type, at: new Date().toISOString() });
  saveState();
  render();
}

function money(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value || 0);
}

function hours(minutes) {
  return (minutes / 60).toFixed(2);
}

function formatTime(iso) {
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

function formatRange(start, end) {
  const opts = { month: "short", day: "numeric" };
  return `${new Intl.DateTimeFormat("en-US", opts).format(start)} - ${new Intl.DateTimeFormat("en-US", opts).format(end)}`;
}

function periodFor(date) {
  const setup = state.setup;
  const length = setup.frequency === "biweekly" ? 14 : 7;
  let anchor = new Date(`${setup.anchorDate}T00:00:00`);
  const startDay = Number(setup.periodStartDay);

  while (anchor.getDay() !== startDay) {
    anchor = new Date(anchor.getTime() - dayMs);
  }

  const current = new Date(`${dateKey(date)}T00:00:00`);
  const daysSinceAnchor = Math.floor((current - anchor) / dayMs);
  const periodsSinceAnchor = Math.floor(daysSinceAnchor / length);
  const start = new Date(anchor.getTime() + periodsSinceAnchor * length * dayMs);
  const end = new Date(start.getTime() + (length - 1) * dayMs);
  return { start, end };
}

function periodMinutes(period) {
  return Object.entries(state.shifts).reduce((sum, [key, shift]) => {
    const date = new Date(`${key}T00:00:00`);
    if (date < period.start || date > period.end) return sum;
    return sum + totalMinutes(shift);
  }, 0);
}

function hydrateForm() {
  Object.entries(state.setup).forEach(([key, value]) => {
    if (els[key]) els[key].value = value;
  });
}

function render() {
  const setupDone = Number(state.setup.payRate) > 0 && state.setup.state && state.setup.anchorDate;
  const shift = todayShift();
  const now = new Date();
  const dayTotalMinutes = totalMinutes(shift, now);
  const payRate = Number(state.setup.payRate || 0);
  const taxRate = Number(state.setup.taxRate || 0) / 100;
  const period = periodFor(now);
  const periodTotalMinutes = periodMinutes(period);
  const gross = (periodTotalMinutes / 60) * payRate;

  els.setupPanel.classList.toggle("is-collapsed", setupDone);
  els.todayDate.textContent = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" }).format(now);
  els.breakMinutes.value = shift.breakMinutes;
  els.breakMinutes.textContent = shift.breakMinutes;
  els.dayHours.textContent = hours(dayTotalMinutes);
  els.dayPay.textContent = money((dayTotalMinutes / 60) * payRate);
  els.periodRange.textContent = formatRange(period.start, period.end);
  els.periodHours.textContent = hours(periodTotalMinutes);
  els.grossPay.textContent = money(gross);
  els.netPay.textContent = money(gross * (1 - taxRate));

  const clockedIn = isActive(shift, "clock");
  const onMeal = isActive(shift, "meal");
  els.clockToggle.querySelector("strong").textContent = clockedIn ? "Out" : "In";
  els.mealToggle.querySelector("strong").textContent = onMeal ? "End" : "Start";

  els.timeline.innerHTML = "";
  [...shift.events].reverse().forEach((event) => {
    const item = document.createElement("li");
    const label = {
      clockIn: "Clocked in",
      clockOut: "Clocked out",
      mealIn: "Meal started",
      mealOut: "Meal ended",
    }[event.type];
    item.innerHTML = `<strong>${label}</strong><span>${formatTime(event.at)}</span>`;
    els.timeline.appendChild(item);
  });
}

els.setupForm.addEventListener("submit", (event) => {
  event.preventDefault();
  Object.keys(state.setup).forEach((key) => {
    state.setup[key] = els[key].value.trim();
  });
  saveState();
  render();
});

els.settingsButton.addEventListener("click", () => {
  els.setupPanel.classList.toggle("is-collapsed");
});

els.clockToggle.addEventListener("click", () => {
  addEvent(isActive(todayShift(), "clock") ? "clockOut" : "clockIn");
});

els.mealToggle.addEventListener("click", () => {
  addEvent(isActive(todayShift(), "meal") ? "mealOut" : "mealIn");
});

els.breakMinus.addEventListener("click", () => {
  todayShift().breakMinutes = Math.max(0, Number(todayShift().breakMinutes || 0) - 5);
  saveState();
  render();
});

els.breakPlus.addEventListener("click", () => {
  todayShift().breakMinutes = Number(todayShift().breakMinutes || 0) + 5;
  saveState();
  render();
});

els.saveBreak.addEventListener("click", () => {
  todayShift().breakSubmitted = true;
  saveState();
  render();
});

els.submitDay.addEventListener("click", () => {
  todayShift().submitted = true;
  saveState();
  render();
});

hydrateForm();
render();
setInterval(render, 30000);
