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
  'Denis Villeneuve': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/DVilleneuveRFH121024_%2812_of_23%29_%2854061976489%29_%28cropped%29.jpg/330px-DVilleneuveRFH121024_%2812_of_23%29_%2854061976489%29_%28cropped%29.jpg',
  'Prabhas': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Prabhas_at_Saaho_Pre_release_event_%28cropped%29.jpg/330px-Prabhas_at_Saaho_Pre_release_event_%28cropped%29.jpg',
  'Ram Charan': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d3/Ram_Charan_at_Game_Changer_trailer_launch.jpg/330px-Ram_Charan_at_Game_Changer_trailer_launch.jpg',
  'Sanjay Dutt': 'https://upload.wikimedia.org/wikipedia/commons/1/13/Sanjay_Dutt_at_Mumbai_Airport%2C_2018_%28cropped%29.jpg',
  'Varun Dhawan': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/Varun_Dhawan_at_Mehboob_Studios_in_2025_%28cropped%29.jpg/330px-Varun_Dhawan_at_Mehboob_Studios_in_2025_%28cropped%29.jpg',
  'Tom Holland': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/18/TomHolland-byPhilipRomano.jpg/330px-TomHolland-byPhilipRomano.jpg',
  'Siddharth Anand': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Sid_Anand_on_set.jpg/330px-Sid_Anand_on_set.jpg',
  'Christopher Nolan': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Christopher_Nolan_August_2026.jpg/330px-Christopher_Nolan_August_2026.jpg',
  'Timothée Chalamet': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/Timoth%C3%A9e_Chalamet-63482_%28cropped%29.jpg/330px-Timoth%C3%A9e_Chalamet-63482_%28cropped%29.jpg',
  'Mohanlal': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0f/Kerala_School_Kalolsavam_2026_day_5_Mohanlal_%28277%29_%28cropped%29.jpg/330px-Kerala_School_Kalolsavam_2026_day_5_Mohanlal_%28277%29_%28cropped%29.jpg',
  'Prithviraj Sukumaran': 'https://upload.wikimedia.org/wikipedia/commons/4/48/Prithviraj_at_Aiyyaa_event.jpg',
  'Rajinikanth': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9a/Rajinikanth_at_Inauguration_of_MGR_Statue_%28cropped%29.jpg/330px-Rajinikanth_at_Inauguration_of_MGR_Statue_%28cropped%29.jpg',
  'Mahesh Babu': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9a/Mahesh_Babu_in_Spyder_%28cropped%29.jpg/330px-Mahesh_Babu_in_Spyder_%28cropped%29.jpg',
  'Priyanka Chopra': 'https://upload.wikimedia.org/wikipedia/commons/4/45/Priyanka_Chopra_at_Bulgary_launch%2C_2024_%28cropped%29.jpg',
  'Rishab Shetty': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/Rishab_Shetty.jpg/330px-Rishab_Shetty.jpg',
  'Rukmini Vasanth': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1d/Rukmini_Vasanth1.jpg/330px-Rukmini_Vasanth1.jpg',
  'Anirudh Ravichander': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/Anirudh_Ravichander_at_Audi_Ritz_Style_Awards_2017_%28cropped%29.jpg/330px-Anirudh_Ravichander_at_Audi_Ritz_Style_Awards_2017_%28cropped%29.jpg',
  'A. R. Rahman': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/10/AR_Rahman_at_Premier_Futsal_Press_Meet_%28cropped%29.jpg/330px-AR_Rahman_at_Premier_Futsal_Press_Meet_%28cropped%29.jpg',
  'Hans Zimmer': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2b/Hans-Zimmer-profile.jpg/330px-Hans-Zimmer-profile.jpg',
  'S. S. Rajamouli': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c1/SS_Rajamouli%2C_2021.jpg/330px-SS_Rajamouli%2C_2021.jpg',
  'Anupama Parameswaran': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/48/AnupamaParameswaran_%28cropped%29.jpg/330px-AnupamaParameswaran_%28cropped%29.jpg',
  'Jason Momoa': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/22/Jason_Momoa_%2843055621224%29_%28cropped%29.jpg/330px-Jason_Momoa_%2843055621224%29_%28cropped%29.jpg',
  'Florence Pugh': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/36/Florence_Pugh_2026.jpg/330px-Florence_Pugh_2026.jpg',
  'Daali Dhananjay': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/Dhananjaya-profile.jpg/330px-Dhananjaya-profile.jpg',
  'Dhananjay': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/Dhananjaya-profile.jpg/330px-Dhananjaya-profile.jpg',
  'Reeshma Nanaiah': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/Reeshma_Nanaiah.png/330px-Reeshma_Nanaiah.png',
  'Naga Chaitanya': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/24/Naga_Chaitanya_%28cropped%29.jpg/330px-Naga_Chaitanya_%28cropped%29.jpg',
  'Meenakshi Chaudhary': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a6/Meenakshi_in_an_interview.png/330px-Meenakshi_in_an_interview.png',
  'Shraddha Kapoor': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ed/Shraddha_Kapoor_snapped_at_Shreya_Ghoshal%27s_Unstoppable_India_Tour_kickoff_concert_in_Bengaluru_%28cropped%29.jpg/330px-Shraddha_Kapoor_snapped_at_Shreya_Ghoshal%27s_Unstoppable_India_Tour_kickoff_concert_in_Bengaluru_%28cropped%29.jpg',
  'Randeep Hooda': 'https://upload.wikimedia.org/wikipedia/commons/e/eb/Randeep_Hooda_BIG_Star_Entertainment_Awards.jpg',
  'Nana Patekar': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6f/Nana_Patekar_2025.jpg/330px-Nana_Patekar_2025.jpg',
  'Salman Khan': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/21/Salman_Khan_January_2015.jpg/330px-Salman_Khan_January_2015.jpg',
  'Chitrangda Singh': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f2/Chitrangda_Singh_snapped_in_Bandra.jpg/330px-Chitrangda_Singh_snapped_in_Bandra.jpg',
  'Nayanthara': 'https://upload.wikimedia.org/wikipedia/commons/f/fb/Nayanthara_in_2023_%28cropped%29.jpg',
  'Priya Bhavani Shankar': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ee/PriyaBhavaniShankar2024.jpg/330px-PriyaBhavaniShankar2024.jpg',
  'Vishal': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/86/Vishal_at_CCL_4_Launch_%28cropped%29.jpg/330px-Vishal_at_CCL_4_Launch_%28cropped%29.jpg',
  'Tamannaah Bhatia': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Tamannaah_Bhatia_at_a_song_launch_from_the_film_Vedaa_%28cropped%29.jpg/330px-Tamannaah_Bhatia_at_a_song_launch_from_the_film_Vedaa_%28cropped%29.jpg',
  'Yogi Babu': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/Yogi_Babu_at_the_Sema_Press_Meet.jpg/330px-Yogi_Babu_at_the_Sema_Press_Meet.jpg',
  'Arya': 'https://upload.wikimedia.org/wikipedia/commons/5/58/Arya_viewing_CCL_match%2C_India_%28cropped%29.jpg',
  'Pa. Ranjith': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/71/Tamil_Director_Pa._Ranjith.jpg/330px-Tamil_Director_Pa._Ranjith.jpg',
  'Brinda Acharya': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Thumbnail_IMG_1403.jpg/330px-Thumbnail_IMG_1403.jpg',
  'Dwayne Johnson': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/Dwayne_Johnson-1764_%284x5_cropped_with_moderate_headroom%29.jpg/330px-Dwayne_Johnson-1764_%284x5_cropped_with_moderate_headroom%29.jpg',
  'Kevin Hart': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/80/Kevin_Hart_2014_%28cropped_2%29.jpg/330px-Kevin_Hart_2014_%28cropped_2%29.jpg',
  'Meena': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/Meena_at_Viscosity_Dance_Academy_Launch_2%28cropped%29.jpg/330px-Meena_at_Viscosity_Dance_Academy_Launch_2%28cropped%29.jpg',
  'M. M. Keeravani': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9b/M._M._Keeravani_at_Inji_Iduppazhagi_Audio_Launch_%28cropped%29.jpg/330px-M._M._Keeravani_at_Inji_Iduppazhagi_Audio_Launch_%28cropped%29.jpg',
  'Anthony Mackie': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Anthony_Mackie_on_the_Green_Carpet_at_the_2025_Zurich_Film_Festival_03_%28cropped%29.jpg/330px-Anthony_Mackie_on_the_Green_Carpet_at_the_2025_Zurich_Film_Festival_03_%28cropped%29.jpg',
  'Joseph Zada': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/Joseph_Zada_at_the_world_premiere_of_the_hunger_games_sunrise_on_the_reaping%2C_New_York_02_%28cropped2%29.jpg/330px-Joseph_Zada_at_the_world_premiere_of_the_hunger_games_sunrise_on_the_reaping%2C_New_York_02_%28cropped2%29.jpg',
  'Ralph Fiennes': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/23/ConclaveBFILFF101024_%2816_of_44%29_%2854062064271%29_%28cropped%29.jpg/330px-ConclaveBFILFF101024_%2816_of_44%29_%2854062064271%29_%28cropped%29.jpg',
  'Sreeleela': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/Sreeleela_in_2026.png/330px-Sreeleela_in_2026.png',
  'Jeethu Joseph': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/Jeethu_Joseph_%28director%29_%282019%29.jpg/330px-Jeethu_Joseph_%28director%29_%282019%29.jpg',
  'Sundar C': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3c/Sundar_C_at_Muthina_Kathirikai_Audio_Launch_%28cropped%29.jpg/330px-Sundar_C_at_Muthina_Kathirikai_Audio_Launch_%28cropped%29.jpg'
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
    const showtimesSec = document.getElementById('showtimes-section');
    if (currentMovie.status === 'UPCOMING') {
      if (showtimesSec) {
        showtimesSec.innerHTML = `
          <div class="glass-card" style="text-align:center;padding:2.2rem 1.4rem;border-color:rgba(245,158,11,0.4);">
            <span class="hero-tag" style="margin-bottom:0.75rem;">UPCOMING RELEASE • ${CineverseAPI.escapeHtml(currentMovie.releaseDate)}</span>
            <h2 class="section-title" style="margin-bottom:0.45rem;">Bookings Not Open Yet — Trailer Available</h2>
            <p class="section-subtitle" style="margin-bottom:1.2rem;">Save this movie to your watchlist to get ready for opening day showtimes.</p>
            <button type="button" class="btn btn-primary" onclick="document.getElementById('watch-trailer-btn').click()">▶ Watch Official Trailer</button>
          </div>
        `;
      }
      await Promise.all([loadReviews(id), loadMoviePoll(id)]);
      return;
    }

    populateShowFilters(allShows);
    renderShows(allShows);

    // Filter theatres that are screening this movie (or all theatres if upcoming)
    const showTheatreIds = new Set(allShows.map(s => s.theatreId));
    movieTheatres = showTheatreIds.size > 0
      ? theatres.filter(t => showTheatreIds.has(t.id))
      : theatres;
    renderMovieMap(movieTheatres);
    await Promise.all([loadReviews(id), loadMoviePoll(id)]);
  } catch (err) {
    CineverseAPI.toast(err.message, 'error');
  }

  document.getElementById('review-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!CineverseAPI.currentUser) {
      CineverseAPI.toast('Please sign in to post an audience review.', 'info');
      return;
    }
    try {
      await CineverseAPI.request(`/api/movies/${id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          rating: Number(document.getElementById('review-rating').value),
          comment: document.getElementById('review-comment').value
        })
      });
      document.getElementById('review-comment').value = '';
      CineverseAPI.toast('Review posted!', 'success');
      await loadReviews(id);
    } catch (err) {
      CineverseAPI.toast(err.message, 'error');
    }
  });

  document.getElementById('theatre-filter').addEventListener('change', filterShows);
  document.getElementById('date-filter').addEventListener('change', filterShows);

  const trailerModal = document.getElementById('trailer-modal');
  const closeTrailer = () => {
    const shell = trailerModal.querySelector('.cinema-screen-shell');
    if (shell) shell.innerHTML = '<iframe id="trailer-iframe" src="" allowfullscreen></iframe>';
    trailerModal.classList.remove('open');
  };

  document.getElementById('watch-trailer-btn').addEventListener('click', () => {
    if (!currentMovie || !currentMovie.trailerUrl) {
      return CineverseAPI.toast('Trailer unavailable for this title.', 'info');
    }
    playTheatreBassChime();
    const vidMatch = currentMovie.trailerUrl.match(/\/embed\/([a-zA-Z0-9_-]{11})/);
    const vidId = vidMatch ? vidMatch[1] : null;
    document.getElementById('trailer-title').textContent = `${currentMovie.title} — Official Trailer`;
    document.getElementById('trailer-youtube-link').href = vidId
      ? `https://www.youtube.com/watch?v=${vidId}`
      : currentMovie.trailerUrl.replace('/embed/', '/watch?v=');
    trailerModal.classList.add('open');

    const embedSrc = vidId
      ? `https://www.youtube.com/embed/${vidId}?autoplay=1&rel=0&modestbranding=1&playsinline=1&controls=1`
      : `${currentMovie.trailerUrl}${currentMovie.trailerUrl.includes('?') ? '&' : '?'}autoplay=1&rel=0&playsinline=1&controls=1`;
    const shell = trailerModal.querySelector('.cinema-screen-shell');
    if (shell) {
      shell.innerHTML = `<iframe id="trailer-iframe" src="${embedSrc}" title="${CineverseAPI.escapeHtml(currentMovie.title)} Trailer" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
    }
  });

  document.getElementById('close-trailer-btn').addEventListener('click', closeTrailer);
  trailerModal.addEventListener('click', (e) => { if (e.target === trailerModal) closeTrailer(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && trailerModal.classList.contains('open')) closeTrailer(); });

  const wlBtn = document.getElementById('watchlist-toggle-btn');
  if (wlBtn) {
    if (CineverseAPI.currentUser) {
      CineverseAPI.request('/api/watchlist').then(list => {
        if (list.some(m => String(m.id) === String(id))) {
          wlBtn.textContent = '♥ In Watchlist';
          wlBtn.className = 'btn btn-primary';
        }
      }).catch(() => {});
    }
    wlBtn.addEventListener('click', async () => {
      if (!CineverseAPI.currentUser) {
        return CineverseAPI.toast('Please sign in to save movies to your watchlist.', 'info');
      }
      try {
        const res = await CineverseAPI.request(`/api/watchlist/${id}`, { method: 'POST' });
        wlBtn.textContent = res.saved ? '♥ In Watchlist' : '♡ Save to Watchlist';
        wlBtn.className = res.saved ? 'btn btn-primary' : 'btn btn-outline';
        CineverseAPI.toast(res.message, 'success');
      } catch (err) {
        CineverseAPI.toast(err.message, 'error');
      }
    });
  }
});

function playTheatreBassChime() {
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

function renderMovie(m) {
  document.title = `${m.title} — CINEVERSE`;
  document.getElementById('movie-hero').style.backgroundImage = `url('${m.backdropUrl || m.posterUrl || CineverseAPI.fallbackPoster()}')`;
  const posterEl = document.getElementById('movie-poster');
  posterEl.onerror = () => { posterEl.onerror = null; posterEl.src = CineverseAPI.fallbackPoster(); };
  posterEl.onload = () => {
    // Keep movie detail poster box neatly filled edge-to-edge
    if (posterEl.src.includes('i.ytimg.com/vi/') && posterEl.src.includes('/hqdefault.jpg')) {
      const hdUrl = posterEl.src.replace('/hqdefault.jpg', '/maxresdefault.jpg');
      const probe = new Image();
      probe.onload = () => {
        if (probe.naturalWidth >= 1200) posterEl.src = hdUrl;
      };
      probe.src = hdUrl;
    }
  };
  posterEl.src = m.posterUrl || CineverseAPI.fallbackPoster();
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
        <div style="width:78px;height:78px;margin:0 auto 0.55rem;border-radius:50%;overflow:hidden;border:2px solid rgba(245,158,11,0.6);background:linear-gradient(135deg,#2a1a0b,#0d0d14);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1.2rem;color:#fde68a;">
          ${cachedUrl
            ? `<img id="person-img-${idx}" src="${cachedUrl}" alt="${CineverseAPI.escapeHtml(p.name)}" style="width:100%;height:100%;object-fit:cover;object-position:center 18%;" onerror="this.outerHTML='<span>${initials}</span>'" />`
            : `<span id="person-slot-${idx}">${initials}</span>`}
        </div>
        <div style="font-weight:700;font-size:0.86rem;line-height:1.25;">${CineverseAPI.escapeHtml(p.name)}</div>
        <div style="font-size:0.74rem;color:var(--accent-gold, #fbbf24);margin-top:0.2rem;">${CineverseAPI.escapeHtml(p.role)}</div>
      </div>
    `;
  }).join('');

  const applyWikiImage = (idx, name, initials, url) => {
    const slot = document.getElementById(`person-slot-${idx}`);
    if (!slot || !slot.parentElement || !url) return;
    const img = document.createElement('img');
    img.src = url;
    img.alt = name;
    img.style.cssText = 'width:100%;height:100%;object-fit:cover;object-position:center 18%;';
    img.onerror = () => {
      if (img.parentElement) img.parentElement.innerHTML = `<span id="person-slot-${idx}">${initials}</span>`;
    };
    slot.parentElement.innerHTML = '';
    slot.parentElement.appendChild(img);
  };

  people.forEach(async (p, idx) => {
    if (WIKI_PORTRAITS[p.name]) return;
    const initials = p.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
    try {
      const slug = encodeURIComponent(p.name.replaceAll(' ', '_'));
      const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`);
      if (res.ok) {
        const data = await res.json();
        if (data.thumbnail && data.thumbnail.source) {
          applyWikiImage(idx, p.name, initials, data.thumbnail.source);
          return;
        }
      }
      // Fallback: Wikipedia Search API with pageimages
      const q = encodeURIComponent(`${p.name} actor film`);
      const sRes = await fetch(`https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${q}&gsrlimit=1&prop=pageimages&piprop=thumbnail&pithumbsize=320&format=json&origin=*`);
      if (!sRes.ok) return;
      const sData = await sRes.json();
      const pages = sData && sData.query && sData.query.pages ? Object.values(sData.query.pages) : [];
      if (pages.length && pages[0].thumbnail && pages[0].thumbnail.source) {
        applyWikiImage(idx, p.name, initials, pages[0].thumbnail.source);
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
  if (sub) {
    sub.textContent = `Interactive Map — Theatres screening ${currentMovie.title} (Click any pin for Google Maps Directions)`;
  }
  initMovieLeafletMap(withCoords);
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
  if (!container || typeof L === 'undefined') return;
  container.innerHTML = '';
  const map = L.map(container, { scrollWheelZoom: false }).setView([theatres[0].latitude, theatres[0].longitude], theatres.length === 1 ? 13 : 3);
  // Real OpenStreetMap tiles (no API key ever required) with crisp dark-mode filter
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
    }).addTo(map);
    const tilePane = map.getPane('tilePane');
    if (tilePane) tilePane.classList.remove('cineverse-dark-map');
  });
  osmTiles.addTo(map);
  const tilePane = map.getPane('tilePane');
  if (tilePane) tilePane.classList.add('cineverse-dark-map');

  const bounds = [];
  theatres.forEach(t => {
    bounds.push([t.latitude, t.longitude]);
    const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${t.latitude},${t.longitude}`;
    L.marker([t.latitude, t.longitude])
      .addTo(map)
      .bindPopup(`<strong>${CineverseAPI.escapeHtml(t.name)}</strong><br/>${CineverseAPI.escapeHtml(t.city)}<br/><a href="${dirUrl}" target="_blank" rel="noopener noreferrer">Directions (Google Maps) ↗</a>`);
  });
  if (bounds.length > 1) map.fitBounds(bounds, { padding: [30, 30] });
  setTimeout(() => map.invalidateSize(), 260);
}

function getVoterKey() {
  if (CineverseAPI.currentUser && CineverseAPI.currentUser.id) {
    return `user-${CineverseAPI.currentUser.id}`;
  }
  let k = localStorage.getItem('cineverse_voter_key');
  if (!k) {
    k = 'guest-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem('cineverse_voter_key', k);
  }
  return k;
}

async function loadMoviePoll(movieId) {
  try {
    const data = await CineverseAPI.request(`/api/movies/${movieId}/poll?voterKey=${encodeURIComponent(getVoterKey())}`);
    renderMoviePoll(movieId, data);
  } catch {}
}

function renderMoviePoll(movieId, data) {
  const sum = document.getElementById('poll-summary');
  const win = document.getElementById('poll-winner-badge');
  const list = document.getElementById('poll-options-list');
  if (!list) return;
  if (sum) sum.textContent = `${data.totalVotes} audience vote${data.totalVotes === 1 ? '' : 's'} — tap any vibe to vote or change your pick`;
  if (win) win.textContent = `Top Vibe: ${data.topVibe}`;

  list.innerHTML = (data.options || []).map(opt => {
    const active = data.myVote === opt.key;
    return `
      <button type="button" class="poll-option-btn ${active ? 'voted' : ''}" data-option="${opt.key}">
        <div class="poll-option-fill" style="width:${opt.percent}%;"></div>
        <div class="poll-option-content">
          <span class="poll-option-label">${opt.emoji} ${CineverseAPI.escapeHtml(opt.label)}${active ? ' ✓' : ''}</span>
          <span class="poll-option-stat">${opt.percent}% <small>(${opt.votes})</small></span>
        </div>
      </button>
    `;
  }).join('');

  list.querySelectorAll('.poll-option-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      try {
        const updated = await CineverseAPI.request(`/api/movies/${movieId}/poll/vote`, {
          method: 'POST',
          body: JSON.stringify({ option: btn.dataset.option, voterKey: getVoterKey() })
        });
        renderMoviePoll(movieId, updated);
        CineverseAPI.toast(`Vote recorded: ${btn.textContent.trim().split('  ')[0]}`, 'success');
      } catch (err) {
        CineverseAPI.toast(err.message, 'error');
      }
    });
  });
}

async function loadReviews(movieId) {
  try {
    const reviews = await CineverseAPI.request(`/api/movies/${movieId}/reviews`);
    const summaryEl = document.getElementById('reviews-summary');
    const listEl = document.getElementById('reviews-list');
    if (!reviews.length) {
      summaryEl.textContent = 'No audience reviews yet. Be the first to review!';
      listEl.innerHTML = '';
      return;
    }
    const avg = (reviews.reduce((a, r) => a + Number(r.rating), 0) / reviews.length).toFixed(1);
    summaryEl.textContent = `Average Audience Score: ★ ${avg} / 10 (${reviews.length} verified reviews)`;
    listEl.innerHTML = reviews.map(r => `
      <div style="padding:0.9rem;border-radius:12px;background:var(--bg-glass);border:1px solid var(--border-glass);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.4rem;">
          <strong>${CineverseAPI.escapeHtml(r.authorName)}</strong>
          <span class="badge badge-spacious">★ ${r.rating}</span>
        </div>
        <p style="font-size:0.86rem;color:var(--text-secondary);">${CineverseAPI.escapeHtml(r.comment)}</p>
      </div>
    `).join('');
  } catch {}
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

  // Group ALL timings into ONE sleek card per Theatre (never duplicate separate cards per showtime!)
  const theatreMap = new Map();
  for (const s of shows) {
    const key = `${s.theatreId}`;
    if (!theatreMap.has(key)) {
      theatreMap.set(key, {
        theatreId: s.theatreId,
        theatreName: s.theatreName,
        city: s.city,
        screens: new Map()
      });
    }
    const group = theatreMap.get(key);
    const scKey = `${s.screenName}|${s.showDate}`;
    if (!group.screens.has(scKey)) {
      group.screens.set(scKey, { screenName: s.screenName, showDate: s.showDate, shows: [] });
    }
    group.screens.get(scKey).shows.push(s);
  }

  list.style.gridTemplateColumns = 'repeat(auto-fill, minmax(340px, 1fr))';
  list.innerHTML = [...theatreMap.values()].map((t, idx) => {
    const totalTimes = [...t.screens.values()].reduce((acc, sc) => acc + sc.shows.length, 0);
    const screenBlocks = [...t.screens.values()].map(sc => {
      const sorted = sc.shows.sort((a, b) => a.startTime.localeCompare(b.startTime));
      const pills = sorted.map(s => {
        const cc = s.crowdComfort;
        const dotColor = cc.comfortLabel === 'Spacious' ? '#10b981' : cc.comfortLabel === 'Moderate' ? '#eab308' : '#ef4444';
        return `
          <a href="/auditorium.html?showId=${s.id}" class="showtime-pill" title="${cc.comfortLabel} (${cc.occupancyPercent}% filled) — Click to choose 3D seats">
            <span style="width:7px;height:7px;border-radius:50%;background:${dotColor};display:inline-block;"></span>
            <span>${s.startTime.slice(0, 5)}</span>
            <small style="opacity:0.75;font-size:0.7rem;">${cc.comfortLabel}</small>
          </a>
        `;
      }).join('');
      return `
        <div style="margin-top:0.65rem;padding-top:0.6rem;border-top:1px solid var(--border-glass);">
          <div style="display:flex;justify-content:space-between;font-size:0.78rem;color:var(--text-secondary);margin-bottom:0.45rem;flex-wrap:wrap;gap:0.35rem;">
            <span>🎞 ${CineverseAPI.escapeHtml(sc.screenName)}</span>
            <span>📅 ${sc.showDate}</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:0.45rem;">${pills}</div>
        </div>
      `;
    }).join('');

    return `
      <div class="glass-card theatre-group-card ${idx === 0 ? 'expanded' : ''}" data-tid="${t.theatreId}" style="cursor:pointer;">
        <div class="theatre-group-header" style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.6rem;">
          <div>
            <div style="font-weight:800;font-size:1.05rem;">${CineverseAPI.escapeHtml(t.theatreName)}</div>
            <div style="color:var(--accent-cyan);font-size:0.84rem;font-weight:600;">${CineverseAPI.escapeHtml(t.city)}</div>
          </div>
          <span class="badge">${totalTimes} Show${totalTimes > 1 ? 's' : ''} ▾</span>
        </div>
        <div class="theatre-group-body">${screenBlocks}</div>
      </div>
    `;
  }).join('');

  list.querySelectorAll('.theatre-group-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('a.showtime-pill')) return;
      card.classList.toggle('expanded');
    });
  });
}
