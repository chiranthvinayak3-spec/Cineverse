# CINEVERSE 3D – Intelligent Cinema Booking System

> **"Beyond Booking. Experience Every Seat."**

CINEVERSE 3D is a full-stack Java 21 + Spring Boot + MySQL + Three.js cinema ticket booking platform featuring a real-time interactive 3D cinema auditorium, simulated seat-view perspective, smart seat recommendations, crowd comfort scoring, group bookings, and ZXing QR-code digital tickets.

---

## Core Features

1. **Interactive 3D Cinema Auditorium (Three.js + WebGL + OrbitControls + Raycaster)**
   - Dynamically generated 3D seats (`VIP`, `PREMIUM`, `EXECUTIVE`, `STANDARD`), tiered stadium rows, stage, glowing screen, walls, ceiling, and aisle strips from database `Screen` and `Seat` records.
   - Camera presets: `Reset`, `Front`, `Top`, `Isometric`, plus free orbit/zoom/pan.
   - Real-time seat status colors: Green (Available), Blue (Selected by you), Yellow (Temporarily held by others), Red (Booked), Grey (Blocked).
   - Automatic 2D interactive seating grid fallback if WebGL is unavailable.
2. **Virtual Seat View & Seat Comparison**
   - *"Preview View From This Seat"* moves the camera to the seat's 3D coordinates looking at the screen, displaying simulated viewing angle and distance in meters.
   - Compare two selected seats side-by-side.
   - Clearly labelled as a simulated 3D perspective (not a real theatre photograph).
3. **Smart Seat Recommendation Engine (`SeatRecommendationService.java`)**
   - Transparent Java scoring algorithm returning `BEST_VIEW`, `BEST_VALUE`, and `GROUP_FRIENDLY` contiguous seat suggestions with explanations.
4. **Crowd Comfort Score**
   - Live occupancy percentage (`Occupied Seats / Total Bookable Seats × 100`) categorized as `Spacious`, `Moderate`, `Busy`, or `Almost Full`, with quieter showtime recommendations.
5. **Real-Time Seat Locking & WebSocket Sync**
   - Transactional pessimistic locking + database unique constraints (`uk_hold_show_seat`, `uk_booking_seat_show`) prevent double-booking.
   - Configurable hold countdown timer with automatic `@Scheduled` expiry cleanup and STOMP WebSocket broadcasts (`/topic/shows/{showId}/seats`).
6. **Group Booking**
   - Generate 8-character invite codes (`GRP-XXXXXX`), invite friends, view group members, and track group-held seats.
7. **Simulated Payment & Digital QR Tickets (ZXing)**
   - Complete order summary with subtotal, convenience fee, and taxes.
   - Clearly labelled **Simulated Payment Gateway** for college demonstration.
   - Generates Base64 PNG QR tickets with print and PNG download support.
8. **Admin Dashboard (`/admin.html`)**
   - Manage movies, theatres (with latitude/longitude), screens (auto-generates 3D seat coordinates), showtimes, seat blocking/configuration, bookings, users, **TMDB India Movie Sync**, and **QR Ticket Check-In Verification** (marks tickets as used to prevent re-entry).
9. **Google Maps & Location-Aware Indian Movies**
   - Multi-city Indian cinema catalog (`Bengaluru`, `Mumbai`, `Delhi NCR`, `Hyderabad`, `Chennai`) filtered by selected city or browser GPS (`Near Me` Haversine distance).
   - Interactive theatre map powered by **Google Maps JavaScript API** when `GOOGLE_MAPS_API_KEY` is configured (with a dark-themed Leaflet + Google Maps Directions fallback when no key is provided).
   - Optional live Indian movie sync via **TMDB API (`region=IN`)** when `TMDB_API_KEY` is configured (`POST /api/admin/movies/sync-india`).

---

## Tech Stack

- **Backend:** Java 21, Spring Boot 3.3.5, Spring Security, Spring Data JPA, Spring WebSocket (STOMP/SockJS), ZXing 3.5.3, Maven
- **Frontend:** HTML5, CSS3, Vanilla JavaScript, Three.js (r128) + OrbitControls
- **Database:** MySQL 8 (with H2 MySQL-mode profile for automated tests / quick local demo)

---

## Database Setup (MySQL)

1. Install and start **MySQL 8**.
2. Optionally run [`src/main/resources/schema.sql`](src/main/resources/schema.sql) in MySQL, or let Spring Boot auto-create the `cineverse_3d` database and tables on startup (`createDatabaseIfNotExist=true`, `ddl-auto=update`).
3. Configure environment variables (see `.env.example`):

```powershell
$env:DB_URL="jdbc:mysql://localhost:3306/cineverse_3d?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC"
$env:DB_USERNAME="root"
$env:DB_PASSWORD="your_mysql_password"
# Optional external APIs:
$env:GOOGLE_MAPS_API_KEY="your_google_maps_js_api_key"
$env:TMDB_API_KEY="your_tmdb_v3_api_key"
```

---

## Running on Windows PowerShell

### Prerequisites
- **JDK 21** (e.g., Eclipse Temurin 21)
- **Apache Maven 3.9+**
- **MySQL 8** (or use the built-in `h2` profile for instant testing without MySQL)

### 1. Run Automated Integration Tests
```powershell
mvn test
```

### 2. Run with MySQL (Default)
```powershell
$env:DB_USERNAME="root"
$env:DB_PASSWORD="your_mysql_password"
mvn spring-boot:run
```

### 3. Run with In-Memory H2 (Zero-Setup Demo Mode)
```powershell
mvn spring-boot:run "-Dspring-boot.run.profiles=h2"
```

Then open **http://localhost:8080** in your browser.

---

## Default Development Accounts

- **Admin:** `admin@cineverse3d.com` / `Admin@1234`
- **Sample Customer:** `alex@cineverse3d.com` / `Customer@1234`
