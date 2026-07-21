const storeKey = "tru-check-state";
const dayMs = 24 * 60 * 60 * 1000;
const paidBreakMinutes = 10;
const maxPaidBreaks = 3;
const mealMinimumMinutes = 30;
const setupFields = [
  "payRate",
  "state",
  "city",
  "job",
  "title",
  "frequency",
  "periodStartDay",
  "anchorDate",
  "scheduleStart",
  "scheduleEnd",
  "stateTaxRate",
  "federalTaxRate",
  "darkMode",
];

const els = {
  homeView: document.querySelector("#homeView"),
  shiftView: document.querySelector("#shiftView"),
  totalsView: document.querySelector("#totalsView"),
  scheduleView: document.querySelector("#scheduleView"),
  openShifts: document.querySelector("#openShifts"),
  openTotals: document.querySelector("#openTotals"),
  openSchedule: document.querySelector("#openSchedule"),
  homeButtons: document.querySelectorAll("[data-view='home']"),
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
  scheduleStart: document.querySelector("#scheduleStart"),
  scheduleEnd: document.querySelector("#scheduleEnd"),
  stateTaxRate: document.querySelector("#stateTaxRate"),
  federalTaxRate: document.querySelector("#federalTaxRate"),
  darkMode: document.querySelector("#darkMode"),
  todayDate: document.querySelector("#todayDate"),
  clockToggle: document.querySelector("#clockToggle"),
  mealToggle: document.querySelector("#mealToggle"),
  breakMinus: document.querySelector("#breakMinus"),
  breakPlus: document.querySelector("#breakPlus"),
  paidBreaks: document.querySelector("#paidBreaks"),
  dayHours: document.querySelector("#dayHours"),
  dayPay: document.querySelector("#dayPay"),
  timeline: document.querySelector("#timeline"),
  periodRange: document.querySelector("#periodRange"),
  dailyHoursTotal: document.querySelector("#dailyHoursTotal"),
  periodHours: document.querySelector("#periodHours"),
  allHoursTotal: document.querySelector("#allHoursTotal"),
  dailyNetTotal: document.querySelector("#dailyNetTotal"),
  netPay: document.querySelector("#netPay"),
  allNetTotal: document.querySelector("#allNetTotal"),
  periodStateTax: document.querySelector("#periodStateTax"),
  periodFederalTax: document.querySelector("#periodFederalTax"),
  allStateTax: document.querySelector("#allStateTax"),
  allFederalTax: document.querySelector("#allFederalTax"),
  checkForm: document.querySelector("#checkForm"),
  actualNet: document.querySelector("#actualNet"),
  payDifference: document.querySelector("#payDifference"),
  payDifferenceLabel: document.querySelector("#payDifferenceLabel"),
  estimateTotal: document.querySelector("#estimateTotal"),
  shiftEntryList: document.querySelector("#shiftEntryList"),
  historySummary: document.querySelector("#historySummary"),
  manualShiftForm: document.querySelector("#manualShiftForm"),
  manualDate: document.querySelector("#manualDate"),
  manualClockIn: document.querySelector("#manualClockIn"),
  manualClockOut: document.querySelector("#manualClockOut"),
  manualMealStart: document.querySelector("#manualMealStart"),
  manualMealEnd: document.querySelector("#manualMealEnd"),
  manualPaidBreaks: document.querySelector("#manualPaidBreaks"),
  manualBonus: document.querySelector("#manualBonus"),
  manualBonusValue: document.querySelector("#manualBonusValue"),
  manualSaveShift: document.querySelector("#manualSaveShift"),
  historyList: document.querySelector("#historyList"),
  wrapShift: document.querySelector("#wrapShift"),
  scheduleMonthLabel: document.querySelector("#scheduleMonthLabel"),
  calendarTitle: document.querySelector("#calendarTitle"),
  calendarGrid: document.querySelector("#calendarGrid"),
  scheduleDetail: document.querySelector("#scheduleDetail"),
  prevMonth: document.querySelector("#prevMonth"),
  nextMonth: document.querySelector("#nextMonth"),
  deleteDialog: document.querySelector("#deleteDialog"),
  deleteDialogText: document.querySelector("#deleteDialogText"),
  cancelDeleteEntry: document.querySelector("#cancelDeleteEntry"),
  confirmDeleteEntry: document.querySelector("#confirmDeleteEntry"),
};

const state = loadState();
let currentView = "home";
let scheduleMonth = localDate(dateKey(new Date()));
scheduleMonth = new Date(scheduleMonth.getFullYear(), scheduleMonth.getMonth(), 1);
let selectedScheduleDate = dateKey(new Date());
let resetShiftScreenDate = null;
let editingShiftEntry = null;
let pendingDeleteEntry = null;

function defaultState() {
  const today = dateKey(new Date());
  return {
    setup: {
      payRate: "",
      state: "CA",
      city: "San Jose",
      job: "",
      title: "",
      frequency: "weekly",
      periodStartDay: "1",
      anchorDate: today,
      scheduleStart: "09:00",
      scheduleEnd: "17:00",
      stateTaxRate: "6",
      federalTaxRate: "12",
      darkMode: false,
    },
    shifts: {},
    checks: {},
    schedules: {},
    pendingWrapDate: null,
    setupOpen: false,
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function normalizeMealMinutes(value) {
  const minutes = Number(value || 0);
  return Number.isFinite(minutes) ? Math.max(0, minutes) : 0;
}

function minutesBetweenTimeValues(startValue, endValue) {
  const start = timeToMinutes(startValue);
  const end = timeToMinutes(endValue);
  if (start === null || end === null) return 0;
  return end >= start ? end - start : end + 24 * 60 - start;
}

function manualMealMinutes(manual = {}) {
  if (manual.mealStart && manual.mealEnd) {
    return normalizeMealMinutes(minutesBetweenTimeValues(manual.mealStart, manual.mealEnd));
  }
  return normalizeMealMinutes(manual.mealMinutes);
}

function normalizePaidBreaks(shift) {
  if (shift.paidBreaks !== undefined) return clamp(Number(shift.paidBreaks || 0), 0, maxPaidBreaks);
  return clamp(Math.round(Number(shift.breakMinutes || 0) / paidBreakMinutes), 0, maxPaidBreaks);
}

function normalizeShiftBlock(shift = {}) {
  const block = {
    events: Array.isArray(shift.events) ? shift.events : [],
    manual: shift.manual || null,
    paidBreaks: normalizePaidBreaks(shift),
    submitted: Boolean(shift.submitted),
    wrappedAt: shift.wrappedAt || null,
    autoWrapped: Boolean(shift.autoWrapped),
  };

  if (block.manual) {
    block.manual = {
      clockIn: block.manual.clockIn || "",
      clockOut: block.manual.clockOut || "",
      mealStart: block.manual.mealStart || "",
      mealEnd: block.manual.mealEnd || "",
      mealMinutes: normalizeMealMinutes(block.manual.mealMinutes),
    };
  }

  return block;
}

function normalizeShift(shift = {}) {
  const normalized = {
    ...normalizeShiftBlock(shift),
    records: Array.isArray(shift.records) ? shift.records.map((record) => normalizeShiftBlock(record)) : [],
  };

  return normalized;
}

function emptyShift() {
  return normalizeShift();
}

function loadState() {
  const base = defaultState();

  try {
    const saved = JSON.parse(localStorage.getItem(storeKey)) || {};
    const setup = { ...base.setup };
    const savedSetup = saved.setup || {};

    setupFields.forEach((key) => {
      if (savedSetup[key] !== undefined) setup[key] = savedSetup[key];
    });

    if (savedSetup.taxRate !== undefined && savedSetup.stateTaxRate === undefined && savedSetup.federalTaxRate === undefined) {
      setup.stateTaxRate = "";
      setup.federalTaxRate = savedSetup.taxRate;
    }

    const shifts = {};
    Object.entries(saved.shifts || {}).forEach(([key, shift]) => {
      shifts[key] = normalizeShift(shift);
    });

    return {
      setup,
      shifts,
      checks: saved.checks || {},
      schedules: saved.schedules || {},
      pendingWrapDate: saved.pendingWrapDate || null,
      setupOpen: Boolean(saved.setupOpen),
    };
  } catch {
    return base;
  }
}

function saveState() {
  localStorage.setItem(storeKey, JSON.stringify(state));
}

function applyTheme() {
  const dark = Boolean(state.setup.darkMode);
  document.documentElement.classList.toggle("is-dark", dark);
  document.body.classList.toggle("is-dark", dark);
  document.querySelector("meta[name='theme-color']")?.setAttribute("content", dark ? "#0d0a22" : "#e9e4ff");
}

function dateKey(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

function localDate(key) {
  return new Date(`${key}T00:00:00`);
}

function shiftFor(key) {
  state.shifts[key] = normalizeShift(state.shifts[key]);
  return state.shifts[key];
}

function existingShiftFor(key) {
  return state.shifts[key] ? normalizeShift(state.shifts[key]) : null;
}

function todayShift() {
  return shiftFor(dateKey(new Date()));
}

function visibleTodayShift(key) {
  const shift = shiftFor(key);
  return resetShiftScreenDate === key && !hasCurrentShiftActivity(shift) ? emptyShift() : shift;
}

function hasCurrentShiftActivity(shift) {
  const normalized = normalizeShift(shift);
  return Boolean(
    normalized.manual ||
      normalized.events.length ||
      normalized.paidBreaks ||
      normalized.submitted ||
      normalized.wrappedAt ||
      normalized.autoWrapped
  );
}

function minutesBetween(startIso, endIso) {
  return Math.max(0, (new Date(endIso) - new Date(startIso)) / 60000);
}

function timeToMinutes(value) {
  const [hoursValue, minutesValue] = String(value || "").split(":").map(Number);
  if (!Number.isFinite(hoursValue) || !Number.isFinite(minutesValue)) return null;
  return hoursValue * 60 + minutesValue;
}

function eventPairsMinutes(events, startType, endType, now = new Date(), minCompletedMinutes = 0) {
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

function shiftBlockMinutes(block, now = new Date()) {
  if (block.manual) {
    const start = timeToMinutes(block.manual.clockIn);
    const end = timeToMinutes(block.manual.clockOut);
    if (start === null || end === null) return 0;

    const clocked = end >= start ? end - start : end + 24 * 60 - start;
    return Math.max(0, clocked - manualMealMinutes(block.manual));
  }

  const clocked = eventPairsMinutes(block.events, "clockIn", "clockOut", now);
  const meal = eventPairsMinutes(block.events, "mealIn", "mealOut", now);
  return Math.max(0, clocked - meal);
}

function bonusMinutesForBlock(block, now = new Date()) {
  return shiftBlockMinutes(block, now) >= 6 * 60 && Number(block.paidBreaks || 0) === 1 ? 60 : 0;
}

function totalMinutes(shift, now = new Date()) {
  const normalized = normalizeShift(shift);
  const completedMinutes = normalized.records.reduce((sum, record) => sum + shiftBlockMinutes(record, now), 0);
  return completedMinutes + (normalized.submitted ? 0 : shiftBlockMinutes(normalized, now));
}

function bonusMinutes(shift, now = new Date()) {
  const normalized = normalizeShift(shift);
  const completedBonus = normalized.records.reduce((sum, record) => sum + bonusMinutesForBlock(record, now), 0);
  return completedBonus + (normalized.submitted ? 0 : bonusMinutesForBlock(normalized, now));
}

function paidMinutes(shift, now = new Date()) {
  return totalMinutes(shift, now) + bonusMinutes(shift, now);
}

function currentShiftMinutes(shift, now = new Date()) {
  return shiftBlockMinutes(normalizeShift(shift), now);
}

function currentPaidMinutes(shift, now = new Date()) {
  const normalized = normalizeShift(shift);
  return shiftBlockMinutes(normalized, now) + bonusMinutesForBlock(normalized, now);
}

function isActive(shift, type) {
  if (shift.manual) return false;
  const last = [...shift.events].reverse().find((event) => event.type === `${type}In` || event.type === `${type}Out`);
  return last?.type === `${type}In`;
}

function activeStartFor(shift, type) {
  if (!isActive(shift, type)) return null;
  return [...shift.events].reverse().find((event) => event.type === `${type}In`)?.at || null;
}

function mealSecondsRemaining(shift, now = new Date()) {
  const mealStart = activeStartFor(shift, "meal");
  if (!mealStart) return 0;
  const elapsedSeconds = Math.floor((now - new Date(mealStart)) / 1000);
  return Math.max(0, mealMinimumMinutes * 60 - elapsedSeconds);
}

function formatCountdown(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function pushEvent(shift, type, atIso = new Date().toISOString()) {
  shift.manual = null;
  shift.submitted = false;
  shift.wrappedAt = null;
  shift.autoWrapped = false;
  shift.events.push({ type, at: atIso });
}

function clearCurrentShift(shift) {
  shift.events = [];
  shift.manual = null;
  shift.paidBreaks = 0;
  shift.submitted = false;
  shift.wrappedAt = null;
  shift.autoWrapped = false;
}

function archiveCurrentShift(shift, wrappedAt = new Date().toISOString(), autoWrapped = false) {
  if (!hasCurrentShiftActivity(shift)) return false;

  if (!shift.manual) {
    if (isActive(shift, "meal")) shift.events.push({ type: "mealOut", at: wrappedAt });
    if (isActive(shift, "clock")) shift.events.push({ type: "clockOut", at: wrappedAt });
  }

  const record = normalizeShiftBlock({
    events: shift.events,
    manual: shift.manual,
    paidBreaks: shift.paidBreaks,
    submitted: true,
    wrappedAt,
    autoWrapped,
  });

  shift.records = Array.isArray(shift.records) ? shift.records : [];
  shift.records.push(record);
  clearCurrentShift(shift);
  return true;
}

function addEvent(type) {
  const shift = todayShift();
  pushEvent(shift, type);
  saveState();
  render();
}

function finalizeShift(key, atIso = new Date().toISOString(), autoWrapped = false) {
  const shift = shiftFor(key);
  archiveCurrentShift(shift, atIso, autoWrapped);
}

function finalizePastShifts(now = new Date()) {
  const today = dateKey(now);
  let changed = false;

  Object.keys(state.shifts).forEach((key) => {
    if (key >= today) return;

    const shift = shiftFor(key);
    if (shift.submitted) return;

    const midnight = new Date(localDate(key).getTime() + dayMs).toISOString();
    finalizeShift(key, midnight, true);
    changed = true;
  });

  if (changed) saveState();
}

function money(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value || 0);
}

function signedMoney(value) {
  const prefix = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${prefix}${money(Math.abs(value))}`;
}

function hours(minutes) {
  return (minutes / 60).toFixed(2);
}

function entryHours(minutes) {
  return (minutes / 60).toFixed(2);
}

function formatTime(iso) {
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

function formatTimeValue(value) {
  const minutes = timeToMinutes(value);
  if (minutes === null) return "--";
  const date = new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60);
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(date);
}

function isTimeWithinWindow(value, open, close) {
  const target = timeToMinutes(value);
  const start = timeToMinutes(open);
  const end = timeToMinutes(close);
  if (target === null || start === null || end === null || start === end) return true;
  return start < end ? target >= start && target <= end : target >= start || target <= end;
}

function validateScheduleWindow(startInput, endInput) {
  const open = state.setup.scheduleStart;
  const close = state.setup.scheduleEnd;
  const startValid = isTimeWithinWindow(startInput.value, open, close);
  const endValid = isTimeWithinWindow(endInput.value, open, close);
  const message = open && close ? `Choose a time between ${formatTimeValue(open)} and ${formatTimeValue(close)}.` : "";
  startInput.setCustomValidity(startValid ? "" : message);
  endInput.setCustomValidity(endValid ? "" : message);
  return startValid && endValid;
}

function isoToTimeInput(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  const hoursValue = String(date.getHours()).padStart(2, "0");
  const minutesValue = String(date.getMinutes()).padStart(2, "0");
  return `${hoursValue}:${minutesValue}`;
}

function formatDate(key) {
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" }).format(localDate(key));
}

function formatShortDate(key) {
  return new Intl.DateTimeFormat("en-US", { month: "2-digit", day: "2-digit", year: "2-digit" }).format(localDate(key));
}

function formatRange(start, end) {
  const opts = { month: "short", day: "numeric" };
  return `${new Intl.DateTimeFormat("en-US", opts).format(start)} - ${new Intl.DateTimeFormat("en-US", opts).format(end)}`;
}

function shiftTimeParts(record) {
  if (record.manual) {
    return {
      clockIn: record.manual.clockIn || "",
      mealStart: record.manual.mealStart || "",
      mealEnd: record.manual.mealEnd || "",
      clockOut: record.manual.clockOut || "",
    };
  }

  const clockIn = record.events.find((event) => event.type === "clockIn");
  const clockOut = [...record.events].reverse().find((event) => event.type === "clockOut");
  const mealIn = record.events.find((event) => event.type === "mealIn");
  const mealOut = [...record.events].reverse().find((event) => event.type === "mealOut");

  return {
    clockIn: isoToTimeInput(clockIn?.at),
    mealStart: isoToTimeInput(mealIn?.at),
    mealEnd: isoToTimeInput(mealOut?.at),
    clockOut: isoToTimeInput(clockOut?.at),
  };
}

function formatEntryTime(value) {
  return value ? formatTimeValue(value) : "--";
}

function completedShiftEntries(period) {
  return Object.entries(state.shifts)
    .flatMap(([key, shift]) => {
      const normalized = normalizeShift(shift);
      return normalized.records.map((record, index) => ({ key, index, record }));
    })
    .filter(({ key, record }) => {
      const date = localDate(key);
      return date >= period.start && date <= period.end && shiftBlockMinutes(record) > 0;
    })
    .sort((a, b) => {
      if (a.key !== b.key) return b.key.localeCompare(a.key);
      return b.index - a.index;
    });
}

function deleteShiftEntry(key, index) {
  const shift = shiftFor(key);
  shift.records.splice(index, 1);
  if (!shift.records.length && !hasCurrentShiftActivity(shift)) {
    delete state.shifts[key];
  }
  if (editingShiftEntry?.key === key) {
    editingShiftEntry = null;
  }
  pendingDeleteEntry = null;
  saveState();
  render();
}

function openDeleteDialog(key, index, label) {
  pendingDeleteEntry = { key, index, label };
  renderDeleteDialog();
}

function closeDeleteDialog() {
  pendingDeleteEntry = null;
  renderDeleteDialog();
}

function renderDeleteDialog() {
  els.deleteDialog.hidden = !pendingDeleteEntry;
  if (!pendingDeleteEntry) return;
  els.deleteDialogText.textContent = `${pendingDeleteEntry.label} will be removed from totals and calendar.`;
}

function periodFor(date) {
  const setup = state.setup;
  const length = setup.frequency === "biweekly" ? 14 : 7;
  let anchor = localDate(setup.anchorDate || dateKey(new Date()));
  const startDay = Number(setup.periodStartDay);

  while (anchor.getDay() !== startDay) {
    anchor = new Date(anchor.getTime() - dayMs);
  }

  const current = localDate(dateKey(date));
  const daysSinceAnchor = Math.floor((current - anchor) / dayMs);
  const periodsSinceAnchor = Math.floor(daysSinceAnchor / length);
  const start = new Date(anchor.getTime() + periodsSinceAnchor * length * dayMs);
  const end = new Date(start.getTime() + (length - 1) * dayMs);
  return { start, end, key: dateKey(start) };
}

function shiftsInPeriod(period) {
  return Object.entries(state.shifts)
    .map(([key, shift]) => [key, normalizeShift(shift)])
    .filter(([key, shift]) => {
      const date = localDate(key);
      return date >= period.start && date <= period.end && totalMinutes(shift) > 0;
    })
    .sort(([a], [b]) => b.localeCompare(a));
}

function periodMinutes(period) {
  return shiftsInPeriod(period).reduce((sum, [, shift]) => sum + totalMinutes(shift), 0);
}

function periodPaidMinutes(period) {
  return shiftsInPeriod(period).reduce((sum, [, shift]) => sum + paidMinutes(shift), 0);
}

function allShifts() {
  return Object.entries(state.shifts)
    .map(([key, shift]) => [key, normalizeShift(shift)])
    .filter(([, shift]) => totalMinutes(shift) > 0)
    .sort(([a], [b]) => b.localeCompare(a));
}

function allTimeMinutes() {
  return allShifts().reduce((sum, [, shift]) => sum + totalMinutes(shift), 0);
}

function allTimePaidMinutes() {
  return allShifts().reduce((sum, [, shift]) => sum + paidMinutes(shift), 0);
}

function earningsForMinutes(minutes, payRate, stateTaxRate, federalTaxRate) {
  const gross = (minutes / 60) * payRate;
  const stateTax = gross * (stateTaxRate / 100);
  const federalTax = gross * (federalTaxRate / 100);
  return {
    gross,
    stateTax,
    federalTax,
    net: Math.max(0, gross - stateTax - federalTax),
  };
}

function setView(view) {
  currentView = view;
  els.homeView.classList.toggle("is-hidden", view !== "home");
  els.shiftView.classList.toggle("is-hidden", view !== "shifts");
  els.totalsView.classList.toggle("is-hidden", view !== "totals");
  els.scheduleView.classList.toggle("is-hidden", view !== "schedule");
  els.settingsButton.hidden = view !== "home";
}

function hydrateForm() {
  setupFields.forEach((key) => {
    if (!els[key]) return;
    if (els[key].type === "checkbox") {
      els[key].checked = Boolean(state.setup[key]);
    } else {
      els[key].value = state.setup[key] || "";
    }
  });

  applyTheme();
  hydrateManualForm(dateKey(new Date()));
}

function hydrateManualForm(key) {
  const shift = shiftFor(key);
  const clockIn = shift.events.find((event) => event.type === "clockIn");
  const clockOut = [...shift.events].reverse().find((event) => event.type === "clockOut");
  const mealIn = shift.events.find((event) => event.type === "mealIn");
  const mealOut = [...shift.events].reverse().find((event) => event.type === "mealOut");

  els.manualDate.value = key;
  els.manualClockIn.value = shift.manual?.clockIn || isoToTimeInput(clockIn?.at);
  els.manualClockOut.value = shift.manual?.clockOut || isoToTimeInput(clockOut?.at);
  els.manualMealStart.value = shift.manual?.mealStart || isoToTimeInput(mealIn?.at);
  els.manualMealEnd.value = shift.manual?.mealEnd || isoToTimeInput(mealOut?.at);
  els.manualPaidBreaks.value = shift.paidBreaks || "";
  updateManualBonusFrame();
}

function clearManualForm(key) {
  els.manualDate.value = key;
  els.manualClockIn.value = "";
  els.manualClockOut.value = "";
  els.manualMealStart.value = "";
  els.manualMealEnd.value = "";
  els.manualPaidBreaks.value = "";
  updateManualBonusFrame();
}

function manualFormBlock() {
  return normalizeShiftBlock({
    manual: {
      clockIn: els.manualClockIn.value,
      clockOut: els.manualClockOut.value,
      mealStart: els.manualMealStart.value,
      mealEnd: els.manualMealEnd.value,
      mealMinutes: 0,
    },
    paidBreaks: clamp(Number(els.manualPaidBreaks.value || 0), 0, maxPaidBreaks),
  });
}

function updateManualBonusFrame() {
  const payRate = Number(state.setup.payRate || 0);
  const bonus = bonusMinutesForBlock(manualFormBlock());
  els.manualBonus.classList.toggle("is-hidden", bonus <= 0);
  els.manualBonusValue.textContent = `+1 hour - ${money(payRate)}`;
}

function saveManualShiftFromForm(wrappedAt = new Date().toISOString()) {
  const key = els.manualDate.value;
  const shift = shiftFor(key);
  const record = normalizeShiftBlock({
    manual: {
      clockIn: els.manualClockIn.value,
      clockOut: els.manualClockOut.value,
      mealStart: els.manualMealStart.value,
      mealEnd: els.manualMealEnd.value,
      mealMinutes: 0,
    },
    paidBreaks: clamp(Number(els.manualPaidBreaks.value || 0), 0, maxPaidBreaks),
    submitted: true,
    wrappedAt,
  });

  shift.records = Array.isArray(shift.records) ? shift.records : [];
  shift.records.push(record);

  if (manualRecordMatchesCurrentShift(shift, record)) {
    shift.submitted = true;
    shift.wrappedAt = null;
    shift.autoWrapped = false;
  }

  return key;
}

function manualRecordMatchesCurrentShift(shift, record) {
  if (!hasCurrentShiftActivity(shift)) return false;
  const currentParts = shiftTimeParts(shift);
  const recordParts = shiftTimeParts(record);
  return (
    currentParts.clockIn === recordParts.clockIn &&
    currentParts.clockOut === recordParts.clockOut &&
    currentParts.mealStart === recordParts.mealStart &&
    currentParts.mealEnd === recordParts.mealEnd &&
    Number(shift.paidBreaks || 0) === Number(record.paidBreaks || 0)
  );
}

function appendTimelineItem(labelText, valueText) {
  const item = document.createElement("li");
  const label = document.createElement("strong");
  const value = document.createElement("span");
  label.textContent = labelText;
  value.textContent = valueText;
  item.append(label, value);
  els.timeline.appendChild(item);
}

function renderTimeline(shift) {
  els.timeline.innerHTML = "";

  if (shift.submitted && shift.wrappedAt) {
    appendTimelineItem(shift.autoWrapped ? "Auto wrapped" : "That's a wrap", formatTime(shift.wrappedAt));
  }

  if (shift.paidBreaks > 0) {
    appendTimelineItem("Paid breaks", `${shift.paidBreaks} x ${paidBreakMinutes} min`);
  }

  if (shift.manual) {
    appendTimelineItem("Manual shift", `${shift.manual.clockIn} - ${shift.manual.clockOut}`);
    return;
  }

  [...shift.events].reverse().forEach((event) => {
    appendTimelineItem(
      {
        clockIn: "Clocked in",
        clockOut: "Clocked out",
        mealIn: "Meal started",
        mealOut: "Meal stopped",
      }[event.type],
      formatTime(event.at)
    );
  });
}

function shiftStatus(shift) {
  if (shift.records.length > 0 && !hasCurrentShiftActivity(shift)) return `${shift.records.length} wrapped`;
  if (shift.manual) return "Manual";
  if (shift.autoWrapped) return "Auto wrapped";
  if (shift.submitted) return "Wrapped";
  return "Live";
}

function renderHistory(period, payRate) {
  const rows = shiftsInPeriod(period);
  els.historySummary.textContent = `${rows.length} shift${rows.length === 1 ? "" : "s"} this period`;
  els.historyList.innerHTML = "";
}

function renderPaycheck(periodKey, expectedNet) {
  const check = state.checks[periodKey] || {};
  const actual = Number(check.actualNet || 0);

  if (document.activeElement !== els.actualNet) {
    els.actualNet.value = check.actualNet || "";
  }

  els.payDifference.parentElement.classList.remove("is-short", "is-over");

  if (!actual) {
    els.payDifference.textContent = "$0.00";
    els.payDifferenceLabel.textContent = "Add your actual take-home when paid.";
    return;
  }

  const difference = actual - expectedNet;
  els.payDifference.textContent = signedMoney(difference);

  if (difference < -0.01) {
    els.payDifference.parentElement.classList.add("is-short");
    els.payDifferenceLabel.textContent = "Actual take-home is below the estimate.";
  } else if (difference > 0.01) {
    els.payDifference.parentElement.classList.add("is-over");
    els.payDifferenceLabel.textContent = "Actual take-home is above the estimate.";
  } else {
    els.payDifferenceLabel.textContent = "Actual take-home matches the estimate.";
  }
}

function renderShiftEntries(period, payRate) {
  const entries = completedShiftEntries(period);
  els.shiftEntryList.innerHTML = "";

  if (!entries.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "No wrapped shifts in this pay period.";
    els.shiftEntryList.appendChild(empty);
    return;
  }

  entries.forEach(({ key, index, record }) => {
    const isEditing = editingShiftEntry?.key === key && editingShiftEntry?.index === index;
    const parts = shiftTimeParts(record);

    if (isEditing) {
      const form = document.createElement("form");
      form.className = "shift-entry-item is-editing";
      form.dataset.date = key;
      form.dataset.index = String(index);

      const date = document.createElement("strong");
      date.textContent = formatShortDate(key);
      form.appendChild(date);

      [
        ["Clock in", "clockIn"],
        ["Lunch start", "mealStart"],
        ["Lunch finish", "mealEnd"],
        ["Clock out", "clockOut"],
      ].forEach(([labelText, name]) => {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "time";
        input.name = name;
        input.value = parts[name];
        if (name === "clockIn" || name === "clockOut") input.required = true;
        label.append(labelText, input);
        form.appendChild(label);
      });

      const save = document.createElement("button");
      save.className = "primary-button";
      save.type = "submit";
      save.textContent = "Save";
      form.appendChild(save);

      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const shift = shiftFor(key);
        const target = shift.records[index];
        if (!target) return;
        const formData = new FormData(form);
        target.manual = {
          clockIn: formData.get("clockIn"),
          clockOut: formData.get("clockOut"),
          mealStart: formData.get("mealStart"),
          mealEnd: formData.get("mealEnd"),
          mealMinutes: 0,
        };
        target.events = [];
        target.submitted = true;
        editingShiftEntry = null;
        saveState();
        render();
      });

      els.shiftEntryList.appendChild(form);
      return;
    }

    const row = document.createElement("div");
    row.className = "shift-entry-item";

    const text = document.createElement("span");
    const bonus = bonusMinutesForBlock(record);
    const bonusText = bonus > 0 ? ` - Bonus pay; +1 hour - ${money(payRate)}` : "";
    text.textContent = `${formatShortDate(key)} - ${formatEntryTime(parts.clockIn)} - ${formatEntryTime(parts.mealStart)} - ${formatEntryTime(parts.mealEnd)} - ${formatEntryTime(parts.clockOut)} - Break count ${record.paidBreaks || 0} ; Total ${entryHours(shiftBlockMinutes(record))}${bonusText}`;

    const remove = document.createElement("button");
    remove.className = "entry-delete-button";
    remove.type = "button";
    remove.textContent = "Del";
    remove.setAttribute("aria-label", `Delete shift entry for ${formatShortDate(key)}`);
    remove.addEventListener("click", () => {
      openDeleteDialog(key, index, text.textContent);
    });

    const edit = document.createElement("button");
    edit.className = "entry-edit-button";
    edit.type = "button";
    edit.textContent = "Edit";
    edit.setAttribute("aria-label", `Edit shift entry for ${formatShortDate(key)}`);
    edit.addEventListener("click", () => {
      editingShiftEntry = { key, index };
      render();
    });

    row.append(text, remove, edit);
    els.shiftEntryList.appendChild(row);
  });
}

function scheduleMinutes(schedule) {
  if (!schedule) return 0;
  const start = timeToMinutes(schedule.start);
  const end = timeToMinutes(schedule.end);
  if (start === null || end === null) return 0;
  return end >= start ? end - start : end + 24 * 60 - start;
}

function scheduledLabel(schedule) {
  if (!schedule) return "No schedule saved";
  return `${formatTimeValue(schedule.start)} - ${formatTimeValue(schedule.end)} (${hours(scheduleMinutes(schedule))} hrs)`;
}

function workedScheduleLabel(shift) {
  if (!shift || totalMinutes(shift) <= 0) return "Worked; -- ; 0.00 Hours";

  const normalized = normalizeShift(shift);
  const blocks = [...normalized.records];
  if (!normalized.submitted && hasCurrentShiftActivity(normalized)) blocks.push(normalized);

  const parts = blocks.map((block) => shiftTimeParts(block)).filter((part) => part.clockIn || part.clockOut);
  const clockIn = parts.find((part) => part.clockIn)?.clockIn || "";
  const clockOut = [...parts].reverse().find((part) => part.clockOut)?.clockOut || "";

  return `Worked; ${formatEntryTime(clockIn)} - ${formatEntryTime(clockOut)} ; ${hours(totalMinutes(normalized))} Hours`;
}

function renderScheduleDetail(key) {
  if (!key) {
    els.scheduleDetail.innerHTML = '<p class="empty-state">Pick a date to add a schedule.</p>';
    return;
  }

  const schedule = state.schedules[key];
  const shift = existingShiftFor(key);

  if (schedule) {
    els.scheduleMonthLabel.textContent = formatDate(key);
    els.scheduleDetail.innerHTML = "";

    const result = document.createElement("div");
    result.className = "schedule-result";

    const scheduledCard = document.createElement("article");
    const scheduledTitle = document.createElement("span");
    const scheduledValue = document.createElement("strong");
    scheduledTitle.textContent = "Scheduled shift";
    scheduledValue.textContent = scheduledLabel(schedule);
    scheduledCard.append(scheduledTitle, scheduledValue);

    const actualCard = document.createElement("article");
    const actualTitle = document.createElement("span");
    const actualValue = document.createElement("strong");
    actualTitle.textContent = "Worked";
    actualValue.textContent = workedScheduleLabel(shift);
    actualCard.append(actualTitle, actualValue);

    const actions = document.createElement("div");
    actions.className = "manual-actions";

    const edit = document.createElement("button");
    edit.className = "ghost-button schedule-action-button";
    edit.type = "button";
    edit.textContent = "Edit schedule";
    edit.addEventListener("click", () => renderScheduleForm(key, schedule));

    const remove = document.createElement("button");
    remove.className = "ghost-button danger schedule-action-button";
    remove.type = "button";
    remove.textContent = "Delete schedule";
    remove.addEventListener("click", () => {
      delete state.schedules[key];
      saveState();
      render();
      renderScheduleForm(key);
    });

    actions.append(edit, remove);
    result.append(scheduledCard, actualCard, actions);
    els.scheduleDetail.appendChild(result);
    return;
  }

  renderScheduleForm(key);
}

function renderScheduleForm(key, schedule = null) {
  els.scheduleMonthLabel.textContent = formatDate(key);
  els.scheduleDetail.innerHTML = "";

  const form = document.createElement("form");
  form.className = "schedule-form";

  const dateLabel = document.createElement("label");
  const dateInput = document.createElement("input");
  dateInput.id = "scheduleDate";
  dateInput.name = "scheduleDate";
  dateInput.type = "date";
  dateInput.value = key;
  dateInput.required = true;
  dateLabel.append("Date", dateInput);

  const timeGroup = document.createElement("fieldset");
  timeGroup.className = "schedule-time-window";
  const timeLegend = document.createElement("legend");
  timeLegend.textContent = "Scheduled shift";

  const startLabel = document.createElement("label");
  const startInput = document.createElement("input");
  startInput.id = "scheduleStartEntry";
  startInput.name = "scheduleStartEntry";
  startInput.type = "time";
  startInput.value = schedule?.start || state.setup.scheduleStart || "";
  startInput.required = true;
  startLabel.append("Start", startInput);

  const endLabel = document.createElement("label");
  const endInput = document.createElement("input");
  endInput.id = "scheduleEndEntry";
  endInput.name = "scheduleEndEntry";
  endInput.type = "time";
  endInput.value = schedule?.end || state.setup.scheduleEnd || "";
  endInput.required = true;
  endLabel.append("End", endInput);
  timeGroup.append(timeLegend, startLabel, endLabel);

  const open = state.setup.scheduleStart;
  const close = state.setup.scheduleEnd;
  if (timeToMinutes(open) !== null && timeToMinutes(close) !== null && timeToMinutes(open) < timeToMinutes(close)) {
    startInput.min = open;
    startInput.max = close;
    endInput.min = open;
    endInput.max = close;
  }

  [startInput, endInput].forEach((input) => {
    input.addEventListener("input", () => validateScheduleWindow(startInput, endInput));
  });

  const submit = document.createElement("button");
  submit.className = "primary-button";
  submit.type = "submit";
  submit.textContent = "Save schedule";

  form.append(dateLabel, timeGroup, submit);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!validateScheduleWindow(startInput, endInput)) {
      startInput.reportValidity();
      endInput.reportValidity();
      return;
    }
    const formData = new FormData(form);
    const nextKey = formData.get("scheduleDate");
    state.schedules[nextKey] = {
      start: formData.get("scheduleStartEntry"),
      end: formData.get("scheduleEndEntry"),
    };
    if (schedule && nextKey !== key) delete state.schedules[key];
    selectedScheduleDate = nextKey;
    const selectedDate = localDate(nextKey);
    scheduleMonth = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
    saveState();
    renderCalendar();
    renderScheduleDetail(nextKey);
  });

  els.scheduleDetail.appendChild(form);
}

function renderCalendar() {
  const year = scheduleMonth.getFullYear();
  const month = scheduleMonth.getMonth();
  const today = dateKey(new Date());
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  els.calendarTitle.textContent = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(scheduleMonth);
  els.calendarGrid.innerHTML = "";

  for (let blank = 0; blank < firstDay; blank += 1) {
    const spacer = document.createElement("span");
    spacer.className = "calendar-day is-empty";
    els.calendarGrid.appendChild(spacer);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const key = dateKey(new Date(year, month, day));
    const button = document.createElement("button");
    button.className = "calendar-day";
    button.type = "button";
    button.dataset.date = key;
    const dayNumber = document.createElement("span");
    dayNumber.textContent = day;
    button.appendChild(dayNumber);
    button.classList.toggle("is-today", key === today);
    button.classList.toggle("is-scheduled", Boolean(state.schedules[key]));
    button.classList.toggle("has-worked-shift", totalMinutes(existingShiftFor(key) || {}) > 0);
    button.classList.toggle("is-selected", key === selectedScheduleDate);
    button.addEventListener("click", () => {
      selectedScheduleDate = key;
      renderCalendar();
      renderScheduleDetail(key);
    });
    els.calendarGrid.appendChild(button);
  }
}

function render() {
  const now = new Date();
  finalizePastShifts(now);
  applyTheme();

  const todayKey = dateKey(now);
  const setupDone = Number(state.setup.payRate) > 0 && state.setup.state && state.setup.anchorDate;
  const shift = visibleTodayShift(todayKey);
  const dayTotalMinutes = currentShiftMinutes(shift, now);
  const dayPaidMinutes = currentPaidMinutes(shift, now);
  const todayTotalMinutes = totalMinutes(shiftFor(todayKey), now);
  const todayPaidMinutes = paidMinutes(shiftFor(todayKey), now);
  const payRate = Number(state.setup.payRate || 0);
  const stateTaxRate = Number(state.setup.stateTaxRate || 0);
  const federalTaxRate = Number(state.setup.federalTaxRate || 0);
  const period = periodFor(now);
  const periodTotalMinutes = periodMinutes(period);
  const periodTotalPaidMinutes = periodPaidMinutes(period);
  const allTotalMinutes = allTimeMinutes();
  const allTotalPaidMinutes = allTimePaidMinutes();
  const dayEarnings = earningsForMinutes(dayPaidMinutes, payRate, stateTaxRate, federalTaxRate);
  const todayEarnings = earningsForMinutes(todayPaidMinutes, payRate, stateTaxRate, federalTaxRate);
  const periodEarnings = earningsForMinutes(periodTotalPaidMinutes, payRate, stateTaxRate, federalTaxRate);
  const allEarnings = earningsForMinutes(allTotalPaidMinutes, payRate, stateTaxRate, federalTaxRate);

  els.setupPanel.classList.toggle("is-collapsed", setupDone && !state.setupOpen);
  els.todayDate.textContent = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" }).format(now);
  els.paidBreaks.value = shift.paidBreaks;
  els.paidBreaks.textContent = shift.paidBreaks;
  els.dayHours.textContent = hours(dayTotalMinutes);
  els.dayPay.textContent = money(dayEarnings.gross);
  els.periodRange.textContent = formatRange(period.start, period.end);
  els.dailyHoursTotal.textContent = hours(todayTotalMinutes);
  els.periodHours.textContent = hours(periodTotalMinutes);
  els.allHoursTotal.textContent = hours(allTotalMinutes);
  els.dailyNetTotal.textContent = money(todayEarnings.net);
  els.netPay.textContent = money(periodEarnings.net);
  els.allNetTotal.textContent = money(allEarnings.net);
  els.periodStateTax.textContent = money(periodEarnings.stateTax);
  els.periodFederalTax.textContent = money(periodEarnings.federalTax);
  els.allStateTax.textContent = money(allEarnings.stateTax);
  els.allFederalTax.textContent = money(allEarnings.federalTax);
  els.estimateTotal.textContent = money(periodEarnings.net);

  const clockedIn = isActive(shift, "clock");
  const onMeal = isActive(shift, "meal");
  const mealRemaining = mealSecondsRemaining(shift, now);
  els.clockToggle.querySelector("strong").textContent = clockedIn ? "Out" : "In";
  els.mealToggle.querySelector(".button-kicker").textContent = onMeal && mealRemaining > 0 ? "Meal timer" : "Meal";
  els.mealToggle.querySelector("strong").textContent = onMeal ? (mealRemaining > 0 ? formatCountdown(mealRemaining) : "End Meal") : "Start";
  els.mealToggle.disabled = (!clockedIn && !onMeal) || mealRemaining > 0;
  els.manualSaveShift.disabled = false;

  renderTimeline(shift);
  renderHistory(period, payRate);
  renderPaycheck(period.key, periodEarnings.net);
  renderShiftEntries(period, payRate);
  renderCalendar();
  if (currentView !== "schedule" || !els.scheduleDetail.contains(document.activeElement)) {
    renderScheduleDetail(selectedScheduleDate);
  }
  renderDeleteDialog();
  setView(currentView);
}

els.setupForm.addEventListener("submit", (event) => {
  event.preventDefault();
  setupFields.forEach((key) => {
    state.setup[key] = els[key].type === "checkbox" ? els[key].checked : els[key].value.trim();
  });
  state.setupOpen = false;
  saveState();
  render();
});

els.darkMode.addEventListener("change", () => {
  state.setup.darkMode = els.darkMode.checked;
  saveState();
  render();
});

els.openShifts.addEventListener("click", () => {
  setView("shifts");
});

els.openTotals.addEventListener("click", () => {
  setView("totals");
});

els.openSchedule.addEventListener("click", () => {
  setView("schedule");
});

els.homeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    setView("home");
  });
});

els.settingsButton.addEventListener("click", () => {
  state.setupOpen = els.setupPanel.classList.contains("is-collapsed");
  saveState();
  render();
});

els.clockToggle.addEventListener("click", () => {
  resetShiftScreenDate = null;
  const shift = todayShift();
  const now = new Date().toISOString();
  const wasClockedIn = isActive(shift, "clock");

  if (wasClockedIn) {
    if (isActive(shift, "meal")) pushEvent(shift, "mealOut", now);
    pushEvent(shift, "clockOut", now);
  } else {
    pushEvent(shift, "clockIn", now);
  }

  saveState();
  if (wasClockedIn) hydrateManualForm(dateKey(new Date()));
  render();
});

els.mealToggle.addEventListener("click", () => {
  resetShiftScreenDate = null;
  const shift = todayShift();

  if (isActive(shift, "meal")) {
    if (mealSecondsRemaining(shift) > 0) return;
    addEvent("mealOut");
  } else if (isActive(shift, "clock")) {
    addEvent("mealIn");
  }
});

els.breakMinus.addEventListener("click", () => {
  resetShiftScreenDate = null;
  const shift = todayShift();
  shift.paidBreaks = clamp(Number(shift.paidBreaks || 0) - 1, 0, maxPaidBreaks);
  saveState();
  render();
});

els.breakPlus.addEventListener("click", () => {
  resetShiftScreenDate = null;
  const shift = todayShift();
  shift.paidBreaks = clamp(Number(shift.paidBreaks || 0) + 1, 0, maxPaidBreaks);
  saveState();
  render();
});

els.wrapShift.addEventListener("click", () => {
  const todayKey = dateKey(new Date());
  clearCurrentShift(shiftFor(todayKey));
  state.pendingWrapDate = null;
  resetShiftScreenDate = todayKey;
  clearManualForm(todayKey);
  saveState();
  setView("home");
  render();
});

els.checkForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const period = periodFor(new Date());
  state.checks[period.key] = { actualNet: els.actualNet.value.trim() };
  saveState();
  render();
});

[
  els.manualClockIn,
  els.manualClockOut,
  els.manualMealStart,
  els.manualMealEnd,
  els.manualPaidBreaks,
].forEach((field) => {
  field.addEventListener("input", updateManualBonusFrame);
});

els.manualShiftForm.addEventListener("submit", (event) => {
  event.preventDefault();
  resetShiftScreenDate = null;
  const savedKey = saveManualShiftFromForm();
  clearManualForm(savedKey);
  saveState();
  render();
});

els.cancelDeleteEntry.addEventListener("click", closeDeleteDialog);

els.confirmDeleteEntry.addEventListener("click", () => {
  if (!pendingDeleteEntry) return;
  deleteShiftEntry(pendingDeleteEntry.key, pendingDeleteEntry.index);
});

els.prevMonth.addEventListener("click", () => {
  scheduleMonth = new Date(scheduleMonth.getFullYear(), scheduleMonth.getMonth() - 1, 1);
  render();
});

els.nextMonth.addEventListener("click", () => {
  scheduleMonth = new Date(scheduleMonth.getFullYear(), scheduleMonth.getMonth() + 1, 1);
  render();
});

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("./service-worker.js").catch(() => {});
}

hydrateForm();
render();
setInterval(render, 1000);
