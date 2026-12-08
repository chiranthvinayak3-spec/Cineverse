let featuredMovies = [];
let heroIdx = 0;
let publicConfig = { googleMapsApiKey: '', tmdbConfigured: false };
let allTheatres = [];
let userCoords = null;
let leafletMap = null;
let googleMap = null;

document.addEventListener('DOMContentLoaded', async () => {
  const themeSel = document.getElementById('theme-selector');
  if (themeSel) {
    themeSel.value = localStorage.getItem('cineverse_theme') || 'doomsday';
    themeSel.addEventListener('change', () => {
      const val = themeSel.value;
      localStorage.setItem('cineverse_theme', val);
      if (val === 'doomsday') {
        document.documentElement.removeAttribute('data-theme');
      } else {
        document.documentElement.setAttribute('data-theme', val);
      }
    });
  }

  await CineverseAPI.loadCurrentUser();
  try {
    publicConfig = await CineverseAPI.request('/api/config/public');
  } catch {}

  await loadCities();
  await Promise.all([applyFilters(), loadTheatres()]);

  document.getElementById('city-selector').addEventListener('change', async () => {
    const city = document.getElementById('city-selector').value;
    localStorage.setItem('cineverse_city', city);
    await Promise.all([applyFilters(), loadTheatres()]);
  });

  document.getElementById('detect-location-btn').addEventListener('click', detectNearestLocation);
  const tSearch = document.getElementById('theatre-search-input');
  if (tSearch) {
    tSearch.addEventListener('input', debounce(() => renderTheatresListAndMap(tSearch.value.trim()), 200));
  }
  document.getElementById('search-input').addEventListener('input', debounce(applyFilters, 250));
  document.getElementById('filter-language').addEventListener('change', applyFilters);
  document.getElementById('filter-genre').addEventListener('change', applyFilters);
  document.getElementById('filter-rating').addEventListener('change', applyFilters);
  document.getElementById('filter-reset-btn').addEventListener('click', () => {
    document.getElementById('search-input').value = '';
    document.getElementById('filter-language').value = 'ALL';
    document.getElementById('filter-genre').value = 'ALL';
    document.getElementById('filter-rating').value = '';
    document.getElementById('city-selector').value = 'ALL';
    localStorage.setItem('cineverse_city', 'ALL');
    Promise.all([applyFilters(), loadTheatres()]);
  });

  document.getElementById('hero-next-btn').addEventListener('click', nextHeroMovie);
  document.getElementById('hero-next-arrow').addEventListener('click', nextHeroMovie);
  document.getElementById('hero-prev-arrow').addEventListener('click', prevHeroMovie);

  // Live real-time clock in navbar
  const clockEl = document.getElementById('live-clock');
  if (clockEl) {
    const tick = () => {
      const now = new Date();
      clockEl.textContent = 'LIVE • ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    };
    tick();
    setInterval(tick, 1000);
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

async function loadCities() {
  try {
    const cities = await CineverseAPI.request('/api/cities');
    const sel = document.getElementById('city-selector');
    cities.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c;
      opt.textContent = c;
      sel.appendChild(opt);
    });
    const saved = localStorage.getItem('cineverse_city');
    if (saved && (saved === 'ALL' || cities.includes(saved))) {
      sel.value = saved;
    }
  } catch {}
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

  try {
    const filtered = await CineverseAPI.request(`/api/movies?${params.toString()}`);
    if (featuredMovies.length === 0) {
      featuredMovies = filtered.length > 0 ? filtered : [];
      if (featuredMovies.length > 0) renderHero(featuredMovies[0]);
    }
    renderMovieGrid('now-showing-grid', filtered.filter(m => m.status === 'NOW_SHOWING'));
    renderMovieGrid('trending-grid', filtered.filter(m => m.trending));
    renderMovieGrid('upcoming-grid', filtered.filter(m => m.status === 'UPCOMING'));
  } catch (err) {
    CineverseAPI.toast(err.message, 'error');
  }
}

let heroTrailerTimer = null;
let heroTrailerMuted = true;
let heroTrailerPaused = false;

function nextHeroMovie() {
  if (featuredMovies.length > 0) {
    heroIdx = (heroIdx + 1) % featuredMovies.length;
    renderHero(featuredMovies[heroIdx]);
  }
}

function prevHeroMovie() {
  if (featuredMovies.length > 0) {
    heroIdx = (heroIdx - 1 + featuredMovies.length) % featuredMovies.length;
    renderHero(featuredMovies[heroIdx]);
  }
}

function renderHero(movie) {
  const hero = document.getElementById('hero-section');
  const videoWrap = document.getElementById('hero-video-wrap');
  const muteBtn = document.getElementById('hero-mute-btn');
  const toggleBtn = document.getElementById('hero-toggle-vid-btn');
  const counterEl = document.getElementById('hero-counter');
  if (counterEl && featuredMovies.length > 0) {
    counterEl.textContent = `${heroIdx + 1} / ${featuredMovies.length}`;
  }

  hero.style.backgroundImage = `url('${movie.backdropUrl || movie.posterUrl}')`;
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

  // Reset trailer state and start playing movie trailer after 3.5 seconds
  if (heroTrailerTimer) clearTimeout(heroTrailerTimer);
  videoWrap.classList.remove('playing');
  videoWrap.innerHTML = '';
  heroTrailerMuted = true;
  heroTrailerPaused = false;
  muteBtn.style.display = 'none';
  toggleBtn.style.display = 'none';

  const vidMatch = movie.trailerUrl ? movie.trailerUrl.match(/\/embed\/([a-zA-Z0-9_-]{11})/) : null;
  if (vidMatch) {
    const vidId = vidMatch[1];
    heroTrailerTimer = setTimeout(() => {
      const origin = encodeURIComponent(window.location.origin);
      videoWrap.innerHTML = `<iframe id="hero-yt-iframe" src="https://www.youtube.com/embed/${vidId}?autoplay=1&mute=1&controls=0&loop=1&playlist=${vidId}&modestbranding=1&rel=0&enablejsapi=1&origin=${origin}" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
      videoWrap.classList.add('playing');
      muteBtn.style.display = 'inline-flex';
      muteBtn.textContent = '🔇 Unmute Trailer';
      toggleBtn.style.display = 'inline-flex';
      toggleBtn.textContent = '⏸ Pause Trailer';
    }, 3500);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const muteBtn = document.getElementById('hero-mute-btn');
  const toggleBtn = document.getElementById('hero-toggle-vid-btn');
  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      const iframe = document.getElementById('hero-yt-iframe');
      if (!iframe || !iframe.contentWindow) return;
      heroTrailerMuted = !heroTrailerMuted;
      iframe.contentWindow.postMessage(JSON.stringify({
        event: 'command',
        func: heroTrailerMuted ? 'mute' : 'unMute',
        args: []
      }), '*');
      muteBtn.textContent = heroTrailerMuted ? '🔇 Unmute Trailer' : '🔊 Mute Trailer';
    });
  }
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      const iframe = document.getElementById('hero-yt-iframe');
      const videoWrap = document.getElementById('hero-video-wrap');
      if (!iframe || !iframe.contentWindow) return;
      heroTrailerPaused = !heroTrailerPaused;
      iframe.contentWindow.postMessage(JSON.stringify({
        event: 'command',
        func: heroTrailerPaused ? 'pauseVideo' : 'playVideo',
        args: []
      }), '*');
      videoWrap.classList.toggle('playing', !heroTrailerPaused);
      toggleBtn.textContent = heroTrailerPaused ? '▶ Resume Trailer' : '⏸ Pause Trailer';
    });
  }
});

function renderMovieGrid(containerId, movies) {
  const grid = document.getElementById(containerId);
  if (!movies || movies.length === 0) {
    grid.innerHTML = `<div class="glass-card" style="grid-column:1/-1;color:var(--text-secondary);">No movies currently scheduled for this location/filter. Try selecting "All India" or another city.</div>`;
    return;
  }
  grid.innerHTML = movies.map(m => `
    <article class="movie-card">
      <div class="movie-poster-wrap">
        <img src="${CineverseAPI.escapeHtml(m.posterUrl)}" alt="${CineverseAPI.escapeHtml(m.title)}" loading="lazy" />
        <span class="rating-pill">★ ${m.rating}</span>
      </div>
      <div class="movie-body">
        <h3 class="movie-title">${CineverseAPI.escapeHtml(m.title)}</h3>
        <div class="movie-meta">${CineverseAPI.escapeHtml(m.genre)} • ${CineverseAPI.escapeHtml(m.language)}</div>
        <div class="movie-meta">${m.durationMinutes} min • ${CineverseAPI.escapeHtml(m.certification)} • ${m.releaseDate}</div>
        <div class="movie-actions">
          <a href="/movie.html?id=${m.id}" class="btn btn-primary btn-sm" style="width:100%;">
            ${m.status === 'UPCOMING' ? 'View Details' : 'Book Tickets'}
          </a>
        </div>
      </div>
    </article>
  `).join('');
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
  } catch (err) {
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
      ? `<span class="badge badge-spacious">${t.distanceKm.toFixed(1)} km away</span>`
      : `<span class="badge">${t.totalScreens} Screens</span>`;
    const dirUrl = (t.latitude != null && t.longitude != null)
      ? `https://www.google.com/maps/dir/?api=1&destination=${t.latitude},${t.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t.name + ' ' + t.city)}`;
    return `
      <div class="glass-card" style="display:flex;flex-direction:column;gap:0.45rem;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
          <h3 style="font-size:1.1rem;font-weight:700;">${CineverseAPI.escapeHtml(t.name)}</h3>
          ${distBadge}
        </div>
        <div style="color:var(--accent-blue);font-size:0.86rem;font-weight:600;">${CineverseAPI.escapeHtml(t.city)}</div>
        <p style="color:var(--text-secondary);font-size:0.86rem;margin-bottom:0.4rem;">${CineverseAPI.escapeHtml(t.address)}</p>
        <a href="${dirUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="margin-top:auto;">
          Get Directions (Google Maps) ↗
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
        if (d < minKm) {
          minKm = d;
          nearest = t;
        }
      }
    }
    if (nearest) {
      document.getElementById('city-selector').value = nearest.city;
      localStorage.setItem('cineverse_city', nearest.city);
      CineverseAPI.toast(`Nearest location: ${nearest.city} (${minKm.toFixed(1)} km to ${nearest.name})`, 'success');
      await Promise.all([applyFilters(), loadTheatres()]);
    }
  }, () => {
    CineverseAPI.toast('Location permission denied. Please choose a city from the dropdown.', 'error');
  });
}

function renderTheatreMap(theatres) {
  const withCoords = theatres.filter(t => t.latitude != null && t.longitude != null);
  if (!withCoords.length) return;

  if (publicConfig.googleMapsApiKey) {
    document.getElementById('map-subtitle').textContent = 'Interactive Theatre Map (Google Maps)';
    loadGoogleMapsAndRender(withCoords);
  } else {
    document.getElementById('map-subtitle').textContent = 'Interactive Theatre Map — Click any pin for Google Maps Directions';
    renderLeafletMap(withCoords);
  }
}

function loadGoogleMapsAndRender(theatres) {
  let fellBack = false;
  const fallbackToLeaflet = () => {
    if (fellBack) return;
    fellBack = true;
    document.getElementById('map-subtitle').textContent = 'Interactive Theatre Map — Click any pin for Google Maps Directions';
    renderLeafletMap(theatres);
  };

  window.gm_authFailure = fallbackToLeaflet;

  if (window.google && window.google.maps) {
    try {
      initGoogleMap(theatres);
    } catch {
      fallbackToLeaflet();
    }
    return;
  }
  window.__initCineverseGMap = () => {
    try {
      initGoogleMap(theatres);
      setTimeout(() => {
        const errEl = document.querySelector('#theatre-map .gm-err-container');
        if (errEl) fallbackToLeaflet();
      }, 1200);
    } catch {
      fallbackToLeaflet();
    }
  };
  const script = document.createElement('script');
  script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(publicConfig.googleMapsApiKey)}&callback=__initCineverseGMap`;
  script.async = true;
  script.onerror = fallbackToLeaflet;
  document.head.appendChild(script);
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
        <a href="${dirUrl}" target="_blank" style="color:#2563eb;font-weight:600;">Get Directions</a>
      </div>`
    });
    marker.addListener('click', () => info.open(googleMap, marker));
  });
  if (theatres.length > 1) googleMap.fitBounds(bounds);
}

function renderLeafletMap(theatres) {
  const container = document.getElementById('theatre-map');
  if (leafletMap) {
    leafletMap.remove();
    leafletMap = null;
  }
  container.innerHTML = '';
  leafletMap = L.map(container).setView([theatres[0].latitude, theatres[0].longitude], theatres.length === 1 ? 13 : 3);
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    maxZoom: 19
  }).addTo(leafletMap);

  const bounds = [];
  theatres.forEach(t => {
    bounds.push([t.latitude, t.longitude]);
    const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${t.latitude},${t.longitude}`;
    L.marker([t.latitude, t.longitude])
      .addTo(leafletMap)
      .bindPopup(`<strong>${CineverseAPI.escapeHtml(t.name)}</strong><br/>${CineverseAPI.escapeHtml(t.city)}<br/><a href="${dirUrl}" target="_blank">Directions (Google Maps) ↗</a>`);
  });
  if (bounds.length > 1) {
    leafletMap.fitBounds(bounds, { padding: [30, 30] });
  }
  setTimeout(() => leafletMap && leafletMap.invalidateSize(), 250);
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
