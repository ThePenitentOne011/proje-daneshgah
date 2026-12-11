-- سامانه مدیریت مدرسه — ساخت جدول‌های دیتابیس (Neon PostgreSQL)
-- این فایل را یک بار در SQL Editor نئون اجرا کنید، بعد seed.sql را اجرا کنید.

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

-- والدین فقط فرزند خودشان را می‌بینند
CREATE TABLE IF NOT EXISTS parent_students (
  parent_id  INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  student_id INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  PRIMARY KEY (parent_id, student_id)
);

-- معلم فقط کلاس‌های خودش را می‌بیند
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
  audience   TEXT NOT NULL DEFAULT 'all'
             CHECK (audience IN ('all', 'principal', 'teacher', 'student', 'parent')),
  created_at DATE NOT NULL DEFAULT CURRENT_DATE
);
