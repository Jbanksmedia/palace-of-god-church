-- Palace of God Bible Church — Database Schema (PostgreSQL)
-- Run this once against your database (e.g. via `psql $DATABASE_URL -f db/schema.sql`)

CREATE TABLE IF NOT EXISTS books (
  id              SERIAL PRIMARY KEY,
  title           TEXT NOT NULL,
  author          TEXT NOT NULL DEFAULT 'Apostle Michael Akpor',
  price_num       INTEGER NOT NULL DEFAULT 0,
  description     TEXT DEFAULT '',
  pages           INTEGER DEFAULT 0,
  preview_content TEXT DEFAULT '',
  cover_path      TEXT,
  book_file_path  TEXT,
  book_file_name  TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gallery_images (
  id          SERIAL PRIMARY KEY,
  image_path  TEXT NOT NULL,
  caption     TEXT DEFAULT '',
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id          SERIAL PRIMARY KEY,
  order_code  TEXT UNIQUE NOT NULL,
  first_name  TEXT NOT NULL,
  last_name   TEXT DEFAULT '',
  email       TEXT NOT NULL,
  phone       TEXT DEFAULT '',
  amount_total INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'pending', -- pending | completed | refunded
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items (
  id                  SERIAL PRIMARY KEY,
  order_id            INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  book_id             INTEGER REFERENCES books(id) ON DELETE SET NULL,
  book_title          TEXT NOT NULL,
  price_num           INTEGER NOT NULL DEFAULT 0,
  download_token      TEXT UNIQUE,
  download_expires_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS stream_state (
  id          INTEGER PRIMARY KEY DEFAULT 1,
  is_live     BOOLEAN NOT NULL DEFAULT false,
  title       TEXT DEFAULT '',
  url         TEXT DEFAULT '',
  description TEXT DEFAULT '',
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT single_row CHECK (id = 1)
);
INSERT INTO stream_state (id, is_live) VALUES (1, false) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS admin_users (
  id            SERIAL PRIMARY KEY,
  email         TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'super_admin', -- super_admin | media | publication
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sermons (
  id       SERIAL PRIMARY KEY,
  youtube_id TEXT NOT NULL,
  title    TEXT NOT NULL,
  speaker  TEXT DEFAULT 'Apostle Michael Akpor',
  sermon_date TEXT,
  series   TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS events (
  id       SERIAL PRIMARY KEY,
  month    TEXT NOT NULL,
  day      TEXT NOT NULL,
  title    TEXT NOT NULL,
  event_time TEXT,
  location TEXT,
  description TEXT,
  tag      TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed data (only runs if tables are empty) is handled by db/seed.js
