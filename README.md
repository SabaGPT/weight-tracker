# Weight Feedback Controller

[中文](README.zh-CN.md) | English

A minimal weight-tracking PWA. Enter your morning weight as the main daily input, optionally add evening weight, and use the app to monitor morning trends plus overnight weight drop.

## Links

GitHub repository:

```text
https://github.com/SabaGPT/weight-tracker
```

GitHub Pages app:

```text
https://sabagpt.github.io/weight-tracker/
```

If GitHub Pages is not enabled yet, open the repository settings:

```text
Settings -> Pages -> Build and deployment -> Deploy from a branch
Branch: main
Folder: / (root)
```

## Install

iPhone:

1. Open `https://sabagpt.github.io/weight-tracker/` in Safari.
2. Tap the Share button.
3. Choose "Add to Home Screen".

Android:

1. Open `https://sabagpt.github.io/weight-tracker/` in Chrome.
2. Tap the menu button.
3. Choose "Install app" or "Add to Home screen".

Desktop:

1. Open `https://sabagpt.github.io/weight-tracker/` in Chrome or Edge.
2. Use the install button in the address bar.

## Features

- Morning weight as the primary daily record
- Optional evening weight
- Overnight drop: previous evening weight minus next morning weight
- Default target weight: 55 kg
- Automatic modes: normal day, tighten day, correction day, recovery day
- Shows change from yesterday morning, overnight drop, 3-day trend, and target gap
- Line chart for morning/evening measurement points, defaulting to the latest 14 for readability
- Chart zoom controls: keep a recent view, expand the visible window, or show all data points
- Weight value shown on each chart point
- Tap or hover a chart point to see date, time, and weight
- Keeps the completed first-stage target line while showing the active second-stage target
- Optional menstrual-cycle context for interpreting weight fluctuation
- Training guidance with duration, cardio/strength split, heart-rate range, and a Pilates + HIIT template
- Fixed training weekdays for equipment-based sessions; non-fixed days avoid large-equipment recommendations
- Rhythm panel is limited to movement and cycle interpretation; diet stays in the main daily strategy
- Cycle labels use "cycle day N" to mean days counted from the latest period start
- Export a JSON backup from the settings dialog
- Import a JSON backup or pasted historical morning weights
- Installable on mobile home screens
- Offline support

## Note

Overnight drop is a trend signal, not a precise metabolism test. Daily weight changes are affected by hydration, salt, carbohydrates, digestion, bowel movements, sleep, and menstrual cycle.

Cycle and training suggestions are conservative planning aids, not medical advice. The app uses cycle dates and training settings to adjust intensity suggestions, but symptoms, sleep, pain, and fatigue should override the template.

The daily strategy is the source of truth for eating guidance. The rhythm panel should not override it; it only explains cycle context and adjusts movement intensity. For example, "cycle day 9 · follicular phase" means the 9th day from the latest period start, not the 9th day inside the follicular phase.

## Data Migration

The app stores `schemaVersion: 2` data. Older browser data is migrated automatically:

- Existing weight entries are kept.
- Old `targetWeight` becomes the active second-stage goal.
- A completed first-stage goal line is created from the latest morning record when needed.
- Cycle settings default to off until configured.
- Training defaults to a weekly Pilates + HIIT template.
- Fixed training days default to Tuesday and Friday, with 40 minutes Pilates equipment plus 15 minutes HIIT.

## Data Privacy

All records are stored in the current device's browser local storage. The app does not upload your weight data to a server and does not sync data across devices.

If you switch phones, clear browser data, or use another browser, your history will not move automatically.

Use `Settings -> Export backup` before switching devices or clearing browser data. The backup is a JSON file that can be imported later.

For old morning-only records, use `Settings -> Import historical data` and paste one record per line:

```text
2026-06-01,55.8
2026-06-02,55.6
2026-06-03,55.7
```

An optional third column can provide the measurement time:

```text
2026-06-01,55.8,07:10
```

## Local Preview

Run this command in the project directory:

```powershell
python -m http.server 8080 --bind 0.0.0.0
```

Then open:

```text
http://127.0.0.1:8080
```

For phone testing on the same Wi-Fi network:

```text
http://YOUR_COMPUTER_LAN_IP:8080
```

For installation, use the HTTPS GitHub Pages URL.
