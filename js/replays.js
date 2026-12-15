(() => {
  // Load a clip only as it enters the gallery. No controls cover the map.
  const visible = new Set();
  const update = video => {
    if (document.hidden || !visible.has(video)) {
      video.pause();
      return;
    }
    video.muted = true;
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    video.play().catch(() => {}); // Leave the poster visible if autoplay is blocked.
  };
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
      update(target);
    }
  });
  document.querySelectorAll('#replays video').forEach(video => {
    observer.observe(video);
    video.addEventListener('click', () => video.paused ? update(video) : video.pause());
  });
  document.addEventListener('visibilitychange', () => visible.forEach(update));
})();
