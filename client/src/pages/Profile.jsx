import { useEffect, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import api from '../api';
import Topbar from '../components/Topbar';
import Avatar from '../components/Avatar';
import FollowList from '../components/FollowList';
import { GridIcon, ReelsIcon, HeartIcon, MailIcon, ShareIcon } from '../components/Icons';
import { thumbUrl, formatCount } from '../utils';

function GridItem({ post, to, tall = false }) {
  const [broken, setBroken] = useState(false);
  const video = post.mediaType === 'video';

  return (
    <Link
      className={'grid-item' + (tall ? ' tall' : '')}
      to={to}
      aria-label={
        (video ? 'Video' : 'Photo') +
        (video ? ', ' + (post.views || 0) + ' views' : '') +
        (post.caption ? ': ' + post.caption : '')
      }
    >
      {broken ? (
        <span className="tile-fallback" />
      ) : (
        <img
          src={thumbUrl(post.imageUrl, post.mediaType, tall ? 'tall' : 'square')}
          alt=""
          loading="lazy"
          onError={() => setBroken(true)}
        />
      )}

      {video && !tall && (
        <span className="tile-video" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
      )}

      {tall && (
        <span className="tile-views" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 5v14l11-7z" />
          </svg>
          {formatCount(post.views || 0)}
        </span>
      )}

      {!tall && (
        <span className="tile-hover" aria-hidden="true">
          <HeartIcon filled />
          {post.likes.length}
        </span>
      )}
    </Link>
  );
}

function ProfileView({ username, initialTab }) {
  const token = localStorage.getItem('token');
  const myId = JSON.parse(localStorage.getItem('user') || 'null')?.id;

  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [status, setStatus] = useState('loading');
  const [following, setFollowing] = useState(false);
  const [followers, setFollowers] = useState(0);
  const [tab, setTab] = useState(initialTab);
  const [list, setList] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!token) return;
    let ignore = false;

    Promise.all([
      api.get('/users/' + username),
      api.get('/posts/user/' + username),
    ])
      .then(([p, ps]) => {
        if (ignore) return;
        setProfile(p.data);
        setPosts(ps.data);
        setFollowers(p.data.followers.length);
        setFollowing(p.data.followers.includes(myId));
        setStatus('ready');
      })
      .catch(() => {
        if (!ignore) setStatus('missing');
      });

    return () => {
      ignore = true;
    };
  }, [username, token, myId]);

  if (!token) return <Navigate to="/login" />;

  const flash = (message) => {
    setNotice(message);
    setTimeout(() => setNotice(''), 2500);
  };

  const toggleFollow = async () => {
    try {
      const res = await api.post('/users/' + profile._id + '/follow');
      setFollowing(res.data.following);
      setFollowers((n) => n + (res.data.following ? 1 : -1));
    } catch (err) {
      console.log(err);
    }
  };

  const shareProfile = async () => {
    const link = window.location.origin + '/u/' + profile.username;

    if (navigator.share) {
      try {
        await navigator.share({ title: profile.name + ' on Creators Hub', url: link });
      } catch {
        // the share menu was closed
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(link);
      flash('Profile link copied');
    } catch {
      flash('Could not copy the link');
    }
  };

  const isMe = profile?._id === myId;
  const reels = posts.filter((p) => p.mediaType === 'video');
  const shown = tab === 'reels' ? reels : posts;

  return (
    <div>
      <Topbar />
      <main className="home-main">
        {status === 'loading' && <p className="sub">Loading profile...</p>}

        {status === 'missing' && (
          <div className="empty">
            <p>We could not find @{username}. <Link to="/">Back to the feed</Link></p>
          </div>
        )}

        {status === 'ready' && (
          <>
            <section className="ig-head">
              <div className="ig-avatar">
                <Avatar user={profile} size="big" />
              </div>

              <div className="ig-top">
                <h2 className="ig-username">@{profile.username}</h2>
                <ul className="ig-stats">
                  <li>
                    <strong>{posts.length}</strong>
                    <span>posts</span>
                  </li>
                  <li>
                    <button type="button" onClick={() => setList('followers')}>
                      <strong>{followers}</strong>
                      <span>followers</span>
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => setList('following')}>
                      <strong>{profile.following.length}</strong>
                      <span>following</span>
                    </button>
                  </li>
                </ul>
              </div>

              <div className="ig-bio">
                <strong>{profile.name}</strong>
                {profile.bio && <p>{profile.bio}</p>}
              </div>

              <div className="ig-actions">
                {isMe ? (
                  <>
                    <Link className="ig-btn" to="/settings">Edit profile</Link>
                    <button
                      type="button"
                      className="ig-btn square"
                      onClick={shareProfile}
                      aria-label="Share profile"
                      title="Share profile"
                    >
                      <ShareIcon />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className={'ig-btn' + (following ? '' : ' primary')}
                      onClick={toggleFollow}
                      aria-pressed={following}
                    >
                      {following ? 'Following' : 'Follow'}
                    </button>
                    <Link className="ig-btn" to={'/messages/' + profile.username}>
                      <MailIcon />
                      Message
                    </Link>
                    <button
                      type="button"
                      className="ig-btn square"
                      onClick={shareProfile}
                      aria-label="Share profile"
                      title="Share profile"
                    >
                      <ShareIcon />
                    </button>
                  </>
                )}
              </div>
            </section>

            {notice && <p className="success" role="status">{notice}</p>}

            <div className="ig-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'posts'}
                aria-label="Posts"
                title="Posts"
                className={tab === 'posts' ? 'on' : ''}
                onClick={() => setTab('posts')}
              >
                <GridIcon />
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'reels'}
                aria-label="Reels"
                title="Reels"
                className={tab === 'reels' ? 'on' : ''}
                onClick={() => setTab('reels')}
              >
                <ReelsIcon />
              </button>
            </div>

            {shown.length === 0 ? (
              <div className="empty" style={{ marginTop: 16 }}>
                <p>
                  {tab === 'reels'
                    ? isMe
                      ? 'Your videos show up here as reels.'
                      : 'No reels yet.'
                    : isMe
                      ? 'Share your first photo or video from Home.'
                      : 'No posts yet.'}
                </p>
              </div>
            ) : (
              <div className={'ig-grid' + (tab === 'reels' ? ' tall-grid' : '')}>
                {shown.map((post) => (
                  <GridItem
                    key={post._id}
                    post={post}
                    tall={tab === 'reels'}
                    to={
                      tab === 'reels'
                        ? '/reels?start=' + post._id + '&user=' + profile.username
                        : '/u/' + profile.username + '/posts?start=' + post._id
                    }
                  />
                ))}
              </div>
            )}
          </>
        )}

        {list && profile && (
          <FollowList
            username={profile.username}
            kind={list}
            onClose={() => setList(null)}
          />
        )}
      </main>
    </div>
  );
}

export default function Profile() {
  const { username } = useParams();
  const [params] = useSearchParams();

  return (
    <ProfileView
      key={username}
      username={username}
      initialTab={params.get('tab') === 'reels' ? 'reels' : 'posts'}
    />
  );
}