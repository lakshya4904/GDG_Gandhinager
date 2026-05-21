import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import {
  Coins, Zap, Shield, Flame, MessageSquare, Send,
  Trophy, Star, Info, LayoutDashboard, Box, RefreshCw
} from 'lucide-react';
import MysteryBox from './components/MysteryBox';
import PredictionArena from './components/PredictionArena';
import LiveScoreTicker from './components/LiveScoreTicker';

export default function App() {
  const [activeTab, setActiveTab] = useState('predictions');
  const [username, setUsername] = useState(() => localStorage.getItem('username') || 'SavageKohli_18');
  const [favoriteTeam, setFavoriteTeam] = useState(() => localStorage.getItem('favorite_team') || 'RCB');
  const [userProfile, setUserProfile] = useState(null);
  const [isLogged, setIsLogged] = useState(!!localStorage.getItem('username'));
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [showLevelUp, setShowLevelUp] = useState(false);
  const [previousTier, setPreviousTier] = useState('');

  // Live match state
  const [liveScore, setLiveScore] = useState(null);
  const [liveQuestions, setLiveQuestions] = useState([]);
  const [liveEventBanner, setLiveEventBanner] = useState(null); // flash banner for exciting events

  // AI Chat
  const [chatMessages, setChatMessages] = useState([
    { sender: 'ai', text: "⚡ CricSavage Arena is LIVE! The match has started — lock in your predictions and watch your coin vault explode! 🏏🔥" }
  ]);
  const [newMessage, setNewMessage] = useState('');
  const [isSendingMsg, setIsSendingMsg] = useState(false);
  const [chatError, setChatError] = useState('');

  // Leaderboard
  const [leaderboard, setLeaderboard] = useState([]);
  const chatEndRef = useRef(null);
  const prevEventRef = useRef(null);

  useEffect(() => {
    if (isLogged) syncProfile();
  }, [isLogged]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // Flash event banner when something exciting happens
  useEffect(() => {
    if (!liveScore) return;
    const ev = liveScore.last_event;
    if ((ev === 'six' || ev === 'wicket') && ev !== prevEventRef.current) {
      const bannerMap = {
        six:    { emoji: '💥', text: `SIX! ${liveScore.current_batsman} has launched one into the stands!`, color: '#a855f7' },
        wicket: { emoji: '🔴', text: `WICKET! ${liveScore.current_bowler} strikes! Massive momentum shift!`, color: '#ef4444' },
      };
      setLiveEventBanner(bannerMap[ev] || null);
      setTimeout(() => setLiveEventBanner(null), 4000);
    }
    prevEventRef.current = ev;
  }, [liveScore]);

  const syncProfile = async () => {
    setLoadingProfile(true);
    try {
      const response = await fetch('http://localhost:5000/api/gamification/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, favoriteTeam })
      });
      const data = await response.json();
      if (response.ok) {
        if (userProfile && userProfile.tier !== data.user.tier) {
          setPreviousTier(userProfile.tier);
          setShowLevelUp(true);
          triggerLevelUpConfetti();
        }
        setUserProfile(data.user);
      }
    } catch {
      setUserProfile({
        username, favoriteTeam,
        coinBalance: 600, currentStreak: 12, longestStreak: 12,
        tier: 'Pro', streakShields: 1, underdogBuffMultiplier: 1.0,
        completedPredictionsCount: 3, predictions: []
      });
    } finally {
      setLoadingProfile(false);
    }
  };

  const triggerLevelUpConfetti = () => {
    confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 }, colors: ['#ffd700', '#00f0ff', '#ff007f'] });
  };

  const handleLogin = (e) => {
    e.preventDefault();
    if (!username.trim()) return;
    localStorage.setItem('username', username);
    localStorage.setItem('favorite_team', favoriteTeam);
    setIsLogged(true);
  };

  const handleLogout = () => {
    localStorage.clear();
    setIsLogged(false);
    setUserProfile(null);
    setUsername('SavageKohli_18');
    setFavoriteTeam('RCB');
    setChatMessages([{ sender: 'ai', text: "⚡ CricSavage Arena is LIVE! The match has started — lock in your predictions! 🏏🔥" }]);
  };

  const buyShield = async () => {
    if (!userProfile) return;
    try {
      const r = await fetch('http://localhost:5000/api/gamification/buy-shield', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: userProfile.username })
      });
      const d = await r.json();
      if (r.ok) setUserProfile(d.user);
      else alert(d.error);
    } catch { alert("Failed to connect to vault backend."); }
  };

  const handleResetUser = async () => {
    try {
      const r = await fetch('http://localhost:5000/api/gamification/reset-user', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: userProfile.username })
      });
      const d = await r.json();
      if (r.ok) { setUserProfile(d.user); alert("Dev Reset: Coins, streak, bets cleared!"); }
    } catch { alert("Reset failed."); }
  };

  const onPredictionPlaced = (u) => setUserProfile(u);

  const onPredictionResolved = (updatedUser, outcome, payout) => {
    setUserProfile(updatedUser);
    if (outcome === 'won') {
      confetti({ particleCount: 60, angle: 60, spread: 50, origin: { x: 0.1, y: 0.8 }, colors: ['#ffd700', '#00f0ff'] });
    }
    const botText = outcome === 'won'
      ? `👑 CricSavage AI: Perfect read of the live action! +${payout} coins banked. Your tier is rising! 💎`
      : `💔 CricSavage AI: The match data had other plans. Shake off the dust and reload! ⚡`;
    setChatMessages(prev => [...prev, { sender: 'ai', text: botText }]);
  };

  const onBoxOpened = (u) => setUserProfile(u);

  const sendChatMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !userProfile) return;
    const userMsg = newMessage;
    setChatMessages(prev => [...prev, { sender: 'user', text: userMsg }]);
    setNewMessage('');
    setIsSendingMsg(true);
    setChatError('');

    try {
      const r = await fetch('http://localhost:8000/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_message: userMsg,
          username: userProfile.username,
          favorite_team: userProfile.favoriteTeam,
          current_streak: userProfile.currentStreak,
          user_coins: userProfile.coinBalance,
          user_tier: userProfile.tier,
          live_score: liveScore || {}
        })
      });
      const d = await r.json();
      if (r.ok) setChatMessages(prev => [...prev, { sender: 'ai', text: d.response }]);
    } catch {
      setTimeout(() => {
        setChatMessages(prev => [...prev, {
          sender: 'ai',
          text: `CricSavage: The match is heating up! Keep those predictions flowing and stack those coins! 🔥`
        }]);
      }, 600);
    } finally {
      setIsSendingMsg(false);
    }
  };

  const fetchLeaderboard = async () => {
    try {
      const r = await fetch('http://localhost:5000/api/gamification/leaderboard');
      const d = await r.json();
      if (r.ok) setLeaderboard(d.leaderboard || []);
    } catch {
      setLeaderboard([
        { username: 'CricKing_99', coinBalance: 4200, tier: 'Savage', favoriteTeam: 'CSK' },
        { username: 'KohliGang_18', coinBalance: 3100, tier: 'Savage', favoriteTeam: 'RCB' },
        { username: 'MumbaiDynamo', coinBalance: 2450, tier: 'Elite', favoriteTeam: 'MI' },
        { username: userProfile?.username || 'You', coinBalance: userProfile?.coinBalance || 600, tier: userProfile?.tier || 'Rookie', favoriteTeam: userProfile?.favoriteTeam || 'RCB' }
      ]);
    }
  };

  useEffect(() => {
    if (activeTab === 'leaderboard') fetchLeaderboard();
  }, [activeTab, userProfile]);

  const getTierClass = (tier) => {
    switch (tier) {
      case 'God-Tier': return 'badge-god-tier';
      case 'Savage':   return 'badge-savage';
      case 'Elite':    return 'badge-elite';
      case 'Pro':      return 'badge-pro';
      default:         return 'badge-rookie';
    }
  };

  // ─────────────────────────────────────────────────────────
  // LOGIN SCREEN
  // ─────────────────────────────────────────────────────────
  if (!isLogged) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
        <div className="glass-panel" style={{ padding: '40px', width: '100%', maxWidth: '450px', position: 'relative' }}>
          <div style={{ position: 'absolute', top: '-40px', left: 'calc(50% - 40px)', width: '80px', height: '80px', borderRadius: '50%', background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-pink))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '32px', boxShadow: '0 0 20px rgba(0,240,255,0.4)' }}>
            🏏
          </div>
          <h2 className="brand-font" style={{ textAlign: 'center', fontSize: '2rem', marginTop: '20px', marginBottom: '8px' }}>CricSavage Arena</h2>
          <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '30px' }}>IPL 2026 • Live Scores • AI Predictions • Savage Rewards</p>
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', textTransform: 'uppercase', marginBottom: '8px', color: 'var(--accent-cyan)' }}>Predictor Tag</label>
              <input type="text" value={username} onChange={e => setUsername(e.target.value)}
                style={{ width: '100%', padding: '12px 16px', background: 'rgba(25,33,56,0.5)', border: '1px solid var(--glass-border)', borderRadius: '8px', color: '#fff', fontSize: '1rem', outline: 'none' }}
                placeholder="Enter username" required />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', textTransform: 'uppercase', marginBottom: '8px', color: 'var(--accent-cyan)' }}>Favorite IPL Team</label>
              <select value={favoriteTeam} onChange={e => setFavoriteTeam(e.target.value)}
                style={{ width: '100%', padding: '12px 16px', background: 'rgba(25,33,56,0.5)', border: '1px solid var(--glass-border)', borderRadius: '8px', color: '#fff', fontSize: '1rem', outline: 'none' }}>
                <option value="RCB">Royal Challengers Bengaluru (RCB)</option>
                <option value="CSK">Chennai Super Kings (CSK)</option>
                <option value="MI">Mumbai Indians (MI)</option>
                <option value="KKR">Kolkata Knight Riders (KKR)</option>
                <option value="GT">Gujarat Titans (GT)</option>
                <option value="SRH">Sunrisers Hyderabad (SRH)</option>
                <option value="RR">Rajasthan Royals (RR)</option>
                <option value="DC">Delhi Capitals (DC)</option>
              </select>
            </div>
            <button type="submit" className="btn-neon btn-neon-cyan" style={{ marginTop: '10px' }}>Enter Arena ⚡</button>
          </form>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────
  // MAIN APP LAYOUT
  // ─────────────────────────────────────────────────────────
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr', gridTemplateRows: 'auto 1fr', minHeight: '100vh', position: 'relative' }}>

      {/* ── LIVE EVENT FLASH BANNER ─────────────────────── */}
      {liveEventBanner && (
        <div style={{
          position: 'fixed', top: '80px', left: '50%', transform: 'translateX(-50%)',
          zIndex: 200, background: `linear-gradient(135deg, ${liveEventBanner.color}22, rgba(8,12,22,0.95))`,
          border: `1px solid ${liveEventBanner.color}66`,
          borderRadius: '12px', padding: '12px 24px',
          display: 'flex', alignItems: 'center', gap: '12px',
          boxShadow: `0 0 30px ${liveEventBanner.color}44`,
          animation: 'float 0.5s ease-in-out',
          backdropFilter: 'blur(12px)',
        }}>
          <span style={{ fontSize: '1.8rem' }}>{liveEventBanner.emoji}</span>
          <span style={{ fontFamily: 'Rajdhani', fontWeight: '700', fontSize: '1.1rem', color: '#fff' }}>
            {liveEventBanner.text}
          </span>
        </div>
      )}

      {/* ── HEADER ─────────────────────────────────────── */}
      <header className="glass-panel" style={{ margin: '12px', padding: '12px 24px', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', zIndex: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ fontSize: '24px', background: 'linear-gradient(to right, var(--accent-cyan), var(--accent-pink))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', fontWeight: '800', fontFamily: 'Rajdhani' }}>
            ⚡ CRICSAVAGE
          </div>
          {userProfile && (
            <span className={`brand-font ${getTierClass(userProfile.tier)}`} style={{ fontSize: '0.7rem', padding: '2px 8px', borderRadius: '10px' }}>
              {userProfile.tier}
            </span>
          )}
          {/* Live indicator in header */}
          {liveScore && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '8px', padding: '3px 8px', fontSize: '0.7rem' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#ef4444', boxShadow: '0 0 6px #ef4444', display: 'inline-block', animation: 'float 1s infinite' }} />
              <span style={{ color: '#ef4444', fontWeight: 'bold' }}>
                {liveScore.batting_team} {liveScore.runs}/{liveScore.wickets} ({liveScore.overs})
              </span>
            </div>
          )}
        </div>

        {userProfile && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Coins size={15} color="var(--accent-gold)" />
              <span style={{ fontWeight: 'bold', color: '#fff' }}>{userProfile.coinBalance}</span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>coins</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Flame size={16} color="var(--accent-pink)" />
              <span style={{ fontWeight: 'bold', color: '#fff' }}>{userProfile.currentStreak}d</span>
            </div>
            <button onClick={buyShield} disabled={userProfile.coinBalance < 100}
              style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '12px', fontSize: '0.75rem', color: '#fff' }}>
              <Shield size={11} color="var(--accent-cyan)" />
              {userProfile.streakShields} shield{userProfile.streakShields !== 1 ? 's' : ''}
              <span style={{ color: 'var(--accent-gold)', fontSize: '0.65rem' }}>(100🪙)</span>
            </button>
            <button onClick={handleLogout}
              style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.75rem' }}>
              Exit
            </button>
          </div>
        )}
      </header>

      {/* ── MAIN CONTENT ───────────────────────────────── */}
      <main style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '12px', padding: '0 12px 12px', zIndex: 5, overflow: 'hidden', minHeight: 0 }}>

        {/* LEFT: Tabs + Active View */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '14px', overflowY: 'auto', paddingRight: '4px' }}>

          {/* Live Score Ticker — always visible at top */}
          {isLogged && (
            <LiveScoreTicker
              onScoreUpdate={(score) => setLiveScore(score)}
              onQuestionsUpdate={(qs) => setLiveQuestions(qs)}
            />
          )}

          {/* Tab Bar */}
          <div style={{ display: 'flex', gap: '8px' }}>
            {[
              { key: 'predictions', label: '🏏 Predictions', cls: 'btn-neon-cyan' },
              { key: 'mystery_box', label: '🎁 Mystery Box', cls: 'btn-neon-pink' },
              { key: 'leaderboard', label: '🏆 Leaderboard', cls: 'btn-neon-gold' },
            ].map(({ key, label, cls }) => (
              <button key={key}
                className={`btn-neon ${activeTab === key ? cls : ''}`}
                style={{ background: activeTab !== key ? 'transparent' : '', border: activeTab !== key ? '1px solid var(--glass-border)' : '', color: activeTab !== key ? '#fff' : '', fontSize: '0.82rem', padding: '7px 14px' }}
                onClick={() => setActiveTab(key)}>
                {label}
              </button>
            ))}
          </div>

          {/* Predictions View */}
          {activeTab === 'predictions' && userProfile && (
            <PredictionArena
              user={userProfile}
              liveScore={liveScore}
              liveQuestions={liveQuestions}
              onPredictionPlaced={onPredictionPlaced}
              onPredictionResolved={onPredictionResolved}
            />
          )}

          {/* Mystery Box View */}
          {activeTab === 'mystery_box' && userProfile && (
            <div style={{ maxWidth: '560px', width: '100%', margin: '0 auto' }}>
              <MysteryBox coinBalance={userProfile.coinBalance} username={userProfile.username} onBoxOpened={onBoxOpened} />
            </div>
          )}

          {/* Leaderboard View */}
          {activeTab === 'leaderboard' && (
            <div className="glass-panel" style={{ padding: '22px' }}>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '18px' }}>
                <Trophy color="var(--accent-gold)" /> Global Rankings
              </h3>
              <div style={{ display: 'grid', gap: '10px' }}>
                {leaderboard.map((item, idx) => (
                  <div key={idx} style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '11px 18px',
                    background: item.username === userProfile?.username ? 'rgba(0,240,255,0.07)' : 'rgba(25,33,56,0.4)',
                    border: item.username === userProfile?.username ? '1px solid var(--accent-cyan)' : '1px solid rgba(255,255,255,0.04)',
                    borderRadius: '8px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                      <span style={{ fontWeight: 'bold', color: idx === 0 ? 'var(--accent-gold)' : 'var(--text-muted)', width: '20px' }}>
                        #{idx + 1}
                      </span>
                      <div>
                        <strong style={{ color: '#fff' }}>{item.username}</strong>
                        <span style={{ fontSize: '0.72rem', background: 'rgba(255,255,255,0.05)', padding: '1px 5px', borderRadius: '3px', marginLeft: '6px', color: 'var(--text-muted)' }}>
                          {item.favoriteTeam}
                        </span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span className={`brand-font ${getTierClass(item.tier)}`} style={{ fontSize: '0.68rem', padding: '2px 7px', borderRadius: '8px' }}>
                        {item.tier || 'Rookie'}
                      </span>
                      <span style={{ fontWeight: 'bold', color: 'var(--accent-gold)' }}>
                        {item.coinBalance} 🪙
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Dev Reset Panel */}
          {userProfile && (
            <div className="glass-panel" style={{ padding: '12px 18px', border: '1px dashed rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                <Info size={12} /> Developer Sandbox
              </div>
              <button onClick={handleResetUser}
                style={{ background: 'rgba(255,0,127,0.1)', border: '1px solid var(--accent-pink)', color: 'var(--accent-pink)', cursor: 'pointer', padding: '3px 8px', borderRadius: '4px', fontSize: '0.72rem' }}>
                Reset Coins/Streaks
              </button>
            </div>
          )}
        </section>

        {/* RIGHT: AI Pundit Chat */}
        <aside className="glass-panel" style={{ display: 'grid', gridTemplateRows: 'auto 1fr auto', padding: '18px', height: '100%', overflow: 'hidden' }}>
          <div style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '10px', marginBottom: '12px' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '1rem', color: 'var(--accent-cyan)' }}>
              <MessageSquare size={16} /> AI Pundit
            </h3>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Groq Llama-3 • Live match context enabled</span>
          </div>

          <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px', paddingBottom: '5px' }}>
            {chatMessages.map((msg, i) => (
              <div key={i} style={{
                alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: '88%',
                background: msg.sender === 'user' ? 'rgba(0,240,255,0.14)' : 'rgba(255,255,255,0.04)',
                border: msg.sender === 'user' ? '1px solid rgba(0,240,255,0.18)' : '1px solid rgba(255,255,255,0.04)',
                padding: '9px 13px', borderRadius: '12px',
                fontSize: '0.83rem', color: '#fff', lineHeight: '1.45'
              }}>
                {msg.text}
              </div>
            ))}
            {isSendingMsg && (
              <div style={{ alignSelf: 'flex-start', background: 'rgba(255,255,255,0.04)', padding: '9px 13px', borderRadius: '12px', fontSize: '0.83rem', color: 'var(--text-muted)' }}>
                CricSavage is analyzing... 💬
              </div>
            )}
            {chatError && <div style={{ color: '#ef4444', fontSize: '0.72rem', textAlign: 'center' }}>{chatError}</div>}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={sendChatMessage} style={{ display: 'flex', gap: '7px', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '10px' }}>
            <input type="text" value={newMessage} onChange={e => setNewMessage(e.target.value)}
              placeholder="Challenge CricSavage..."
              style={{ flex: 1, padding: '9px 13px', background: 'rgba(25,33,56,0.5)', border: '1px solid var(--glass-border)', borderRadius: '8px', color: '#fff', fontSize: '0.82rem', outline: 'none' }}
              disabled={isSendingMsg} />
            <button type="submit" className="btn-neon btn-neon-cyan"
              style={{ padding: '7px 12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              disabled={isSendingMsg}>
              <Send size={13} />
            </button>
          </form>
        </aside>
      </main>

      {/* ── GOD-TIER LEVEL UP MODAL ────────────────────── */}
      {showLevelUp && userProfile && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(5,7,12,0.92)', zIndex: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div className="glass-panel" style={{ padding: '40px', maxWidth: '480px', width: '100%', textAlign: 'center', border: '1px solid var(--accent-gold)', boxShadow: '0 0 60px rgba(255,215,0,0.25)' }}>
            <div className="animate-float" style={{ fontSize: '68px', marginBottom: '14px' }}>👑</div>
            <h1 className="gold-glow-text" style={{ fontSize: '2.3rem', marginBottom: '8px' }}>LEVEL UP!</h1>
            <h3 style={{ color: '#fff', marginBottom: '18px' }}>
              <span style={{ color: 'var(--text-muted)' }}>{previousTier}</span> → <span style={{ color: 'var(--accent-gold)' }}>{userProfile.tier}</span>
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: '26px', lineHeight: '1.6' }}>
              You didn't just play the game — you dominated it. The cricket universe bows.
            </p>
            <div style={{ background: 'rgba(255,215,0,0.06)', padding: '14px', borderRadius: '8px', border: '1px solid rgba(255,215,0,0.12)', marginBottom: '26px', textAlign: 'left', fontSize: '0.83rem' }}>
              <div style={{ color: 'var(--accent-gold)', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                <Star size={12} fill="var(--accent-gold)" /> New Perks Unlocked
              </div>
              <div style={{ color: '#fff', marginBottom: '4px' }}>• VIP badge on global leaderboard</div>
              <div style={{ color: '#fff' }}>• +25% odds boost on mystery vault rare drops</div>
            </div>
            <button className="btn-neon btn-neon-gold" style={{ width: '100%' }} onClick={() => setShowLevelUp(false)}>
              CLAIM GLORY 👑
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
