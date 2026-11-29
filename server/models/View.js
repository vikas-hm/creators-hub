const mongoose = require('mongoose');

// Remembers who watched which video recently, so one person cannot add many views in a row.
// Records delete themselves after one day.
const viewSchema = new mongoose.Schema({
  post: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  lastAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 },
});

viewSchema.index({ post: 1, user: 1 }, { unique: true });

module.exports = mongoose.model('View', viewSchema);