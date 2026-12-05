package com.cineverse.config;

import com.cineverse.entity.*;
import com.cineverse.repository.*;
import com.cineverse.service.AdminService;
import com.cineverse.service.IndianMovieSyncService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Component
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final MovieRepository movieRepository;
    private final TheatreRepository theatreRepository;
    private final ScreenRepository screenRepository;
    private final ShowRepository showRepository;
    private final AdminService adminService;
    private final IndianMovieSyncService indianMovieSyncService;
    private final PasswordEncoder passwordEncoder;

    @Value("${cineverse.admin.seed-enabled:true}")
    private boolean seedEnabled;

    @Value("${cineverse.admin.default-email:admin@cineverse3d.com}")
    private String adminEmail;

    @Value("${cineverse.admin.default-password:Admin@1234}")
    private String adminPassword;

    public DataInitializer(UserRepository userRepository,
                           MovieRepository movieRepository,
                           TheatreRepository theatreRepository,
                           ScreenRepository screenRepository,
                           ShowRepository showRepository,
                           AdminService adminService,
                           IndianMovieSyncService indianMovieSyncService,
                           PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.movieRepository = movieRepository;
        this.theatreRepository = theatreRepository;
        this.screenRepository = screenRepository;
        this.showRepository = showRepository;
        this.adminService = adminService;
        this.indianMovieSyncService = indianMovieSyncService;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (!seedEnabled) {
            return;
        }

        if (!userRepository.existsByEmailIgnoreCase(adminEmail)) {
            User admin = new User();
            admin.setFullName("Cineverse Administrator");
            admin.setEmail(adminEmail.toLowerCase());
            admin.setPasswordHash(passwordEncoder.encode(adminPassword));
            admin.setPhone("+91 90000 00001");
            admin.setRole(Role.ADMIN);
            admin.setActive(true);
            userRepository.save(admin);
        }

        if (!userRepository.existsByEmailIgnoreCase("alex@cineverse3d.com")) {
            User customer = new User();
            customer.setFullName("Alex Mercer");
            customer.setEmail("alex@cineverse3d.com");
            customer.setPasswordHash(passwordEncoder.encode("Customer@1234"));
            customer.setPhone("+91 98765 43210");
            customer.setRole(Role.CUSTOMER);
            customer.setActive(true);
            userRepository.save(customer);
        }

        if (movieRepository.count() > 0) {
            return;
        }

        // 16 Latest 2026/2027 Indian Regional & Global Cinema Releases with full Cast & Crew
        List<Movie> movies = movieRepository.saveAll(List.of(
                createMovie("Ramayana: Part 1",
                        "Nitesh Tiwari's epic mythological spectacle based on the Valmiki Ramayana, featuring music by A.R. Rahman and Hans Zimmer.",
                        "Ranbir Kapoor (Lord Rama), Yash (Ravana), Sai Pallavi (Sita), Sunny Deol (Hanuman), Ravi Dubey (Lakshmana), A. R. Rahman (Music), Hans Zimmer (Music)",
                        "Nitesh Tiwari", 185, "Mythology / Epic", "Hindi", "UA", 9.4,
                        LocalDate.of(2026, 11, 5),
                        "https://upload.wikimedia.org/wikipedia/en/4/48/Ramayana_Part_1_%28poster%29.jpg",
                        "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1400&q=80",
                        "https://www.youtube.com/embed/cfxAU5d8zMs",
                        MovieStatus.NOW_SHOWING, true, true),

                createMovie("Dhurandhar: The Revenge",
                        "An undercover Indian intelligence operative returns deeper inside the underworld syndicate in this high-octane spy-action sequel.",
                        "Ranveer Singh (Lead), Akshaye Khanna (Antagonist), Sanjay Dutt (Officer), R. Madhavan (Chief), Arjun Rampal (Agent), Shashwat Sachdev (Music)",
                        "Aditya Dhar", 168, "Action / Spy Thriller", "Hindi", "UA", 9.1,
                        LocalDate.of(2026, 3, 19),
                        "https://upload.wikimedia.org/wikipedia/en/c/c8/Dhurandhar-_The_Revenge_poster.jpg",
                        "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=1400&q=80",
                        "https://www.youtube.com/embed/NHk7scrb_9I",
                        MovieStatus.NOW_SHOWING, true, true),

                createMovie("Avengers: Doomsday",
                        "Earth's Mightiest Heroes reunite across fractured realities to confront Doctor Doom in an unprecedented multiversal showdown.",
                        "Robert Downey Jr. (Doctor Doom), Pedro Pascal (Reed Richards), Chris Evans (Steve Rogers), Anthony Mackie (Captain America), Alan Silvestri (Music), Kevin Feige (Producer)",
                        "Anthony Russo, Joe Russo", 174, "Sci-Fi / Action", "English", "UA", 9.2,
                        LocalDate.of(2026, 12, 4),
                        "https://upload.wikimedia.org/wikipedia/en/e/ee/Avengers_Doomsday_poster.jpg",
                        "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=1400&q=80",
                        "https://www.youtube.com/embed/Wb8Tq_HD4E8",
                        MovieStatus.NOW_SHOWING, true, true),

                createMovie("Kantara: Chapter 1",
                        "A prequel set during the Kadamba dynasty exploring the divine origins of Panjurli Daiva and the sacred coastal forests of Karnataka.",
                        "Rishab Shetty (Lead), Jayaram (King), Rukmini Vasanth (Lead), Gulshan Devaiah (Antagonist), B. Ajaneesh Loknath (Music), Vijay Kiragandur (Producer)",
                        "Rishab Shetty", 162, "Action / Folklore", "Kannada", "UA", 9.3,
                        LocalDate.of(2026, 10, 2),
                        "https://upload.wikimedia.org/wikipedia/en/6/69/Kantara-_Chapter_1_poster.jpg",
                        "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1400&q=80",
                        "https://www.youtube.com/embed/TMQUFhWm8C0",
                        MovieStatus.NOW_SHOWING, true, true),

                createMovie("Toxic: A Fairy Tale for Grown-Ups",
                        "A stylish psychological gangster drama set across the sun-drenched underworld of Goa.",
                        "Yash (Lead), Kiara Advani (Lead), Nayanthara (Lead), Huma Qureshi (Cast), Tara Sutaria (Cast), Venkat K. Narayana (Producer)",
                        "Geetu Mohandas", 160, "Crime / Action", "Kannada", "A", 9.0,
                        LocalDate.of(2026, 8, 26),
                        "https://upload.wikimedia.org/wikipedia/en/0/0b/Toxic-_A_Fairy_Tale_for_Grown-Ups_poster.jpg",
                        "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1400&q=80",
                        "https://www.youtube.com/embed/sJwaiRN-rvc",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("L2: Empuraan",
                        "The high-stakes Malayalam action sequel following Stephen Nedumpally's global syndicate and political reckoning.",
                        "Mohanlal (Stephen Nedumpally), Prithviraj Sukumaran (Zayed Masood), Tovino Thomas (Jathin), Manju Warrier (Priyadarshini), Deepak Dev (Music)",
                        "Prithviraj Sukumaran", 179, "Action / Thriller", "Malayalam", "UA", 8.9,
                        LocalDate.of(2026, 3, 27),
                        "https://upload.wikimedia.org/wikipedia/en/3/35/L2_-_Empuraan_poster.jpg",
                        "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1400&q=80",
                        "https://www.youtube.com/embed/PGqltBCo6cU",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("Coolie",
                        "A retired port union leader confronts a ruthless gold-smuggling cartel in Lokesh Kanagaraj's high-voltage Tamil action thriller.",
                        "Rajinikanth (Deva), Nagarjuna (Simon), Upendra (Cast), Shruti Haasan (Preethi), Anirudh Ravichander (Music)",
                        "Lokesh Kanagaraj", 164, "Action / Thriller", "Tamil", "UA", 9.0,
                        LocalDate.of(2026, 8, 14),
                        "https://upload.wikimedia.org/wikipedia/en/a/a8/Coolie_%282025_film%29_poster.jpg",
                        "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1400&q=80",
                        "https://www.youtube.com/embed/l8qlUDRSaTU",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("The Odyssey",
                        "Christopher Nolan's grand mythic action epic adapting Homer's Odyssey across treacherous ancient seas.",
                        "Matt Damon (Odysseus), Tom Holland (Telemachus), Anne Hathaway (Penelope), Zendaya (Athena), Robert Pattinson (Cast), Ludwig Goransson (Music)",
                        "Christopher Nolan", 178, "Epic / Adventure", "English", "UA", 9.3,
                        LocalDate.of(2026, 7, 17),
                        "https://upload.wikimedia.org/wikipedia/en/9/90/The_Odyssey_%282026_film%29_poster.jpg",
                        "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1400&q=80",
                        "https://www.youtube.com/embed/f_bKjZeJBBI",
                        MovieStatus.NOW_SHOWING, true, true),

                createMovie("Peddi",
                        "A fierce rural sports-action drama starring Ram Charan as a determined village champion fighting systemic odds.",
                        "Ram Charan (Lead), Janhvi Kapoor (Lead), Shiva Rajkumar (Cast), Jagapathi Babu (Cast), A. R. Rahman (Music)",
                        "Buchi Babu Sana", 162, "Action / Drama", "Telugu", "UA", 8.9,
                        LocalDate.of(2026, 10, 16),
                        "https://upload.wikimedia.org/wikipedia/en/2/26/Peddi_Poster.jpg",
                        "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=1400&q=80",
                        "https://www.youtube.com/embed/mVrWxTTdnAQ",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("The RajaSaab",
                        "A horror-comedy fantasy entertainer set inside an ancestral haunted palace filled with royal secrets and spectral twists.",
                        "Prabhas (Lead), Nidhhi Agerwal (Cast), Malavika Mohanan (Cast), Sanjay Dutt (Cast), Thaman S (Music)",
                        "Maruthi", 156, "Horror / Fantasy", "Telugu", "UA", 8.5,
                        LocalDate.of(2026, 1, 9),
                        "https://upload.wikimedia.org/wikipedia/en/9/9e/The_RajaSaab_poster.jpg",
                        "https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=1400&q=80",
                        "https://www.youtube.com/embed/wT4HcYAeV5U",
                        MovieStatus.NOW_SHOWING, false, false),

                createMovie("Border 2",
                        "Inspired by true events of courage on the western front, celebrating brotherhood and sacrifice in the Indian armed forces.",
                        "Sunny Deol (Lead), Varun Dhawan (Lead), Diljit Dosanjh (Lead), Ahan Shetty (Cast), Mithoon (Music)",
                        "Anurag Singh", 165, "War / Action", "Hindi", "UA", 8.8,
                        LocalDate.of(2026, 1, 23),
                        "https://upload.wikimedia.org/wikipedia/en/2/26/Border_2_Poster.jpg",
                        "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=1400&q=80",
                        "https://www.youtube.com/embed/nvmc2ECk8Lo",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("Spider-Man: Brand New Day",
                        "Peter Parker navigates a solitary new chapter in New York City while confronting a dangerous syndicate of street-level villains.",
                        "Tom Holland (Spider-Man), Zendaya (MJ), Sadie Sink (Cast), Jon Bernthal (Punisher), Amy Pascal (Producer)",
                        "Destin Daniel Cretton", 148, "Action / Sci-Fi", "English", "UA", 8.9,
                        LocalDate.of(2026, 7, 31),
                        "https://upload.wikimedia.org/wikipedia/en/9/9a/Spider-Man_Brand_New_Day_poster.jpg",
                        "https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?auto=format&fit=crop&w=1400&q=80",
                        "https://www.youtube.com/embed/62bIsvRcPv0",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("Supergirl",
                        "Kara Zor-El embarks on a cosmic journey of vengeance and survival across the galaxy in this DC Studios 2026 spectacle.",
                        "Milly Alcock (Supergirl), Matthias Schoenaerts (Krem), Jason Momoa (Lobo), James Gunn (Producer)",
                        "Craig Gillespie", 140, "Sci-Fi / Action", "English", "UA", 8.6,
                        LocalDate.of(2026, 6, 26),
                        "https://upload.wikimedia.org/wikipedia/en/5/58/Supergirl_%282026_film%29_poster.jpg",
                        "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=1400&q=80",
                        "https://www.youtube.com/embed/Wb8Tq_HD4E8",
                        MovieStatus.NOW_SHOWING, false, false),

                createMovie("Dragon",
                        "A reckless college dropout fakes his way into a high-paying corporate empire before a past rival forces him to confront everything.",
                        "Pradeep Ranganathan (Ragavan), Anupama Parameswaran (Keerthi), Kayadu Lohar (Pallavi), Mysskin (Principal), Leon James (Music)",
                        "Ashwath Marimuthu", 155, "Comedy / Drama", "Tamil", "UA", 8.8,
                        LocalDate.of(2026, 2, 21),
                        "https://upload.wikimedia.org/wikipedia/en/0/0f/Dragon_2025_poster.jpg",
                        "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=1400&q=80",
                        "https://www.youtube.com/embed/Gca0IGBvzT4",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("Dune: Part Three",
                        "Paul Atreides faces the consequences of his galactic empire as Fremen prophecy and political intrigue collide on Arrakis.",
                        "Timothée Chalamet (Paul Atreides), Zendaya (Chani), Florence Pugh (Princess Irulan), Jason Momoa (Duncan Idaho), Hans Zimmer (Music)",
                        "Denis Villeneuve", 172, "Sci-Fi / Epic", "English", "UA", 9.3,
                        LocalDate.of(2026, 12, 18),
                        "https://upload.wikimedia.org/wikipedia/en/7/7b/Dune_Part_Three_poster.jpg",
                        "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=1400&q=80",
                        "https://www.youtube.com/embed/uJqaGLmZpGo",
                        MovieStatus.UPCOMING, true, false),

                createMovie("King",
                        "Shah Rukh Khan headlines Siddharth Anand's sleek underworld action thriller arriving this Christmas Eve.",
                        "Shah Rukh Khan (Lead), Suhana Khan (Lead), Deepika Padukone (Cast), Abhishek Bachchan (Antagonist), Anirudh Ravichander (Music)",
                        "Siddharth Anand", 160, "Action / Thriller", "Hindi", "UA", 9.0,
                        LocalDate.of(2026, 12, 24),
                        "https://upload.wikimedia.org/wikipedia/en/f/fd/King_%28Hindi_film%29.jpg",
                        "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1400&q=80",
                        "https://www.youtube.com/embed/Uu2QK9Z9X5E",
                        MovieStatus.UPCOMING, true, false),

                createMovie("Varanasi",
                        "S. S. Rajamouli's grand globe-trotting action-adventure epic set across ancient mysteries and modern frontiers.",
                        "Mahesh Babu (Lead), Priyanka Chopra (Lead), Prithviraj Sukumaran (Antagonist), M. M. Keeravani (Music)",
                        "S. S. Rajamouli", 180, "Action / Adventure", "Telugu", "UA", 9.5,
                        LocalDate.of(2027, 4, 14),
                        "https://upload.wikimedia.org/wikipedia/en/2/20/Varanasi_%282027_film%29_poster.jpg",
                        "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=1400&q=80",
                        "https://www.youtube.com/embed/jtW9E0cm5WQ",
                        MovieStatus.UPCOMING, true, false)
        ));

        // Optionally sync live Indian movies from TMDB if TMDB_API_KEY is configured
        indianMovieSyncService.syncLatestIndianMovies();

        // 10 Real Theatres Across India & the World with exact GPS coordinates
        Theatre blr = createTheatre("PVR IMAX Orion Mall", "Bengaluru, India",
                "Orion Mall, Brigade Gateway, Rajajinagar, Bengaluru, India", 13.0110, 77.5549);
        Theatre mum = createTheatre("Maison INOX Jio World Drive", "Mumbai, India",
                "Jio World Drive, Bandra Kurla Complex, Mumbai, India", 19.0544, 72.8515);
        Theatre del = createTheatre("PVR Director's Cut Select Citywalk", "Delhi NCR, India",
                "Select Citywalk, Saket District Centre, New Delhi, India", 28.5285, 77.2190);
        Theatre hyd = createTheatre("AMB Cinemas Gachibowli", "Hyderabad, India",
                "AMB Cinemas, Gachibowli - Miyapur Rd, Hyderabad, India", 17.4581, 78.3635);
        Theatre chn = createTheatre("Sathyam Cinemas Royapettah", "Chennai, India",
                "Royapettah High Road, Thousand Lights, Chennai, India", 13.0558, 80.2579);
        Theatre nyc = createTheatre("AMC Lincoln Square 13 IMAX", "New York, USA",
                "1998 Broadway, New York, NY 10023, USA", 40.7749, -73.9821);
        Theatre lax = createTheatre("TCL Chinese Theatre IMAX", "Los Angeles, USA",
                "6925 Hollywood Blvd, Hollywood, CA 90028, USA", 34.1020, -118.3409);
        Theatre lon = createTheatre("BFI IMAX Waterloo", "London, UK",
                "1 Charlie Chaplin Walk, South Bank, London SE1 8XR, UK", 51.5050, -0.1136);
        Theatre dxb = createTheatre("VOX Cinemas Mall of the Emirates", "Dubai, UAE",
                "Mall of the Emirates, Sheikh Zayed Rd, Dubai, UAE", 25.1181, 55.2006);
        Theatre tyo = createTheatre("TOHO Cinemas Shinjuku", "Tokyo, Japan",
                "1-19-1 Kabukicho, Shinjuku-ku, Tokyo 160-0021, Japan", 35.6956, 139.7020);

        List<Screen> screens = List.of(
                createScreen(blr, "IMAX 3D Laser - Audi 1", 8, 12, 16.0, 5.5, 1.3, 0.9, BigDecimal.valueOf(520), BigDecimal.valueOf(360), BigDecimal.valueOf(260), BigDecimal.valueOf(190)),
                createScreen(mum, "Luxe Gold 3D - Audi 1", 8, 12, 15.0, 5.5, 1.3, 0.9, BigDecimal.valueOf(550), BigDecimal.valueOf(390), BigDecimal.valueOf(280), BigDecimal.valueOf(210)),
                createScreen(del, "Director's Cut 3D - Audi 1", 7, 10, 14.0, 5.0, 1.25, 0.85, BigDecimal.valueOf(500), BigDecimal.valueOf(350), BigDecimal.valueOf(250), BigDecimal.valueOf(180)),
                createScreen(hyd, "Dolby Atmos Laser - Audi 1", 8, 12, 16.0, 5.5, 1.3, 0.9, BigDecimal.valueOf(450), BigDecimal.valueOf(320), BigDecimal.valueOf(230), BigDecimal.valueOf(160)),
                createScreen(chn, "RTHX 3D - Audi 1", 7, 10, 13.5, 5.0, 1.25, 0.85, BigDecimal.valueOf(400), BigDecimal.valueOf(290), BigDecimal.valueOf(210), BigDecimal.valueOf(150)),
                createScreen(nyc, "IMAX GT Laser - Screen 1", 9, 14, 18.0, 6.0, 1.35, 0.9, BigDecimal.valueOf(650), BigDecimal.valueOf(480), BigDecimal.valueOf(350), BigDecimal.valueOf(260)),
                createScreen(lax, "Chinese IMAX - Screen 1", 8, 12, 16.5, 5.5, 1.3, 0.9, BigDecimal.valueOf(620), BigDecimal.valueOf(450), BigDecimal.valueOf(320), BigDecimal.valueOf(240)),
                createScreen(lon, "BFI IMAX - Screen 1", 8, 12, 17.0, 5.8, 1.3, 0.9, BigDecimal.valueOf(600), BigDecimal.valueOf(440), BigDecimal.valueOf(310), BigDecimal.valueOf(230)),
                createScreen(dxb, "VOX MAX 3D - Screen 1", 8, 12, 15.5, 5.5, 1.3, 0.9, BigDecimal.valueOf(580), BigDecimal.valueOf(420), BigDecimal.valueOf(300), BigDecimal.valueOf(220)),
                createScreen(tyo, "TOHO IMAX 3D - Screen 1", 8, 12, 15.0, 5.5, 1.3, 0.9, BigDecimal.valueOf(540), BigDecimal.valueOf(390), BigDecimal.valueOf(280), BigDecimal.valueOf(200))
        );

        LocalDate today = LocalDate.now();
        LocalDate tomorrow = today.plusDays(1);
        LocalDate dayAfter = today.plusDays(2);

        // Schedule rich showtimes for all 14 NOW_SHOWING movies across global & Indian theatres
        for (int i = 0; i < 14; i++) {
            Movie m = movies.get(i);
            Screen s1 = screens.get(i % screens.size());
            Screen s2 = screens.get((i + 2) % screens.size());
            Screen s3 = screens.get((i + 5) % screens.size());

            createShow(m, s1, today, LocalTime.of(10 + (i % 3) * 3, 15), BigDecimal.ONE);
            createShow(m, s1, today, LocalTime.of(18 + (i % 2) * 2, 30), BigDecimal.valueOf(1.15));
            createShow(m, s2, today, LocalTime.of(14, 45), BigDecimal.ONE);
            createShow(m, s3, tomorrow, LocalTime.of(16, 0), BigDecimal.valueOf(1.10));
            createShow(m, s1, dayAfter, LocalTime.of(19, 15), BigDecimal.ONE);
        }
    }

    private Theatre createTheatre(String name, String city, String address, double lat, double lng) {
        Theatre t = new Theatre();
        t.setName(name);
        t.setCity(city);
        t.setAddress(address);
        t.setLatitude(lat);
        t.setLongitude(lng);
        t.setTotalScreens(1);
        return theatreRepository.save(t);
    }

    private Movie createMovie(String title, String desc, String cast, String director, int duration,
                              String genre, String lang, String cert, double rating, LocalDate release,
                              String poster, String backdrop, String trailer, MovieStatus status,
                              boolean trending, boolean featured) {
        Movie m = new Movie();
        m.setTitle(title);
        m.setDescription(desc);
        m.setCastMembers(cast);
        m.setDirector(director);
        m.setDurationMinutes(duration);
        m.setGenre(genre);
        m.setLanguage(lang);
        m.setCertification(cert);
        m.setRating(BigDecimal.valueOf(rating));
        m.setReleaseDate(release);
        m.setPosterUrl(poster);
        m.setBackdropUrl(backdrop);
        m.setTrailerUrl(trailer);
        m.setStatus(status);
        m.setTrending(trending);
        m.setFeatured(featured);
        return m;
    }

    private Screen createScreen(Theatre t, String name, int rows, int cols, double width, double dist,
                                double rowSp, double seatSp, BigDecimal vip, BigDecimal prem,
                                BigDecimal exec, BigDecimal std) {
        Screen s = new Screen();
        s.setTheatre(t);
        s.setName(name);
        s.setTotalRows(rows);
        s.setSeatsPerRow(cols);
        s.setScreenWidthMeters(width);
        s.setScreenDistanceMeters(dist);
        s.setRowSpacingMeters(rowSp);
        s.setSeatSpacingMeters(seatSp);
        s = screenRepository.save(s);
        adminService.generateSeatsForScreen(s, vip, prem, exec, std);
        return s;
    }

    private void createShow(Movie m, Screen s, LocalDate date, LocalTime start, BigDecimal multiplier) {
        Show show = new Show();
        show.setMovie(m);
        show.setScreen(s);
        show.setShowDate(date);
        show.setStartTime(start);
        show.setEndTime(start.plusMinutes(m.getDurationMinutes() + 15L));
        show.setPriceMultiplier(multiplier);
        show.setMaxSeatsPerBooking(6);
        show.setHoldDurationMinutes(5);
        show.setActive(true);
        showRepository.save(show);
    }
}
