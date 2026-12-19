document.addEventListener('DOMContentLoaded', async () => {
  const user = await CineverseAPI.loadCurrentUser();
  if (!user) {
    window.location.href = `/login.html?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    return;
  }

  const ref = new URLSearchParams(window.location.search).get('ref');
  if (!ref) {
    window.location.href = '/profile.html';
    return;
  }

  try {
    const b = await CineverseAPI.request(`/api/bookings/${encodeURIComponent(ref)}`);
    document.getElementById('t-movie').textContent = b.movieTitle;
    document.getElementById('t-ref').textContent = b.bookingReference;
    document.getElementById('t-theatre').textContent = `${b.theatreName} (${b.city})`;
    document.getElementById('t-screen').textContent = b.screenName;
    document.getElementById('t-datetime').textContent = `${b.showDate} at ${b.startTime.slice(0, 5)}`;
    document.getElementById('t-seats').textContent = b.seatSummary;
    if (b.snackSummary) {
      document.getElementById('t-snacks-row').style.display = 'block';
      document.getElementById('t-snacks').textContent = `${b.snackSummary} (${CineverseAPI.formatPrice(b.snackAmount)})`;
    }
    if (b.couponCode && Number(b.discountAmount) > 0) {
      document.getElementById('t-coupon-row').style.display = 'block';
      document.getElementById('t-coupon').textContent = `${b.couponCode} (−${CineverseAPI.formatPrice(b.discountAmount)})`;
    }
    document.getElementById('t-total').textContent = CineverseAPI.formatPrice(b.totalAmount);
    document.getElementById('t-status').textContent = b.status;
    document.getElementById('t-used').textContent = b.used ? 'Checked In (Used)' : 'Valid for Entry';
    document.getElementById('t-qr-caption').textContent = b.bookingReference;

    if (b.qrCodeBase64) {
      document.getElementById('t-qr-img').src = `data:image/png;base64,${b.qrCodeBase64}`;
    }

    document.getElementById('print-ticket-btn').addEventListener('click', () => window.print());
    document.getElementById('download-qr-btn').addEventListener('click', () => {
      if (!b.qrCodeBase64) return;
      const a = document.createElement('a');
      a.href = `data:image/png;base64,${b.qrCodeBase64}`;
      a.download = `${b.bookingReference}-QR.png`;
      a.click();
    });
  } catch (err) {
    CineverseAPI.toast(err.message, 'error');
  }
});
