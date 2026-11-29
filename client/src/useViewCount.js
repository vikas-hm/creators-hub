import { useEffect, useRef } from 'react';
import api from './api';

const WATCH_MS = 2000; // the video must really play this long to count

// Counts one view after the video has played for 2 seconds
export default function useViewCount(videoRef, postId, enabled, onCount) {
  const counted = useRef(false);
  const timer = useRef(null);
  const callback = useRef(onCount);

  useEffect(() => {
    callback.current = onCount;
  }, [onCount]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !enabled) return;

    counted.current = false;

    const stop = () => {
      clearTimeout(timer.current);
      timer.current = null;
    };

    const start = () => {
      if (counted.current || timer.current) return;

      timer.current = setTimeout(async () => {
        timer.current = null;
        if (counted.current || video.paused) return;

        counted.current = true;
        try {
          const res = await api.post('/posts/' + postId + '/view');
          if (callback.current) callback.current(res.data.views);
        } catch {
          counted.current = false;
        }
      }, WATCH_MS);
    };

    video.addEventListener('playing', start);
    video.addEventListener('pause', stop);
    video.addEventListener('waiting', stop);
    video.addEventListener('ended', stop);
    if (!video.paused) start();

    return () => {
      stop();
      video.removeEventListener('playing', start);
      video.removeEventListener('pause', stop);
      video.removeEventListener('waiting', stop);
      video.removeEventListener('ended', stop);
    };
  }, [videoRef, postId, enabled]);
}