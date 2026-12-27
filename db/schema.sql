-- proje-daneshgah schema, rebuilt from zero (2026-12-11)
-- Run once on an empty Neon database, then run seed.sql.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  role          TEXT NOT NULL CHECK (role IN ('principal', 'teacher', 'student', 'parent')),
  name          TEXT NOT NULL,
  username      TEXT UNIQUE,
  password_hash TEXT,
  phone         TEXT UNIQUE
);

CREATE TABLE IF NOT EXISTS classes (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  grade_level INT NOT NULL
);

CREATE TABLE IF NOT EXISTS students (
  user_id      INT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  class_id     INT NOT NULL REFERENCES classes (id),
  student_code TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS parent_students (
  parent_id  INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  student_id INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  PRIMARY KEY (parent_id, student_id)
);

CREATE TABLE IF NOT EXISTS teacher_classes (
  teacher_id INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  class_id   INT NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
  PRIMARY KEY (teacher_id, class_id)
);

CREATE TABLE IF NOT EXISTS subjects (
  id   SERIAL PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS attendance (
  id            SERIAL PRIMARY KEY,
  student_id    INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  date          DATE NOT NULL,
  status        TEXT NOT NULL CHECK (status IN ('present', 'absent', 'late')),
  excuse_reason TEXT,
  UNIQUE (student_id, date)
);

CREATE TABLE IF NOT EXISTS grades (
  id          SERIAL PRIMARY KEY,
  student_id  INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  subject_id  INT NOT NULL REFERENCES subjects (id),
  score       NUMERIC(4, 2) NOT NULL CHECK (score >= 0 AND score <= 20),
  term        TEXT NOT NULL DEFAULT 'نیمسال اول',
  recorded_by INT REFERENCES users (id),
  recorded_at DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS homework (
  id         SERIAL PRIMARY KEY,
  class_id   INT NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
  subject_id INT NOT NULL REFERENCES subjects (id),
  title      TEXT NOT NULL,
  due_date   DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS announcements (
  id         SERIAL PRIMARY KEY,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL,
  audience   TEXT NOT NULL DEFAULT 'all',  -- all/role or user:<id> for personal
  created_at DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS tickets (
  id               SERIAL PRIMARY KEY,
  sender_id        INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  recipient_id     INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  subject          TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  sender_read_at   TIMESTAMPTZ,
  recipient_read_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS ticket_messages (
  id         SERIAL PRIMARY KEY,
  ticket_id  INT NOT NULL REFERENCES tickets (id) ON DELETE CASCADE,
  sender_id  INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS calendar_events (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL CHECK (type IN ('exam', 'meeting', 'holiday', 'occasion')),
  date DATE NOT NULL,
  class_id INT REFERENCES classes (id) ON DELETE SET NULL,
  created_by INT REFERENCES users (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id SERIAL PRIMARY KEY,
  actor_id INT REFERENCES users (id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS teacher_subjects (
  teacher_id INT NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
  subject_id INT NOT NULL UNIQUE REFERENCES subjects (id) ON DELETE CASCADE,
  PRIMARY KEY (teacher_id, subject_id)
);

CREATE TABLE IF NOT EXISTS schedule_lessons (
  id         SERIAL PRIMARY KEY,
  class_id   INT NOT NULL REFERENCES classes (id) ON DELETE CASCADE,
  subject_id INT NOT NULL REFERENCES subjects (id) ON DELETE CASCADE,
  day        INT NOT NULL CHECK (day BETWEEN 0 AND 5),   -- 0=شنبه .. 5=پنجشنبه
  period     INT NOT NULL CHECK (period BETWEEN 1 AND 6) -- زنگ
);

-- Parent SMS OTP codes (hashed, 5-minute expiry). Auto-created by the API too.
CREATE TABLE IF NOT EXISTS parent_otps (
  phone             TEXT PRIMARY KEY,
  code_hash         TEXT NOT NULL,
  expires_at        TIMESTAMPTZ NOT NULL,
  attempts          INT NOT NULL DEFAULT 0,
  last_sent_at      TIMESTAMPTZ NOT NULL,
  send_count        INT NOT NULL DEFAULT 0,
  window_started_at TIMESTAMPTZ NOT NULL
);

-- Indexes for the frequent lookups (student history, class lists, tickets).
CREATE INDEX IF NOT EXISTS idx_students_class ON students (class_id);
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance (student_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_grades_student ON grades (student_id);
CREATE INDEX IF NOT EXISTS idx_homework_class_due ON homework (class_id, due_date);
CREATE INDEX IF NOT EXISTS idx_tickets_sender ON tickets (sender_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_tickets_recipient ON tickets (recipient_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket ON ticket_messages (ticket_id, created_at);
CREATE INDEX IF NOT EXISTS idx_schedule_class ON schedule_lessons (class_id, day, period);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log (created_at DESC);
