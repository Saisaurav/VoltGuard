(function () {
  var headers = document.querySelectorAll('.feature-header');
  headers.forEach(function (header) {
    var button = header.querySelector('.feature-menu-toggle');
    var nav = header.querySelector('.feature-nav');
    if (!button || !nav) return;

    function setOpen(open) {
      header.classList.toggle('nav-open', open);
      button.setAttribute('aria-expanded', String(open));
    }

    button.addEventListener('click', function () {
      setOpen(button.getAttribute('aria-expanded') !== 'true');
    });
    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        button.focus();
      }
    });
  });

  var stockVideos = document.querySelectorAll('.application-stock-video');
  if (!stockVideos.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  function playStockVideo(video) {
    var art = video.closest('.application-art');
    if (art && !video.getAttribute('data-poster-transition')) {
      video.setAttribute('data-poster-transition', 'true');
      video.addEventListener('playing', function () {
        art.classList.add('is-playing');
      });
    }

    var source = video.querySelector('source[data-src]');
    if (source && !source.getAttribute('src')) {
      source.setAttribute('src', source.getAttribute('data-src'));
      video.load();
    }

    var playback = video.play();
    if (playback && typeof playback.catch === 'function') {
      playback.catch(function (error) {
        if (error.name !== 'AbortError') {
          console.warn('Application stock footage could not autoplay.', error);
        }
      });
    }
  }

  if ('IntersectionObserver' in window) {
    var stockObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          playStockVideo(entry.target);
        } else {
          entry.target.pause();
        }
      });
    }, { rootMargin: '120px 0px' });

    stockVideos.forEach(function (video) {
      stockObserver.observe(video);
    });
  } else {
    stockVideos.forEach(playStockVideo);
  }
})();
