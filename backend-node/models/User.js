const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  favoriteTeam: {
    type: String,
    required: true,
    default: 'RCB',
  },
  coinBalance: {
    type: Number,
    default: 500,
  },
  currentStreak: {
    type: Number,
    default: 1,
  },
  longestStreak: {
    type: Number,
    default: 1,
  },
  lastLoginDate: {
    type: Date,
    default: Date.now,
  },
  tier: {
    type: String,
    enum: ['Rookie', 'Pro', 'Elite', 'Savage', 'God-Tier'],
    default: 'Rookie',
  },
  streakShields: {
    type: Number,
    default: 0,
  },
  underdogBuffMultiplier: {
    type: Number,
    default: 1.0,
  },
  completedPredictionsCount: {
    type: Number,
    default: 0,
  },
  predictions: [
    {
      id: String,
      title: String,
      description: String,
      multiplier: Number,
      cost: Number,
      reward: Number,
      risk: String,
      status: {
        type: String,
        enum: ['pending', 'won', 'lost'],
        default: 'pending',
      },
      createdAt: {
        type: Date,
        default: Date.now,
      }
    }
  ]
});

// Calculate Tier based on coin balance and completed predictions
UserSchema.methods.calculateTier = function() {
  const coins = this.coinBalance;
  if (coins >= 5000) {
    this.tier = 'God-Tier';
  } else if (coins >= 2500) {
    this.tier = 'Savage';
  } else if (coins >= 1200) {
    this.tier = 'Elite';
  } else if (coins >= 600) {
    this.tier = 'Pro';
  } else {
    this.tier = 'Rookie';
  }
};

module.exports = mongoose.models.User || mongoose.model('User', UserSchema);
