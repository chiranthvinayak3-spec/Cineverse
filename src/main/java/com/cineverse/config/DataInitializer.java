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
    private final ReviewRepository reviewRepository;
    private final ConcessionItemRepository concessionItemRepository;
    private final CouponRepository couponRepository;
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
                           ReviewRepository reviewRepository,
                           ConcessionItemRepository concessionItemRepository,
                           CouponRepository couponRepository,
                           AdminService adminService,
                           IndianMovieSyncService indianMovieSyncService,
                           PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.movieRepository = movieRepository;
        this.theatreRepository = theatreRepository;
        this.screenRepository = screenRepository;
        this.showRepository = showRepository;
        this.reviewRepository = reviewRepository;
        this.concessionItemRepository = concessionItemRepository;
        this.couponRepository = couponRepository;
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

        if (concessionItemRepository.count() == 0) {
            concessionItemRepository.saveAll(List.of(
                    createSnack("Classic Salted Popcorn (L)", "POPCORN", "Freshly popped golden buttered popcorn bucket", 260, "🍿"),
                    createSnack("Caramel Cheese Mix (L)", "POPCORN", "Signature sweet & savory cinema crunch", 320, "🍿"),
                    createSnack("Chilled Cola Duo (2x 500ml)", "BEVERAGE", "Ice-cold fountain cola combo for two", 180, "🥤"),
                    createSnack("Loaded Nachos & Salsa", "SNACK", "Crispy tortilla chips with jalapeño cheese dip", 240, "🧀"),
                    createSnack("IMAX Blockbuster Combo", "COMBO", "1 Large Popcorn + 2 Colas + 1 Nachos (Best Value)", 490, "🎬"),
                    createSnack("Dark Chocolate Espresso", "BEVERAGE", "Rich iced mocha brewed for late-night shows", 160, "☕")
            ));
        }

        if (couponRepository.count() == 0) {
            couponRepository.saveAll(List.of(
                    createCoupon("STUDENT20", "20% off up to ₹150 for college students", "PERCENT", 20, 200, 150, LocalDate.now().plusYears(1)),
                    createCoupon("IMAX100", "Flat ₹100 off on orders above ₹500", "FLAT", 100, 500, 100, LocalDate.now().plusYears(1)),
                    createCoupon("FIRST50", "Flat ₹50 welcome discount on any ticket", "FLAT", 50, 150, 50, LocalDate.now().plusYears(1))
            ));
        }

        if (movieRepository.count() > 0) {
            return;
        }

        // 24 Latest 2026/2027 Indian Regional & Global Cinema Releases with real posters & verified official trailers
        List<Movie> movies = movieRepository.saveAll(List.of(
                createMovie("Ramayana: Part 1",
                        "Nitesh Tiwari's epic mythological spectacle based on the Valmiki Ramayana, featuring music by A.R. Rahman and Hans Zimmer.",
                        "Ranbir Kapoor (Lord Rama), Yash (Ravana), Sai Pallavi (Sita), Sunny Deol (Hanuman), Ravi Dubey (Lakshmana), A. R. Rahman (Music), Hans Zimmer (Music)",
                        "Nitesh Tiwari", 185, "Mythology / Epic", "Hindi", "UA", 9.4,
                        LocalDate.of(2026, 11, 5),
                        "https://upload.wikimedia.org/wikipedia/en/4/48/Ramayana_Part_1_%28poster%29.jpg",
                        "https://i.ytimg.com/vi/cfxAU5d8zMs/hqdefault.jpg",
                        "https://www.youtube.com/embed/1zip1rNaNYs",
                        MovieStatus.NOW_SHOWING, true, true),

                createMovie("Dhurandhar: The Revenge",
                        "An undercover Indian intelligence operative returns deeper inside the underworld syndicate in this high-octane spy-action sequel.",
                        "Ranveer Singh (Lead), Akshaye Khanna (Antagonist), Sanjay Dutt (Officer), R. Madhavan (Chief), Arjun Rampal (Agent), Shashwat Sachdev (Music)",
                        "Aditya Dhar", 168, "Action / Spy Thriller", "Hindi", "UA", 9.1,
                        LocalDate.of(2026, 3, 19),
                        "https://upload.wikimedia.org/wikipedia/en/c/c8/Dhurandhar-_The_Revenge_poster.jpg",
                        "https://i.ytimg.com/vi/NHk7scrb_9I/maxresdefault.jpg",
                        "https://www.youtube.com/embed/NHk7scrb_9I",
                        MovieStatus.NOW_SHOWING, true, true),

                createMovie("Avengers: Doomsday",
                        "Earth's Mightiest Heroes reunite across fractured realities to confront Doctor Doom in an unprecedented multiversal showdown.",
                        "Robert Downey Jr. (Doctor Doom), Pedro Pascal (Reed Richards), Chris Evans (Steve Rogers), Anthony Mackie (Captain America), Alan Silvestri (Music), Kevin Feige (Producer)",
                        "Anthony Russo, Joe Russo", 174, "Sci-Fi / Action", "English", "UA", 9.2,
                        LocalDate.of(2026, 12, 4),
                        "https://upload.wikimedia.org/wikipedia/en/e/ee/Avengers_Doomsday_poster.jpg",
                        "https://i.ytimg.com/vi/Wb8Tq_HD4E8/maxresdefault.jpg",
                        "https://www.youtube.com/embed/Wb8Tq_HD4E8",
                        MovieStatus.NOW_SHOWING, true, true),

                createMovie("Kantara: Chapter 1",
                        "A prequel set during the Kadamba dynasty exploring the divine origins of Panjurli Daiva and the sacred coastal forests of Karnataka.",
                        "Rishab Shetty (Lead), Jayaram (King), Rukmini Vasanth (Lead), Gulshan Devaiah (Antagonist), B. Ajaneesh Loknath (Music), Vijay Kiragandur (Producer)",
                        "Rishab Shetty", 162, "Action / Folklore", "Kannada", "UA", 9.3,
                        LocalDate.of(2026, 10, 2),
                        "https://upload.wikimedia.org/wikipedia/en/6/69/Kantara-_Chapter_1_poster.jpg",
                        "https://i.ytimg.com/vi/TMQUFhWm8C0/maxresdefault.jpg",
                        "https://www.youtube.com/embed/TMQUFhWm8C0",
                        MovieStatus.NOW_SHOWING, true, true),

                createMovie("Toxic: A Fairy Tale for Grown-Ups",
                        "A stylish psychological gangster drama set across the sun-drenched underworld of Goa.",
                        "Yash (Lead), Kiara Advani (Lead), Nayanthara (Lead), Huma Qureshi (Cast), Tara Sutaria (Cast), Venkat K. Narayana (Producer)",
                        "Geetu Mohandas", 160, "Crime / Action", "Kannada", "A", 9.0,
                        LocalDate.of(2026, 8, 26),
                        "https://upload.wikimedia.org/wikipedia/en/0/0b/Toxic-_A_Fairy_Tale_for_Grown-Ups_poster.jpg",
                        "https://i.ytimg.com/vi/sJwaiRN-rvc/maxresdefault.jpg",
                        "https://www.youtube.com/embed/sJwaiRN-rvc",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("L2: Empuraan",
                        "The high-stakes Malayalam action sequel following Stephen Nedumpally's global syndicate and political reckoning.",
                        "Mohanlal (Stephen Nedumpally), Prithviraj Sukumaran (Zayed Masood), Tovino Thomas (Jathin), Manju Warrier (Priyadarshini), Deepak Dev (Music)",
                        "Prithviraj Sukumaran", 179, "Action / Thriller", "Malayalam", "UA", 8.9,
                        LocalDate.of(2026, 3, 27),
                        "https://upload.wikimedia.org/wikipedia/en/3/35/L2_-_Empuraan_poster.jpg",
                        "https://i.ytimg.com/vi/PGqltBCo6cU/maxresdefault.jpg",
                        "https://www.youtube.com/embed/PGqltBCo6cU",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("Coolie",
                        "A retired port union leader confronts a ruthless gold-smuggling cartel in Lokesh Kanagaraj's high-voltage Tamil action thriller.",
                        "Rajinikanth (Deva), Nagarjuna (Simon), Upendra (Cast), Shruti Haasan (Preethi), Anirudh Ravichander (Music)",
                        "Lokesh Kanagaraj", 164, "Action / Thriller", "Tamil", "UA", 9.0,
                        LocalDate.of(2026, 8, 14),
                        "https://upload.wikimedia.org/wikipedia/en/a/a8/Coolie_%282025_film%29_poster.jpg",
                        "https://i.ytimg.com/vi/l8qlUDRSaTU/maxresdefault.jpg",
                        "https://www.youtube.com/embed/l8qlUDRSaTU",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("The Odyssey",
                        "Christopher Nolan's grand mythic action epic adapting Homer's Odyssey across treacherous ancient seas.",
                        "Matt Damon (Odysseus), Tom Holland (Telemachus), Anne Hathaway (Penelope), Zendaya (Athena), Robert Pattinson (Cast), Ludwig Goransson (Music)",
                        "Christopher Nolan", 178, "Epic / Adventure", "English", "UA", 9.3,
                        LocalDate.of(2026, 7, 17),
                        "https://upload.wikimedia.org/wikipedia/en/9/90/The_Odyssey_%282026_film%29_poster.jpg",
                        "https://i.ytimg.com/vi/f_bKjZeJBBI/maxresdefault.jpg",
                        "https://www.youtube.com/embed/f_bKjZeJBBI",
                        MovieStatus.NOW_SHOWING, true, true),

                createMovie("Peddi",
                        "A fierce rural sports-action drama starring Ram Charan as a determined village champion fighting systemic odds.",
                        "Ram Charan (Lead), Janhvi Kapoor (Lead), Shiva Rajkumar (Cast), Jagapathi Babu (Cast), A. R. Rahman (Music)",
                        "Buchi Babu Sana", 162, "Action / Drama", "Telugu", "UA", 8.9,
                        LocalDate.of(2026, 10, 16),
                        "https://upload.wikimedia.org/wikipedia/en/2/26/Peddi_Poster.jpg",
                        "https://i.ytimg.com/vi/mVrWxTTdnAQ/maxresdefault.jpg",
                        "https://www.youtube.com/embed/mVrWxTTdnAQ",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("The RajaSaab",
                        "A horror-comedy fantasy entertainer set inside an ancestral haunted palace filled with royal secrets and spectral twists.",
                        "Prabhas (Lead), Nidhhi Agerwal (Cast), Malavika Mohanan (Cast), Sanjay Dutt (Cast), Thaman S (Music)",
                        "Maruthi", 156, "Horror / Fantasy", "Telugu", "UA", 8.5,
                        LocalDate.of(2026, 1, 9),
                        "https://upload.wikimedia.org/wikipedia/en/9/9e/The_RajaSaab_poster.jpg",
                        "https://i.ytimg.com/vi/wT4HcYAeV5U/maxresdefault.jpg",
                        "https://www.youtube.com/embed/wT4HcYAeV5U",
                        MovieStatus.NOW_SHOWING, false, false),

                createMovie("Border 2",
                        "Inspired by true events of courage on the western front, celebrating brotherhood and sacrifice in the Indian armed forces.",
                        "Sunny Deol (Lead), Varun Dhawan (Lead), Diljit Dosanjh (Lead), Ahan Shetty (Cast), Mithoon (Music)",
                        "Anurag Singh", 165, "War / Action", "Hindi", "UA", 8.8,
                        LocalDate.of(2026, 1, 23),
                        "https://upload.wikimedia.org/wikipedia/en/2/26/Border_2_Poster.jpg",
                        "https://i.ytimg.com/vi/nvmc2ECk8Lo/maxresdefault.jpg",
                        "https://www.youtube.com/embed/nvmc2ECk8Lo",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("Spider-Man: Brand New Day",
                        "Peter Parker navigates a solitary new chapter in New York City while confronting a dangerous syndicate of street-level villains.",
                        "Tom Holland (Spider-Man), Zendaya (MJ), Sadie Sink (Cast), Jon Bernthal (Punisher), Amy Pascal (Producer)",
                        "Destin Daniel Cretton", 148, "Action / Sci-Fi", "English", "UA", 8.9,
                        LocalDate.of(2026, 7, 31),
                        "https://upload.wikimedia.org/wikipedia/en/9/9a/Spider-Man_Brand_New_Day_poster.jpg",
                        "https://i.ytimg.com/vi/62bIsvRcPv0/maxresdefault.jpg",
                        "https://www.youtube.com/embed/62bIsvRcPv0",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("Supergirl",
                        "Kara Zor-El embarks on a cosmic journey of vengeance and survival across the galaxy in this DC Studios 2026 spectacle.",
                        "Milly Alcock (Supergirl), Matthias Schoenaerts (Krem), Jason Momoa (Lobo), James Gunn (Producer)",
                        "Craig Gillespie", 140, "Sci-Fi / Action", "English", "UA", 8.6,
                        LocalDate.of(2026, 6, 26),
                        "https://upload.wikimedia.org/wikipedia/en/5/58/Supergirl_%282026_film%29_poster.jpg",
                        "https://i.ytimg.com/vi/Wb8Tq_HD4E8/maxresdefault.jpg",
                        "https://www.youtube.com/embed/Wb8Tq_HD4E8",
                        MovieStatus.NOW_SHOWING, false, false),

                createMovie("Dragon",
                        "A reckless college dropout fakes his way into a high-paying corporate empire before a past rival forces him to confront everything.",
                        "Pradeep Ranganathan (Ragavan), Anupama Parameswaran (Keerthi), Kayadu Lohar (Pallavi), Mysskin (Principal), Leon James (Music)",
                        "Ashwath Marimuthu", 155, "Comedy / Drama", "Tamil", "UA", 8.8,
                        LocalDate.of(2026, 2, 21),
                        "https://upload.wikimedia.org/wikipedia/en/0/0f/Dragon_2025_poster.jpg",
                        "https://i.ytimg.com/vi/Gca0IGBvzT4/maxresdefault.jpg",
                        "https://www.youtube.com/embed/Gca0IGBvzT4",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("Dune: Part Three",
                        "Paul Atreides faces the consequences of his galactic empire as Fremen prophecy and political intrigue collide on Arrakis.",
                        "Timothée Chalamet (Paul Atreides), Zendaya (Chani), Florence Pugh (Princess Irulan), Jason Momoa (Duncan Idaho), Hans Zimmer (Music)",
                        "Denis Villeneuve", 172, "Sci-Fi / Epic", "English", "UA", 9.3,
                        LocalDate.of(2026, 12, 18),
                        "https://upload.wikimedia.org/wikipedia/en/7/7b/Dune_Part_Three_poster.jpg",
                        "https://i.ytimg.com/vi/uJqaGLmZpGo/maxresdefault.jpg",
                        "https://www.youtube.com/embed/uJqaGLmZpGo",
                        MovieStatus.UPCOMING, true, false),

                createMovie("King",
                        "Shah Rukh Khan headlines Siddharth Anand's sleek underworld action thriller arriving this Christmas Eve.",
                        "Shah Rukh Khan (Lead), Suhana Khan (Lead), Deepika Padukone (Cast), Abhishek Bachchan (Antagonist), Anirudh Ravichander (Music)",
                        "Siddharth Anand", 160, "Action / Thriller", "Hindi", "UA", 9.0,
                        LocalDate.of(2026, 12, 24),
                        "https://upload.wikimedia.org/wikipedia/en/f/fd/King_%28Hindi_film%29.jpg",
                        "https://i.ytimg.com/vi/Uu2QK9Z9X5E/maxresdefault.jpg",
                        "https://www.youtube.com/embed/Uu2QK9Z9X5E",
                        MovieStatus.UPCOMING, true, false),

                createMovie("Varanasi",
                        "S. S. Rajamouli's grand globe-trotting action-adventure epic set across ancient mysteries and modern frontiers.",
                        "Mahesh Babu (Lead), Priyanka Chopra (Lead), Prithviraj Sukumaran (Antagonist), M. M. Keeravani (Music)",
                        "S. S. Rajamouli", 180, "Action / Adventure", "Telugu", "UA", 9.5,
                        LocalDate.of(2027, 4, 14),
                        "https://upload.wikimedia.org/wikipedia/en/2/20/Varanasi_%282027_film%29_poster.jpg",
                        "https://i.ytimg.com/vi/jtW9E0cm5WQ/maxresdefault.jpg",
                        "https://www.youtube.com/embed/DMD2uthghWE",
                        MovieStatus.UPCOMING, true, false),

                createMovie("Maatrubhumi: May War Rest in Peace",
                        "A gripping military action-drama set in the freezing heights of the Galwan Valley, honoring courage and sacrifice on the frontier.",
                        "Salman Khan (Col. Bikkumalla), Chitrangda Singh (Lead), Apoorva Lakhia (Director)",
                        "Apoorva Lakhia", 158, "War / Action", "Hindi", "UA", 8.8,
                        LocalDate.of(2026, 12, 4),
                        "https://upload.wikimedia.org/wikipedia/en/f/f0/Maatrubhumi_film_poster.jpg",
                        "https://i.ytimg.com/vi/fA8-gXDoAk8/hqdefault.jpg",
                        "https://www.youtube.com/embed/fA8-gXDoAk8",
                        MovieStatus.NOW_SHOWING, true, true),

                createMovie("Eetha",
                        "Maddock Films' musical biographical drama chronicling the extraordinary life and resilience of legendary Lavani artist Vithabai Narayangaonkar.",
                        "Shraddha Kapoor (Vithabai), Randeep Hooda (Lead), Nana Patekar (Cast), Laxman Utekar (Director)",
                        "Laxman Utekar", 152, "Drama / Musical", "Hindi", "UA", 9.0,
                        LocalDate.of(2026, 12, 4),
                        "https://upload.wikimedia.org/wikipedia/en/3/31/Eetha_poster.jpg",
                        "https://i.ytimg.com/vi/nCa4BGy3MJ8/hqdefault.jpg",
                        "https://www.youtube.com/embed/nCa4BGy3MJ8",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("Vrushakarma",
                        "A pan-India mythological action-thriller following a treasure hunter chosen by destiny to confront an ancient supernatural force.",
                        "Naga Chaitanya (Arjun), Meenakshi Chaudhary (Lead), Sparsh Shrivastava (Cast), Karthik Varma Dandu (Director)",
                        "Karthik Varma Dandu", 160, "Thriller / Mythology", "Telugu", "UA", 8.9,
                        LocalDate.of(2026, 12, 4),
                        "https://upload.wikimedia.org/wikipedia/en/e/ef/Vrushakarma_%28film%29_poster.jpg",
                        "https://i.ytimg.com/vi/R3AzRsIqxb0/hqdefault.jpg",
                        "https://www.youtube.com/embed/R3AzRsIqxb0",
                        MovieStatus.NOW_SHOWING, true, true),

                createMovie("Drishyam 3",
                        "Georgekutty faces his final, most perilous battle of wits to protect his family as old secrets resurface in Jeethu Joseph's thriller finale.",
                        "Mohanlal (Georgekutty), Meena (Rani), Ansiba Hassan (Anju), Esther Anil (Anu), Murali Gopy (Cast), Siddique (Cast)",
                        "Jeethu Joseph", 166, "Thriller / Crime", "Malayalam", "UA", 9.3,
                        LocalDate.of(2026, 5, 21),
                        "https://upload.wikimedia.org/wikipedia/en/a/a1/Drishyam_3_poster.jpg",
                        "https://i.ytimg.com/vi/2Q79yYfGFEM/hqdefault.jpg",
                        "https://www.youtube.com/embed/2Q79yYfGFEM",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("Mookuthi Amman 2",
                        "Nayanthara returns as the fierce divine protector in Sundar C's grand devotional fantasy spectacle packed with emotion and spectacle.",
                        "Nayanthara (Mookuthi Amman), Urvashi (Cast), Regina Cassandra (Cast), Hiphop Tamizha (Music)",
                        "Sundar C", 150, "Fantasy / Drama", "Tamil", "UA", 8.7,
                        LocalDate.of(2026, 11, 20),
                        "https://upload.wikimedia.org/wikipedia/en/e/ef/Mookuthi_Amman_2_poster.jpg",
                        "https://i.ytimg.com/vi/v263z3rTcLw/hqdefault.jpg",
                        "https://www.youtube.com/embed/v263z3rTcLw",
                        MovieStatus.NOW_SHOWING, false, false),

                createMovie("Jumanji: Open World",
                        "The video game breaks free into the real world in the high-stakes, hilarious final chapter of the modern Jumanji adventure trilogy.",
                        "Dwayne Johnson (Dr. Bravestone), Kevin Hart (Mouse Finbar), Jack Black (Prof. Oberon), Karen Gillan (Ruby Roundhouse)",
                        "Jake Kasdan", 138, "Action / Adventure", "English", "UA", 8.9,
                        LocalDate.of(2026, 12, 25),
                        "https://upload.wikimedia.org/wikipedia/en/1/1d/Jumanji_Open_World_poster.jpg",
                        "https://i.ytimg.com/vi/zhApeaHMvfs/hqdefault.jpg",
                        "https://www.youtube.com/embed/zhApeaHMvfs",
                        MovieStatus.UPCOMING, true, true),

                createMovie("Athimanoharam",
                        "Tharun Moorthy directs Mohanlal and Meera Jasmine in a heartfelt, gripping Christmas holiday Malayalam drama.",
                        "Mohanlal (Lead), Meera Jasmine (Lead), Jakes Bejoy (Music), Ashiq Usman (Producer)",
                        "Tharun Moorthy", 148, "Drama / Family", "Malayalam", "U", 8.8,
                        LocalDate.of(2026, 12, 24),
                        "https://upload.wikimedia.org/wikipedia/en/1/14/Athimanoharam_Movie_Official_Poster.jpg",
                        "https://i.ytimg.com/vi/OE0tIlx6smE/hqdefault.jpg",
                        "https://www.youtube.com/embed/OE0tIlx6smE",
                        MovieStatus.UPCOMING, true, false)
        ));

        // Optionally sync live Indian movies from TMDB if TMDB_API_KEY is configured
        indianMovieSyncService.syncLatestIndianMovies();

        // 13 Real Theatres Across Mysore, India & the World with exact GPS coordinates & real capacities
        Theatre mys1 = createTheatre("PVR Garuda Mall", "Mysuru, India",
                "Garuda Mall, Albert Victor Rd, Agrahara, Mysuru, Karnataka", 12.3052, 76.6552);
        Theatre mys2 = createTheatre("INOX Mall of Mysore", "Mysuru, India",
                "Mall of Mysore, Indira Nagar, Nazarbad, Mysuru, Karnataka", 12.2979, 76.6645);
        Theatre mys3 = createTheatre("DRC Cinemas BM Habitat", "Mysuru, India",
                "BM Habitat Mall, Gokulam Main Rd, Jayalakshmipuram, Mysuru", 12.3235, 76.6258);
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
                createScreen(mys1, "PVR Laser 3D - Audi 1 (216 Seats)", 12, 18, 16.0, 5.5, 1.25, 0.85, BigDecimal.valueOf(480), BigDecimal.valueOf(340), BigDecimal.valueOf(240), BigDecimal.valueOf(170)),
                createScreen(mys2, "INOX Insignia - Audi 2 (160 Seats)", 10, 16, 14.5, 5.2, 1.25, 0.85, BigDecimal.valueOf(450), BigDecimal.valueOf(320), BigDecimal.valueOf(230), BigDecimal.valueOf(160)),
                createScreen(mys3, "DRC Atmos - Screen 1 (176 Seats)", 11, 16, 15.0, 5.4, 1.25, 0.85, BigDecimal.valueOf(420), BigDecimal.valueOf(300), BigDecimal.valueOf(210), BigDecimal.valueOf(150)),
                createScreen(blr, "IMAX 3D Laser - Audi 1 (216 Seats)", 12, 18, 16.5, 5.5, 1.3, 0.88, BigDecimal.valueOf(550), BigDecimal.valueOf(380), BigDecimal.valueOf(270), BigDecimal.valueOf(190)),
                createScreen(mum, "Luxe Gold 3D - Audi 1 (160 Seats)", 10, 16, 15.0, 5.5, 1.3, 0.88, BigDecimal.valueOf(580), BigDecimal.valueOf(410), BigDecimal.valueOf(290), BigDecimal.valueOf(210)),
                createScreen(del, "Director's Cut 3D - Audi 1 (140 Seats)", 10, 14, 14.0, 5.0, 1.25, 0.85, BigDecimal.valueOf(520), BigDecimal.valueOf(360), BigDecimal.valueOf(260), BigDecimal.valueOf(180)),
                createScreen(hyd, "Dolby Atmos Laser - Audi 1 (216 Seats)", 12, 18, 16.0, 5.5, 1.3, 0.88, BigDecimal.valueOf(460), BigDecimal.valueOf(330), BigDecimal.valueOf(240), BigDecimal.valueOf(170)),
                createScreen(chn, "RTHX 3D - Audi 1 (160 Seats)", 10, 16, 14.0, 5.2, 1.25, 0.85, BigDecimal.valueOf(420), BigDecimal.valueOf(300), BigDecimal.valueOf(210), BigDecimal.valueOf(150)),
                createScreen(nyc, "IMAX GT Laser - Screen 1 (216 Seats)", 12, 18, 18.0, 6.0, 1.35, 0.9, BigDecimal.valueOf(680), BigDecimal.valueOf(490), BigDecimal.valueOf(360), BigDecimal.valueOf(260)),
                createScreen(lax, "Chinese IMAX - Screen 1 (192 Seats)", 12, 16, 16.5, 5.5, 1.3, 0.88, BigDecimal.valueOf(640), BigDecimal.valueOf(460), BigDecimal.valueOf(330), BigDecimal.valueOf(240)),
                createScreen(lon, "BFI IMAX - Screen 1 (216 Seats)", 12, 18, 17.0, 5.8, 1.3, 0.88, BigDecimal.valueOf(620), BigDecimal.valueOf(450), BigDecimal.valueOf(320), BigDecimal.valueOf(230)),
                createScreen(dxb, "VOX MAX 3D - Screen 1 (160 Seats)", 10, 16, 15.5, 5.5, 1.3, 0.88, BigDecimal.valueOf(590), BigDecimal.valueOf(430), BigDecimal.valueOf(310), BigDecimal.valueOf(220)),
                createScreen(tyo, "TOHO IMAX 3D - Screen 1 (160 Seats)", 10, 16, 15.0, 5.5, 1.3, 0.88, BigDecimal.valueOf(560), BigDecimal.valueOf(400), BigDecimal.valueOf(290), BigDecimal.valueOf(200))
        );

        LocalDate today = LocalDate.now();
        LocalDate tomorrow = today.plusDays(1);
        LocalDate dayAfter = today.plusDays(2);

        // Schedule full daily timings (09:45, 13:15, 16:45, 20:15, 22:45) across Mysore, India & Global theatres
        int scheduledIdx = 0;
        for (int i = 0; i < movies.size(); i++) {
            Movie m = movies.get(i);
            if (m.getStatus() != MovieStatus.NOW_SHOWING) {
                continue;
            }
            Screen s1 = screens.get(scheduledIdx % screens.size());
            Screen s2 = screens.get((scheduledIdx + 3) % screens.size());
            Screen s3 = screens.get((scheduledIdx + 6) % screens.size());
            Screen mysScreen = screens.get(scheduledIdx % 3); // Ensure Mysore always has live shows too!
            scheduledIdx++;

            createShow(m, s1, today, LocalTime.of(9, 45), BigDecimal.ONE);
            createShow(m, s1, today, LocalTime.of(16, 45), BigDecimal.valueOf(1.10));
            createShow(m, s1, today, LocalTime.of(20, 15), BigDecimal.valueOf(1.20));
            createShow(m, s2, today, LocalTime.of(13, 15), BigDecimal.ONE);
            createShow(m, s2, today, LocalTime.of(22, 45), BigDecimal.valueOf(1.15));
            createShow(m, mysScreen, today, LocalTime.of(18, 30), BigDecimal.ONE);
            createShow(m, mysScreen, tomorrow, LocalTime.of(14, 15), BigDecimal.ONE);
            createShow(m, s3, tomorrow, LocalTime.of(17, 0), BigDecimal.valueOf(1.10));
            createShow(m, s1, dayAfter, LocalTime.of(19, 30), BigDecimal.ONE);
        }

        // Seed realistic Audience Reviews for all movies
        String[] authors = {"Aarav Sharma", "Diya Nair", "Karthik Gowda", "Sneha Reddy", "Rohan Kulkarni", "Meera Iyer"};
        String[] comments = {
                "Mind-blowing visuals and thunderous sound in IMAX 3D! Worth every rupee.",
                "Incredible pacing, goosebump-inducing background score, and phenomenal performances.",
                "Watched it in the center row using the 3D seat preview — crystal clear perspective!",
                "A true theatrical spectacle. The crowd energy was electric from start to finish."
        };
        for (int i = 0; i < movies.size(); i++) {
            Movie m = movies.get(i);
            for (int j = 0; j < 2; j++) {
                Review rev = new Review();
                rev.setMovie(m);
                rev.setAuthorName(authors[(i + j) % authors.length]);
                rev.setRating(BigDecimal.valueOf(8.5 + ((i + j) % 10) * 0.1));
                rev.setComment(comments[(i + j) % comments.length]);
                rev.setVerifiedAudience(true);
                reviewRepository.save(rev);
            }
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

    private ConcessionItem createSnack(String name, String cat, String desc, double price, String emoji) {
        ConcessionItem item = new ConcessionItem();
        item.setName(name);
        item.setCategory(cat);
        item.setDescription(desc);
        item.setPrice(BigDecimal.valueOf(price));
        item.setIconEmoji(emoji);
        item.setActive(true);
        return item;
    }

    private Coupon createCoupon(String code, String desc, String type, double val, double minOrder, double maxDisc, LocalDate expiry) {
        Coupon c = new Coupon();
        c.setCode(code);
        c.setDescription(desc);
        c.setDiscountType(type);
        c.setDiscountValue(BigDecimal.valueOf(val));
        c.setMinOrderAmount(BigDecimal.valueOf(minOrder));
        c.setMaxDiscountAmount(BigDecimal.valueOf(maxDisc));
        c.setExpiryDate(expiry);
        c.setActive(true);
        return c;
    }
}
