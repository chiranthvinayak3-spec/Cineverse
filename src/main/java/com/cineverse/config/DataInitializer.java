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
    private final MoviePollVoteRepository moviePollVoteRepository;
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
                           MoviePollVoteRepository moviePollVoteRepository,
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
        this.moviePollVoteRepository = moviePollVoteRepository;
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
                    createSnack("Classic Salted Popcorn (L)", "POPCORN", "Freshly popped golden buttered cinema bucket", 260, "🍿",
                            "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d6/Popcorn_-_Studio_-_2011.jpg/330px-Popcorn_-_Studio_-_2011.jpg"),
                    createSnack("Flame-Grilled Whopper Burger", "SNACK", "Burger King-style flame-grilled double cheeseburger", 290, "🍔",
                            "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Cheeseburger.jpg/330px-Cheeseburger.jpg"),
                    createSnack("Crispy Golden Fries (L)", "SNACK", "Hot salted thick-cut French fries with cheese dip", 170, "🍟",
                            "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/French_Fries.JPG/330px-French_Fries.JPG"),
                    createSnack("Loaded Nachos & Salsa", "SNACK", "Crispy tortilla chips with jalapeño cheese sauce", 240, "🧀",
                            "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/87/Nachos-cheese.jpg/330px-Nachos-cheese.jpg"),
                    createSnack("Chilled Cola Duo (2x 500ml)", "BEVERAGE", "Ice-cold fountain cola combo for two", 180, "🥤",
                            "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/23/Glass_of_Cola.jpg/330px-Glass_of_Cola.jpg"),
                    createSnack("Iced Mocha Espresso", "BEVERAGE", "Rich chilled espresso brewed for late-night IMAX", 160, "☕",
                            "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ac/Affogato_al_Caffe.jpg/330px-Affogato_al_Caffe.jpg")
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

        // Current Dec 2026 Theatrical Releases (all active worldwide runs) + Upcoming (Trailers Only)
        // Old 2025 / ended early-2026 runs removed.
        List<Movie> movies = movieRepository.saveAll(List.of(
                // === NOW SHOWING (DEC 2026 WORLDWIDE & REGIONAL) ===
                createMovie("Avengers: Doomsday",
                        "Earth's Mightiest Heroes, Fantastic Four & X-Men unite across fractured realities to confront Doctor Doom in the biggest theatrical event of 2026.",
                        "Robert Downey Jr. (Doctor Doom), Pedro Pascal (Reed Richards), Chris Evans (Steve Rogers), Anthony Mackie (Captain America), Alan Silvestri (Music), Kevin Feige (Producer)",
                        "Anthony Russo, Joe Russo", 174, "Sci-Fi / Action", "English", "UA", 9.3,
                        LocalDate.of(2026, 12, 17),
                        "https://upload.wikimedia.org/wikipedia/en/e/ee/Avengers_Doomsday_poster.jpg",
                        "https://i.ytimg.com/vi/Wb8Tq_HD4E8/maxresdefault.jpg",
                        "https://www.youtube.com/embed/Wb8Tq_HD4E8",
                        MovieStatus.NOW_SHOWING, true, true),

                createMovie("Dune: Part Three",
                        "Paul Atreides faces the consequences of his galactic empire as Fremen prophecy and political intrigue collide on Arrakis in IMAX 1.43:1.",
                        "Timothée Chalamet (Paul Atreides), Zendaya (Chani), Florence Pugh (Princess Irulan), Jason Momoa (Duncan Idaho), Hans Zimmer (Music)",
                        "Denis Villeneuve", 172, "Sci-Fi / Epic", "English", "UA", 9.4,
                        LocalDate.of(2026, 12, 18),
                        "https://upload.wikimedia.org/wikipedia/en/7/7b/Dune_Part_Three_poster.jpg",
                        "https://i.ytimg.com/vi/uJqaGLmZpGo/maxresdefault.jpg",
                        "https://www.youtube.com/embed/uJqaGLmZpGo",
                        MovieStatus.NOW_SHOWING, true, true),

                createMovie("Ramayana: Part 1",
                        "Nitesh Tiwari's epic mythological spectacle based on the Valmiki Ramayana, featuring music by A.R. Rahman and Hans Zimmer.",
                        "Ranbir Kapoor (Lord Rama), Yash (Ravana), Sai Pallavi (Sita), Sunny Deol (Hanuman), Ravi Dubey (Lakshmana), A. R. Rahman (Music), Hans Zimmer (Music)",
                        "Nitesh Tiwari", 185, "Mythology / Epic", "Hindi", "UA", 9.4,
                        LocalDate.of(2026, 11, 5),
                        "https://upload.wikimedia.org/wikipedia/en/4/48/Ramayana_Part_1_%28poster%29.jpg",
                        "https://i.ytimg.com/vi/cfxAU5d8zMs/hqdefault.jpg",
                        "https://www.youtube.com/embed/1zip1rNaNYs",
                        MovieStatus.NOW_SHOWING, true, true),

                createMovie("Maatrubhumi: May War Rest in Peace",
                        "A gripping military action-drama set in the freezing heights of the Galwan Valley, honoring courage and sacrifice on the frontier.",
                        "Salman Khan (Col. Bikkumalla), Chitrangda Singh (Lead), Abhilash Chaudhary (Cast), Ankur Bhatia (Cast), Pritam (Music), Salma Khan (Producer)",
                        "Apoorva Lakhia", 158, "War / Action", "Hindi", "UA", 8.8,
                        LocalDate.of(2026, 12, 4),
                        "https://upload.wikimedia.org/wikipedia/en/f/f0/Maatrubhumi_film_poster.jpg",
                        "https://i.ytimg.com/vi/fA8-gXDoAk8/hqdefault.jpg",
                        "https://www.youtube.com/embed/fA8-gXDoAk8",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("Eetha",
                        "Maddock Films' musical biographical drama chronicling the extraordinary life and resilience of legendary Lavani artist Vithabai Narayangaonkar.",
                        "Shraddha Kapoor (Vithabai), Randeep Hooda (Lead), Nana Patekar (Cast), Mohd. Zeeshan Ayyub (Cast), Ajay-Atul (Music), Dinesh Vijan (Producer)",
                        "Laxman Utekar", 152, "Drama / Musical", "Hindi", "UA", 9.0,
                        LocalDate.of(2026, 12, 4),
                        "https://upload.wikimedia.org/wikipedia/en/3/31/Eetha_poster.jpg",
                        "https://i.ytimg.com/vi/nCa4BGy3MJ8/hqdefault.jpg",
                        "https://www.youtube.com/embed/nCa4BGy3MJ8",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("Vrushakarma",
                        "A pan-India mythological action-thriller following a treasure hunter chosen by destiny to confront an ancient supernatural force.",
                        "Naga Chaitanya (Arjun), Meenakshi Chaudhary (Lead), Sparsh Shrivastava (Cast), Jaya Prakash (Cast), B. Ajaneesh Loknath (Music), B. V. S. N. Prasad (Producer), Sukumar (Writer)",
                        "Karthik Varma Dandu", 160, "Thriller / Mythology", "Telugu", "UA", 8.9,
                        LocalDate.of(2026, 12, 4),
                        "https://upload.wikimedia.org/wikipedia/en/e/ef/Vrushakarma_%28film%29_poster.jpg",
                        "https://i.ytimg.com/vi/R3AzRsIqxb0/hqdefault.jpg",
                        "https://www.youtube.com/embed/R3AzRsIqxb0",
                        MovieStatus.NOW_SHOWING, true, true),

                createMovie("Kantara: Chapter 1",
                        "A prequel set during the Kadamba dynasty exploring the divine origins of Panjurli Daiva and the sacred coastal forests of Karnataka.",
                        "Rishab Shetty (Lead), Jayaram (King), Rukmini Vasanth (Lead), Gulshan Devaiah (Antagonist), B. Ajaneesh Loknath (Music), Vijay Kiragandur (Producer)",
                        "Rishab Shetty", 162, "Action / Folklore", "Kannada", "UA", 9.3,
                        LocalDate.of(2026, 10, 2),
                        "https://upload.wikimedia.org/wikipedia/en/6/69/Kantara-_Chapter_1_poster.jpg",
                        "https://i.ytimg.com/vi/TMQUFhWm8C0/maxresdefault.jpg",
                        "https://www.youtube.com/embed/TMQUFhWm8C0",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("Peddi",
                        "A fierce rural sports-action drama starring Ram Charan as a determined village champion fighting systemic odds.",
                        "Ram Charan (Lead), Janhvi Kapoor (Lead), Shiva Rajkumar (Cast), Jagapathi Babu (Cast), A. R. Rahman (Music)",
                        "Buchi Babu Sana", 162, "Action / Drama", "Telugu", "UA", 8.9,
                        LocalDate.of(2026, 10, 16),
                        "https://upload.wikimedia.org/wikipedia/en/2/26/Peddi_Poster.jpg",
                        "https://i.ytimg.com/vi/mVrWxTTdnAQ/maxresdefault.jpg",
                        "https://www.youtube.com/embed/mVrWxTTdnAQ",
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

                createMovie("Drishyam 3",
                        "Georgekutty faces his final, most perilous battle of wits to protect his family as old secrets resurface in Jeethu Joseph's thriller finale.",
                        "Mohanlal (Georgekutty), Meena (Rani), Ansiba Hassan (Anju), Esther Anil (Anu), Murali Gopy (Cast), Siddique (Cast)",
                        "Jeethu Joseph", 166, "Thriller / Crime", "Malayalam", "UA", 9.3,
                        LocalDate.of(2026, 11, 1),
                        "https://upload.wikimedia.org/wikipedia/en/a/a1/Drishyam_3_poster.jpg",
                        "https://i.ytimg.com/vi/2Q79yYfGFEM/hqdefault.jpg",
                        "https://www.youtube.com/embed/2Q79yYfGFEM",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("The Hunger Games: Sunrise on the Reaping",
                        "Return to Panem 24 years before Katniss Everdeen for the harrowing 50th Hunger Games — the Second Quarter Quell.",
                        "Joseph Zada (Haymitch), Jesse Plemons (Plutarch), Ralph Fiennes (President Snow), Elle Fanning (Effie)",
                        "Francis Lawrence", 156, "Sci-Fi / Thriller", "English", "UA", 8.8,
                        LocalDate.of(2026, 11, 20),
                        "https://upload.wikimedia.org/wikipedia/en/d/da/The_Hunger_Games_-_Sunrise_on_the_Reaping_poster.jpg",
                        "https://i.ytimg.com/vi/fS35YSjopjE/hqdefault.jpg",
                        "https://www.youtube.com/embed/fS35YSjopjE",
                        MovieStatus.NOW_SHOWING, true, false),

                createMovie("Patri Sarkar 1942",
                        "An inspiring Marathi historical drama portraying the fearless underground freedom movement of Satara during the 1942 Quit India era.",
                        "Pravin Tarde (Lead), Ramesh Pardeshi (Cast), Sayaji Shinde (Cast), Upendra Limaye (Cast), Harshada Khanvilkar (Cast), Devdutta Manisha Baji (Music)",
                        "Marathi Ensemble", 148, "Historical / Drama", "Marathi", "UA", 8.7,
                        LocalDate.of(2026, 11, 27),
                        "https://i.ytimg.com/vi/cB889yO9Ups/hqdefault.jpg",
                        "https://i.ytimg.com/vi/cB889yO9Ups/hqdefault.jpg",
                        "https://www.youtube.com/embed/cB889yO9Ups",
                        MovieStatus.NOW_SHOWING, false, false),

                createMovie("Sanjog",
                        "A heartfelt Punjabi family drama starring Jassie Gill and Neha Sharma weaving destiny, love, and redemption.",
                        "Jassie Gill (Lead), Neha Sharma (Lead), Happy Raikoti (Cast), Yograj Singh (Cast), Nirmal Rishi (Cast), Avvy Sra (Music)",
                        "Punjabi Ensemble", 144, "Drama / Romance", "Punjabi", "UA", 8.6,
                        LocalDate.of(2026, 11, 27),
                        "https://i.ytimg.com/vi/Xzn_71fpTS8/hqdefault.jpg",
                        "https://i.ytimg.com/vi/Xzn_71fpTS8/hqdefault.jpg",
                        "https://www.youtube.com/embed/Xzn_71fpTS8",
                        MovieStatus.NOW_SHOWING, false, false),

                createMovie("Anna From Mexico",
                        "Daali Dhananjay and Reeshma Nanaiah star in Shankar Guru's vibrant Sandalwood action-family entertainer packed with humor and heart.",
                        "Daali Dhananjay (Lead), Reeshma Nanaiah (Lead), Rangayana Raghu (Cast), Chikkanna (Cast), Sadhu Kokila (Cast), Vasuki Vaibhav (Music), Kartik Gowda (Producer), Yogi G Raj (Producer)",
                        "Shankar Guru", 150, "Action / Drama", "Kannada", "UA", 8.9,
                        LocalDate.of(2026, 12, 11),
                        "https://i.ytimg.com/vi/iR4BZa1fneQ/hqdefault.jpg",
                        "https://i.ytimg.com/vi/iR4BZa1fneQ/hqdefault.jpg",
                        "https://www.youtube.com/embed/iR4BZa1fneQ",
                        MovieStatus.NOW_SHOWING, true, false),

                // === UPCOMING (TRAILERS ONLY — NO BOOKING YET) ===
                createMovie("MissMatch",
                        "A breezy Kannada romantic-comedy family entertainer filled with sharp humor and modern relationships.",
                        "Koushik Gowda (Lead), Ashwitha Hegde (Lead), Rangayana Raghu (Cast), Chikkanna (Cast), Judah Sandhy (Music), Sai Shrinidhi (Director)",
                        "Sai Shrinidhi", 140, "Romance / Comedy", "Kannada", "U", 8.6,
                        LocalDate.of(2027, 1, 8),
                        "https://i.ytimg.com/vi/IeJqBq6zhds/hqdefault.jpg",
                        "https://i.ytimg.com/vi/IeJqBq6zhds/hqdefault.jpg",
                        "https://www.youtube.com/embed/IeJqBq6zhds",
                        MovieStatus.UPCOMING, false, false),

                createMovie("Sathya S/O Harishchandra",
                        "Nirup Bhandari and Sai Kumar lead this gripping Kannada drama balancing truth, family honor, and redemption.",
                        "Nirup Bhandari (Lead), Sai Kumar (Cast), Brinda Acharya (Cast), Ankita Amar (Cast), Sachin Basrur (Music), Pavan Kumar (Producer)",
                        "Kannada Ensemble", 148, "Drama / Thriller", "Kannada", "UA", 8.8,
                        LocalDate.of(2027, 1, 14),
                        "https://i.ytimg.com/vi/oxiGn2BIX4U/hqdefault.jpg",
                        "https://i.ytimg.com/vi/oxiGn2BIX4U/hqdefault.jpg",
                        "https://www.youtube.com/embed/oxiGn2BIX4U",
                        MovieStatus.UPCOMING, true, false),

                createMovie("Vettuvam",
                        "Pa. Ranjith returns with a raw, hard-hitting Tamil social-action drama featuring Arya and an ensemble cast.",
                        "Arya (Lead), Attakathi Dinesh (Cast), Ashok Selvan (Cast), Kalaiyarasan (Cast), Santhosh Narayanan (Music), Pa. Ranjith (Director)",
                        "Pa. Ranjith", 156, "Action / Drama", "Tamil", "UA", 9.0,
                        LocalDate.of(2027, 1, 14),
                        "https://i.ytimg.com/vi/ibXQvW6R0XE/hqdefault.jpg",
                        "https://i.ytimg.com/vi/ibXQvW6R0XE/hqdefault.jpg",
                        "https://www.youtube.com/embed/ibXQvW6R0XE",
                        MovieStatus.UPCOMING, true, false),

                createMovie("Purushan",
                        "Vishal, Tamannaah Bhatia, and Yogi Babu reunite with Sundar C for a riotous Pongal Tamil action-comedy.",
                        "Vishal (Lead), Tamannaah Bhatia (Lead), Yogi Babu (Cast), VTV Ganesh (Cast), Hiphop Tamizha (Music), Sundar C (Director)",
                        "Sundar C", 152, "Action / Comedy", "Tamil", "UA", 8.7,
                        LocalDate.of(2027, 1, 15),
                        "https://i.ytimg.com/vi/q0N7kKRHbmM/hqdefault.jpg",
                        "https://i.ytimg.com/vi/q0N7kKRHbmM/hqdefault.jpg",
                        "https://www.youtube.com/embed/q0N7kKRHbmM",
                        MovieStatus.UPCOMING, false, false),

                createMovie("Demonte Colony 3",
                        "Arulnithi faces an even darker supernatural force in R. Ajay Gnanamuthu's chilling Tamil horror-thriller trilogy finale.",
                        "Arulnithi (Lead), Priya Bhavani Shankar (Lead), Muthukumar (Cast), Meenakshi Govindarajan (Cast), Sam C.S. (Music), R. Ajay Gnanamuthu (Director)",
                        "R. Ajay Gnanamuthu", 145, "Horror / Thriller", "Tamil", "UA", 8.8,
                        LocalDate.of(2027, 1, 22),
                        "https://i.ytimg.com/vi/7Q81hnY9C0A/hqdefault.jpg",
                        "https://i.ytimg.com/vi/7Q81hnY9C0A/hqdefault.jpg",
                        "https://www.youtube.com/embed/7Q81hnY9C0A",
                        MovieStatus.UPCOMING, true, false),

                createMovie("Mahakali",
                        "Prasanth Varma's grand PVCU mythological superhero epic expanding the HanuMan universe with Akshaye Khanna as Shukracharya.",
                        "Akshaye Khanna (Shukracharya), Sriya Reddy (Cast), Teja Sajja (Cameo), Gowra Hari (Music), RKD Studios (Producer), Prasanth Varma (Director)",
                        "Prasanth Varma", 162, "Mythology / Action", "Telugu", "UA", 9.1,
                        LocalDate.of(2027, 1, 8),
                        "https://i.ytimg.com/vi/vk8lGBifxgM/hqdefault.jpg",
                        "https://i.ytimg.com/vi/vk8lGBifxgM/hqdefault.jpg",
                        "https://www.youtube.com/embed/vk8lGBifxgM",
                        MovieStatus.UPCOMING, true, false),
                createMovie("Bike Ambulance Dada",
                        "Inspired by a real-life hero from Bengal, Dev headlines this emotional Christmas theatrical release about selfless service.",
                        "Dev (Lead), Rukmini Maitra (Lead), Saswata Chatterjee (Cast), Kharaj Mukherjee (Cast), Anupam Roy (Music), Vinay M Mudgil (Director)",
                        "Vinay M Mudgil", 146, "Drama / Biopic", "Bengali", "U", 8.9,
                        LocalDate.of(2026, 12, 24),
                        "https://i.ytimg.com/vi/Wisw3aOnS4Q/hqdefault.jpg",
                        "https://i.ytimg.com/vi/Wisw3aOnS4Q/hqdefault.jpg",
                        "https://www.youtube.com/embed/Wisw3aOnS4Q",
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

                createMovie("Jumanji: Open World",
                        "The video game breaks free into the real world in the high-stakes, hilarious final chapter of the modern Jumanji adventure trilogy.",
                        "Dwayne Johnson (Dr. Bravestone), Kevin Hart (Mouse Finbar), Jack Black (Prof. Oberon), Karen Gillan (Ruby Roundhouse)",
                        "Jake Kasdan", 138, "Action / Adventure", "English", "UA", 8.9,
                        LocalDate.of(2026, 12, 25),
                        "https://upload.wikimedia.org/wikipedia/en/1/1d/Jumanji_Open_World_poster.jpg",
                        "https://i.ytimg.com/vi/zhApeaHMvfs/hqdefault.jpg",
                        "https://www.youtube.com/embed/zhApeaHMvfs",
                        MovieStatus.UPCOMING, true, false),

                createMovie("Athimanoharam",
                        "Tharun Moorthy directs Mohanlal and Meera Jasmine in a heartfelt, gripping Christmas holiday Malayalam drama.",
                        "Mohanlal (Lead), Meera Jasmine (Lead), Jakes Bejoy (Music), Ashiq Usman (Producer)",
                        "Tharun Moorthy", 148, "Drama / Family", "Malayalam", "U", 8.8,
                        LocalDate.of(2026, 12, 24),
                        "https://upload.wikimedia.org/wikipedia/en/1/14/Athimanoharam_Movie_Official_Poster.jpg",
                        "https://i.ytimg.com/vi/OE0tIlx6smE/hqdefault.jpg",
                        "https://www.youtube.com/embed/OE0tIlx6smE",
                        MovieStatus.UPCOMING, true, false),

                createMovie("Varanasi",
                        "S. S. Rajamouli's grand globe-trotting action-adventure epic set across ancient mysteries and modern frontiers.",
                        "Mahesh Babu (Lead), Priyanka Chopra (Lead), Prithviraj Sukumaran (Antagonist), M. M. Keeravani (Music)",
                        "S. S. Rajamouli", 180, "Action / Adventure", "Telugu", "UA", 9.5,
                        LocalDate.of(2027, 4, 14),
                        "https://upload.wikimedia.org/wikipedia/en/2/20/Varanasi_%282027_film%29_poster.jpg",
                        "https://i.ytimg.com/vi/jtW9E0cm5WQ/maxresdefault.jpg",
                        "https://www.youtube.com/embed/DMD2uthghWE",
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
        Theatre pun = createTheatre("PVR ICON Pavillion Mall", "Pune, India",
                "Senapati Bapat Rd, Shivajinagar, Pune, Maharashtra", 18.5335, 73.8299);
        Theatre kol = createTheatre("INOX South City Mall", "Kolkata, India",
                "375 Prince Anwar Shah Rd, Jadavpur, Kolkata, West Bengal", 22.5015, 88.3618);
        Theatre koc = createTheatre("PVR Lulu Mall Kochi", "Kochi, India",
                "Edappally Junction, Kochi, Kerala", 10.0273, 76.3081);
        Theatre chd = createTheatre("PVR Elante Mall", "Chandigarh, India",
                "Industrial Area Phase I, Chandigarh", 30.7055, 76.8012);
        Theatre ahm = createTheatre("PVR Acropolis Mall", "Ahmedabad, India",
                "SG Highway, Thaltej, Ahmedabad, Gujarat", 23.0589, 72.5177);
        Theatre sin = createTheatre("Shaw Theatres Lido IMAX", "Singapore",
                "350 Orchard Rd, Shaw House, Singapore 238868", 1.3054, 103.8318);
        Theatre syd = createTheatre("IMAX Sydney Darling Harbour", "Sydney, Australia",
                "31 Wheat Rd, Sydney NSW 2000, Australia", -33.8736, 151.1984);

        List<Screen> screens = List.of(
                createScreen(mys1, "PVR Laser 3D - Audi 1 (216 Seats)", 12, 18, 16.0, 5.5, 1.25, 0.72, BigDecimal.valueOf(480), BigDecimal.valueOf(340), BigDecimal.valueOf(240), BigDecimal.valueOf(170)),
                createScreen(mys2, "INOX Insignia - Audi 2 (160 Seats)", 10, 16, 14.5, 5.2, 1.25, 0.72, BigDecimal.valueOf(450), BigDecimal.valueOf(320), BigDecimal.valueOf(230), BigDecimal.valueOf(160)),
                createScreen(mys3, "DRC Atmos - Screen 1 (176 Seats)", 11, 16, 15.0, 5.4, 1.25, 0.72, BigDecimal.valueOf(420), BigDecimal.valueOf(300), BigDecimal.valueOf(210), BigDecimal.valueOf(150)),
                createScreen(blr, "IMAX 3D Laser - Audi 1 (216 Seats)", 12, 18, 16.5, 5.5, 1.3, 0.72, BigDecimal.valueOf(550), BigDecimal.valueOf(380), BigDecimal.valueOf(270), BigDecimal.valueOf(190)),
                createScreen(mum, "Luxe Gold 3D - Audi 1 (160 Seats)", 10, 16, 15.0, 5.5, 1.3, 0.72, BigDecimal.valueOf(580), BigDecimal.valueOf(410), BigDecimal.valueOf(290), BigDecimal.valueOf(210)),
                createScreen(del, "Director's Cut 3D - Audi 1 (140 Seats)", 10, 14, 14.0, 5.0, 1.25, 0.72, BigDecimal.valueOf(520), BigDecimal.valueOf(360), BigDecimal.valueOf(260), BigDecimal.valueOf(180)),
                createScreen(hyd, "Dolby Atmos Laser - Audi 1 (216 Seats)", 12, 18, 16.0, 5.5, 1.3, 0.72, BigDecimal.valueOf(460), BigDecimal.valueOf(330), BigDecimal.valueOf(240), BigDecimal.valueOf(170)),
                createScreen(chn, "RTHX 3D - Audi 1 (160 Seats)", 10, 16, 14.0, 5.2, 1.25, 0.72, BigDecimal.valueOf(420), BigDecimal.valueOf(300), BigDecimal.valueOf(210), BigDecimal.valueOf(150)),
                createScreen(nyc, "IMAX GT Laser - Screen 1 (216 Seats)", 12, 18, 18.0, 6.0, 1.35, 0.72, BigDecimal.valueOf(680), BigDecimal.valueOf(490), BigDecimal.valueOf(360), BigDecimal.valueOf(260)),
                createScreen(lax, "Chinese IMAX - Screen 1 (192 Seats)", 12, 16, 16.5, 5.5, 1.3, 0.72, BigDecimal.valueOf(640), BigDecimal.valueOf(460), BigDecimal.valueOf(330), BigDecimal.valueOf(240)),
                createScreen(lon, "BFI IMAX - Screen 1 (216 Seats)", 12, 18, 17.0, 5.8, 1.3, 0.72, BigDecimal.valueOf(620), BigDecimal.valueOf(450), BigDecimal.valueOf(320), BigDecimal.valueOf(230)),
                createScreen(dxb, "VOX MAX 3D - Screen 1 (160 Seats)", 10, 16, 15.5, 5.5, 1.3, 0.72, BigDecimal.valueOf(590), BigDecimal.valueOf(430), BigDecimal.valueOf(310), BigDecimal.valueOf(220)),
                createScreen(tyo, "TOHO IMAX 3D - Screen 1 (160 Seats)", 10, 16, 15.0, 5.5, 1.3, 0.72, BigDecimal.valueOf(560), BigDecimal.valueOf(400), BigDecimal.valueOf(290), BigDecimal.valueOf(200)),
                createScreen(pun, "ICON Laser Atmos - Audi 1 (176 Seats)", 11, 16, 15.0, 5.4, 1.25, 0.72, BigDecimal.valueOf(460), BigDecimal.valueOf(330), BigDecimal.valueOf(235), BigDecimal.valueOf(165)),
                createScreen(kol, "INOX Insignia - Audi 1 (160 Seats)", 10, 16, 14.5, 5.2, 1.25, 0.72, BigDecimal.valueOf(430), BigDecimal.valueOf(310), BigDecimal.valueOf(220), BigDecimal.valueOf(155)),
                createScreen(koc, "PVR PXL Atmos - Audi 1 (192 Seats)", 12, 16, 15.5, 5.4, 1.28, 0.72, BigDecimal.valueOf(440), BigDecimal.valueOf(315), BigDecimal.valueOf(225), BigDecimal.valueOf(160)),
                createScreen(chd, "PVR Luxe 3D - Audi 1 (160 Seats)", 10, 16, 14.5, 5.2, 1.25, 0.72, BigDecimal.valueOf(450), BigDecimal.valueOf(325), BigDecimal.valueOf(230), BigDecimal.valueOf(160)),
                createScreen(ahm, "PVR IMAX - Audi 1 (176 Seats)", 11, 16, 15.5, 5.4, 1.28, 0.72, BigDecimal.valueOf(470), BigDecimal.valueOf(340), BigDecimal.valueOf(240), BigDecimal.valueOf(170)),
                createScreen(sin, "Lido IMAX Laser - Screen 1 (192 Seats)", 12, 16, 16.5, 5.5, 1.3, 0.72, BigDecimal.valueOf(610), BigDecimal.valueOf(440), BigDecimal.valueOf(315), BigDecimal.valueOf(225)),
                createScreen(syd, "IMAX Sydney GT - Screen 1 (216 Seats)", 12, 18, 17.5, 5.8, 1.32, 0.72, BigDecimal.valueOf(650), BigDecimal.valueOf(470), BigDecimal.valueOf(340), BigDecimal.valueOf(240))
        );

        LocalDate today = LocalDate.now();
        LocalDate tomorrow = today.plusDays(1);
        LocalDate dayAfter = today.plusDays(2);

        // Schedule rich daily timings across 15–20 worldwide theatres for EVERY NOW_SHOWING movie
        int scheduledIdx = 0;
        for (int i = 0; i < movies.size(); i++) {
            Movie m = movies.get(i);
            if (m.getStatus() != MovieStatus.NOW_SHOWING) {
                continue;
            }
            scheduledIdx++;
            // Every active release plays across 16 UNIQUE real theatres globally (including all Mysuru & Bengaluru IMAX halls!)
            List<Screen> remainingScreens = screens.subList(4, screens.size());
            for (int t = 0; t < 16 && t < screens.size(); t++) {
                Screen sc = (t < 4)
                        ? screens.get(t)
                        : remainingScreens.get(((t - 4) + scheduledIdx) % remainingScreens.size());
                LocalTime morning = LocalTime.of(9 + (t % 3), (scheduledIdx * 5 + t * 10) % 60);
                LocalTime afternoon = LocalTime.of(13 + (t % 3), (scheduledIdx * 10) % 55);
                LocalTime evening = LocalTime.of(18 + (t % 3), (t * 15) % 60);
                createShow(m, sc, today, morning, BigDecimal.ONE);
                if (t < 8) {
                    createShow(m, sc, today, afternoon, BigDecimal.valueOf(1.05));
                    createShow(m, sc, today, evening, BigDecimal.valueOf(1.15));
                    createShow(m, sc, tomorrow, evening, BigDecimal.ONE);
                } else {
                    createShow(m, sc, tomorrow, afternoon, BigDecimal.ONE);
                }
            }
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

        // Seed lively Audience Vibe Poll votes for every movie
        String[] vibes = {"GOOSEBUMPS", "MASTERPIECE", "AUDIO_BLAST", "EMOTIONAL", "CROWD_PLEASER"};
        for (int i = 0; i < movies.size(); i++) {
            Movie m = movies.get(i);
            int totalSeed = 14 + (i % 7) * 3;
            for (int v = 0; v < totalSeed; v++) {
                MoviePollVote pv = new MoviePollVote();
                pv.setMovie(m);
                pv.setVoterKey("seed-" + m.getId() + "-" + v);
                // Bias slightly toward first two vibes per movie so a clear winner emerges
                int pick = (v % 3 == 0) ? (i % vibes.length) : ((i + v) % vibes.length);
                pv.setVibeOption(vibes[pick]);
                moviePollVoteRepository.save(pv);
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

    private ConcessionItem createSnack(String name, String cat, String desc, double price, String emoji, String imageUrl) {
        ConcessionItem item = new ConcessionItem();
        item.setName(name);
        item.setCategory(cat);
        item.setDescription(desc);
        item.setPrice(BigDecimal.valueOf(price));
        item.setIconEmoji(emoji);
        item.setImageUrl(imageUrl);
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
