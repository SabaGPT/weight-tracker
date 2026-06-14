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
  morningWeightInput: document.querySelector("#morningWeightInput"),
  eveningWeightInput: document.querySelector("#eveningWeightInput"),
  adviceMode: document.querySelector("#adviceMode"),
  adviceSummary: document.querySelector("#adviceSummary"),
  adviceList: document.querySelector("#adviceList"),
  modeBadge: document.querySelector("#modeBadge"),
  deltaMetric: document.querySelector("#deltaMetric"),
  overnightMetric: document.querySelector("#overnightMetric"),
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
  exportButton: document.querySelector("#exportButton"),
  importButton: document.querySelector("#importButton"),
  importDialog: document.querySelector("#importDialog"),
  importForm: document.querySelector("#importForm"),
  importFileInput: document.querySelector("#importFileInput"),
  importTextInput: document.querySelector("#importTextInput"),
  importMessage: document.querySelector("#importMessage"),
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
      entries: Array.isArray(parsed.entries) ? parsed.entries.map(normalizeEntry) : []
    };
  } catch {
    return structuredClone(defaultState);
  }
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
      if (entry.morningWeight != null) {
        points.push({
          date: entry.date,
          time: entry.morningTime,
          fallbackTime: "早晨",
          sortTime: entry.morningTime ?? "07:00",
          type: "早晨",
          weight: entry.morningWeight
        });
      }
      if (entry.eveningWeight != null) {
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
    version: 1,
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

  return {
    settings: parsed.settings && typeof parsed.settings === "object" ? parsed.settings : null,
    entries: entries.map(normalizeEntry)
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
    state.settings = { ...state.settings, ...payload.settings };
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
  if (value === null) {
    return "记录晚上体重后，明早会显示夜间回落。";
  }
  if (value >= 0.5) {
    return "夜间回落达到 0.5kg 左右，说明昨晚到今早有明显水分和消化重量下降。";
  }
  if (value >= 0.2) {
    return "夜间有小幅回落，继续观察 3-7 天更有意义。";
  }
  if (value >= 0) {
    return "夜间回落较小，可能和晚餐时间、盐分、饮水、睡眠有关。";
  }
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
  const targetGap = latest.morningWeight - state.settings.targetWeight;
  const risingThreeDay = previousThreeDay !== null && threeDay - previousThreeDay >= 0.1;
  const streakUp = upStreak(entries);
  const streakDown = downStreak(entries);
  const overnightDrop = latestOvernightDrop();

  if (streakDown >= 2 || delta <= -0.5) {
    return {
      mode: "恢复日",
      badge: "恢复",
      className: "recover",
      summary: "今天不要继续压太狠，避免晚上反弹性进食。",
      items: [
        `进食窗口保持在 ${state.settings.firstMeal}-${state.settings.lastMeal}。`,
        "蛋白质和蔬菜正常吃，可以少量主食。",
        overnightMessage(overnightDrop)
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
        overnightMessage(overnightDrop)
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
        overnightMessage(overnightDrop)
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
      "夜间回落只作为趋势观察，不等同于精确代谢检测。"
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
  const targetGap = latest.morningWeight - state.settings.targetWeight;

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

function renderChart() {
  const entries = latestMeasurementPoints(14);
  if (entries.length < 2) {
    elements.chart.innerHTML = '<div class="empty-chart">至少 2 个体重点后显示折线图</div>';
    return;
  }

  const width = 700;
  const height = 240;
  const padding = 36;
  const weights = entries.map((entry) => entry.weight);
  weights.push(state.settings.targetWeight);
  const min = Math.min(...weights) - 0.3;
  const max = Math.max(...weights) + 0.3;
  const span = max - min || 1;
  const xStep = (width - padding * 2) / (entries.length - 1);

  const points = entries.map((entry, index) => {
    const x = padding + index * xStep;
    const y = height - padding - ((entry.weight - min) / span) * (height - padding * 2);
    const labelY = y < 32 ? y + 22 : y - 12;
    return { ...entry, x, y, labelY };
  });
  const targetY = height - padding - ((state.settings.targetWeight - min) / span) * (height - padding * 2);
  const linePoints = points.map((point) => `${point.x},${point.y}`).join(" ");

  elements.chart.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" width="100%" height="100%" aria-label="最近体重变化折线图">
      <line x1="${padding}" y1="${targetY}" x2="${width - padding}" y2="${targetY}" stroke="#b35f00" stroke-width="2" stroke-dasharray="6 6"></line>
      <polyline points="${linePoints}" fill="none" stroke="#126a5a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"></polyline>
      ${points.map((point, index) => {
        const summary = `${point.date} ${measurementTimeLabel(point)} ${point.weight.toFixed(1)}kg`;
        return `
          <g>
            <circle class="chart-point" data-index="${index}" cx="${point.x}" cy="${point.y}" r="6" fill="#0a463b" tabindex="0" role="button" aria-label="${escapeHtml(summary)}"></circle>
            <text class="chart-label" x="${point.x}" y="${point.labelY}" text-anchor="middle">${point.weight.toFixed(1)}</text>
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
  elements.morningWeightInput.value = todayEntry?.morningWeight != null ? todayEntry.morningWeight.toFixed(1) : "";
  elements.eveningWeightInput.value = todayEntry?.eveningWeight != null ? todayEntry.eveningWeight.toFixed(1) : "";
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
