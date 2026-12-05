-- CINEVERSE 3D - MySQL 8 Relational Schema
-- Run manually if you prefer explicit SQL initialization over Hibernate ddl-auto

CREATE DATABASE IF NOT EXISTS cineverse_3d CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE cineverse_3d;

CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    phone VARCHAR(30),
    role VARCHAR(20) NOT NULL DEFAULT 'CUSTOMER',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_users_email (email)
);

CREATE TABLE IF NOT EXISTS movies (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    cast_members VARCHAR(500),
    director VARCHAR(150),
    duration_minutes INT NOT NULL,
    genre VARCHAR(120) NOT NULL,
    language VARCHAR(80) NOT NULL,
    certification VARCHAR(20) NOT NULL,
    rating DECIMAL(3,1) NOT NULL DEFAULT 8.0,
    release_date DATE NOT NULL,
    poster_url VARCHAR(500) NOT NULL,
    backdrop_url VARCHAR(500),
    trailer_url VARCHAR(500),
    status VARCHAR(30) NOT NULL DEFAULT 'NOW_SHOWING',
    trending BOOLEAN NOT NULL DEFAULT FALSE,
    featured BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_movies_status (status),
    INDEX idx_movies_genre (genre),
    INDEX idx_movies_language (language)
);

CREATE TABLE IF NOT EXISTS theatres (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(180) NOT NULL,
    city VARCHAR(100) NOT NULL,
    address VARCHAR(300) NOT NULL,
    latitude DOUBLE,
    longitude DOUBLE,
    total_screens INT NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_theatres_city (city)
);

CREATE TABLE IF NOT EXISTS screens (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    theatre_id BIGINT NOT NULL,
    name VARCHAR(100) NOT NULL,
    total_rows INT NOT NULL,
    seats_per_row INT NOT NULL,
    screen_width_meters DOUBLE NOT NULL DEFAULT 14.0,
    screen_distance_meters DOUBLE NOT NULL DEFAULT 5.5,
    row_spacing_meters DOUBLE NOT NULL DEFAULT 1.25,
    seat_spacing_meters DOUBLE NOT NULL DEFAULT 0.85,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_screens_theatre FOREIGN KEY (theatre_id) REFERENCES theatres(id) ON DELETE CASCADE,
    UNIQUE KEY uk_screen_theatre_name (theatre_id, name)
);

CREATE TABLE IF NOT EXISTS seats (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    screen_id BIGINT NOT NULL,
    row_label VARCHAR(5) NOT NULL,
    row_index INT NOT NULL,
    seat_number INT NOT NULL,
    seat_code VARCHAR(15) NOT NULL,
    category VARCHAR(30) NOT NULL,
    base_price DECIMAL(10,2) NOT NULL,
    pos_x DOUBLE NOT NULL,
    pos_y DOUBLE NOT NULL,
    pos_z DOUBLE NOT NULL,
    blocked BOOLEAN NOT NULL DEFAULT FALSE,
    block_reason VARCHAR(200),
    CONSTRAINT fk_seats_screen FOREIGN KEY (screen_id) REFERENCES screens(id) ON DELETE CASCADE,
    UNIQUE KEY uk_seat_screen_code (screen_id, seat_code),
    INDEX idx_seats_screen (screen_id)
);

CREATE TABLE IF NOT EXISTS shows (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    movie_id BIGINT NOT NULL,
    screen_id BIGINT NOT NULL,
    show_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    price_multiplier DECIMAL(5,2) NOT NULL DEFAULT 1.00,
    max_seats_per_booking INT NOT NULL DEFAULT 6,
    hold_duration_minutes INT NOT NULL DEFAULT 5,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_shows_movie FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE,
    CONSTRAINT fk_shows_screen FOREIGN KEY (screen_id) REFERENCES screens(id) ON DELETE CASCADE,
    INDEX idx_shows_movie_date (movie_id, show_date),
    INDEX idx_shows_screen_date (screen_id, show_date)
);

CREATE TABLE IF NOT EXISTS group_bookings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    invite_code VARCHAR(16) NOT NULL UNIQUE,
    show_id BIGINT NOT NULL,
    creator_user_id BIGINT NOT NULL,
    title VARCHAR(120),
    status VARCHAR(25) NOT NULL DEFAULT 'OPEN',
    max_members INT NOT NULL DEFAULT 8,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_gb_show FOREIGN KEY (show_id) REFERENCES shows(id) ON DELETE CASCADE,
    CONSTRAINT fk_gb_creator FOREIGN KEY (creator_user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_gb_invite (invite_code)
);

CREATE TABLE IF NOT EXISTS group_members (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    group_booking_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    is_host BOOLEAN NOT NULL DEFAULT FALSE,
    joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_gm_group FOREIGN KEY (group_booking_id) REFERENCES group_bookings(id) ON DELETE CASCADE,
    CONSTRAINT fk_gm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uk_gm_group_user (group_booking_id, user_id)
);

CREATE TABLE IF NOT EXISTS bookings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_reference VARCHAR(30) NOT NULL UNIQUE,
    user_id BIGINT NOT NULL,
    show_id BIGINT NOT NULL,
    group_booking_id BIGINT,
    status VARCHAR(25) NOT NULL DEFAULT 'CONFIRMED',
    seat_summary VARCHAR(500) NOT NULL,
    subtotal_amount DECIMAL(10,2) NOT NULL,
    convenience_fee DECIMAL(10,2) NOT NULL,
    tax_amount DECIMAL(10,2) NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    qr_payload VARCHAR(500) NOT NULL,
    qr_code_base64 LONGTEXT,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    confirmed_at TIMESTAMP NULL,
    CONSTRAINT fk_bookings_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_bookings_show FOREIGN KEY (show_id) REFERENCES shows(id),
    CONSTRAINT fk_bookings_group FOREIGN KEY (group_booking_id) REFERENCES group_bookings(id),
    INDEX idx_bookings_user (user_id),
    INDEX idx_bookings_show (show_id),
    INDEX idx_bookings_ref (booking_reference)
);

CREATE TABLE IF NOT EXISTS booking_seats (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id BIGINT NOT NULL,
    show_id BIGINT NOT NULL,
    seat_id BIGINT NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    CONSTRAINT fk_bs_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
    CONSTRAINT fk_bs_show FOREIGN KEY (show_id) REFERENCES shows(id) ON DELETE CASCADE,
    CONSTRAINT fk_bs_seat FOREIGN KEY (seat_id) REFERENCES seats(id) ON DELETE CASCADE,
    UNIQUE KEY uk_booking_seat_show (show_id, seat_id)
);

CREATE TABLE IF NOT EXISTS seat_holds (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    show_id BIGINT NOT NULL,
    seat_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    session_id VARCHAR(120),
    group_booking_id BIGINT,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sh_show FOREIGN KEY (show_id) REFERENCES shows(id) ON DELETE CASCADE,
    CONSTRAINT fk_sh_seat FOREIGN KEY (seat_id) REFERENCES seats(id) ON DELETE CASCADE,
    CONSTRAINT fk_sh_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uk_hold_show_seat (show_id, seat_id),
    INDEX idx_sh_expires (expires_at)
);

CREATE TABLE IF NOT EXISTS payments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id BIGINT NOT NULL,
    payment_reference VARCHAR(50) NOT NULL UNIQUE,
    amount DECIMAL(10,2) NOT NULL,
    payment_method VARCHAR(40) NOT NULL,
    status VARCHAR(30) NOT NULL,
    simulated BOOLEAN NOT NULL DEFAULT TRUE,
    paid_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_payments_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ticket_verifications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id BIGINT NOT NULL,
    verified_by_admin_id BIGINT NOT NULL,
    status VARCHAR(30) NOT NULL,
    notes VARCHAR(255),
    verified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_tv_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
    CONSTRAINT fk_tv_admin FOREIGN KEY (verified_by_admin_id) REFERENCES users(id)
);
