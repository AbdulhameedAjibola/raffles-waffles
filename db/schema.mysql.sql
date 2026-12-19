-- KoloDraw Production MySQL 8.0+ Schema
-- Engine: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_unicode_ci

CREATE DATABASE IF NOT EXISTS kolodraw
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE kolodraw;

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) NOT NULL,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user', 'host') NOT NULL DEFAULT 'user',
  city VARCHAR(120) NOT NULL DEFAULT 'Lagos',
  is_verified_host TINYINT(1) NOT NULL DEFAULT 0,
  wallet_balance_ngn BIGINT NOT NULL DEFAULT 0,
  pass_expires_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_pass_expires (pass_expires_at),
  KEY idx_users_verified_host (is_verified_host)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sessions (
  id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_sessions_token_hash (token_hash),
  KEY idx_sessions_user_id (user_id),
  KEY idx_sessions_expires_at (expires_at),
  CONSTRAINT fk_sessions_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS host_verifications (
  id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(32) NOT NULL,
  id_type ENUM('NIN', 'BVN', 'Drivers License', 'International Passport') NOT NULL,
  id_number_last4 CHAR(4) NOT NULL,
  pickup_address VARCHAR(255) NOT NULL,
  city VARCHAR(120) NOT NULL,
  status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  verified_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_host_verifications_user_id (user_id),
  KEY idx_host_verifications_status (status),
  CONSTRAINT fk_host_verifications_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS raffles (
  id VARCHAR(64) NOT NULL,
  slug VARCHAR(160) NOT NULL,
  host_id VARCHAR(64) NOT NULL,
  title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(80) NOT NULL,
  `condition` VARCHAR(80) NOT NULL,
  city VARCHAR(120) NOT NULL,
  image_url VARCHAR(512) NOT NULL,
  images_json JSON NULL,
  retail_value_ngn BIGINT NOT NULL,
  entry_fee_ngn INT NOT NULL,
  max_tickets INT NULL,
  starts_at DATETIME(3) NOT NULL,
  ends_at DATETIME(3) NOT NULL,
  status ENUM('active', 'closed', 'drawn', 'cancelled') NOT NULL DEFAULT 'active',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_raffles_slug (slug),
  KEY idx_raffles_status_ends (status, ends_at),
  KEY idx_raffles_host_id (host_id),
  KEY idx_raffles_category (category),
  CONSTRAINT fk_raffles_host
    FOREIGN KEY (host_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tickets (
  id VARCHAR(64) NOT NULL,
  raffle_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  ticket_number INT NOT NULL,
  ticket_code VARCHAR(40) NOT NULL,
  amount_paid_ngn INT NOT NULL,
  payment_method VARCHAR(32) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_tickets_code (ticket_code),
  UNIQUE KEY uq_tickets_raffle_number (raffle_id, ticket_number),
  KEY idx_tickets_raffle_num (raffle_id, ticket_number),
  KEY idx_tickets_user_id (user_id),
  CONSTRAINT fk_tickets_raffle
    FOREIGN KEY (raffle_id) REFERENCES raffles (id)
    ON DELETE CASCADE,
  CONSTRAINT fk_tickets_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS transactions (
  id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  type ENUM('pass_purchase', 'wallet_topup', 'ticket_purchase', 'host_payout') NOT NULL,
  amount_ngn BIGINT NOT NULL,
  payment_method VARCHAR(32) NOT NULL,
  reference VARCHAR(64) NOT NULL,
  description VARCHAR(255) NOT NULL,
  raffle_id VARCHAR(64) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_transactions_reference (reference),
  KEY idx_transactions_user_created (user_id, created_at DESC),
  KEY idx_transactions_raffle_id (raffle_id),
  CONSTRAINT fk_transactions_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE,
  CONSTRAINT fk_transactions_raffle
    FOREIGN KEY (raffle_id) REFERENCES raffles (id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS draw_results (
  id VARCHAR(64) NOT NULL,
  raffle_id VARCHAR(64) NOT NULL,
  winning_ticket_id VARCHAR(64) NOT NULL,
  winning_ticket_code VARCHAR(40) NOT NULL,
  winner_user_id VARCHAR(64) NOT NULL,
  winner_name VARCHAR(120) NOT NULL,
  winner_city VARCHAR(120) NOT NULL,
  total_tickets INT NOT NULL,
  winning_index INT NOT NULL,
  server_seed VARCHAR(64) NOT NULL,
  verification_hash CHAR(64) NOT NULL,
  drawn_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_draw_results_raffle_id (raffle_id),
  KEY idx_draw_results_drawn_at (drawn_at DESC),
  KEY idx_draw_results_winner_user (winner_user_id),
  CONSTRAINT fk_draw_results_raffle
    FOREIGN KEY (raffle_id) REFERENCES raffles (id)
    ON DELETE CASCADE,
  CONSTRAINT fk_draw_results_ticket
    FOREIGN KEY (winning_ticket_id) REFERENCES tickets (id)
    ON DELETE RESTRICT,
  CONSTRAINT fk_draw_results_winner
    FOREIGN KEY (winner_user_id) REFERENCES users (id)
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
