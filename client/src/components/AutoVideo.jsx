import { useCallback, useEffect, useRef, useState } from 'react';
import useViewCount from '../useViewCount';
import { useSoundOn, setSoundOn } from '../sound';
import { posterUrl, h264Url } from '../utils';
import { VolumeOnIcon, VolumeOffIcon } from './Icons';

// Only one video plays at a time
let playingNow = null;

const HOLD_MS = 250; // hold this long to pause

function PauseGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6" y="5" width="4" height="14" rx="1.2" />
      <rect x="14" y="5" width="4" height="14" rx="1.2" />
    </svg>
  );
}

export default function AutoVideo({ src, postId, onViews, fill = false, showMute = true }) {
  const videoRef = useRef(null);
  const holdTimer = useRef(null);
  const held = useRef(false);
  const holdEndedAt = useRef(0);
  const startPoint = useRef({ x: 0, y: 0 });
  const inView = useRef(false);

  const soundOn = useSoundOn();
  const [source, setSource] = useState(src);
  const [failed, setFailed] = useState(false);
  const [holding, setHolding] = useState(false);
  const [portrait, setPortrait] = useState(null);

  useViewCount(videoRef, postId, !!postId && !failed, onViews);

  const play = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;

    if (playingNow && playingNow !== video) playingNow.pause();
    playingNow = video;

    try {
      await video.play();
    } catch (err) {
      // The browser does not allow sound yet, so play without it
      if (err && err.name === 'NotAllowedError' && !video.muted) {
        video.muted = true;
        setSoundOn(false);
        try {
          await video.play();
        } catch {
          // the person can tap to play
        }
      }
    }
  }, []);

  // Play when the video is on screen, pause when it is not
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const reduce =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const observer = new IntersectionObserver(
      ([entry]) => {
        inView.current = entry.isIntersecting;

        if (entry.isIntersecting) {
          if (!reduce) play();
        } else {
          video.pause();
          if (playingNow === video) playingNow = null;
        }
      },
      { threshold: 0.6 }
    );
    observer.observe(video);

    return () => {
      observer.disconnect();
      video.pause();
      if (playingNow === video) playingNow = null;
    };
  }, [play]);

  // Keep the real video in step with the sound setting
  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = !soundOn;
  }, [soundOn]);

  useEffect(() => () => clearTimeout(holdTimer.current), []);

  const tryFallback = () => {
    const alt = h264Url(src);
    if (source === src && alt !== src) setSource(alt);
    else setFailed(true);
  };

  const onMeta = (e) => {
    const video = e.currentTarget;

    // Sound but no picture: this browser cannot show this kind of video
    if (video.videoWidth === 0) {
      tryFallback();
      return;
    }

    // Tall videos fill the screen. Wide videos sit in the middle on a blurred copy of themselves.
    setPortrait(video.videoWidth / video.videoHeight <= 0.8);

    if (inView.current && video.paused) play();
  };

  // ---- Hold to pause ----
  const onDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    held.current = false;
    startPoint.current = { x: e.clientX, y: e.clientY };

    clearTimeout(holdTimer.current);
    holdTimer.current = setTimeout(() => {
      holdTimer.current = null;
      held.current = true;
      videoRef.current?.pause();
      setHolding(true);
    }, HOLD_MS);
  };

  const onMove = (e) => {
    if (!holdTimer.current) return;
    const moved = Math.hypot(e.clientX - startPoint.current.x, e.clientY - startPoint.current.y);
    // The finger is scrolling, so this is not a hold
    if (moved > 10) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  };

  const release = () => {
    clearTimeout(holdTimer.current);
    holdTimer.current = null;

    if (held.current) {
      held.current = false;
      holdEndedAt.current = Date.now();
      play();
      setHolding(false);
    }
  };

  // A tap never changes the sound. It only starts a video that is paused.
  const onTap = () => {
    if (Date.now() - holdEndedAt.current < 500) return;
    const video = videoRef.current;
    if (video && video.paused) play();
  };

  const poster = posterUrl(src);
  const boxStyle = poster ? { '--poster': 'url("' + poster + '")' } : undefined;
  const boxClass =
    'auto-video' + (fill ? ' fill' : '') + (fill && portrait === false ? ' letterbox' : '');

  if (failed) {
    return (
      <div className={boxClass + ' broken'}>
        {poster && (
          <img
            src={poster}
            alt=""
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        )}
        <p>
          This video cannot be played in your browser right now. Try again in a minute, or
          download it to watch.
        </p>
      </div>
    );
  }

  return (
    <div className={boxClass} style={boxStyle}>
      <video
        ref={videoRef}
        src={source}
        poster={poster || undefined}
        loop
        playsInline
        muted={!soundOn}
        preload="metadata"
        title="Hold to pause. Double-tap to like."
        onLoadedMetadata={onMeta}
        onError={tryFallback}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={release}
        onContextMenu={(e) => e.preventDefault()}
        onClick={onTap}
      />

      {holding && (
        <div className="reel-flash hold" aria-hidden="true">
          <PauseGlyph />
        </div>
      )}

      {showMute && (
        <button
          type="button"
          className="video-mute"
          onClick={() => setSoundOn(!soundOn)}
          aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'}
          aria-pressed={soundOn}
          title={soundOn ? 'Turn sound off' : 'Turn sound on'}
        >
          {soundOn ? <VolumeOnIcon /> : <VolumeOffIcon />}
        </button>
      )}
    </div>
  );
}