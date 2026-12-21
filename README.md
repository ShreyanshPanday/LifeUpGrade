<div align="center">

<img src="public/icon.svg" alt="LifeUpGrade Logo" width="96" height="96" />

# LifeUpGrade

### Get **1% Better Every Day** — *37.78× Stronger in One Year*

An **offline-first, privacy-first personal life operating system** inspired by *Atomic Habits* by James Clear.  
Works seamlessly on **PC and mobile** as an installable Progressive Web App (PWA) with zero mandatory backend, zero ads, and zero paywalls.

![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Offline First](https://img.shields.io/badge/Offline--First-PWA-4d7c68?style=flat-square)
![Privacy](https://img.shields.io/badge/Data-100%25_Local-2f855a?style=flat-square)

<br />

[![Download Android APK](https://img.shields.io/badge/Download-Android_APK-3DDC84?style=for-the-badge&logo=android&logoColor=white)](https://github.com/ShreyanshPanday/LifeUpGrade/releases/download/latest/LifeUpGrade.apk)

</div>

---

## Why LifeUpGrade?

Most habit trackers punish you with all-or-nothing streak resets, lock basic features behind subscriptions, or scatter your life across five separate apps.

**LifeUpGrade** brings your daily routines, tasks, time tracking, places, reminders, and evening reflection together into **one customizable tile-based workspace** designed around *Atomic Habits*:

$$1.01^{365} = 37.78\times \quad\text{vs.}\quad 0.99^{365} = 0.03\times$$

Small, forgiving daily improvements compound quietly into massive long-term growth — and your data stays **100% on your own device**.

---

## Features

### 1. Customizable Tile Dashboard
- **Drag & rearrange** any tile by its header grip (pointer-based for both mouse and touch).
- **Resize freely** using the bottom-right corner handle or quick size buttons.
- **Zero overlap & tight packing:** deterministic collision resolution and automatic vertical compaction prevent messy overlaps and large empty gaps.
- **12 modular tiles:** `1% Compound Growth`, `Habit Scorecard`, `Auto-Detect Place`, `Daily Habits`, `Tasks & Priorities`, `Focus Timer`, `Time Horizon Pulse`, `Day Wrap-Up AI`, `Smart Reminders`, `Habits to Break`, `Identity Votes`, and `Quick Scratchpad`.
- **Responsive controls:** full multi-column bento grid on desktop, clean `↑`/`↓` reorder controls on mobile/narrow screens.

### 2. Atomic Habits & Forgiving Consistency
- **Habit Scorecard (`+` / `=` / `−`):** rate every habit, task, focus timer session, and reminder as **Effective (`+`)**, **Neutral (`=`)**, or **Ineffective (`−`)** with one tap.
- **4 Laws of Behavior Change:** define each habit's **Cue** (Make it Obvious), **Craving** (Make it Attractive), **2-Minute Rule** (Make it Easy), and **Replacement Habit** for bad habits.
- **Forgiving Habit Strength %:** rolling 30-day weighted consistency score (missing one day gently dips the percentage rather than wiping months of work to zero).
- **Tiered / Partial Credit:** log **`Mini`** (2-min rule partial credit), **`Done`**, **`Elite`** (above and beyond), or **`Grace`** (protected rest/sick day from your monthly grace budget).
- **Numeric Progress Counters:** optional units & targets (e.g., `ml`, `pages`, `min`) with inline `−` / `+` buttons that auto-map to `Mini` / `Done` / `Elite`.
- **Low-Energy / Survival Mode:** one-tap toggle in the header and Habits view collapses your routine to your core non-negotiable anchor habits.
- **Rest / Off Day Mode:** mark today (or any upcoming date) as an Off Day for a wedding, festival, travel, sickness, or tough day — freezes all streaks & Habit Strength automatically, lets you still log anything optional as a bonus, and includes a toggle to **mute reminder notifications** for the entire day.
- **Guided Routine Flow Player:** launch an auto-advancing step-by-step countdown timer for **Morning**, **Afternoon**, or **Evening** routines with `+1m`, Pause, Skip, completion chimes, and a circular progress ring.
- **Identity Votes:** link habits to identity statements (*"I am a lifelong learner & reader"*) and track votes cast every day.

### 3. Visual Daily Timeline (Time-Blocking)
- Chronological day view from your personalized wake time to sleep time with a live **`Now`** indicator line.
- Hover any empty hour slot to schedule a block, mark blocks complete, or launch directly into the **Focus Timer**.
- **Auto-Plan Day:** one click arranges unscheduled habits and open tasks into balanced time blocks.

### 4. Auto-Detect Locations (100–200m Geofencing)
- Save custom places (**Home**, **Work**, **School**, **College**, **Gym**, **Library**, etc.) with configurable **100m / 150m / 200m** geofence radii (50–500m slider).
- **Live GPS Mode:** leaving your Home radius automatically logs **`Out of House`**, and arriving within a saved place radius logs arrival via the Haversine formula.
- **Offline Manual Check-In:** anytime you're offline (or on desktop), tap a place button to log arrival/departure manually.
- **Nightly Trip Confirmation:** unconfirmed `Out of House` trips appear in both **Places** and **Day Wrap-Up** so you can confirm what you left home for.

### 5. Smart Reminders & Native Notification Panel
Three reminder trigger modes:
- **Time Only** — scheduled date/time with `Once`, `Daily`, `Weekdays`, or `Weekly` repeat.
- **Location Only** — fires when entering or leaving within **100–200m** of a saved place.
- **Time + Location Together** — fires **only** when you arrive at or leave that location *inside* the chosen time window.

Alerts use **`ServiceWorkerRegistration.showNotification`** with raster PNG icons (`icon-192.png`, `badge-96.png`), subtle offline Web Audio chimes, vibration on mobile, **tap-to-open**, and interactive notification panel action buttons (**`Mark Done`** and **`Snooze 10m`**).

### 6. Day Wrap-Up AI with Confirm / Deny + Voice Input
- Reflect freely on your day with **Mood (1–5)**, **Energy (1–5)**, **1% Win**, and **Tomorrow's #1 Focus**.
- **Speak Your Day:** built-in hands-free voice dictation button powered by the Web Speech API.
- **100% Offline Smart Parser:** analyzes your note locally (no API key required!) and proposes structured updates for missed habits, completed tasks, time logs, trip confirmations, and tomorrow's tasks.
- **You Stay in Control:** nothing is ever added to your tracker unless you click **Confirm** — click **Deny** to skip any suggestion while keeping the note saved.

### 7. Multi-Horizon Time Analytics, Heatmap & Correlations
- Track time spent across **6 horizons:** `Daily`, `Weekly`, `Monthly`, `Yearly`, `5-Year`, and `Decade`.
- Compare **Positive (`+`)** vs. **Drift (`−`)** minutes with stacked category bar charts and the `1.01^n` compound multiplier.
- **16-Week Consistency Heatmap:** GitHub-style activity grid combining completed habits, Scorecard ratio, and logged focus time.
- **Mood & Energy Correlation:** line chart tracking daily mood/energy alongside **Habit ↔ Mood Impact Insights** showing average mood on days you completed vs. skipped each habit.

### 8. 8 Curated Themes
Switch instantly (saved offline) between:
- **Soft Linen** (warm cream & sage — default)
- **Crisp Light** (clean modern studio)
- **Obsidian Dark** (deep slate & indigo/emerald)
- **Aesthetic Dusk** (rosewood, lilac & serif display warmth)
- **Matcha Zen** (botanical greens)
- **Deep Ocean** (coastal teal & seafoam)
- **Golden Hour** (terracotta & warm amber)
- **Midnight Pulse** (carbon with violet & cyan)

### 9. Offline-First Storage & Data Ownership
- Persists locally using **`localStorage` + `IndexedDB`** with automatic schema migration.
- Offline app-shell caching via **Service Worker** (`public/sw.js`).
- **Full Export / Import:**
  - Complete **JSON Backup & Restore**
  - Spreadsheet-ready **CSV Exports** (`Habits CSV`, `Time Logs CSV`, `Tasks CSV`, `Wrap-Up Journal CSV`)

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| UI Framework | React 18 + TypeScript |
| Bundler | Vite 6 |
| Styling | Tailwind CSS 3 + CSS Custom Properties (8 Themes) |
| Icons | Lucide React |
| Offline / PWA | Web App Manifest + Custom Service Worker (`sw.js`) |
| Persistence | `localStorage` + `IndexedDB` |
| Audio | Web Audio API (zero external audio files) |
| Voice Input | Web Speech API (`SpeechRecognition`) |
| Geolocation | Browser Geolocation API + Haversine Distance |

---

## Project Structure

```text
LifeUpGrade/
├── public/
│   ├── badge-96.png            # Monochrome notification badge icon
│   ├── icon-192.png            # PWA / notification icon (192x192)
│   ├── icon-512.png            # PWA install icon (512x512)
│   ├── icon.svg                # Vector app logo
│   ├── manifest.webmanifest    # Installable PWA manifest
│   └── sw.js                   # Offline caching & OS notification panel worker
├── src/
│   ├── components/
│   │   ├── tiles/              # 12 dashboard tile widgets
│   │   ├── views/              # Timeline, Habits, Tasks, Locations, Reminders, Wrap-Up, Analytics, Settings
│   │   ├── RoutinePlayerModal.tsx
│   │   ├── ScorecardBadge.tsx
│   │   ├── ThemePickerModal.tsx
│   │   ├── TileGalleryModal.tsx
│   │   └── TileGrid.tsx        # Drag/resize/compact tile grid engine
│   ├── data/
│   │   └── seed.ts             # Clean starter demo workspace
│   ├── hooks/
│   │   ├── useGeofence.ts      # Live GPS geofence watcher
│   │   └── useReminders.ts     # Time, Location, and Time+Location trigger engine
│   ├── themes/
│   │   └── themes.ts           # 8 theme token definitions
│   ├── types/
│   │   └── index.ts            # TypeScript models
│   ├── utils/
│   │   ├── aiParser.ts         # Offline Day Wrap-Up NLP extraction engine
│   │   ├── analytics.ts        # Multi-horizon aggregation, Habit Strength, heatmap & mood correlation
│   │   ├── date.ts             # Date/time formatting helpers
│   │   ├── geo.ts              # Haversine distance & radius matching
│   │   ├── gridLayout.ts       # Zero-overlap collision & vertical compaction engine
│   │   ├── notifications.ts    # System Notification Panel helper & Web Audio chime
│   │   └── storage.ts          # localStorage + IndexedDB persistence, migration & CSV/JSON export
│   ├── App.tsx                 # Main shell, navigation & state orchestration
│   ├── index.css               # Tailwind & theme styling
│   └── main.tsx                # Entry point & Service Worker registration
├── index.html
├── package.json
├── tailwind.config.js
└── vite.config.ts
```

---

## Getting Started

### Prerequisites
- **Node.js** v18+ and **npm**

### Run Locally
```bash
# Clone the repository
git clone https://github.com/ShreyanshPanday/LifeUpGrade.git
cd LifeUpGrade

# Install dependencies
npm install

# Start development server
npm run dev
```

### Build & Preview Production Bundle
```bash
npm run build
npm run preview
```

### Install on Android (Direct `.apk` — No Play Store Needed!)
Every push to `main` automatically builds a free, installable **`LifeUpGrade.apk`** via GitHub Actions using Capacitor (with native Android notification alarms & GPS permissions):
1. Tap [**Download `LifeUpGrade.apk`**](https://github.com/ShreyanshPanday/LifeUpGrade/releases/download/latest/LifeUpGrade.apk) (or visit [**Releases → Latest**](https://github.com/ShreyanshPanday/LifeUpGrade/releases/latest)).
2. Open the downloaded file on your Android phone.
3. If prompted, allow **"Install unknown apps"** for your browser / Files app (you can turn it right back off afterward).
4. Tap **Install** and launch **LifeUpGrade**!

### Install as an App (PC & Mobile PWA)
- **Desktop (Chrome / Edge):** Click the **Install** icon in the address bar (or menu → *Install LifeUpGrade*).
- **Android (Chrome):** Tap **⋮ → Add to Home screen / Install app**.
- **iOS (Safari):** Tap **Share → Add to Home Screen**.

---

## Privacy & Platform Notes

- **100% Local-First:** All habits, tasks, locations, reminders, journal entries, and analytics live solely in your browser's local storage and IndexedDB. Nothing is sent to an external server.
- **No Secrets Required:** The Day Wrap-Up AI parser runs completely offline in your browser without any API keys.
- **Notification Panel & Background Limits:** OS notification panel alerts work via the Service Worker while the app or browser is running. For true background geofencing and lock-screen alarms when a mobile OS force-closes the browser completely, the app can be wrapped as a native Android/iOS build using Capacitor.

---

## Roadmap Ideas
- [x] Capacitor Android wrapper with native notification alarms & GPS permissions
- [ ] Optional Capacitor iOS build (requires macOS / Xcode)
- [ ] Optional end-to-end encrypted multi-device sync
- [ ] Home screen widgets for mobile
- [ ] Drag-and-drop block rescheduling on the Visual Daily Timeline

---

## License

Released under the [MIT License](LICENSE) — feel free to use, personalize, and upgrade your own copy.
