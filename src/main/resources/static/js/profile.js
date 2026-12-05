document.addEventListener('DOMContentLoaded', async () => {
  const user = await CineverseAPI.loadCurrentUser();
  if (!user) {
    window.location.href = '/login.html?redirect=/profile.html';
    return;
  }

  document.getElementById('prof-name').value = user.fullName;
  document.getElementById('prof-email').value = user.email;
  document.getElementById('prof-phone').value = user.phone || '';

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
      await CineverseAPI.loadCurrentUser();
    } catch (err) {
      CineverseAPI.toast(err.message, 'error');
    }
  });

  await Promise.all([loadMyBookings(), loadMyGroups()]);
});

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
          <div style="font-size:0.82rem;color:#93c5fd;margin-top:0.2rem;">Ref: ${b.bookingReference} • Total: ₹${b.totalAmount} • Status: ${b.status}${b.used ? ' (Checked In)' : ''}</div>
        </div>
        <div style="display:flex;gap:0.5rem;">
          <a href="/ticket.html?ref=${encodeURIComponent(b.bookingReference)}" class="btn btn-primary btn-sm">View QR Ticket</a>
          ${b.status === 'CONFIRMED' && !b.used ? `<button class="btn btn-danger btn-sm" onclick="cancelBooking('${b.bookingReference}')">Cancel</button>` : ''}
        </div>
      </div>
    `).join('');
  } catch (err) {
    list.innerHTML = `<div style="color:#fca5a5;">${err.message}</div>`;
  }
}

window.cancelBooking = async function(ref) {
  if (!confirm(`Cancel booking ${ref}?`)) return;
  try {
    await CineverseAPI.request(`/api/bookings/${encodeURIComponent(ref)}/cancel`, { method: 'POST' });
    CineverseAPI.toast('Booking cancelled and seats released.', 'success');
    loadMyBookings();
  } catch (err) {
    CineverseAPI.toast(err.message, 'error');
  }
};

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
