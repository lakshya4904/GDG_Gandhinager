import React, { useState, useEffect, useRef } from 'react';
import { Wifi, WifiOff, RefreshCw, Zap, Target, TrendingUp } from 'lucide-react';

// Event color map for the last-ball indicator
const EVENT_STYLES = {
  six:      { emoji: '💥', label: 'SIX!',      color: '#a855f7', bg: 'rgba(168,85,247,0.15)' },
  boundary: { emoji: '🏏', label: 'FOUR!',     color: '#00f0ff', bg: 'rgba(0,240,255,0.12)' },
  wicket:   { emoji: '🔴', label: 'WICKET!',   color: '#ef4444', bg: 'rgba(239,68,68,0.15)'  },
  dot:      { emoji: '•',  label: 'Dot ball',  color: '#94a3b8', bg: 'rgba(148,163,184,0.08)' },
  runs:     { emoji: '🏃', label: 'Runs',      color: '#ffd700', bg: 'rgba(255,215,0,0.1)'   },
};

export default function LiveScoreTicker({ onScoreUpdate, onQuestionsUpdate }) {
  const [score, setScore] = useState(null);
  const [isLive, setIsLive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState(null);
  const [pulse, setPulse] = useState(false);
  const [prevRuns, setPrevRuns] = useState(null);
  const intervalRef = useRef(null);

  const fetchScore = async () => {
    try {
      const res = await fetch('http://localhost:8000/api/live-score');
      if (!res.ok) throw new Error('Fetch failed');
      const data = await res.json();

      // Detect run change for pulse animation
      if (score && data.runs !== score.runs) {
        setPulse(true);
        setTimeout(() => setPulse(false), 600);
      }

      setScore(data);
      setIsLive(true);
      setLastRefresh(new Date());

      // Bubble up to parent
      if (onScoreUpdate) onScoreUpdate(data);
      if (onQuestionsUpdate && data.live_questions) {
        onQuestionsUpdate(data.live_questions);
      }
    } catch (err) {
      setIsLive(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScore();
    intervalRef.current = setInterval(fetchScore, 15000); // poll every 15s
    return () => clearInterval(intervalRef.current);
  }, []);

  if (loading) {
    return (
      <div style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-muted)' }}>
        <RefreshCw size={16} className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} />
        <span style={{ fontSize: '0.85rem' }}>Scanning live matches...</span>
      </div>
    );
  }

  if (!score) {
    return (
      <div style={{ padding: '12px 20px', display: 'flex', alignItems: 'center', gap: '8px', color: '#ef4444', fontSize: '0.85rem' }}>
        <WifiOff size={14} /> Live feed unavailable
      </div>
    );
  }

  const event = EVENT_STYLES[score.last_event] || EVENT_STYLES.dot;
  const runsNeeded = score.target ? score.target - score.runs : null;
  const ballsLeft = score.overs ? Math.round((20 - score.overs) * 6) : null;
  const oversFormatted = typeof score.overs === 'number'
    ? `${Math.floor(score.overs)}.${Math.round((score.overs % 1) * 10)}`
    : score.overs;

  return (
    <div style={{
      position: 'relative',
      overflow: 'hidden',
      background: 'linear-gradient(135deg, rgba(16,22,38,0.95) 0%, rgba(23,33,56,0.95) 100%)',
      border: '1px solid rgba(0,240,255,0.2)',
      borderRadius: '16px',
      boxShadow: isLive ? '0 0 20px rgba(0,240,255,0.1)' : 'none',
      transition: 'all 0.3s ease',
    }}>
      {/* Animated top border line */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: '2px',
        background: isLive ? 'linear-gradient(90deg, var(--accent-cyan), var(--accent-pink), var(--accent-gold))' : '#374151',
        backgroundSize: '200% 100%',
        animation: isLive ? 'bg-rotate 3s linear infinite' : 'none',
      }} />

      <div style={{ padding: '16px 20px' }}>
        {/* Header row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {isLive ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{
                  width: '8px', height: '8px', borderRadius: '50%', background: '#ef4444',
                  boxShadow: '0 0 8px #ef4444',
                  animation: 'float 1s ease-in-out infinite',
                  display: 'inline-block'
                }} />
                <span style={{ fontSize: '0.7rem', color: '#ef4444', fontWeight: 'bold', letterSpacing: '0.08em' }}>LIVE</span>
              </div>
            ) : (
              <WifiOff size={12} color="#64748b" />
            )}
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontFamily: 'Rajdhani' }}>
              {score.source === 'cricbuzz' ? 'Cricbuzz' : 'IPL Live Feed'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {lastRefresh && (
              <span style={{ fontSize: '0.7rem', color: '#475569' }}>
                Updated {Math.round((new Date() - lastRefresh) / 1000)}s ago
              </span>
            )}
            <button
              onClick={fetchScore}
              style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '2px' }}
              title="Refresh scores"
            >
              <RefreshCw size={12} />
            </button>
          </div>
        </div>

        {/* Match title */}
        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          {score.match_title || `${score.batting_team} vs ${score.bowling_team}`}
        </div>

        {/* Main score display */}
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '16px', marginBottom: '12px' }}>
          <div style={{
            transition: 'all 0.3s ease',
            transform: pulse ? 'scale(1.05)' : 'scale(1)',
          }}>
            <span style={{
              fontSize: '2.8rem',
              fontWeight: '800',
              fontFamily: 'Rajdhani',
              color: '#fff',
              lineHeight: 1,
            }}>
              {score.runs}/{score.wickets}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              {oversFormatted} overs
            </span>
            {score.target && (
              <span style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)', background: 'rgba(0,240,255,0.1)', padding: '1px 6px', borderRadius: '4px' }}>
                Target: {score.target}
              </span>
            )}
          </div>

          {/* Last ball event indicator */}
          <div style={{
            marginLeft: 'auto',
            background: event.bg,
            border: `1px solid ${event.color}33`,
            borderRadius: '8px',
            padding: '6px 12px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            minWidth: '64px',
          }}>
            <span style={{ fontSize: '1.2rem' }}>{event.emoji}</span>
            <span style={{ fontSize: '0.65rem', color: event.color, fontWeight: 'bold', letterSpacing: '0.05em' }}>
              {event.label}
            </span>
          </div>
        </div>

        {/* Stats row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '12px' }}>
          <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '8px', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <TrendingUp size={10} /> Run Rate
            </span>
            <span style={{ fontSize: '1.1rem', fontWeight: 'bold', color: 'var(--accent-cyan)', fontFamily: 'Rajdhani' }}>
              {score.run_rate}
            </span>
          </div>

          {runsNeeded !== null ? (
            <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '8px', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Target size={10} /> Need
              </span>
              <span style={{ fontSize: '1.1rem', fontWeight: 'bold', color: runsNeeded < 30 ? '#ef4444' : 'var(--accent-gold)', fontFamily: 'Rajdhani' }}>
                {runsNeeded} ({ballsLeft}b)
              </span>
            </div>
          ) : (
            <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '8px', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Overs Left
              </span>
              <span style={{ fontSize: '1.1rem', fontWeight: 'bold', color: 'var(--accent-gold)', fontFamily: 'Rajdhani' }}>
                {Math.max(0, (20 - score.overs)).toFixed(1)}
              </span>
            </div>
          )}

          {score.required_run_rate > 0 ? (
            <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '8px', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Zap size={10} /> Req. RR
              </span>
              <span style={{ fontSize: '1.1rem', fontWeight: 'bold', color: score.required_run_rate > 12 ? '#ef4444' : score.required_run_rate > 9 ? '#f59e0b' : '#22c55e', fontFamily: 'Rajdhani' }}>
                {score.required_run_rate}
              </span>
            </div>
          ) : (
            <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: '8px', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Proj. Score
              </span>
              <span style={{ fontSize: '1.1rem', fontWeight: 'bold', color: 'var(--accent-cyan)', fontFamily: 'Rajdhani' }}>
                ~{Math.round(score.run_rate * 20)}
              </span>
            </div>
          )}
        </div>

        {/* Current players */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
          <div style={{ background: 'rgba(0,240,255,0.05)', borderRadius: '8px', padding: '8px 12px', border: '1px solid rgba(0,240,255,0.1)' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--accent-cyan)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: '2px' }}>🏏 Batting</span>
            <span style={{ fontSize: '0.9rem', fontWeight: 'bold', color: '#fff' }}>{score.current_batsman}</span>
          </div>
          <div style={{ background: 'rgba(255,0,127,0.05)', borderRadius: '8px', padding: '8px 12px', border: '1px solid rgba(255,0,127,0.1)' }}>
            <span style={{ fontSize: '0.65rem', color: 'var(--accent-pink)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: '2px' }}>🍒 Bowling</span>
            <span style={{ fontSize: '0.9rem', fontWeight: 'bold', color: '#fff' }}>{score.current_bowler}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
