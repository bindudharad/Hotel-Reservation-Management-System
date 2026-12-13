-- ============================================================================
-- Hotel Reservation Management System - MySQL 8.x Database Schema
-- Database: hotel_reservation_db
-- Team 3 | AI & DS - B1 | Siddaganga Institute of Technology
-- ============================================================================

CREATE DATABASE IF NOT EXISTS hotel_reservation_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE hotel_reservation_db;

-- Clean drop in reverse dependency order for reproducible re-runs
DROP VIEW IF EXISTS vw_customer_bill;
DROP TABLE IF EXISTS Reservation;
DROP TABLE IF EXISTS Room;
DROP TABLE IF EXISTS Customer;
DROP TABLE IF EXISTS RoomType;

-- ----------------------------------------------------------------------------
-- Table 1: RoomType
-- Stores room categories and nightly pricing.
-- ----------------------------------------------------------------------------
CREATE TABLE RoomType (
    type_id         INT             NOT NULL AUTO_INCREMENT,
    type_name       VARCHAR(50)     NOT NULL,
    price_per_night DECIMAL(10, 2)  NOT NULL,
    CONSTRAINT pk_roomtype PRIMARY KEY (type_id),
    CONSTRAINT uq_roomtype_name UNIQUE (type_name),
    CONSTRAINT chk_roomtype_price CHECK (price_per_night > 0)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- Table 2: Room
-- Stores physical hotel rooms, floor location, and operational status.
-- ----------------------------------------------------------------------------
CREATE TABLE Room (
    room_no INT NOT NULL,
    type_id INT NOT NULL,
    floor   INT NOT NULL,
    status  ENUM('Available', 'Occupied', 'Maintenance') NOT NULL DEFAULT 'Available',
    CONSTRAINT pk_room PRIMARY KEY (room_no),
    CONSTRAINT fk_room_type FOREIGN KEY (type_id)
        REFERENCES RoomType(type_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT chk_room_no CHECK (room_no > 0),
    CONSTRAINT chk_room_floor CHECK (floor >= 0)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- Table 3: Customer
-- Stores guest registration details with unique phone and email.
-- ----------------------------------------------------------------------------
CREATE TABLE Customer (
    customer_id INT          NOT NULL AUTO_INCREMENT,
    name        VARCHAR(100) NOT NULL,
    phone       VARCHAR(15)  NOT NULL,
    email       VARCHAR(100) NOT NULL,
    CONSTRAINT pk_customer PRIMARY KEY (customer_id),
    CONSTRAINT uq_customer_phone UNIQUE (phone),
    CONSTRAINT uq_customer_email UNIQUE (email)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- Table 4: Reservation
-- Stores room bookings, stay dates, and reservation lifecycle status.
-- ----------------------------------------------------------------------------
CREATE TABLE Reservation (
    res_id      INT  NOT NULL AUTO_INCREMENT,
    customer_id INT  NOT NULL,
    room_no     INT  NOT NULL,
    check_in    DATE NOT NULL,
    check_out   DATE NOT NULL,
    status      ENUM('Confirmed', 'CheckedIn', 'CheckedOut', 'Cancelled') NOT NULL DEFAULT 'Confirmed',
    CONSTRAINT pk_reservation PRIMARY KEY (res_id),
    CONSTRAINT fk_res_customer FOREIGN KEY (customer_id)
        REFERENCES Customer(customer_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_res_room FOREIGN KEY (room_no)
        REFERENCES Room(room_no)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT chk_reservation_dates CHECK (check_out > check_in)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- Indexes for query optimization
-- ----------------------------------------------------------------------------
CREATE INDEX idx_room_type_status ON Room (type_id, status);
CREATE INDEX idx_res_room_dates   ON Reservation (room_no, status, check_in, check_out);
CREATE INDEX idx_res_customer     ON Reservation (customer_id);
CREATE INDEX idx_res_checkin      ON Reservation (check_in);

-- ----------------------------------------------------------------------------
-- Query 10: SQL View for Customer Billing
-- ----------------------------------------------------------------------------
CREATE VIEW vw_customer_bill AS
SELECT
    r.res_id,
    c.customer_id,
    c.name AS customer_name,
    c.phone,
    c.email,
    rm.room_no,
    rt.type_name,
    r.check_in,
    r.check_out,
    DATEDIFF(r.check_out, r.check_in) AS total_nights,
    rt.price_per_night,
    (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS total_bill,
    r.status AS reservation_status
FROM Reservation r
INNER JOIN Customer c  ON r.customer_id = c.customer_id
INNER JOIN Room rm     ON r.room_no = rm.room_no
INNER JOIN RoomType rt ON rm.type_id = rt.type_id;
