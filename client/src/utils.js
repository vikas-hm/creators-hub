// Makes Cloudinary send the file as a download
export function downloadUrl(url) {
  if (url.includes('/upload/')) {
    return url.replace('/upload/', '/upload/fl_attachment/');
  }
  return url;
}

// Opens the phone share sheet, or copies the link on a laptop
export async function sharePost(postId, caption) {
  const link = window.location.origin + '/p/' + postId;

  if (navigator.share) {
    try {
      await navigator.share({
        title: 'Creators Hub',
        text: caption || 'Check out this post',
        url: link,
      });
      return 'shared';
    } catch {
      return 'cancelled';
    }
  }

  try {
    await navigator.clipboard.writeText(link);
    return 'copied';
  } catch {
    return 'failed';
  }
}

// "3 days left", "5 hours left", "Ended"
export function timeLeft(endsAt) {
  const ms = new Date(endsAt).getTime() - Date.now();
  if (ms <= 0) return 'Ended';

  const mins = Math.floor(ms / 60000);
  const days = Math.floor(mins / 1440);
  if (days >= 1) return days + (days === 1 ? ' day left' : ' days left');

  const hours = Math.floor(mins / 60);
  if (hours >= 1) return hours + (hours === 1 ? ' hour left' : ' hours left');

  return Math.max(mins, 1) + ' min left';
}

// 950 -> "950", 1234 -> "1.2K", 2500000 -> "2.5M"
export function formatCount(n) {
  const value = Number(n) || 0;
  if (value < 1000) return String(value);
  if (value < 1000000) return (value / 1000).toFixed(value < 10000 ? 1 : 0).replace(/\.0$/, '') + 'K';
  return (value / 1000000).toFixed(value < 10000000 ? 1 : 0).replace(/\.0$/, '') + 'M';
}

// A small picture for grids. Saves bandwidth on the free Cloudinary plan.
// shape: 'square' for the posts grid, 'tall' for the reels grid
export function thumbUrl(url, mediaType, shape = 'square') {
  if (!url || !url.includes('/upload/')) return url;

  const size = shape === 'tall' ? 'w_360,h_640' : 'w_400,h_400';

  if (mediaType === 'video') {
    // A picture taken from the first moment of the video
    return url
      .replace('/upload/', '/upload/so_0,c_fill,' + size + ',q_auto/')
      .replace(/\.[a-z0-9]+(\?.*)?$/i, '.jpg');
  }

  return url.replace('/upload/', '/upload/c_fill,' + size + ',q_auto,f_auto/');
}

// A picture from the first moment of a video, in its own shape
export function posterUrl(url) {
  if (!url || !url.includes('/upload/')) return '';
  return url
    .replace('/upload/', '/upload/so_0,q_auto/')
    .replace(/\.[a-z0-9]+(\?.*)?$/i, '.jpg');
}

// A version of a video that every browser can play (H.264)
export function h264Url(url) {
  if (!url || !url.includes('/upload/')) return url;
  return url
    .replace('/upload/', '/upload/f_mp4,vc_h264,q_auto/')
    .replace(/\.[a-z0-9]+(\?.*)?$/i, '.mp4');
}