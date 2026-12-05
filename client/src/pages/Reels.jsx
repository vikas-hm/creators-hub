import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api';
import Topbar from '../components/Topbar';
import ShareSheet from '../components/ShareSheet';
import AutoVideo from '../components/AutoVideo';
import DoubleTapLike from '../components/DoubleTapLike';
import { useSoundOn, setSoundOn } from '../sound';
import { downloadUrl, formatCount } from '../utils';
import {
  HeartIcon,
  SendIcon,
  DownloadIcon,
  VolumeOnIcon,
  VolumeOffIcon,
  ArrowLeftIcon,
} from '../components/Icons';

function Reel({ post, currentUserId }) {
  const soundOn = useSoundOn();
  const busy = useRef(false);

  const [liked, setLiked] = useState(post.likes.includes(currentUserId));
  const [popped, setPopped] = useState(false);
  const [count, setCount] = useState(post.likes.length);
  const [views, setViews] = useState(post.views || 0);
  const [sheet, setSheet] = useState(false);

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

  const username = post.user?.username || 'unknown';

  return (
    <section className="reel" id={'reel-' + post._id}>
      <div className="reel-frame">
        <DoubleTapLike onLike={likeFromDoubleTap} className="tap-fill">
          <AutoVideo
            src={post.imageUrl}
            postId={post._id}
            onViews={setViews}
            fill
            showMute={false}
          />
        </DoubleTapLike>

        <div className="reel-info">
          <Link to={'/u/' + username}>@{username}</Link>
          <span className="reel-views">
            {formatCount(views)} {views === 1 ? 'view' : 'views'}
          </span>
          {post.caption && <p>{post.caption}</p>}
        </div>

        <div className="reel-side">
          <button
            className={'reel-btn' + (liked ? ' on' : '') + (popped ? ' pop' : '')}
            onClick={toggleLike}
            aria-pressed={liked}
            aria-label={liked ? 'Unlike' : 'Like'}
            title={liked ? 'Unlike' : 'Like'}
          >
            <HeartIcon filled={liked} />
            <span>{count}</span>
          </button>

          <button
            className="reel-btn"
            onClick={() => setSheet(true)}
            aria-label="Share"
            title="Share"
          >
            <SendIcon />
          </button>

          <button
            className="reel-btn"
            onClick={() => {
              window.location.href = downloadUrl(post.imageUrl);
            }}
            aria-label="Download"
            title="Download"
          >
            <DownloadIcon />
          </button>

          <button
            className="reel-btn"
            onClick={() => setSoundOn(!soundOn)}
            aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'}
            title={soundOn ? 'Turn sound off' : 'Turn sound on'}
          >
            {soundOn ? <VolumeOnIcon /> : <VolumeOffIcon />}
          </button>
        </div>

        {sheet && <ShareSheet postId={post._id} onClose={() => setSheet(false)} />}
      </div>
    </section>
  );
}

export default function Reels() {
  const navigate = useNavigate();
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  const [params] = useSearchParams();
  const start = params.get('start');
  const owner = params.get('user');

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const scrolled = useRef(false);

  useEffect(() => {
    if (!token) return;
    let ignore = false;

    async function load() {
      try {
        let list;

        if (owner) {
          // Opened from a profile: only that person's reels, newest first
          const res = await api.get('/posts/user/' + owner);
          list = res.data.filter((p) => p.mediaType === 'video');
        } else {
          const res = await api.get('/posts/reels');
          list = res.data;

          // The reel that was tapped in the feed may be older than the latest 30
          if (start && !list.some((p) => p._id === start)) {
            try {
              const one = await api.get('/posts/' + start);
              if (one.data.mediaType === 'video') list = [one.data, ...list];
            } catch {
              // that reel was deleted, show the others
            }
          }
        }

        if (!ignore) setPosts(list);
      } catch (err) {
        console.log(err);
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    load();

    return () => {
      ignore = true;
    };
  }, [token, start, owner]);

  // Jump to the reel that was tapped
  useEffect(() => {
    if (loading || !start || scrolled.current) return;
    const el = document.getElementById('reel-' + start);
    if (el) {
      el.scrollIntoView({ block: 'start', behavior: 'instant' });
      scrolled.current = true;
    }
  }, [loading, posts, start]);

  if (!token) return <Navigate to="/login" />;

  const goBack = () => {
    if (owner) navigate('/u/' + owner + '?tab=reels');
    else navigate(-1);
  };

  return (
    <div className="reels-page">
      <Topbar />

      {start && (
        <button
          type="button"
          className="reel-back"
          onClick={goBack}
          aria-label="Back"
          title="Back"
        >
          <ArrowLeftIcon />
        </button>
      )}

      <div className="reels">
        {loading && <p className="reels-msg">Loading reels...</p>}

        {!loading && posts.length === 0 && (
          <p className="reels-msg">
            No reels yet. Publish a short video from the feed and it will show up here.
          </p>
        )}

        {posts.map((post) => (
          <Reel key={post._id} post={post} currentUserId={user?.id} />
        ))}
      </div>
    </div>
  );
}