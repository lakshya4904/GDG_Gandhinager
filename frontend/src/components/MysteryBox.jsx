import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { Gift, ShieldAlert, Sparkles, Zap, Coins } from 'lucide-react';

export default function MysteryBox({ coinBalance, username, onBoxOpened }) {
  const [isOpening, setIsOpening] = useState(false);
  const [chestState, setChestState] = useState('idle'); // idle, opening, revealed
  const [reward, setReward] = useState(null);
  const [error, setError] = useState('');
  const [currentBuff, setCurrentBuff] = useState(1.0);

  const triggerConfetti = () => {
    // Custom explosive neon confetti
    const duration = 3 * 1000;
    const end = Date.now() + duration;

    (function frame() {
      confetti({
        particleCount: 5,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors: ['#00f0ff', '#ff007f', '#ffd700']
      });
      confetti({
        particleCount: 5,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors: ['#00f0ff', '#ff007f', '#ffd700']
      });

      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    }());
  };

  const handleOpenBox = async () => {
    if (coinBalance < 150) {
      setError('Insufficient coins! Opening a Mystery Box costs 150 coins.');
      setTimeout(() => setError(''), 3000);
      return;
    }

    setIsOpening(true);
    setChestState('opening');
    setError('');

    // Trigger haptic-like periodic shakes or timed progression
    setTimeout(async () => {
      try {
        const response = await fetch('http://localhost:5000/api/gamification/open-box', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username }),
        });
        const data = await response.json();

        if (response.ok) {
          setReward(data.reward);
          setCurrentBuff(data.currentBuff);
          setChestState('revealed');
          
          if (data.isRare) {
            triggerConfetti();
          }
          
          onBoxOpened(data.user);
        } else {
          setError(data.error || 'Failed to open crate.');
          setChestState('idle');
        }
      } catch (err) {
        setError('Connection failure to local vaults.');
        setChestState('idle');
      } finally {
        setIsOpening(false);
      }
    }, 2000); // 2 seconds of suspense shake!
  };

  const resetChest = () => {
    setChestState('idle');
    setReward(null);
  };

  return (
    <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative', overflow: 'hidden' }}>
      
      {/* Dynamic Background Glow based on state */}
      <div style={{
        position: 'absolute',
        top: '-50%',
        left: '-50%',
        width: '200%',
        height: '200%',
        background: chestState === 'revealed' && reward?.type === 'rare' 
          ? 'radial-gradient(circle, rgba(255, 215, 0, 0.15) 0%, transparent 60%)'
          : 'radial-gradient(circle, rgba(0, 240, 255, 0.1) 0%, transparent 60%)',
        pointerEvents: 'none',
        zIndex: 0
      }} />

      <h3 style={{ marginBottom: '8px', zIndex: 1 }}>Cyber Mystery Vault</h3>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '24px', textAlign: 'center', zIndex: 1 }}>
        Cost: <span style={{ color: 'var(--accent-gold)', fontWeight: 'bold' }}>150 🪙</span>
      </p>

      {/* Visual Chest Renderer */}
      <div style={{ height: '180px', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', width: '100%', marginBottom: '20px', zIndex: 1 }}>
        
        {chestState === 'idle' && (
          <div className="animate-float" style={{ fontSize: '70px', filter: 'drop-shadow(0 0 15px rgba(0, 240, 255, 0.4))', cursor: 'pointer' }} onClick={handleOpenBox}>
            📦
          </div>
        )}

        {chestState === 'opening' && (
          <div className="animate-shake" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ fontSize: '75px', filter: 'drop-shadow(0 0 25px rgba(255, 0, 127, 0.6))' }}>📦💥</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--accent-pink)', letterSpacing: '0.1em', marginTop: '10px', fontWeight: 'bold' }}>
              UNSTABILIZING VAULT CONSTRAINTS...
            </div>
          </div>
        )}

        {chestState === 'revealed' && reward && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', animation: 'float 4s ease-in-out infinite' }}>
            <div style={{ fontSize: '70px', marginBottom: '10px', filter: reward.type === 'rare' ? 'drop-shadow(0 0 25px rgba(255, 215, 0, 0.6))' : 'drop-shadow(0 0 15px rgba(0, 240, 255, 0.4))' }}>
              {reward.type === 'rare' ? '👑' : '🛡️'}
            </div>
            <div style={{ fontWeight: 'bold', color: reward.type === 'rare' ? 'var(--accent-gold)' : 'var(--accent-cyan)', fontSize: '1.2rem', marginBottom: '4px' }}>
              {reward.title}
            </div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', maxWidth: '280px' }}>
              {reward.description}
            </div>
          </div>
        )}
      </div>

      {/* Underdog Buff Tracker */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        background: 'rgba(23, 33, 56, 0.6)',
        padding: '8px 16px',
        borderRadius: '20px',
        fontSize: '0.85rem',
        marginBottom: '24px',
        border: '1px solid rgba(255, 255, 255, 0.05)',
        zIndex: 1
      }}>
        <Zap size={14} color="#ffd700" style={{ marginRight: '6px' }} />
        <span>Underdog Buff Meter: </span>
        <span style={{ color: 'var(--accent-gold)', fontWeight: 'bold', marginLeft: '4px' }}>
          {(currentBuff * 100).toFixed(0)}% Luck
        </span>
      </div>

      {error && (
        <div style={{ display: 'flex', alignItems: 'center', color: '#ef4444', fontSize: '0.85rem', marginBottom: '15px', background: 'rgba(239, 68, 68, 0.1)', padding: '6px 12px', borderRadius: '6px', zIndex: 1 }}>
          <ShieldAlert size={14} style={{ marginRight: '6px' }} />
          {error}
        </div>
      )}

      {/* Action Buttons */}
      <div style={{ width: '100%', zIndex: 1 }}>
        {chestState !== 'revealed' ? (
          <button 
            className="btn-neon btn-neon-cyan" 
            style={{ width: '100%' }}
            onClick={handleOpenBox}
            disabled={isOpening || coinBalance < 150}
          >
            {isOpening ? 'CRACKING VAULT...' : 'DECODE MYSTERY BOX'}
          </button>
        ) : (
          <button 
            className="btn-neon btn-neon-gold" 
            style={{ width: '100%' }}
            onClick={resetChest}
          >
            RECHARGE AND GO AGAIN
          </button>
        )}
      </div>
    </div>
  );
}
