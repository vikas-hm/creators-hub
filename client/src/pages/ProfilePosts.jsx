import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api from '../api';
import Topbar from '../components/Topbar';
import PostCard from '../components/PostCard';
import { ArrowLeftIcon } from '../components/Icons';

const CHUNK = 10; // how many posts are added each time you reach the bottom

function PostsView({ username, start }) {
  const navigate = useNavigate();
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');

  const [posts, setPosts] = useState([]);
  const [status, setStatus] = useState('loading');
  const [shown, setShown] = useState(CHUNK);
  const sentinel = useRef(null);
  const touched = useRef(false);

  useEffect(() => {
    if (!token) return;
    let ignore = false;

    api
      .get('/posts/user/' + username)
      .then((res) => {
        if (ignore) return;
        const list = res.data;
        const index = list.findIndex((p) => p._id === start);

        setPosts(list);
        // Show every post above the tapped one, and a few below it
        setShown(Math.max(CHUNK, index + CHUNK + 1));
        setStatus('ready');
      })
      .catch(() => {
        if (!ignore) setStatus('missing');
      });

    return () => {
      ignore = true;
    };
  }, [username, token, start]);

  // Load more posts when you reach the bottom
  useEffect(() => {
    const el = sentinel.current;
    if (!el || shown >= posts.length) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setShown((n) => n + CHUNK);
      },
      { rootMargin: '600px' }
    );
    observer.observe(el);

    return () => observer.disconnect();
  }, [shown, posts.length, status]);

  // Scroll to the post that was tapped. Pictures load late and push things down,
  // so it tries a few times, until you start scrolling yourself.
  useEffect(() => {
    if (status !== 'ready' || !start) return;

    const mark = () => {
      touched.current = true;
    };
    window.addEventListener('wheel', mark, { passive: true });
    window.addEventListener('touchstart', mark, { passive: true });
    window.addEventListener('keydown', mark);

    const go = () => {
      if (touched.current) return;
      document.getElementById('post-' + start)?.scrollIntoView({ block: 'start' });
    };
    const timers = [0, 150, 400, 900, 1600].map((ms) => setTimeout(go, ms));

    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('wheel', mark);
      window.removeEventListener('touchstart', mark);
      window.removeEventListener('keydown', mark);
    };
  }, [status, start]);

  if (!token) return <Navigate to="/login" />;

  const goBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/u/' + username);
  };

  const removePost = (id) => setPosts((list) => list.filter((p) => p._id !== id));

  return (
    <div>
      <Topbar />
      <main className="home-main">
        <div className="sub-head">
          <button
            type="button"
            className="chat-back"
            onClick={goBack}
            aria-label="Back"
            title="Back"
          >
            <ArrowLeftIcon />
          </button>
          <div className="sub-head-text">
            <strong>Posts</strong>
            <span className="muted">@{username}</span>
          </div>
        </div>

        {status === 'loading' && <p className="sub">Loading posts...</p>}

        {status === 'missing' && (
          <div className="empty">
            <p>We could not find @{username}. <Link to="/">Back to the feed</Link></p>
          </div>
        )}

        {status === 'ready' && posts.length === 0 && (
          <div className="empty">
            <p>No posts yet.</p>
          </div>
        )}

        {status === 'ready' &&
          posts.slice(0, shown).map((post) => (
            <div className="feed-item" id={'post-' + post._id} key={post._id}>
              <PostCard post={post} currentUserId={user?.id} onDeleted={removePost} />
            </div>
          ))}

        {status === 'ready' && shown < posts.length && (
          <div ref={sentinel} className="feed-more">Loading more...</div>
        )}

        {status === 'ready' && posts.length > 0 && shown >= posts.length && (
          <p className="feed-end">You have seen all posts by @{username}.</p>
        )}
      </main>
    </div>
  );
}

export default function ProfilePosts() {
  const { username } = useParams();
  const [params] = useSearchParams();

  return <PostsView key={username} username={username} start={params.get('start')} />;
}