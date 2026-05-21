# ⚡ CricSavage Arena — IPL 2026 Fan Engagement Platform

> A high-octane, futuristic cricket fan engagement platform built on the **MERN stack + Python FastAPI**, powered by **Groq AI (Llama 3)** and integrated with **live IPL match scores**.

![CricSavage Arena](https://img.shields.io/badge/IPL_2026-CricSavage_Arena-00f0ff?style=for-the-badge&logo=cricket&logoColor=white)
![Stack](https://img.shields.io/badge/Stack-MERN_+_Python-ff007f?style=for-the-badge)
![AI](https://img.shields.io/badge/AI-Groq_Llama--3-ffd700?style=for-the-badge)

---

## 🏏 What is CricSavage Arena?

CricSavage Arena is a gamified IPL fan platform that keeps you glued to every ball of the match through:

- **⚡ Live Match Scores** — Fetches real-time IPL scores (Cricbuzz scraper + advancing match simulation)
- **🎯 Live Micro-Predictions** — Questions auto-generated from the live match state (wicket? six? run rate pressure?)
- **🤖 AI Pundit Chat** — Powered by Groq's Llama-3 model with full live-match context
- **🔥 Savage Streaks** — Daily login streaks with Streak Shield protection
- **👑 Tiered Progression** — Rookie → Pro → Elite → Savage → God-Tier
- **🎁 Mystery Vault** — Variable-reward crates with an Underdog Buff multiplier
- **🏆 Leaderboards** — Compete against fans nationwide for coin supremacy

---

## 🗂️ Project Structure

```
gdggandhinager/
├── backend-python/         # FastAPI + Groq AI + Live Score Scraper
│   ├── main.py             # API endpoints: live score, chat, predictions, commentary
│   ├── scraper.py          # Cricbuzz scraper with sim fallback
│   ├── requirements.txt
│   └── .env.example
│
├── backend-node/           # Express.js + MongoDB gamification engine
│   ├── server.js           # Entry point
│   ├── models/User.js      # Mongoose schema
│   ├── routes/gamification.js  # Streaks, coins, predictions, mystery boxes
│   └── .env.example
│
└── frontend/               # React + Vite futuristic UI
    └── src/
        ├── App.jsx                        # Main layout + live score integration
        ├── index.css                      # Glassmorphism design system
        └── components/
            ├── LiveScoreTicker.jsx        # Live score widget (polls every 15s)
            ├── PredictionArena.jsx        # Micro-predictions panel
            └── MysteryBox.jsx             # Animated reward vault
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js v18+
- Python 3.10+
- MongoDB (optional — falls back to in-memory store)
- [Groq API Key](https://console.groq.com) (optional — falls back to mock mode)

### 1. Clone the repo

```bash
git clone https://github.com/lakshya4904/cricsavage-arena.git
cd cricsavage-arena
```

### 2. Start Python Backend (FastAPI + Groq AI)

```bash
cd backend-python
pip install -r requirements.txt
cp .env.example .env
# Edit .env and add your GROQ_API_KEY
python main.py
# Runs on http://localhost:8000
```

### 3. Start Node Backend (Express + MongoDB)

```bash
cd backend-node
npm install
cp .env.example .env
npm run start
# Runs on http://localhost:5000
```

### 4. Start Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
# Runs on http://localhost:5173
```

---

## 🔌 API Reference

### Python FastAPI (`localhost:8000`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET`  | `/api/status` | Health check + AI mode status |
| `GET`  | `/api/live-score` | Live match score + auto-generated prediction questions |
| `GET`  | `/api/live-questions` | Only the live prediction questions |
| `POST` | `/api/chat` | AI pundit banter (Groq Llama-3 with live context) |
| `POST` | `/api/generate-predictions` | AI micro-prediction cards for a match situation |
| `POST` | `/api/commentary` | Live commentary for a ball event |

### Node Express (`localhost:5000`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET`  | `/api/health` | Health check + DB mode |
| `POST` | `/api/gamification/profile` | Login / streak sync |
| `POST` | `/api/gamification/place-prediction` | Lock in a prediction |
| `POST` | `/api/gamification/resolve-prediction` | Resolve won/lost |
| `POST` | `/api/gamification/open-box` | Open Mystery Vault |
| `POST` | `/api/gamification/buy-shield` | Buy Streak Shield |
| `GET`  | `/api/gamification/leaderboard` | Top 10 rankings |
| `POST` | `/api/gamification/reset-user` | Dev reset |

---

## 🧠 Gamification Mechanics

| Mechanic | How It Works |
|----------|-------------|
| **Coin Economy** | Spend coins on predictions & boxes; win coins back on correct calls |
| **Streaks** | Daily login increments streak; breaks are punished unless a 🛡️ Shield is deployed |
| **Tier Progression** | Rookie (0) → Pro (600) → Elite (1200) → Savage (2500) → God-Tier (5000+) coins |
| **Mystery Box** | 150 coins to open; 10% rare drop chance, boosted by Underdog Buff (+15% per miss) |
| **Live Questions** | Auto-generated every 15s from real match state — wicket triggers new batsman question, chase pressure triggers RR questions |

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, Vanilla CSS (Glassmorphism) |
| Node Backend | Express.js, Mongoose, MongoDB |
| Python Backend | FastAPI, Uvicorn, BeautifulSoup4 |
| AI | Groq Cloud API (Llama-3 8B) |
| Live Scores | Cricbuzz scraper + advancing simulation fallback |
| Animations | canvas-confetti, CSS keyframes |
| Icons | lucide-react |

---

## 📸 Features At a Glance

- 🔴 **LIVE badge** on questions generated from real match events
- 💥 **SIX / 🔴 WICKET flash banners** across the full screen
- 🧮 Required Run Rate pressure display with color-coded danger states
- 🏏 Current batsman vs. bowler matchup display
- 👑 God-Tier level-up screen with confetti explosion
- 🌀 Mystery Box shake animation + Underdog Buff meter

---

## ⚠️ Disclaimer

The Cricbuzz scraper is for **educational/personal use only**. If scraping is blocked, the platform seamlessly falls back to an advancing simulation that behaves like a real IPL match.

---

## 📄 License

MIT License — built for GDG Gandhinagar.

---

*Made with 🔥 for cricket fans who demand more than just watching the game.*
