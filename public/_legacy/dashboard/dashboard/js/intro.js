/* VoltGuard dashboard first-open intro.
   Plays once per browser (localStorage 'voltguard-intro-seen'), then fades into the dashboard.
   Replay: add ?intro=1 to any dashboard URL, or call VGIntro.play().
   When login exists: call VGIntro.reset() on first sign-in (or on every sign-in) so the intro runs after login.
   Skip: click, Space, Enter or Esc. Reduced-motion users never see it. */
(function () {
  var KEY = 'voltguard-intro-seen', DURATION = 5.2, root = document.documentElement;
  function seen() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function mark() { try { localStorage.setItem(KEY, '1'); } catch (e) {} }
  var forced = /[?&]intro=1\b/.test(location.search);
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.VGIntro = {
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} },
    play: function () { start(true); }
  };
  if (reduce && !forced) { mark(); return; }
  if (seen() && !forced) return;
  start(false);

  function start(manual) {
    if (document.getElementById('vgIntro')) return;
    root.classList.add('vg-intro-on');
    var ov = document.createElement('div');
    ov.id = 'vgIntro'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'VoltGuard intro');
    ov.innerHTML = '<canvas></canvas><div class="vgi-mark" role="img" aria-label="VoltGuard"></div>' +
      '<p class="vgi-tag">know before you go near</p><div class="vgi-sub">Fleet Dashboard</div>' +
      '<button type="button" class="vgi-skip">Skip intro</button>';
    root.appendChild(ov);
    var c = ov.querySelector('canvas'), x = c.getContext('2d'), mk = ov.querySelector('.vgi-mark'),
        tg = ov.querySelector('.vgi-tag'), sb = ov.querySelector('.vgi-sub');
    var W, H, D, t0 = performance.now(), last = t0, ph = 0, raf = 0, done = false;
    function ease(t) { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function size() { D = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; c.width = W * D; c.height = H * D; x.setTransform(D, 0, 0, D, 0, 0); }
    addEventListener('resize', size); size();
    function line(pts, col, w, alpha) {
      x.save(); x.globalAlpha = alpha == null ? 1 : alpha; x.strokeStyle = col; x.lineWidth = w; x.lineJoin = 'round'; x.lineCap = 'round';
      x.beginPath(); for (var i = 0; i < pts.length; i++) { i ? x.lineTo(pts[i][0], pts[i][1]) : x.moveTo(pts[i][0], pts[i][1]); }
      x.stroke(); x.restore();
    }
    function draw(now) {
      if (done) return;
      var T = (now - t0) / 1000;
      x.clearRect(0, 0, W, H);
      var cy = H * 0.70, N = 360, K = 2 * Math.PI / (W / 4.4);
      var axisFront = lerp(0, W, ease(T / .7));
      var front = lerp(-W * .1, W * 1.08, ease((T - .15) / 1.5));
      var amp = H * .13 * ease((T - .15) / .6) * lerp(1, .5, ease((T - 1.6) / 1.3));
      var dt = Math.min(.05, (now - last) / 1000); last = now;
      ph += dt * lerp(15, 2.4, ease((T - .6) / 3.2));
      var E = [], B = [], i, px, s, env, mask;
      x.save(); x.strokeStyle = '#e8b84a'; x.lineWidth = 1;
      for (i = 0; i < N; i++) {
        px = W * .04 + W * .92 * i / (N - 1);
        env = ease((px - W * .04) / (W * .14)) * ease((W * .96 - px) / (W * .14));
        mask = ease((front - px) / (W * .07));
        s = Math.sin(K * px - ph) * amp * env * mask;
        E.push([px, cy - s]); B.push([px + s * .16, cy - s * .42]);
        if (i % 6 === 0 && Math.abs(s) > .5) { x.globalAlpha = .2; x.beginPath(); x.moveTo(px, cy); x.lineTo(px, cy - s); x.stroke(); }
      }
      x.restore();
      line([[W * .04, cy], [Math.max(W * .04, Math.min(axisFront, W * .96)), cy]], '#d6a65e', 1.2, .7 * ease(T / .4));
      line(B, '#7fae45', 1.4, .8);
      line(E, '#e8b84a', 2, 1);
      if (T > 2.0) mk.classList.add('go');
      if (T > 3.0) { tg.classList.add('show'); sb.classList.add('show'); }
      if (T > DURATION) return finish();
      raf = requestAnimationFrame(draw);
    }
    function finish() {
      if (done) return; done = true; cancelAnimationFrame(raf);
      removeEventListener('keydown', onKey); removeEventListener('resize', size);
      if (!manual || !seen()) mark();
      root.classList.remove('vg-intro-on');   /* reveal the dashboard underneath */
      ov.classList.add('out');
      setTimeout(function () { if (ov.parentNode) ov.parentNode.removeChild(ov); }, 950);
    }
    function onKey(e) { if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); finish(); } }
    addEventListener('keydown', onKey);
    ov.addEventListener('click', finish);
    raf = requestAnimationFrame(function (n) { t0 = last = n; draw(n); });
  }
})();
