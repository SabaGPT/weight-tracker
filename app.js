const STORAGE_KEY = "weight-feedback-controller:v1";

const defaultState = {
  settings: {
    targetWeight: 55,
    firstMeal: "07:00",
    lastMeal: "19:00",
    strictMode: true
  },
  entries: []
};

const elements = {
  todayDate: document.querySelector("#todayDate"),
  weightForm: document.querySelector("#weightForm"),
  weightInput: document.querySelector("#weightInput"),
  adviceMode: document.querySelector("#adviceMode"),
  adviceSummary: document.querySelector("#adviceSummary"),
  adviceList: document.querySelector("#adviceList"),
  modeBadge: document.querySelector("#modeBadge"),
  deltaMetric: document.querySelector("#deltaMetric"),
  threeDayMetric: document.querySelector("#threeDayMetric"),
  targetMetric: document.querySelector("#targetMetric"),
  entryCount: document.querySelector("#entryCount"),
  chart: document.querySelector("#chart"),
  installButton: document.querySelector("#installButton"),
  installDialog: document.querySelector("#installDialog"),
  closeInstallButton: document.querySelector("#closeInstallButton"),
  settingsButton: document.querySelector("#settingsButton"),
  settingsDialog: document.querySelector("#settingsDialog"),
  settingsForm: document.querySelector("#settingsForm"),
  targetWeightInput: document.querySelector("#targetWeightInput"),
  firstMealInput: document.querySelector("#firstMealInput"),
  lastMealInput: document.querySelector("#lastMealInput"),
  strictModeInput: document.querySelector("#strictModeInput")
};

let state = loadState();
let deferredInstallPrompt = null;

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return structuredClone(defaultState);

  try {
    const parsed = JSON.parse(raw);
    return {
      settings: { ...defaultState.settings, ...parsed.settings },
      entries: Array.isArray(parsed.entries) ? parsed.entries : []
    };
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function todayKey() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDateLabel(date = new Date()) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "short"
  }).format(date);
}

function sortedEntries() {
  return [...state.entries].sort((a, b) => a.date.localeCompare(b.date));
}

function latestEntries(count) {
  return sortedEntries().slice(-count);
}

function average(entries) {
  if (!entries.length) return null;
  return entries.reduce((sum, entry) => sum + entry.weight, 0) / entries.length;
}

function formatKg(value, signed = false) {
  if (value === null || Number.isNaN(value)) return "--";
  const rounded = value.toFixed(1);
  return signed && value > 0 ? `+${rounded}kg` : `${rounded}kg`;
}

function upStreak(entries) {
  let streak = 0;
  for (let index = entries.length - 1; index > 0; index -= 1) {
    if (entries[index].weight > entries[index - 1].weight) streak += 1;
    else break;
  }
  return streak;
}

function downStreak(entries) {
  let streak = 0;
  for (let index = entries.length - 1; index > 0; index -= 1) {
    if (entries[index].weight < entries[index - 1].weight) streak += 1;
    else break;
  }
  return streak;
}

function buildAdvice() {
  const entries = sortedEntries();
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
  const delta = previous ? latest.weight - previous.weight : 0;
  const threeDay = average(latestEntries(3));
  const previousThreeDay = entries.length >= 4 ? average(entries.slice(-4, -1)) : null;
  const targetGap = latest.weight - state.settings.targetWeight;
  const risingThreeDay = previousThreeDay !== null && threeDay - previousThreeDay >= 0.1;
  const streakUp = upStreak(entries);
  const streakDown = downStreak(entries);

  if (streakDown >= 2 || delta <= -0.5) {
    return {
      mode: "恢复日",
      badge: "恢复",
      className: "recover",
      summary: "今天不要继续压太狠，避免晚上反弹性进食。",
      items: [
        `进食窗口保持在 ${state.settings.firstMeal}-${state.settings.lastMeal}。`,
        "蛋白质和蔬菜正常吃，可以少量主食。",
        "晚餐七八分饱，别为了继续掉秤而跳到过度饥饿。"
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
        "最后一餐尽量提前到 18:30 前结束。"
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
        "晚餐不吃主食，19:00 前结束进食。"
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
      "主食可以少量，但不要叠加米饭、面和甜饮。"
    ]
  };
}

function renderAdvice(advice) {
  elements.adviceMode.textContent = advice.mode;
  elements.modeBadge.textContent = advice.badge;
  elements.modeBadge.className = `mode-badge ${advice.className}`;
  elements.adviceSummary.textContent = advice.summary;
  elements.adviceList.innerHTML = advice.items.map((item) => `<li>${item}</li>`).join("");
}

function renderMetrics() {
  const entries = sortedEntries();
  const latest = entries.at(-1);
  const previous = entries.at(-2);

  if (!latest) {
    elements.deltaMetric.textContent = "--";
    elements.threeDayMetric.textContent = "--";
    elements.targetMetric.textContent = "--";
    elements.entryCount.textContent = "0 条记录";
    return;
  }

  const delta = previous ? latest.weight - previous.weight : null;
  const lastThree = latestEntries(3);
  const threeDelta = lastThree.length >= 2 ? lastThree.at(-1).weight - lastThree[0].weight : null;
  const targetGap = latest.weight - state.settings.targetWeight;

  elements.deltaMetric.textContent = delta === null ? "首条" : formatKg(delta, true);
  elements.threeDayMetric.textContent = threeDelta === null ? "不足" : trendLabel(threeDelta);
  elements.targetMetric.textContent = formatKg(targetGap, true);
  elements.entryCount.textContent = `${entries.length} 条记录`;
}

function trendLabel(delta) {
  if (delta >= 0.2) return "上升";
  if (delta <= -0.2) return "下降";
  return "持平";
}

function renderChart() {
  const entries = latestEntries(14);
  if (entries.length < 2) {
    elements.chart.innerHTML = '<div class="empty-chart">至少 2 条记录后显示趋势</div>';
    return;
  }

  const width = 700;
  const height = 220;
  const padding = 28;
  const weights = entries.map((entry) => entry.weight);
  weights.push(state.settings.targetWeight);
  const min = Math.min(...weights) - 0.3;
  const max = Math.max(...weights) + 0.3;
  const span = max - min || 1;
  const xStep = (width - padding * 2) / (entries.length - 1);

  const points = entries.map((entry, index) => {
    const x = padding + index * xStep;
    const y = height - padding - ((entry.weight - min) / span) * (height - padding * 2);
    return `${x},${y}`;
  });
  const targetY = height - padding - ((state.settings.targetWeight - min) / span) * (height - padding * 2);

  elements.chart.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" width="100%" height="100%" preserveAspectRatio="none">
      <line x1="${padding}" y1="${targetY}" x2="${width - padding}" y2="${targetY}" stroke="#b35f00" stroke-width="2" stroke-dasharray="6 6"></line>
      <polyline points="${points.join(" ")}" fill="none" stroke="#126a5a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"></polyline>
      ${entries.map((entry, index) => {
        const [x, y] = points[index].split(",");
        return `<circle cx="${x}" cy="${y}" r="5" fill="#0a463b"><title>${entry.date}: ${entry.weight.toFixed(1)}kg</title></circle>`;
      }).join("")}
    </svg>
  `;
}

function render() {
  elements.todayDate.textContent = formatDateLabel();
  const todayEntry = state.entries.find((entry) => entry.date === todayKey());
  elements.weightInput.value = todayEntry ? todayEntry.weight.toFixed(1) : "";
  elements.targetWeightInput.value = state.settings.targetWeight;
  elements.firstMealInput.value = state.settings.firstMeal;
  elements.lastMealInput.value = state.settings.lastMeal;
  elements.strictModeInput.checked = state.settings.strictMode;
  renderAdvice(buildAdvice());
  renderMetrics();
  renderChart();
}

elements.weightForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const weight = Number(elements.weightInput.value);
  if (!Number.isFinite(weight)) return;

  const date = todayKey();
  const existing = state.entries.find((entry) => entry.date === date);
  if (existing) existing.weight = weight;
  else state.entries.push({ date, weight });

  saveState();
  render();
});

elements.settingsButton.addEventListener("click", () => {
  elements.settingsDialog.showModal();
});

elements.settingsForm.addEventListener("submit", (event) => {
  if (event.submitter?.value === "cancel") return;
  event.preventDefault();
  state.settings = {
    targetWeight: Number(elements.targetWeightInput.value),
    firstMeal: elements.firstMealInput.value,
    lastMeal: elements.lastMealInput.value,
    strictMode: elements.strictModeInput.checked
  };
  saveState();
  elements.settingsDialog.close();
  render();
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

render();
