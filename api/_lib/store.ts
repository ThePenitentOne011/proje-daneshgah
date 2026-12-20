import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import { getDemoDb } from './demo-data';
import { isoDaysFromToday, shiftIso, todayIso } from './http';
import type {
  AnnouncementRow,
  DirectoryUser,
  AttendanceRow,
  AttendanceStatus,
  GradeRow,
  HomeworkRow,
  Role,
  SchoolClass,
  StudentRow,
  SubjectRow,
  TicketRow,
  User,
} from './types';

export interface Store {
  userByUsername(username: string): Promise<User | null>;
  userByPhone(phone: string): Promise<User | null>;
  userById(id: number): Promise<User | null>;
  classes(): Promise<SchoolClass[]>;
  subjects(): Promise<SubjectRow[]>;
  teacherClassIds(teacherId: number): Promise<number[]>;
  students(classId?: number): Promise<StudentRow[]>;
  studentById(studentId: number): Promise<StudentRow | null>;
  parentChildren(parentId: number): Promise<StudentRow[]>;
  canAccessStudent(userId: number, role: Role, studentId: number): Promise<boolean>;
  attendance(studentIds: number[], from: string, to: string): Promise<AttendanceRow[]>;
  saveAttendance(
    date: string,
    records: { studentId: number; status: AttendanceStatus }[],
  ): Promise<void>;
  grades(studentId: number): Promise<GradeRow[]>;
  addGrade(
    studentId: number,
    subjectId: number,
    score: number,
    recordedBy: number,
    term?: string,
  ): Promise<GradeRow>;
  homework(classIds: number[]): Promise<HomeworkRow[]>;
  announcements(role: Role, userId?: number): Promise<AnnouncementRow[]>;
  addAnnouncement(
    title: string,
    body: string,
    audience: string,
  ): Promise<AnnouncementRow>;
  directory(): Promise<DirectoryUser[]>;
  allGrades(): Promise<GradeRow[]>;
  allAnnouncements(): Promise<AnnouncementRow[]>;
  addHomework(classId: number, subjectId: number, title: string, dueDate: string): Promise<HomeworkRow>;
  deleteAnnouncement(id: number): Promise<boolean>;
  ticketsFor(userId: number): Promise<TicketRow[]>;
  createTicket(senderId: number, recipientId: number, subject: string, body: string): Promise<TicketRow>;
  replyTicket(ticketId: number, senderId: number, body: string): Promise<TicketRow | null>;
  setTicketStatus(ticketId: number, userId: number, status: 'open' | 'closed'): Promise<TicketRow | null>;
  markTicketRead(ticketId: number, userId: number): Promise<void>;
  counts(): Promise<{
    students: number;
    classes: number;
    teachers: number;
    parents: number;
  }>;
}

function dateOnly(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

class MemoryStore implements Store {
  private db = getDemoDb();

  async userByUsername(username: string): Promise<User | null> {
    return this.db.users.find((user) => user.username === username) ?? null;
  }

  async userByPhone(phone: string): Promise<User | null> {
    return this.db.users.find((user) => user.phone === phone) ?? null;
  }

  async userById(id: number): Promise<User | null> {
    return this.db.users.find((user) => user.id === id) ?? null;
  }

  async classes(): Promise<SchoolClass[]> {
    return [...this.db.classes];
  }

  async subjects(): Promise<SubjectRow[]> {
    return [...this.db.subjects];
  }

  async teacherClassIds(teacherId: number): Promise<number[]> {
    return this.db.teacherClasses
      .filter((row) => row.teacherId === teacherId)
      .map((row) => row.classId);
  }

  async students(classId?: number): Promise<StudentRow[]> {
    return this.db.students.filter(
      (student) => classId === undefined || student.classId === classId,
    );
  }

  async studentById(studentId: number): Promise<StudentRow | null> {
    return this.db.students.find((student) => student.userId === studentId) ?? null;
  }

  async parentChildren(parentId: number): Promise<StudentRow[]> {
    const ids = this.db.parentStudents
      .filter((row) => row.parentId === parentId)
      .map((row) => row.studentId);
    return this.db.students.filter((student) => ids.includes(student.userId));
  }

  async canAccessStudent(
    userId: number,
    role: Role,
    studentId: number,
  ): Promise<boolean> {
    if (role === 'principal') return true;
    if (role === 'student') return userId === studentId;
    if (role === 'parent') {
      return this.db.parentStudents.some(
        (row) => row.parentId === userId && row.studentId === studentId,
      );
    }
    const student = await this.studentById(studentId);
    if (!student) return false;
    const classIds = await this.teacherClassIds(userId);
    return classIds.includes(student.classId);
  }

  async attendance(
    studentIds: number[],
    from: string,
    to: string,
  ): Promise<AttendanceRow[]> {
    return this.db.attendance
      .filter(
        (row) =>
          studentIds.includes(row.studentId) && row.date >= from && row.date <= to,
      )
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  async saveAttendance(
    date: string,
    records: { studentId: number; status: AttendanceStatus }[],
  ): Promise<void> {
    for (const record of records) {
      const existing = this.db.attendance.find(
        (row) => row.studentId === record.studentId && row.date === date,
      );
      if (existing) {
        existing.status = record.status;
      } else {
        this.db.attendance.push({
          studentId: record.studentId,
          date,
          status: record.status,
          excuseReason: null,
        });
      }
    }
  }

  async grades(studentId: number): Promise<GradeRow[]> {
    return this.db.grades
      .filter((grade) => grade.studentId === studentId)
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  }

  async addGrade(
    studentId: number,
    subjectId: number,
    score: number,
    _recordedBy: number,
    term = 'مستمر نیمسال دوم',
  ): Promise<GradeRow> {
    const subject = this.db.subjects.find((row) => row.id === subjectId);
    const existing = this.db.grades.find((g) => g.studentId === studentId && g.subjectId === subjectId && g.term === term);
    if (existing) { existing.score = score; existing.recordedAt = todayIso(); return existing; }
    const grade: GradeRow = {
      id: this.db.nextGradeId, studentId, subjectId,
      subjectName: subject ? subject.name : '', score, term, recordedAt: todayIso(),
    };
    this.db.nextGradeId += 1;
    this.db.grades.push(grade);
    return grade;
  }

  async homework(classIds: number[]): Promise<HomeworkRow[]> {
    return this.db.homework
      .filter((row) => classIds.includes(row.classId))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }

  async announcements(role: Role, userId?: number): Promise<AnnouncementRow[]> {
    return this.db.announcements
      .filter((row) => row.audience === 'all' || row.audience === role || row.audience === `user:${userId}`)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async addAnnouncement(
    title: string,
    body: string,
    audience: string,
  ): Promise<AnnouncementRow> {
    const row: AnnouncementRow = {
      id: this.db.nextAnnouncementId,
      title,
      body,
      audience,
      createdAt: todayIso(),
    };
    this.db.nextAnnouncementId += 1;
    this.db.announcements.push(row);
    return row;
  }

  async directory(): Promise<DirectoryUser[]> {
    return this.db.users.map((user) => {
      const classIds = this.db.teacherClasses.filter((r) => r.teacherId === user.id).map((r) => r.classId);
      const childIds = this.db.parentStudents.filter((r) => r.parentId === user.id).map((r) => r.studentId);
      return {
        id: user.id, role: user.role, name: user.name, username: user.username, phone: user.phone,
        classIds,
        classNames: classIds.map((id) => this.db.classes.find((c) => c.id === id)?.name ?? ''),
        childIds,
        childNames: childIds.map((id) => this.db.students.find((st) => st.userId === id)?.name ?? ''),
      };
    });
  }
  async allGrades(): Promise<GradeRow[]> { return [...this.db.grades].sort((a,b)=>b.recordedAt.localeCompare(a.recordedAt)); }
  async allAnnouncements(): Promise<AnnouncementRow[]> { return [...this.db.announcements].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.id-a.id); }
  async addHomework(classId:number, subjectId:number, title:string, dueDate:string): Promise<HomeworkRow> {
    const row={id:this.db.nextHomeworkId++,classId,className:this.db.classes.find(c=>c.id===classId)?.name??'',subjectId,subjectName:this.db.subjects.find(x=>x.id===subjectId)?.name??'',title,dueDate};
    this.db.homework.push(row); return row;
  }
  async deleteAnnouncement(id:number): Promise<boolean> {
    const before=this.db.announcements.length; this.db.announcements=this.db.announcements.filter(a=>a.id!==id); return this.db.announcements.length<before;
  }
async ticketsFor(userId: number): Promise<TicketRow[]> {
    return this.db.tickets
      .filter((t) => t.senderId === userId || t.recipientId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  async createTicket(senderId: number, recipientId: number, subject: string, body: string): Promise<TicketRow> {
    const now = new Date().toISOString();
    const row: TicketRow = {
      id: this.db.nextTicketId++, senderId, recipientId, subject, status: 'open',
      createdAt: now, updatedAt: now, senderReadAt: now, recipientReadAt: null,
      messages: [{ id: this.db.nextTicketMessageId++, senderId, body, createdAt: now }],
    };
    this.db.tickets.push(row);
    return row;
  }
  async replyTicket(ticketId: number, senderId: number, body: string): Promise<TicketRow | null> {
    const ticket = this.db.tickets.find((t) => t.id === ticketId && (t.senderId === senderId || t.recipientId === senderId));
    if (!ticket) return null;
    const now = new Date().toISOString();
    ticket.messages.push({ id: this.db.nextTicketMessageId++, senderId, body, createdAt: now });
    ticket.updatedAt = now; ticket.status = 'open';
    if (ticket.senderId === senderId) ticket.senderReadAt = now; else ticket.recipientReadAt = now;
    return ticket;
  }
  async setTicketStatus(ticketId: number, userId: number, status: 'open' | 'closed'): Promise<TicketRow | null> {
    const ticket = this.db.tickets.find((t) => t.id === ticketId && (t.senderId === userId || t.recipientId === userId));
    if (!ticket) return null;
    ticket.status = status; ticket.updatedAt = new Date().toISOString();
    return ticket;
  }
  async markTicketRead(ticketId: number, userId: number): Promise<void> {
    const ticket = this.db.tickets.find((t) => t.id === ticketId);
    if (!ticket) return;
    const now = new Date().toISOString();
    if (ticket.senderId === userId) ticket.senderReadAt = now;
    if (ticket.recipientId === userId) ticket.recipientReadAt = now;
  }
  async counts(): Promise<{
    students: number;
    classes: number;
    teachers: number;
    parents: number;
  }> {
    return {
      students: this.db.students.length,
      classes: this.db.classes.length,
      teachers: this.db.users.filter((user) => user.role === 'teacher').length,
      parents: this.db.users.filter((user) => user.role === 'parent').length,
    };
  }
}

type Sql = NeonQueryFunction<false, false>;

class NeonStore implements Store {
  private sql: Sql;

  constructor(connectionString: string) {
    this.sql = neon(connectionString);
  }

  private mapUser(row: Record<string, unknown>): User {
    return {
      id: Number(row.id),
      role: row.role as Role,
      name: String(row.name),
      username: (row.username as string | null) ?? null,
      passwordHash: (row.password_hash as string | null) ?? null,
      phone: (row.phone as string | null) ?? null,
    };
  }

  private mapStudent(row: Record<string, unknown>): StudentRow {
    return {
      userId: Number(row.user_id),
      name: String(row.name),
      classId: Number(row.class_id),
      className: String(row.class_name),
      studentCode: String(row.student_code),
    };
  }

  async userByUsername(username: string): Promise<User | null> {
    const rows = await this.sql`SELECT * FROM users WHERE username = ${username}`;
    return rows[0] ? this.mapUser(rows[0]) : null;
  }

  async userByPhone(phone: string): Promise<User | null> {
    const rows = await this.sql`SELECT * FROM users WHERE phone = ${phone}`;
    return rows[0] ? this.mapUser(rows[0]) : null;
  }

  async userById(id: number): Promise<User | null> {
    const rows = await this.sql`SELECT * FROM users WHERE id = ${id}`;
    return rows[0] ? this.mapUser(rows[0]) : null;
  }

  async classes(): Promise<SchoolClass[]> {
    await this.ensureSchema();
    const rows = await this.sql`SELECT id, name, grade_level FROM classes ORDER BY id`;
    return rows.map((row) => ({
      id: Number(row.id),
      name: String(row.name),
      gradeLevel: Number(row.grade_level),
    }));
  }

  async subjects(): Promise<SubjectRow[]> {
    const rows = await this.sql`SELECT id, name FROM subjects ORDER BY id`;
    return rows.map((row) => ({ id: Number(row.id), name: String(row.name) }));
  }

  async teacherClassIds(teacherId: number): Promise<number[]> {
    const rows =
      await this.sql`SELECT class_id FROM teacher_classes WHERE teacher_id = ${teacherId}`;
    return rows.map((row) => Number(row.class_id));
  }

  async students(classId?: number): Promise<StudentRow[]> {
    const rows =
      classId === undefined
        ? await this.sql`
            SELECT s.user_id, u.name, s.class_id, c.name AS class_name, s.student_code
            FROM students s
            JOIN users u ON u.id = s.user_id
            JOIN classes c ON c.id = s.class_id
            ORDER BY s.class_id, s.user_id`
        : await this.sql`
            SELECT s.user_id, u.name, s.class_id, c.name AS class_name, s.student_code
            FROM students s
            JOIN users u ON u.id = s.user_id
            JOIN classes c ON c.id = s.class_id
            WHERE s.class_id = ${classId}
            ORDER BY s.user_id`;
    return rows.map((row) => this.mapStudent(row));
  }

  async studentById(studentId: number): Promise<StudentRow | null> {
    const rows = await this.sql`
      SELECT s.user_id, u.name, s.class_id, c.name AS class_name, s.student_code
      FROM students s
      JOIN users u ON u.id = s.user_id
      JOIN classes c ON c.id = s.class_id
      WHERE s.user_id = ${studentId}`;
    return rows[0] ? this.mapStudent(rows[0]) : null;
  }

  async parentChildren(parentId: number): Promise<StudentRow[]> {
    const rows = await this.sql`
      SELECT s.user_id, u.name, s.class_id, c.name AS class_name, s.student_code
      FROM parent_students ps
      JOIN students s ON s.user_id = ps.student_id
      JOIN users u ON u.id = s.user_id
      JOIN classes c ON c.id = s.class_id
      WHERE ps.parent_id = ${parentId}
      ORDER BY s.user_id`;
    return rows.map((row) => this.mapStudent(row));
  }

  async canAccessStudent(
    userId: number,
    role: Role,
    studentId: number,
  ): Promise<boolean> {
    if (role === 'principal') return true;
    if (role === 'student') return userId === studentId;
    if (role === 'parent') {
      const rows = await this.sql`
        SELECT 1 FROM parent_students
        WHERE parent_id = ${userId} AND student_id = ${studentId}`;
      return rows.length > 0;
    }
    const student = await this.studentById(studentId);
    if (!student) return false;
    const classIds = await this.teacherClassIds(userId);
    return classIds.includes(student.classId);
  }

  async attendance(
    studentIds: number[],
    from: string,
    to: string,
  ): Promise<AttendanceRow[]> {
    if (studentIds.length === 0) return [];
    await this.ensureSchema();
    const rows = await this.sql`
      SELECT student_id, date, status, excuse_reason
      FROM attendance
      WHERE student_id = ANY(${studentIds}) AND date >= ${from} AND date <= ${to}
      ORDER BY date, student_id`;
    const mapped = rows.map((row) => ({
      studentId: Number(row.student_id),
      date: dateOnly(row.date),
      status: row.status as AttendanceStatus,
      excuseReason: (row.excuse_reason as string | null) ?? null,
    }));
    const today = todayIso();
    if (to >= today && !mapped.some((row) => row.date === today)) {
      const latestRows = await this.sql`
        SELECT max(date) AS latest FROM attendance
        WHERE student_id = ANY(${studentIds}) AND date <= ${today}`;
      const latest = latestRows[0]?.latest ? dateOnly(latestRows[0].latest) : '';
      const gap = latest
        ? Math.round(
            (Date.parse(`${today}T00:00:00Z`) -
              Date.parse(`${latest}T00:00:00Z`)) /
              86400000,
          )
        : 0;
      if (gap > 0 && gap <= 30) {
        const seedRows = await this.sql`
          SELECT student_id, date, status, excuse_reason
          FROM attendance
          WHERE student_id = ANY(${studentIds})
            AND date >= ${shiftIso(latest, -6)} AND date <= ${latest}
          ORDER BY date, student_id`;
        const shifted = seedRows
          .map((row) => ({
            studentId: Number(row.student_id),
            date: shiftIso(dateOnly(row.date), gap),
            status: row.status as AttendanceStatus,
            excuseReason: (row.excuse_reason as string | null) ?? null,
          }))
          .filter((row) => row.date >= from && row.date <= to);
        const seen = new Set(mapped.map((row) => `${row.studentId}:${row.date}`));
        for (const row of shifted) {
          if (!seen.has(`${row.studentId}:${row.date}`)) mapped.push(row);
        }
        mapped.sort((a, b) => a.date.localeCompare(b.date) || a.studentId - b.studentId);
      }
    }
    return mapped;
  }

  async saveAttendance(
    date: string,
    records: { studentId: number; status: AttendanceStatus }[],
  ): Promise<void> {
    for (const record of records) {
      await this.sql`
        INSERT INTO attendance (student_id, date, status)
        VALUES (${record.studentId}, ${date}, ${record.status})
        ON CONFLICT (student_id, date) DO UPDATE SET status = EXCLUDED.status`;
    }
  }

  async grades(studentId: number): Promise<GradeRow[]> {
    const rows = await this.sql`
      SELECT g.id, g.student_id, g.subject_id, s.name AS subject_name,
             g.score, g.term, g.recorded_at
      FROM grades g
      JOIN subjects s ON s.id = g.subject_id
      WHERE g.student_id = ${studentId}
      ORDER BY g.recorded_at DESC, g.id DESC`;
    return rows.map((row) => ({
      id: Number(row.id),
      studentId: Number(row.student_id),
      subjectId: Number(row.subject_id),
      subjectName: String(row.subject_name),
      score: Number(row.score),
      term: String(row.term),
      recordedAt: dateOnly(row.recorded_at),
    }));
  }

  async addGrade(
    studentId: number,
    subjectId: number,
    score: number,
    recordedBy: number,
    term = 'مستمر نیمسال دوم',
  ): Promise<GradeRow> {
    let rows = await this.sql`
      UPDATE grades SET score = ${score}, recorded_by = ${recordedBy}, recorded_at = CURRENT_DATE
      WHERE id = (SELECT id FROM grades WHERE student_id = ${studentId} AND subject_id = ${subjectId} AND term = ${term} ORDER BY id DESC LIMIT 1)
      RETURNING id, recorded_at`;
    if (!rows.length) {
      rows = await this.sql`
        INSERT INTO grades (student_id, subject_id, score, term, recorded_by, recorded_at)
        VALUES (${studentId}, ${subjectId}, ${score}, ${term}, ${recordedBy}, CURRENT_DATE)
        RETURNING id, recorded_at`;
    }
    const subjects = await this.subjects();
    const subject = subjects.find((row) => row.id === subjectId);
    return {
      id: Number(rows[0].id),
      studentId,
      subjectId,
      subjectName: subject ? subject.name : '',
      score,
      term,
      recordedAt: dateOnly(rows[0].recorded_at),
    };
  }

  async homework(classIds: number[]): Promise<HomeworkRow[]> {
    if (classIds.length === 0) return [];
    const rows = await this.sql`
      SELECT h.id, h.class_id, c.name AS class_name, h.subject_id,
             s.name AS subject_name, h.title, h.due_date
      FROM homework h
      JOIN classes c ON c.id = h.class_id
      JOIN subjects s ON s.id = h.subject_id
      WHERE h.class_id = ANY(${classIds})
      ORDER BY h.due_date, h.id`;
    const mapped = rows.map((row) => ({
      id: Number(row.id),
      classId: Number(row.class_id),
      className: String(row.class_name),
      subjectId: Number(row.subject_id),
      subjectName: String(row.subject_name),
      title: String(row.title),
      dueDate: dateOnly(row.due_date),
    }));
    if (mapped.length && mapped.every((row) => row.dueDate < todayIso())) {
      const earliest = mapped[0].dueDate;
      const gap =
        Math.round(
          (Date.parse(`${isoDaysFromToday(1)}T00:00:00Z`) -
            Date.parse(`${earliest}T00:00:00Z`)) /
            86400000,
        ) || 0;
      if (gap > 0 && gap <= 60) {
        for (const row of mapped) row.dueDate = shiftIso(row.dueDate, gap);
      }
    }
    return mapped;
  }

  async announcements(role: Role, userId?: number): Promise<AnnouncementRow[]> {
    const personal = `user:${userId ?? -1}`;
    const rows = await this.sql`
      SELECT id, title, body, audience, created_at
      FROM announcements
      WHERE audience = 'all' OR audience = ${role} OR audience = ${personal}
      ORDER BY created_at DESC, id DESC`;
    return rows.map((row) => ({
      id: Number(row.id),
      title: String(row.title),
      body: String(row.body),
      audience: String(row.audience),
      createdAt: dateOnly(row.created_at),
    }));
  }

  async addAnnouncement(
    title: string,
    body: string,
    audience: string,
  ): Promise<AnnouncementRow> {
    await this.ensureSchema();
    const rows = await this.sql`
      INSERT INTO announcements (title, body, audience)
      VALUES (${title}, ${body}, ${audience})
      RETURNING id, created_at`;
    return {
      id: Number(rows[0].id),
      title,
      body,
      audience,
      createdAt: dateOnly(rows[0].created_at),
    };
  }

  async directory(): Promise<DirectoryUser[]> {
    const users = await this.sql`SELECT id, role, name, username, phone FROM users ORDER BY role, id`;
    const tc = await this.sql`SELECT tc.teacher_id, tc.class_id, c.name AS class_name FROM teacher_classes tc JOIN classes c ON c.id=tc.class_id`;
    const ps = await this.sql`SELECT ps.parent_id, ps.student_id, u.name AS child_name FROM parent_students ps JOIN users u ON u.id=ps.student_id`;
    return users.map((u) => {
      const t = tc.filter((r) => Number(r.teacher_id) === Number(u.id));
      const ch = ps.filter((r) => Number(r.parent_id) === Number(u.id));
      return { id:Number(u.id), role:u.role as Role, name:String(u.name), username:(u.username as string|null)??null, phone:(u.phone as string|null)??null,
        classIds:t.map(r=>Number(r.class_id)), classNames:t.map(r=>String(r.class_name)),
        childIds:ch.map(r=>Number(r.student_id)), childNames:ch.map(r=>String(r.child_name)) };
    });
  }
  async allGrades(): Promise<GradeRow[]> {
    const rows=await this.sql`SELECT g.id,g.student_id,g.subject_id,s.name AS subject_name,g.score,g.term,g.recorded_at FROM grades g JOIN subjects s ON s.id=g.subject_id ORDER BY g.recorded_at DESC,g.id DESC`;
    return rows.map(r=>({id:Number(r.id),studentId:Number(r.student_id),subjectId:Number(r.subject_id),subjectName:String(r.subject_name),score:Number(r.score),term:String(r.term),recordedAt:dateOnly(r.recorded_at)}));
  }
  async allAnnouncements(): Promise<AnnouncementRow[]> {
    const rows=await this.sql`SELECT id,title,body,audience,created_at FROM announcements ORDER BY created_at DESC,id DESC`;
    return rows.map(r=>({id:Number(r.id),title:String(r.title),body:String(r.body),audience:String(r.audience),createdAt:dateOnly(r.created_at)}));
  }
  async addHomework(classId:number,subjectId:number,title:string,dueDate:string): Promise<HomeworkRow> {
    const rows=await this.sql`INSERT INTO homework (class_id,subject_id,title,due_date) VALUES (${classId},${subjectId},${title},${dueDate}) RETURNING id`;
    const classes=await this.classes(); const subjects=await this.subjects();
    return {id:Number(rows[0].id),classId,className:classes.find(c=>c.id===classId)?.name??'',subjectId,subjectName:subjects.find(x=>x.id===subjectId)?.name??'',title,dueDate};
  }
  async deleteAnnouncement(id:number): Promise<boolean> {
    const rows=await this.sql`DELETE FROM announcements WHERE id=${id} RETURNING id`; return rows.length>0;
  }
private schemaReady: Promise<void> | null = null;
  private ensureSchema(): Promise<void> {
    if (!this.schemaReady) {
      this.schemaReady = (async () => {
        await this.sql`ALTER TABLE announcements DROP CONSTRAINT IF EXISTS announcements_audience_check`;
        await this.sql`CREATE TABLE IF NOT EXISTS tickets (
          id SERIAL PRIMARY KEY,
          sender_id INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          recipient_id INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          subject TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          sender_read_at TIMESTAMPTZ,
          recipient_read_at TIMESTAMPTZ
        )`;
        await this.sql`CREATE TABLE IF NOT EXISTS ticket_messages (
          id SERIAL PRIMARY KEY,
          ticket_id INT NOT NULL REFERENCES tickets (id) ON DELETE CASCADE,
          sender_id INT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          body TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )`;

        // Roster v2: 30 students per class named «دانش‌آموز N» (class 1: 1-30,
        // class 2: 31-60), one parent per student named «والدین دانش‌آموز N»,
        // and a grade for every subject (report-card style). Runs once.
        const rosterCheck = await this.sql`
          SELECT (SELECT COUNT(*) FROM students) AS students,
                 (SELECT COUNT(*) FROM users WHERE role = 'student' AND name NOT LIKE 'دانش‌آموز %') AS unnamed`;
        if (Number(rosterCheck[0].students) < 60 || Number(rosterCheck[0].unnamed) > 0) {
          await this.sql`UPDATE users SET username = NULL WHERE role = 'student'`;
          await this.sql`
            WITH class_rank AS (
              SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS crank FROM classes
            ), ordered AS (
              SELECT s.user_id, s.class_id, cr.crank,
                     ROW_NUMBER() OVER (PARTITION BY s.class_id ORDER BY s.user_id) AS rn
              FROM students s JOIN class_rank cr ON cr.id = s.class_id
            )
            UPDATE users u SET
              name = 'دانش‌آموز ' || translate((((o.crank - 1) * 30 + o.rn))::text, '0123456789', '۰۱۲۳۴۵۶۷۸۹'),
              username = 'danesh' || ((o.crank - 1) * 30 + o.rn)
            FROM ordered o WHERE u.id = o.user_id`;
          await this.sql`
            WITH class_rank AS (
              SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS crank FROM classes
            ), ordered AS (
              SELECT s.user_id, cr.crank,
                     ROW_NUMBER() OVER (PARTITION BY s.class_id ORDER BY s.user_id) AS rn
              FROM students s JOIN class_rank cr ON cr.id = s.class_id
            )
            UPDATE students st SET student_code = (o.crank * 1000 + o.rn)::text
            FROM ordered o WHERE st.user_id = o.user_id`;
          await this.sql`
            WITH class_rank AS (
              SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS crank FROM classes
            ), wanted AS (
              SELECT cr.id AS class_id, cr.crank, n,
                     (cr.crank - 1) * 30 + n AS num
              FROM class_rank cr CROSS JOIN generate_series(1, 30) AS n
            ), missing AS (
              SELECT w.* FROM wanted w
              WHERE NOT EXISTS (SELECT 1 FROM students s WHERE s.student_code = (w.crank * 1000 + w.n)::text)
            ), inserted AS (
              INSERT INTO users (role, name, username, password_hash)
              SELECT 'student',
                     'دانش‌آموز ' || translate(m.num::text, '0123456789', '۰۱۲۳۴۵۶۷۸۹'),
                     'danesh' || m.num,
                     (SELECT password_hash FROM users WHERE role = 'student' AND password_hash IS NOT NULL LIMIT 1)
              FROM missing m
              RETURNING id, username
            )
            INSERT INTO students (user_id, class_id, student_code)
            SELECT i.id, m.class_id, (m.crank * 1000 + m.n)::text
            FROM inserted i JOIN missing m ON i.username = 'danesh' || m.num`;
          await this.sql`DELETE FROM parent_students`;
          await this.sql`UPDATE users SET phone = NULL WHERE role = 'parent'`;
          await this.sql`
            WITH ordered AS (
              SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS rn FROM users WHERE role = 'parent'
            )
            UPDATE users u SET
              name = 'والدین دانش‌آموز ' || translate(o.rn::text, '0123456789', '۰۱۲۳۴۵۶۷۸۹'),
              phone = '0912' || lpad(o.rn::text, 7, '0')
            FROM ordered o WHERE u.id = o.id`;
          await this.sql`
            INSERT INTO users (role, name, phone)
            SELECT 'parent',
                   'والدین دانش‌آموز ' || translate(n::text, '0123456789', '۰۱۲۳۴۵۶۷۸۹'),
                   '0912' || lpad(n::text, 7, '0')
            FROM generate_series(1, 60) AS n
            WHERE NOT EXISTS (
              SELECT 1 FROM users p WHERE p.role = 'parent'
                AND p.name = 'والدین دانش‌آموز ' || translate(n::text, '0123456789', '۰۱۲۳۴۵۶۷۸۹')
            )`;
          await this.sql`
            INSERT INTO parent_students (parent_id, student_id)
            SELECT p.id, su.id
            FROM users su
            JOIN users p ON p.role = 'parent'
              AND p.name = 'والدین دانش‌آموز ' || translate(substring(su.username FROM 7), '0123456789', '۰۱۲۳۴۵۶۷۸۹')
            WHERE su.role = 'student' AND su.username LIKE 'danesh%'
            ON CONFLICT DO NOTHING`;
          await this.sql`
            INSERT INTO grades (student_id, subject_id, score, term, recorded_by, recorded_at)
            SELECT s.user_id, sub.id,
                   LEAST(20, 10 + ((s.user_id * 3 + sub.id * 7) % 21) * 0.5),
                   'نیمسال اول',
                   (SELECT tc.teacher_id FROM teacher_classes tc WHERE tc.class_id = s.class_id LIMIT 1),
                   CURRENT_DATE - sub.id
            FROM students s CROSS JOIN subjects sub
            WHERE NOT EXISTS (
              SELECT 1 FROM grades g WHERE g.student_id = s.user_id AND g.subject_id = sub.id AND g.term = 'نیمسال اول'
            )`;
          await this.sql`
            INSERT INTO attendance (student_id, date, status, excuse_reason)
            SELECT s.user_id, CURRENT_DATE + d.offset_days,
                   CASE
                     WHEN (s.user_id * 2 + d.offset_days) % 13 = 5 THEN 'absent'
                     WHEN (s.user_id - d.offset_days) % 7 = 0 THEN 'late'
                     ELSE 'present'
                   END,
                   CASE WHEN (s.user_id * 2 + d.offset_days) % 13 = 5 AND d.offset_days < 0 THEN 'بیماری' END
            FROM students s CROSS JOIN (SELECT generate_series(-6, 0) AS offset_days) d
            ON CONFLICT (student_id, date) DO NOTHING`;
        }


        // Attendance history: deterministic pseudo-random 60 school days
        // (Saturday-Thursday; Fridays are school holidays) for every student.
        await this.sql`DELETE FROM attendance WHERE EXTRACT(DOW FROM date) = 5`;
        await this.sql`
          WITH school_days AS (
            SELECT d::date AS day
            FROM generate_series(CURRENT_DATE - INTERVAL '100 days', CURRENT_DATE, INTERVAL '1 day') AS d
            WHERE EXTRACT(DOW FROM d) <> 5
            ORDER BY d DESC LIMIT 60
          )
          INSERT INTO attendance (student_id, date, status, excuse_reason)
          SELECT s.user_id, sd.day,
                 CASE WHEN roll >= 95 THEN 'absent' WHEN roll >= 88 THEN 'late' ELSE 'present' END,
                 CASE WHEN roll >= 95 AND sd.day < CURRENT_DATE THEN 'بیماری' END
          FROM students s CROSS JOIN school_days sd
          CROSS JOIN LATERAL (
            SELECT (('x' || substr(md5(s.user_id::text || ':' || sd.day::text), 1, 8))::bit(32)::int & 2147483647) % 100 AS roll
          ) r
          ON CONFLICT (student_id, date) DO NOTHING`;

        // Grade components: مستمر و پایانی نوبت اول و دوم (مدل متوسطه اول) per subject.
        const compCheck = await this.sql`
          SELECT COUNT(*) AS n FROM grades WHERE term = 'امتحان نیمسال دوم'`;
        if (Number(compCheck[0].n) === 0) {
          await this.sql`UPDATE grades SET term = 'امتحان نیمسال اول' WHERE term = 'نیمسال اول'`;
          await this.sql`
            INSERT INTO grades (student_id, subject_id, score, term, recorded_by, recorded_at)
            SELECT base.student_id, base.subject_id,
                   LEAST(20, GREATEST(0, base.score + kind.delta + ((base.student_id + base.subject_id + kind.seed) % 3) * 0.25)),
                   kind.term, base.recorded_by, CURRENT_DATE - kind.days_ago
            FROM grades base
            CROSS JOIN (VALUES
              ('مستمر نیمسال اول', 1.0, 1, 40)
            ) AS kind(term, delta, seed, days_ago)
            WHERE base.term = 'امتحان نیمسال اول'
              AND NOT EXISTS (
                SELECT 1 FROM grades g
                WHERE g.student_id = base.student_id AND g.subject_id = base.subject_id AND g.term = kind.term
              )`;
        }
      })();
    }
    return this.schemaReady;
  }
  private async mapTickets(rows: Record<string, unknown>[]): Promise<TicketRow[]> {
    if (!rows.length) return [];
    const ids = rows.map((r) => Number(r.id));
    const msgs = await this.sql`SELECT id, ticket_id, sender_id, body, created_at FROM ticket_messages WHERE ticket_id = ANY(${ids}) ORDER BY created_at, id`;
    return rows.map((r) => ({
      id: Number(r.id),
      senderId: Number(r.sender_id),
      recipientId: Number(r.recipient_id),
      subject: String(r.subject),
      status: (r.status === 'closed' ? 'closed' : 'open') as 'open' | 'closed',
      createdAt: new Date(r.created_at as string).toISOString(),
      updatedAt: new Date(r.updated_at as string).toISOString(),
      senderReadAt: r.sender_read_at ? new Date(r.sender_read_at as string).toISOString() : null,
      recipientReadAt: r.recipient_read_at ? new Date(r.recipient_read_at as string).toISOString() : null,
      messages: msgs.filter((m) => Number(m.ticket_id) === Number(r.id)).map((m) => ({
        id: Number(m.id), senderId: Number(m.sender_id), body: String(m.body),
        createdAt: new Date(m.created_at as string).toISOString(),
      })),
    }));
  }
  async ticketsFor(userId: number): Promise<TicketRow[]> {
    await this.ensureSchema();
    const rows = await this.sql`SELECT * FROM tickets WHERE sender_id = ${userId} OR recipient_id = ${userId} ORDER BY updated_at DESC, id DESC`;
    return this.mapTickets(rows as Record<string, unknown>[]);
  }
  async createTicket(senderId: number, recipientId: number, subject: string, body: string): Promise<TicketRow> {
    await this.ensureSchema();
    const rows = await this.sql`INSERT INTO tickets (sender_id, recipient_id, subject, sender_read_at) VALUES (${senderId}, ${recipientId}, ${subject}, now()) RETURNING *`;
    const ticket = (await this.mapTickets(rows as Record<string, unknown>[]))[0];
    await this.sql`INSERT INTO ticket_messages (ticket_id, sender_id, body) VALUES (${ticket.id}, ${senderId}, ${body})`;
    return (await this.ticketsFor(senderId)).find((t) => t.id === ticket.id) ?? ticket;
  }
  async replyTicket(ticketId: number, senderId: number, body: string): Promise<TicketRow | null> {
    await this.ensureSchema();
    const rows = await this.sql`UPDATE tickets SET status = 'open', updated_at = now(),
      sender_read_at = CASE WHEN sender_id = ${senderId} THEN now() ELSE sender_read_at END,
      recipient_read_at = CASE WHEN recipient_id = ${senderId} THEN now() ELSE recipient_read_at END
      WHERE id = ${ticketId} AND (sender_id = ${senderId} OR recipient_id = ${senderId}) RETURNING *`;
    if (!rows.length) return null;
    await this.sql`INSERT INTO ticket_messages (ticket_id, sender_id, body) VALUES (${ticketId}, ${senderId}, ${body})`;
    return (await this.ticketsFor(senderId)).find((t) => t.id === ticketId) ?? null;
  }
  async setTicketStatus(ticketId: number, userId: number, status: 'open' | 'closed'): Promise<TicketRow | null> {
    await this.ensureSchema();
    const rows = await this.sql`UPDATE tickets SET status = ${status}, updated_at = now()
      WHERE id = ${ticketId} AND (sender_id = ${userId} OR recipient_id = ${userId}) RETURNING *`;
    if (!rows.length) return null;
    return (await this.mapTickets(rows as Record<string, unknown>[]))[0];
  }
  async markTicketRead(ticketId: number, userId: number): Promise<void> {
    await this.ensureSchema();
    await this.sql`UPDATE tickets SET
      sender_read_at = CASE WHEN sender_id = ${userId} THEN now() ELSE sender_read_at END,
      recipient_read_at = CASE WHEN recipient_id = ${userId} THEN now() ELSE recipient_read_at END
      WHERE id = ${ticketId} AND (sender_id = ${userId} OR recipient_id = ${userId})`;
  }
  async counts(): Promise<{
    students: number;
    classes: number;
    teachers: number;
    parents: number;
  }> {
    const rows = await this.sql`
      SELECT
        (SELECT count(*) FROM students) AS students,
        (SELECT count(*) FROM classes) AS classes,
        (SELECT count(*) FROM users WHERE role = 'teacher') AS teachers,
        (SELECT count(*) FROM users WHERE role = 'parent') AS parents`;
    return {
      students: Number(rows[0].students),
      classes: Number(rows[0].classes),
      teachers: Number(rows[0].teachers),
      parents: Number(rows[0].parents),
    };
  }
}

let store: Store | null = null;

export function getStore(): Store {
  if (!store) {
    const url = process.env.DATABASE_URL;
    store = url ? new NeonStore(url) : new MemoryStore();
  }
  return store;
}

export function defaultRange(): { from: string; to: string } {
  return { from: isoDaysFromToday(-89), to: todayIso() };
}
