-- Demo seed, rebuilt from zero. Run once after schema.sql on an empty database.
-- Accounts: modir/modir123, moallem1 and moallem2/moallem123,
-- danesh1..danesh10/123456, parents 09120000001..09120000006 by OTP.
-- Attendance dates are relative to the run date so "today" works on demo day.

INSERT INTO users (id, role, name, username, password_hash, phone) VALUES
  (1, 'principal', 'مریم رضایی', 'modir', 'scrypt$6d6f6469722d73616c742d32303236$3c52513eb855ab3798208d4065ee8853f73c723dd19b8f174f9efcb0a369769c7a90647590202ac73f6112fc1e15f0bd775540108505478cc4a4a6be4088d058', NULL),
  (2, 'teacher', 'علی محمدی', 'moallem1', 'scrypt$6d6f616c6c656d2d73616c742d3236$5d12d3634396702dff957c21bb7b0a083605794439180aaf4dab9c35ffc2b5bf01990a507d031987d5b49bb95c1946ccc07e76a6efc76568d9663695ad8e4134', NULL),
  (3, 'teacher', 'سارا کریمی', 'moallem2', 'scrypt$6d6f616c6c656d2d73616c742d3236$5d12d3634396702dff957c21bb7b0a083605794439180aaf4dab9c35ffc2b5bf01990a507d031987d5b49bb95c1946ccc07e76a6efc76568d9663695ad8e4134', NULL),
  (4, 'student', 'امیر حسینی', 'danesh1', 'scrypt$64616e6573682d73616c742d32303236$522f174d08d04e391bb862f437ba4d03f2d8bdfa5417a2bf2e41e1b587eb3446a3dc6cfea357636576d6f7fbd42f3bf60558adb850403b85fa40377426f06385', NULL),
  (5, 'student', 'زهرا احمدی', 'danesh2', 'scrypt$64616e6573682d73616c742d32303236$522f174d08d04e391bb862f437ba4d03f2d8bdfa5417a2bf2e41e1b587eb3446a3dc6cfea357636576d6f7fbd42f3bf60558adb850403b85fa40377426f06385', NULL),
  (6, 'student', 'محمد رضایی', 'danesh3', 'scrypt$64616e6573682d73616c742d32303236$522f174d08d04e391bb862f437ba4d03f2d8bdfa5417a2bf2e41e1b587eb3446a3dc6cfea357636576d6f7fbd42f3bf60558adb850403b85fa40377426f06385', NULL),
  (7, 'student', 'فاطمه موسوی', 'danesh4', 'scrypt$64616e6573682d73616c742d32303236$522f174d08d04e391bb862f437ba4d03f2d8bdfa5417a2bf2e41e1b587eb3446a3dc6cfea357636576d6f7fbd42f3bf60558adb850403b85fa40377426f06385', NULL),
  (8, 'student', 'علی نجفی', 'danesh5', 'scrypt$64616e6573682d73616c742d32303236$522f174d08d04e391bb862f437ba4d03f2d8bdfa5417a2bf2e41e1b587eb3446a3dc6cfea357636576d6f7fbd42f3bf60558adb850403b85fa40377426f06385', NULL),
  (9, 'student', 'سارا حسینی', 'danesh6', 'scrypt$64616e6573682d73616c742d32303236$522f174d08d04e391bb862f437ba4d03f2d8bdfa5417a2bf2e41e1b587eb3446a3dc6cfea357636576d6f7fbd42f3bf60558adb850403b85fa40377426f06385', NULL),
  (10, 'student', 'رضا کریمی', 'danesh7', 'scrypt$64616e6573682d73616c742d32303236$522f174d08d04e391bb862f437ba4d03f2d8bdfa5417a2bf2e41e1b587eb3446a3dc6cfea357636576d6f7fbd42f3bf60558adb850403b85fa40377426f06385', NULL),
  (11, 'student', 'مریم صادقی', 'danesh8', 'scrypt$64616e6573682d73616c742d32303236$522f174d08d04e391bb862f437ba4d03f2d8bdfa5417a2bf2e41e1b587eb3446a3dc6cfea357636576d6f7fbd42f3bf60558adb850403b85fa40377426f06385', NULL),
  (12, 'student', 'حسین عزیزی', 'danesh9', 'scrypt$64616e6573682d73616c742d32303236$522f174d08d04e391bb862f437ba4d03f2d8bdfa5417a2bf2e41e1b587eb3446a3dc6cfea357636576d6f7fbd42f3bf60558adb850403b85fa40377426f06385', NULL),
  (13, 'student', 'نگار جلالی', 'danesh10', 'scrypt$64616e6573682d73616c742d32303236$522f174d08d04e391bb862f437ba4d03f2d8bdfa5417a2bf2e41e1b587eb3446a3dc6cfea357636576d6f7fbd42f3bf60558adb850403b85fa40377426f06385', NULL),
  (14, 'parent', 'حسن حسینی', NULL, NULL, '09120000001'),
  (15, 'parent', 'زهره احمدی', NULL, NULL, '09120000002'),
  (16, 'parent', 'کریم رضایی', NULL, NULL, '09120000003'),
  (17, 'parent', 'لیلا کریمی', NULL, NULL, '09120000004'),
  (18, 'parent', 'مهدی صادقی', NULL, NULL, '09120000005'),
  (19, 'parent', 'نسرین جلالی', NULL, NULL, '09120000006');

INSERT INTO classes (id, name, grade_level) VALUES
  (1, 'هفتم الف', 7),
  (2, 'هشتم ب', 8);

INSERT INTO teacher_classes (teacher_id, class_id) VALUES (2, 1), (3, 2);

INSERT INTO students (user_id, class_id, student_code) VALUES
  (4, 1, '1001'), (5, 1, '1002'), (6, 1, '1003'), (7, 1, '1004'), (8, 1, '1005'),
  (9, 2, '2001'), (10, 2, '2002'), (11, 2, '2003'), (12, 2, '2004'), (13, 2, '2005');

INSERT INTO parent_students (parent_id, student_id) VALUES
  (14, 4), (14, 9), (15, 5), (16, 6), (17, 10), (18, 11), (19, 13);

INSERT INTO subjects (id, name) VALUES
  (1, 'ریاضی'), (2, 'علوم'), (3, 'فارسی'), (4, 'زبان انگلیسی'), (5, 'مطالعات اجتماعی');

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
       CASE WHEN s.class_id = 1 THEN 2 ELSE 3 END,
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
