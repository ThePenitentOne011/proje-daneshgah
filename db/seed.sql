-- Demo seed, rebuilt from zero. Run once after schema.sql on an empty database.
-- Accounts: modir/modir123, moallem1..moallem5/moallem123 (one teacher per subject),
-- danesh1..danesh60/123456 (30 per class), parents 09120000001..09120000060 by OTP.
-- Attendance dates are relative to the run date so "today" works on demo day.

INSERT INTO users (id, role, name, username, password_hash, phone) VALUES
  (1, 'principal', 'مدیر', 'modir', 'scrypt$6d6f6469722d73616c742d32303236$3c52513eb855ab3798208d4065ee8853f73c723dd19b8f174f9efcb0a369769c7a90647590202ac73f6112fc1e15f0bd775540108505478cc4a4a6be4088d058', NULL),
  (2, 'teacher', 'معلم ۱', 'moallem1', 'scrypt$6d6f616c6c656d2d73616c742d3236$5d12d3634396702dff957c21bb7b0a083605794439180aaf4dab9c35ffc2b5bf01990a507d031987d5b49bb95c1946ccc07e76a6efc76568d9663695ad8e4134', NULL),
  (3, 'teacher', 'معلم ۲', 'moallem2', 'scrypt$6d6f616c6c656d2d73616c742d3236$5d12d3634396702dff957c21bb7b0a083605794439180aaf4dab9c35ffc2b5bf01990a507d031987d5b49bb95c1946ccc07e76a6efc76568d9663695ad8e4134', NULL),
  (4, 'teacher', 'معلم ۳', 'moallem3', 'scrypt$6d6f616c6c656d2d73616c742d3236$5d12d3634396702dff957c21bb7b0a083605794439180aaf4dab9c35ffc2b5bf01990a507d031987d5b49bb95c1946ccc07e76a6efc76568d9663695ad8e4134', NULL),
  (5, 'teacher', 'معلم ۴', 'moallem4', 'scrypt$6d6f616c6c656d2d73616c742d3236$5d12d3634396702dff957c21bb7b0a083605794439180aaf4dab9c35ffc2b5bf01990a507d031987d5b49bb95c1946ccc07e76a6efc76568d9663695ad8e4134', NULL),
  (6, 'teacher', 'معلم ۵', 'moallem5', 'scrypt$6d6f616c6c656d2d73616c742d3236$5d12d3634396702dff957c21bb7b0a083605794439180aaf4dab9c35ffc2b5bf01990a507d031987d5b49bb95c1946ccc07e76a6efc76568d9663695ad8e4134', NULL);

-- 30 students per class: دانش‌آموز ۱..۳۰ in class 1, ۳۱..۶۰ in class 2.
INSERT INTO users (role, name, username, password_hash)
SELECT 'student',
       'دانش‌آموز ' || translate(n::text, '0123456789', '۰۱۲۳۴۵۶۷۸۹'),
       'danesh' || n,
       'scrypt$64616e6573682d73616c742d32303236$522f174d08d04e391bb862f437ba4d03f2d8bdfa5417a2bf2e41e1b587eb3446a3dc6cfea357636576d6f7fbd42f3bf60558adb850403b85fa40377426f06385'
FROM generate_series(1, 60) AS n;

INSERT INTO users (role, name, phone)
SELECT 'parent',
       'والدین دانش‌آموز ' || translate(n::text, '0123456789', '۰۱۲۳۴۵۶۷۸۹'),
       '0912' || lpad(n::text, 7, '0')
FROM generate_series(1, 60) AS n;

INSERT INTO classes (id, name, grade_level) VALUES
  (1, 'هفتم الف', 7),
  (2, 'هشتم ب', 8);

INSERT INTO teacher_classes (teacher_id, class_id) SELECT t.id, c.id FROM users t CROSS JOIN classes c WHERE t.username IN ('moallem1','moallem2','moallem3','moallem4','moallem5');

INSERT INTO students (user_id, class_id, student_code)
SELECT u.id, CASE WHEN n <= 30 THEN 1 ELSE 2 END,
       ((CASE WHEN n <= 30 THEN 1 ELSE 2 END) * 1000 + ((n - 1) % 30) + 1)::text
FROM generate_series(1, 60) AS n
JOIN users u ON u.username = 'danesh' || n;

INSERT INTO parent_students (parent_id, student_id)
SELECT p.id, su.id
FROM generate_series(1, 60) AS n
JOIN users su ON su.username = 'danesh' || n
JOIN users p ON p.role = 'parent'
  AND p.name = 'والدین دانش‌آموز ' || translate(n::text, '0123456789', '۰۱۲۳۴۵۶۷۸۹');

INSERT INTO subjects (id, name) VALUES
  (1, 'ریاضی'), (2, 'علوم'), (3, 'فارسی'), (4, 'زبان انگلیسی'), (5, 'مطالعات اجتماعی');

INSERT INTO teacher_subjects (teacher_id, subject_id) VALUES
  (2, 1), (3, 2), (4, 3), (5, 4), (6, 5);

INSERT INTO attendance (student_id, date, status, excuse_reason)
SELECT s.user_id,
       CURRENT_DATE + d.offset_days,
       CASE
         WHEN (s.user_id * 2 + d.offset_days) % 13 = 5 THEN 'absent'
         WHEN (s.user_id - d.offset_days) % 7 = 0 THEN 'late'
         ELSE 'present'
       END,
       CASE WHEN (s.user_id * 2 + d.offset_days) % 13 = 5 AND d.offset_days < 0 THEN 'بیماری' END
FROM students s
CROSS JOIN (SELECT generate_series(-6, 0) AS offset_days) d;

INSERT INTO grades (student_id, subject_id, score, term, recorded_by, recorded_at)
SELECT s.user_id,
       sub.id,
       LEAST(20, 12 + ((s.user_id * 3 + sub.id * 7) % 17) * 0.5),
       'نیمسال اول',
       (SELECT ts.teacher_id FROM teacher_subjects ts WHERE ts.subject_id = sub.id),
       CURRENT_DATE - sub.id
FROM students s
CROSS JOIN subjects sub;

INSERT INTO homework (class_id, subject_id, title, due_date) VALUES
  (1, 1, 'تمرین‌های صفحه ۴۵ کتاب', CURRENT_DATE + 1),
  (1, 2, 'خلاصه فصل سوم در یک صفحه', CURRENT_DATE + 2),
  (2, 4, 'حفظ لغت‌های درس چهارم', CURRENT_DATE + 1),
  (2, 3, 'انشا با موضوع «مدرسه من»', CURRENT_DATE + 3);

INSERT INTO announcements (title, body, audience, created_at) VALUES
  ('جلسه اولیا و مربیان', 'جلسه اولیا و مربیان هفته آینده روز سه‌شنبه ساعت ۱۶ در سالن مدرسه برگزار می‌شود. حضور یکی از والدین کافی است.', 'parent', CURRENT_DATE - 1),
  ('شروع امتحان‌های نیمسال اول', 'امتحان‌های نیمسال اول از دو هفته دیگر شروع می‌شود. برنامه دقیق امتحان‌ها به‌زودی اعلام می‌شود.', 'all', CURRENT_DATE - 2),
  ('مسابقه کتاب‌خوانی', 'دانش‌آموزان علاقه‌مند برای شرکت در مسابقه کتاب‌خوانی تا پایان هفته به دفتر مدرسه مراجعه کنند.', 'student', CURRENT_DATE - 4);

SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));
SELECT setval('classes_id_seq', (SELECT MAX(id) FROM classes));
SELECT setval('subjects_id_seq', (SELECT MAX(id) FROM subjects));

-- Weekly schedule demo: rotation offset per class, so no teacher is double-booked.
INSERT INTO schedule_lessons (class_id, subject_id, day, period)
SELECT c.id, ((d.day + p.period + (c.id - 1) * 2) % 5) + 1, d.day, p.period
FROM classes c
CROSS JOIN generate_series(0, 5) AS d(day)
CROSS JOIN generate_series(1, 5) AS p(period)
WHERE NOT (d.day = 5 AND p.period = 5);
