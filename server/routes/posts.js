const express = require('express');
const Post = require('../models/Post');
const Comment = require('../models/Comment');
const User = require('../models/User');
const auth = require('../middleware/auth');
const cloudinary = require('../config/cloudinary');
const Challenge = require('../models/Challenge');
const notify = require('../utils/notify');
const View = require('../models/View');
const { handleUpload, saveMedia, uploadErrorMessage } = require('../utils/media');

const router = express.Router();

// Create a post with a photo or video (login needed)
router.post('/', auth, handleUpload, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Choose a photo or a video' });
    }

    let challengeId = null;
    if (req.body.challengeId) {
      const challenge = await Challenge.findById(req.body.challengeId);
      if (!challenge || challenge.endsAt < new Date()) {
        return res.status(400).json({ message: 'This challenge has ended' });
      }
      challengeId = challenge._id;
    }

    const media = await saveMedia(req.file);

    const post = await Post.create({
      user: req.userId,
      imageUrl: media.url,
      mediaType: media.type,
      publicId: media.publicId,
      challenge: challengeId,
      caption: (req.body.caption || '').slice(0, 500),
    });

    res.status(201).json(post);
  } catch (err) {
    console.log('Upload error:', err.message || err);
    const { status, message } = uploadErrorMessage(err);
    res.status(status).json({ message });
  }
});

// Feed: newest posts first (anyone can see)
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = 10;

    const posts = await Post.find()
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('user', 'name username avatar');

    res.json(posts);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// All posts of one user (anyone can see)
router.get('/user/:username', async (req, res) => {
  try {
    const user = await User.findOne({ username: req.params.username.toLowerCase() });
    if (!user) return res.status(404).json({ message: 'User not found' });

    const posts = await Post.find({ user: user._id })
      .sort({ createdAt: -1 })
      .populate('user', 'name username avatar');
    res.json(posts);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Reels: only video posts, newest first (anyone can see)
router.get('/reels', async (req, res) => {
  try {
    const posts = await Post.find({ mediaType: 'video' })
      .sort({ createdAt: -1 })
      .limit(30)
      .populate('user', 'name username avatar');
    res.json(posts);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Like or unlike a post (login needed)
router.post('/:id/like', auth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    const index = post.likes.findIndex((id) => id.toString() === req.userId);
    if (index === -1) {
      post.likes.push(req.userId);
    } else {
      post.likes.splice(index, 1);
    }
    await post.save();

    if (index === -1) {
      await notify({ recipient: post.user, sender: req.userId, type: 'like', post: post._id });
    }

    res.json({ likes: post.likes.length, liked: index === -1 });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete my own post (login needed)
router.delete('/:id', auth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });
    if (post.user.toString() !== req.userId) {
      return res.status(403).json({ message: 'You can delete only your own post' });
    }

    if (post.publicId) {
      try {
        await cloudinary.uploader.destroy(post.publicId, { resource_type: post.mediaType });
      } catch (err) {
        console.log('Cloudinary delete error:', err.message);
      }
    }

    await Comment.deleteMany({ post: post._id });
    await post.deleteOne();
    res.json({ message: 'Post deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Add a comment or a reply (login needed)
router.post('/:id/comments', auth, async (req, res) => {
  try {
    const text = (req.body.text || '').trim().slice(0, 300);
    if (!text) return res.status(400).json({ message: 'Comment text is required' });

    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    let parentId = null;
    let replyTo = null;

    if (req.body.parentId) {
      const target = await Comment.findById(req.body.parentId);
      if (!target || target.post.toString() !== post._id.toString()) {
        return res.status(400).json({ message: 'Comment not found' });
      }
      // Replies are one level deep: a reply to a reply stays under the main comment
      parentId = target.parent || target._id;
      replyTo = target.user;
    }

    const comment = await Comment.create({
      post: post._id,
      user: req.userId,
      text,
      parent: parentId,
    });

    if (replyTo) {
      await notify({
        recipient: replyTo,
        sender: req.userId,
        type: 'reply',
        post: post._id,
        comment: comment._id,
      });
    }

    if (!replyTo || replyTo.toString() !== post.user.toString()) {
      await notify({ recipient: post.user, sender: req.userId, type: 'comment', post: post._id });
    }

    res.status(201).json(comment);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// See all comments of a post, oldest first (anyone can see)
router.get('/:id/comments', async (req, res) => {
  try {
    const comments = await Comment.find({ post: req.params.id })
      .sort({ createdAt: 1 })
      .populate('user', 'name username avatar');
    res.json(comments);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Like or unlike a comment (login needed)
router.post('/comments/:commentId/like', auth, async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.commentId);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });

    const index = comment.likes.findIndex((id) => id.toString() === req.userId);
    if (index === -1) {
      comment.likes.push(req.userId);
    } else {
      comment.likes.splice(index, 1);
    }
    await comment.save();

    if (index === -1) {
      await notify({
        recipient: comment.user,
        sender: req.userId,
        type: 'comment_like',
        post: comment.post,
        comment: comment._id,
      });
    }

    res.json({ likes: comment.likes.length, liked: index === -1 });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Count a view of a video (login needed). One view per person every 30 minutes.
const VIEW_COOLDOWN = 30 * 60 * 1000;

router.post('/:id/view', auth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id).select('mediaType views');
    if (!post) return res.status(404).json({ message: 'Post not found' });
    if (post.mediaType !== 'video') return res.json({ views: post.views || 0 });

    const now = new Date();
    const cutoff = new Date(now.getTime() - VIEW_COOLDOWN);
    let counted = false;

    const existing = await View.findOne({ post: post._id, user: req.userId });

    if (!existing) {
      try {
        await View.create({ post: post._id, user: req.userId, lastAt: now });
        counted = true;
      } catch (err) {
        // 11000 means another request counted it at the same moment
        if (err.code !== 11000) throw err;
      }
    } else if (existing.lastAt < cutoff) {
      const result = await View.updateOne(
        { _id: existing._id, lastAt: { $lt: cutoff } },
        { lastAt: now }
      );
      counted = result.modifiedCount > 0;
    }

    if (counted) {
      const updated = await Post.findByIdAndUpdate(
        post._id,
        { $inc: { views: 1 } },
        { new: true }
      ).select('views');
      return res.json({ views: updated.views });
    }

    res.json({ views: post.views || 0 });
  } catch (err) {
    console.log('View error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// One post by id, used for share links (anyone can see). Keep this last.
router.get('/:id', async (req, res) => {
  try {
    const post = await Post.findById(req.params.id).populate('user', 'name username avatar');
    if (!post) return res.status(404).json({ message: 'Post not found' });
    res.json(post);
  } catch (err) {
    res.status(404).json({ message: 'Post not found' });
  }
});

module.exports = router;