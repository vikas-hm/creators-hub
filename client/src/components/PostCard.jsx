import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';
import { downloadUrl, formatCount } from '../utils';
import CommentSection from './CommentSection';
import ShareSheet from './ShareSheet';
import Avatar from './Avatar';
import AutoVideo from './AutoVideo';
import DoubleTapLike from './DoubleTapLike';
import {
  HeartIcon,
  CommentIcon,
  SendIcon,
  DownloadIcon,
  TrashIcon,
} from './Icons';

// openReel: in the feed, tapping a video opens it in the Reels page
export default function PostCard({ post, currentUserId, onDeleted, openReel = false }) {
  const navigate = useNavigate();
  const isVideo = post.mediaType === 'video';
  const busy = useRef(false);

  const [liked, setLiked] = useState(post.likes.includes(currentUserId));
  const [popped, setPopped] = useState(false);
  const [count, setCount] = useState(post.likes.length);
  const [views, setViews] = useState(post.views || 0);
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [notice, setNotice] = useState('');

  const name = post.user?.name || 'Unknown';
  const username = post.user?.username || 'unknown';
  const isMine = post.user?._id === currentUserId;

  const flash = (message) => {
    setNotice(message);
    setTimeout(() => setNotice(''), 2500);
  };

  // The heart changes at once. If the server says no, it goes back.
  const toggleLike = async () => {
    if (busy.current) return;
    busy.current = true;

    const was = liked;
    setLiked(!was);
    setPopped(!was);
    setCount((c) => c + (was ? -1 : 1));

    try {
      const res = await api.post('/posts/' + post._id + '/like');
      setLiked(res.data.liked);
      setCount(res.data.likes);
    } catch (err) {
      console.log(err);
      setLiked(was);
      setPopped(false);
      setCount((c) => c + (was ? 1 : -1));
    } finally {
      busy.current = false;
    }
  };

  // Double tap only likes. It never takes a like back.
  const likeFromDoubleTap = () => {
    if (!liked) toggleLike();
  };

  const download = () => {
    window.location.href = downloadUrl(post.imageUrl);
  };

  const remove = async () => {
    if (!window.confirm('Delete this post? This cannot be undone.')) return;
    try {
      await api.delete('/posts/' + post._id);
      if (onDeleted) onDeleted(post._id);
    } catch (err) {
      flash(err.response?.data?.message || 'Could not delete the post');
    }
  };

  return (
    <article className="post">
      <div className="post-head">
        <Link className="post-user" to={'/u/' + username}>
          <Avatar user={post.user} />
          <div>
            <strong>{name}</strong>
            <span className="muted">@{username}</span>
          </div>
        </Link>
      </div>

      {isVideo ? (
        <DoubleTapLike
          onLike={likeFromDoubleTap}
          onTap={openReel ? () => navigate('/reels?start=' + post._id) : undefined}
          className="video-wrap"
        >
          <AutoVideo
            key={post._id}
            src={post.imageUrl}
            postId={post._id}
            onViews={setViews}
          />

          {openReel && (
            <Link
              className="reel-badge"
              to={'/reels?start=' + post._id}
              aria-label="Open this reel in Reels"
              title="Open in Reels"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5v14l11-7z" fill="currentColor" />
              </svg>
              Reel
            </Link>
          )}
        </DoubleTapLike>
      ) : (
        <DoubleTapLike onLike={likeFromDoubleTap} className="photo-wrap">
          <img
            className="post-img"
            src={post.imageUrl}
            alt={post.caption || 'Post by ' + name}
            draggable={false}
          />
        </DoubleTapLike>
      )}

      <div className="post-actions">
        <button
          className={'like' + (liked ? ' on' : '') + (popped ? ' pop' : '')}
          onClick={toggleLike}
          aria-pressed={liked}
          aria-label={liked ? 'Unlike' : 'Like'}
          title={liked ? 'Unlike' : 'Like'}
        >
          <HeartIcon filled={liked} />
          <span>{count}</span>
        </button>

        <button
          className="like"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label="Comments"
          title="Comments"
        >
          <CommentIcon />
        </button>

        <button
          className="like"
          onClick={() => setSheet(true)}
          aria-label="Share"
          title="Share"
        >
          <SendIcon />
        </button>

        <button className="like" onClick={download} aria-label="Download" title="Download">
          <DownloadIcon />
        </button>

        {isMine && (
          <button
            className="like danger push-right"
            onClick={remove}
            aria-label="Delete post"
            title="Delete post"
          >
            <TrashIcon />
          </button>
        )}
      </div>

      {isVideo && (
        <p className="views-line">
          {formatCount(views)} {views === 1 ? 'view' : 'views'}
        </p>
      )}

      {notice && <p className="notice" role="status">{notice}</p>}

      {post.caption && (
        <p className="caption">
          <strong>{username}</strong> {post.caption}
        </p>
      )}

      {open && <CommentSection postId={post._id} />}

      {sheet && <ShareSheet postId={post._id} onClose={() => setSheet(false)} />}
    </article>
  );
}