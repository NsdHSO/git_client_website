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
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.showcase-tabs .tab'));
  var shotImg = document.getElementById('showcase-img');
  var shotButton = document.getElementById('showcase-shot');
  var shotTitle = document.getElementById('showcase-title');
  var shotCaption = document.getElementById('showcase-caption');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      tabs.forEach(function (other) {
        other.classList.remove('is-active');
        other.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('is-active');
      tab.setAttribute('aria-selected', 'true');
      if (shotImg) shotImg.src = tab.dataset.shot;
      if (shotButton) shotButton.dataset.lightbox = tab.dataset.shot;
      if (shotTitle) shotTitle.textContent = tab.dataset.title;
      if (shotCaption) shotCaption.textContent = tab.dataset.caption;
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
    if (!caption && trigger.id === 'showcase-shot' && shotCaption) {
      caption = (shotTitle ? shotTitle.textContent + ' — ' : '') + shotCaption.textContent;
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

  // Resolve download links from the public app repository's GitHub Releases.
  // Fails quietly (leaving fallback links) when offline, rate-limited, or the
  // app repository is private.
  (function resolveDownloads() {
    var API = 'https://api.github.com/repos/NsdHSO/git_client/releases?per_page=20';
    if (!window.fetch) return;
    fetch(API, { headers: { Accept: 'application/vnd.github+json' } })
      .then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
      })
      .then(function (releases) {
        if (!Array.isArray(releases)) return;
        var published = releases.filter(function (r) { return !r.draft; });
        var production = published.find(function (r) { return !r.prerelease; });
        var preview = published.find(function (r) { return r.tag_name === 'preview'; }) ||
          published.find(function (r) { return r.prerelease; });
        function zipAsset(release) {
          if (!release || !Array.isArray(release.assets)) return null;
          return release.assets.find(function (a) { return /\.zip$/i.test(a.name); }) || null;
        }
        function update(linkId, labelId, release) {
          var link = document.getElementById(linkId);
          var label = document.getElementById(labelId);
          if (!release) return;
          var asset = zipAsset(release);
          if (link) {
            link.href = asset ? asset.browser_download_url : release.html_url;
            if (asset) link.setAttribute('download', asset.name);
          }
          if (label) label.textContent = release.tag_name + (asset ? ' · ' + asset.name : '');
        }
        update('dl-production', 'dl-production-version', production);
        update('dl-preview', 'dl-preview-version', preview);
        var latest = document.getElementById('download-latest');
        if (latest) {
          var chosen = production || preview;
          if (chosen) {
            var chosenAsset = zipAsset(chosen);
            latest.href = chosenAsset ? chosenAsset.browser_download_url : chosen.html_url;
          }
        }
        if (preview) {
          var manifest = (preview.assets || []).find(function (a) { return a.name === 'gitclient-update.json'; });
          if (manifest) {
            fetch(manifest.browser_download_url, { headers: { Accept: 'application/vnd.github.raw+json' } })
              .then(function (r) { return r.ok ? r.json() : null; })
              .then(function (data) {
                if (!data || !data.version) return;
                var label = document.getElementById('dl-preview-version');
                if (label) label.textContent = data.version + ' · build ' + data.build;
              })
              .catch(function () {});
          }
        }
      })
      .catch(function () { /* keep static fallback links */ });
  })();

})();
