let showId = null;
let layout = null;
let engine3D = null;
let selectedSeatIds = [];
let holdExpiresAt = null;
let holdTimerInterval = null;
let activeGroupId = null;
let stompClient = null;
let concessionsCatalog = [];
let selectedSnacks = new Map(); // itemId -> qty
let appliedCoupon = null; // { code, discountAmount }
let activeGroupMemberCount = 1;

document.addEventListener('DOMContentLoaded', async () => {
  await CineverseAPI.loadCurrentUser();
  showId = new URLSearchParams(window.location.search).get('showId');
  if (!showId) {
    window.location.href = '/';
    return;
  }

  engine3D = new CineverseAuditorium3D(document.getElementById('three-canvas-container'), {
    onSeatClick: handleSeatClick,
    onSeatHover: handleSeatHover,
    onSnackStandClick: () => openSnacksModal()
  });

  await Promise.all([loadAuditorium(true), loadConcessions(), loadConcoursePosters()]);
  connectWebSocket();
  bindUIEvents();
  window.addEventListener('cineverse:currency', () => { renderSelectionPanel(); renderSnacksModal(); });
});

async function loadConcoursePosters() {
  try {
    const movies = await CineverseAPI.request('/api/movies');
    const urls = movies.slice(0, 6).map(m => m.posterUrl).filter(Boolean);
    if (engine3D && urls.length) {
      engine3D.loadConcoursePosters(urls);
    }
  } catch {}
}

async function loadConcessions() {
  try {
    concessionsCatalog = await CineverseAPI.request('/api/concessions');
    renderSnacksModal();
  } catch {}
}

async function loadAuditorium(initial = false) {
  try {
    layout = await CineverseAPI.request(`/api/shows/${showId}/auditorium`);
    document.getElementById('show-header-title').textContent = layout.movie.title;
    const subEl = document.getElementById('show-header-sub');
    if (subEl) {
      subEl.textContent = `${layout.theatreName} • ${layout.screenName} • ${layout.showDate} ${layout.startTime.slice(0, 5)}`;
    }

    const cc = layout.crowdComfort;
    const badge = document.getElementById('show-comfort-badge');
    badge.className = `badge ${CineverseAPI.comfortBadgeClass(cc.comfortLabel)}`;
    badge.textContent = `${cc.comfortLabel} (${cc.occupancyPercent}%)`;

    document.getElementById('max-seats-label').textContent = `Max ${layout.maxSeatsPerBooking} seats`;

    // Sync selectedSeatIds with server's HELD_BY_ME
    const myHeld = layout.seats.filter(s => s.status === 'HELD_BY_ME');
    selectedSeatIds = myHeld.map(s => s.id);
    if (myHeld.length > 0 && myHeld[0].holdExpiresAt) {
      startHoldCountdown(myHeld[0].holdExpiresAt);
    } else {
      stopHoldCountdown();
    }

    if (initial) {
      engine3D.buildAuditorium(layout);
    } else {
      engine3D.updateSeatStatuses(layout.seats);
    }
    renderSelectionPanel();
  } catch (err) {
    CineverseAPI.toast('Failed to load auditorium: ' + err.message, 'error');
  }
}

function connectWebSocket() {
  try {
    const socket = new SockJS('/ws');
    stompClient = Stomp.over(socket);
    stompClient.debug = null;
    stompClient.connect({}, () => {
      stompClient.subscribe(`/topic/shows/${showId}/seats`, (msg) => {
        try {
          const evt = JSON.parse(msg.body || '{}');
          if (evt.event === 'WAITLIST_SEATS_OPEN') {
            CineverseAPI.toast('🔔 Seats just opened up from a cancellation!', 'success');
          }
        } catch {}
        loadAuditorium(false);
      });
    });
  } catch (err) {
    console.warn('WebSocket connection unavailable:', err);
  }
}

async function handleSeatClick(seat) {
  if (!CineverseAPI.currentUser) {
    CineverseAPI.toast('Please sign in to select and hold seats.', 'info');
    setTimeout(() => {
      window.location.href = `/login.html?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    }, 900);
    return;
  }

  if (seat.status === 'BOOKED' || seat.status === 'HELD_BY_OTHER' || seat.status === 'BLOCKED') {
    CineverseAPI.toast(`Seat ${seat.seatCode} is ${seat.status.toLowerCase().replace('_', ' ')}.`, 'error');
    return;
  }

  let nextIds = [...selectedSeatIds];
  if (nextIds.includes(seat.id)) {
    nextIds = nextIds.filter(id => id !== seat.id);
  } else {
    if (nextIds.length >= layout.maxSeatsPerBooking) {
      CineverseAPI.toast(`Maximum ${layout.maxSeatsPerBooking} seats allowed per booking.`, 'error');
      return;
    }
    nextIds.push(seat.id);
  }

  await syncSeatHolds(nextIds);
}

async function syncSeatHolds(seatIds) {
  try {
    if (seatIds.length === 0) {
      await CineverseAPI.request(`/api/shows/${showId}/holds`, { method: 'DELETE' });
      selectedSeatIds = [];
      stopHoldCountdown();
      await loadAuditorium(false);
      return;
    }

    const res = await CineverseAPI.request(`/api/shows/${showId}/holds`, {
      method: 'POST',
      body: JSON.stringify({ seatIds, groupBookingId: activeGroupId })
    });
    selectedSeatIds = res.heldSeatIds;
    startHoldCountdown(res.expiresAt);
    await loadAuditorium(false);
    if (activeGroupId) {
      refreshActiveGroup();
    }
  } catch (err) {
    CineverseAPI.toast(err.message, 'error');
    await loadAuditorium(false);
  }
}

function handleSeatHover(seat, clientX, clientY, acousticScore) {
  const tip = document.getElementById('seat-tooltip');
  if (!seat) {
    tip.style.display = 'none';
    return;
  }
  const statusLabels = {
    AVAILABLE: 'Available',
    HELD_BY_ME: 'Selected by You',
    HELD_BY_OTHER: 'Temporarily Held',
    BOOKED: 'Booked',
    BLOCKED: seat.blockReason ? `Blocked (${seat.blockReason})` : 'Blocked'
  };
  const scoreHtml = acousticScore != null ? ` • Atmos Score: <strong style="color:#38bdf8;">${acousticScore}%</strong>` : '';
  tip.innerHTML = `
    <div style="font-weight:700;color:#fff;">Seat ${seat.seatCode} (${seat.category})</div>
    <div style="color:#94a3b8;">Row ${seat.rowLabel} • ${CineverseAPI.formatPrice(seat.price)}${scoreHtml}</div>
    <div style="color:#4ade80;font-size:0.76rem;margin-top:2px;">${statusLabels[seat.status] || seat.status}</div>
  `;
  tip.style.left = `${clientX + 14}px`;
  tip.style.top = `${clientY + 14}px`;
  tip.style.display = 'block';
}

function renderSelectionPanel() {
  const listEl = document.getElementById('selected-seats-list');
  const priceBox = document.getElementById('price-breakdown');
  const checkoutBtn = document.getElementById('checkout-btn');
  const clearBtn = document.getElementById('clear-selection-btn');
  const povBtn = document.getElementById('preview-pov-btn');
  const compareBtn = document.getElementById('compare-seats-btn');

  const selectedSeats = layout.seats.filter(s => selectedSeatIds.includes(s.id));
  if (selectedSeats.length === 0) {
    listEl.innerHTML = 'Click any green seat in the 3D auditorium to select it.';
    priceBox.style.display = 'none';
    checkoutBtn.disabled = true;
    clearBtn.disabled = true;
    povBtn.disabled = true;
    compareBtn.style.display = 'none';
    return;
  }

  listEl.innerHTML = selectedSeats.map(s => `
    <span class="badge" style="margin:0.2rem;border-color:#10b981;background:rgba(16,185,129,0.16);color:#fff;">
      ${s.seatCode} [${s.seatSerial || s.id}] (${s.category}) — ₹${s.price}
    </span>
  `).join('');

  const subtotal = selectedSeats.reduce((acc, s) => acc + Number(s.price), 0);
  const fee = selectedSeats.length * Number(layout.convenienceFeePerTicket);
  const tax = (subtotal + fee) * Number(layout.taxRate);
  const snackTotal = computeSnackTotal();
  const discount = appliedCoupon ? Number(appliedCoupon.discountAmount || 0) : 0;
  const total = Math.max(0, subtotal + fee + tax + snackTotal - discount);

  document.getElementById('sum-subtotal').textContent = CineverseAPI.formatPrice(subtotal);
  document.getElementById('sum-fee').textContent = CineverseAPI.formatPrice(fee);
  document.getElementById('sum-tax').textContent = CineverseAPI.formatPrice(tax);
  document.getElementById('sum-total').textContent = CineverseAPI.formatPrice(total);
  priceBox.style.display = 'block';

  checkoutBtn.disabled = false;
  clearBtn.disabled = false;
  povBtn.disabled = false;
  compareBtn.style.display = selectedSeats.length >= 2 ? 'inline-flex' : 'none';
}

function startHoldCountdown(expiresIso) {
  holdExpiresAt = new Date(expiresIso).getTime();
  document.getElementById('hold-timer-pill').style.display = 'inline-flex';
  if (holdTimerInterval) clearInterval(holdTimerInterval);

  const tick = () => {
    const diff = Math.max(0, Math.floor((holdExpiresAt - Date.now()) / 1000));
    const m = String(Math.floor(diff / 60)).padStart(2, '0');
    const s = String(diff % 60).padStart(2, '0');
    document.getElementById('hold-countdown').textContent = `${m}:${s}`;
    if (diff <= 0) {
      stopHoldCountdown();
      CineverseAPI.toast('Seat hold expired. Seats have been released.', 'info');
      loadAuditorium(false);
    }
  };
  tick();
  holdTimerInterval = setInterval(tick, 1000);
}

function stopHoldCountdown() {
  if (holdTimerInterval) clearInterval(holdTimerInterval);
  holdTimerInterval = null;
  document.getElementById('hold-timer-pill').style.display = 'none';
}

function playDolbyAtmosChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Deep Dolby Atmos LFE Sub-Bass Rumble (36Hz + 54Hz through Low-Pass Filter)
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(135, now);
    lpf.connect(ctx.destination);

    const bassScale = Math.max(0.05, Number(document.getElementById('bass-slider')?.value ?? 75) / 100);
    [36, 54].forEach((freq, i) => {
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = i === 0 ? 'sine' : 'triangle';
      sub.frequency.setValueAtTime(freq, now);
      sub.frequency.exponentialRampToValueAtTime(freq * 0.78, now + 2.2);
      subGain.gain.setValueAtTime(0.001, now);
      subGain.gain.exponentialRampToValueAtTime((i === 0 ? 0.55 : 0.35) * bassScale, now + 0.18);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.3);
      sub.connect(subGain).connect(lpf);
      sub.start(now);
      sub.stop(now + 2.35);
    });

    // Spatial Surround Harmonic Sweep
    [110, 220, 330, 440].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.06, now + 0.3);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
      if (panner) {
        panner.pan.setValueAtTime(idx % 2 === 0 ? -0.75 : 0.75, now);
        osc.connect(gain).connect(panner).connect(ctx.destination);
      } else {
        osc.connect(gain).connect(ctx.destination);
      }
      osc.start(now);
      osc.stop(now + 1.95);
    });
  } catch {}
}

function bindUIEvents() {
  document.querySelectorAll('[data-cam]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('pov-banner').style.display = 'none';
      engine3D.setCameraPreset(btn.dataset.cam);
    });
  });

  const lightsBtn = document.getElementById('lights-toggle-btn');
  let lightsOn = true;
  if (lightsBtn) {
    lightsBtn.addEventListener('click', () => {
      lightsOn = !lightsOn;
      engine3D.setLightsOn(lightsOn);
      lightsBtn.textContent = lightsOn ? '💡 Lights: ON' : '🌙 Lights: OFF';
    });
  }

  const heatmapBtn = document.getElementById('heatmap-toggle-btn');
  let heatmapOn = false;
  if (heatmapBtn) {
    heatmapBtn.addEventListener('click', () => {
      heatmapOn = !heatmapOn;
      engine3D.setHeatmapMode(heatmapOn);
      heatmapBtn.className = heatmapOn ? 'btn btn-sm btn-primary' : 'btn btn-sm btn-outline';
      heatmapBtn.textContent = heatmapOn ? '🎧 Atmos Map: ON' : '🎧 Atmos Map';
      CineverseAPI.toast(heatmapOn ? 'Amber = Standard • Green = Great • Cyan = Dolby Atmos Sweet Spot' : 'Standard seat colors restored', 'info');
    });
  }

  document.getElementById('snacks-open-btn')?.addEventListener('click', openSnacksModal);
  document.getElementById('checkout-snacks-btn')?.addEventListener('click', openSnacksModal);
  document.getElementById('close-snacks-btn')?.addEventListener('click', () => {
    document.getElementById('snacks-modal').classList.remove('open');
    updateCheckoutSummary();
  });
  document.getElementById('apply-coupon-btn')?.addEventListener('click', applyCouponCode);
  document.getElementById('join-waitlist-btn')?.addEventListener('click', joinWaitlist);

  document.getElementById('fullscreen-3d-btn')?.addEventListener('click', () => {
    const vp = document.querySelector('.viewport-panel');
    const btn = document.getElementById('fullscreen-3d-btn');
    if (!vp) return;
    const isMax = vp.classList.toggle('maximized-3d');
    document.body.style.overflow = isMax ? 'hidden' : '';
    if (btn) btn.textContent = isMax ? '✕ Exit Fullscreen' : '⛶ Maximize';
    setTimeout(() => window.dispatchEvent(new Event('resize')), 120);
  });

  document.getElementById('tour-btn')?.addEventListener('click', () => {
    document.getElementById('pov-banner').style.display = 'none';
    CineverseAPI.toast('Entering from Popcorn Concourse → Entry Gate → Center Seat...', 'info');
    engine3D.startAisleTour();
  });

  const screenTrailerBtn = document.getElementById('screen-trailer-btn');
  let trailerPlayingOnScreen = false;
  let lightsBeforeTrailer = true;
  if (screenTrailerBtn) {
    screenTrailerBtn.addEventListener('click', () => {
      if (!layout || !layout.movie || !layout.movie.trailerUrl) {
        return CineverseAPI.toast('Trailer unavailable for this movie.', 'info');
      }
      if (!trailerPlayingOnScreen) {
        lightsBeforeTrailer = lightsOn;
        lightsOn = false;
        engine3D.setLightsOn(false);
        if (lightsBtn) lightsBtn.textContent = '🌙 Lights: OFF';
        playDolbyAtmosChime();

        // 2-second IMAX Pre-Show Countdown Sequence
        const pre = document.getElementById('preshow-overlay');
        const cnt = document.getElementById('preshow-count');
        const ttl = document.getElementById('preshow-title');
        if (pre && cnt) {
          pre.style.display = 'flex';
          cnt.textContent = '2';
          ttl.textContent = 'DIMMING HOUSE LIGHTS';
          setTimeout(() => {
            cnt.textContent = '1';
            ttl.textContent = 'DOLBY ATMOS CALIBRATING';
          }, 900);
          setTimeout(() => {
            pre.style.display = 'none';
            engine3D.projectTrailerOnScreen(layout.movie.trailerUrl);
            trailerPlayingOnScreen = true;
            screenTrailerBtn.textContent = '⏹ Stop Screen Trailer';
            CineverseAPI.toast('Now Screening on IMAX GT Screen!', 'success');
          }, 1850);
        } else {
          engine3D.projectTrailerOnScreen(layout.movie.trailerUrl);
          trailerPlayingOnScreen = true;
          screenTrailerBtn.textContent = '⏹ Stop Screen Trailer';
        }
      } else {
        engine3D.stopScreenTrailer();
        lightsOn = lightsBeforeTrailer;
        engine3D.setLightsOn(lightsOn);
        if (lightsBtn) lightsBtn.textContent = lightsOn ? '💡 Lights: ON' : '🌙 Lights: OFF';
        trailerPlayingOnScreen = false;
        screenTrailerBtn.textContent = '▶ Dolby Atmos Trailer';
      }
    });
  }

  document.getElementById('preview-pov-btn').addEventListener('click', () => {
    const selectedSeats = layout.seats.filter(s => selectedSeatIds.includes(s.id));
    if (!selectedSeats.length) return;
    const seat = selectedSeats[0];
    const metrics = engine3D.enterSeatPOV(seat);
    document.getElementById('pov-metrics').textContent =
      `Seat ${seat.seatCode} (${seat.category}) • Angle: ${metrics.viewingAngleDeg}° • Head-Tilt: ${metrics.headTiltDeg}° • Dist: ${metrics.distanceMeters}m • ${metrics.tier}`;
    document.getElementById('pov-banner').style.display = 'flex';
  });

  document.getElementById('exit-pov-btn').addEventListener('click', () => {
    document.getElementById('pov-banner').style.display = 'none';
    engine3D.setCameraPreset('reset');
  });

  document.getElementById('compare-seats-btn').addEventListener('click', () => {
    const selectedSeats = layout.seats.filter(s => selectedSeatIds.includes(s.id));
    if (selectedSeats.length < 2) return;
    const [a, b] = selectedSeats;
    const ma = engine3D.computeSeatMetrics(a);
    const mb = engine3D.computeSeatMetrics(b);
    document.getElementById('compare-grid').innerHTML = [
      { s: a, m: ma },
      { s: b, m: mb }
    ].map(({ s, m }) => `
      <div class="glass-card" style="padding:1rem;">
        <h4 style="margin-bottom:0.4rem;">Seat ${s.seatCode}</h4>
        <div style="font-size:0.84rem;color:var(--text-secondary);">Category: <strong style="color:#fff;">${s.category}</strong></div>
        <div style="font-size:0.84rem;color:var(--text-secondary);">Price: <strong style="color:#fff;">₹${s.price}</strong></div>
        <div style="font-size:0.84rem;color:var(--text-secondary);">Viewing Angle: <strong style="color:#93c5fd;">${m.viewingAngleDeg}°</strong></div>
        <div style="font-size:0.84rem;color:var(--text-secondary);margin-bottom:0.75rem;">Screen Distance: <strong style="color:#93c5fd;">${m.distanceMeters}m</strong></div>
        <button class="btn btn-sm btn-primary" onclick="jumpPov(${s.id})">Preview This Seat</button>
      </div>
    `).join('');
    document.getElementById('compare-modal').classList.add('open');
  });

  document.getElementById('close-compare-btn').addEventListener('click', () => {
    document.getElementById('compare-modal').classList.remove('open');
  });

  document.getElementById('clear-selection-btn').addEventListener('click', () => syncSeatHolds([]));

  document.getElementById('get-rec-btn').addEventListener('click', loadRecommendations);

  document.getElementById('create-group-btn').addEventListener('click', createGroupBooking);
  document.getElementById('join-group-btn').addEventListener('click', joinGroupBooking);

  document.getElementById('checkout-btn').addEventListener('click', openCheckoutModal);
  document.getElementById('close-checkout-btn').addEventListener('click', () => {
    document.getElementById('checkout-modal').classList.remove('open');
  });
  document.getElementById('confirm-pay-btn').addEventListener('click', confirmPaymentAndBook);
}

window.jumpPov = function(seatId) {
  document.getElementById('compare-modal').classList.remove('open');
  const seat = layout.seats.find(s => s.id === seatId);
  if (!seat) return;
  const metrics = engine3D.enterSeatPOV(seat);
  document.getElementById('pov-metrics').textContent =
    `Seat ${seat.seatCode} (${seat.category}) • Angle: ${metrics.viewingAngleDeg}° • Head-Tilt: ${metrics.headTiltDeg}° • Dist: ${metrics.distanceMeters}m • ${metrics.tier}`;
  document.getElementById('pov-banner').style.display = 'flex';
};

async function loadRecommendations() {
  if (!CineverseAPI.currentUser) {
    return CineverseAPI.toast('Please sign in to use smart seat recommendations.', 'info');
  }
  const seatCount = Number(document.getElementById('rec-count').value);
  const preferredArea = document.getElementById('rec-area').value;
  try {
    const recs = await CineverseAPI.request(`/api/shows/${showId}/recommendations`, {
      method: 'POST',
      body: JSON.stringify({ seatCount, preferredArea })
    });
    const list = document.getElementById('recommendations-list');
    if (!recs.length) {
      list.innerHTML = `<div style="color:var(--text-secondary);">No contiguous ${seatCount}-seat groups available.</div>`;
      return;
    }
    list.innerHTML = recs.map(r => `
      <div style="padding:0.65rem;border-radius:10px;background:var(--bg-glass);border:1px solid var(--border-glass);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.25rem;">
          <strong style="color:#93c5fd;">${CineverseAPI.escapeHtml(r.title)}</strong>
          <span class="badge">₹${r.totalPrice}</span>
        </div>
        <div style="font-weight:700;margin-bottom:0.2rem;">Seats: ${r.seatCodes.join(', ')}</div>
        <div style="color:var(--text-secondary);font-size:0.78rem;margin-bottom:0.45rem;">${CineverseAPI.escapeHtml(r.reason)}</div>
        <button class="btn btn-sm btn-primary" onclick='applyRecommended(${JSON.stringify(r.seatIds)})'>Select in 3D</button>
      </div>
    `).join('');
  } catch (err) {
    CineverseAPI.toast(err.message, 'error');
  }
}

window.applyRecommended = async function(seatIds) {
  await syncSeatHolds(seatIds);
};

async function createGroupBooking() {
  if (!CineverseAPI.currentUser) {
    return CineverseAPI.toast('Please sign in to create a group booking.', 'info');
  }
  try {
    const grp = await CineverseAPI.request('/api/groups', {
      method: 'POST',
      body: JSON.stringify({ showId: Number(showId), title: 'Movie Night', maxMembers: 8 })
    });
    activeGroupId = grp.id;
    renderGroupPanel(grp);
    CineverseAPI.toast(`Group created! Share code: ${grp.inviteCode}`, 'success');
  } catch (err) {
    CineverseAPI.toast(err.message, 'error');
  }
}

async function joinGroupBooking() {
  if (!CineverseAPI.currentUser) {
    return CineverseAPI.toast('Please sign in to join a group booking.', 'info');
  }
  const code = document.getElementById('join-group-code').value.trim();
  if (!code) return CineverseAPI.toast('Enter an invite code.', 'error');
  try {
    const grp = await CineverseAPI.request(`/api/groups/join/${encodeURIComponent(code)}`, { method: 'POST' });
    activeGroupId = grp.id;
    renderGroupPanel(grp);
    CineverseAPI.toast(`Joined group ${grp.inviteCode}!`, 'success');
  } catch (err) {
    CineverseAPI.toast(err.message, 'error');
  }
}

async function refreshActiveGroup() {
  const codeEl = document.getElementById('active-group-code');
  if (!codeEl) return;
  try {
    const grp = await CineverseAPI.request(`/api/groups/${encodeURIComponent(codeEl.textContent)}`);
    renderGroupPanel(grp);
  } catch {}
}

function renderGroupPanel(grp) {
  const panel = document.getElementById('active-group-panel');
  activeGroupMemberCount = Math.max(1, grp.members.length);
  panel.style.display = 'block';
  const estTotal = layout ? layout.seats.filter(s => selectedSeatIds.includes(s.id)).reduce((a, s) => a + Number(s.price), 0) : 0;
  const perPerson = activeGroupMemberCount > 0 ? estTotal / activeGroupMemberCount : estTotal;
  panel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.35rem;gap:0.4rem;">
      <strong>Invite: <span id="active-group-code" style="color:var(--accent-cyan);">${grp.inviteCode}</span></strong>
      <button type="button" class="btn btn-outline btn-sm" style="padding:0.18rem 0.5rem;font-size:0.72rem;" onclick="navigator.clipboard?.writeText('${grp.inviteCode}');CineverseAPI.toast('Invite code copied!','success');">Copy</button>
    </div>
    <div style="color:var(--text-secondary);margin-bottom:0.3rem;">
      Members (${grp.members.length}/${grp.maxMembers}): ${grp.members.map(m => CineverseAPI.escapeHtml(m.fullName)).join(', ')}
    </div>
    <div style="color:var(--text-secondary);margin-bottom:0.25rem;">
      Group Held Seats: <strong>${grp.heldSeatCodes.length ? grp.heldSeatCodes.join(', ') : 'None yet'}</strong>
    </div>
    ${estTotal > 0 ? `<div style="color:#86efac;font-weight:700;">Split-Pay Estimate: ${CineverseAPI.formatPrice(perPerson)} / person</div>` : ''}
  `;
}

function computeSnackTotal() {
  let sum = 0;
  for (const item of concessionsCatalog) {
    sum += Number(item.price) * (selectedSnacks.get(item.id) || 0);
  }
  return sum;
}

function openSnacksModal() {
  renderSnacksModal();
  document.getElementById('snacks-modal').classList.add('open');
}

function renderSnacksModal() {
  const list = document.getElementById('snacks-list');
  if (!list) return;
  if (!concessionsCatalog.length) {
    list.innerHTML = `<div style="color:var(--text-secondary);">Concessions menu loading...</div>`;
    return;
  }
  list.innerHTML = concessionsCatalog.map(item => {
    const qty = selectedSnacks.get(item.id) || 0;
    const thumb = item.imageUrl
      ? `<img src="${CineverseAPI.escapeHtml(item.imageUrl)}" alt="${CineverseAPI.escapeHtml(item.name)}" style="width:68px;height:68px;object-fit:cover;border-radius:10px;border:1px solid var(--border-glass);flex-shrink:0;background:#111;" onerror="this.style.display='none'" />`
      : `<div style="width:68px;height:68px;display:flex;align-items:center;justify-content:center;font-size:1.8rem;border-radius:10px;background:rgba(255,255,255,0.05);flex-shrink:0;">${item.iconEmoji || '🍿'}</div>`;
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;padding:0.7rem;border-radius:12px;background:var(--bg-glass);border:1px solid var(--border-glass);">
        ${thumb}
        <div style="min-width:0;flex:1;">
          <div style="font-weight:700;font-size:0.95rem;">${CineverseAPI.escapeHtml(item.name)}</div>
          <div style="font-size:0.76rem;color:var(--text-secondary);line-height:1.25;">${CineverseAPI.escapeHtml(item.description || '')}</div>
          <div style="font-size:0.86rem;color:var(--accent-cyan);font-weight:800;margin-top:0.2rem;">${CineverseAPI.formatPrice(item.price)}</div>
        </div>
        <div style="display:flex;align-items:center;gap:0.4rem;flex-shrink:0;">
          <button type="button" class="btn btn-outline btn-sm" style="padding:0.22rem 0.62rem;" onclick="adjustSnack(${item.id}, -1)">−</button>
          <strong style="min-width:18px;text-align:center;">${qty}</strong>
          <button type="button" class="btn btn-primary btn-sm" style="padding:0.22rem 0.62rem;" onclick="adjustSnack(${item.id}, 1)">+</button>
        </div>
      </div>
    `;
  }).join('');
}

window.adjustSnack = function(itemId, delta) {
  const cur = selectedSnacks.get(itemId) || 0;
  const next = Math.max(0, Math.min(10, cur + delta));
  if (next === 0) selectedSnacks.delete(itemId);
  else selectedSnacks.set(itemId, next);
  renderSnacksModal();
  renderSelectionPanel();
  updateCheckoutSummary();
};

async function applyCouponCode() {
  const code = document.getElementById('coupon-input').value.trim().toUpperCase();
  const fb = document.getElementById('coupon-feedback');
  if (!code) {
    appliedCoupon = null;
    fb.textContent = '';
    updateCheckoutSummary();
    return;
  }
  const selectedSeats = layout.seats.filter(s => selectedSeatIds.includes(s.id));
  const sub = selectedSeats.reduce((a, s) => a + Number(s.price), 0);
  const fee = selectedSeats.length * Number(layout.convenienceFeePerTicket);
  const tax = (sub + fee) * Number(layout.taxRate);
  const preTotal = sub + fee + tax + computeSnackTotal();
  try {
    const res = await CineverseAPI.request('/api/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code, orderAmount: preTotal })
    });
    appliedCoupon = res;
    fb.style.color = '#86efac';
    fb.textContent = `✓ ${res.code} applied! Saved ${CineverseAPI.formatPrice(res.discountAmount)}`;
    updateCheckoutSummary();
  } catch (err) {
    appliedCoupon = null;
    fb.style.color = '#fca5a5';
    fb.textContent = err.message;
    updateCheckoutSummary();
  }
}

async function joinWaitlist() {
  if (!CineverseAPI.currentUser) {
    return CineverseAPI.toast('Please sign in to join the waitlist.', 'info');
  }
  try {
    const res = await CineverseAPI.request(`/api/shows/${showId}/waitlist`, {
      method: 'POST',
      body: JSON.stringify({ requestedSeats: Math.max(1, selectedSeatIds.length || 2) })
    });
    CineverseAPI.toast(res.message, 'success');
  } catch (err) {
    CineverseAPI.toast(err.message, 'error');
  }
}

function updateCheckoutSummary() {
  if (!layout) return;
  const selectedSeats = layout.seats.filter(s => selectedSeatIds.includes(s.id));
  const sub = selectedSeats.reduce((a, s) => a + Number(s.price), 0);
  const fee = selectedSeats.length * Number(layout.convenienceFeePerTicket);
  const tax = (sub + fee) * Number(layout.taxRate);
  const snackTotal = computeSnackTotal();
  const discount = appliedCoupon ? Number(appliedCoupon.discountAmount || 0) : 0;
  const total = Math.max(0, sub + fee + tax + snackTotal - discount);

  const snackParts = [];
  for (const item of concessionsCatalog) {
    const q = selectedSnacks.get(item.id) || 0;
    if (q > 0) snackParts.push(`${q}x ${item.name}`);
  }
  const snackSumEl = document.getElementById('checkout-snacks-summary');
  if (snackSumEl) {
    snackSumEl.textContent = snackParts.length ? `${snackParts.join(', ')} (${CineverseAPI.formatPrice(snackTotal)})` : 'No snacks added.';
  }

  const walletOpt = document.getElementById('wallet-option');
  if (walletOpt && CineverseAPI.currentUser) {
    walletOpt.textContent = `Cineverse Wallet (${CineverseAPI.formatPrice(CineverseAPI.currentUser.walletBalance || 0)} available)`;
  }

  document.getElementById('checkout-summary').innerHTML = `
    <div><strong>Movie:</strong> ${CineverseAPI.escapeHtml(layout.movie.title)}</div>
    <div><strong>Theatre:</strong> ${CineverseAPI.escapeHtml(layout.theatreName)} — ${CineverseAPI.escapeHtml(layout.screenName)}</div>
    <div><strong>Date &amp; Time:</strong> ${layout.showDate} at ${layout.startTime.slice(0, 5)}</div>
    <div><strong>Seats:</strong> ${selectedSeats.map(s => s.seatCode).join(', ')}</div>
    ${snackTotal > 0 ? `<div><strong>Snacks:</strong> ${CineverseAPI.formatPrice(snackTotal)}</div>` : ''}
    ${discount > 0 ? `<div style="color:#86efac;"><strong>Coupon (${appliedCoupon.code}):</strong> −${CineverseAPI.formatPrice(discount)}</div>` : ''}
  `;
  const payableEl = document.getElementById('checkout-payable');
  if (payableEl) {
    payableEl.textContent = `Total Payable: ${CineverseAPI.formatPrice(total)}`;
  }
}

function openCheckoutModal() {
  updateCheckoutSummary();
  document.getElementById('checkout-modal').classList.add('open');
}

async function confirmPaymentAndBook() {
  const btn = document.getElementById('confirm-pay-btn');
  btn.disabled = true;
  btn.textContent = 'Processing Simulated Payment...';
  const snackItems = [];
  for (const [itemId, quantity] of selectedSnacks.entries()) {
    snackItems.push({ itemId, quantity });
  }
  try {
    const booking = await CineverseAPI.request('/api/bookings/confirm', {
      method: 'POST',
      body: JSON.stringify({
        showId: Number(showId),
        seatIds: selectedSeatIds,
        paymentMethod: document.getElementById('payment-method').value,
        groupBookingId: activeGroupId,
        snackItems: snackItems.length ? snackItems : null,
        couponCode: appliedCoupon ? appliedCoupon.code : null
      })
    });
    stopHoldCountdown();
    CineverseAPI.toast('Booking confirmed! Generating QR ticket...', 'success');
    window.location.href = `/ticket.html?ref=${encodeURIComponent(booking.bookingReference)}`;
  } catch (err) {
    CineverseAPI.toast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = 'Complete Simulated Payment & Generate QR Ticket';
  }
}
