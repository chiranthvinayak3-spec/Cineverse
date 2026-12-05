let allShows = [];
let currentMovie = null;
let publicConfig = { googleMapsApiKey: '' };
let movieTheatres = [];

// Verified Wikipedia / Wikimedia Commons portraits for fast loading
const WIKI_PORTRAITS = {
  'Ranbir Kapoor': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/Ranbir_Kapoor_at_Ramayana_special_event_in_Sep_26_%28cropped%29.jpg/330px-Ranbir_Kapoor_at_Ramayana_special_event_in_Sep_26_%28cropped%29.jpg',
  'Yash': 'https://upload.wikimedia.org/wikipedia/commons/f/fa/Yash_promoting_KGF_2_%282nd_cropped%29.jpg',
  'Sai Pallavi': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/27/Sai_Pallavi_at_Ramayana_special_event_in_Sept2026_%28cropped%29.jpg/330px-Sai_Pallavi_at_Ramayana_special_event_in_Sept2026_%28cropped%29.jpg',
  'Nitesh Tiwari': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/28/The_Director_Nitesh_Tiwari_of_the_film_DANGAL_at_the_Master_Class%2C_during_the_48th_International_Film_Festival_of_India_%28IFFI-2017%29%2C_in_Panaji%2C_Goa_on_November_23%2C_2017.jpg/330px-thumbnail.jpg',
  'Ranveer Singh': 'https://upload.wikimedia.org/wikipedia/commons/3/32/Ranveer_Singh_in_2023_%281%29_%28cropped%29.jpg',
  'Akshaye Khanna': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7f/Akshaye_Khanna_at_the_launch_of_GUJCON_CRF_and_PRF.jpg/330px-Akshaye_Khanna_at_the_launch_of_GUJCON_CRF_and_PRF.jpg',
  'Aditya Dhar': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9d/Aditya_Dhar_at_IFFI_2019_%28cropped%29.jpg/330px-Aditya_Dhar_at_IFFI_2019_%28cropped%29.jpg',
  'Robert Downey Jr.': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a9/RobertDowneyJr-byPhilipRomano7_%28cropped%29.jpg/330px-RobertDowneyJr-byPhilipRomano7_%28cropped%29.jpg',
  'Pedro Pascal': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Pedro_Pascal_at_the_2026_New_York_Film_Festival-042.jpg/330px-Pedro_Pascal_at_the_2026_New_York_Film_Festival-042.jpg',
  'Chris Evans': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/Chris_Evans_at_the_2025_Toronto_International_Film_Festival_%28cropped%29.jpg/330px-Chris_Evans_at_the_2025_Toronto_International_Film_Festival_%28cropped%29.jpg',
  'Janhvi Kapoor': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/2025_Janhvi_Kapoor_%28cropped%29.jpg/330px-2025_Janhvi_Kapoor_%28cropped%29.jpg',
  'Sunny Deol': 'https://upload.wikimedia.org/wikipedia/commons/d/d9/Sunny_Paaji_2024.jpg',
  'Diljit Dosanjh': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e2/Diljit_Dosanjh.jpg/330px-Diljit_Dosanjh.jpg',
  'Zendaya': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/Zendaya-byPhilipRomano.jpg/330px-Zendaya-byPhilipRomano.jpg',
  'Shah Rukh Khan': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6e/Shah_Rukh_Khan_graces_the_launch_of_the_new_Santro.jpg/330px-Shah_Rukh_Khan_graces_the_launch_of_the_new_Santro.jpg',
  'Deepika Padukone': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d3/Deepika_Padukone_2025_%281%29.png/330px-Deepika_Padukone_2025_%281%29.png',
  'Matt Damon': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f9/MattDamon-byPhilipRomano2.jpg/330px-MattDamon-byPhilipRomano2.jpg',
  'Anne Hathaway': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/AnneHathaway-byPhilipRomano-Crop.jpg/330px-AnneHathaway-byPhilipRomano-Crop.jpg',
  'Denis Villeneuve': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/DVilleneuveRFH121024_%2812_of_23%29_%2854061976489%29_%28cropped%29.jpg/330px-DVilleneuveRFH121024_%2812_of_23%29_%2854061976489%29_%28cropped%29.jpg'
};

document.addEventListener('DOMContentLoaded', async () => {
  await CineverseAPI.loadCurrentUser();
  const id = new URLSearchParams(window.location.search).get('id');
  if (!id) {
    window.location.href = '/';
    return;
  }

  try {
    const [movie, shows, theatres, cfg] = await Promise.all([
      CineverseAPI.request(`/api/movies/${id}`),
      CineverseAPI.request(`/api/movies/${id}/shows`),
      CineverseAPI.request('/api/theatres'),
      CineverseAPI.request('/api/config/public').catch(() => ({ googleMapsApiKey: '' }))
    ]);
    currentMovie = movie;
    allShows = shows;
    publicConfig = cfg;

    renderMovie(currentMovie);
    populateShowFilters(allShows);
    renderShows(allShows);

    // Filter theatres that are screening this movie (or all theatres if upcoming)
    const showTheatreIds = new Set(allShows.map(s => s.theatreId));
    movieTheatres = showTheatreIds.size > 0
      ? theatres.filter(t => showTheatreIds.has(t.id))
      : theatres;
    renderMovieMap(movieTheatres);
  } catch (err) {
    CineverseAPI.toast(err.message, 'error');
  }

  document.getElementById('theatre-filter').addEventListener('change', filterShows);
  document.getElementById('date-filter').addEventListener('change', filterShows);

  document.getElementById('watch-trailer-btn').addEventListener('click', () => {
    if (!currentMovie || !currentMovie.trailerUrl) {
      return CineverseAPI.toast('Trailer unavailable for this title.', 'info');
    }
    document.getElementById('trailer-title').textContent = `${currentMovie.title} — Official Trailer`;
    document.getElementById('trailer-iframe').src = currentMovie.trailerUrl;
    const ytWatch = currentMovie.trailerUrl.replace('/embed/', '/watch?v=');
    document.getElementById('trailer-youtube-link').href = ytWatch;
    document.getElementById('trailer-modal').classList.add('open');
  });

  document.getElementById('close-trailer-btn').addEventListener('click', () => {
    document.getElementById('trailer-iframe').src = '';
    document.getElementById('trailer-modal').classList.remove('open');
  });
});

function renderMovie(m) {
  document.title = `${m.title} — CINEVERSE`;
  document.getElementById('movie-hero').style.backgroundImage = `url('${m.backdropUrl || m.posterUrl}')`;
  document.getElementById('movie-poster').src = m.posterUrl;
  document.getElementById('movie-status-tag').textContent = m.status.replace('_', ' ');
  document.getElementById('movie-title').textContent = m.title;
  document.getElementById('movie-desc').textContent = m.description;
  document.getElementById('movie-release').textContent = m.releaseDate;
  document.getElementById('movie-meta').innerHTML = `
    <span>★ ${m.rating}</span>
    <span>• ${CineverseAPI.escapeHtml(m.genre)}</span>
    <span>• ${CineverseAPI.escapeHtml(m.language)}</span>
    <span>• ${m.durationMinutes} min</span>
    <span>• ${CineverseAPI.escapeHtml(m.certification)}</span>
  `;
  renderCastAndCrew(m.director, m.castMembers);
}

async function renderCastAndCrew(director, castStr) {
  const grid = document.getElementById('cast-crew-grid');
  const people = [];
  if (director) {
    director.split(',').forEach(d => {
      const clean = d.trim();
      if (clean) people.push({ name: clean, role: 'Director' });
    });
  }
  if (castStr) {
    castStr.split(',').forEach(entry => {
      const raw = entry.trim();
      if (!raw) return;
      // Support optional "Name (Role)" format e.g. "A. R. Rahman (Music)"
      const match = raw.match(/^(.+?)\s*\(([^)]+)\)$/);
      if (match) {
        people.push({ name: match[1].trim(), role: match[2].trim() });
      } else {
        people.push({ name: raw, role: 'Cast' });
      }
    });
  }

  grid.innerHTML = people.map((p, idx) => {
    const initials = p.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
    const cachedUrl = WIKI_PORTRAITS[p.name] || '';
    return `
      <div style="text-align:center;padding:0.75rem;border-radius:12px;background:var(--bg-glass);border:1px solid var(--border-glass);">
        <div style="width:78px;height:78px;margin:0 auto 0.55rem;border-radius:50%;overflow:hidden;border:2px solid rgba(16,185,129,0.55);background:linear-gradient(135deg,#064e3b,#090d0b);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1.2rem;color:#d1fae5;">
          ${cachedUrl
            ? `<img id="person-img-${idx}" src="${cachedUrl}" alt="${CineverseAPI.escapeHtml(p.name)}" style="width:100%;height:100%;object-fit:cover;" onerror="this.outerHTML='${initials}'" />`
            : `<span id="person-slot-${idx}">${initials}</span>`}
        </div>
        <div style="font-weight:700;font-size:0.86rem;line-height:1.25;">${CineverseAPI.escapeHtml(p.name)}</div>
        <div style="font-size:0.74rem;color:var(--accent-cyan);margin-top:0.2rem;">${CineverseAPI.escapeHtml(p.role)}</div>
      </div>
    `;
  }).join('');

  people.forEach(async (p, idx) => {
    if (WIKI_PORTRAITS[p.name]) return;
    try {
      const slug = encodeURIComponent(p.name.replaceAll(' ', '_'));
      const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.thumbnail && data.thumbnail.source) {
        const slot = document.getElementById(`person-slot-${idx}`);
        if (slot && slot.parentElement) {
          slot.parentElement.innerHTML = `<img src="${data.thumbnail.source}" alt="${CineverseAPI.escapeHtml(p.name)}" style="width:100%;height:100%;object-fit:cover;" />`;
        }
      }
    } catch {}
  });
}

function renderMovieMap(theatres) {
  const withCoords = theatres.filter(t => t.latitude != null && t.longitude != null);
  const sub = document.getElementById('movie-map-subtitle');
  if (!withCoords.length) {
    document.getElementById('movie-theatre-map').style.display = 'none';
    return;
  }
  if (publicConfig.googleMapsApiKey) {
    sub.textContent = `Google Maps — Theatres screening ${currentMovie.title}`;
    if (window.google && window.google.maps) {
      initMovieGoogleMap(withCoords);
    } else {
      window.__initMovieGMap = () => initMovieGoogleMap(withCoords);
      const s = document.createElement('script');
      s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(publicConfig.googleMapsApiKey)}&callback=__initMovieGMap`;
      s.async = true;
      s.onerror = () => initMovieLeafletMap(withCoords);
      document.head.appendChild(s);
    }
  } else {
    sub.textContent = `Interactive Map — Theatres screening ${currentMovie.title}`;
    initMovieLeafletMap(withCoords);
  }
}

function initMovieGoogleMap(theatres) {
  const container = document.getElementById('movie-theatre-map');
  const map = new google.maps.Map(container, {
    center: { lat: theatres[0].latitude, lng: theatres[0].longitude },
    zoom: theatres.length === 1 ? 13 : 4,
    styles: [
      { elementType: 'geometry', stylers: [{ color: '#070c09' }] },
      { elementType: 'labels.text.fill', stylers: [{ color: '#86efac' }] },
      { elementType: 'labels.text.stroke', stylers: [{ color: '#030504' }] },
      { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#14261c' }] },
      { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#020403' }] }
    ]
  });
  const bounds = new google.maps.LatLngBounds();
  theatres.forEach(t => {
    const pos = { lat: t.latitude, lng: t.longitude };
    bounds.extend(pos);
    const marker = new google.maps.Marker({ position: pos, map, title: t.name });
    const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${t.latitude},${t.longitude}`;
    const info = new google.maps.InfoWindow({
      content: `<div style="color:#111;font-family:sans-serif;max-width:220px;">
        <strong>${CineverseAPI.escapeHtml(t.name)}</strong><br/>
        <span>${CineverseAPI.escapeHtml(t.address)}</span><br/>
        <a href="${dirUrl}" target="_blank" style="color:#059669;font-weight:700;">Get Directions ↗</a>
      </div>`
    });
    marker.addListener('click', () => info.open(map, marker));
  });
  if (theatres.length > 1) map.fitBounds(bounds);
}

function initMovieLeafletMap(theatres) {
  const container = document.getElementById('movie-theatre-map');
  const map = L.map(container).setView([theatres[0].latitude, theatres[0].longitude], theatres.length === 1 ? 13 : 4);
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    maxZoom: 19
  }).addTo(map);
  const bounds = [];
  theatres.forEach(t => {
    bounds.push([t.latitude, t.longitude]);
    const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${t.latitude},${t.longitude}`;
    L.marker([t.latitude, t.longitude])
      .addTo(map)
      .bindPopup(`<strong>${CineverseAPI.escapeHtml(t.name)}</strong><br/>${CineverseAPI.escapeHtml(t.city)}<br/><a href="${dirUrl}" target="_blank">Directions (Google Maps) ↗</a>`);
  });
  if (bounds.length > 1) map.fitBounds(bounds, { padding: [30, 30] });
}

function populateShowFilters(shows) {
  const theatres = [...new Set(shows.map(s => `${s.theatreName} (${s.city})`))];
  const dates = [...new Set(shows.map(s => s.showDate))];

  const tSel = document.getElementById('theatre-filter');
  theatres.forEach(t => {
    const opt = document.createElement('option');
    opt.value = t;
    opt.textContent = t;
    tSel.appendChild(opt);
  });

  const dSel = document.getElementById('date-filter');
  dates.forEach(d => {
    const opt = document.createElement('option');
    opt.value = d;
    opt.textContent = d;
    dSel.appendChild(opt);
  });

  if (shows.length > 1) {
    const sorted = [...shows].sort((a, b) => a.crowdComfort.occupancyPercent - b.crowdComfort.occupancyPercent);
    const best = sorted[0];
    const tip = document.getElementById('comfort-tip');
    tip.style.display = 'block';
    tip.innerHTML = `
      <strong>Crowd Comfort Tip:</strong> Looking for a quieter experience?
      <strong>${CineverseAPI.escapeHtml(best.theatreName)}</strong> on <strong>${best.showDate}</strong> at
      <strong>${best.startTime.slice(0, 5)}</strong> is currently <strong>${best.crowdComfort.comfortLabel}</strong>
      (${best.crowdComfort.occupancyPercent}% occupied).
    `;
  }
}

function filterShows() {
  const tVal = document.getElementById('theatre-filter').value;
  const dVal = document.getElementById('date-filter').value;
  const filtered = allShows.filter(s => {
    const tLabel = `${s.theatreName} (${s.city})`;
    return (tVal === 'ALL' || tLabel === tVal) && (dVal === 'ALL' || s.showDate === dVal);
  });
  renderShows(filtered);
}

function renderShows(shows) {
  const list = document.getElementById('shows-list');
  if (!shows.length) {
    list.innerHTML = `<div class="glass-card" style="grid-column:1/-1;color:var(--text-secondary);">No active showtimes scheduled for this selection.</div>`;
    return;
  }

  list.innerHTML = shows.map(s => {
    const cc = s.crowdComfort;
    const badgeCls = CineverseAPI.comfortBadgeClass(cc.comfortLabel);
    return `
      <div class="glass-card" style="display:flex;flex-direction:column;gap:0.75rem;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem;">
          <div>
            <div style="font-weight:700;font-size:1.05rem;">${CineverseAPI.escapeHtml(s.theatreName)}</div>
            <div style="color:var(--text-secondary);font-size:0.84rem;">${CineverseAPI.escapeHtml(s.city)} • ${CineverseAPI.escapeHtml(s.screenName)}</div>
          </div>
          <span class="badge ${badgeCls}">${cc.comfortLabel} (${cc.occupancyPercent}%)</span>
        </div>
        <div style="display:flex;gap:1rem;font-size:0.92rem;color:var(--text-primary);">
          <span>📅 ${s.showDate}</span>
          <span>🕒 ${s.startTime.slice(0, 5)}</span>
        </div>
        <div style="font-size:0.8rem;color:var(--text-secondary);">${CineverseAPI.escapeHtml(cc.recommendationMessage)}</div>
        <a href="/auditorium.html?showId=${s.id}" class="btn btn-primary btn-sm" style="margin-top:auto;">
          Enter 3D Auditorium →
        </a>
      </div>
    `;
  }).join('');
}
