import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import Avatar from './Avatar';

export default function FollowList({ username, kind, onClose }) {
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;

    api
      .get('/users/' + username + '/network', { params: { type: kind } })
      .then((res) => {
        if (!ignore) setPeople(res.data);
      })
      .catch((err) => console.log(err))
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [username, kind]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const title = kind === 'following' ? 'Following' : 'Followers';

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-grip" />

        <div className="sheet-head">
          <strong>{title}</strong>
          <button type="button" className="mini" onClick={onClose} aria-label="Close" title="Close">
            ×
          </button>
        </div>

        <div className="people-list">
          {loading && <p className="muted-line">Loading...</p>}

          {!loading && people.length === 0 && (
            <p className="muted-line">
              {kind === 'following' ? 'Not following anyone yet.' : 'No followers yet.'}
            </p>
          )}

          {people.map((u) => (
            <Link key={u._id} className="person-row" to={'/u/' + u.username} onClick={onClose}>
              <Avatar user={u} size="small" />
              <span className="meta">
                <strong>{u.name}</strong>
                <span className="muted">@{u.username}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}