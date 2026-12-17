-- ============================================================================
-- GrandStay Hotel Reservation Management System — Safe Auth Migration
-- Adds persistent `app_users` authentication table WITHOUT dropping,
-- truncating, or modifying existing tables (RoomType, Room, Customer,
-- Reservation) or views (vw_customer_bill).
-- ============================================================================

USE hotel_reservation_db;

CREATE TABLE IF NOT EXISTS app_users (
    user_id       INT          NOT NULL AUTO_INCREMENT,
    email         VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role          ENUM('OWNER', 'CUSTOMER') NOT NULL DEFAULT 'CUSTOMER',
    customer_id   INT          NULL,
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT pk_app_users PRIMARY KEY (user_id),
    CONSTRAINT uq_app_users_email UNIQUE (email),
    CONSTRAINT uq_app_users_customer UNIQUE (customer_id),
    CONSTRAINT fk_app_users_customer FOREIGN KEY (customer_id)
        REFERENCES Customer(customer_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    INDEX idx_app_users_role (role)
) ENGINE=InnoDB;
