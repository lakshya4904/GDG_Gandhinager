const express = require('express');
const router = express.Router();
const User = require('../models/User');
const mongoose = require('mongoose');

// In-memory Database Fallback Store
const memoryUsers = {};

// Helper to check if MongoDB is connected
const isDbConnected = () => {
  return mongoose.connection.readyState === 1;
};

// Helper: Get or Create User
const getUserHelper = async (username, favoriteTeam = 'RCB') => {
  if (isDbConnected()) {
    let user = await User.findOne({ username });
    if (!user) {
      user = new User({ username, favoriteTeam });
      await user.save();
    }
    return user;
  } else {
    // In-memory operation
    if (!memoryUsers[username]) {
      memoryUsers[username] = {
        _id: 'mem_' + Math.random().toString(36).substr(2, 9),
        username,
        favoriteTeam,
        coinBalance: 500,
        currentStreak: 1,
        longestStreak: 1,
        lastLoginDate: new Date(),
        tier: 'Rookie',
        streakShields: 0,
        underdogBuffMultiplier: 1.0,
        completedPredictionsCount: 0,
        predictions: [],
      };
    }
    return memoryUsers[username];
  }
};

// Helper: Save User
const saveUserHelper = async (user) => {
  if (isDbConnected()) {
    user.calculateTier();
    await user.save();
    return user;
  } else {
    // Recalculate Tier manually for Memory User
    const coins = user.coinBalance;
    if (coins >= 5000) {
      user.tier = 'God-Tier';
    } else if (coins >= 2500) {
      user.tier = 'Savage';
    } else if (coins >= 1200) {
      user.tier = 'Elite';
    } else if (coins >= 600) {
      user.tier = 'Pro';
    } else {
      user.tier = 'Rookie';
    }
    memoryUsers[user.username] = user;
    return user;
  }
};

// --- ROUTES ---

// 1. Get or Create User Profile (Login / Streak Check)
router.post('/profile', async (req, res) => {
  try {
    const { username, favoriteTeam } = req.body;
    if (!username) {
      return res.status(400).json({ error: 'Username is required' });
    }

    const user = await getUserHelper(username, favoriteTeam);
    const now = new Date();
    const lastLogin = new Date(user.lastLoginDate);
    
    // Calculate time difference in hours
    const diffTime = Math.abs(now - lastLogin);
    const diffHours = diffTime / (1000 * 60 * 60);

    let streakStatus = 'maintained'; // maintained, incremented, reset, saved_by_shield

    if (diffHours > 48) {
      // Streak broken! Check if user has a Shield
      if (user.streakShields > 0) {
        user.streakShields -= 1;
        streakStatus = 'saved_by_shield';
        // Keep the streak, don't reset!
      } else {
        user.currentStreak = 1;
        streakStatus = 'reset';
      }
    } else if (diffHours > 20 && diffHours <= 48) {
      // Incremented! New day login
      user.currentStreak += 1;
      if (user.currentStreak > user.longestStreak) {
        user.longestStreak = user.currentStreak;
      }
      streakStatus = 'incremented';
    }

    user.lastLoginDate = now;
    await saveUserHelper(user);

    res.json({
      user,
      streakStatus,
      hoursSinceLastLogin: diffHours,
      dbMode: isDbConnected() ? 'mongodb' : 'memory'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to sync profile data' });
  }
});

// 2. Buy Streak Shield
router.post('/buy-shield', async (req, res) => {
  try {
    const { username } = req.body;
    const user = await getUserHelper(username);

    if (user.coinBalance < 100) {
      return res.status(400).json({ error: 'Insufficient coins! Streak Shield costs 100 coins.' });
    }

    user.coinBalance -= 100;
    user.streakShields += 1;
    await saveUserHelper(user);

    res.json({ user, message: 'Streak Shield purchased successfully! 🛡️' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to purchase shield' });
  }
});

// 3. Place Micro-Prediction
router.post('/place-prediction', async (req, res) => {
  try {
    const { username, prediction } = req.body;
    // prediction contains: id, title, description, cost, multiplier, risk, reward
    if (!username || !prediction) {
      return res.status(400).json({ error: 'Missing username or prediction parameters' });
    }

    const user = await getUserHelper(username);

    if (user.coinBalance < prediction.cost) {
      return res.status(400).json({ error: 'Insufficient coin balance to lock in this prediction!' });
    }

    user.coinBalance -= prediction.cost;
    
    const newPrediction = {
      id: prediction.id || 'pred_' + Math.random().toString(36).substr(2, 9),
      title: prediction.title,
      description: prediction.description,
      multiplier: prediction.multiplier,
      cost: prediction.cost,
      reward: prediction.reward || Math.round(prediction.cost * prediction.multiplier),
      risk: prediction.risk,
      status: 'pending',
      createdAt: new Date()
    };

    user.predictions.push(newPrediction);
    await saveUserHelper(user);

    res.json({ user, prediction: newPrediction, message: 'Prediction successfully locked in the Vault! 🔒' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to place prediction' });
  }
});

// 4. Resolve Micro-Prediction
router.post('/resolve-prediction', async (req, res) => {
  try {
    const { username, predictionId, outcome } = req.body; // outcome = 'won' or 'lost'
    if (!username || !predictionId || !outcome) {
      return res.status(400).json({ error: 'Missing parameters' });
    }

    const user = await getUserHelper(username);
    const predIndex = user.predictions.findIndex(p => p.id === predictionId);

    if (predIndex === -1) {
      return res.status(404).json({ error: 'Prediction not found' });
    }

    if (user.predictions[predIndex].status !== 'pending') {
      return res.status(400).json({ error: 'Prediction already resolved' });
    }

    user.predictions[predIndex].status = outcome;
    user.completedPredictionsCount += 1;

    let payout = 0;
    if (outcome === 'won') {
      payout = user.predictions[predIndex].reward;
      user.coinBalance += payout;
    }

    await saveUserHelper(user);

    res.json({
      user,
      prediction: user.predictions[predIndex],
      payout,
      message: outcome === 'won' 
        ? `🔥 BOOM! Prediction won! You unlocked +${payout} coins!` 
        : `💔 Tough luck! Next time you dominate.`
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to resolve prediction' });
  }
});

// 5. Open Mystery Box (Underdog Buff Logic)
router.post('/open-box', async (req, res) => {
  try {
    const { username } = req.body;
    const user = await getUserHelper(username);

    if (user.coinBalance < 150) {
      return res.status(400).json({ error: 'Insufficient coins! Opening a Mystery Box costs 150 coins.' });
    }

    user.coinBalance -= 150;

    // Define reward probability (Base chance of Rare is 10%, scaled by Underdog Buff)
    const baseRareChance = 0.10;
    const actualRareChance = baseRareChance * user.underdogBuffMultiplier;
    const roll = Math.random();

    let reward = {};
    let isRare = false;

    if (roll < actualRareChance) {
      // RARE WIN!
      isRare = true;
      const rarePayout = 800;
      user.coinBalance += rarePayout;
      user.underdogBuffMultiplier = 1.0; // Reset buff on win
      reward = {
        type: 'rare',
        title: '👑 GOLDEN DHONI AVATAR - ULTRA RARE',
        coins: rarePayout,
        description: 'You unlocked a legendary avatar and a massive stack of coins!'
      };
    } else {
      // COMMON CONSOLATION PRIZE
      const commonPayout = 50;
      user.coinBalance += commonPayout;
      user.underdogBuffMultiplier += 0.15; // Increase multiplier for next time
      reward = {
        type: 'common',
        title: '🛡️ UNDERDOG LOOT STASH + DROP BUFF (+15%)',
        coins: commonPayout,
        description: 'You secured a resource stash. Your luck multiplier has surged!'
      };
    }

    await saveUserHelper(user);

    res.json({
      user,
      reward,
      isRare,
      currentBuff: user.underdogBuffMultiplier,
      message: isRare 
        ? `🎉 PURE SYNERGY! You unlocked a Legendary Reward!` 
        : `🛡️ Recconnaissance stash recovered! Underdog Buff increased.`
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to open mystery box' });
  }
});

// 6. Leaderboard
router.get('/leaderboard', async (req, res) => {
  try {
    if (isDbConnected()) {
      const topUsers = await User.find({}).sort({ coinBalance: -1 }).limit(10);
      res.json({ leaderboard: topUsers });
    } else {
      // Sort in-memory users
      const allUsers = Object.values(memoryUsers);
      // Inject some default bot users to make the leaderboard look active and competitive
      const mockBots = [
        { username: 'CricKing_99', coinBalance: 4200, tier: 'Savage', favoriteTeam: 'CSK' },
        { username: 'KohliGang_18', coinBalance: 3100, tier: 'Savage', favoriteTeam: 'RCB' },
        { username: 'MumbaiDynamo', coinBalance: 2450, tier: 'Elite', favoriteTeam: 'MI' },
        { username: 'SpinWizard', coinBalance: 1800, tier: 'Elite', favoriteTeam: 'KKR' },
        { username: 'GigaPredictor', coinBalance: 850, tier: 'Pro', favoriteTeam: 'DC' }
      ];
      
      const combined = [...allUsers, ...mockBots];
      combined.sort((a, b) => b.coinBalance - a.coinBalance);
      
      res.json({ leaderboard: combined.slice(0, 10), dbMode: 'memory' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve leaderboard' });
  }
});

// Helper for dev testing: Reset User Balance
router.post('/reset-user', async (req, res) => {
  try {
    const { username } = req.body;
    const user = await getUserHelper(username);
    user.coinBalance = 1000;
    user.currentStreak = 1;
    user.streakShields = 0;
    user.underdogBuffMultiplier = 1.0;
    user.predictions = [];
    user.completedPredictionsCount = 0;
    await saveUserHelper(user);
    res.json({ user, message: 'User reset successful for testing!' });
  } catch (error) {
    res.status(500).json({ error: 'Reset failed' });
  }
});

module.exports = router;
