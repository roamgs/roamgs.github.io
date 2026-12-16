(() => {
  const section = document.getElementById('scenes');
  const gallery = section.querySelector('details');
  const tiles = [...gallery.querySelectorAll('.scene-tile')];
  const visible = new Set();
  const hover = matchMedia('(hover: hover) and (pointer: fine)');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');

  // A link from the README or the contents rail should reveal the clips.
  // An ordinary visit leaves the gallery folded and makes no MP4 requests.
  function revealFromLink() {
    if (!['#scenes', '#replays'].includes(location.hash)) return;
    gallery.open = true;
    // The previous anchor is still used by some project links.
    if (location.hash === '#replays') section.scrollIntoView({block:'start'});
  }
  addEventListener('hashchange', revealFromLink);
  document.querySelector('#chapters a[href="#scenes"]').addEventListener('click', () => {
    gallery.open = true;
  });
  revealFromLink();

  // Each half-second framing key is [scale, horizontal shift, vertical shift].
  // Keys use the visible bounds of the source frames, including the camera trail.
  // The display returns to the original framing as the scene fills the frame.
  function frameMap(video) {
    const keys = JSON.parse(video.dataset.framing);
    let animation;
    const draw = () => {
      const t = video.currentTime * 2;
      const i = Math.floor(t);
      if (i + 1 >= keys.length || !motion.matches) {
        video.style.transform = '';
        return;
      }
      const [s, x, y] = keys[i].map((v, j) => v + (keys[i + 1][j] - v) * (t - i));
      video.style.transform = `translate(${100*x}%, ${100*y}%) scale(${s})`;
      if (!video.paused) animation = requestAnimationFrame(draw);
    };
    function sync() {
      cancelAnimationFrame(animation);
      draw();
    }
    video.addEventListener('playing', sync);
    video.addEventListener('seeked', sync);
    video.addEventListener('timeupdate', () => {
      if (video.currentTime < .45 && !video.style.transform) sync();
    });
    motion.addEventListener('change', sync);
  }

  function update(tile) {
    const video = tile.querySelector('video');
    if (document.hidden || !gallery.open || !visible.has(tile) || tile.getAttribute('aria-pressed') === 'true') {
      video.pause();
      return;
    }
    video.muted = true;
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    video.play().catch(error => {
      if (error.name === 'NotAllowedError') tile.setAttribute('aria-pressed', 'true');
    });
  }
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
      update(target);
    }
  }, {threshold:0});

  for (const tile of tiles) {
    frameMap(tile.querySelector('video'));
    observer.observe(tile);
    tile.addEventListener('click', () => {
      tile.setAttribute('aria-pressed', String(tile.getAttribute('aria-pressed') !== 'true'));
      update(tile);
    });
    tile.addEventListener('pointerenter', event => {
      if (hover.matches && event.pointerType !== 'touch') tile.classList.add('is-raised');
    });
    tile.addEventListener('pointermove', event => {
      if (!tile.classList.contains('is-raised') || !motion.matches) return;
      const box = tile.getBoundingClientRect();
      tile.style.setProperty('--rx', (4 - 8*(event.clientY-box.top)/box.height) + 'deg');
      tile.style.setProperty('--ry', (8*(event.clientX-box.left)/box.width - 4) + 'deg');
    });
    tile.addEventListener('pointerleave', () => {
      tile.classList.remove('is-raised');
      tile.style.removeProperty('--rx');
      tile.style.removeProperty('--ry');
    });
  }
  const refresh = () => tiles.forEach(update);
  gallery.addEventListener('toggle', refresh);
  document.addEventListener('visibilitychange', refresh);
})();
