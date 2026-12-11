/**
 * لایه دسترسی به داده.
 *
 * دو پیاده‌سازی پشت یک رابط واحد:
 *  - حالت دمو: وقتی DATABASE_URL تنظیم نشده، داده نمونه داخلی استفاده می‌شود
 *    تا سایت بلافاصله بعد از دیپلوی روی Vercel کار کند.
 *  - حالت Neon: وقتی DATABASE_URL باشد، همه‌چیز از PostgreSQL خوانده/نوشته می‌شود.
 *
 * قانون دسترسی (والدین فقط فرزند خودشان، معلم فقط کلاس خودش و...) در همین لایه
 * و در هندلرها چک می‌شود، نه فقط در فرانت‌اند.
 */
import { neon } from '@neondatabase/serverless';
import {
  demoAnnouncements,
  demoAttendance,
  demoClasses,
  demoGrades,
  demoHomework,
  demoParentStudents,
  demoStudents,
  demoSubjects,
  demoTeacherClasses,
  demoUsers,
} from './demo-data';
import { toDateIso } from './http';
import type {
  AnnouncementRow,
  AttendanceRow,
  AttendanceStatus,
  AuthUser,
  ClassRow,
  GradeRow,
  HomeworkRow,
  Role,
  StudentInfo,
  SubjectRow,
  UserRow,
} from './types';

export interface AttendanceInput {
  studentId: number;
  date: string;
  status: AttendanceStatus;
  excuseReason: string | null;
}

export interface Store {
  mode: 'demo' | 'neon';
  findUserByUsername(username: string): Promise<UserRow | null>;
  findUserByPhone(phone: string): Promise<UserRow | null>;
  findUserById(id: number): Promise<UserRow | null>;
  listClasses(): Promise<ClassRow[]>;
  teacherClassIds(teacherId: number): Promise<number[]>;
  listStudents(classIds?: number[]): Promise<StudentInfo[]>;
  parentChildIds(parentId: number): Promise<number[]>;
  /** شناسه دانش‌آموزانی که این کاربر اجازه دیدنشان را دارد. */
  accessibleStudentIds(user: AuthUser): Promise<number[]>;
  getAttendance(
    studentIds: number[],
    opts?: { from?: string; to?: string; date?: string },
  ): Promise<AttendanceRow[]>;
  upsertAttendance(records: AttendanceInput[]): Promise<void>;
  getGrades(studentIds: number[]): Promise<GradeRow[]>;
  addGrade(input: {
    studentId: number;
    subjectId: number;
    score: number;
    term: string;
    recordedBy: number;
  }): Promise<GradeRow>;
  getAnnouncements(role: Role): Promise<AnnouncementRow[]>;
  addAnnouncement(input: {
    title: string;
    body: string;
    audience: 'all' | Role;
  }): Promise<AnnouncementRow>;
  getHomework(classIds: number[]): Promise<HomeworkRow[]>;
  listSubjects(): Promise<SubjectRow[]>;
  counts(): Promise<{ students: number; teachers: number; classes: number; parents: number }>;
}

/* ------------------------------ حالت دمو ------------------------------ */

class DemoStore implements Store {
  mode = 'demo' as const;

  async findUserByUsername(username: string): Promise<UserRow | null> {
    return demoUsers.find((u) => u.username === username) ?? null;
  }
  async findUserByPhone(phone: string): Promise<UserRow | null> {
    return demoUsers.find((u) => u.phone === phone && u.role === 'parent') ?? null;
  }
  async findUserById(id: number): Promise<UserRow | null> {
    return demoUsers.find((u) => u.id === id) ?? null;
  }
  async listClasses(): Promise<ClassRow[]> {
    return demoClasses.map((c) => ({
      ...c,
      studentCount: demoStudents.filter((s) => s.classId === c.id).length,
      teacherName:
        demoUsers.find(
          (u) => u.id === demoTeacherClasses.find((tc) => tc.classId === c.id)?.teacherId,
        )?.name ?? null,
    }));
  }
  async teacherClassIds(teacherId: number): Promise<number[]> {
    return demoTeacherClasses.filter((tc) => tc.teacherId === teacherId).map((tc) => tc.classId);
  }
  async listStudents(classIds?: number[]): Promise<StudentInfo[]> {
    return demoStudents.filter((s) => !classIds || classIds.includes(s.classId));
  }
  async parentChildIds(parentId: number): Promise<number[]> {
    return demoParentStudents.filter((p) => p.parentId === parentId).map((p) => p.studentId);
  }
  async accessibleStudentIds(user: AuthUser): Promise<number[]> {
    if (user.role === 'principal') return demoStudents.map((s) => s.id);
    if (user.role === 'student') return [user.id];
    if (user.role === 'parent') return this.parentChildIds(user.id);
    const classIds = await this.teacherClassIds(user.id);
    return demoStudents.filter((s) => classIds.includes(s.classId)).map((s) => s.id);
  }
  async getAttendance(
    studentIds: number[],
    opts: { from?: string; to?: string; date?: string } = {},
  ): Promise<AttendanceRow[]> {
    return demoAttendance
      .filter((a) => studentIds.includes(a.studentId))
      .filter((a) => !opts.date || a.date === opts.date)
      .filter((a) => !opts.from || a.date >= opts.from)
      .filter((a) => !opts.to || a.date <= opts.to)
      .sort((a, b) => b.date.localeCompare(a.date));
  }
  async upsertAttendance(records: AttendanceInput[]): Promise<void> {
    for (const record of records) {
      const existing = demoAttendance.find(
        (a) => a.studentId === record.studentId && a.date === record.date,
      );
      if (existing) {
        existing.status = record.status;
        existing.excuseReason = record.excuseReason;
      } else {
        demoAttendance.push({
          id: Math.max(0, ...demoAttendance.map((a) => a.id)) + 1,
          studentName: demoStudents.find((s) => s.id === record.studentId)?.name,
          ...record,
        });
      }
    }
  }
  async getGrades(studentIds: number[]): Promise<GradeRow[]> {
    return demoGrades
      .filter((g) => studentIds.includes(g.studentId))
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  }
  async addGrade(input: {
    studentId: number;
    subjectId: number;
    score: number;
    term: string;
    recordedBy: number;
  }): Promise<GradeRow> {
    const row: GradeRow = {
      id: Math.max(0, ...demoGrades.map((g) => g.id)) + 1,
      studentId: input.studentId,
      studentName: demoStudents.find((s) => s.id === input.studentId)?.name,
      subjectId: input.subjectId,
      subjectName: demoSubjects.find((s) => s.id === input.subjectId)?.name ?? '',
      score: input.score,
      term: input.term,
      recordedBy: input.recordedBy,
      recordedAt: new Date().toISOString().slice(0, 10),
    };
    demoGrades.unshift(row);
    return row;
  }
  async getAnnouncements(role: Role): Promise<AnnouncementRow[]> {
    return demoAnnouncements
      .filter((a) => a.audience === 'all' || a.audience === role)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  async addAnnouncement(input: {
    title: string;
    body: string;
    audience: 'all' | Role;
  }): Promise<AnnouncementRow> {
    const row: AnnouncementRow = {
      id: Math.max(0, ...demoAnnouncements.map((a) => a.id)) + 1,
      ...input,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    demoAnnouncements.unshift(row);
    return row;
  }
  async getHomework(classIds: number[]): Promise<HomeworkRow[]> {
    return demoHomework
      .filter((h) => classIds.includes(h.classId))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }
  async listSubjects(): Promise<SubjectRow[]> {
    return demoSubjects;
  }
  async counts() {
    return {
      students: demoUsers.filter((u) => u.role === 'student').length,
      teachers: demoUsers.filter((u) => u.role === 'teacher').length,
      classes: demoClasses.length,
      parents: demoUsers.filter((u) => u.role === 'parent').length,
    };
  }
}

/* ------------------------------ حالت Neon ------------------------------ */

type SqlRow = Record<string, unknown>;

function mapUser(r: SqlRow): UserRow {
  return {
    id: Number(r.id),
    role: r.role as Role,
    name: String(r.name),
    username: (r.username as string) ?? null,
    passwordHash: (r.password_hash as string) ?? null,
    phone: (r.phone as string) ?? null,
  };
}

class NeonStore implements Store {
  mode = 'neon' as const;
  private sql: ReturnType<typeof neon>;

  constructor(connectionString: string) {
    this.sql = neon(connectionString);
  }

  /** اجرای کوئری با پارامترهای جایگاهی ($1, $2, ...) */
  private async query(text: string, params: unknown[] = []): Promise<SqlRow[]> {
    const result = await this.sql.query(text, params);
    return result as SqlRow[];
  }

  /** ساخت عبارت IN با جای‌نگهدار امن. */
  private inList(ids: number[], startAt: number): { text: string; params: number[] } {
    if (ids.length === 0) return { text: '(NULL)', params: [] };
    const placeholders = ids.map((_, i) => `$${startAt + i}`).join(', ');
    return { text: `(${placeholders})`, params: ids };
  }

  async findUserByUsername(username: string): Promise<UserRow | null> {
    const rows = await this.query('SELECT * FROM users WHERE username = $1', [username]);
    return rows[0] ? mapUser(rows[0]) : null;
  }
  async findUserByPhone(phone: string): Promise<UserRow | null> {
    const rows = await this.query(
      "SELECT * FROM users WHERE phone = $1 AND role = 'parent'",
      [phone],
    );
    return rows[0] ? mapUser(rows[0]) : null;
  }
  async findUserById(id: number): Promise<UserRow | null> {
    const rows = await this.query('SELECT * FROM users WHERE id = $1', [id]);
    return rows[0] ? mapUser(rows[0]) : null;
  }
  async listClasses(): Promise<ClassRow[]> {
    const rows = await this.query(
      `SELECT c.id, c.name, c.grade_level,
              COUNT(s.user_id)::int AS student_count,
              (SELECT u.name FROM teacher_classes tc
                 JOIN users u ON u.id = tc.teacher_id
                WHERE tc.class_id = c.id LIMIT 1) AS teacher_name
         FROM classes c
         LEFT JOIN students s ON s.class_id = c.id
        GROUP BY c.id, c.name, c.grade_level
        ORDER BY c.id`,
    );
    return rows.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      gradeLevel: Number(r.grade_level),
      studentCount: Number(r.student_count),
      teacherName: (r.teacher_name as string) ?? null,
    }));
  }
  async teacherClassIds(teacherId: number): Promise<number[]> {
    const rows = await this.query('SELECT class_id FROM teacher_classes WHERE teacher_id = $1', [
      teacherId,
    ]);
    return rows.map((r) => Number(r.class_id));
  }
  async listStudents(classIds?: number[]): Promise<StudentInfo[]> {
    const base = `SELECT u.id, u.name, s.class_id, c.name AS class_name, s.student_code
                    FROM students s
                    JOIN users u ON u.id = s.user_id
                    JOIN classes c ON c.id = s.class_id`;
    let rows: SqlRow[];
    if (classIds && classIds.length > 0) {
      const inList = this.inList(classIds, 1);
      rows = await this.query(`${base} WHERE s.class_id IN ${inList.text} ORDER BY u.id`, inList.params);
    } else if (classIds) {
      return [];
    } else {
      rows = await this.query(`${base} ORDER BY u.id`);
    }
    return rows.map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      classId: Number(r.class_id),
      className: String(r.class_name),
      studentCode: String(r.student_code),
    }));
  }
  async parentChildIds(parentId: number): Promise<number[]> {
    const rows = await this.query('SELECT student_id FROM parent_students WHERE parent_id = $1', [
      parentId,
    ]);
    return rows.map((r) => Number(r.student_id));
  }
  async accessibleStudentIds(user: AuthUser): Promise<number[]> {
    if (user.role === 'principal') {
      const rows = await this.query('SELECT user_id FROM students');
      return rows.map((r) => Number(r.user_id));
    }
    if (user.role === 'student') return [user.id];
    if (user.role === 'parent') return this.parentChildIds(user.id);
    const classIds = await this.teacherClassIds(user.id);
    const students = await this.listStudents(classIds);
    return students.map((s) => s.id);
  }
  async getAttendance(
    studentIds: number[],
    opts: { from?: string; to?: string; date?: string } = {},
  ): Promise<AttendanceRow[]> {
    if (studentIds.length === 0) return [];
    const inList = this.inList(studentIds, 1);
    const params: unknown[] = [...inList.params];
    let where = `a.student_id IN ${inList.text}`;
    if (opts.date) {
      params.push(opts.date);
      where += ` AND a.date = $${params.length}`;
    }
    if (opts.from) {
      params.push(opts.from);
      where += ` AND a.date >= $${params.length}`;
    }
    if (opts.to) {
      params.push(opts.to);
      where += ` AND a.date <= $${params.length}`;
    }
    const rows = await this.query(
      `SELECT a.id, a.student_id, u.name AS student_name, a.date, a.status, a.excuse_reason
         FROM attendance a JOIN users u ON u.id = a.student_id
        WHERE ${where}
        ORDER BY a.date DESC, u.name`,
      params,
    );
    return rows.map((r) => ({
      id: Number(r.id),
      studentId: Number(r.student_id),
      studentName: String(r.student_name),
      date: toDateIso(r.date),
      status: r.status as AttendanceStatus,
      excuseReason: (r.excuse_reason as string) ?? null,
    }));
  }
  async upsertAttendance(records: AttendanceInput[]): Promise<void> {
    for (const record of records) {
      await this.query(
        `INSERT INTO attendance (student_id, date, status, excuse_reason)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (student_id, date)
         DO UPDATE SET status = EXCLUDED.status, excuse_reason = EXCLUDED.excuse_reason`,
        [record.studentId, record.date, record.status, record.excuseReason],
      );
    }
  }
  async getGrades(studentIds: number[]): Promise<GradeRow[]> {
    if (studentIds.length === 0) return [];
    const inList = this.inList(studentIds, 1);
    const rows = await this.query(
      `SELECT g.id, g.student_id, u.name AS student_name, g.subject_id,
              sub.name AS subject_name, g.score, g.term, g.recorded_by, g.recorded_at
         FROM grades g
         JOIN users u ON u.id = g.student_id
         JOIN subjects sub ON sub.id = g.subject_id
        WHERE g.student_id IN ${inList.text}
        ORDER BY g.recorded_at DESC, g.id DESC`,
      inList.params,
    );
    return rows.map((r) => ({
      id: Number(r.id),
      studentId: Number(r.student_id),
      studentName: String(r.student_name),
      subjectId: Number(r.subject_id),
      subjectName: String(r.subject_name),
      score: Number(r.score),
      term: String(r.term),
      recordedBy: r.recorded_by == null ? null : Number(r.recorded_by),
      recordedAt: toDateIso(r.recorded_at),
    }));
  }
  async addGrade(input: {
    studentId: number;
    subjectId: number;
    score: number;
    term: string;
    recordedBy: number;
  }): Promise<GradeRow> {
    const rows = await this.query(
      `INSERT INTO grades (student_id, subject_id, score, term, recorded_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, recorded_at`,
      [input.studentId, input.subjectId, input.score, input.term, input.recordedBy],
    );
    const [student] = await this.query('SELECT name FROM users WHERE id = $1', [input.studentId]);
    const [subject] = await this.query('SELECT name FROM subjects WHERE id = $1', [input.subjectId]);
    return {
      id: Number(rows[0].id),
      studentId: input.studentId,
      studentName: student ? String(student.name) : undefined,
      subjectId: input.subjectId,
      subjectName: subject ? String(subject.name) : '',
      score: input.score,
      term: input.term,
      recordedBy: input.recordedBy,
      recordedAt: toDateIso(rows[0].recorded_at),
    };
  }
  async getAnnouncements(role: Role): Promise<AnnouncementRow[]> {
    const rows = await this.query(
      `SELECT id, title, body, audience, created_at FROM announcements
        WHERE audience = 'all' OR audience = $1
        ORDER BY created_at DESC, id DESC`,
      [role],
    );
    return rows.map((r) => ({
      id: Number(r.id),
      title: String(r.title),
      body: String(r.body),
      audience: r.audience as 'all' | Role,
      createdAt: toDateIso(r.created_at),
    }));
  }
  async addAnnouncement(input: {
    title: string;
    body: string;
    audience: 'all' | Role;
  }): Promise<AnnouncementRow> {
    const rows = await this.query(
      `INSERT INTO announcements (title, body, audience)
       VALUES ($1, $2, $3) RETURNING id, created_at`,
      [input.title, input.body, input.audience],
    );
    return { id: Number(rows[0].id), ...input, createdAt: toDateIso(rows[0].created_at) };
  }
  async getHomework(classIds: number[]): Promise<HomeworkRow[]> {
    if (classIds.length === 0) return [];
    const inList = this.inList(classIds, 1);
    const rows = await this.query(
      `SELECT h.id, h.class_id, c.name AS class_name, sub.name AS subject_name,
              h.title, h.due_date
         FROM homework h
         JOIN classes c ON c.id = h.class_id
         JOIN subjects sub ON sub.id = h.subject_id
        WHERE h.class_id IN ${inList.text}
        ORDER BY h.due_date`,
      inList.params,
    );
    return rows.map((r) => ({
      id: Number(r.id),
      classId: Number(r.class_id),
      className: String(r.class_name),
      subjectName: String(r.subject_name),
      title: String(r.title),
      dueDate: toDateIso(r.due_date),
    }));
  }
  async listSubjects(): Promise<SubjectRow[]> {
    const rows = await this.query('SELECT id, name FROM subjects ORDER BY id');
    return rows.map((r) => ({ id: Number(r.id), name: String(r.name) }));
  }
  async counts() {
    const rows = await this.query(
      `SELECT
         (SELECT COUNT(*) FROM users WHERE role = 'student')::int AS students,
         (SELECT COUNT(*) FROM users WHERE role = 'teacher')::int AS teachers,
         (SELECT COUNT(*) FROM classes)::int AS classes,
         (SELECT COUNT(*) FROM users WHERE role = 'parent')::int AS parents`,
    );
    const r = rows[0];
    return {
      students: Number(r.students),
      teachers: Number(r.teachers),
      classes: Number(r.classes),
      parents: Number(r.parents),
    };
  }
}

/** انتخاب پیاده‌سازی بر اساس وجود DATABASE_URL */
export function getStore(): Store {
  const url = process.env.DATABASE_URL;
  if (url && url.trim().length > 0) return new NeonStore(url);
  return new DemoStore();
}
