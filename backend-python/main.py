import os
import random
import json
import time
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
from groq import Groq
from scraper import get_live_score

# Load environment variables
load_dotenv()

app = FastAPI(title="IPL 2026 CricSavage AI Backend")

# Setup CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "")
IS_MOCK_MODE = not GROQ_API_KEY or GROQ_API_KEY.startswith("gsk_mock")

# Initialize Groq client if not in mock mode
groq_client = None
if not IS_MOCK_MODE:
    try:
        groq_client = Groq(api_key=GROQ_API_KEY)
        print("[OK] Groq AI client initialized successfully (Live Mode).")
    except Exception as e:
        print(f"[WARN] Error initializing Groq client: {e}. Falling back to Mock Mode.")
        IS_MOCK_MODE = True
else:
    print("[WARN] No valid GROQ_API_KEY found. Running in Mock Mode.")

# ─────────────────────────────────────────────────────────
# Pydantic Models
# ─────────────────────────────────────────────────────────

class ChatRequest(BaseModel):
    user_message: str
    username: str
    favorite_team: str
    current_streak: int
    user_coins: int
    user_tier: str
    live_score: dict = {}  # Optional live match context

class MatchSituation(BaseModel):
    batting_team: str
    bowling_team: str
    runs: int
    wickets: int
    overs: float
    target: int = None
    current_batsman: str
    current_bowler: str

class CommentaryRequest(BaseModel):
    event_type: str  # boundary, wicket, dot, match_win, six
    player_involved: str
    match_context: str

# ─────────────────────────────────────────────────────────
# Live Question Generation Helper
# ─────────────────────────────────────────────────────────

def _build_questions_from_score(score: dict) -> list:
    """
    Generates 3 highly contextual micro-predictions from a live score snapshot.
    Uses actual batsman, bowler, score, overs, and run rate.
    """
    batsman = score.get("current_batsman", "Batsman")
    bowler = score.get("current_bowler", "Bowler")
    batting_team = score.get("batting_team", "Team A")
    bowling_team = score.get("bowling_team", "Team B")
    runs = score.get("runs", 100)
    wickets = score.get("wickets", 3)
    overs = score.get("overs", 12.0)
    target = score.get("target")
    run_rate = score.get("run_rate", 7.5)
    req_rr = score.get("required_run_rate", 9.0)
    last_event = score.get("last_event", "dot")

    questions = []
    overs_left = round(20 - overs, 1)

    # Q1: Event-driven off the last ball
    if last_event == "wicket":
        questions.append({
            "id": f"q_live_{int(time.time())}_1",
            "title": "⚡ After the Wicket!",
            "description": f"New batsman in! Will {batting_team} score a boundary in the next 3 deliveries?",
            "multiplier": round(random.uniform(2.8, 4.2), 1),
            "risk": "High",
            "cost": 100,
            "reward": 0,
            "tag": "live"
        })
    elif last_event in ("six", "boundary"):
        questions.append({
            "id": f"q_live_{int(time.time())}_1",
            "title": "🔥 On Fire Streak!",
            "description": f"{batsman} just hit a {last_event}! Will they hit ANOTHER boundary in the next 2 balls?",
            "multiplier": round(random.uniform(3.5, 5.5), 1),
            "risk": "Savage",
            "cost": 75,
            "reward": 0,
            "tag": "live"
        })
    else:
        questions.append({
            "id": f"q_live_{int(time.time())}_1",
            "title": f"⚔️ {batsman} vs {bowler}",
            "description": f"Will {batsman} score a boundary off {bowler} in this over?",
            "multiplier": round(random.uniform(2.5, 3.8), 1),
            "risk": "High",
            "cost": 100,
            "reward": 0,
            "tag": "live"
        })

    # Q2: Run-rate pressure question
    if target and req_rr > 0:
        if req_rr > run_rate + 2:
            questions.append({
                "id": f"q_live_{int(time.time())}_2",
                "title": "🧮 Pressure Chase!",
                "description": f"{batting_team} need {target - runs} off {int(overs_left * 6)} balls. Will they score 10+ in the next over?",
                "multiplier": round(random.uniform(2.0, 3.5), 1),
                "risk": "Medium",
                "cost": 150,
                "reward": 0,
                "tag": "live"
            })
        else:
            questions.append({
                "id": f"q_live_{int(time.time())}_2",
                "title": "🏃 Comfortable Chase?",
                "description": f"{batting_team} cruising. Will they reach {target - runs} without losing another wicket?",
                "multiplier": round(random.uniform(1.5, 2.5), 1),
                "risk": "Low",
                "cost": 200,
                "reward": 0,
                "tag": "live"
            })
    else:
        # 1st innings question
        remaining = round(20 - overs, 1)
        proj = int(run_rate * 20)
        questions.append({
            "id": f"q_live_{int(time.time())}_2",
            "title": "📊 Final Score Prediction",
            "description": f"{batting_team} at {runs}/{wickets} in {overs} ov. Will they cross {proj + 10} by end of innings?",
            "multiplier": round(random.uniform(2.0, 3.0), 1),
            "risk": "Medium",
            "cost": 150,
            "reward": 0,
            "tag": "live"
        })

    # Q3: Bowler wicket probability
    questions.append({
        "id": f"q_live_{int(time.time())}_3",
        "title": f"💣 {bowler}'s Trap",
        "description": f"Will {bowler} take a wicket in the next 2 overs? Currently {batting_team} at {runs}/{wickets}.",
        "multiplier": round(random.uniform(4.0, 6.5), 1),
        "risk": "Savage",
        "cost": 50,
        "reward": 0,
        "tag": "live"
    })

    # Compute rewards
    for q in questions:
        q["reward"] = round(q["cost"] * q["multiplier"])

    return questions

# ─────────────────────────────────────────────────────────
# Mock Banter Pool
# ─────────────────────────────────────────────────────────

MOCK_BANTERS = [
    "Oh, a {favorite_team} fan? Bold choice. Let's see if your streak of {current_streak} holds up, or if it crashes like their middle order. Predict the next ball to keep the heat! 🔥",
    "God-Tier status doesn't come easy, {username}. With {user_coins} coins, you can dominate the leaderboard. Go big on the next over! 🚀",
    "A {current_streak}-day streak! Savage. But remember: one wrong move and it freezes to ice. Lock in your predictions now! ⚡",
    "Did you see that delivery? Even your {user_tier}-tier instincts couldn't predict that spin. Want to place some coins on the next wicket? 🏏",
    "Let's be real, {username}. You're holding {user_coins} coins like a treasure. Invest them in the micro-predictions and unlock true legendary status! 👑",
    "The match is LIVE and your coins are just sitting there! {favorite_team} needs your prediction energy RIGHT NOW. Don't be a spectator — be a Savage! ⚡🏏",
]

# ─────────────────────────────────────────────────────────
# API Endpoints
# ─────────────────────────────────────────────────────────

@app.get("/api/status")
def get_status():
    return {
        "status": "online",
        "api_mode": "Mock (Offline)" if IS_MOCK_MODE else "Live (Groq AI)",
        "model": "llama3-8b-8192" if not IS_MOCK_MODE else "Mock Engine"
    }


@app.get("/api/live-score")
def get_live_score_endpoint():
    """
    Fetches live IPL match data. Attempts Cricbuzz scrape, falls back to
    an advancing simulated match when scrape fails or returns no data.
    """
    try:
        score = get_live_score()
        # Generate contextual questions alongside the score
        questions = _build_questions_from_score(score)
        return {
            **score,
            "live_questions": questions
        }
    except Exception as e:
        return {"error": str(e), "source": "error"}


@app.get("/api/live-questions")
def get_live_questions_only():
    """Returns only the generated live prediction questions based on current match state."""
    score = get_live_score()
    questions = _build_questions_from_score(score)
    return {
        "questions": questions,
        "match_snapshot": {
            "batting_team": score.get("batting_team"),
            "bowling_team": score.get("bowling_team"),
            "score": f"{score.get('runs')}/{score.get('wickets')}",
            "overs": score.get("overs"),
            "last_event": score.get("last_event"),
        }
    }


@app.post("/api/chat")
def get_ai_banter(req: ChatRequest):
    live_ctx = ""
    if req.live_score:
        live_ctx = (
            f" LIVE MATCH RIGHT NOW: {req.live_score.get('batting_team')} "
            f"vs {req.live_score.get('bowling_team')} — "
            f"{req.live_score.get('runs')}/{req.live_score.get('wickets')} "
            f"in {req.live_score.get('overs')} overs."
        )

    system_prompt = (
        "You are 'CricSavage AI', a high-octane, competitive, futuristic cricket pundit. "
        "Your tone is punchy, energetic, and slightly trash-talking but deeply rewarding. "
        "Use power words like Unlock, Legendary, Savage, Exclusive, Vault, Dominate. "
        "Incorporate cricket slang, emojis, and refer directly to the user's favorite team, "
        "their current streak, coin count, tier level, and the LIVE match if provided. "
        "Keep responses under 3 sentences."
    )

    user_info_context = (
        f"User Details — Username: {req.username}, Favorite Team: {req.favorite_team}, "
        f"Streak: {req.current_streak} days, Coins: {req.user_coins}, Tier: {req.user_tier}.{live_ctx} "
        f"User message: {req.user_message}"
    )

    if IS_MOCK_MODE:
        response_template = random.choice(MOCK_BANTERS)
        response_text = response_template.format(
            username=req.username,
            favorite_team=req.favorite_team,
            current_streak=req.current_streak,
            user_coins=req.user_coins,
            user_tier=req.user_tier
        )
        return {"response": response_text, "mode": "mock"}

    try:
        completion = groq_client.chat.completions.create(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_info_context}
            ],
            model="llama3-8b-8192",
            temperature=0.8,
            max_tokens=150
        )
        return {"response": completion.choices[0].message.content, "mode": "live"}
    except Exception as e:
        return {
            "response": f"System glitch in the AI vault! But CricSavage says: Keep dominating with that {req.current_streak}-day streak! ⚡",
            "mode": "fallback_error",
            "error": str(e)
        }


@app.post("/api/generate-predictions")
def generate_micro_predictions(situation: MatchSituation):
    """Generate predictions for a given match situation."""
    # Build from live score for better context
    score_dict = {
        "batting_team": situation.batting_team,
        "bowling_team": situation.bowling_team,
        "runs": situation.runs,
        "wickets": situation.wickets,
        "overs": situation.overs,
        "target": situation.target,
        "current_batsman": situation.current_batsman,
        "current_bowler": situation.current_bowler,
        "run_rate": round(situation.runs / max(situation.overs, 0.1), 2),
        "required_run_rate": round(
            (situation.target - situation.runs) / max((20 - situation.overs), 0.1), 2
        ) if situation.target else 0,
        "last_event": "dot"
    }

    if IS_MOCK_MODE:
        return {"predictions": _build_questions_from_score(score_dict), "mode": "mock"}

    system_prompt = (
        "You are the 'CricSavage Prediction Engine'. Analyze the current IPL 2026 match situation "
        "and generate exactly 3 high-octane micro-predictions for the next 1-6 deliveries. "
        "Return ONLY a valid JSON object with key 'predictions' containing an array of 3 objects. "
        "Each object: 'id' (string), 'title' (string), 'description' (string), "
        "'multiplier' (float 1.5-7.0), 'risk' ('Low'|'Medium'|'High'|'Savage'), "
        "'cost' (int 50-200), 'reward' (int = cost*multiplier rounded), 'tag': 'live'. "
        "Descriptions must reference the specific batsman and bowler. No markdown."
    )

    situation_context = (
        f"Batting: {situation.batting_team}, Bowling: {situation.bowling_team}, "
        f"Score: {situation.runs}/{situation.wickets} in {situation.overs} overs. "
        f"Target: {situation.target if situation.target else 'N/A'}. "
        f"Batsman: {situation.current_batsman}, Bowler: {situation.current_bowler}. "
        f"Run Rate: {score_dict['run_rate']}, Required RR: {score_dict['required_run_rate']}."
    )

    try:
        completion = groq_client.chat.completions.create(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": situation_context}
            ],
            model="llama3-8b-8192",
            temperature=0.7,
            response_format={"type": "json_object"}
        )
        raw_content = completion.choices[0].message.content
        data = json.loads(raw_content)
        preds = data.get("predictions", data if isinstance(data, list) else [data])
        return {"predictions": preds, "mode": "live"}
    except Exception as e:
        return {"predictions": _build_questions_from_score(score_dict), "mode": "fallback_error", "error": str(e)}


@app.post("/api/commentary")
def get_live_commentary(req: CommentaryRequest):
    if IS_MOCK_MODE:
        commentaries = {
            "boundary": f"🚀 UNBELIEVABLE! {req.player_involved} launches that straight into the stands! The crowd erupts! 💥",
            "six": f"💥 MONSTER SIX! {req.player_involved} absolutely DESTROYS that delivery! The stadium shakes! 🌪️",
            "wicket": f"🔴 TIMBER! {req.player_involved} is GONE! The stumps are everywhere! Massive momentum shift! ⚡",
            "dot": f"🎯 Dot ball! {req.player_involved} applies vice-grip pressure. The batsman is cracking! 🛡️",
            "match_win": f"🏆 IT IS ALL OVER! What a legendary finish! IPL 2026 history is being written! 👑"
        }
        return {"commentary": commentaries.get(req.event_type, f"What a moment from {req.player_involved}!"), "mode": "mock"}

    system_prompt = (
        "You are 'CricSavage Live', the most hyper-energetic futuristic cricket commentator alive. "
        "Write ONE punchy sentence reacting to the match event. "
        "Use power words, emojis, reference the player by name. Start directly with commentary, no preamble."
    )

    try:
        completion = groq_client.chat.completions.create(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Event: {req.event_type}, Player: {req.player_involved}, Context: {req.match_context}"}
            ],
            model="llama3-8b-8192",
            temperature=0.9,
            max_tokens=80
        )
        return {"commentary": completion.choices[0].message.content, "mode": "live"}
    except Exception as e:
        return {"commentary": f"💥 WHAT A PLAY by {req.player_involved}!", "mode": "fallback_error"}


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)
