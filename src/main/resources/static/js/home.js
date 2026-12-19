let featuredMovies = [];
let heroIdx = 0;
let activeBgLayer = 'a';
let publicConfig = { googleMapsApiKey: '', tmdbConfigured: false };
let allTheatres = [];
let userCoords = null;
let leafletMap = null;
let googleMap = null;
let googleScriptPromise = null;
let heroTrailerTimer = null;
let heroTrailerMuted = true;
let heroTrailerPaused = false;
let heroCurrentVidId = null;

document.addEventListener('DOMContentLoaded', async () => {
  initScrollReveal();

  const themeSel = document.getElementById('theme-selector');
  if (themeSel) {
    themeSel.value = localStorage.getItem('cineverse_theme_v2') || 'obsidian';
    themeSel.addEventListener('change', () => {
      const val = themeSel.value;
      localStorage.setItem('cineverse_theme_v2', val);
      if (val === 'obsidian') document.documentElement.removeAttribute('data-theme');
      else document.documentElement.setAttribute('data-theme', val);
      const dTheme = document.getElementById('drawer-theme-selector');
      if (dTheme) dTheme.value = val;
    });
  }

  // Whole Hero Banner clickable to open booking
  const heroSection = document.getElementById('hero-section');
  const openHeroBooking = () => {
    const movie = featuredMovies[heroIdx];
    if (movie && movie.id) {
      window.location.href = `/movie.html?id=${movie.id}`;
    }
  };
  heroSection.addEventListener('click', (e) => {
    if (e.target.closest('button, a, .hero-dots')) return;
    openHeroBooking();
  });
  heroSection.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      if (e.target.closest('button, a')) return;
      e.preventDefault();
      openHeroBooking();
    }
  });

  // Hero trailer controls (stopPropagation so they don't trigger banner navigation)
  document.getElementById('hero-prev-arrow').addEventListener('click', (e) => { e.stopPropagation(); prevHeroMovie(); });
  document.getElementById('hero-next-arrow').addEventListener('click', (e) => { e.stopPropagation(); nextHeroMovie(); });
  document.getElementById('hero-cinema-btn').addEventListener('click', (e) => { e.stopPropagation(); openHomeCinemaModal(featuredMovies[heroIdx]); });
  document.getElementById('hero-mute-btn').addEventListener('click', (e) => { e.stopPropagation(); toggleHeroMute(); });
  document.getElementById('hero-toggle-vid-btn').addEventListener('click', (e) => { e.stopPropagation(); toggleHeroPlayPause(); });
  document.getElementById('hero-replay-btn').addEventListener('click', (e) => { e.stopPropagation(); replayHeroTrailer(); });

  // Home Theatre Trailer Modal close handlers
  const modal = document.getElementById('home-trailer-modal');
  const closeModal = () => {
    const shell = modal.querySelector('.cinema-screen-shell');
    if (shell) shell.innerHTML = '<iframe id="home-trailer-iframe" src="" allowfullscreen></iframe>';
    modal.classList.remove('open');
  };
  document.getElementById('home-close-trailer-btn').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('open')) closeModal(); });

  // Touch swipe support on hero for mobile phones
  let touchStartX = 0;
  heroSection.addEventListener('touchstart', (e) => { touchStartX = e.changedTouches[0].clientX; }, { passive: true });
  heroSection.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 55) {
      if (dx < 0) nextHeroMovie();
      else prevHeroMovie();
    }
  }, { passive: true });

  await CineverseAPI.loadCurrentUser();
  try {
    publicConfig = await CineverseAPI.request('/api/config/public');
  } catch {}

  await loadCities();
  await Promise.all([applyFilters(), loadTheatres()]);

  const onCityChange = async (val) => {
    document.getElementById('city-selector').value = val;
    const dCity = document.getElementById('drawer-city-selector');
    if (dCity) dCity.value = val;
    localStorage.setItem('cineverse_city', val);
    await Promise.all([applyFilters(), loadTheatres()]);
  };
  document.getElementById('city-selector').addEventListener('change', (e) => onCityChange(e.target.value));
  const dCity = document.getElementById('drawer-city-selector');
  if (dCity) dCity.addEventListener('change', (e) => onCityChange(e.target.value));

  document.getElementById('detect-location-btn').addEventListener('click', detectNearestLocation);
  document.getElementById('drawer-near-me-btn')?.addEventListener('click', detectNearestLocation);

  const tSearch = document.getElementById('theatre-search-input');
  if (tSearch) {
    tSearch.addEventListener('input', debounce(() => renderTheatresListAndMap(tSearch.value.trim()), 200));
  }
  document.getElementById('search-input').addEventListener('input', debounce(applyFilters, 220));
  document.getElementById('filter-language').addEventListener('change', syncChipToLangAndFilter);
  document.getElementById('filter-genre').addEventListener('change', applyFilters);
  document.getElementById('filter-rating').addEventListener('change', applyFilters);
  document.getElementById('filter-reset-btn').addEventListener('click', () => {
    document.getElementById('search-input').value = '';
    document.getElementById('filter-language').value = 'ALL';
    document.getElementById('filter-genre').value = 'ALL';
    document.getElementById('filter-rating').value = '';
    document.querySelectorAll('#quick-lang-chips .chip-btn').forEach(b => b.classList.toggle('active', b.dataset.lang === 'ALL'));
    onCityChange('ALL');
  });

  // Live real-time clock in navbar
  const clockEl = document.getElementById('live-clock');
  if (clockEl) {
    const tick = () => {
      clockEl.textContent = 'LIVE • ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };
    tick();
    setInterval(tick, 15000);
  }

  document.getElementById('launch-3d-demo-btn').addEventListener('click', launchDemoAuditorium);

  document.querySelectorAll('#quick-lang-chips .chip-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#quick-lang-chips .chip-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('filter-language').value = btn.dataset.lang;
      applyFilters();
    });
  });
});

function syncChipToLangAndFilter() {
  const lang = document.getElementById('filter-language').value;
  document.querySelectorAll('#quick-lang-chips .chip-btn').forEach(b => b.classList.toggle('active', b.dataset.lang === lang));
  applyFilters();
}

function initScrollReveal() {
  const els = document.querySelectorAll('.reveal-on-scroll');
  if (!('IntersectionObserver' in window)) {
    els.forEach(el => el.classList.add('visible'));
    return;
  }
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08 });
  els.forEach(el => obs.observe(el));
}

async function loadCities() {
  try {
    const cities = await CineverseAPI.request('/api/cities');
    const sel = document.getElementById('city-selector');
    const dSec = document.getElementById('drawer-city-section');
    const dSel = document.getElementById('drawer-city-selector');
    cities.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      sel.appendChild(opt);
      if (dSel) {
        const opt2 = opt.cloneNode(true);
        dSel.appendChild(opt2);
      }
    });
    if (dSec) dSec.style.display = 'flex';
    const saved = localStorage.getItem('cineverse_city');
    if (saved && (saved === 'ALL' || cities.includes(saved))) {
      sel.value = saved;
      if (dSel) dSel.value = saved;
    }
  } catch {}
}

function showSkeletons(containerId, count = 4) {
  const grid = document.getElementById(containerId);
  if (!grid) return;
  grid.innerHTML = Array.from({ length: count }, () => `<div class="skeleton skeleton-card"></div>`).join('');
}

async function applyFilters() {
  const q = document.getElementById('search-input').value.trim();
  const language = document.getElementById('filter-language').value;
  const genre = document.getElementById('filter-genre').value;
  const minRating = document.getElementById('filter-rating').value;
  const city = document.getElementById('city-selector').value;

  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (language !== 'ALL') params.set('language', language);
  if (genre !== 'ALL') params.set('genre', genre);
  if (minRating) params.set('minRating', minRating);
  if (city && city !== 'ALL') params.set('city', city);

  showSkeletons('now-showing-grid', 4);
  try {
    const filtered = await CineverseAPI.request(`/api/movies?${params.toString()}`);
    if (featuredMovies.length === 0 && filtered.length > 0) {
      const nowOnly = filtered.filter(m => m.status === 'NOW_SHOWING');
      const pool = nowOnly.length > 0 ? nowOnly : filtered;
      featuredMovies = pool.filter(m => m.featured).length >= 3
        ? pool.filter(m => m.featured)
        : pool.slice(0, 8);
      renderHeroDots();
      renderHero(featuredMovies[0]);
    }
    renderMovieGrid('now-showing-grid', filtered.filter(m => m.status === 'NOW_SHOWING'), false);
    renderMovieGrid('upcoming-grid', filtered.filter(m => m.status === 'UPCOMING'), true);
  } catch (err) {
    CineverseAPI.toast(err.message, 'error');
  }
}

function renderHeroDots() {
  const dotsWrap = document.getElementById('hero-dots');
  if (!dotsWrap) return;
  dotsWrap.innerHTML = featuredMovies.map((_, idx) => `
    <button type="button" class="hero-dot ${idx === heroIdx ? 'active' : ''}" data-slide="${idx}" aria-label="Slide ${idx + 1}"></button>
  `).join('');
  dotsWrap.querySelectorAll('.hero-dot').forEach(dot => {
    dot.addEventListener('click', (e) => {
      e.stopPropagation();
      heroIdx = Number(dot.dataset.slide);
      renderHero(featuredMovies[heroIdx]);
    });
  });
}

function nextHeroMovie() {
  if (!featuredMovies.length) return;
  heroIdx = (heroIdx + 1) % featuredMovies.length;
  renderHero(featuredMovies[heroIdx]);
}

function prevHeroMovie() {
  if (!featuredMovies.length) return;
  heroIdx = (heroIdx - 1 + featuredMovies.length) % featuredMovies.length;
  renderHero(featuredMovies[heroIdx]);
}

function renderHero(movie) {
  if (!movie) return;
  const hero = document.getElementById('hero-section');
  const content = document.getElementById('hero-content');
  const videoWrap = document.getElementById('hero-video-wrap');
  const muteBtn = document.getElementById('hero-mute-btn');
  const toggleBtn = document.getElementById('hero-toggle-vid-btn');
  const replayBtn = document.getElementById('hero-replay-btn');
  const counterEl = document.getElementById('hero-counter');

  if (counterEl) counterEl.textContent = `${heroIdx + 1} / ${featuredMovies.length}`;
  document.querySelectorAll('#hero-dots .hero-dot').forEach((d, idx) => d.classList.toggle('active', idx === heroIdx));

  // Crossfade HD movie screenshot background layer
  const nextLayerId = activeBgLayer === 'a' ? 'hero-bg-b' : 'hero-bg-a';
  const curLayerId = activeBgLayer === 'a' ? 'hero-bg-a' : 'hero-bg-b';
  const nextEl = document.getElementById(nextLayerId);
  const curEl = document.getElementById(curLayerId);
  const bgSrc = movie.backdropUrl || movie.posterUrl || CineverseAPI.fallbackPoster();
  nextEl.style.backgroundImage = `url('${bgSrc}')`;
  nextEl.classList.remove('active');
  void nextEl.offsetWidth; // trigger smooth animation restart
  nextEl.classList.add('active');
  curEl.classList.remove('active');
  activeBgLayer = activeBgLayer === 'a' ? 'b' : 'a';

  // Smooth content slide/fade transition
  content.classList.add('switching');
  setTimeout(() => {
    document.getElementById('hero-title').textContent = movie.title;
    document.getElementById('hero-desc').textContent = movie.description;
    document.getElementById('hero-meta').innerHTML = `
      <span>★ ${movie.rating}</span>
      <span>• ${CineverseAPI.escapeHtml(movie.genre)}</span>
      <span>• ${CineverseAPI.escapeHtml(movie.language)}</span>
      <span>• ${movie.durationMinutes} min</span>
      <span>• ${CineverseAPI.escapeHtml(movie.certification)}</span>
    `;
    const btn = document.getElementById('hero-book-btn');
    btn.href = `/movie.html?id=${movie.id}`;
    btn.textContent = movie.status === 'UPCOMING' ? 'View Details' : 'Book Tickets';
    content.classList.remove('switching');
  }, 140);

  // Clean reset & auto-start trailer stage after 2.6 seconds
  if (heroTrailerTimer) clearTimeout(heroTrailerTimer);
  hero.classList.remove('trailer-active');
  videoWrap.classList.remove('playing');
  videoWrap.innerHTML = '';
  heroTrailerMuted = true;
  heroTrailerPaused = false;
  muteBtn.style.display = 'none';
  toggleBtn.style.display = 'none';
  replayBtn.style.display = 'none';

  const vidMatch = movie.trailerUrl ? movie.trailerUrl.match(/\/embed\/([a-zA-Z0-9_-]{11})/) : null;
  heroCurrentVidId = vidMatch ? vidMatch[1] : null;
  if (heroCurrentVidId) {
    heroTrailerTimer = setTimeout(() => {
      startHeroTrailerIframe(heroCurrentVidId, true);
    }, 2600);
  }
}

function startHeroTrailerIframe(vidId, muted) {
  const hero = document.getElementById('hero-section');
  const videoWrap = document.getElementById('hero-video-wrap');
  const muteBtn = document.getElementById('hero-mute-btn');
  const toggleBtn = document.getElementById('hero-toggle-vid-btn');
  const replayBtn = document.getElementById('hero-replay-btn');
  const origin = encodeURIComponent(window.location.origin);

  videoWrap.innerHTML = `<iframe id="hero-yt-iframe" src="https://www.youtube.com/embed/${vidId}?autoplay=1&mute=${muted ? 1 : 0}&controls=0&loop=1&playlist=${vidId}&modestbranding=1&rel=0&playsinline=1&enablejsapi=1&origin=${origin}" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
  videoWrap.classList.add('playing');
  hero.classList.add('trailer-active');
  heroTrailerMuted = muted;
  heroTrailerPaused = false;

  muteBtn.style.display = 'inline-flex';
  muteBtn.textContent = muted ? '🔇 Unmute' : '🔊 Mute';
  toggleBtn.style.display = 'inline-flex';
  toggleBtn.textContent = '⏸ Pause';
  replayBtn.style.display = 'inline-flex';
}

function toggleHeroMute() {
  const iframe = document.getElementById('hero-yt-iframe');
  const muteBtn = document.getElementById('hero-mute-btn');
  if (!iframe || !iframe.contentWindow) return;
  heroTrailerMuted = !heroTrailerMuted;
  iframe.contentWindow.postMessage(JSON.stringify({
    event: 'command', func: heroTrailerMuted ? 'mute' : 'unMute', args: []
  }), '*');
  muteBtn.textContent = heroTrailerMuted ? '🔇 Unmute' : '🔊 Mute';
}

function toggleHeroPlayPause() {
  const iframe = document.getElementById('hero-yt-iframe');
  const videoWrap = document.getElementById('hero-video-wrap');
  const toggleBtn = document.getElementById('hero-toggle-vid-btn');
  const hero = document.getElementById('hero-section');
  if (!iframe || !iframe.contentWindow) return;
  heroTrailerPaused = !heroTrailerPaused;
  iframe.contentWindow.postMessage(JSON.stringify({
    event: 'command', func: heroTrailerPaused ? 'pauseVideo' : 'playVideo', args: []
  }), '*');
  videoWrap.classList.toggle('playing', !heroTrailerPaused);
  hero.classList.toggle('trailer-active', !heroTrailerPaused);
  toggleBtn.textContent = heroTrailerPaused ? '▶ Resume' : '⏸ Pause';
}

function replayHeroTrailer() {
  if (!heroCurrentVidId) return;
  startHeroTrailerIframe(heroCurrentVidId, false);
}

function openHomeCinemaModal(movie) {
  if (!movie || !movie.trailerUrl) {
    return CineverseAPI.toast('Trailer unavailable for this movie.', 'info');
  }
  playTheatreBassIntro();
  const modal = document.getElementById('home-trailer-modal');
  const titleEl = document.getElementById('home-trailer-title');
  const bookLink = document.getElementById('home-trailer-book-link');
  const ytLink = document.getElementById('home-trailer-yt-link');
  const shell = modal.querySelector('.cinema-screen-shell');

  titleEl.textContent = `${movie.title} — Official Trailer`;
  if (bookLink) {
    if (movie.status === 'UPCOMING') {
      bookLink.href = `/movie.html?id=${movie.id}`;
      bookLink.textContent = 'View Details';
    } else {
      bookLink.href = `/movie.html?id=${movie.id}`;
      bookLink.textContent = 'Book Tickets';
    }
  }
  const vidMatch = movie.trailerUrl.match(/\/embed\/([a-zA-Z0-9_-]{11})/);
  const vidId = vidMatch ? vidMatch[1] : null;
  ytLink.href = vidId ? `https://www.youtube.com/watch?v=${vidId}` : movie.trailerUrl.replace('/embed/', '/watch?v=');

  // Open modal FIRST so browser treats iframe as visible during playback
  modal.classList.add('open');

  // Create a brand-new iframe every time with controls=1 & no conflicting origin param
  const embedSrc = vidId
    ? `https://www.youtube.com/embed/${vidId}?autoplay=1&rel=0&modestbranding=1&playsinline=1&controls=1`
    : `${movie.trailerUrl}${movie.trailerUrl.includes('?') ? '&' : '?'}autoplay=1&rel=0&playsinline=1&controls=1`;

  shell.innerHTML = `<iframe id="home-trailer-iframe" src="${embedSrc}" title="${CineverseAPI.escapeHtml(movie.title)} Trailer" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
}

function playTheatreBassIntro() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(52, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.9);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.28, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.0);
  } catch {}
}

// Every movie card banner is fully clickable (Now Showing -> booking; Upcoming -> trailer modal)
function renderMovieGrid(containerId, movies, trailersOnly = false) {
  const grid = document.getElementById(containerId);
  if (!grid) return;
  if (!movies || movies.length === 0) {
    grid.innerHTML = `<div class="glass-card" style="grid-column:1/-1;color:var(--text-secondary);">No movies currently match this location/filter. Try selecting "All Locations".</div>`;
    return;
  }
  grid.innerHTML = movies.map((m, idx) => {
    const delay = Math.min(idx * 40, 320);
    const isUpcoming = trailersOnly || m.status === 'UPCOMING';
    const bookingUrl = `/movie.html?id=${m.id}`;
    const safePoster = CineverseAPI.escapeHtml(m.posterUrl || '/images/poster-fallback.svg');
    return `
      <article class="movie-card" style="animation-delay:${delay}ms;" role="link" tabindex="0" data-id="${m.id}" data-upcoming="${isUpcoming}" data-href="${bookingUrl}" aria-label="${CineverseAPI.escapeHtml(m.title)}">
        <div class="movie-poster-wrap" style="--poster-bg:url('${safePoster}');">
          <img src="${safePoster}" alt="${CineverseAPI.escapeHtml(m.title)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='/images/poster-fallback.svg';" />
          <span class="status-ribbon ${isUpcoming ? 'upcoming' : ''}">${isUpcoming ? 'Trailer Only' : 'Now Showing'}</span>
          <span class="rating-pill">★ ${m.rating}</span>
          <div class="poster-play-overlay">
            <span class="poster-tap-hint">${isUpcoming ? '▶ Watch Trailer' : 'Tap to Book →'}</span>
          </div>
        </div>
        <div class="movie-body">
          <h3 class="movie-title">${CineverseAPI.escapeHtml(m.title)}</h3>
          <div class="movie-meta">${CineverseAPI.escapeHtml(m.genre)} • ${CineverseAPI.escapeHtml(m.language)}</div>
          <div class="movie-meta">${m.durationMinutes} min • ${CineverseAPI.escapeHtml(m.certification)} • ${m.releaseDate}</div>
          <div class="movie-actions">
            ${isUpcoming
              ? `<button type="button" class="btn btn-outline btn-sm upcoming-trailer-btn" data-id="${m.id}" style="width:100%;">▶ Watch Trailer</button>`
              : `<a href="${bookingUrl}" class="btn btn-primary btn-sm" style="width:100%;">Book Tickets</a>`}
          </div>
        </div>
      </article>
    `;
  }).join('');

  // Fill every poster box cleanly edge-to-edge: upgrade YouTube hqdefault (black bars) to maxresdefault,
  // or crop out baked-in bars cleanly with .yt-hq-fallback scale if no HD still exists
  grid.querySelectorAll('.movie-poster-wrap img').forEach(img => {
    const applyFit = () => {
      if (!img.naturalWidth || !img.naturalHeight) return;
      if (img.src.includes('i.ytimg.com/vi/') && img.src.includes('/hqdefault.jpg')) {
        const hdUrl = img.src.replace('/hqdefault.jpg', '/maxresdefault.jpg');
        const probe = new Image();
        probe.onload = () => {
          if (probe.naturalWidth >= 1200) {
            img.src = hdUrl;
            img.parentElement.classList.remove('yt-hq-fallback');
          } else {
            img.parentElement.classList.add('yt-hq-fallback');
          }
        };
        probe.onerror = () => img.parentElement.classList.add('yt-hq-fallback');
        probe.src = hdUrl;
      }
    };
    if (img.complete) applyFit();
    else img.addEventListener('load', applyFit, { once: true });
  });

  grid.querySelectorAll('.movie-card').forEach(card => {
    const isUp = card.dataset.upcoming === 'true';
    const movieObj = movies.find(x => String(x.id) === card.dataset.id);
    const act = () => {
      if (isUp && movieObj) openHomeCinemaModal(movieObj);
      else window.location.href = card.dataset.href;
    };
    card.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      if (e.target.closest('.upcoming-trailer-btn')) {
        if (movieObj) openHomeCinemaModal(movieObj);
        return;
      }
      act();
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        act();
      }
    });
  });
}

async function loadTheatres() {
  try {
    const city = document.getElementById('city-selector').value;
    const url = city && city !== 'ALL' ? `/api/theatres?city=${encodeURIComponent(city)}` : '/api/theatres';
    allTheatres = await CineverseAPI.request(url);

    if (userCoords) {
      allTheatres.forEach(t => {
        if (t.latitude != null && t.longitude != null) {
          t.distanceKm = haversineKm(userCoords.lat, userCoords.lng, t.latitude, t.longitude);
        }
      });
      allTheatres.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
    }

    renderTheatresListAndMap('');
  } catch {
    CineverseAPI.toast('Could not load theatres', 'error');
  }
}

function renderTheatresListAndMap(query) {
  const q = (query || '').toLowerCase();
  const list = q
    ? allTheatres.filter(t =>
        t.name.toLowerCase().includes(q) ||
        t.city.toLowerCase().includes(q) ||
        t.address.toLowerCase().includes(q))
    : allTheatres;

  const grid = document.getElementById('theatres-grid');
  if (!list.length) {
    grid.innerHTML = `<div class="glass-card" style="grid-column:1/-1;color:var(--text-secondary);">No theatres match "${CineverseAPI.escapeHtml(query)}".</div>`;
    return;
  }
  grid.innerHTML = list.map(t => {
    const distBadge = t.distanceKm != null
      ? `<span class="badge badge-spacious">${t.distanceKm.toFixed(1)} km</span>`
      : `<span class="badge">${t.totalScreens} Screen${t.totalScreens > 1 ? 's' : ''}</span>`;
    const dirUrl = (t.latitude != null && t.longitude != null)
      ? `https://www.google.com/maps/dir/?api=1&destination=${t.latitude},${t.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t.name + ' ' + t.city)}`;
    return `
      <div class="glass-card" style="display:flex;flex-direction:column;gap:0.4rem;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
          <h3 style="font-size:0.98rem;font-weight:700;">${CineverseAPI.escapeHtml(t.name)}</h3>
          ${distBadge}
        </div>
        <div style="color:var(--accent-cyan);font-size:0.86rem;font-weight:700;">${CineverseAPI.escapeHtml(t.city)}</div>
        <p style="color:var(--text-secondary);font-size:0.84rem;margin-bottom:0.35rem;">${CineverseAPI.escapeHtml(t.address)}</p>
        <a href="${dirUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="margin-top:auto;">
          Directions (Google Maps) ↗
        </a>
      </div>
    `;
  }).join('');

  renderTheatreMap(list);
}

function detectNearestLocation() {
  if (!navigator.geolocation) {
    return CineverseAPI.toast('Geolocation is not supported by your browser.', 'error');
  }
  CineverseAPI.toast('Detecting your nearest Cineverse city...', 'info');
  navigator.geolocation.getCurrentPosition(async (pos) => {
    userCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    const all = await CineverseAPI.request('/api/theatres');
    let nearest = null;
    let minKm = Infinity;
    for (const t of all) {
      if (t.latitude != null && t.longitude != null) {
        const d = haversineKm(userCoords.lat, userCoords.lng, t.latitude, t.longitude);
        if (d < minKm) { minKm = d; nearest = t; }
      }
    }
    if (nearest) {
      document.getElementById('city-selector').value = nearest.city;
      const dCity = document.getElementById('drawer-city-selector');
      if (dCity) dCity.value = nearest.city;
      localStorage.setItem('cineverse_city', nearest.city);
      CineverseAPI.toast(`Nearest: ${nearest.city} (${minKm.toFixed(1)} km to ${nearest.name})`, 'success');
      await Promise.all([applyFilters(), loadTheatres()]);
    }
  }, () => {
    CineverseAPI.toast('Location permission denied. Choose a city from the menu.', 'error');
  });
}

// Public-ready Map: always renders crisp OpenStreetMap dark-mode map instantly on Render, phones & localhost
// (no API key or referrer restriction failures ever!)
function renderTheatreMap(theatres) {
  const withCoords = theatres.filter(t => t.latitude != null && t.longitude != null);
  if (!withCoords.length) return;
  const sub = document.getElementById('map-subtitle');
  if (sub) {
    sub.textContent = 'Interactive Worldwide Map (OpenStreetMap) — Works on all phones & Render with Google Maps directions';
  }
  renderLeafletMap(withCoords);
}

function loadGoogleMapsAndRender(theatres) {
  let fellBack = false;
  const fallbackToLeaflet = () => {
    if (fellBack) return;
    fellBack = true;
    document.getElementById('map-subtitle').textContent = 'Interactive Worldwide Map (OpenStreetMap) — Click any pin for Google Maps Directions';
    renderLeafletMap(theatres);
  };

  window.gm_authFailure = fallbackToLeaflet;

  if (window.google && window.google.maps) {
    try { initGoogleMap(theatres); } catch { fallbackToLeaflet(); }
    return;
  }

  const timeoutId = setTimeout(fallbackToLeaflet, 4500);
  if (!googleScriptPromise) {
    googleScriptPromise = new Promise((resolve, reject) => {
      window.__initCineverseGMap = () => resolve();
      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(publicConfig.googleMapsApiKey)}&callback=__initCineverseGMap`;
      script.async = true;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  googleScriptPromise.then(() => {
    clearTimeout(timeoutId);
    if (fellBack) return;
    try {
      document.getElementById('map-subtitle').textContent = 'Interactive Theatre Map (Google Maps)';
      initGoogleMap(theatres);
      setTimeout(() => {
        if (document.querySelector('#theatre-map .gm-err-container')) fallbackToLeaflet();
      }, 1200);
    } catch {
      fallbackToLeaflet();
    }
  }).catch(() => {
    clearTimeout(timeoutId);
    fallbackToLeaflet();
  });
}

function initGoogleMap(theatres) {
  const container = document.getElementById('theatre-map');
  const center = { lat: theatres[0].latitude, lng: theatres[0].longitude };
  googleMap = new google.maps.Map(container, {
    center,
    zoom: theatres.length === 1 ? 13 : 5,
    styles: [
      { elementType: 'geometry', stylers: [{ color: '#0f172a' }] },
      { elementType: 'labels.text.fill', stylers: [{ color: '#94a3b8' }] },
      { elementType: 'labels.text.stroke', stylers: [{ color: '#06070b' }] },
      { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1e293b' }] },
      { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#020617' }] }
    ]
  });

  const bounds = new google.maps.LatLngBounds();
  theatres.forEach(t => {
    const pos = { lat: t.latitude, lng: t.longitude };
    bounds.extend(pos);
    const marker = new google.maps.Marker({ position: pos, map: googleMap, title: t.name });
    const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${t.latitude},${t.longitude}`;
    const info = new google.maps.InfoWindow({
      content: `<div style="color:#111;font-family:sans-serif;max-width:220px;">
        <strong>${CineverseAPI.escapeHtml(t.name)}</strong><br/>
        <span>${CineverseAPI.escapeHtml(t.address)}</span><br/>
        <a href="${dirUrl}" target="_blank" style="color:#059669;font-weight:700;">Get Directions ↗</a>
      </div>`
    });
    marker.addListener('click', () => info.open(googleMap, marker));
  });
  if (theatres.length > 1) googleMap.fitBounds(bounds);
}

function renderLeafletMap(theatres) {
  const container = document.getElementById('theatre-map');
  if (!container || typeof L === 'undefined') return;
  if (leafletMap) {
    leafletMap.remove();
    leafletMap = null;
  }
  container.innerHTML = '';
  leafletMap = L.map(container, { scrollWheelZoom: false }).setView(
    [theatres[0].latitude, theatres[0].longitude],
    theatres.length === 1 ? 13 : 3
  );

  // Use real OpenStreetMap tiles (zero API key required!) with sleek dark-mode CSS filter
  const osmTiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
  });
  let fallbackUsed = false;
  osmTiles.on('tileerror', () => {
    if (fallbackUsed) return;
    fallbackUsed = true;
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri',
      maxZoom: 16
    }).addTo(leafletMap);
    const tilePane = leafletMap.getPane('tilePane');
    if (tilePane) tilePane.classList.remove('cineverse-dark-map');
  });
  osmTiles.addTo(leafletMap);
  const tilePane = leafletMap.getPane('tilePane');
  if (tilePane) tilePane.classList.add('cineverse-dark-map');

  const bounds = [];
  theatres.forEach(t => {
    bounds.push([t.latitude, t.longitude]);
    const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${t.latitude},${t.longitude}`;
    const distLine = t.distanceKm != null ? `<br/><span style="color:#86efac;">${t.distanceKm.toFixed(1)} km away</span>` : '';
    L.marker([t.latitude, t.longitude])
      .addTo(leafletMap)
      .bindPopup(`<strong>${CineverseAPI.escapeHtml(t.name)}</strong><br/>${CineverseAPI.escapeHtml(t.city)}${distLine}<br/><a href="${dirUrl}" target="_blank" rel="noopener noreferrer">Directions (Google Maps) ↗</a>`);
  });
  if (bounds.length > 1) leafletMap.fitBounds(bounds, { padding: [34, 34] });
  setTimeout(() => leafletMap && leafletMap.invalidateSize(), 280);
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function launchDemoAuditorium() {
  try {
    const city = document.getElementById('city-selector').value;
    const url = city && city !== 'ALL' ? `/api/movies?status=NOW_SHOWING&city=${encodeURIComponent(city)}` : '/api/movies?status=NOW_SHOWING';
    const movies = await CineverseAPI.request(url);
    if (!movies.length) return CineverseAPI.toast('No active movies available', 'error');
    const shows = await CineverseAPI.request(`/api/movies/${movies[0].id}/shows`);
    if (!shows.length) return CineverseAPI.toast('No active showtimes found', 'error');
    window.location.href = `/auditorium.html?showId=${shows[0].id}`;
  } catch (err) {
    CineverseAPI.toast(err.message, 'error');
  }
}

function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}
