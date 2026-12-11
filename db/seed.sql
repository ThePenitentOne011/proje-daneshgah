-- داده نمونه برای ارائه دانشگاه — بعد از schema.sql اجرا شود.
-- حساب‌های نمونه (فقط برای ارائه):
--   مدیر:   modir / modir123
--   معلم‌ها: moallem1 و moallem2 / moallem123
--   دانش‌آموزان: danesh1 تا danesh10 / 123456
--   والدین: ورود با موبایل 09120000001 تا 09120000006 و کد یک‌بارمصرف (شبیه‌سازی)
-- رمزها با scrypt هش شده‌اند؛ متن ساده رمز در دیتابیس نیست.
-- تاریخ‌ها نسبت به روز اجرا ساخته می‌شوند تا «وضعیت امروز» در روز ارائه درست باشد.

INSERT INTO users (id, role, name, username, password_hash, phone) VALUES
  (1, 'principal', 'مریم رضایی', 'modir', 'scrypt$7072696e636970616c30303030303030$238040ee1e2dca6bae71101a81a0ee2898abff06040f191914be1fdb06076a398e04e597d20c628b1f43937381d4a8f60445831de53b09d5a2905e642d1e3f82', NULL),
  (2, 'teacher', 'علی محمدی', 'moallem1', 'scrypt$74656163686572313030303030303030$208526d77ee0d36418a27848764a8141d40ae45cfa8655e6d8b1b8071e6c838d6d6b276781ff9b602049f8b4ecb533e59ced9306589de384e97a61e6c98ab26e', NULL),
  (3, 'teacher', 'سارا کریمی', 'moallem2', 'scrypt$74656163686572323030303030303030$4f7a255b14cc2810cf20ea405269bd8e07000f09a8aacad6a5a357541cc9b649d97918d20a1eabfdb98ca5ab2ad21e9f569345f2a8100468f9354448bcfbcdf3', NULL),
  (4, 'student', 'امیر حسینی', 'danesh1', 'scrypt$73747564656e74313030303030303030$982e6883be280d980679db8cd7e57442c4bc1c8a757b48759aba3e2c0f82e09f6ce68501be188c8165cf228ac3be61751e9d4d5a9a886651989358fbfa6a1405', NULL),
  (5, 'student', 'زهرا احمدی', 'danesh2', 'scrypt$73747564656e74323030303030303030$e0e0cb57c1fd80095bd9ced67cc6a3fa70f33a3cd285292027d9accb73676530dc3d12b32302513c6fad4fe3e2ba3b3d664a1a133c95ad876c853fa07ce697de', NULL),
  (6, 'student', 'محمد رضایی', 'danesh3', 'scrypt$73747564656e74333030303030303030$254579dfc7fa8547e3a90aa132858c67b4a9fcfa0e38f61ae7c5e98c04dc28de3009d06c5c053c9278bef4a350efa72d00530e6e65472b8cc409df4bb2ff3486', NULL),
  (7, 'student', 'فاطمه موسوی', 'danesh4', 'scrypt$73747564656e74343030303030303030$1f52adc88c79f871bd5755c04167cd52f26d50e5d92c531b0dd4f1ff87c06cb9c8cd67ce0dadbedb36d25015bfc2a005c12ba11b0c56883fce0fcc580eaea842', NULL),
  (8, 'student', 'علی نجفی', 'danesh5', 'scrypt$73747564656e74353030303030303030$41ca0e9fdf5e70ea12e5d58473eaaea935540eb4e2930fdd4a07f4d49d1c05fb0e494a91420fd085e81529c2a80b2274e6017a8c3e8f1a013109a89ddeaf0653', NULL),
  (9, 'student', 'سارا حسینی', 'danesh6', 'scrypt$73747564656e74363030303030303030$5b3765b22e0219bde57b646b9b330c4f69737ae381e5338ee79e489f51e2366430671f38b079e70d8360be7251d7aa568ce0c0465db1a8f7af6a04ade6c7e3a1', NULL),
  (10, 'student', 'رضا کریمی', 'danesh7', 'scrypt$73747564656e74373030303030303030$4bcd875601de3c34e1a2e15ba1309189b4b5380407772e1498bde92e7dcb3a46127f719d06d4874169a1746b92c69e64c1fb1472e570412c00f63c3712b850a0', NULL),
  (11, 'student', 'مریم صادقی', 'danesh8', 'scrypt$73747564656e74383030303030303030$2440c19034506327f6b4e320fd55d636ed50679aed3418755254b629e5e9e4f8e588acb8b00201ec1bab9f695356032f4fca6ff6286b9dc5682092ee13da82c5', NULL),
  (12, 'student', 'حسین عزیزی', 'danesh9', 'scrypt$73747564656e74393030303030303030$d6e4a2b0b67a314ec528cd069f5e654a44da963a77c53f7e4e257d8d6a035f98a3e1f22c4c787308938ed307fc0ebc75ebaaf21e11d3fd801b573e3823341726', NULL),
  (13, 'student', 'نگار جلالی', 'danesh10', 'scrypt$73747564656e74583030303030303030$5c3739ce40d5ad50d0066240e9534f6a0a824a1bac4387709ea8130fee378c8da42f74bc0189dc0da1c1423baae85d9d4583657be670df2088d280fcd075fe15', NULL),
  (14, 'parent', 'حسن حسینی', NULL, NULL, '09120000001'),
  (15, 'parent', 'زهره احمدی', NULL, NULL, '09120000002'),
  (16, 'parent', 'کریم رضایی', NULL, NULL, '09120000003'),
  (17, 'parent', 'لیلا کریمی', NULL, NULL, '09120000004'),
  (18, 'parent', 'مهدی صادقی', NULL, NULL, '09120000005'),
  (19, 'parent', 'نسرین جلالی', NULL, NULL, '09120000006')
ON CONFLICT (id) DO NOTHING;

INSERT INTO classes (id, name, grade_level) VALUES
  (1, 'هفتم الف', 7),
  (2, 'هشتم ب', 8)
ON CONFLICT (id) DO NOTHING;

INSERT INTO teacher_classes (teacher_id, class_id) VALUES (2, 1), (3, 2)
ON CONFLICT DO NOTHING;

INSERT INTO students (user_id, class_id, student_code) VALUES
  (4, 1, '1001'), (5, 1, '1002'), (6, 1, '1003'), (7, 1, '1004'), (8, 1, '1005'),
  (9, 2, '2001'), (10, 2, '2002'), (11, 2, '2003'), (12, 2, '2004'), (13, 2, '2005')
ON CONFLICT (user_id) DO NOTHING;

-- والد ۱۴ دو فرزند دارد (امیر و سارا)
INSERT INTO parent_students (parent_id, student_id) VALUES
  (14, 4), (14, 9), (15, 5), (16, 6), (17, 10), (18, 11), (19, 13)
ON CONFLICT DO NOTHING;

INSERT INTO subjects (id, name) VALUES
  (1, 'ریاضی'), (2, 'علوم'), (3, 'فارسی'), (4, 'زبان انگلیسی'), (5, 'مطالعات اجتماعی')
ON CONFLICT (id) DO NOTHING;

-- حضور و غیاب یک هفته گذشته تا امروز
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
CROSS JOIN (SELECT generate_series(-6, 0) AS offset_days) d
ON CONFLICT (student_id, date) DO NOTHING;

-- نمره‌های پنج درس برای هر دانش‌آموز (از ۲۰)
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
  ('جلسه اولیا و مربیان',
   'جلسه اولیا و مربیان هفته آینده روز سه‌شنبه ساعت ۱۶ در سالن مدرسه برگزار می‌شود. حضور یکی از والدین کافی است.',
   'parent', CURRENT_DATE - 1),
  ('شروع امتحان‌های نیمسال اول',
   'امتحان‌های نیمسال اول از دو هفته دیگر شروع می‌شود. برنامه دقیق امتحان‌ها به‌زودی اعلام می‌شود.',
   'all', CURRENT_DATE - 2),
  ('مسابقه کتاب‌خوانی',
   'دانش‌آموزان علاقه‌مند برای شرکت در مسابقه کتاب‌خوانی تا پایان هفته به دفتر مدرسه مراجعه کنند.',
   'student', CURRENT_DATE - 4);

-- هم‌گام‌سازی شمارنده شناسه‌ها بعد از درج دستی
SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));
SELECT setval('classes_id_seq', (SELECT MAX(id) FROM classes));
SELECT setval('subjects_id_seq', (SELECT MAX(id) FROM subjects));
