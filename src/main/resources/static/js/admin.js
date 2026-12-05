let adminMovies = [];
let adminTheatres = [];

document.addEventListener('DOMContentLoaded', async () => {
  const user = await CineverseAPI.loadCurrentUser();
  if (!user || user.role !== 'ADMIN') {
    window.location.href = '/login.html?redirect=/admin.html';
    return;
  }

  setupTabs();
  bindForms();
  await refreshAllAdminData();
});

function setupTabs() {
  document.querySelectorAll('.admin-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab').forEach(b => b.className = 'btn btn-outline btn-sm admin-tab');
      btn.className = 'btn btn-primary btn-sm admin-tab';
      document.querySelectorAll('.admin-panel').forEach(p => p.style.display = 'none');
      document.getElementById(`tab-${btn.dataset.tab}`).style.display = 'block';
    });
  });
}

async function refreshAllAdminData() {
  await Promise.all([loadStats(), loadAdminMovies(), loadAdminTheatresAndScreens(), loadAdminShows(), loadAdminBookingsAndUsers()]);
}

async function loadStats() {
  const s = await CineverseAPI.request('/api/admin/stats');
  document.getElementById('admin-stats').innerHTML = [
    ['Movies', s.totalMovies],
    ['Theatres', s.totalTheatres],
    ['Shows', s.totalShows],
    ['Bookings', s.totalBookings],
    ['Users', s.totalUsers],
    ['Sim. Revenue', `₹${s.totalRevenue}`]
  ].map(([k, v]) => `
    <div class="glass-card" style="padding:1rem;">
      <div style="font-size:0.78rem;color:var(--text-secondary);text-transform:uppercase;">${k}</div>
      <div style="font-size:1.5rem;font-weight:800;margin-top:0.2rem;">${v}</div>
    </div>
  `).join('');
}

async function loadAdminMovies() {
  adminMovies = await CineverseAPI.request('/api/movies');
  const tbl = document.getElementById('movies-table');
  tbl.innerHTML = `
    <thead><tr><th>Title</th><th>Genre</th><th>Lang</th><th>Rating</th><th>Status</th><th>Actions</th></tr></thead>
    <tbody>
      ${adminMovies.map(m => `
        <tr>
          <td><strong>${CineverseAPI.escapeHtml(m.title)}</strong></td>
          <td>${CineverseAPI.escapeHtml(m.genre)}</td>
          <td>${CineverseAPI.escapeHtml(m.language)}</td>
          <td>★ ${m.rating}</td>
          <td><span class="badge">${m.status}</span></td>
          <td style="display:flex;gap:0.4rem;">
            <button class="btn btn-outline btn-sm" onclick="editMovie(${m.id})">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteMovie(${m.id})">Delete</button>
          </td>
        </tr>
      `).join('')}
    </tbody>
  `;

  const shMovie = document.getElementById('sh-movie');
  shMovie.innerHTML = adminMovies.map(m => `<option value="${m.id}">${CineverseAPI.escapeHtml(m.title)}</option>`).join('');
}

window.editMovie = function(id) {
  const m = adminMovies.find(x => x.id === id);
  if (!m) return;
  document.getElementById('m-id').value = m.id;
  document.getElementById('m-title').value = m.title;
  document.getElementById('m-genre').value = m.genre;
  document.getElementById('m-lang').value = m.language;
  document.getElementById('m-cert').value = m.certification;
  document.getElementById('m-duration').value = m.durationMinutes;
  document.getElementById('m-rating').value = m.rating;
  document.getElementById('m-release').value = m.releaseDate;
  document.getElementById('m-status').value = m.status;
  document.getElementById('m-director').value = m.director || '';
  document.getElementById('m-cast').value = m.castMembers || '';
  document.getElementById('m-poster').value = m.posterUrl;
  document.getElementById('m-trailer').value = m.trailerUrl || '';
  document.getElementById('m-desc').value = m.description;
  document.getElementById('m-trending').checked = m.trending;
  document.getElementById('m-featured').checked = m.featured;
};

window.deleteMovie = async function(id) {
  if (!confirm('Delete this movie?')) return;
  try {
    await CineverseAPI.request(`/api/admin/movies/${id}`, { method: 'DELETE' });
    CineverseAPI.toast('Movie deleted', 'success');
    await refreshAllAdminData();
  } catch (err) {
    CineverseAPI.toast(err.message, 'error');
  }
};

async function loadAdminTheatresAndScreens() {
  adminTheatres = await CineverseAPI.request('/api/theatres');
  const tOpts = adminTheatres.map(t => `<option value="${t.id}">${CineverseAPI.escapeHtml(t.name)} (${CineverseAPI.escapeHtml(t.city)})</option>`).join('');
  document.getElementById('sc-theatre').innerHTML = tOpts;
  document.getElementById('cfg-theatre').innerHTML = tOpts;

  const allScreens = [];
  for (const t of adminTheatres) {
    const screens = await CineverseAPI.request(`/api/theatres/${t.id}/screens`);
    screens.forEach(sc => allScreens.push({ ...sc, theatreName: t.name }));
  }
  document.getElementById('sh-screen').innerHTML = allScreens.map(sc =>
    `<option value="${sc.id}">${CineverseAPI.escapeHtml(sc.theatreName)} — ${CineverseAPI.escapeHtml(sc.name)}</option>`
  ).join('');

  if (adminTheatres.length > 0) {
    await loadScreensForConfig(adminTheatres[0].id);
  }
}

async function loadScreensForConfig(theatreId) {
  const screens = await CineverseAPI.request(`/api/theatres/${theatreId}/screens`);
  const sel = document.getElementById('cfg-screen');
  sel.innerHTML = screens.map(sc => `<option value="${sc.id}">${CineverseAPI.escapeHtml(sc.name)}</option>`).join('');
  if (screens.length > 0) {
    await loadSeatsForConfig(screens[0].id);
  } else {
    document.getElementById('seats-table').innerHTML = '';
  }
}

async function loadSeatsForConfig(screenId) {
  const seats = await CineverseAPI.request(`/api/admin/screens/${screenId}/seats`);
  document.getElementById('seats-table').innerHTML = `
    <thead><tr><th>Seat</th><th>Category</th><th>Base Price</th><th>3D Coords (X,Y,Z)</th><th>Status</th><th>Action</th></tr></thead>
    <tbody>
      ${seats.map(s => `
        <tr>
          <td><strong>${s.seatCode}</strong></td>
          <td>${s.category}</td>
          <td>₹${s.basePrice}</td>
          <td style="font-size:0.78rem;color:var(--text-secondary);">(${s.posX}, ${s.posY}, ${s.posZ})</td>
          <td>${s.blocked ? `<span class="badge badge-full">Blocked</span>` : `<span class="badge badge-spacious">Active</span>`}</td>
          <td>
            <button class="btn btn-sm ${s.blocked ? 'btn-primary' : 'btn-danger'}" onclick="toggleSeatBlock(${s.id}, ${!s.blocked})">
              ${s.blocked ? 'Unblock' : 'Block'}
            </button>
          </td>
        </tr>
      `).join('')}
    </tbody>
  `;
}

window.toggleSeatBlock = async function(seatId, block) {
  try {
    await CineverseAPI.request(`/api/admin/seats/${seatId}/block`, {
      method: 'PUT',
      body: JSON.stringify({ blocked: block, blockReason: block ? 'Admin maintenance' : null })
    });
    CineverseAPI.toast(`Seat ${block ? 'blocked' : 'unblocked'}`, 'success');
    await loadSeatsForConfig(document.getElementById('cfg-screen').value);
  } catch (err) {
    CineverseAPI.toast(err.message, 'error');
  }
};

async function loadAdminShows() {
  const shows = await CineverseAPI.request('/api/admin/shows');
  document.getElementById('shows-table').innerHTML = `
    <thead><tr><th>Movie</th><th>Theatre / Screen</th><th>Date &amp; Time</th><th>Occupancy</th><th>3D Link</th></tr></thead>
    <tbody>
      ${shows.map(s => `
        <tr>
          <td><strong>${CineverseAPI.escapeHtml(s.movieTitle)}</strong></td>
          <td>${CineverseAPI.escapeHtml(s.theatreName)} — ${CineverseAPI.escapeHtml(s.screenName)}</td>
          <td>${s.showDate} ${s.startTime.slice(0, 5)}</td>
          <td><span class="badge ${CineverseAPI.comfortBadgeClass(s.crowdComfort.comfortLabel)}">${s.crowdComfort.comfortLabel} (${s.crowdComfort.occupancyPercent}%)</span></td>
          <td><a href="/auditorium.html?showId=${s.id}" class="btn btn-outline btn-sm">Open 3D</a></td>
        </tr>
      `).join('')}
    </tbody>
  `;
}

async function loadAdminBookingsAndUsers() {
  const [bookings, users] = await Promise.all([
    CineverseAPI.request('/api/admin/bookings'),
    CineverseAPI.request('/api/admin/users')
  ]);

  document.getElementById('admin-bookings-table').innerHTML = `
    <thead><tr><th>Ref</th><th>Movie</th><th>Show</th><th>Seats</th><th>Total</th><th>Status</th><th>Used</th></tr></thead>
    <tbody>
      ${bookings.map(b => `
        <tr>
          <td><strong>${b.bookingReference}</strong></td>
          <td>${CineverseAPI.escapeHtml(b.movieTitle)}</td>
          <td>${b.showDate} ${b.startTime.slice(0, 5)}</td>
          <td>${CineverseAPI.escapeHtml(b.seatSummary)}</td>
          <td>₹${b.totalAmount}</td>
          <td>${b.status}</td>
          <td>${b.used ? 'Yes' : 'No'}</td>
        </tr>
      `).join('')}
    </tbody>
  `;

  document.getElementById('admin-users-table').innerHTML = `
    <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead>
    <tbody>
      ${users.map(u => `
        <tr>
          <td>${CineverseAPI.escapeHtml(u.fullName)}</td>
          <td>${CineverseAPI.escapeHtml(u.email)}</td>
          <td><span class="badge">${u.role}</span></td>
          <td>${u.active ? 'Active' : 'Disabled'}</td>
          <td><button class="btn btn-sm btn-outline" onclick="toggleUserActive(${u.id})">${u.active ? 'Disable' : 'Enable'}</button></td>
        </tr>
      `).join('')}
    </tbody>
  `;
}

window.toggleUserActive = async function(id) {
  try {
    await CineverseAPI.request(`/api/admin/users/${id}/toggle-active`, { method: 'PUT' });
    loadAdminBookingsAndUsers();
  } catch (err) {
    CineverseAPI.toast(err.message, 'error');
  }
};

function bindForms() {
  document.getElementById('m-reset-btn').addEventListener('click', () => {
    document.getElementById('movie-form').reset();
    document.getElementById('m-id').value = '';
  });

  document.getElementById('movie-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('m-id').value;
    const payload = {
      title: document.getElementById('m-title').value,
      genre: document.getElementById('m-genre').value,
      language: document.getElementById('m-lang').value,
      certification: document.getElementById('m-cert').value,
      durationMinutes: Number(document.getElementById('m-duration').value),
      rating: Number(document.getElementById('m-rating').value),
      releaseDate: document.getElementById('m-release').value,
      status: document.getElementById('m-status').value,
      director: document.getElementById('m-director').value,
      castMembers: document.getElementById('m-cast').value,
      posterUrl: document.getElementById('m-poster').value,
      trailerUrl: document.getElementById('m-trailer').value,
      description: document.getElementById('m-desc').value,
      trending: document.getElementById('m-trending').checked,
      featured: document.getElementById('m-featured').checked
    };
    try {
      await CineverseAPI.request(id ? `/api/admin/movies/${id}` : '/api/admin/movies', {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(payload)
      });
      CineverseAPI.toast('Movie saved!', 'success');
      document.getElementById('movie-form').reset();
      document.getElementById('m-id').value = '';
      await refreshAllAdminData();
    } catch (err) {
      CineverseAPI.toast(err.message, 'error');
    }
  });

  document.getElementById('theatre-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const lat = document.getElementById('t-lat').value;
    const lng = document.getElementById('t-lng').value;
    try {
      await CineverseAPI.request('/api/admin/theatres', {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('t-name').value,
          city: document.getElementById('t-city').value,
          address: document.getElementById('t-address').value,
          latitude: lat ? Number(lat) : null,
          longitude: lng ? Number(lng) : null
        })
      });
      CineverseAPI.toast('Theatre created!', 'success');
      e.target.reset();
      await refreshAllAdminData();
    } catch (err) {
      CineverseAPI.toast(err.message, 'error');
    }
  });

  document.getElementById('sync-india-btn').addEventListener('click', async () => {
    try {
      const res = await CineverseAPI.request('/api/admin/movies/sync-india', { method: 'POST' });
      CineverseAPI.toast(res.message, res.synced > 0 ? 'success' : 'info');
      await refreshAllAdminData();
    } catch (err) {
      CineverseAPI.toast(err.message, 'error');
    }
  });

  document.getElementById('screen-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await CineverseAPI.request('/api/admin/screens', {
        method: 'POST',
        body: JSON.stringify({
          theatreId: Number(document.getElementById('sc-theatre').value),
          name: document.getElementById('sc-name').value,
          totalRows: Number(document.getElementById('sc-rows').value),
          seatsPerRow: Number(document.getElementById('sc-cols').value),
          vipPrice: Number(document.getElementById('sc-vip').value),
          premiumPrice: Number(document.getElementById('sc-prem').value),
          executivePrice: Number(document.getElementById('sc-exec').value),
          standardPrice: Number(document.getElementById('sc-std').value)
        })
      });
      CineverseAPI.toast('Screen & 3D seats generated!', 'success');
      e.target.reset();
      await refreshAllAdminData();
    } catch (err) {
      CineverseAPI.toast(err.message, 'error');
    }
  });

  document.getElementById('cfg-theatre').addEventListener('change', (e) => loadScreensForConfig(e.target.value));
  document.getElementById('cfg-screen').addEventListener('change', (e) => loadSeatsForConfig(e.target.value));

  document.getElementById('show-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await CineverseAPI.request('/api/admin/shows', {
        method: 'POST',
        body: JSON.stringify({
          movieId: Number(document.getElementById('sh-movie').value),
          screenId: Number(document.getElementById('sh-screen').value),
          showDate: document.getElementById('sh-date').value,
          startTime: document.getElementById('sh-time').value,
          priceMultiplier: Number(document.getElementById('sh-mult').value),
          maxSeatsPerBooking: Number(document.getElementById('sh-maxseats').value)
        })
      });
      CineverseAPI.toast('Showtime scheduled!', 'success');
      await refreshAllAdminData();
    } catch (err) {
      CineverseAPI.toast(err.message, 'error');
    }
  });

  document.getElementById('verify-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await CineverseAPI.request('/api/admin/verify-ticket', {
        method: 'POST',
        body: JSON.stringify({ bookingReferenceOrPayload: document.getElementById('verify-input').value })
      });
      const color = res.status === 'VERIFIED' ? 'badge-spacious' : 'badge-full';
      document.getElementById('verify-result').innerHTML = `
        <div class="glass-card" style="padding:1rem;">
          <span class="badge ${color}" style="margin-bottom:0.5rem;">${res.status}</span>
          <div style="font-weight:700;margin-bottom:0.35rem;">${CineverseAPI.escapeHtml(res.message)}</div>
          ${res.movieTitle ? `<div style="font-size:0.86rem;color:var(--text-secondary);">
            Movie: ${CineverseAPI.escapeHtml(res.movieTitle)} • Seats: ${CineverseAPI.escapeHtml(res.seatSummary)} • Guest: ${CineverseAPI.escapeHtml(res.customerName)}
          </div>` : ''}
        </div>
      `;
      loadAdminBookingsAndUsers();
    } catch (err) {
      CineverseAPI.toast(err.message, 'error');
    }
  });
}
