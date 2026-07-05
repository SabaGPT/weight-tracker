const STORAGE_KEY = "weight-feedback-controller:v1";
const SCHEMA_VERSION = 2;

const defaultState = {
  schemaVersion: SCHEMA_VERSION,
  settings: {
    firstMeal: "07:00",
    lastMeal: "19:00",
    strictMode: true,
    goals: [
      {
        id: "phase-1",
        label: "第一阶段",
        targetWeight: 60.5,
        achievedAt: "2026-06-14",
        active: false
      },
      {
        id: "phase-2",
        label: "第二阶段",
        targetWeight: 55,
        achievedAt: "",
        active: true
      }
    ],
    cycle: {
      enabled: false,
      lastPeriodStart: "",
      cycleLength: 28,
      periodLength: 5
    },
    training: {
      age: 40,
      weeklySessions: 2,
      sessionMinutes: 60,
      template: "pilates_hiit",
      fixedWeekdays: [2, 5],
      pilatesMinutes: 40,
      hiitMinutes: 15
    }
  },
  entries: []
};

const elements = {
  todayDate: document.querySelector("#todayDate"),
  weightForm: document.querySelector("#weightForm"),
  morningWeightInput: document.querySelector("#morningWeightInput"),
  eveningWeightInput: document.querySelector("#eveningWeightInput"),
  adviceMode: document.querySelector("#adviceMode"),
  adviceSummary: document.querySelector("#adviceSummary"),
  adviceList: document.querySelector("#adviceList"),
  modeBadge: document.querySelector("#modeBadge"),
  cyclePanel: document.querySelector("#cyclePanel"),
  cyclePhase: document.querySelector("#cyclePhase"),
  cycleSummary: document.querySelector("#cycleSummary"),
  cycleList: document.querySelector("#cycleList"),
  deltaMetric: document.querySelector("#deltaMetric"),
  overnightMetric: document.querySelector("#overnightMetric"),
  threeDayMetric: document.querySelector("#threeDayMetric"),
  targetMetric: document.querySelector("#targetMetric"),
  entryCount: document.querySelector("#entryCount"),
  chartControls: document.querySelector("#chartControls"),
  chartWindowInput: document.querySelector("#chartWindowInput"),
  chartWindowLabel: document.querySelector("#chartWindowLabel"),
  chartRecentButton: document.querySelector("#chartRecentButton"),
  chartAllButton: document.querySelector("#chartAllButton"),
  chart: document.querySelector("#chart"),
  installButton: document.querySelector("#installButton"),
  installDialog: document.querySelector("#installDialog"),
  closeInstallButton: document.querySelector("#closeInstallButton"),
  settingsButton: document.querySelector("#settingsButton"),
  settingsDialog: document.querySelector("#settingsDialog"),
  settingsForm: document.querySelector("#settingsForm"),
  exportButton: document.querySelector("#exportButton"),
  importButton: document.querySelector("#importButton"),
  importDialog: document.querySelector("#importDialog"),
  importForm: document.querySelector("#importForm"),
  importFileInput: document.querySelector("#importFileInput"),
  importTextInput: document.querySelector("#importTextInput"),
  importMessage: document.querySelector("#importMessage"),
  phaseOneTargetInput: document.querySelector("#phaseOneTargetInput"),
  phaseOneDateInput: document.querySelector("#phaseOneDateInput"),
  phaseTwoTargetInput: document.querySelector("#phaseTwoTargetInput"),
  firstMealInput: document.querySelector("#firstMealInput"),
  lastMealInput: document.querySelector("#lastMealInput"),
  strictModeInput: document.querySelector("#strictModeInput"),
  cycleEnabledInput: document.querySelector("#cycleEnabledInput"),
  lastPeriodInput: document.querySelector("#lastPeriodInput"),
  cycleLengthInput: document.querySelector("#cycleLengthInput"),
  periodLengthInput: document.querySelector("#periodLengthInput"),
  ageInput: document.querySelector("#ageInput"),
  weeklySessionsInput: document.querySelector("#weeklySessionsInput"),
  sessionMinutesInput: document.querySelector("#sessionMinutesInput"),
  trainingTemplateInput: document.querySelector("#trainingTemplateInput"),
  fixedWeekdayInputs: document.querySelectorAll("[name='fixedWeekday']"),
  pilatesMinutesInput: document.querySelector("#pilatesMinutesInput"),
  hiitMinutesInput: document.querySelector("#hiitMinutesInput")
};

let state = loadState();
let deferredInstallPrompt = null;
let chartWindowSize = 14;
let chartShowsAll = false;

function structuredCopy(value) {
  return JSON.parse(JSON.stringify(value));
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return structuredCopy(defaultState);

  try {
    return migrateState(JSON.parse(raw));
  } catch {
    return structuredCopy(defaultState);
  }
}

function migrateState(parsed) {
  const baseSettings = parsed.settings && typeof parsed.settings === "object" ? parsed.settings : {};
  const entries = Array.isArray(parsed.entries) ? parsed.entries.map(normalizeEntry).filter((entry) => isDateKey(entry.date)) : [];
  const legacyTarget = toOptionalNumber(baseSettings.targetWeight);
  const latestMorning = entries.filter((entry) => entry.morningWeight !== null).at(-1);

  const goals = normalizeGoals(baseSettings.goals, legacyTarget, latestMorning);
  const settings = {
    ...structuredCopy(defaultState.settings),
    ...baseSettings,
    goals,
    cycle: normalizeCycle(baseSettings.cycle),
    training: normalizeTraining(baseSettings.training)
  };
  delete settings.targetWeight;

  return {
    schemaVersion: SCHEMA_VERSION,
    settings,
    entries
  };
}

function normalizeGoals(goals, legacyTarget, latestMorning) {
  if (Array.isArray(goals) && goals.length) {
    const normalized = goals.map((goal, index) => ({
      id: goal.id || `goal-${index + 1}`,
      label: goal.label || `目标 ${index + 1}`,
      targetWeight: toOptionalNumber(goal.targetWeight) ?? 55,
      achievedAt: goal.achievedAt || "",
      active: Boolean(goal.active)
    }));
    if (!normalized.some((goal) => goal.active)) normalized.at(-1).active = true;
    return normalized;
  }

  const firstTarget = latestMorning?.morningWeight ?? defaultState.settings.goals[0].targetWeight;
  const secondTarget = legacyTarget ?? defaultState.settings.goals[1].targetWeight;
  return [
    {
      id: "phase-1",
      label: "第一阶段",
      targetWeight: firstTarget,
      achievedAt: latestMorning?.date || "2026-06-14",
      active: false
    },
    {
      id: "phase-2",
      label: "第二阶段",
      targetWeight: secondTarget,
      achievedAt: "",
      active: true
    }
  ];
}

function normalizeCycle(cycle = {}) {
  return {
    enabled: Boolean(cycle.enabled),
    lastPeriodStart: isDateKey(cycle.lastPeriodStart) ? cycle.lastPeriodStart : "",
    cycleLength: clampNumber(toOptionalNumber(cycle.cycleLength), 21, 45, 28),
    periodLength: clampNumber(toOptionalNumber(cycle.periodLength), 2, 10, 5)
  };
}

function normalizeTraining(training = {}) {
  const fixedWeekdays = Array.isArray(training.fixedWeekdays)
    ? training.fixedWeekdays.map(Number).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
    : [2, 5];

  return {
    age: clampNumber(toOptionalNumber(training.age), 18, 80, 40),
    weeklySessions: clampNumber(toOptionalNumber(training.weeklySessions), 0, 7, 2),
    sessionMinutes: clampNumber(toOptionalNumber(training.sessionMinutes), 10, 180, 60),
    template: training.template || "pilates_hiit",
    fixedWeekdays,
    pilatesMinutes: clampNumber(toOptionalNumber(training.pilatesMinutes), 0, 120, 40),
    hiitMinutes: clampNumber(toOptionalNumber(training.hiitMinutes), 0, 60, 15)
  };
}

function normalizeEntry(entry) {
  return {
    date: entry.date,
    morningWeight: toOptionalNumber(entry.morningWeight ?? entry.weight),
    morningTime: entry.morningTime ?? null,
    eveningWeight: toOptionalNumber(entry.eveningWeight),
    eveningTime: entry.eveningTime ?? null
  };
}

function toOptionalNumber(value) {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function clampNumber(value, min, max, fallback) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(Math.max(value, min), max);
}

function saveState() {
  state.schemaVersion = SCHEMA_VERSION;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function todayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateFromKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function daysBetween(startKey, endKey) {
  const start = dateFromKey(startKey);
  const end = dateFromKey(endKey);
  return Math.floor((end - start) / 86400000);
}

function formatDateLabel(date = new Date()) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "short"
  }).format(date);
}

function currentTimeLabel() {
  const date = new Date();
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function sortedEntries() {
  return [...state.entries].sort((a, b) => a.date.localeCompare(b.date));
}

function morningEntries() {
  return sortedEntries().filter((entry) => Number.isFinite(entry.morningWeight));
}

function latestMorningEntries(count) {
  return morningEntries().slice(-count);
}

function measurementPoints() {
  return sortedEntries()
    .flatMap((entry) => {
      const points = [];
      if (entry.morningWeight !== null) {
        points.push({
          date: entry.date,
          time: entry.morningTime,
          fallbackTime: "早晨",
          sortTime: entry.morningTime ?? "07:00",
          type: "早晨",
          weight: entry.morningWeight
        });
      }
      if (entry.eveningWeight !== null) {
        points.push({
          date: entry.date,
          time: entry.eveningTime,
          fallbackTime: "晚上",
          sortTime: entry.eveningTime ?? "21:00",
          type: "晚上",
          weight: entry.eveningWeight
        });
      }
      return points;
    })
    .sort((a, b) => `${a.date} ${a.sortTime}`.localeCompare(`${b.date} ${b.sortTime}`));
}

function latestMeasurementPoints(count) {
  return measurementPoints().slice(-count);
}

function activeGoal() {
  return state.settings.goals.find((goal) => goal.active) ?? state.settings.goals.at(-1);
}

function historicalGoals() {
  return state.settings.goals.filter((goal) => !goal.active);
}

function measurementTimeLabel(point) {
  return point.time ?? `${point.fallbackTime}（未记录具体时间）`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function updateWeightWithTime(entry, weightKey, timeKey, weight, nowTime) {
  const previousWeight = entry[weightKey];
  entry[weightKey] = weight;

  if (weight === null) {
    entry[timeKey] = null;
    return;
  }

  if (previousWeight !== weight || !entry[timeKey]) {
    entry[timeKey] = nowTime;
  }
}

function isDateKey(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isTimeLabel(value) {
  return /^\d{2}:\d{2}$/.test(value);
}

function backupPayload() {
  return {
    app: "weight-feedback-controller",
    schemaVersion: SCHEMA_VERSION,
    version: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    settings: state.settings,
    entries: sortedEntries()
  };
}

function downloadBackup() {
  const date = todayKey();
  const content = JSON.stringify(backupPayload(), null, 2);
  const blob = new Blob([content], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `weight-tracker-backup-${date}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function parseBackupJson(text) {
  const parsed = JSON.parse(text);
  const entries = Array.isArray(parsed) ? parsed : parsed.entries;
  if (!Array.isArray(entries)) {
    throw new Error("JSON 里没有 entries 数组。");
  }
  const migrated = migrateState({ ...parsed, entries });
  return {
    settings: migrated.settings,
    entries: migrated.entries
  };
}

function parseHistoryText(text) {
  const entries = [];
  const lines = text.split(/\r?\n/);

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) return;
    if (/^date[\s,，\t]+/i.test(line)) return;

    const parts = line.split(/[\s,，\t]+/).filter(Boolean);
    const date = parts[0];
    const weight = toOptionalNumber(parts[1]);
    const time = parts[2] ?? "07:00";

    if (!isDateKey(date) || weight === null || !isTimeLabel(time)) {
      throw new Error(`第 ${index + 1} 行格式不对：${rawLine}`);
    }

    entries.push({
      date,
      morningWeight: weight,
      morningTime: time,
      eveningWeight: null,
      eveningTime: null
    });
  });

  if (!entries.length) {
    throw new Error("没有找到可导入的数据。");
  }

  return { settings: null, entries };
}

function mergeImportedEntries(importedEntries) {
  let added = 0;
  let updated = 0;

  importedEntries.forEach((entry) => {
    if (!isDateKey(entry.date)) return;
    const normalized = normalizeEntry(entry);
    const existing = state.entries.find((item) => item.date === normalized.date);

    if (existing) {
      if (normalized.morningWeight !== null) {
        existing.morningWeight = normalized.morningWeight;
        existing.morningTime = normalized.morningTime ?? existing.morningTime ?? "07:00";
      }
      if (normalized.eveningWeight !== null) {
        existing.eveningWeight = normalized.eveningWeight;
        existing.eveningTime = normalized.eveningTime ?? existing.eveningTime ?? "21:00";
      }
      updated += 1;
    } else {
      state.entries.push(normalized);
      added += 1;
    }
  });

  state.entries = sortedEntries();
  return { added, updated };
}

function importPayload(payload) {
  if (payload.settings) {
    state.settings = {
      ...state.settings,
      ...payload.settings,
      goals: normalizeGoals(payload.settings.goals, null, morningEntries().at(-1)),
      cycle: normalizeCycle(payload.settings.cycle),
      training: normalizeTraining(payload.settings.training)
    };
  }

  const result = mergeImportedEntries(payload.entries);
  saveState();
  render();
  return result;
}

function average(entries) {
  if (!entries.length) return null;
  return entries.reduce((sum, entry) => sum + entry.morningWeight, 0) / entries.length;
}

function formatKg(value, signed = false) {
  if (value === null || value === undefined || Number.isNaN(value)) return "--";
  const rounded = value.toFixed(1);
  return signed && value > 0 ? `+${rounded}kg` : `${rounded}kg`;
}

function upStreak(entries) {
  let streak = 0;
  for (let index = entries.length - 1; index > 0; index -= 1) {
    if (entries[index].morningWeight > entries[index - 1].morningWeight) streak += 1;
    else break;
  }
  return streak;
}

function downStreak(entries) {
  let streak = 0;
  for (let index = entries.length - 1; index > 0; index -= 1) {
    if (entries[index].morningWeight < entries[index - 1].morningWeight) streak += 1;
    else break;
  }
  return streak;
}

function previousEntryFor(date) {
  return sortedEntries().filter((entry) => entry.date < date).at(-1) ?? null;
}

function latestOvernightDrop() {
  const entries = sortedEntries();
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const current = entries[index];
    const previous = previousEntryFor(current.date);
    if (previous?.eveningWeight != null && current.morningWeight != null) {
      return previous.eveningWeight - current.morningWeight;
    }
  }
  return null;
}

function overnightLabel(value) {
  if (value === null) return "--";
  return value > 0 ? `-${value.toFixed(1)}kg` : `+${Math.abs(value).toFixed(1)}kg`;
}

function overnightMessage(value) {
  if (value === null) return "记录晚上体重后，明早会显示夜间回落。";
  if (value >= 0.5) return "夜间回落达到 0.5kg 左右，说明昨晚到今早有明显水分和消化重量下降。";
  if (value >= 0.2) return "夜间有小幅回落，继续观察 3-7 天更有意义。";
  if (value >= 0) return "夜间回落较小，可能和晚餐时间、盐分、饮水、睡眠有关。";
  return "早晨比前一晚更重，优先检查晚餐盐分、碳水、排便和称重条件。";
}

function buildAdvice() {
  const entries = morningEntries();
  if (!entries.length) {
    return {
      mode: "等待记录",
      badge: "未开始",
      className: "neutral",
      summary: "输入今天早晨体重后，这里会给出今天怎么吃。",
      items: []
    };
  }

  const latest = entries.at(-1);
  const previous = entries.at(-2);
  const delta = previous ? latest.morningWeight - previous.morningWeight : 0;
  const threeDay = average(latestMorningEntries(3));
  const previousThreeDay = entries.length >= 4 ? average(entries.slice(-4, -1)) : null;
  const targetGap = latest.morningWeight - activeGoal().targetWeight;
  const risingThreeDay = previousThreeDay !== null && threeDay - previousThreeDay >= 0.1;
  const streakUp = upStreak(entries);
  const streakDown = downStreak(entries);
  const overnightDrop = latestOvernightDrop();
  const cycle = cycleStatus();
  const cycleNote = cycle?.isPremenstrual
    ? "经前阶段体重上涨可能包含水分波动，先看 3-7 日趋势。"
    : overnightMessage(overnightDrop);

  if (streakDown >= 2 || delta <= -0.5) {
    return {
      mode: "恢复日",
      badge: "恢复",
      className: "recover",
      summary: "今天不要继续压太狠，避免晚上反弹性进食。",
      items: [
        `进食窗口保持在 ${state.settings.firstMeal}-${state.settings.lastMeal}。`,
        "蛋白质和蔬菜正常吃，可以少量主食。",
        cycleNote
      ]
    };
  }

  if (delta >= 0.4 || streakUp >= 2 || risingThreeDay || targetGap >= 0.5) {
    const strictDinner = state.settings.strictMode
      ? "晚餐只吃蛋白质和蔬菜，不吃米饭、面、米粉。"
      : "晚餐去掉主食，减少油盐和汤底。";
    return {
      mode: "纠偏日",
      badge: "纠偏",
      className: "correct",
      summary: "今天把变量收干净，优先处理晚餐和进食结束时间。",
      items: [
        "早餐正常，午餐高蛋白少量。",
        strictDinner,
        "不喝甜饮、不喝酒、不加餐，汤底少碰。",
        cycleNote
      ]
    };
  }

  if (delta >= 0.1 || targetGap > 0) {
    return {
      mode: "收紧日",
      badge: "收紧",
      className: "tighten",
      summary: "今天小幅收紧，不需要极端处理。",
      items: [
        "进食窗口控制在 8-9 小时内。",
        "午餐吃鸡胸肉、鸡蛋、鱼、豆腐这类蛋白质。",
        "晚餐不吃主食，19:00 前结束进食。",
        cycleNote
      ]
    };
  }

  return {
    mode: "正常日",
    badge: "正常",
    className: "normal",
    summary: "今天保持节奏，别因为体重稳定就放开晚餐。",
    items: [
      `进食窗口保持在 ${state.settings.firstMeal}-${state.settings.lastMeal}。`,
      "正常吃蛋白质和蔬菜，晚餐别吃撑。",
      "夜间回落和周期阶段只作趋势观察，不等同于精确代谢检测。"
    ]
  };
}

function cycleStatus(dateKey = todayKey()) {
  const { cycle } = state.settings;
  if (!cycle.enabled || !isDateKey(cycle.lastPeriodStart)) return null;

  const elapsed = daysBetween(cycle.lastPeriodStart, dateKey);
  if (elapsed < 0) return null;
  const day = (elapsed % cycle.cycleLength) + 1;
  const ovulationDay = Math.max(cycle.periodLength + 4, cycle.cycleLength - 14);
  const ovulationStart = Math.max(cycle.periodLength + 1, ovulationDay - 1);
  const ovulationEnd = Math.min(cycle.cycleLength, ovulationDay + 1);
  const premenstrualStart = Math.max(ovulationEnd + 1, cycle.cycleLength - 4);

  if (day <= cycle.periodLength) {
    return {
      day,
      phase: "月经期",
      isPremenstrual: false,
      nutrition: "保证蛋白质和铁，热量不要压得过低。",
      caution: "如有疼痛、疲劳或出血量大，降低训练强度。"
    };
  }
  if (day < ovulationStart) {
    return {
      day,
      phase: "卵泡期",
      isPremenstrual: false,
      nutrition: "可以稳定碳水和蛋白质，支持训练质量。",
      caution: "状态好时适合提高训练质量，但仍按睡眠和疲劳调整。"
    };
  }
  if (day <= ovulationEnd) {
    return {
      day,
      phase: "排卵窗口",
      isPremenstrual: false,
      nutrition: "训练日保证蛋白质，晚餐保持轻但不要过度饥饿。",
      caution: "状态好可做较强训练，注意热身和关节稳定。"
    };
  }
  if (day < premenstrualStart) {
    return {
      day,
      phase: "黄体前期",
      isPremenstrual: false,
      nutrition: "维持足够蛋白质和稳定碳水，减少晚间暴食概率。",
      caution: "以维持为主，不必追求突破。"
    };
  }
  return {
    day,
    phase: "黄体后期 / 经前期",
    isPremenstrual: true,
    nutrition: "控盐、足蛋白、晚餐轻，体重上涨先看趋势。",
    caution: "睡眠差、水肿或明显疲劳时，避免高强度硬扛。"
  };
}

function heartRateRange(level) {
  const maxHeartRate = 220 - state.settings.training.age;
  const ranges = {
    low: [0.5, 0.62],
    moderate: [0.6, 0.72],
    high: [0.7, 0.83]
  };
  const [low, high] = ranges[level] ?? ranges.moderate;
  return `${Math.round(maxHeartRate * low)}-${Math.round(maxHeartRate * high)} bpm`;
}

function trainingTemplateLabel() {
  if (state.settings.training.template === "strength_cardio") return "力量训练 + 有氧";
  if (state.settings.training.template === "cardio") return "有氧训练";
  if (state.settings.training.template === "light") return "轻活动";
  return "普拉提 + HIIT";
}

function todayWeekday() {
  return new Date().getDay();
}

function weekdayName(day) {
  return ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][day] ?? "";
}

function fixedTrainingLabel() {
  const days = state.settings.training.fixedWeekdays.map(weekdayName).filter(Boolean);
  return days.length ? days.join("、") : "未设置";
}

function isFixedTrainingDay() {
  return state.settings.training.fixedWeekdays.includes(todayWeekday());
}

function buildTrainingAdvice() {
  const cycle = cycleStatus();
  const strategy = buildAdvice();
  const minutes = state.settings.training.sessionMinutes;
  const pilatesMinutes = state.settings.training.pilatesMinutes;
  const hiitMinutes = state.settings.training.hiitMinutes;
  const fixedDay = isFixedTrainingDay();
  const fixedLabel = fixedTrainingLabel();
  const baseCycleText = cycle ? cycleDisplayLabel(cycle) : "未启用周期参考";
  const fallback = {
    title: fixedDay ? "固定普拉提日" : "非固定训练日",
    summary: `固定训练日：${fixedLabel}；身体节律只提示运动和周期，饮食以今日策略为准。`,
    cards: [
      {
        label: "运动",
        value: fixedDay
          ? `普拉提床器械 ${pilatesMinutes} 分钟 + HIIT ${hiitMinutes} 分钟`
          : "不安排普拉提大器械",
        detail: fixedDay
          ? `心率 ${heartRateRange("high")}；非固定日改快走 25-35 分钟。`
          : `快走 25-35 分钟，心率 ${heartRateRange("low")}；可加拉伸或自重核心 10 分钟。`
      },
      {
        label: "周期",
        value: baseCycleText,
        detail: "未设置周期时，按睡眠、疲劳、经痛和体感调整强度。"
      }
    ]
  };
  if (!cycle) return fallback;

  const plans = {
    "月经期": {
      level: "low",
      summary: "固定训练可保留，但 HIIT 降级。",
      items: [
        `普拉提床器械 30-40 分钟，HIIT 改低冲击有氧 0-10 分钟。`,
        `心率：${heartRateRange("low")}；RPE 4-5/10。`,
        "如果经痛、疲劳或出血量大，改散步和拉伸。"
      ]
    },
    "卵泡期": {
      level: "high",
      summary: "比较适合提高训练质量。",
      items: [
        `普拉提床器械 ${pilatesMinutes} 分钟，臀腿或腰腹可正常发力。`,
        `HIIT ${hiitMinutes} 分钟，心率 ${heartRateRange("high")}；RPE 7/10。`,
        "训练日保证蛋白质，主食是否增加服从今日体重策略。"
      ]
    },
    "排卵窗口": {
      level: "high",
      summary: "状态好时可做本周期较强训练。",
      items: [
        `普拉提床器械 ${pilatesMinutes} 分钟，HIIT 12-15 分钟。`,
        `心率：${heartRateRange("high")}；高强度段不要长时间顶到极限。`,
        "注意热身、核心稳定和膝踝落地控制。"
      ]
    },
    "黄体前期": {
      level: "moderate",
      summary: "维持训练，不追求突破。",
      items: [
        `普拉提床器械 ${pilatesMinutes} 分钟，HIIT 8-12 分钟。`,
        `心率：${heartRateRange("moderate")}；RPE 5-6/10。`,
        cycle.nutrition
      ]
    },
    "黄体后期 / 经前期": {
      level: "low",
      summary: "不硬扛高强度，重点稳住水肿和食欲。",
      items: [
        "普拉提 30-40 分钟，HIIT 0-8 分钟；可改坡走或椭圆机。",
        `心率：${heartRateRange("low")}；RPE 4-5/10。`,
        cycle.nutrition
      ]
    }
  };
  const plan = plans[cycle.phase] ?? fallback;

  return {
    title: fixedDay ? `固定普拉提日 · ${cycleDisplayLabel(cycle)}` : `非固定日 · ${cycleDisplayLabel(cycle)}`,
    summary: `运动按${cycle.phase}微调；饮食以今日策略的“${strategy.mode}”为准。`,
    cards: [
      {
        label: "运动",
        value: fixedDay ? plan.items[0] : "不安排普拉提大器械",
        detail: fixedDay
          ? plan.items[1]
          : `快走 25-35 分钟，心率 ${heartRateRange("low")}；可加拉伸或自重核心 10 分钟。`
      },
      {
        label: "周期",
        value: cycleDisplayLabel(cycle),
        detail: strategy.mode === "恢复日"
          ? `${cycle.caution} 但今天是恢复日，不加训练强度。`
          : cycle.caution
      }
    ]
  };
}

function cycleDisplayLabel(cycle) {
  return `周期第 ${cycle.day} 天 · ${cycle.phase}`;
}

function renderAdvice(advice) {
  elements.adviceMode.textContent = advice.mode;
  elements.modeBadge.textContent = advice.badge;
  elements.modeBadge.className = `mode-badge ${advice.className}`;
  elements.adviceSummary.textContent = advice.summary;
  elements.adviceList.innerHTML = advice.items.map((item) => `<li>${item}</li>`).join("");
}

function renderCycleTraining() {
  const advice = buildTrainingAdvice();
  elements.cyclePhase.textContent = advice.title;
  elements.cycleSummary.textContent = advice.summary;
  elements.cycleList.innerHTML = advice.cards.map((card) => `
    <div class="rhythm-card">
      <span>${escapeHtml(card.label)}</span>
      <strong>${escapeHtml(card.value)}</strong>
      <p>${escapeHtml(card.detail)}</p>
    </div>
  `).join("");
}

function renderMetrics() {
  const entries = morningEntries();
  const latest = entries.at(-1);
  const previous = entries.at(-2);
  const pointCount = measurementPoints().length;

  if (!latest) {
    elements.deltaMetric.textContent = "--";
    elements.overnightMetric.textContent = "--";
    elements.threeDayMetric.textContent = "--";
    elements.targetMetric.textContent = "--";
    elements.entryCount.textContent = `${pointCount} 个体重点`;
    return;
  }

  const delta = previous ? latest.morningWeight - previous.morningWeight : null;
  const lastThree = latestMorningEntries(3);
  const threeDelta = lastThree.length >= 2 ? lastThree.at(-1).morningWeight - lastThree[0].morningWeight : null;
  const targetGap = latest.morningWeight - activeGoal().targetWeight;

  elements.deltaMetric.textContent = delta === null ? "首条" : formatKg(delta, true);
  elements.overnightMetric.textContent = overnightLabel(latestOvernightDrop());
  elements.threeDayMetric.textContent = threeDelta === null ? "不足" : trendLabel(threeDelta);
  elements.targetMetric.textContent = formatKg(targetGap, true);
  elements.entryCount.textContent = `${pointCount} 个体重点`;
}

function trendLabel(delta) {
  if (delta >= 0.2) return "上升";
  if (delta <= -0.2) return "下降";
  return "持平";
}

function visibleChartPoints() {
  const points = measurementPoints();
  if (points.length <= 14) return points;
  const visibleCount = chartShowsAll
    ? points.length
    : clamp(Math.round(chartWindowSize), 2, points.length);
  return points.slice(-visibleCount);
}

function updateChartControls(totalPoints, visiblePoints) {
  if (!elements.chartControls) return;

  if (totalPoints < 2) {
    elements.chartControls.hidden = true;
    return;
  }

  const canZoom = totalPoints > 14;
  const shownPoints = canZoom ? visiblePoints : totalPoints;

  elements.chartControls.hidden = false;
  elements.chartWindowInput.min = String(Math.min(2, totalPoints));
  elements.chartWindowInput.max = String(totalPoints);
  elements.chartWindowInput.value = String(shownPoints);
  elements.chartWindowInput.disabled = !canZoom;
  elements.chartWindowLabel.textContent = !canZoom
    ? `已显示全部 ${totalPoints} 个点`
    : shownPoints === totalPoints
      ? `显示全部 ${totalPoints} 个点`
      : `显示最近 ${shownPoints}/${totalPoints} 个点`;
  elements.chartRecentButton.disabled = !canZoom || shownPoints === Math.min(14, totalPoints);
  elements.chartAllButton.disabled = !canZoom || shownPoints === totalPoints;
}

function renderChart() {
  const allPoints = measurementPoints();
  const entries = visibleChartPoints();
  updateChartControls(allPoints.length, entries.length);

  if (entries.length < 2) {
    elements.chart.innerHTML = '<div class="empty-chart">至少 2 个体重点后显示折线图</div>';
    return;
  }

  const width = 700;
  const height = 258;
  const padding = 38;
  const goals = state.settings.goals.filter((goal) => Number.isFinite(goal.targetWeight));
  const weights = [...entries.map((entry) => entry.weight), ...goals.map((goal) => goal.targetWeight)];
  const min = Math.min(...weights) - 0.3;
  const max = Math.max(...weights) + 0.3;
  const span = max - min || 1;
  const xStep = (width - padding * 2) / (entries.length - 1);
  const yForWeight = (weight) => height - padding - ((weight - min) / span) * (height - padding * 2);

  const labelStep = entries.length <= 18 ? 1 : Math.ceil(entries.length / 12);
  const points = entries.map((entry, index) => {
    const x = padding + index * xStep;
    const y = yForWeight(entry.weight);
    const labelY = y < 32 ? y + 22 : y - 12;
    return { ...entry, x, y, labelY };
  });
  const linePoints = points.map((point) => `${point.x},${point.y}`).join(" ");

  const goalLines = goals.map((goal, index) => {
    const y = yForWeight(goal.targetWeight);
    const className = goal.active ? "goal-line active-goal" : "goal-line history-goal";
    const label = `${goal.label} ${goal.targetWeight.toFixed(1)}kg`;
    const textY = y < 18 ? y + 16 : y - 7 - index * 2;
    return `
      <line class="${className}" x1="${padding}" y1="${y}" x2="${width - padding}" y2="${y}"></line>
      <text class="goal-label ${goal.active ? "active" : ""}" x="${width - padding}" y="${textY}" text-anchor="end">${escapeHtml(label)}</text>
    `;
  }).join("");

  elements.chart.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" width="100%" height="100%" aria-label="最近体重变化折线图">
      ${goalLines}
      <polyline points="${linePoints}" fill="none" stroke="#126a5a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"></polyline>
      ${points.map((point, index) => {
        const summary = `${point.date} ${measurementTimeLabel(point)} ${point.weight.toFixed(1)}kg`;
        return `
          <g>
            <circle class="chart-point" data-index="${index}" cx="${point.x}" cy="${point.y}" r="6" fill="#0a463b" tabindex="0" role="button" aria-label="${escapeHtml(summary)}"></circle>
            ${index % labelStep === 0 || index === points.length - 1
              ? `<text class="chart-label" x="${point.x}" y="${point.labelY}" text-anchor="middle">${point.weight.toFixed(1)}</text>`
              : ""}
          </g>
        `;
      }).join("")}
    </svg>
    <div class="chart-tooltip" hidden></div>
  `;

  const tooltip = elements.chart.querySelector(".chart-tooltip");
  const pointElements = elements.chart.querySelectorAll(".chart-point");

  function showTooltip(target) {
    const point = points[Number(target.dataset.index)];
    if (!point) return;

    tooltip.innerHTML = `
      <strong>${point.weight.toFixed(1)}kg</strong>
      <span>日期：${escapeHtml(point.date)}</span>
      <span>时间：${escapeHtml(measurementTimeLabel(point))}</span>
      <span>记录：${escapeHtml(point.type)}</span>
    `;
    tooltip.hidden = false;

    const chartRect = elements.chart.getBoundingClientRect();
    const left = clamp((point.x / width) * chartRect.width, 72, chartRect.width - 72);
    const top = clamp((point.y / height) * chartRect.height - tooltip.offsetHeight - 12, 8, chartRect.height - tooltip.offsetHeight - 8);
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  }

  pointElements.forEach((pointElement) => {
    pointElement.addEventListener("mouseenter", () => showTooltip(pointElement));
    pointElement.addEventListener("focus", () => showTooltip(pointElement));
    pointElement.addEventListener("click", () => showTooltip(pointElement));
    pointElement.addEventListener("mouseleave", () => {
      tooltip.hidden = true;
    });
    pointElement.addEventListener("blur", () => {
      tooltip.hidden = true;
    });
  });
}

function render() {
  elements.todayDate.textContent = formatDateLabel();
  const todayEntry = state.entries.find((entry) => entry.date === todayKey());
  const phaseOne = historicalGoals()[0] ?? state.settings.goals[0];
  const phaseTwo = activeGoal();

  elements.morningWeightInput.value = todayEntry?.morningWeight !== null && todayEntry?.morningWeight !== undefined ? todayEntry.morningWeight.toFixed(1) : "";
  elements.eveningWeightInput.value = todayEntry?.eveningWeight !== null && todayEntry?.eveningWeight !== undefined ? todayEntry.eveningWeight.toFixed(1) : "";
  elements.phaseOneTargetInput.value = phaseOne.targetWeight;
  elements.phaseOneDateInput.value = phaseOne.achievedAt;
  elements.phaseTwoTargetInput.value = phaseTwo.targetWeight;
  elements.firstMealInput.value = state.settings.firstMeal;
  elements.lastMealInput.value = state.settings.lastMeal;
  elements.strictModeInput.checked = state.settings.strictMode;
  elements.cycleEnabledInput.checked = state.settings.cycle.enabled;
  elements.lastPeriodInput.value = state.settings.cycle.lastPeriodStart;
  elements.cycleLengthInput.value = state.settings.cycle.cycleLength;
  elements.periodLengthInput.value = state.settings.cycle.periodLength;
  elements.ageInput.value = state.settings.training.age;
  elements.weeklySessionsInput.value = state.settings.training.weeklySessions;
  elements.sessionMinutesInput.value = state.settings.training.sessionMinutes;
  elements.trainingTemplateInput.value = state.settings.training.template;
  elements.fixedWeekdayInputs.forEach((input) => {
    input.checked = state.settings.training.fixedWeekdays.includes(Number(input.value));
  });
  elements.pilatesMinutesInput.value = state.settings.training.pilatesMinutes;
  elements.hiitMinutesInput.value = state.settings.training.hiitMinutes;

  renderAdvice(buildAdvice());
  renderCycleTraining();
  renderMetrics();
  renderChart();
}

elements.weightForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const morningWeight = toOptionalNumber(elements.morningWeightInput.value);
  const eveningWeight = toOptionalNumber(elements.eveningWeightInput.value);
  if (morningWeight === null && eveningWeight === null) return;

  const date = todayKey();
  const nowTime = currentTimeLabel();
  const existing = state.entries.find((entry) => entry.date === date);
  if (existing) {
    updateWeightWithTime(existing, "morningWeight", "morningTime", morningWeight, nowTime);
    updateWeightWithTime(existing, "eveningWeight", "eveningTime", eveningWeight, nowTime);
  } else {
    state.entries.push({
      date,
      morningWeight,
      morningTime: morningWeight === null ? null : nowTime,
      eveningWeight,
      eveningTime: eveningWeight === null ? null : nowTime
    });
  }

  saveState();
  render();
});

elements.settingsButton.addEventListener("click", () => {
  elements.settingsDialog.showModal();
});

elements.settingsForm.addEventListener("submit", (event) => {
  if (event.submitter?.value === "cancel") return;
  event.preventDefault();
  const phaseOne = historicalGoals()[0] ?? state.settings.goals[0];
  const phaseTwo = activeGoal();

  state.settings = {
    ...state.settings,
    firstMeal: elements.firstMealInput.value,
    lastMeal: elements.lastMealInput.value,
    strictMode: elements.strictModeInput.checked,
    goals: [
      {
        ...phaseOne,
        id: "phase-1",
        label: "第一阶段",
        targetWeight: Number(elements.phaseOneTargetInput.value),
        achievedAt: elements.phaseOneDateInput.value,
        active: false
      },
      {
        ...phaseTwo,
        id: "phase-2",
        label: "第二阶段",
        targetWeight: Number(elements.phaseTwoTargetInput.value),
        achievedAt: "",
        active: true
      }
    ],
    cycle: normalizeCycle({
      enabled: elements.cycleEnabledInput.checked,
      lastPeriodStart: elements.lastPeriodInput.value,
      cycleLength: elements.cycleLengthInput.value,
      periodLength: elements.periodLengthInput.value
    }),
    training: normalizeTraining({
      age: elements.ageInput.value,
      weeklySessions: elements.weeklySessionsInput.value,
      sessionMinutes: elements.sessionMinutesInput.value,
      template: elements.trainingTemplateInput.value,
      fixedWeekdays: [...elements.fixedWeekdayInputs].filter((input) => input.checked).map((input) => Number(input.value)),
      pilatesMinutes: elements.pilatesMinutesInput.value,
      hiitMinutes: elements.hiitMinutesInput.value
    })
  };
  saveState();
  elements.settingsDialog.close();
  render();
});

elements.exportButton.addEventListener("click", () => {
  downloadBackup();
});

elements.importButton.addEventListener("click", () => {
  elements.importFileInput.value = "";
  elements.importTextInput.value = "";
  elements.importMessage.textContent = "";
  if (elements.settingsDialog.open) {
    elements.settingsDialog.close();
  }
  elements.importDialog.showModal();
});

elements.importForm.addEventListener("submit", async (event) => {
  if (event.submitter?.value === "cancel") return;
  event.preventDefault();

  try {
    const file = elements.importFileInput.files[0];
    const text = file ? await file.text() : elements.importTextInput.value.trim();
    const payload = file || text.trim().startsWith("{") || text.trim().startsWith("[")
      ? parseBackupJson(text)
      : parseHistoryText(text);
    const result = importPayload(payload);

    elements.importMessage.textContent = `导入完成：新增 ${result.added} 条，更新 ${result.updated} 条。`;
    elements.importFileInput.value = "";
    elements.importTextInput.value = "";
  } catch (error) {
    elements.importMessage.textContent = error.message;
  }
});

elements.chartWindowInput.addEventListener("input", () => {
  const totalPoints = measurementPoints().length;
  chartWindowSize = Number(elements.chartWindowInput.value);
  chartShowsAll = chartWindowSize >= totalPoints;
  renderChart();
});

elements.chartRecentButton.addEventListener("click", () => {
  chartShowsAll = false;
  chartWindowSize = 14;
  renderChart();
});

elements.chartAllButton.addEventListener("click", () => {
  chartShowsAll = true;
  chartWindowSize = measurementPoints().length;
  renderChart();
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
});

elements.installButton.addEventListener("click", async () => {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    return;
  }

  elements.installDialog.showModal();
});

elements.closeInstallButton.addEventListener("click", () => {
  elements.installDialog.close();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

saveState();
render();
