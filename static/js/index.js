/* LatteSim project page.
   Without this script every video is on the page with its own controls.
   With it: clips play while they are on screen, and each .player shows one
   clip at a time, chosen by tabs, moving on to the next when one ends. */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // A pause the visitor asked for must survive scrolling; a pause of ours must not.
  function play(video) {
    if (video.dataset.held === '1') return;
    var started = video.play();
    if (started && started.catch) started.catch(function () {});
  }
  function pause(video) {
    if (video.paused) return;            // no pause event would follow to clear the flag
    video.dataset.byScript = '1';
    video.pause();
  }
  function watchManualPause(video) {
    video.addEventListener('pause', function () {
      if (video.dataset.byScript === '1') { video.dataset.byScript = ''; return; }
      if (!video.ended) video.dataset.held = '1';
    });
    video.addEventListener('play', function () { video.dataset.held = ''; });
  }

  function whenVisible(element, threshold, onChange) {
    if (!('IntersectionObserver' in window)) { onChange(true); return; }
    new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { onChange(entry.isIntersecting); });
    }, { threshold: threshold }).observe(element);
  }

  // ---- stand-alone clips that loop while visible
  document.querySelectorAll('video[data-inview]').forEach(function (video) {
    if (reduceMotion) {
      video.removeAttribute('autoplay');
      video.pause();
      video.controls = true;
      return;
    }
    watchManualPause(video);
    // a clip without `loop` plays once and stays on its last frame, also after scrolling away and back;
    // it has no `autoplay` either, so it starts when it comes into view, not while the page is loading
    if (!video.loop) video.addEventListener('ended', function () { video.dataset.held = '1'; });
    whenVisible(video, 0.25, function (visible) {
      if (visible) play(video); else pause(video);
    });
  });

  // ---- tabbed players
  document.querySelectorAll('[data-player]').forEach(function (player, playerIndex) {
    var clips = Array.prototype.slice.call(player.querySelectorAll('.clip'));
    if (clips.length < 2) return;

    var visible = false;
    var current = 0;
    var tablist = document.createElement('div');
    tablist.className = 'tabs';
    tablist.setAttribute('role', 'tablist');
    tablist.setAttribute('aria-label', player.dataset.player);

    var tabs = clips.map(function (clip, i) {
      var id = 'player' + playerIndex + '-clip' + i;
      var tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'tab';
      tab.id = id + '-tab';
      tab.textContent = clip.dataset.tab;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', id);
      clip.id = id;
      clip.setAttribute('role', 'tabpanel');
      clip.setAttribute('aria-labelledby', tab.id);
      tab.addEventListener('click', function () { select(i, true); });
      tablist.appendChild(tab);
      return tab;
    });

    tablist.addEventListener('keydown', function (event) {
      var step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      var next = (current + step + clips.length) % clips.length;
      select(next, true);
      tabs[next].focus();
    });

    function videoOf(i) { return clips[i].querySelector('video'); }

    function select(i, byVisitor) {
      clips.forEach(function (clip, k) {
        var video = videoOf(k);
        var active = k === i;
        clip.hidden = !active;
        tabs[k].setAttribute('aria-selected', active ? 'true' : 'false');
        tabs[k].tabIndex = active ? 0 : -1;
        if (!active) { pause(video); video.dataset.held = ''; }
      });
      current = i;
      var video = videoOf(i);
      if (byVisitor) video.dataset.held = '';
      try { video.currentTime = 0; } catch (e) {}
      if ((visible || byVisitor) && !reduceMotion) play(video);
    }

    clips.forEach(function (clip, i) {
      var video = videoOf(i);
      video.loop = false;
      watchManualPause(video);
      video.addEventListener('ended', function () {
        if (i === current && !reduceMotion) select((i + 1) % clips.length, false);
      });
    });

    player.insertBefore(tablist, clips[0]);
    player.classList.add('is-tabbed');
    select(0, false);

    whenVisible(player, 0.3, function (isVisible) {
      visible = isVisible;
      var video = videoOf(current);
      if (isVisible && !reduceMotion) play(video); else pause(video);
    });
  });

  // ---- figures open enlarged on the page instead of leaving it
  document.querySelectorAll('.media a[href]').forEach(function (link) {
    var small = link.querySelector('img');
    if (!small) return;
    link.addEventListener('click', function (event) {
      event.preventDefault();
      var box = document.createElement('div');
      box.className = 'lightbox';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', 'Enlarged figure');
      var close = document.createElement('button');
      close.type = 'button';
      close.setAttribute('aria-label', 'Close');
      close.textContent = '\u00d7';
      var big = document.createElement('img');
      big.src = link.getAttribute('href');
      big.alt = small.alt;
      box.appendChild(close);
      box.appendChild(big);
      function shut() {
        document.removeEventListener('keydown', onKey);
        box.remove();
        link.focus();
      }
      function onKey(e) { if (e.key === 'Escape') shut(); }
      box.addEventListener('click', shut);
      document.addEventListener('keydown', onKey);
      document.body.appendChild(box);
      close.focus();
    });
  });

  // ---- copy BibTeX
  document.querySelectorAll('[data-copy]').forEach(function (button) {
    var source = document.getElementById(button.dataset.copy);
    if (!source) { button.hidden = true; return; }
    function selectSource() {
      var range = document.createRange();
      range.selectNodeContents(source);
      var selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
    function say(text) {
      var label = button.dataset.label || (button.dataset.label = button.textContent);
      button.textContent = text;
      setTimeout(function () { button.textContent = label; }, 1800);
    }
    button.addEventListener('click', function () {
      if (!navigator.clipboard) { selectSource(); say('Selected'); return; }
      navigator.clipboard.writeText(source.textContent.trim()).then(
        function () { say('Copied'); },
        function () { selectSource(); say('Selected'); });
    });
  });
})();
