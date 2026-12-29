(function () {
  'use strict';

  // Header border/shadow once the page scrolls.
  var header = document.querySelector('.site-header');
  var onScroll = function () {
    if (!header) return;
    header.classList.toggle('scrolled', window.scrollY > 12);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // Light / dark theme toggle. The initial data-theme is set inline in <head>
  // from localStorage or prefers-color-scheme to avoid a flash.
  (function initThemeToggle() {
    var root = document.documentElement;
    var toggle = document.getElementById('theme-toggle');
    if (!toggle) return;

    function currentTheme() {
      return root.dataset.theme === 'light' ? 'light' : 'dark';
    }

    function applyTheme(theme) {
      root.dataset.theme = theme;
      var next = theme === 'light' ? 'dark' : 'light';
      var label = 'Switch to ' + next + ' theme';
      toggle.setAttribute('aria-label', label);
      toggle.setAttribute('title', label);
      toggle.setAttribute('aria-pressed', theme === 'light' ? 'true' : 'false');
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', theme === 'light' ? '#f6f8fc' : '#0b0d14');
      document.dispatchEvent(new CustomEvent('coco-themechange', { detail: { theme: theme } }));
    }

    applyTheme(currentTheme());
    function toggleTheme() {
      var next = currentTheme() === 'light' ? 'dark' : 'light';
      try {
        localStorage.setItem('coco-theme', next);
      } catch (err) { /* storage can be disabled */ }
      applyTheme(next);
    }
    toggle.addEventListener('click', function () {
      var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (typeof document.startViewTransition !== 'function' || reduceMotion) {
        toggleTheme();
        return;
      }
      var rect = toggle.getBoundingClientRect();
      root.style.setProperty(
        '--theme-origin',
        (rect.left + rect.width / 2) + 'px ' + (rect.top + rect.height / 2) + 'px'
      );
      document.startViewTransition(toggleTheme);
    });
  })();

  // Theme-aware screenshots: every screenshot has a dark and light copy.
  function currentThemeName() {
    return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  }
  var reduceMotionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function prefersReducedMotion() {
    return !!(reduceMotionQuery && reduceMotionQuery.matches);
  }
  var showcaseTablist = document.querySelector('.showcase-tabs');
  var showcaseIndicator = showcaseTablist ? showcaseTablist.querySelector('.tab-indicator') : null;
  var showcaseTabs = Array.prototype.slice.call(document.querySelectorAll('.showcase-tabs .tab'));
  var showcaseActiveTab = document.querySelector('.showcase-tabs .tab.is-active') || showcaseTabs[0] || null;
  var showcaseImg = document.getElementById('showcase-img');
  var showcaseButton = document.getElementById('showcase-shot');
  var showcaseTitle = document.getElementById('showcase-title');
  var showcaseCaption = document.getElementById('showcase-caption');
  var showcaseStage = document.getElementById('showcase-stage');
  var anatomyLines = document.getElementById('anatomy-lines');
  var anatomyHotspots = document.getElementById('anatomy-hotspots');
  var anatomyPanel = document.getElementById('anatomy-panel');
  var anatomyCallout = document.getElementById('anatomy-callout');
  var showcaseGhost = null;
  var showcaseShotRequest = 0;
  var showcaseResizeObserver = null;

  function syncShowcaseStage() {
    if (!showcaseStage || !showcaseImg) return;
    var width = showcaseImg.naturalWidth || 1600;
    var height = showcaseImg.naturalHeight || 1001;
    if (!width || !height) return;
    var ratio = width / height;
    showcaseStage.style.aspectRatio = width + ' / ' + height;
    showcaseStage.style.maxWidth = Math.round(690 * ratio) + 'px';
    positionAnatomyLine();
  }

  function shotForTab(tab) {
    return currentThemeName() === 'light'
      ? (tab.dataset.shotLight || tab.dataset.shot)
      : tab.dataset.shot;
  }

  function removeShowcaseGhost() {
    if (!showcaseGhost) return;
    if (showcaseGhost._fade) showcaseGhost._fade.cancel();
    if (showcaseGhost.parentNode) showcaseGhost.parentNode.removeChild(showcaseGhost);
    showcaseGhost = null;
  }

  function setShowcaseShot(shot, animate) {
    if (!showcaseImg) return;
    var request = ++showcaseShotRequest;
    removeShowcaseGhost();
    var canAnimate = animate && !prefersReducedMotion() && typeof showcaseImg.animate === 'function';
    if (!canAnimate) {
      showcaseImg.src = shot;
      return;
    }
    var preload = new Image();
    preload.onload = function () {
      if (request !== showcaseShotRequest || !showcaseImg) return;
      var previousSrc = showcaseImg.currentSrc || showcaseImg.src;
      if (previousSrc && showcaseButton) {
        var ghost = document.createElement('img');
        ghost.className = 'shot-ghost';
        ghost.alt = '';
        ghost.setAttribute('aria-hidden', 'true');
        ghost.src = previousSrc;
        showcaseButton.appendChild(ghost);
        showcaseGhost = ghost;
        ghost._fade = ghost.animate(
          [{ opacity: 1 }, { opacity: 0 }],
          { duration: 420, easing: 'cubic-bezier(0.22, 0.8, 0.25, 1)', fill: 'forwards' }
        );
        ghost._fade.onfinish = function () {
          if (showcaseGhost === ghost) removeShowcaseGhost();
        };
      }
      showcaseImg.src = shot;
      showcaseImg.animate(
        [{ opacity: 0.82 }, { opacity: 1 }],
        { duration: 420, easing: 'cubic-bezier(0.22, 0.8, 0.25, 1)' }
      );
    };
    preload.onerror = function () {
      if (request === showcaseShotRequest && showcaseImg) showcaseImg.src = shot;
    };
    preload.src = shot;
  }

  function animateShowcaseCaption() {
    if (prefersReducedMotion() || typeof Element.prototype.animate !== 'function') return;
    [showcaseTitle, showcaseCaption].forEach(function (el, index) {
      if (!el) return;
      el.animate(
        [{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 300, delay: index * 45, easing: 'cubic-bezier(0.22, 0.8, 0.25, 1)', fill: 'backwards' }
      );
    });
  }

  function placeTabIndicator(tab, animate) {
    if (!showcaseTablist || !showcaseIndicator || !tab) return;
    if (!animate) showcaseIndicator.classList.add('no-transition');
    var listRect = showcaseTablist.getBoundingClientRect();
    var tabRect = tab.getBoundingClientRect();
    showcaseIndicator.style.width = tabRect.width + 'px';
    showcaseIndicator.style.height = tabRect.height + 'px';
    showcaseIndicator.style.transform = 'translate(' + (tabRect.left - listRect.left) + 'px, ' + (tabRect.top - listRect.top) + 'px)';
    showcaseIndicator.classList.add('is-ready');
    showcaseTablist.classList.add('tabs-ready');
    if (!animate) {
      // Commit the rest position before re-enabling transitions.
      showcaseIndicator.offsetWidth;
      showcaseIndicator.classList.remove('no-transition');
    }
  }

  // Graph anatomy annotations: hotspots over the synthetic graph screenshot
  // draw a leader line to an explanation box outside the app window.
  var ANATOMY_POINTS = [
    {
      id: 'long-start',
      x: 19.19,
      y: 9.19,
      badge: 'Long edge · start',
      title: 'LONG EDGE start: parent 32 rows down',
      body: "This commit's parent is 32 rows below, so Coco collapses the hidden span into a short diagonal ending in a down arrow. The arrow marks an edge, not a branch or a commit."
    },
    {
      id: 'octopus',
      x: 19.19,
      y: 13.99,
      badge: 'Octopus merge',
      title: 'Octopus merge: 4 parents fan out',
      body: 'One merge commit dot connects to four parents: the mainline plus three topic branch heads. Extra parents fan out to the right and each gets its own lane.'
    },
    {
      id: 'converge',
      x: 19.19,
      y: 23.58,
      badge: 'Lane convergence',
      title: 'Shared parent: every topic lane meets at one dot',
      body: 'Topic A, B and C all converge on the same parent commit. Lanes always rejoin at a commit dot, never at a bare line intersection.'
    },
    {
      id: 'long-end',
      x: 19.19,
      y: 85.91,
      badge: 'Long edge · end',
      title: 'LONG EDGE end: parent reconnects here',
      body: 'One row before this parent dot, upward arrows show where hidden long edges from the children above reconnect. Click either arrow to open the far endpoint in a read-only commit window.'
    }
  ];
  var anatomyHotspotByPoint = {};
  var activeAnatomyPoint = null;
  var pinnedAnatomyPoint = null;

  function showAnatomyHint() {
    if (!anatomyCallout) return;
    while (anatomyCallout.firstChild) anatomyCallout.removeChild(anatomyCallout.firstChild);
    var hint = document.createElement('span');
    hint.className = 'anatomy-callout-hint';
    hint.textContent = 'Hover or focus a pulsing marker on the graph to trace what that commit or edge means.';
    anatomyCallout.appendChild(hint);
  }

  function clearAnatomyLine() {
    if (!anatomyLines) return;
    while (anatomyLines.firstChild) anatomyLines.removeChild(anatomyLines.firstChild);
  }

  function positionAnatomyLine() {
    if (!anatomyLines) return;
    if (!showcaseStage || !activeAnatomyPoint || !anatomyCallout || !anatomyPanel || anatomyPanel.hidden) {
      clearAnatomyLine();
      return;
    }
    var hotspot = anatomyHotspotByPoint[activeAnatomyPoint.id];
    if (!hotspot) return;
    var stageRect = showcaseStage.getBoundingClientRect();
    var hotspotRect = hotspot.getBoundingClientRect();
    var calloutRect = anatomyCallout.getBoundingClientRect();
    if (!stageRect.width || !stageRect.height) return;
    var x1 = hotspotRect.left + hotspotRect.width / 2 - stageRect.left;
    var y1 = hotspotRect.top + hotspotRect.height / 2 - stageRect.top;
    var boxLeft = calloutRect.left - stageRect.left;
    var boxRight = calloutRect.right - stageRect.left;
    var x2 = Math.min(Math.max(x1, boxLeft + 22), boxRight - 22);
    var y2 = calloutRect.top - stageRect.top - 2;
    anatomyLines.setAttribute('width', stageRect.width);
    anatomyLines.setAttribute('height', stageRect.height);
    anatomyLines.setAttribute('viewBox', '0 0 ' + stageRect.width + ' ' + stageRect.height);
    clearAnatomyLine();
    var ns = 'http://www.w3.org/2000/svg';
    var line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', x1.toFixed(1));
    line.setAttribute('y1', y1.toFixed(1));
    line.setAttribute('x2', x2.toFixed(1));
    line.setAttribute('y2', y2.toFixed(1));
    line.setAttribute('class', 'anatomy-line');
    anatomyLines.appendChild(line);
    var ring = document.createElementNS(ns, 'circle');
    ring.setAttribute('cx', x2.toFixed(1));
    ring.setAttribute('cy', y2.toFixed(1));
    ring.setAttribute('r', '7');
    ring.setAttribute('class', 'anatomy-line-ring');
    anatomyLines.appendChild(ring);
    var dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', x2.toFixed(1));
    dot.setAttribute('cy', y2.toFixed(1));
    dot.setAttribute('r', '4');
    dot.setAttribute('class', 'anatomy-line-dot');
    anatomyLines.appendChild(dot);
  }

  function buildAnatomyHotspots() {
    if (!anatomyHotspots || anatomyHotspots.childNodes.length) return;
    ANATOMY_POINTS.forEach(function (point) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'anatomy-hotspot';
      button.style.left = point.x + '%';
      button.style.top = point.y + '%';
      button.dataset.anatomy = point.id;
      button.setAttribute('aria-label', point.badge + ': ' + point.title + '. ' + point.body);
      button.addEventListener('mouseenter', function () {
        if (!pinnedAnatomyPoint) activateAnatomyPoint(point, button);
      });
      button.addEventListener('mouseleave', function () {
        if (!pinnedAnatomyPoint) deactivateAnatomyPoint();
      });
      button.addEventListener('focus', function () {
        if (!pinnedAnatomyPoint) activateAnatomyPoint(point, button);
      });
      button.addEventListener('blur', function () {
        if (!pinnedAnatomyPoint) deactivateAnatomyPoint();
      });
      button.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        if (pinnedAnatomyPoint === point.id) {
          pinnedAnatomyPoint = null;
          deactivateAnatomyPoint();
        } else {
          pinnedAnatomyPoint = point.id;
          activateAnatomyPoint(point, button);
        }
      });
      anatomyHotspots.appendChild(button);
      anatomyHotspotByPoint[point.id] = button;
    });
  }

  function activateAnatomyPoint(point, hotspot) {
    if (!anatomyCallout || !anatomyPanel || anatomyPanel.hidden) return;
    activeAnatomyPoint = point;
    Array.prototype.forEach.call(anatomyHotspots.querySelectorAll('.anatomy-hotspot'), function (el) {
      el.classList.toggle('is-active', el === hotspot);
    });
    while (anatomyCallout.firstChild) anatomyCallout.removeChild(anatomyCallout.firstChild);
    anatomyCallout.classList.add('is-active');
    var head = document.createElement('div');
    head.className = 'anatomy-callout-head';
    var badge = document.createElement('span');
    badge.className = 'anatomy-callout-badge';
    badge.textContent = point.badge;
    head.appendChild(badge);
    var title = document.createElement('span');
    title.className = 'anatomy-callout-title';
    title.textContent = point.title;
    head.appendChild(title);
    anatomyCallout.appendChild(head);
    var body = document.createElement('p');
    body.className = 'anatomy-callout-body';
    body.textContent = point.body;
    anatomyCallout.appendChild(body);
    positionAnatomyLine();
    window.requestAnimationFrame(positionAnatomyLine);
  }

  function deactivateAnatomyPoint() {
    activeAnatomyPoint = null;
    if (anatomyHotspots) {
      Array.prototype.forEach.call(anatomyHotspots.querySelectorAll('.anatomy-hotspot'), function (el) {
        el.classList.remove('is-active');
      });
    }
    clearAnatomyLine();
    if (anatomyCallout) {
      anatomyCallout.classList.remove('is-active');
      showAnatomyHint();
    }
  }

  function setShowcaseAnatomy(enabled) {
    if (!anatomyPanel || !anatomyHotspots) return;
    anatomyPanel.hidden = !enabled;
    anatomyHotspots.hidden = !enabled;
    if (!enabled) {
      pinnedAnatomyPoint = null;
      deactivateAnatomyPoint();
      return;
    }
    buildAnatomyHotspots();
    pinnedAnatomyPoint = null;
    deactivateAnatomyPoint();
    syncShowcaseStage();
  }

  function applyThemeImages() {
    var light = currentThemeName() === 'light';
    Array.prototype.forEach.call(document.querySelectorAll('img[data-light-src]'), function (img) {
      var src = light ? img.dataset.lightSrc : (img.dataset.darkSrc || img.getAttribute('src'));
      if (src) img.setAttribute('src', src);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lightbox-light]'), function (el) {
      if (!el.dataset.lightboxDark) el.dataset.lightboxDark = el.dataset.lightbox;
      el.dataset.lightbox = light ? el.dataset.lightboxLight : el.dataset.lightboxDark;
    });
    if (showcaseActiveTab && showcaseImg) {
      var shot = shotForTab(showcaseActiveTab);
      setShowcaseShot(shot, false);
      if (showcaseButton) showcaseButton.dataset.lightbox = shot;
    }
  }
  document.addEventListener('coco-themechange', applyThemeImages);
  applyThemeImages();

  // Mobile navigation.
  var navToggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');
  if (navToggle && nav) {
    navToggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(open));
    });
    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) {
        nav.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // Reveal-on-scroll (falls back to visible everywhere). Elements already in
  // the first viewport are revealed synchronously so they never wait on IO.
  var revealItems = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.05, rootMargin: '0px 0px -20px 0px' });
    var fold = window.innerHeight * 0.98;
    revealItems.forEach(function (item, index) {
      if (item.getBoundingClientRect().top < fold) {
        item.classList.add('in');
      } else {
        item.style.transitionDelay = Math.min(index % 4, 3) * 40 + 'ms';
        observer.observe(item);
      }
    });
  } else {
    revealItems.forEach(function (item) { item.classList.add('in'); });
  }

  // Screenshot showcase tabs.
  if (showcaseTablist && showcaseActiveTab) {
    placeTabIndicator(showcaseActiveTab, false);
    var syncIndicator = function () {
      if (showcaseActiveTab) placeTabIndicator(showcaseActiveTab, false);
    };
    if ('ResizeObserver' in window) {
      showcaseResizeObserver = new ResizeObserver(syncIndicator);
      showcaseResizeObserver.observe(showcaseTablist);
      showcaseTabs.forEach(function (tab) { showcaseResizeObserver.observe(tab); });
    }
    window.addEventListener('resize', syncIndicator);
  }
  showcaseTabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      if (tab === showcaseActiveTab) return;
      showcaseTabs.forEach(function (other) {
        other.classList.remove('is-active');
        other.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('is-active');
      tab.setAttribute('aria-selected', 'true');
      showcaseActiveTab = tab;
      placeTabIndicator(tab, true);
      var shot = shotForTab(tab);
      if (showcaseButton) showcaseButton.dataset.lightbox = shot;
      if (showcaseTitle) showcaseTitle.textContent = tab.dataset.title;
      if (showcaseCaption) showcaseCaption.textContent = tab.dataset.caption;
      animateShowcaseCaption();
      setShowcaseShot(shot, true);
      setShowcaseAnatomy(tab.hasAttribute('data-anatomy'));
    });
  });
  if (showcaseImg) {
    showcaseImg.addEventListener('load', syncShowcaseStage);
    if (showcaseImg.complete) syncShowcaseStage();
  }
  window.addEventListener('resize', positionAnatomyLine);
  setShowcaseAnatomy(!!(showcaseActiveTab && showcaseActiveTab.hasAttribute('data-anatomy')));

  // Lightbox for screenshots.
  var lightbox = document.getElementById('lightbox');
  var lightboxImg = document.getElementById('lightbox-img');
  var lightboxCaption = document.getElementById('lightbox-caption');
  function openLightbox(src, caption, alt) {
    if (!lightbox || !lightboxImg) return;
    lightboxImg.src = src;
    lightboxImg.alt = alt || caption || 'Screenshot';
    if (lightboxCaption) lightboxCaption.textContent = caption || '';
    if (typeof lightbox.showModal === 'function') {
      lightbox.showModal();
    } else {
      lightbox.setAttribute('open', '');
    }
  }
  function closeLightbox() {
    if (!lightbox) return;
    if (typeof lightbox.close === 'function' && lightbox.open) lightbox.close();
    else lightbox.removeAttribute('open');
  }
  document.addEventListener('click', function (event) {
    var trigger = event.target.closest('[data-lightbox]');
    if (!trigger) return;
    var img = trigger.querySelector('img');
    var caption = trigger.dataset.caption || '';
    if (!caption && trigger.id === 'showcase-shot' && showcaseCaption) {
      caption = (showcaseTitle ? showcaseTitle.textContent + ' — ' : '') + showcaseCaption.textContent;
    }
    openLightbox(trigger.dataset.lightbox, caption, img ? img.alt : '');
  });
  if (lightbox) {
    var closeButton = lightbox.querySelector('.lightbox-close');
    if (closeButton) closeButton.addEventListener('click', closeLightbox);
    lightbox.addEventListener('click', function (event) {
      if (event.target === lightbox) closeLightbox();
    });
    lightbox.addEventListener('close', function () {
      if (lightboxImg) lightboxImg.removeAttribute('src');
    });
  }

  // Copy buttons.
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(area);
        ok ? resolve() : reject(new Error('copy failed'));
      } catch (err) {
        reject(err);
      }
    });
  }
  document.querySelectorAll('.copy-btn').forEach(function (button) {
    button.addEventListener('click', function () {
      var text = button.dataset.copy;
      if (!text && button.dataset.copyTarget) {
        var target = document.querySelector(button.dataset.copyTarget);
        text = target ? target.textContent : '';
      }
      if (!text) return;
      var original = button.textContent;
      copyText(text).then(function () {
        button.textContent = 'Copied';
        button.classList.add('copied');
        window.setTimeout(function () {
          button.textContent = original;
          button.classList.remove('copied');
        }, 1500);
      }).catch(function () {
        button.textContent = 'Press ⌘C';
        window.setTimeout(function () { button.textContent = original; }, 1500);
      });
    });
  });

  // Illustrative Settings panel: let visitors toggle the channel buttons.
  document.querySelectorAll('.segmented').forEach(function (group) {
    var buttons = Array.prototype.slice.call(group.querySelectorAll('button'));
    buttons.forEach(function (button) {
      button.addEventListener('click', function () {
        buttons.forEach(function (other) {
          other.classList.remove('on');
          other.setAttribute('aria-pressed', 'false');
        });
        button.classList.add('on');
        button.setAttribute('aria-pressed', 'true');
      });
    });
  });

  // Public downloads are hosted beside the site in downloads/ and described
  // by downloads/manifest.json. No GitHub API calls and no redirects to the
  // private application repository are needed.
  var MANIFEST_URL = 'downloads/manifest.json';

  function fetchManifest() {
    if (!window.fetch) return Promise.reject(new Error('fetch unavailable'));
    var url = MANIFEST_URL + '?t=' + Date.now();
    return fetch(url, { cache: 'no-store', headers: { Accept: 'application/json' } })
      .then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
      });
  }

  function channelEntry(manifest, channel) {
    if (!manifest || typeof manifest !== 'object') return null;
    if (channel === 'latest') {
      var entries = [manifest.production, manifest.preview].filter(function (entry) {
        return entry && entry.url;
      });
      entries.sort(function (a, b) {
        return String(b.published_at || '').localeCompare(String(a.published_at || ''));
      });
      return entries[0] || null;
    }
    var entry = manifest[channel];
    return entry && entry.url ? entry : null;
  }

  function downloadUrl(entry) {
    if (!entry || !entry.url) return '';
    if (/^https?:\/\//i.test(entry.url)) return entry.url;
    return entry.url.replace(/^\/+/, '');
  }

  function versionLabel(entry) {
    if (!entry) return 'Not published';
    var label = entry.version || entry.tag || 'Available';
    if (entry.build) label += ' · build ' + entry.build;
    return label;
  }

  function updateDownloadUI(manifest) {
    var production = channelEntry(manifest, 'production');
    var preview = channelEntry(manifest, 'preview');
    var latest = channelEntry(manifest, 'latest');

    var productionBadge = document.getElementById('dl-production-version');
    if (productionBadge) productionBadge.textContent = versionLabel(production);
    var previewBadge = document.getElementById('dl-preview-version');
    if (previewBadge) previewBadge.textContent = versionLabel(preview);

    function wireButton(id, entry) {
      var button = document.getElementById(id);
      if (!button) return;
      if (entry) {
        var url = downloadUrl(entry);
        button.href = url;
        if (entry.asset) button.setAttribute('download', entry.asset);
        button.dataset.fallback = url;
        if (entry.asset) button.dataset.asset = entry.asset;
        button.removeAttribute('aria-disabled');
      } else {
        button.removeAttribute('href');
        button.setAttribute('aria-disabled', 'true');
      }
    }
    wireButton('download-latest', latest);
    wireButton('dl-production', production);
    wireButton('dl-preview', preview);
  }

  function setDownloadStatus(message, isError) {
    var status = document.getElementById('download-status');
    if (!status) return;
    status.textContent = message || '';
    status.classList.toggle('is-error', Boolean(isError));
  }

  function triggerDownload(entry) {
    var url = downloadUrl(entry);
    if (!url) return false;
    var link = document.createElement('a');
    link.href = url;
    link.download = entry.asset || '';
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
  }

  function bindDownloadButton(id, channel) {
    var button = document.getElementById(id);
    if (!button) return;
    button.addEventListener('click', function (event) {
      event.preventDefault();
      if (button.classList.contains('is-busy')) return;
      button.classList.add('is-busy');
      setDownloadStatus('Checking ' + (channel === 'latest' ? 'latest release' : channel + ' build') + '…', false);
      fetchManifest()
        .then(function (manifest) {
          updateDownloadUI(manifest);
          var entry = channelEntry(manifest, channel);
          if (!entry) {
            setDownloadStatus(
              channel === 'production'
                ? 'No production build has been published yet.'
                : 'No build is available for this channel yet.',
              true
            );
            return;
          }
          setDownloadStatus(
            'Downloading ' + (entry.asset || 'Coco') +
              (entry.version ? ' (' + entry.version + ')' : '') + '…',
            false
          );
          triggerDownload(entry);
        })
        .catch(function () {
          // Same-origin static fallback so the button still downloads when the
          // manifest check is unavailable (for example offline or stale cache).
          var fallback = button.dataset.fallback;
          if (fallback) {
            setDownloadStatus('Downloading the published file…', false);
            triggerDownload({ url: fallback, asset: button.dataset.asset || '' });
          } else {
            setDownloadStatus('Could not check downloads. Please try again.', true);
          }
        })
        .then(function () {
          button.classList.remove('is-busy');
        });
    });
  }

  // Load manifest on page load so version badges and direct links are current.
  if (window.fetch) {
    fetchManifest().then(updateDownloadUI).catch(function () { /* keep static fallbacks */ });
  }
  bindDownloadButton('download-latest', 'latest');
  bindDownloadButton('dl-production', 'production');
  bindDownloadButton('dl-preview', 'preview');

  // Site-wide search (Cmd/Ctrl+F). Indexes the visible page copy on open so
  // dynamic captions and version badges are always current.
  (function initSiteSearch() {
    var dialog = document.getElementById('site-search');
    var input = document.getElementById('site-search-input');
    var resultsEl = document.getElementById('site-search-results');
    var statusEl = document.getElementById('site-search-status');
    var closeButton = document.getElementById('site-search-close');
    var trigger = document.getElementById('search-trigger');
    if (!dialog || !input || !resultsEl) return;

    var platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent || '';
    var isMac = /Mac|iPhone|iPad|iPod/i.test(platform);
    var shortcutLabel = isMac ? '⌘F' : 'Ctrl F';
    Array.prototype.forEach.call(document.querySelectorAll('.search-trigger-kbd'), function (el) {
      el.textContent = shortcutLabel;
    });
    if (trigger) {
      trigger.setAttribute('title', 'Search the site (' + shortcutLabel + ')');
      trigger.setAttribute('aria-label', 'Search the site (' + (isMac ? 'Command' : 'Control') + '+F)');
    }

    var SECTIONS = [
      { key: 'top', label: 'Overview', icon: '#i-bolt', desc: 'Native macOS Git client · Rust + GPUI' },
      { key: 'features', label: 'Features', icon: '#i-layers', desc: 'Small footprint. Serious Git.' },
      { key: 'showcase', label: 'Screenshots', icon: '#i-tabs', desc: 'Dense information, quiet interface.' },
      { key: 'graph', label: 'Commit graph', icon: '#i-graph', desc: 'Every lane means something.' },
      { key: 'workflow', label: 'Workflow', icon: '#i-branch', desc: 'From first fetch to final push.' },
      { key: 'keyboard', label: 'Keyboard', icon: '#i-keyboard', desc: 'Drive the whole client from the keyboard.' },
      { key: 'updates', label: 'Updates', icon: '#i-refresh', desc: 'Preview & production release channels.' },
      { key: 'cli', label: 'CLI', icon: '#i-terminal', desc: 'Open a repo like code .' },
      { key: 'pipeline', label: 'Pipeline', icon: '#i-shield', desc: 'CI, preview and release workflow.' },
      { key: 'download', label: 'Download & FAQ', icon: '#i-download', desc: 'Try Coco on your Mac · questions answered.' }
    ];
    var SECTION_BY_KEY = {};
    SECTIONS.forEach(function (section, index) {
      section.order = index;
      SECTION_BY_KEY[section.key] = section;
    });

    var MAX_RESULTS = 50;
    var records = [];
    var currentResults = [];
    var activeIndex = -1;
    var lastFocused = null;
    var hitTimer = 0;

    function clean(value) {
      return String(value || '').replace(/\s+/g, ' ').trim();
    }

    function textOf(el) {
      if (!el) return '';
      if (el.querySelector && el.querySelector('br')) {
        var clone = el.cloneNode(true);
        Array.prototype.forEach.call(clone.querySelectorAll('br'), function (br) {
          br.parentNode.replaceChild(document.createTextNode(' '), br);
        });
        return clean(clone.textContent);
      }
      return clean(el.textContent);
    }

    function stripTitle(text, title) {
      if (!title) return text;
      var index = text.indexOf(title);
      if (index < 0) return text;
      return clean(text.slice(0, index) + ' ' + text.slice(index + title.length))
        .replace(/^[\s·—\-–:]+/, '')
        .replace(/[\s·—\-–:]+$/, '');
    }

    function splitLead(text) {
      var dash = text.indexOf(' — ');
      if (dash > 0) return { title: text.slice(0, dash).trim(), body: text.slice(dash + 3).trim() };
      var sentence = text.match(/^(.{8,100}?[.!?])\s+(.+)$/);
      if (sentence) return { title: sentence[1].trim(), body: sentence[2].trim() };
      return { title: text, body: '' };
    }

    // Folds case and diacritics while keeping a map back to original indices,
    // so highlights and snippets point at the real text.
    function foldText(value) {
      var source = String(value || '');
      var text = '';
      var map = [];
      for (var i = 0; i < source.length; i++) {
        var folded = source.charAt(i).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        for (var j = 0; j < folded.length; j++) {
          text += folded.charAt(j);
          map.push([i, i + 1]);
        }
      }
      map.push([source.length, source.length]);
      return { text: text, map: map };
    }

    function tokenizeQuery(value) {
      var seen = {};
      var tokens = [];
      foldText(clean(value)).text.split(/\s+/).forEach(function (token) {
        if (!token || seen[token]) return;
        seen[token] = true;
        tokens.push(token);
      });
      tokens.sort(function (a, b) { return b.length - a.length; });
      return tokens;
    }

    function findTokenMatches(foldedText, token) {
      var indices = [];
      if (!token) return indices;
      var useBoundary = token.length <= 2;
      var from = 0;
      while (from <= foldedText.length - token.length) {
        var index = foldedText.indexOf(token, from);
        if (index < 0) break;
        var before = index === 0 ? '' : foldedText.charAt(index - 1);
        var after = index + token.length >= foldedText.length ? '' : foldedText.charAt(index + token.length);
        if (!useBoundary || (!/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after))) {
          indices.push(index);
          from = index + token.length;
        } else {
          from = index + 1;
        }
      }
      return indices;
    }

    function firstTokenIndex(foldedText, token) {
      var matches = findTokenMatches(foldedText, token);
      return matches.length ? matches[0] : -1;
    }

    function addRecord(data) {
      var title = clean(data.title);
      var body = clean(data.body);
      if (!title && !body) return;
      if (!title) title = body;
      var context = clean(data.context);
      var keywords = clean(data.keywords || '');
      records.push({
        id: 'site-search-record-' + records.length,
        title: title,
        body: body,
        context: context,
        section: data.section,
        keywords: keywords,
        icon: data.icon || '#i-search',
        target: data.target || null,
        action: typeof data.action === 'function' ? data.action : null,
        block: data.block || 'center',
        sectionOrder: typeof data.sectionOrder === 'number' ? data.sectionOrder : 99,
        order: records.length,
        folded: {
          title: foldText(title).text,
          body: foldText(body).text,
          context: foldText(context + ' ' + data.section + ' ' + keywords).text
        }
      });
    }

    function sectionMeta(el) {
      var section = el && el.closest ? el.closest('section') : null;
      if (!section) return SECTION_BY_KEY.top;
      var key = section.id || (section.classList.contains('hero') ? 'top' : '');
      return SECTION_BY_KEY[key] || SECTION_BY_KEY.top;
    }

    function sectionElement(key) {
      if (key === 'top') return document.querySelector('main > .hero');
      return document.getElementById(key);
    }

    function buildIndex() {
      records = [];

      var hero = document.querySelector('main > .hero');
      if (hero) {
        var heroCopy = hero.querySelector('.hero-copy');
        if (heroCopy) {
          var heroTitle = textOf(heroCopy.querySelector('h1')) || 'Git, at native speed.';
          addRecord({
            section: 'Overview', sectionOrder: 0, icon: '#i-bolt', context: 'Hero',
            title: heroTitle, body: stripTitle(textOf(heroCopy), heroTitle), target: heroCopy
          });
        }
        Array.prototype.forEach.call(hero.querySelectorAll('.stat'), function (stat) {
          addRecord({
            section: 'Overview', sectionOrder: 0, icon: '#i-graph', context: 'Performance stat',
            title: textOf(stat.querySelector('dt')),
            body: clean(textOf(stat.querySelector('dd')) + ' ' + textOf(stat.querySelector('p'))),
            target: stat
          });
        });
        Array.prototype.forEach.call(hero.querySelectorAll('.float-chip'), function (chip) {
          addRecord({
            section: 'Overview', sectionOrder: 0, icon: '#i-bolt', context: 'Highlight',
            title: textOf(chip), body: '', target: chip.closest('.hero-visual') || chip
          });
        });
      }

      Array.prototype.forEach.call(document.querySelectorAll('main .section-head'), function (head) {
        var meta = sectionMeta(head);
        var title = textOf(head.querySelector('h2')) || textOf(head);
        var parts = [];
        var eyebrow = head.querySelector('.eyebrow');
        if (eyebrow) parts.push(textOf(eyebrow));
        var lead = head.querySelector('.section-lead');
        if (lead) parts.push(textOf(lead));
        addRecord({
          section: meta.label, sectionOrder: meta.order, icon: meta.icon, context: 'Section overview',
          title: title, body: parts.join(' '), target: head
        });
      });

      var featureMeta = SECTION_BY_KEY.features;
      Array.prototype.forEach.call(document.querySelectorAll('#features .card'), function (card) {
        var title = textOf(card.querySelector('h3'));
        addRecord({
          section: featureMeta.label, sectionOrder: featureMeta.order, icon: featureMeta.icon,
          context: 'Feature', title: title, body: stripTitle(textOf(card), title), target: card
        });
      });

      var showcaseMeta = SECTION_BY_KEY.showcase;
      Array.prototype.forEach.call(document.querySelectorAll('#showcase .tab'), function (tab) {
        var showcase = document.querySelector('#showcase .showcase') || tab;
        addRecord({
          section: showcaseMeta.label, sectionOrder: showcaseMeta.order, icon: '#i-tabs',
          context: 'Screenshot', title: textOf(tab),
          body: clean((tab.dataset.title || '') + ' ' + (tab.dataset.caption || '')),
          target: showcase,
          action: function () { tab.click(); }
        });
      });

      var graphMeta = SECTION_BY_KEY.graph;
      Array.prototype.forEach.call(document.querySelectorAll('#graph .graph-card-body'), function (bodyEl) {
        var card = bodyEl.closest('.graph-card') || bodyEl;
        addRecord({
          section: graphMeta.label, sectionOrder: graphMeta.order, icon: graphMeta.icon,
          context: textOf(bodyEl.querySelector('.pill')) || 'Graph anatomy',
          title: textOf(bodyEl.querySelector('h3')),
          body: textOf(bodyEl.querySelector('p')), target: card
        });
      });
      var graphCallout = document.querySelector('#graph .callout');
      if (graphCallout) {
        addRecord({
          section: graphMeta.label, sectionOrder: graphMeta.order, icon: '#i-keyboard',
          context: 'Commit window', title: textOf(graphCallout.querySelector('h3')),
          body: textOf(graphCallout.querySelector('p')), target: graphCallout
        });
      }

      var workflowMeta = SECTION_BY_KEY.workflow;
      Array.prototype.forEach.call(document.querySelectorAll('#workflow .feature-group'), function (group) {
        var groupTitle = textOf(group.querySelector('.group-head h3'));
        Array.prototype.forEach.call(group.querySelectorAll('.check-list li'), function (item) {
          var strong = item.querySelector('strong');
          var full = textOf(item);
          var lead = splitLead(full);
          var title = strong ? textOf(strong) : lead.title;
          var body = strong ? stripTitle(full, title) : lead.body;
          addRecord({
            section: workflowMeta.label, sectionOrder: workflowMeta.order, icon: workflowMeta.icon,
            context: groupTitle, title: title, body: body, target: item
          });
        });
      });
      Array.prototype.forEach.call(document.querySelectorAll('#workflow .shortcut-strip > div'), function (item) {
        var keys = clean(Array.prototype.map.call(item.querySelectorAll('kbd'), textOf).join(' '));
        var description = textOf(item.querySelector('span:last-child')) || textOf(item);
        addRecord({
          section: workflowMeta.label, sectionOrder: workflowMeta.order, icon: '#i-keyboard',
          context: 'Workflow shortcut', title: description,
          body: stripTitle(textOf(item), description) || keys, target: item
        });
      });

      var keyboardMeta = SECTION_BY_KEY.keyboard;
      Array.prototype.forEach.call(document.querySelectorAll('#keyboard .keymap-card'), function (card) {
        var cardTitle = textOf(card.querySelector('h3'));
        Array.prototype.forEach.call(card.querySelectorAll('li'), function (row) {
          var keys = textOf(row.querySelector('.keys'));
          var description = textOf(row.querySelector('span:last-child')) || stripTitle(textOf(row), keys);
          var title = keys;
          var body = description;
          if (!title) {
            var lead = splitLead(description);
            title = lead.title;
            body = lead.body;
          }
          addRecord({
            section: keyboardMeta.label, sectionOrder: keyboardMeta.order, icon: '#i-keyboard',
            context: cardTitle, title: title, body: body, target: row,
            keywords: 'keyboard shortcut shortcuts keys'
          });
        });
      });

      function addCheckList(selector, meta, context) {
        Array.prototype.forEach.call(document.querySelectorAll(selector), function (item) {
          var strong = item.querySelector('strong');
          var full = textOf(item);
          var lead = splitLead(full);
          var title = strong ? textOf(strong) : lead.title;
          var body = strong ? stripTitle(full, title) : lead.body;
          addRecord({
            section: meta.label, sectionOrder: meta.order, icon: meta.icon, context: context,
            title: title, body: body, target: item
          });
        });
      }
      var updatesMeta = SECTION_BY_KEY.updates;
      var updatesIntro = document.querySelector('#updates .updates-grid > div:first-child');
      if (updatesIntro) {
        var updatesTitle = textOf(updatesIntro.querySelector('h2')) || 'Pick your channel. Restart to update.';
        addRecord({
          section: updatesMeta.label, sectionOrder: updatesMeta.order, icon: updatesMeta.icon,
          context: 'Release channels', title: updatesTitle,
          body: textOf(updatesIntro.querySelector('.section-lead')),
          target: updatesIntro.querySelector('h2') || updatesIntro,
          keywords: 'updates releases preview production channel manifest'
        });
      }
      addCheckList('#updates .check-list li', updatesMeta, 'Settings & release channels');
      var settingsMock = document.querySelector('#updates .settings-mock');
      if (settingsMock) {
        addRecord({
          section: updatesMeta.label, sectionOrder: updatesMeta.order, icon: '#i-refresh',
          context: 'Settings preview', title: 'Rex-style Settings window',
          body: textOf(settingsMock), target: settingsMock,
          keywords: 'settings preferences searchable categories'
        });
      }
      Array.prototype.forEach.call(document.querySelectorAll('#updates .pipeline-mini .pipe'), function (pipe) {
        var title = textOf(pipe.querySelector('strong'));
        addRecord({
          section: updatesMeta.label, sectionOrder: updatesMeta.order, icon: '#i-refresh',
          context: 'Release pipeline', title: title,
          body: stripTitle(textOf(pipe), title), target: pipe
        });
      });

      var cliMeta = SECTION_BY_KEY.cli;
      var cliIntro = document.querySelector('#cli .cli-grid > div:first-child');
      if (cliIntro) {
        var cliTitle = (textOf(cliIntro.querySelector('h2')) || 'Open a repo like code .').replace(/\.\.$/, '.');
        addRecord({
          section: cliMeta.label, sectionOrder: cliMeta.order, icon: cliMeta.icon, context: 'coco CLI',
          title: cliTitle, body: textOf(cliIntro.querySelector('.section-lead')),
          target: cliIntro.querySelector('h2') || cliIntro, block: 'start'
        });
      }
      addCheckList('#cli .check-list li', cliMeta, 'coco CLI');
      var terminal = document.querySelector('#cli .terminal');
      if (terminal) {
        addRecord({
          section: cliMeta.label, sectionOrder: cliMeta.order, icon: '#i-terminal',
          context: 'Terminal examples', title: 'coco CLI terminal examples',
          body: textOf(terminal.querySelector('pre')) || textOf(terminal), target: terminal
        });
      }

      var pipelineMeta = SECTION_BY_KEY.pipeline;
      Array.prototype.forEach.call(document.querySelectorAll('#pipeline .work-card'), function (card) {
        var title = textOf(card.querySelector('h3'));
        var parts = [];
        var para = card.querySelector('p');
        if (para) parts.push(textOf(para));
        var cmd = card.querySelector('.work-cmd');
        if (cmd) parts.push(textOf(cmd));
        addRecord({
          section: pipelineMeta.label, sectionOrder: pipelineMeta.order, icon: pipelineMeta.icon,
          context: 'CI & release', title: title, body: parts.join(' '), target: card
        });
      });
      var architecture = document.querySelector('#pipeline .architecture');
      if (architecture) {
        var archCopy = architecture.querySelector('.arch-copy');
        if (archCopy) {
          var archParts = [];
          var archPara = archCopy.querySelector('p');
          if (archPara) archParts.push(textOf(archPara));
          var archTags = archCopy.querySelector('.arch-tags');
          if (archTags) archParts.push(textOf(archTags));
          addRecord({
            section: pipelineMeta.label, sectionOrder: pipelineMeta.order, icon: pipelineMeta.icon,
            context: 'Architecture', title: textOf(archCopy.querySelector('h3')),
            body: archParts.join(' '), target: archCopy
          });
        }
        Array.prototype.forEach.call(architecture.querySelectorAll('.crate'), function (crate) {
          var title = textOf(crate.querySelector('strong'));
          addRecord({
            section: pipelineMeta.label, sectionOrder: pipelineMeta.order, icon: '#i-shield',
            context: 'Workspace crate', title: title,
            body: stripTitle(textOf(crate), title), target: crate
          });
        });
      }

      var downloadMeta = SECTION_BY_KEY.download;
      var downloadCopy = document.querySelector('#download .download-copy');
      if (downloadCopy) {
        var downloadTitle = textOf(downloadCopy.querySelector('h2'));
        addRecord({
          section: downloadMeta.label, sectionOrder: downloadMeta.order, icon: downloadMeta.icon,
          context: 'Download Coco', title: downloadTitle,
          body: stripTitle(textOf(downloadCopy), downloadTitle), target: downloadCopy
        });
      }
      Array.prototype.forEach.call(document.querySelectorAll('#download .dl-card'), function (card) {
        var title = textOf(card.querySelector('h3'));
        var parts = [];
        Array.prototype.forEach.call(card.querySelectorAll('.pill, .dl-badge, p, .dl-meta'), function (part) {
          parts.push(textOf(part));
        });
        addRecord({
          section: downloadMeta.label, sectionOrder: downloadMeta.order, icon: downloadMeta.icon,
          context: 'Release build', title: title, body: parts.join(' '), target: card,
          keywords: 'download zip installer macos apple silicon'
        });
      });
      var quickstart = document.querySelector('#download .quickstart');
      if (quickstart) {
        var quickTitle = textOf(quickstart.querySelector('h3'));
        addRecord({
          section: downloadMeta.label, sectionOrder: downloadMeta.order, icon: '#i-github',
          context: 'Source access', title: quickTitle,
          body: stripTitle(textOf(quickstart), quickTitle), target: quickstart
        });
      }
      var downloadNote = document.querySelector('#download .download-note');
      if (downloadNote) {
        addRecord({
          section: downloadMeta.label, sectionOrder: downloadMeta.order, icon: '#i-download',
          context: 'Downloads', title: 'Downloads served directly from this site',
          body: textOf(downloadNote), target: downloadNote
        });
      }
      var faq = document.querySelector('#download .faq');
      if (faq) {
        addRecord({
          section: downloadMeta.label, sectionOrder: downloadMeta.order, icon: '#i-shield',
          context: 'FAQ', title: 'Good to know — FAQ',
          body: 'Frequently asked questions about updates, settings, macOS permissions and builds.',
          target: faq.querySelector('.faq-title') || faq, block: 'start',
          keywords: 'faq frequently asked questions help'
        });
      }
      Array.prototype.forEach.call(document.querySelectorAll('#download details'), function (details) {
        var title = textOf(details.querySelector('summary'));
        addRecord({
          section: downloadMeta.label, sectionOrder: downloadMeta.order, icon: '#i-shield',
          context: 'FAQ', title: title,
          body: textOf(details.querySelector('p')) || stripTitle(textOf(details), title),
          target: details, block: 'start', keywords: 'faq frequently asked questions help'
        });
      });
      var footer = document.querySelector('.site-footer');
      if (footer) {
        addRecord({
          section: 'Footer', sectionOrder: SECTIONS.length, icon: '#i-github',
          context: 'Site links & benchmarks', title: 'Website source, issues & benchmarks',
          body: textOf(footer), target: footer,
          keywords: 'github website source issue repository benchmark'
        });
      }
    }

    function scoreRecord(record, tokens, phrase) {
      var total = 0;
      for (var i = 0; i < tokens.length; i++) {
        var token = tokens[i];
        var titleIndex = firstTokenIndex(record.folded.title, token);
        var bodyIndex = firstTokenIndex(record.folded.body, token);
        var contextIndex = firstTokenIndex(record.folded.context, token);
        if (titleIndex < 0 && bodyIndex < 0 && contextIndex < 0) return -1;
        if (titleIndex >= 0) {
          total += 70;
          if (titleIndex === 0) total += 40;
          else if (!/[a-z0-9]/.test(record.folded.title.charAt(titleIndex - 1))) total += 24;
        } else if (bodyIndex >= 0) {
          total += 24;
          if (bodyIndex === 0 || !/[a-z0-9]/.test(record.folded.body.charAt(bodyIndex - 1))) total += 10;
        } else {
          total += 9;
        }
      }
      if (phrase) {
        var titlePhrase = record.folded.title.indexOf(phrase);
        if (titlePhrase >= 0) {
          total += record.folded.title === phrase ? 180 : 70;
          if (titlePhrase === 0) total += 40;
        }
        if (record.folded.body.indexOf(phrase) >= 0) total += 26;
        if (record.folded.context.indexOf(phrase) >= 0) total += 10;
      }
      return total;
    }

    function highlightRanges(folded, tokens) {
      var ranges = [];
      tokens.forEach(function (token) {
        findTokenMatches(folded.text, token).forEach(function (index) {
          var endIndex = Math.min(index + token.length - 1, folded.map.length - 1);
          var start = folded.map[index][0];
          var end = folded.map[endIndex][1];
          if (end > start) ranges.push([start, end]);
        });
      });
      ranges.sort(function (a, b) { return a[0] - b[0] || b[1] - a[1]; });
      var merged = [];
      ranges.forEach(function (range) {
        var last = merged[merged.length - 1];
        if (last && range[0] <= last[1]) {
          if (range[1] > last[1]) last[1] = range[1];
        } else {
          merged.push(range.slice());
        }
      });
      return merged;
    }

    function appendHighlighted(parent, text, tokens) {
      if (!text) return;
      if (!tokens || !tokens.length) {
        parent.appendChild(document.createTextNode(text));
        return;
      }
      var ranges = highlightRanges(foldText(text), tokens);
      if (!ranges.length) {
        parent.appendChild(document.createTextNode(text));
        return;
      }
      var cursor = 0;
      ranges.forEach(function (range) {
        if (range[0] > cursor) parent.appendChild(document.createTextNode(text.slice(cursor, range[0])));
        var mark = document.createElement('mark');
        mark.textContent = text.slice(range[0], range[1]);
        parent.appendChild(mark);
        cursor = Math.max(cursor, range[1]);
      });
      if (cursor < text.length) parent.appendChild(document.createTextNode(text.slice(cursor)));
    }

    function truncateText(text, max) {
      if (text.length <= max) return text;
      var cut = text.lastIndexOf(' ', max);
      if (cut < max * 0.6) cut = max;
      return text.slice(0, cut).replace(/[\s.,;:]+$/, '') + ' …';
    }

    function makeSnippet(text, tokens) {
      var max = 140;
      if (!text) return '';
      if (!tokens || !tokens.length) return truncateText(text, max);
      var folded = foldText(text);
      var firstIndex = -1;
      tokens.forEach(function (token) {
        findTokenMatches(folded.text, token).forEach(function (index) {
          if (firstIndex < 0 || index < firstIndex) firstIndex = index;
        });
      });
      if (firstIndex < 0) return truncateText(text, max);
      var anchor = folded.map[firstIndex][0];
      var start = Math.max(0, anchor - 40);
      var end = Math.min(text.length, anchor + 100);
      if (start > 0) {
        var nextSpace = text.indexOf(' ', start);
        if (nextSpace >= 0 && nextSpace < anchor) start = nextSpace + 1;
      }
      if (end < text.length) {
        var prevSpace = text.lastIndexOf(' ', end);
        if (prevSpace > anchor) end = prevSpace;
      }
      var snippet = text.slice(start, end).trim();
      return (start > 0 ? '… ' : '') + snippet + (end < text.length ? ' …' : '');
    }

    function makeIcon(href, className) {
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'icon' + (className ? ' ' + className : ''));
      svg.setAttribute('aria-hidden', 'true');
      var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', href);
      svg.appendChild(use);
      return svg;
    }

    function buildResultButton(item, index) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'search-result';
      button.id = item.id;
      button.tabIndex = -1;
      button.setAttribute('role', 'option');
      button.setAttribute('aria-selected', 'false');

      var iconWrap = document.createElement('span');
      iconWrap.className = 'search-result-icon';
      iconWrap.appendChild(makeIcon(item.icon || '#i-search'));
      button.appendChild(iconWrap);

      var body = document.createElement('span');
      body.className = 'search-result-body';

      var meta = document.createElement('span');
      meta.className = 'search-result-meta';
      var section = document.createElement('span');
      section.className = 'search-result-section';
      appendHighlighted(section, item.section, item.tokens);
      meta.appendChild(section);
      if (item.context) {
        var sep = document.createElement('span');
        sep.className = 'search-result-sep';
        sep.setAttribute('aria-hidden', 'true');
        sep.textContent = '·';
        meta.appendChild(sep);
        var context = document.createElement('span');
        context.className = 'search-result-context';
        appendHighlighted(context, item.context, item.tokens);
        meta.appendChild(context);
      }
      body.appendChild(meta);

      var title = document.createElement('span');
      title.className = 'search-result-title';
      appendHighlighted(title, item.title, item.tokens);
      body.appendChild(title);

      var snippetText = makeSnippet(item.body, item.tokens);
      if (snippetText) {
        var snippet = document.createElement('span');
        snippet.className = 'search-result-snippet';
        appendHighlighted(snippet, snippetText, item.tokens);
        body.appendChild(snippet);
      }
      button.appendChild(body);

      var enter = document.createElement('span');
      enter.className = 'search-result-enter';
      enter.setAttribute('aria-hidden', 'true');
      enter.textContent = '↵';
      button.appendChild(enter);

      button.addEventListener('click', function () { activateResult(index); });
      return button;
    }

    function setActive(index, shouldScroll) {
      if (!currentResults.length) {
        activeIndex = -1;
        input.removeAttribute('aria-activedescendant');
        return;
      }
      activeIndex = ((index % currentResults.length) + currentResults.length) % currentResults.length;
      var options = resultsEl.querySelectorAll('.search-result');
      Array.prototype.forEach.call(options, function (option, optionIndex) {
        var active = optionIndex === activeIndex;
        option.classList.toggle('is-active', active);
        option.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      var activeOption = options[activeIndex];
      if (activeOption) {
        input.setAttribute('aria-activedescendant', activeOption.id);
        if (shouldScroll) activeOption.scrollIntoView({ block: 'nearest' });
      }
    }

    function renderEmpty(query) {
      var empty = document.createElement('div');
      empty.className = 'search-empty';
      var iconWrap = document.createElement('span');
      iconWrap.className = 'search-empty-icon';
      iconWrap.appendChild(makeIcon('#i-search'));
      empty.appendChild(iconWrap);
      var heading = document.createElement('h3');
      var shown = clean(query);
      if (shown.length > 56) shown = shown.slice(0, 55) + '…';
      heading.textContent = 'No matches for “' + shown + '”';
      empty.appendChild(heading);
      var hint = document.createElement('p');
      hint.textContent = 'Try a feature name, a shortcut like Cmd K, or a question from the FAQ.';
      empty.appendChild(hint);
      resultsEl.appendChild(empty);
    }

    function renderSearch() {
      while (resultsEl.firstChild) resultsEl.removeChild(resultsEl.firstChild);
      activeIndex = -1;
      input.removeAttribute('aria-activedescendant');
      currentResults = [];

      var query = clean(input.value);
      var tokens = tokenizeQuery(query);
      if (!tokens.length) {
        SECTIONS.forEach(function (section) {
          var target = sectionElement(section.key);
          if (!target) return;
          currentResults.push({
            id: 'site-search-section-' + section.key,
            section: 'Section',
            context: '',
            icon: section.icon,
            title: section.label,
            body: section.desc,
            target: target,
            action: null,
            block: 'start',
            tokens: []
          });
        });
        var sectionFragment = document.createDocumentFragment();
        currentResults.forEach(function (item, index) {
          sectionFragment.appendChild(buildResultButton(item, index));
        });
        resultsEl.appendChild(sectionFragment);
        statusEl.textContent = 'Jump to a section';
        if (currentResults.length) setActive(0, false);
        return;
      }

      var phrase = foldText(query).text;
      var matches = [];
      records.forEach(function (record) {
        var score = scoreRecord(record, tokens, phrase);
        if (score >= 0) matches.push({ record: record, score: score });
      });
      matches.sort(function (a, b) {
        if (b.score !== a.score) return b.score - a.score;
        if (a.record.sectionOrder !== b.record.sectionOrder) return a.record.sectionOrder - b.record.sectionOrder;
        return a.record.order - b.record.order;
      });

      var total = matches.length;
      var shown = matches.slice(0, MAX_RESULTS);
      currentResults = shown.map(function (match) {
        var record = match.record;
        return {
          id: record.id,
          section: record.section,
          context: record.context,
          icon: record.icon,
          title: record.title,
          body: record.body,
          target: record.target,
          action: record.action,
          block: record.block,
          tokens: tokens
        };
      });
      if (!total) {
        renderEmpty(query);
        statusEl.textContent = 'No results';
        return;
      }
      var fragment = document.createDocumentFragment();
      currentResults.forEach(function (item, index) {
        fragment.appendChild(buildResultButton(item, index));
      });
      resultsEl.appendChild(fragment);
      statusEl.textContent = total === 1
        ? '1 result'
        : (total > MAX_RESULTS
          ? 'Showing ' + currentResults.length + ' of ' + total + ' results'
          : total + ' results');
      setActive(0, false);
    }

    function activateResult(index) {
      var item = currentResults[index];
      if (!item) return;
      var target = item.target;
      var action = item.action;
      closeSearch();
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          if (action) {
            try { action(); } catch (err) { /* keep navigation working */ }
          }
          revealTarget(target, item.block);
        });
      });
    }

    function revealTarget(target, block) {
      if (!target || !document.contains(target)) return;
      var details = target.closest ? target.closest('details') : null;
      if (details) details.open = true;
      var reveal = target.closest ? target.closest('.reveal') : null;
      if (reveal) reveal.classList.add('in');
      Array.prototype.forEach.call(document.querySelectorAll('.search-hit'), function (el) {
        el.classList.remove('search-hit');
      });
      target.classList.remove('search-hit');
      void target.offsetWidth;
      target.classList.add('search-hit');
      target.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: block || 'center'
      });
      window.clearTimeout(hitTimer);
      hitTimer = window.setTimeout(function () {
        target.classList.remove('search-hit');
      }, 2700);
    }

    function handleClosed() {
      input.setAttribute('aria-expanded', 'false');
      if (lastFocused && document.contains(lastFocused) && typeof lastFocused.focus === 'function') {
        try {
          lastFocused.focus({ preventScroll: true });
        } catch (err) {
          try { lastFocused.focus(); } catch (err2) { /* focus was lost */ }
        }
      }
      lastFocused = null;
    }

    function openSearch() {
      var lightbox = document.getElementById('lightbox');
      var lightboxWasOpen = !!(lightbox && lightbox.open);
      if (lightboxWasOpen) {
        if (typeof lightbox.close === 'function') lightbox.close();
        else lightbox.removeAttribute('open');
      }
      if (!dialog.open) {
        lastFocused = lightboxWasOpen ? trigger : document.activeElement;
        buildIndex();
        input.value = '';
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        } else {
          dialog.setAttribute('open', '');
        }
        input.setAttribute('aria-expanded', 'true');
        renderSearch();
      } else {
        input.setAttribute('aria-expanded', 'true');
      }
      input.focus();
      input.select();
    }

    function closeSearch() {
      if (typeof dialog.close === 'function' && dialog.open) {
        dialog.close();
      } else if (dialog.hasAttribute('open')) {
        dialog.removeAttribute('open');
        handleClosed();
      }
    }

    if (trigger) trigger.addEventListener('click', openSearch);
    if (closeButton) closeButton.addEventListener('click', closeSearch);
    input.addEventListener('input', renderSearch);
    input.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (currentResults.length) setActive(activeIndex + 1, true);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (currentResults.length) setActive(activeIndex - 1, true);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        if (activeIndex >= 0) activateResult(activeIndex);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeSearch();
      }
    });
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) closeSearch();
    });
    dialog.addEventListener('cancel', function (event) {
      event.preventDefault();
      closeSearch();
    });
    dialog.addEventListener('close', handleClosed);

    document.addEventListener('keydown', function (event) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
      var key = (event.key || '').toLowerCase();
      if (key !== 'f' && event.code !== 'KeyF') return;
      event.preventDefault();
      openSearch();
    }, true);
  })();

})();
