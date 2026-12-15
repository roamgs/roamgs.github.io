(() => {
  'use strict';
  const section = document.getElementById('replays');
  const controls = section.querySelector('.replay-controls');
  const button = document.getElementById('replay-toggle');
  const slider = controls.querySelector('input');
  const count = controls.querySelector('output');
  const dialog = document.getElementById('replay-dialog');
  const player = dialog.querySelector('video');
  const reading = dialog.querySelector('.replay-reading');
  const scenes = [...section.querySelectorAll('.replay-tile')].map(link => ({
    link, video: link.querySelector('video'), scores: link.dataset.coverage.split(',').map(Number),
    score: link.querySelector('.replay-score'), last: 12
  }));
  const master = scenes[0].video;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let wanted = !reduce.matches && !navigator.connection?.saveData;
  let visible = false, loaded = false, active = false, selected = null;
  let animation, previous = 300;

  // The clean sources contain 720 growth frames at 30 Hz and a 3 s final hold.
  // The gallery encodes these at 24 Hz. Choose the first retained frame of each capture.
  const frames = Array.from({length:300}, (_, i) => Math.floor(Math.round(i * 719 / 299) * 24 / 30));
  const timeOf = n => (frames[n - 1] + .01) / 24;
  const captureAt = time => 1 + frames.findLastIndex(frame => frame <= time * 24 + 1e-6);
  const format = n => String(n).padStart(3, '0');

  function coverage(values, checkpoint) {
    if (!checkpoint) return ['—', 'Δ —'];
    const i = checkpoint - 1;
    const change = values[i] - values[i - 1];
    return [values[i].toFixed(2) + '%', i ? `Δ ${change >= 0 ? '+' : ''}${change.toFixed(Math.abs(change) < .005 ? 3 : 2)} pp` : 'Δ —'];
  }
  function show(n) {
    if (n === previous) return;
    previous = n;
    slider.value = n;
    count.textContent = format(n) + ' / 300';
    const checkpoint = Math.floor(n / 25);
    for (const item of scenes) {
      if (item.last === checkpoint) continue;
      item.last = checkpoint;
      const [value, change] = coverage(item.scores, checkpoint);
      item.score.querySelector('b').textContent = value;
      item.score.lastElementChild.textContent = change;
    }
  }
  function load() {
    if (loaded) return;
    loaded = true;
    for (const {link, video} of scenes) {
      video.muted = true;
      video.src = link.href;
    }
  }
  function tick() {
    show(captureAt(master.currentTime));
    animation = requestAnimationFrame(tick);
  }
  function update() {
    const play = wanted && visible && !document.hidden && !dialog.open;
    if (play === active) return;
    active = play;
    button.textContent = play ? 'Pause all' : 'Play all';
    if (!play) {
      cancelAnimationFrame(animation);
      scenes.forEach(item => item.video.pause());
      return;
    }
    load();
    for (const {video} of scenes) {
      video.play().catch(error => {
        if (error.name === 'AbortError' || !active) return;
        wanted = false;
        update();
      });
    }
    tick();
  }
  master.addEventListener('timeupdate', () => {
    if (!active) return;
    for (const {video} of scenes.slice(1)) {
      if (video.readyState >= 2 && !video.seeking && Math.abs(video.currentTime - master.currentTime) > .15) {
        video.currentTime = master.currentTime;
      }
    }
  });
  controls.hidden = false;
  button.addEventListener('click', () => {
    wanted = !active;
    update();
  });
  slider.addEventListener('input', () => {
    const n = Number(slider.value);
    wanted = false;
    update();
    load();
    scenes.forEach(({video}) => { video.currentTime = timeOf(n); });
    show(n);
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }, {threshold:0}).observe(section);
  document.addEventListener('visibilitychange', update);
  reduce.addEventListener('change', () => { wanted = false; update(); });

  function describe() {
    if (!selected) return;
    const n = captureAt(player.currentTime);
    const checkpoint = Math.floor(n / 25);
    const [value, change] = coverage(selected.scores, checkpoint);
    reading.firstElementChild.textContent = format(n) + ' / 300';
    const at = checkpoint ? 'O' + format(checkpoint * 25) + '  ·  ' : '';
    reading.lastElementChild.textContent = at + 'Cov10 ' + value + '   ' + change;
  }
  if (!dialog.showModal) return;
  for (const item of scenes) {
    item.link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      selected = item;
      dialog.querySelector('h3').textContent = item.link.getAttribute('aria-label').slice(6);
      dialog.showModal();
      update();
      player.poster = item.video.poster;
      player.src = item.link.href;
      player.currentTime = loaded ? item.video.currentTime : 0;
      describe();
      player.play().catch(() => {}); // Native controls remain available.
    });
  }
  player.addEventListener('timeupdate', describe);
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) {
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    }
  });
  dialog.addEventListener('close', () => {
    selected = null;
    player.pause();
    player.removeAttribute('src');
    player.load();
    update();
  });
})();
