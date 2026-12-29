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
  var showcaseGhost = null;
  var showcaseShotRequest = 0;
  var showcaseResizeObserver = null;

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
    });
  });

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

})();
