document.addEventListener('DOMContentLoaded', async () => {
  const user = await CineverseAPI.loadCurrentUser();
  if (!user) {
    window.location.href = '/login.html?redirect=/profile.html';
    return;
  }

  document.getElementById('prof-name').value = user.fullName;
  document.getElementById('prof-email').value = user.email;
  document.getElementById('prof-phone').value = user.phone || '';
  renderWalletCard(user);

  document.getElementById('profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await CineverseAPI.request('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: document.getElementById('prof-name').value,
          phone: document.getElementById('prof-phone').value
        })
      });
      CineverseAPI.toast('Profile updated!', 'success');
      const updated = await CineverseAPI.loadCurrentUser();
      if (updated) renderWalletCard(updated);
    } catch (err) {
      CineverseAPI.toast(err.message, 'error');
    }
  });

  await Promise.all([loadMyBookings(), loadMyGroups(), loadMyWatchlist(), loadMyWaitlist()]);
  window.addEventListener('cineverse:currency', () => {
    if (CineverseAPI.currentUser) renderWalletCard(CineverseAPI.currentUser);
    loadMyBookings();
  });
});

function renderWalletCard(user) {
  const wb = document.getElementById('wallet-balance');
  const lp = document.getElementById('loyalty-points');
  if (wb) wb.textContent = CineverseAPI.formatPrice(user.walletBalance || 0);
  if (lp) lp.textContent = `${user.loyaltyPoints || 0} Loyalty Points • Tier: ${(user.loyaltyPoints || 0) >= 200 ? 'IMAX Gold' : 'Silver Member'}`;
}

async function loadMyBookings() {
  const list = document.getElementById('bookings-list');
  try {
    const bookings = await CineverseAPI.request('/api/bookings/my');
    if (!bookings.length) {
      list.innerHTML = `<div style="color:var(--text-secondary);">You haven't booked any tickets yet.</div>`;
      return;
    }
    list.innerHTML = bookings.map(b => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:1rem;background:var(--bg-glass);border:1px solid var(--border-glass);border-radius:12px;flex-wrap:wrap;">
        <div>
          <div style="font-weight:700;font-size:1.05rem;">${CineverseAPI.escapeHtml(b.movieTitle)}</div>
          <div style="color:var(--text-secondary);font-size:0.85rem;">${CineverseAPI.escapeHtml(b.theatreName)} • ${CineverseAPI.escapeHtml(b.screenName)}</div>
          <div style="font-size:0.85rem;margin-top:0.2rem;">${b.showDate} ${b.startTime.slice(0, 5)} • Seats: <strong>${CineverseAPI.escapeHtml(b.seatSummary)}</strong></div>
          <div style="font-size:0.82rem;color:#93c5fd;margin-top:0.2rem;">Ref: ${b.bookingReference} • Total: ${CineverseAPI.formatPrice(b.totalAmount)} • Status: ${b.status}${b.used ? ' (Checked In)' : ''}</div>
          ${b.snackSummary ? `<div style="font-size:0.78rem;color:#fde047;margin-top:0.15rem;">🍿 ${CineverseAPI.escapeHtml(b.snackSummary)}</div>` : ''}
          ${b.couponCode ? `<div style="font-size:0.76rem;color:#86efac;">Coupon ${CineverseAPI.escapeHtml(b.couponCode)} saved ${CineverseAPI.formatPrice(b.discountAmount)}</div>` : ''}
        </div>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
          <a href="/ticket.html?ref=${encodeURIComponent(b.bookingReference)}" class="btn btn-primary btn-sm">View QR Ticket</a>
          ${b.status === 'CONFIRMED' && !b.used ? `<button class="btn btn-danger btn-sm" onclick="cancelBooking('${b.bookingReference}')">Cancel &amp; Refund</button>` : ''}
        </div>
      </div>
    `).join('');
  } catch (err) {
    list.innerHTML = `<div style="color:#fca5a5;">${err.message}</div>`;
  }
}

window.cancelBooking = async function(ref) {
  if (!confirm(`Cancel booking ${ref}? The total amount will be refunded instantly to your Cineverse Wallet.`)) return;
  try {
    await CineverseAPI.request(`/api/bookings/${encodeURIComponent(ref)}/cancel`, { method: 'POST' });
    CineverseAPI.toast('Booking cancelled & refunded to your Cineverse Wallet!', 'success');
    const updated = await CineverseAPI.loadCurrentUser();
    if (updated) renderWalletCard(updated);
    loadMyBookings();
  } catch (err) {
    CineverseAPI.toast(err.message, 'error');
  }
};

async function loadMyWatchlist() {
  const grid = document.getElementById('watchlist-list');
  if (!grid) return;
  try {
    const items = await CineverseAPI.request('/api/watchlist');
    if (!items.length) {
      grid.innerHTML = `<div style="grid-column:1/-1;color:var(--text-secondary);">No saved movies yet. Tap "♡ Save to Watchlist" on any movie!</div>`;
      return;
    }
    grid.innerHTML = items.map(m => `
      <div style="border-radius:12px;overflow:hidden;border:1px solid var(--border-glass);background:var(--bg-glass);display:flex;flex-direction:column;">
        <a href="/movie.html?id=${m.id}">
          <img src="${CineverseAPI.escapeHtml(m.posterUrl)}" alt="${CineverseAPI.escapeHtml(m.title)}" style="width:100%;aspect-ratio:2/3;object-fit:cover;display:block;" onerror="this.src='/images/poster-fallback.svg'" />
        </a>
        <div style="padding:0.55rem;display:flex;flex-direction:column;gap:0.35rem;flex:1;">
          <div style="font-size:0.84rem;font-weight:700;line-height:1.2;">${CineverseAPI.escapeHtml(m.title)}</div>
          <div style="display:flex;gap:0.35rem;margin-top:auto;">
            <a href="/movie.html?id=${m.id}" class="btn btn-primary btn-sm" style="flex:1;padding:0.25rem 0.4rem;font-size:0.74rem;">Open</a>
            <button class="btn btn-danger btn-sm" style="padding:0.25rem 0.5rem;font-size:0.74rem;" onclick="removeWatchlist(${m.id})">✕</button>
          </div>
        </div>
      </div>
    `).join('');
  } catch {}
}

window.removeWatchlist = async function(movieId) {
  await CineverseAPI.request(`/api/watchlist/${movieId}`, { method: 'POST' });
  loadMyWatchlist();
};

async function loadMyWaitlist() {
  const list = document.getElementById('waitlist-list');
  if (!list) return;
  try {
    const items = await CineverseAPI.request('/api/waitlist/my');
    if (!items.length) {
      list.innerHTML = `<div style="color:var(--text-secondary);">No active seat waitlist alerts.</div>`;
      return;
    }
    list.innerHTML = items.map(w => `
      <div style="padding:0.75rem;border-radius:10px;background:var(--bg-glass);border:1px solid var(--border-glass);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
        <div>
          <strong>${CineverseAPI.escapeHtml(w.movieTitle)}</strong> — ${CineverseAPI.escapeHtml(w.theatreName)}
          <div style="font-size:0.8rem;color:var(--text-secondary);">${w.showDate} ${w.startTime.slice(0, 5)} • Requested ${w.requestedSeats} seat(s)</div>
        </div>
        <div style="display:flex;gap:0.45rem;align-items:center;">
          <span class="badge ${w.notified ? 'badge-spacious' : 'badge-moderate'}">${w.notified ? 'Seats Opened!' : 'Watching'}</span>
          <a href="/auditorium.html?showId=${w.showId}" class="btn btn-outline btn-sm">Open Hall</a>
        </div>
      </div>
    `).join('');
  } catch {}
}

async function loadMyGroups() {
  const list = document.getElementById('groups-list');
  try {
    const groups = await CineverseAPI.request('/api/groups/my');
    if (!groups.length) {
      list.innerHTML = `<div style="color:var(--text-secondary);">No group bookings yet.</div>`;
      return;
    }
    list.innerHTML = groups.map(g => `
      <div style="padding:0.85rem;background:var(--bg-glass);border:1px solid var(--border-glass);border-radius:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;">
        <div>
          <strong>${CineverseAPI.escapeHtml(g.movieTitle)}</strong> — Invite: <strong style="color:#93c5fd;">${g.inviteCode}</strong>
          <div style="font-size:0.82rem;color:var(--text-secondary);">${g.showDate} ${g.startTime.slice(0, 5)} • ${g.members.length} members • Status: ${g.status}</div>
        </div>
        <a href="/auditorium.html?showId=${g.showId}" class="btn btn-outline btn-sm">Open 3D Hall</a>
      </div>
    `).join('');
  } catch (err) {
    list.innerHTML = `<div style="color:#fca5a5;">${err.message}</div>`;
  }
}
