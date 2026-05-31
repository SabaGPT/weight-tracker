# Weight Feedback Controller

[中文](README.zh-CN.md) | English

A minimal weight-tracking PWA. Each morning, enter only your body weight. The app uses yesterday's change, the 3-day trend, and your target weight to suggest today's eating strategy.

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

- Enter only one weight number per day
- Default target weight: 55 kg
- Automatic modes: normal day, tighten day, correction day, recovery day
- Shows change from yesterday, 3-day trend, and target gap
- Trend chart for the latest 14 records
- Installable on mobile home screens
- Offline support

## Data Privacy

All records are stored in the current device's browser local storage. The app does not upload your weight data to a server and does not sync data across devices.

If you switch phones, clear browser data, or use another browser, your history will not move automatically.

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
