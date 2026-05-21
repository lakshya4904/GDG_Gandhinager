import React, { useState, useEffect } from 'react';
import { ShieldAlert, Play, Zap, RefreshCw } from 'lucide-react';

const RISK_COLORS = {
  Savage: 'var(--accent-pink)',
  High:   '#e11d48',
  Medium: '#f59e0b',
  Low:    'var(--accent-cyan)',
};

export default function PredictionArena({ user, liveScore, liveQuestions = [], onPredictionPlaced, onPredictionResolved }) {
  const [predictions, setPredictions] = useState([]);
  const [activeBets, setActiveBets] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState('');
  const [aiCommentary, setAiCommentary] = useState('');
  const [predictionSource, setPredictionSource] = useState('ai'); // 'live' | 'ai'

  // Sync active bets from user profile
  useEffect(() => {
    if (user?.predictions) {
      setActiveBets(user.predictions.filter(p => p.status === 'pending'));
    }
  }, [user]);

  // When live questions arrive from the ticker, show them prominently
  useEffect(() => {
    if (liveQuestions && liveQuestions.length > 0) {
      setPredictions(liveQuestions);
      setPredictionSource('live');
    }
  }, [liveQuestions]);

  // Generate fallback predictions when no live questions exist
  const generateAIPredictions = async () => {
    setIsGenerating(true);
    setError('');
    const situation = liveScore || {
      batting_team: 'RCB', bowling_team: 'CSK',
      runs: 142, wickets: 4, overs: 15.3,
      current_batsman: 'Virat Kohli', current_bowler: 'Matheesha Pathirana', target: 178
    };
    try {
      const r = await fetch('http://localhost:8000/api/generate-predictions', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(situation)
      });
      const d = await r.json();
      setPredictions(d.predictions || []);
      setPredictionSource('ai');
    } catch {
      setError('AI offline. Showing local predictions.');
      setPredictions([
        { id: 'local_1', title: '⚔️ Gladiator Clash', description: 'Will the batsman hit a boundary in the next 3 deliveries?', multiplier: 3.2, risk: 'High', cost: 100, reward: 320, tag: 'ai' },
        { id: 'local_2', title: '📊 Over Score', description: 'Will the batting team score 10+ in this over?', multiplier: 2.1, risk: 'Medium', cost: 150, reward: 315, tag: 'ai' },
        { id: 'local_3', title: '💣 Wicket Strike', description: 'Will the bowler take a wicket this over?', multiplier: 5.5, risk: 'Savage', cost: 50, reward: 275, tag: 'ai' },
      ]);
      setPredictionSource('ai');
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    if (liveQuestions.length === 0) {
      generateAIPredictions();
    }
  }, []);

  const handlePlaceBet = async (pred) => {
    if (user.coinBalance < pred.cost) {
      setError('Insufficient coins!'); setTimeout(() => setError(''), 3000); return;
    }
    try {
      const r = await fetch('http://localhost:5000/api/gamification/place-prediction', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: user.username, prediction: pred })
      });
      const d = await r.json();
      if (r.ok) { onPredictionPlaced(d.user); setError(''); }
      else setError(d.error || 'Failed to place bet.');
    } catch { setError('Connection failed.'); }
  };

  const simulateNextBall = async (predId) => {
    const randomOutcome = Math.random() > 0.42 ? 'won' : 'lost';
    const activeBet = activeBets.find(p => p.id === predId);
    if (!activeBet) return;

    try {
      // 1. Resolve on node
      const r = await fetch('http://localhost:5000/api/gamification/resolve-prediction', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: user.username, predictionId: predId, outcome: randomOutcome })
      });
      const d = await r.json();
      if (r.ok) {
        onPredictionResolved(d.user, randomOutcome, d.payout);
        // 2. Get AI commentary from live context
        const liveCtx = liveScore
          ? `Score: ${liveScore.runs}/${liveScore.wickets} in ${liveScore.overs} overs`
          : activeBet.description;
        const cRes = await fetch('http://localhost:8000/api/commentary', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event_type: randomOutcome === 'won' ? (Math.random() > 0.5 ? 'boundary' : 'six') : 'dot',
            player_involved: liveScore?.current_batsman || 'Player',
            match_context: liveCtx
          })
        });
        const cData = await cRes.json();
        setAiCommentary(cData.commentary || '');
        setTimeout(() => setAiCommentary(''), 8000);
      } else {
        setError(d.error);
      }
    } catch { setError('Resolution failed.'); }
  };

  return (
    <div style={{ display: 'grid', gap: '16px' }}>

      {/* Live commentary flash */}
      {aiCommentary && (
        <div className="glass-panel" style={{ padding: '14px 18px', borderLeft: '4px solid var(--accent-pink)', background: 'rgba(255,0,127,0.05)' }}>
          <div style={{ fontSize: '0.72rem', color: 'var(--accent-pink)', textTransform: 'uppercase', marginBottom: '4px', letterSpacing: '0.05em' }}>
            🎙️ CricSavage Live Commentary
          </div>
          <p style={{ fontSize: '0.92rem', fontStyle: 'italic', color: '#f1f5f9' }}>"{aiCommentary}"</p>
        </div>
      )}

      {error && (
        <div style={{ display: 'flex', alignItems: 'center', color: '#ef4444', fontSize: '0.82rem', background: 'rgba(239,68,68,0.08)', padding: '9px 14px', borderRadius: '8px' }}>
          <ShieldAlert size={14} style={{ marginRight: '7px' }} />{error}
        </div>
      )}

      {/* Prediction Cards */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <div>
            <h3 style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '7px' }}>
              {predictionSource === 'live' ? (
                <>
                  <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#ef4444', boxShadow: '0 0 6px #ef4444', display: 'inline-block' }} />
                  Live Event Predictions
                </>
              ) : '🤖 AI Predictions'}
            </h3>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              {predictionSource === 'live'
                ? 'Generated from the live match — questions refresh every 15s'
                : 'AI-generated match questions — based on current situation'}
            </p>
          </div>
          <button className="btn-neon btn-neon-cyan" style={{ fontSize: '0.78rem', padding: '5px 11px', display: 'flex', alignItems: 'center', gap: '5px' }}
            disabled={isGenerating} onClick={generateAIPredictions}>
            <RefreshCw size={12} /> {isGenerating ? 'Loading...' : 'Refresh AI'}
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: '12px' }}>
          {predictions.map((pred, i) => {
            const riskColor = RISK_COLORS[pred.risk] || 'var(--accent-cyan)';
            const isLivePred = pred.tag === 'live';
            return (
              <div key={pred.id || i} className="glass-panel" style={{
                padding: '15px',
                borderTop: `3px solid ${riskColor}`,
                display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                position: 'relative', overflow: 'hidden'
              }}>
                {isLivePred && (
                  <div style={{ position: 'absolute', top: '10px', right: '10px', background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '4px', padding: '1px 5px', fontSize: '0.6rem', color: '#ef4444', fontWeight: 'bold', letterSpacing: '0.05em' }}>
                    LIVE
                  </div>
                )}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '7px' }}>
                    <span style={{ fontSize: '0.72rem', background: 'rgba(255,255,255,0.05)', padding: '2px 7px', borderRadius: '9px', color: riskColor }}>{pred.risk} Risk</span>
                    <span style={{ color: 'var(--accent-gold)', fontWeight: 'bold', fontSize: '1.05rem', fontFamily: 'Rajdhani' }}>{pred.multiplier}x</span>
                  </div>
                  <h4 style={{ fontSize: '0.95rem', marginBottom: '5px', color: '#fff' }}>{pred.title}</h4>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '13px', lineHeight: '1.4' }}>{pred.description}</p>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.82rem' }}>Cost: <strong style={{ color: 'var(--accent-gold)' }}>{pred.cost} 🪙</strong> → <strong style={{ color: '#22c55e' }}>+{pred.reward} 🪙</strong></span>
                  <button className="btn-neon btn-neon-cyan" style={{ fontSize: '0.72rem', padding: '5px 11px' }} onClick={() => handlePlaceBet(pred)}>
                    LOCK IN ⚡
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Active Bets */}
      {activeBets.length > 0 && (
        <div className="glass-panel" style={{ padding: '18px' }}>
          <h3 style={{ fontSize: '1rem', marginBottom: '13px', color: 'var(--accent-pink)' }}>
            🔒 Active Locked Bets ({activeBets.length})
          </h3>
          <div style={{ display: 'grid', gap: '10px' }}>
            {activeBets.map(bet => (
              <div key={bet.id} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '11px 15px', background: 'rgba(23,33,56,0.4)',
                border: '1px solid rgba(255,255,255,0.05)', borderRadius: '8px'
              }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h4 style={{ fontSize: '0.9rem', color: '#fff', marginBottom: '2px' }}>{bet.title}</h4>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{bet.description}</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginLeft: '12px', flexShrink: 0 }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--accent-gold)' }}>+{bet.reward}🪙</span>
                  <button className="btn-neon btn-neon-pink" style={{ fontSize: '0.72rem', padding: '5px 10px', display: 'flex', alignItems: 'center', gap: '3px' }}
                    onClick={() => simulateNextBall(bet.id)}>
                    <Play size={9} fill="#fff" /> PLAY BALL
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
