import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import { getDemoDb, SUBJECT_TEACHERS } from './demo-data';
import { isoDaysFromToday, shiftIso, todayIso } from './http';
import type {
  AnnouncementRow,
  AuditRow,
  BackupData,
  CalendarEventRow,
  CalendarEventType,
  DirectoryUser,
  AttendanceRow,
  AttendanceStatus,
  GradeRow,
  HomeworkRow,
  ParentOtpRecord,
  Role,
  ScheduleLessonRow,
  SchoolClass,
  StudentRow,
  SubjectRow,
  TicketRow,
  User,
} from './types';
import { displayLabel, sanitizePersonNames } from './types';

export interface Store {
  userByUsername(username: string): Promise<User | null>;
  userByPhone(phone: string): Promise<User | null>;
  updateParentPhone(
    parentId: number,
    phone: string,
    actorId: number,
  ): Promise<'ok' | 'not-found' | 'duplicate'>;
  getParentOtp(phone: string): Promise<ParentOtpRecord | null>;
  saveParentOtp(record: ParentOtpRecord): Promise<void>;
  deleteParentOtp(phone: string): Promise<void>;
  userById(id: number): Promise<User | null>;
  classes(): Promise<SchoolClass[]>;
  subjects(): Promise<SubjectRow[]>;
  teacherClassIds(teacherId: number): Promise<number[]>;
  teacherSubjectIds(teacherId: number): Promise<number[]>;
  students(classId?: number): Promise<StudentRow[]>;
  studentById(studentId: number): Promise<StudentRow | null>;
  parentChildren(parentId: number): Promise<StudentRow[]>;
  canAccessStudent(userId: number, role: Role, studentId: number): Promise<boolean>;
  attendance(studentIds: number[], from: string, to: string): Promise<AttendanceRow[]>;
  saveAttendance(
    date: string,
    records: { studentId: number; status: AttendanceStatus }[],
    actorId?: number,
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
    actorId?: number,
  ): Promise<AnnouncementRow>;
  directory(): Promise<DirectoryUser[]>;
  allGrades(): Promise<GradeRow[]>;
  allAnnouncements(): Promise<AnnouncementRow[]>;
  addHomework(
    classId: number,
    subjectId: number,
    title: string,
    dueDate: string,
  ): Promise<HomeworkRow>;
  deleteAnnouncement(id: number, actorId?: number): Promise<boolean>;
  calendarEvents(): Promise<CalendarEventRow[]>;
  schedule(): Promise<ScheduleLessonRow[]>;
  saveSchedule(
    lessons: { id: number; day: number; period: number }[],
    actorId: number,
  ): Promise<ScheduleLessonRow[]>;
  saveCalendarEvent(
    input: {
      id?: number;
      title: string;
      description: string;
      type: CalendarEventType;
      date: string;
      classId: number | null;
    },
    actorId: number,
  ): Promise<CalendarEventRow>;
  deleteCalendarEvent(id: number, actorId: number): Promise<boolean>;
  auditLog(limit?: number): Promise<AuditRow[]>;
  recordAudit(
    actorId: number | null,
    action: string,
    entity: string,
    entityId: string | number | null,
    details: string,
  ): Promise<void>;
  exportBackup(): Promise<BackupData>;
  restoreBackup(data: BackupData, actorId: number): Promise<Record<string, number>>;
  ticketsFor(userId: number): Promise<TicketRow[]>;
  createTicket(
    senderId: number,
    recipientId: number,
    subject: string,
    body: string,
  ): Promise<TicketRow>;
  replyTicket(ticketId: number, senderId: number, body: string): Promise<TicketRow | null>;
  setTicketStatus(
    ticketId: number,
    userId: number,
    status: 'open' | 'closed',
  ): Promise<TicketRow | null>;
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

function sanitizeBackup(data: BackupData): BackupData {
  const users = data.users.map((u) => ({ ...u, name: displayLabel(u) }));
  const byId = new Map(data.users.map((u) => [u.id, u]));
  return {
    ...data,
    users,
    subjects: data.subjects.map((subject) => {
      const teacher = subject.teacherId ? byId.get(subject.teacherId) : undefined;
      return {
        ...subject,
        teacherName: teacher
          ? displayLabel(teacher)
          : subject.teacherUsername
            ? displayLabel({
                role: 'teacher',
                username: subject.teacherUsername,
                name: subject.teacherName,
              })
            : null,
      };
    }),
    auditLog: data.auditLog.map((row) => {
      const actor = row.actorId ? byId.get(row.actorId) : undefined;
      return {
        ...row,
        actorName: actor
          ? displayLabel(actor)
          : row.actorRole
            ? displayLabel({ role: row.actorRole, name: row.actorName })
            : 'سامانه',
        details: sanitizePersonNames(row.details, data.users),
      };
    }),
  };
}

const SCHEDULE_DAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه'];
export function scheduleConflicts(lessons: ScheduleLessonRow[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < lessons.length; i++)
    for (let j = i + 1; j < lessons.length; j++) {
      const a = lessons[i],
        b = lessons[j];
      if (a.day !== b.day || a.period !== b.period) continue;
      if (a.classId === b.classId)
        out.push(
          `کلاس ${a.className} ${SCHEDULE_DAYS[a.day]} زنگ ${a.period} دو درس هم‌زمان دارد (${a.subjectName} و ${b.subjectName}).`,
        );
      else if (a.teacherId !== null && a.teacherId === b.teacherId)
        out.push(
          `${a.teacherName ?? 'معلم'} ${SCHEDULE_DAYS[a.day]} زنگ ${a.period} هم‌زمان در ${a.className} (${a.subjectName}) و ${b.className} (${b.subjectName}) است.`,
        );
    }
  return out;
}

class MemoryStore implements Store {
  private db = getDemoDb();
  private parentOtps = new Map<string, ParentOtpRecord>();

  async userByUsername(username: string): Promise<User | null> {
    return this.db.users.find((user) => user.username === username) ?? null;
  }

  async userByPhone(phone: string): Promise<User | null> {
    return this.db.users.find((user) => user.phone === phone) ?? null;
  }

  async updateParentPhone(
    parentId: number,
    phone: string,
    actorId: number,
  ): Promise<'ok' | 'not-found' | 'duplicate'> {
    const parent = this.db.users.find((user) => user.id === parentId && user.role === 'parent');
    if (!parent) return 'not-found';
    if (this.db.users.some((user) => user.id !== parentId && user.phone === phone))
      return 'duplicate';
    parent.phone = phone;
    await this.recordAudit(
      actorId,
      'parent.phone.update',
      'user',
      parentId,
      'شماره تماس والدین به‌روزرسانی شد',
    );
    return 'ok';
  }

  async getParentOtp(phone: string): Promise<ParentOtpRecord | null> {
    const record = this.parentOtps.get(phone);
    return record ? { ...record } : null;
  }

  async saveParentOtp(record: ParentOtpRecord): Promise<void> {
    this.parentOtps.set(record.phone, { ...record });
  }

  async deleteParentOtp(phone: string): Promise<void> {
    this.parentOtps.delete(phone);
  }

  async userById(id: number): Promise<User | null> {
    return this.db.users.find((user) => user.id === id) ?? null;
  }

  async classes(): Promise<SchoolClass[]> {
    return [...this.db.classes];
  }

  async subjects(): Promise<SubjectRow[]> {
    return this.db.subjects.map((subject) => ({
      ...subject,
      teacherName: subject.teacherUsername
        ? displayLabel({
            role: 'teacher',
            username: subject.teacherUsername,
            name: subject.teacherName,
          })
        : null,
    }));
  }

  async teacherClassIds(teacherId: number): Promise<number[]> {
    return this.db.teacherClasses
      .filter((row) => row.teacherId === teacherId)
      .map((row) => row.classId);
  }

  async teacherSubjectIds(teacherId: number): Promise<number[]> {
    return this.db.teacherSubjects
      .filter((row) => row.teacherId === teacherId)
      .map((row) => row.subjectId);
  }

  private studentLabel(student: StudentRow): StudentRow {
    const user = this.db.users.find((u) => u.id === student.userId);
    return { ...student, name: displayLabel(user ?? { role: 'student', name: student.name }) };
  }

  async students(classId?: number): Promise<StudentRow[]> {
    return this.db.students
      .filter((student) => classId === undefined || student.classId === classId)
      .map((student) => this.studentLabel(student));
  }

  async studentById(studentId: number): Promise<StudentRow | null> {
    const student = this.db.students.find((row) => row.userId === studentId);
    return student ? this.studentLabel(student) : null;
  }

  async parentChildren(parentId: number): Promise<StudentRow[]> {
    const ids = this.db.parentStudents
      .filter((row) => row.parentId === parentId)
      .map((row) => row.studentId);
    return this.db.students
      .filter((student) => ids.includes(student.userId))
      .map((student) => this.studentLabel(student));
  }

  async canAccessStudent(userId: number, role: Role, studentId: number): Promise<boolean> {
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

  async attendance(studentIds: number[], from: string, to: string): Promise<AttendanceRow[]> {
    return this.db.attendance
      .filter((row) => studentIds.includes(row.studentId) && row.date >= from && row.date <= to)
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  async saveAttendance(
    date: string,
    records: { studentId: number; status: AttendanceStatus }[],
    actorId?: number,
  ): Promise<void> {
    const changes: string[] = [];
    for (const record of records) {
      const before = this.db.attendance.find(
        (row) => row.studentId === record.studentId && row.date === date,
      )?.status;
      if (before !== record.status)
        changes.push(
          `${this.db.students.find((x) => x.userId === record.studentId)?.name ?? record.studentId}: ${before ?? 'ثبت‌نشده'} ← ${record.status}`,
        );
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
    if (changes.length)
      await this.recordAudit(
        actorId ?? null,
        'attendance.save',
        'attendance',
        date,
        `حضور ${date}: ${changes.join('؛ ')}`,
      );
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
    recordedBy: number,
    term = 'مستمر نیمسال دوم',
  ): Promise<GradeRow> {
    const subject = this.db.subjects.find((row) => row.id === subjectId);
    const existing = this.db.grades.find(
      (g) => g.studentId === studentId && g.subjectId === subjectId && g.term === term,
    );
    if (existing) {
      const old = existing.score;
      existing.score = score;
      existing.recordedAt = todayIso();
      if (old !== score)
        await this.recordAudit(
          recordedBy,
          'grade.update',
          'grade',
          existing.id,
          `نمره ${subject?.name ?? subjectId} برای ${this.db.students.find((x) => x.userId === studentId)?.name ?? studentId} (${term}): ${old} ← ${score}`,
        );
      return existing;
    }
    const grade: GradeRow = {
      id: this.db.nextGradeId,
      studentId,
      subjectId,
      subjectName: subject ? subject.name : '',
      score,
      term,
      recordedAt: todayIso(),
    };
    this.db.nextGradeId += 1;
    this.db.grades.push(grade);
    await this.recordAudit(
      recordedBy,
      'grade.create',
      'grade',
      grade.id,
      `نمره ${subject?.name ?? subjectId} برای ${this.db.students.find((x) => x.userId === studentId)?.name ?? studentId} (${term}): ${score}`,
    );
    return grade;
  }

  async homework(classIds: number[]): Promise<HomeworkRow[]> {
    return this.db.homework
      .filter((row) => classIds.includes(row.classId))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }

  async announcements(role: Role, userId?: number): Promise<AnnouncementRow[]> {
    return this.db.announcements
      .filter(
        (row) =>
          role === 'principal' ||
          row.audience === 'all' ||
          row.audience === role ||
          row.audience === `user:${userId}`,
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
  }

  async addAnnouncement(
    title: string,
    body: string,
    audience: string,
    actorId?: number,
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
    await this.recordAudit(
      actorId ?? null,
      'announcement.create',
      'announcement',
      row.id,
      `اطلاعیه «${title}» برای ${audience}`,
    );
    return row;
  }

  async directory(): Promise<DirectoryUser[]> {
    return this.db.users.map((user) => {
      const classIds = this.db.teacherClasses
        .filter((r) => r.teacherId === user.id)
        .map((r) => r.classId);
      const subjectIds = this.db.teacherSubjects
        .filter((r) => r.teacherId === user.id)
        .map((r) => r.subjectId);
      const childIds = this.db.parentStudents
        .filter((r) => r.parentId === user.id)
        .map((r) => r.studentId);
      return {
        id: user.id,
        role: user.role,
        name: displayLabel(user),
        username: user.username,
        phone: user.phone,
        classIds,
        classNames: classIds.map((id) => this.db.classes.find((c) => c.id === id)?.name ?? ''),
        subjectIds,
        subjectNames: subjectIds.map((id) => this.db.subjects.find((x) => x.id === id)?.name ?? ''),
        childIds,
        childNames: childIds.map((id) => {
          const child = this.db.users.find((u) => u.id === id);
          return child ? displayLabel(child) : '';
        }),
      };
    });
  }
  async allGrades(): Promise<GradeRow[]> {
    return [...this.db.grades].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  }
  async allAnnouncements(): Promise<AnnouncementRow[]> {
    return [...this.db.announcements].sort(
      (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id,
    );
  }
  async addHomework(
    classId: number,
    subjectId: number,
    title: string,
    dueDate: string,
  ): Promise<HomeworkRow> {
    const row = {
      id: this.db.nextHomeworkId++,
      classId,
      className: this.db.classes.find((c) => c.id === classId)?.name ?? '',
      subjectId,
      subjectName: this.db.subjects.find((x) => x.id === subjectId)?.name ?? '',
      title,
      dueDate,
    };
    this.db.homework.push(row);
    return row;
  }
  async deleteAnnouncement(id: number, actorId?: number): Promise<boolean> {
    const row = this.db.announcements.find((a) => a.id === id);
    const before = this.db.announcements.length;
    this.db.announcements = this.db.announcements.filter((a) => a.id !== id);
    const deleted = this.db.announcements.length < before;
    if (deleted)
      await this.recordAudit(
        actorId ?? null,
        'announcement.delete',
        'announcement',
        id,
        `اطلاعیه «${row?.title ?? id}» حذف شد`,
      );
    return deleted;
  }
  async calendarEvents(): Promise<CalendarEventRow[]> {
    return [...this.db.calendarEvents].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  }
  async schedule(): Promise<ScheduleLessonRow[]> {
    return [...this.db.schedule].sort(
      (a, b) => a.classId - b.classId || a.day - b.day || a.period - b.period,
    );
  }
  async saveSchedule(
    lessons: { id: number; day: number; period: number }[],
    actorId: number,
  ): Promise<ScheduleLessonRow[]> {
    const byId = new Map(this.db.schedule.map((l) => [l.id, l]));
    const next = this.db.schedule.map((l) => {
      const u = lessons.find((x) => x.id === l.id);
      return u ? { ...l, day: u.day, period: u.period } : l;
    });
    const conflicts = scheduleConflicts(next);
    if (conflicts.length) throw new Error('schedule-conflict:' + conflicts[0]);
    if (lessons.some((u) => !byId.has(u.id))) throw new Error('schedule-not-found');
    this.db.schedule = next;
    await this.recordAudit(
      actorId,
      'schedule.update',
      'schedule',
      null,
      'برنامه هفتگی کلاس‌ها به‌روزرسانی شد',
    );
    return this.schedule();
  }
  async saveCalendarEvent(
    input: {
      id?: number;
      title: string;
      description: string;
      type: CalendarEventType;
      date: string;
      classId: number | null;
    },
    actorId: number,
  ): Promise<CalendarEventRow> {
    const now = new Date().toISOString();
    if (input.id) {
      const row = this.db.calendarEvents.find((e) => e.id === input.id);
      if (!row) throw new Error('event-not-found');
      Object.assign(row, input, { updatedAt: now });
      await this.recordAudit(
        actorId,
        'calendar.update',
        'calendar_event',
        row.id,
        `رویداد «${row.title}» در ${row.date} ویرایش شد`,
      );
      return row;
    }
    const row: CalendarEventRow = {
      id: this.db.nextCalendarEventId++,
      title: input.title,
      description: input.description,
      type: input.type,
      date: input.date,
      classId: input.classId,
      createdBy: actorId,
      createdAt: now,
      updatedAt: now,
    };
    this.db.calendarEvents.push(row);
    await this.recordAudit(
      actorId,
      'calendar.create',
      'calendar_event',
      row.id,
      `رویداد «${row.title}» در ${row.date} ساخته شد`,
    );
    return row;
  }
  async deleteCalendarEvent(id: number, actorId: number): Promise<boolean> {
    const row = this.db.calendarEvents.find((e) => e.id === id);
    const before = this.db.calendarEvents.length;
    this.db.calendarEvents = this.db.calendarEvents.filter((e) => e.id !== id);
    const deleted = this.db.calendarEvents.length < before;
    if (deleted)
      await this.recordAudit(
        actorId,
        'calendar.delete',
        'calendar_event',
        id,
        `رویداد «${row?.title ?? id}» حذف شد`,
      );
    return deleted;
  }
  async auditLog(limit = 200): Promise<AuditRow[]> {
    return [...this.db.auditLog]
      .sort((a, b) => b.id - a.id)
      .slice(0, limit)
      .map((row) => {
        const actor = row.actorId ? this.db.users.find((u) => u.id === row.actorId) : undefined;
        return {
          ...row,
          actorName: actor
            ? displayLabel(actor)
            : row.actorRole
              ? displayLabel({ role: row.actorRole, name: row.actorName })
              : 'سامانه',
          details: sanitizePersonNames(row.details, this.db.users),
        };
      });
  }
  async recordAudit(
    actorId: number | null,
    action: string,
    entity: string,
    entityId: string | number | null,
    details: string,
  ): Promise<void> {
    const actor = actorId ? this.db.users.find((u) => u.id === actorId) : null;
    this.db.auditLog.push({
      id: this.db.nextAuditId++,
      actorId,
      actorName: actor ? displayLabel(actor) : 'سامانه',
      actorRole: actor?.role ?? null,
      action,
      entity,
      entityId: entityId === null ? null : String(entityId),
      details: sanitizePersonNames(details, this.db.users),
      createdAt: new Date().toISOString(),
    });
  }
  async exportBackup(): Promise<BackupData> {
    return sanitizeBackup({
      version: 1,
      exportedAt: new Date().toISOString(),
      users: this.db.users.map(({ passwordHash: _ignored, ...u }) => u),
      classes: [...this.db.classes],
      subjects: [...this.db.subjects],
      students: this.db.students.map((s) => ({
        userId: s.userId,
        classId: s.classId,
        studentCode: s.studentCode,
      })),
      teacherClasses: [...this.db.teacherClasses],
      teacherSubjects: [...this.db.teacherSubjects],
      parentStudents: [...this.db.parentStudents],
      attendance: [...this.db.attendance],
      grades: this.db.grades.map((g) => ({
        id: g.id,
        studentId: g.studentId,
        subjectId: g.subjectId,
        score: g.score,
        term: g.term,
        recordedBy: null,
        recordedAt: g.recordedAt,
      })),
      homework: this.db.homework.map((h) => ({
        id: h.id,
        classId: h.classId,
        subjectId: h.subjectId,
        title: h.title,
        dueDate: h.dueDate,
      })),
      announcements: [...this.db.announcements],
      calendarEvents: [...this.db.calendarEvents],
      tickets: JSON.parse(JSON.stringify(this.db.tickets)),
      auditLog: [...this.db.auditLog],
    });
  }
  async restoreBackup(input: BackupData, actorId: number): Promise<Record<string, number>> {
    const data = sanitizeBackup(input);
    const counts: Record<string, number> = {};
    const upsert = <T>(rows: T[], incoming: T[], key: (r: T) => string) => {
      const map = new Map(rows.map((r) => [key(r), r]));
      for (const row of incoming) map.set(key(row), row);
      return [...map.values()];
    };
    const oldUsers = new Map(this.db.users.map((u) => [u.id, u]));
    this.db.users = upsert(
      this.db.users,
      data.users.map((u) => ({ ...u, passwordHash: oldUsers.get(u.id)?.passwordHash ?? null })),
      (u) => String(u.id),
    );
    counts.users = data.users.length;
    this.db.classes = upsert(this.db.classes, data.classes, (c) => String(c.id));
    counts.classes = data.classes.length;
    this.db.subjects = upsert(this.db.subjects, data.subjects, (s) => String(s.id));
    counts.subjects = data.subjects.length;
    const className = (id: number) => this.db.classes.find((c) => c.id === id)?.name ?? '';
    const userName = (id: number) => this.db.users.find((u) => u.id === id)?.name ?? '';
    this.db.students = upsert(
      this.db.students,
      data.students.map((s) => ({
        ...s,
        name: userName(s.userId),
        className: className(s.classId),
      })),
      (s) => String(s.userId),
    );
    counts.students = data.students.length;
    this.db.teacherClasses = upsert(
      this.db.teacherClasses,
      data.teacherClasses,
      (r) => `${r.teacherId}:${r.classId}`,
    );
    counts.teacherClasses = data.teacherClasses.length;
    if (data.teacherSubjects?.length) {
      this.db.teacherSubjects = data.teacherSubjects.map((r) => ({ ...r }));
      counts.teacherSubjects = data.teacherSubjects.length;
    }
    for (const subject of this.db.subjects) {
      const link = this.db.teacherSubjects.find((r) => r.subjectId === subject.id);
      const teacher = link ? this.db.users.find((u) => u.id === link.teacherId) : null;
      subject.teacherId = teacher?.id ?? null;
      subject.teacherName = teacher ? displayLabel(teacher) : null;
      subject.teacherUsername = teacher?.username ?? null;
    }
    this.db.parentStudents = upsert(
      this.db.parentStudents,
      data.parentStudents,
      (r) => `${r.parentId}:${r.studentId}`,
    );
    counts.parentStudents = data.parentStudents.length;
    this.db.attendance = upsert(
      this.db.attendance,
      data.attendance,
      (r) => `${r.studentId}:${r.date}`,
    );
    counts.attendance = data.attendance.length;
    this.db.grades = upsert(
      this.db.grades,
      data.grades.map((g) => ({
        ...g,
        subjectName: this.db.subjects.find((s) => s.id === g.subjectId)?.name ?? '',
      })),
      (g) => String(g.id),
    );
    counts.grades = data.grades.length;
    this.db.homework = upsert(
      this.db.homework,
      data.homework.map((h) => ({
        ...h,
        className: className(h.classId),
        subjectName: this.db.subjects.find((s) => s.id === h.subjectId)?.name ?? '',
      })),
      (h) => String(h.id),
    );
    counts.homework = data.homework.length;
    this.db.announcements = upsert(this.db.announcements, data.announcements, (a) => String(a.id));
    counts.announcements = data.announcements.length;
    this.db.calendarEvents = upsert(this.db.calendarEvents, data.calendarEvents, (e) =>
      String(e.id),
    );
    counts.calendarEvents = data.calendarEvents.length;
    this.db.tickets = upsert(this.db.tickets, JSON.parse(JSON.stringify(data.tickets)), (t) =>
      String(t.id),
    );
    counts.tickets = data.tickets.length;
    this.db.auditLog = upsert(this.db.auditLog, data.auditLog, (a) => String(a.id));
    counts.auditLog = data.auditLog.length;
    const max = (rows: { id: number }[]) => rows.reduce((m, r) => Math.max(m, r.id), 0);
    this.db.nextGradeId = max(this.db.grades) + 1;
    this.db.nextAnnouncementId = max(this.db.announcements) + 1;
    this.db.nextHomeworkId = max(this.db.homework) + 1;
    this.db.nextTicketId = max(this.db.tickets) + 1;
    this.db.nextTicketMessageId = max(this.db.tickets.flatMap((t) => t.messages)) + 1;
    this.db.nextCalendarEventId = max(this.db.calendarEvents) + 1;
    this.db.nextAuditId = max(this.db.auditLog) + 1;
    await this.recordAudit(
      actorId,
      'backup.restore',
      'backup',
      null,
      `پشتیبان ${data.exportedAt} بازیابی شد؛ رکوردهای موجود حذف نشدند و رمزها تغییر نکردند`,
    );
    return counts;
  }
  async ticketsFor(userId: number): Promise<TicketRow[]> {
    return this.db.tickets
      .filter((t) => t.senderId === userId || t.recipientId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  async createTicket(
    senderId: number,
    recipientId: number,
    subject: string,
    body: string,
  ): Promise<TicketRow> {
    const now = new Date().toISOString();
    const row: TicketRow = {
      id: this.db.nextTicketId++,
      senderId,
      recipientId,
      subject,
      status: 'open',
      createdAt: now,
      updatedAt: now,
      senderReadAt: now,
      recipientReadAt: null,
      messages: [{ id: this.db.nextTicketMessageId++, senderId, body, createdAt: now }],
    };
    this.db.tickets.push(row);
    return row;
  }
  async replyTicket(ticketId: number, senderId: number, body: string): Promise<TicketRow | null> {
    const ticket = this.db.tickets.find(
      (t) => t.id === ticketId && (t.senderId === senderId || t.recipientId === senderId),
    );
    if (!ticket) return null;
    const now = new Date().toISOString();
    ticket.messages.push({ id: this.db.nextTicketMessageId++, senderId, body, createdAt: now });
    ticket.updatedAt = now;
    ticket.status = 'open';
    if (ticket.senderId === senderId) ticket.senderReadAt = now;
    else ticket.recipientReadAt = now;
    return ticket;
  }
  async setTicketStatus(
    ticketId: number,
    userId: number,
    status: 'open' | 'closed',
  ): Promise<TicketRow | null> {
    const ticket = this.db.tickets.find(
      (t) => t.id === ticketId && (t.senderId === userId || t.recipientId === userId),
    );
    if (!ticket) return null;
    ticket.status = status;
    ticket.updatedAt = new Date().toISOString();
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
      name: displayLabel({
        role: 'student',
        name: String(row.name),
        username: (row.username as string | null) ?? null,
      }),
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

  async updateParentPhone(
    parentId: number,
    phone: string,
    actorId: number,
  ): Promise<'ok' | 'not-found' | 'duplicate'> {
    const parent = await this.sql`SELECT id FROM users WHERE id = ${parentId} AND role = 'parent'`;
    if (!parent[0]) return 'not-found';
    const dup = await this.sql`SELECT id FROM users WHERE phone = ${phone} AND id <> ${parentId}`;
    if (dup[0]) return 'duplicate';
    await this.sql`UPDATE users SET phone = ${phone} WHERE id = ${parentId} AND role = 'parent'`;
    await this.recordAudit(
      actorId,
      'parent.phone.update',
      'user',
      parentId,
      'شماره تماس والدین به‌روزرسانی شد',
    );
    return 'ok';
  }

  async getParentOtp(phone: string): Promise<ParentOtpRecord | null> {
    await this.ensureSchema();
    const rows = await this.sql`SELECT * FROM parent_otps WHERE phone = ${phone}`;
    if (!rows[0]) return null;
    const row = rows[0];
    return {
      phone: String(row.phone),
      codeHash: String(row.code_hash ?? ''),
      expiresAt: new Date(row.expires_at as string).getTime(),
      attempts: Number(row.attempts),
      lastSentAt: new Date(row.last_sent_at as string).getTime(),
      sendCount: Number(row.send_count),
      windowStartedAt: new Date(row.window_started_at as string).getTime(),
    };
  }

  async saveParentOtp(record: ParentOtpRecord): Promise<void> {
    await this.ensureSchema();
    await this.sql`
      INSERT INTO parent_otps (phone, code_hash, expires_at, attempts, last_sent_at, send_count, window_started_at)
      VALUES (${record.phone}, ${record.codeHash}, ${new Date(record.expiresAt).toISOString()},
              ${record.attempts}, ${new Date(record.lastSentAt).toISOString()},
              ${record.sendCount}, ${new Date(record.windowStartedAt).toISOString()})
      ON CONFLICT (phone) DO UPDATE SET
        code_hash = EXCLUDED.code_hash,
        expires_at = EXCLUDED.expires_at,
        attempts = EXCLUDED.attempts,
        last_sent_at = EXCLUDED.last_sent_at,
        send_count = EXCLUDED.send_count,
        window_started_at = EXCLUDED.window_started_at`;
  }

  async deleteParentOtp(phone: string): Promise<void> {
    await this.ensureSchema();
    await this.sql`DELETE FROM parent_otps WHERE phone = ${phone}`;
  }

  async userById(id: number): Promise<User | null> {
    const rows = await this.sql`SELECT * FROM users WHERE id = ${id}`;
    return rows[0] ? this.mapUser(rows[0]) : null;
  }

  async classes(): Promise<SchoolClass[]> {
    await this.ensureSchema();
    const rows = await this.sql`SELECT id, name, grade_level FROM classes WHERE name IN ('هفتم الف','هشتم ب') ORDER BY id`;
    return rows.map((row) => ({
      id: Number(row.id),
      name: String(row.name),
      gradeLevel: Number(row.grade_level),
    }));
  }

  async subjects(): Promise<SubjectRow[]> {
    await this.ensureSchema();
    const rows = await this.sql`
      SELECT s.id, s.name, ts.teacher_id, u.name AS teacher_name, u.username AS teacher_username
      FROM subjects s
      LEFT JOIN teacher_subjects ts ON ts.subject_id = s.id
      LEFT JOIN users u ON u.id = ts.teacher_id
      ORDER BY s.id`;
    return rows.map((row) => ({
      id: Number(row.id),
      name: String(row.name),
      teacherId: row.teacher_id === null ? null : Number(row.teacher_id),
      teacherName: row.teacher_username
        ? displayLabel({
            role: 'teacher',
            name: (row.teacher_name as string | null) ?? null,
            username: String(row.teacher_username),
          })
        : null,
      teacherUsername: (row.teacher_username as string | null) ?? null,
    }));
  }

  async teacherClassIds(teacherId: number): Promise<number[]> {
    await this.ensureSchema();
    const rows = await this
      .sql`SELECT class_id FROM teacher_classes WHERE teacher_id = ${teacherId} ORDER BY class_id`;
    return rows.map((row) => Number(row.class_id));
  }

  async teacherSubjectIds(teacherId: number): Promise<number[]> {
    await this.ensureSchema();
    const rows = await this
      .sql`SELECT subject_id FROM teacher_subjects WHERE teacher_id = ${teacherId} ORDER BY subject_id`;
    return rows.map((row) => Number(row.subject_id));
  }

  async students(classId?: number): Promise<StudentRow[]> {
    const rows =
      classId === undefined
        ? await this.sql`
            SELECT s.user_id, u.name, u.username, s.class_id, c.name AS class_name, s.student_code
            FROM students s
            JOIN users u ON u.id = s.user_id
            JOIN classes c ON c.id = s.class_id
            ORDER BY s.class_id, s.user_id`
        : await this.sql`
            SELECT s.user_id, u.name, u.username, s.class_id, c.name AS class_name, s.student_code
            FROM students s
            JOIN users u ON u.id = s.user_id
            JOIN classes c ON c.id = s.class_id
            WHERE s.class_id = ${classId}
            ORDER BY s.user_id`;
    return rows.map((row) => this.mapStudent(row));
  }

  async studentById(studentId: number): Promise<StudentRow | null> {
    const rows = await this.sql`
      SELECT s.user_id, u.name, u.username, s.class_id, c.name AS class_name, s.student_code
      FROM students s
      JOIN users u ON u.id = s.user_id
      JOIN classes c ON c.id = s.class_id
      WHERE s.user_id = ${studentId}`;
    return rows[0] ? this.mapStudent(rows[0]) : null;
  }

  async parentChildren(parentId: number): Promise<StudentRow[]> {
    const rows = await this.sql`
      SELECT s.user_id, u.name, u.username, s.class_id, c.name AS class_name, s.student_code
      FROM parent_students ps
      JOIN students s ON s.user_id = ps.student_id
      JOIN users u ON u.id = s.user_id
      JOIN classes c ON c.id = s.class_id
      WHERE ps.parent_id = ${parentId}
      ORDER BY s.user_id`;
    return rows.map((row) => this.mapStudent(row));
  }

  async canAccessStudent(userId: number, role: Role, studentId: number): Promise<boolean> {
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

  async attendance(studentIds: number[], from: string, to: string): Promise<AttendanceRow[]> {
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
            (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${latest}T00:00:00Z`)) / 86400000,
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
    actorId?: number,
  ): Promise<void> {
    await this.ensureSchema();
    const ids = records.map((r) => r.studentId);
    const beforeRows = await this
      .sql`SELECT a.student_id,a.status,u.name FROM attendance a JOIN users u ON u.id=a.student_id WHERE a.date=${date} AND a.student_id=ANY(${ids})`;
    const names = await this.sql`SELECT id,name FROM users WHERE id=ANY(${ids})`;
    const before = new Map(beforeRows.map((r) => [Number(r.student_id), String(r.status)]));
    const nameById = new Map(names.map((r) => [Number(r.id), String(r.name)]));
    const changes = records
      .filter((r) => before.get(r.studentId) !== r.status)
      .map(
        (r) =>
          `${nameById.get(r.studentId) ?? r.studentId}: ${before.get(r.studentId) ?? 'ثبت‌نشده'} ← ${r.status}`,
      );
    for (const record of records) {
      await this.sql`
        INSERT INTO attendance (student_id, date, status)
        VALUES (${record.studentId}, ${date}, ${record.status})
        ON CONFLICT (student_id, date) DO UPDATE SET status = EXCLUDED.status`;
    }
    if (changes.length)
      await this.recordAudit(
        actorId ?? null,
        'attendance.save',
        'attendance',
        date,
        `حضور ${date}: ${changes.join('؛ ')}`,
      );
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
    await this.ensureSchema();
    const oldRows = await this
      .sql`SELECT score FROM grades WHERE student_id=${studentId} AND subject_id=${subjectId} AND term=${term} ORDER BY id DESC LIMIT 1`;
    const oldScore = oldRows.length ? Number(oldRows[0].score) : null;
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
    if (oldScore !== score) {
      const student = await this.studentById(studentId);
      await this.recordAudit(
        recordedBy,
        oldScore === null ? 'grade.create' : 'grade.update',
        'grade',
        Number(rows[0].id),
        `نمره ${subject?.name ?? subjectId} برای ${student?.name ?? studentId} (${term}): ${oldScore === null ? score : `${oldScore} ← ${score}`}`,
      );
    }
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
          (Date.parse(`${isoDaysFromToday(1)}T00:00:00Z`) - Date.parse(`${earliest}T00:00:00Z`)) /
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
      WHERE ${role} = 'principal' OR audience = 'all' OR audience = ${role} OR audience = ${personal}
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
    actorId?: number,
  ): Promise<AnnouncementRow> {
    await this.ensureSchema();
    const rows = await this.sql`
      INSERT INTO announcements (title, body, audience)
      VALUES (${title}, ${body}, ${audience})
      RETURNING id, created_at`;
    await this.recordAudit(
      actorId ?? null,
      'announcement.create',
      'announcement',
      Number(rows[0].id),
      `اطلاعیه «${title}» برای ${audience}`,
    );
    return {
      id: Number(rows[0].id),
      title,
      body,
      audience,
      createdAt: dateOnly(rows[0].created_at),
    };
  }

  async directory(): Promise<DirectoryUser[]> {
    const users = await this
      .sql`SELECT id, role, name, username, phone FROM users ORDER BY role, id`;
    await this.ensureSchema();
    const tc = await this
      .sql`SELECT tc.teacher_id, tc.class_id, c.name AS class_name FROM teacher_classes tc JOIN classes c ON c.id=tc.class_id`;
    const ts = await this
      .sql`SELECT ts.teacher_id, ts.subject_id, s.name AS subject_name FROM teacher_subjects ts JOIN subjects s ON s.id=ts.subject_id`;
    const ps = await this
      .sql`SELECT ps.parent_id, ps.student_id, u.name AS child_name, u.username AS child_username FROM parent_students ps JOIN users u ON u.id=ps.student_id`;
    return users.map((u) => {
      const t = tc.filter((r) => Number(r.teacher_id) === Number(u.id));
      const sub = ts.filter((r) => Number(r.teacher_id) === Number(u.id));
      const ch = ps.filter((r) => Number(r.parent_id) === Number(u.id));
      return {
        id: Number(u.id),
        role: u.role as Role,
        name: displayLabel({
          role: u.role as Role,
          name: String(u.name),
          username: (u.username as string | null) ?? null,
          phone: (u.phone as string | null) ?? null,
        }),
        username: (u.username as string | null) ?? null,
        phone: (u.phone as string | null) ?? null,
        classIds: t.map((r) => Number(r.class_id)),
        classNames: t.map((r) => String(r.class_name)),
        subjectIds: sub.map((r) => Number(r.subject_id)),
        subjectNames: sub.map((r) => String(r.subject_name)),
        childIds: ch.map((r) => Number(r.student_id)),
        childNames: ch.map((r) =>
          displayLabel({
            role: 'student',
            name: String(r.child_name),
            username: (r.child_username as string | null) ?? null,
          }),
        ),
      };
    });
  }
  async allGrades(): Promise<GradeRow[]> {
    const rows = await this
      .sql`SELECT g.id,g.student_id,g.subject_id,s.name AS subject_name,g.score,g.term,g.recorded_at FROM grades g JOIN subjects s ON s.id=g.subject_id ORDER BY g.recorded_at DESC,g.id DESC`;
    return rows.map((r) => ({
      id: Number(r.id),
      studentId: Number(r.student_id),
      subjectId: Number(r.subject_id),
      subjectName: String(r.subject_name),
      score: Number(r.score),
      term: String(r.term),
      recordedAt: dateOnly(r.recorded_at),
    }));
  }
  async allAnnouncements(): Promise<AnnouncementRow[]> {
    const rows = await this
      .sql`SELECT id,title,body,audience,created_at FROM announcements ORDER BY created_at DESC,id DESC`;
    return rows.map((r) => ({
      id: Number(r.id),
      title: String(r.title),
      body: String(r.body),
      audience: String(r.audience),
      createdAt: dateOnly(r.created_at),
    }));
  }
  async addHomework(
    classId: number,
    subjectId: number,
    title: string,
    dueDate: string,
  ): Promise<HomeworkRow> {
    const rows = await this
      .sql`INSERT INTO homework (class_id,subject_id,title,due_date) VALUES (${classId},${subjectId},${title},${dueDate}) RETURNING id`;
    const classes = await this.classes();
    const subjects = await this.subjects();
    return {
      id: Number(rows[0].id),
      classId,
      className: classes.find((c) => c.id === classId)?.name ?? '',
      subjectId,
      subjectName: subjects.find((x) => x.id === subjectId)?.name ?? '',
      title,
      dueDate,
    };
  }
  async deleteAnnouncement(id: number, actorId?: number): Promise<boolean> {
    await this.ensureSchema();
    const rows = await this.sql`DELETE FROM announcements WHERE id=${id} RETURNING id,title`;
    if (rows.length)
      await this.recordAudit(
        actorId ?? null,
        'announcement.delete',
        'announcement',
        id,
        `اطلاعیه «${String(rows[0].title)}» حذف شد`,
      );
    return rows.length > 0;
  }
  private schemaReady: Promise<void> | null = null;
  // The school has exactly two classes. Older seeds/restores could leave
  // extra class rows (and their students/schedule) in Neon, which then showed
  // up in every panel. Inspect counts first, remap duplicates of the two real
  // classes onto the keeper row, then delete the rest with their data.
  private async pruneExtraClasses(): Promise<void> {
    for (const [name, grade] of [['هفتم الف', 7], ['هشتم ب', 8]] as const) {
      await this.sql`INSERT INTO classes (name, grade_level)
        SELECT ${name}, ${grade} WHERE NOT EXISTS (SELECT 1 FROM classes WHERE name = ${name})`;
    }
    const extra = await this.sql`
      SELECT c.id, c.name,
        (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id)::int AS students,
        (SELECT COUNT(*) FROM schedule_lessons l WHERE l.class_id = c.id)::int AS lessons
      FROM classes c
      WHERE c.name NOT IN ('هفتم الف', 'هشتم ب')
         OR c.id > (SELECT MIN(x.id) FROM classes x WHERE x.name = c.name)
      ORDER BY c.id`;
    if (!extra.length) return;
    const remap = async (table: string) => {
      await this.sql.query(
        `UPDATE ${table} t SET class_id = (SELECT MIN(k.id) FROM classes k WHERE k.name = c.name)
         FROM classes c WHERE t.class_id = c.id AND c.name IN ('هفتم الف', 'هشتم ب')
           AND c.id > (SELECT MIN(x.id) FROM classes x WHERE x.name = c.name)`,
      );
    };
    await remap('students');
    await remap('homework');
    await remap('schedule_lessons');
    await remap('calendar_events');
    await this.sql`DELETE FROM users WHERE id IN (
      SELECT s.user_id FROM students s JOIN classes c ON c.id = s.class_id
      WHERE c.name NOT IN ('هفتم الف', 'هشتم ب'))`;
    await this.sql`DELETE FROM users WHERE role = 'parent'
      AND name LIKE 'والدین دانش‌آموز %'
      AND NOT EXISTS (SELECT 1 FROM parent_students ps WHERE ps.parent_id = users.id)`;
    const ids = extra.map((r) => Number(r.id));
    await this.sql`DELETE FROM classes WHERE id = ANY(${ids})`;
    const details = extra
      .map((r) => `${r.name} (دانش‌آموز: ${r.students}، درس برنامه: ${r.lessons})`)
      .join('، ');
    await this.sql`INSERT INTO audit_log (actor_id, action, entity, entity_id, details)
      VALUES (NULL, 'classes.prune', 'classes', NULL, ${'کلاس‌های اضافه حذف شدند: ' + details})`;
  }
  private ensureSchema(): Promise<void> {
    if (!this.schemaReady) {
      this.schemaReady = (async () => {
        await this
          .sql`ALTER TABLE announcements DROP CONSTRAINT IF EXISTS announcements_audience_check`;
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
        await this.sql`CREATE TABLE IF NOT EXISTS calendar_events (
          id SERIAL PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
          type TEXT NOT NULL CHECK (type IN ('exam','meeting','holiday','occasion')),
          date DATE NOT NULL, class_id INT REFERENCES classes(id) ON DELETE SET NULL,
          created_by INT REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
        await this.sql`CREATE TABLE IF NOT EXISTS schedule_lessons (
          id SERIAL PRIMARY KEY,
          class_id INT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
          subject_id INT NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
          day INT NOT NULL CHECK (day BETWEEN 0 AND 5),
          period INT NOT NULL CHECK (period BETWEEN 1 AND 6))`;
        await this.sql`CREATE TABLE IF NOT EXISTS parent_otps (
          phone TEXT PRIMARY KEY,
          code_hash TEXT NOT NULL,
          expires_at TIMESTAMPTZ NOT NULL,
          attempts INT NOT NULL DEFAULT 0,
          last_sent_at TIMESTAMPTZ NOT NULL,
          send_count INT NOT NULL DEFAULT 0,
          window_started_at TIMESTAMPTZ NOT NULL)`;
        await this.sql`CREATE TABLE IF NOT EXISTS audit_log (
          id SERIAL PRIMARY KEY, actor_id INT REFERENCES users(id) ON DELETE SET NULL,
          action TEXT NOT NULL, entity TEXT NOT NULL, entity_id TEXT, details TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
        await this.pruneExtraClasses();
        await this.sql`CREATE TABLE IF NOT EXISTS teacher_subjects (
          teacher_id INT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
          subject_id INT NOT NULL UNIQUE REFERENCES subjects(id) ON DELETE CASCADE,
          PRIMARY KEY (teacher_id, subject_id))`;
        // One distinct teacher per subject, teaching that subject in both
        // classes. Existing moallem1/moallem2 accounts are preserved; the
        // three added demo teachers copy the existing demo password hash.
        for (const teacher of SUBJECT_TEACHERS) {
          await this.sql`
            INSERT INTO users (role, name, username, password_hash)
            SELECT 'teacher', ${teacher.name}, ${teacher.username},
                   (SELECT password_hash FROM users WHERE username = 'moallem1')
            WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = ${teacher.username})`;
        }
        await this.sql`UPDATE users SET name = CASE username
          WHEN 'modir' THEN 'مدیر' WHEN 'moallem1' THEN 'معلم ۱' WHEN 'moallem2' THEN 'معلم ۲'
          WHEN 'moallem3' THEN 'معلم ۳' WHEN 'moallem4' THEN 'معلم ۴' WHEN 'moallem5' THEN 'معلم ۵' ELSE name END
          WHERE username IN ('modir','moallem1','moallem2','moallem3','moallem4','moallem5')`;
        const currentMapping = await this.sql`
          SELECT u.username, s.name AS subject FROM teacher_subjects ts
          JOIN users u ON u.id = ts.teacher_id JOIN subjects s ON s.id = ts.subject_id`;
        const mappingOk =
          currentMapping.length === SUBJECT_TEACHERS.length &&
          SUBJECT_TEACHERS.every((teacher) =>
            currentMapping.some(
              (row) => row.username === teacher.username && row.subject === teacher.subject,
            ),
          );
        if (!mappingOk) {
          await this.sql`DELETE FROM teacher_subjects`;
          for (const teacher of SUBJECT_TEACHERS) {
            await this.sql`
              INSERT INTO teacher_subjects (teacher_id, subject_id)
              SELECT u.id, s.id FROM users u, subjects s
              WHERE u.username = ${teacher.username} AND s.name = ${teacher.subject}
              ON CONFLICT DO NOTHING`;
          }
        }
        for (const teacher of SUBJECT_TEACHERS) {
          await this.sql`
            INSERT INTO teacher_classes (teacher_id, class_id)
            SELECT u.id, c.id FROM users u CROSS JOIN classes c
            WHERE u.username = ${teacher.username}
            ON CONFLICT DO NOTHING`;
        }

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
                   (SELECT ts.teacher_id FROM teacher_subjects ts WHERE ts.subject_id = sub.id LIMIT 1),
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
      })().catch((error) => {
        this.schemaReady = null;
        throw error;
      });
    }
    return this.schemaReady;
  }
  private async mapTickets(rows: Record<string, unknown>[]): Promise<TicketRow[]> {
    if (!rows.length) return [];
    const ids = rows.map((r) => Number(r.id));
    const msgs = await this
      .sql`SELECT id, ticket_id, sender_id, body, created_at FROM ticket_messages WHERE ticket_id = ANY(${ids}) ORDER BY created_at, id`;
    return rows.map((r) => ({
      id: Number(r.id),
      senderId: Number(r.sender_id),
      recipientId: Number(r.recipient_id),
      subject: String(r.subject),
      status: (r.status === 'closed' ? 'closed' : 'open') as 'open' | 'closed',
      createdAt: new Date(r.created_at as string).toISOString(),
      updatedAt: new Date(r.updated_at as string).toISOString(),
      senderReadAt: r.sender_read_at ? new Date(r.sender_read_at as string).toISOString() : null,
      recipientReadAt: r.recipient_read_at
        ? new Date(r.recipient_read_at as string).toISOString()
        : null,
      messages: msgs
        .filter((m) => Number(m.ticket_id) === Number(r.id))
        .map((m) => ({
          id: Number(m.id),
          senderId: Number(m.sender_id),
          body: String(m.body),
          createdAt: new Date(m.created_at as string).toISOString(),
        })),
    }));
  }
  async ticketsFor(userId: number): Promise<TicketRow[]> {
    await this.ensureSchema();
    const rows = await this
      .sql`SELECT * FROM tickets WHERE sender_id = ${userId} OR recipient_id = ${userId} ORDER BY updated_at DESC, id DESC`;
    return this.mapTickets(rows as Record<string, unknown>[]);
  }
  async createTicket(
    senderId: number,
    recipientId: number,
    subject: string,
    body: string,
  ): Promise<TicketRow> {
    await this.ensureSchema();
    const rows = await this
      .sql`INSERT INTO tickets (sender_id, recipient_id, subject, sender_read_at) VALUES (${senderId}, ${recipientId}, ${subject}, now()) RETURNING *`;
    const ticket = (await this.mapTickets(rows as Record<string, unknown>[]))[0];
    await this
      .sql`INSERT INTO ticket_messages (ticket_id, sender_id, body) VALUES (${ticket.id}, ${senderId}, ${body})`;
    return (await this.ticketsFor(senderId)).find((t) => t.id === ticket.id) ?? ticket;
  }
  async replyTicket(ticketId: number, senderId: number, body: string): Promise<TicketRow | null> {
    await this.ensureSchema();
    const rows = await this.sql`UPDATE tickets SET status = 'open', updated_at = now(),
      sender_read_at = CASE WHEN sender_id = ${senderId} THEN now() ELSE sender_read_at END,
      recipient_read_at = CASE WHEN recipient_id = ${senderId} THEN now() ELSE recipient_read_at END
      WHERE id = ${ticketId} AND (sender_id = ${senderId} OR recipient_id = ${senderId}) RETURNING *`;
    if (!rows.length) return null;
    await this
      .sql`INSERT INTO ticket_messages (ticket_id, sender_id, body) VALUES (${ticketId}, ${senderId}, ${body})`;
    return (await this.ticketsFor(senderId)).find((t) => t.id === ticketId) ?? null;
  }
  async setTicketStatus(
    ticketId: number,
    userId: number,
    status: 'open' | 'closed',
  ): Promise<TicketRow | null> {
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

  private mapEvent(r: Record<string, unknown>): CalendarEventRow {
    return {
      id: Number(r.id),
      title: String(r.title),
      description: String(r.description ?? ''),
      type: r.type as CalendarEventType,
      date: dateOnly(r.date),
      classId: r.class_id === null ? null : Number(r.class_id),
      createdBy: r.created_by === null ? null : Number(r.created_by),
      createdAt: new Date(r.created_at as string).toISOString(),
      updatedAt: new Date(r.updated_at as string).toISOString(),
    };
  }
  async calendarEvents(): Promise<CalendarEventRow[]> {
    await this.ensureSchema();
    const rows = await this.sql`SELECT * FROM calendar_events ORDER BY date,id`;
    return rows.map((r) => this.mapEvent(r as Record<string, unknown>));
  }
  private async seedScheduleIfEmpty(): Promise<void> {
    const existing = await this.sql`SELECT COUNT(*)::int AS n FROM schedule_lessons`;
    if (Number(existing[0].n) > 0) return;
    const classes = await this.classes();
    const subjects = await this.subjects();
    if (!classes.length || !subjects.length) return;
    for (const [classIndex, schoolClass] of classes.entries()) {
      for (let day = 0; day < 6; day++)
        for (let period = 1; period <= 5; period++) {
          if (day === 5 && period === 5) continue;
          const subject = subjects[(day + period + classIndex * 2) % subjects.length];
          await this
            .sql`INSERT INTO schedule_lessons(class_id,subject_id,day,period) VALUES(${schoolClass.id},${subject.id},${day},${period})`;
        }
    }
  }
  async schedule(): Promise<ScheduleLessonRow[]> {
    await this.ensureSchema();
    await this.seedScheduleIfEmpty();
    const rows = await this.sql`
      SELECT sl.id,sl.class_id,c.name AS class_name,sl.subject_id,s.name AS subject_name,
             ts.teacher_id,u.name AS teacher_name,u.username AS teacher_username,sl.day,sl.period
      FROM schedule_lessons sl
      JOIN classes c ON c.id=sl.class_id JOIN subjects s ON s.id=sl.subject_id
      LEFT JOIN teacher_subjects ts ON ts.subject_id=sl.subject_id
      LEFT JOIN users u ON u.id=ts.teacher_id
      ORDER BY sl.class_id,sl.day,sl.period`;
    return rows.map((r) => ({
      id: Number(r.id),
      classId: Number(r.class_id),
      className: String(r.class_name),
      subjectId: Number(r.subject_id),
      subjectName: String(r.subject_name),
      teacherId: r.teacher_id === null ? null : Number(r.teacher_id),
      teacherName: r.teacher_username
        ? displayLabel({
            role: 'teacher',
            name: (r.teacher_name as string | null) ?? null,
            username: String(r.teacher_username),
          })
        : null,
      day: Number(r.day),
      period: Number(r.period),
    }));
  }
  async saveSchedule(
    lessons: { id: number; day: number; period: number }[],
    actorId: number,
  ): Promise<ScheduleLessonRow[]> {
    await this.ensureSchema();
    await this.seedScheduleIfEmpty();
    const current = await this.schedule();
    const byId = new Map(current.map((l) => [l.id, l]));
    if (lessons.some((u) => !byId.has(u.id))) throw new Error('schedule-not-found');
    const next = current.map((l) => {
      const u = lessons.find((x) => x.id === l.id);
      return u ? { ...l, day: u.day, period: u.period } : l;
    });
    const conflicts = scheduleConflicts(next);
    if (conflicts.length) throw new Error('schedule-conflict:' + conflicts[0]);
    for (const u of lessons)
      await this.sql`UPDATE schedule_lessons SET day=${u.day},period=${u.period} WHERE id=${u.id}`;
    await this.recordAudit(
      actorId,
      'schedule.update',
      'schedule',
      null,
      'برنامه هفتگی کلاس‌ها به‌روزرسانی شد',
    );
    return this.schedule();
  }
  async saveCalendarEvent(
    input: {
      id?: number;
      title: string;
      description: string;
      type: CalendarEventType;
      date: string;
      classId: number | null;
    },
    actorId: number,
  ): Promise<CalendarEventRow> {
    await this.ensureSchema();
    const rows = input.id
      ? await this
          .sql`UPDATE calendar_events SET title=${input.title},description=${input.description},type=${input.type},date=${input.date},class_id=${input.classId},updated_at=now() WHERE id=${input.id} RETURNING *`
      : await this
          .sql`INSERT INTO calendar_events(title,description,type,date,class_id,created_by) VALUES(${input.title},${input.description},${input.type},${input.date},${input.classId},${actorId}) RETURNING *`;
    if (!rows.length) throw new Error('event-not-found');
    const row = this.mapEvent(rows[0] as Record<string, unknown>);
    await this.recordAudit(
      actorId,
      input.id ? 'calendar.update' : 'calendar.create',
      'calendar_event',
      row.id,
      `رویداد «${row.title}» در ${row.date} ${input.id ? 'ویرایش' : 'ساخته'} شد`,
    );
    return row;
  }
  async deleteCalendarEvent(id: number, actorId: number): Promise<boolean> {
    await this.ensureSchema();
    const rows = await this.sql`DELETE FROM calendar_events WHERE id=${id} RETURNING id,title`;
    if (rows.length)
      await this.recordAudit(
        actorId,
        'calendar.delete',
        'calendar_event',
        id,
        `رویداد «${String(rows[0].title)}» حذف شد`,
      );
    return rows.length > 0;
  }
  async auditLog(limit = 200): Promise<AuditRow[]> {
    await this.ensureSchema();
    const [rows, users] = await Promise.all([
      this
        .sql`SELECT a.*,u.name AS actor_name,u.role AS actor_role,u.username AS actor_username,u.phone AS actor_phone FROM audit_log a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.id DESC LIMIT ${Math.min(Math.max(limit, 1), 500)}`,
      this.sql`SELECT id,role,name,username,phone FROM users`,
    ]);
    const people = users.map((u) => ({
      id: Number(u.id),
      role: u.role as Role,
      name: String(u.name),
      username: (u.username as string | null) ?? null,
      phone: (u.phone as string | null) ?? null,
    }));
    return rows.map((r) => ({
      id: Number(r.id),
      actorId: r.actor_id === null ? null : Number(r.actor_id),
      actorName: r.actor_role
        ? displayLabel({
            role: r.actor_role as Role,
            name: String(r.actor_name ?? ''),
            username: (r.actor_username as string | null) ?? null,
            phone: (r.actor_phone as string | null) ?? null,
          })
        : 'سامانه',
      actorRole: (r.actor_role as Role | null) ?? null,
      action: String(r.action),
      entity: String(r.entity),
      entityId: (r.entity_id as string | null) ?? null,
      details: sanitizePersonNames(String(r.details), people),
      createdAt: new Date(r.created_at as string).toISOString(),
    }));
  }
  async recordAudit(
    actorId: number | null,
    action: string,
    entity: string,
    entityId: string | number | null,
    details: string,
  ): Promise<void> {
    await this.ensureSchema();
    const users = await this.sql`SELECT id,role,name,username,phone FROM users`;
    const safeDetails = sanitizePersonNames(
      details,
      users.map((u) => ({
        id: Number(u.id),
        role: u.role as Role,
        name: String(u.name),
        username: (u.username as string | null) ?? null,
        phone: (u.phone as string | null) ?? null,
      })),
    );
    await this
      .sql`INSERT INTO audit_log(actor_id,action,entity,entity_id,details) VALUES(${actorId},${action},${entity},${entityId === null ? null : String(entityId)},${safeDetails})`;
  }
  async exportBackup(): Promise<BackupData> {
    await this.ensureSchema();
    const [
      users,
      classes,
      students,
      teacherClasses,
      teacherSubjects,
      parentStudents,
      attendance,
      grades,
      homework,
      announcements,
      calendarEvents,
      tickets,
      auditLog,
    ] = await Promise.all([
      this.sql`SELECT id,role,name,username,phone FROM users ORDER BY id`,
      this.sql`SELECT id,name,grade_level FROM classes ORDER BY id`,
      this.sql`SELECT user_id,class_id,student_code FROM students ORDER BY user_id`,
      this.sql`SELECT teacher_id,class_id FROM teacher_classes ORDER BY teacher_id,class_id`,
      this.sql`SELECT teacher_id,subject_id FROM teacher_subjects ORDER BY subject_id`,
      this.sql`SELECT parent_id,student_id FROM parent_students ORDER BY parent_id,student_id`,
      this
        .sql`SELECT student_id,date,status,excuse_reason FROM attendance ORDER BY date,student_id`,
      this
        .sql`SELECT id,student_id,subject_id,score,term,recorded_by,recorded_at FROM grades ORDER BY id`,
      this.sql`SELECT id,class_id,subject_id,title,due_date FROM homework ORDER BY id`,
      this.sql`SELECT id,title,body,audience,created_at FROM announcements ORDER BY id`,
      this.calendarEvents(),
      this.sql`SELECT * FROM tickets ORDER BY id`,
      this.auditLog(500),
    ]);
    return sanitizeBackup({
      version: 1,
      exportedAt: new Date().toISOString(),
      users: users.map((r) => ({
        id: Number(r.id),
        role: r.role as Role,
        name: String(r.name),
        username: (r.username as string | null) ?? null,
        phone: (r.phone as string | null) ?? null,
      })),
      classes: classes.map((r) => ({
        id: Number(r.id),
        name: String(r.name),
        gradeLevel: Number(r.grade_level),
      })),
      subjects: await this.subjects(),
      students: students.map((r) => ({
        userId: Number(r.user_id),
        classId: Number(r.class_id),
        studentCode: String(r.student_code),
      })),
      teacherClasses: teacherClasses.map((r) => ({
        teacherId: Number(r.teacher_id),
        classId: Number(r.class_id),
      })),
      teacherSubjects: teacherSubjects.map((r) => ({
        teacherId: Number(r.teacher_id),
        subjectId: Number(r.subject_id),
      })),
      parentStudents: parentStudents.map((r) => ({
        parentId: Number(r.parent_id),
        studentId: Number(r.student_id),
      })),
      attendance: attendance.map((r) => ({
        studentId: Number(r.student_id),
        date: dateOnly(r.date),
        status: r.status as AttendanceStatus,
        excuseReason: (r.excuse_reason as string | null) ?? null,
      })),
      grades: grades.map((r) => ({
        id: Number(r.id),
        studentId: Number(r.student_id),
        subjectId: Number(r.subject_id),
        score: Number(r.score),
        term: String(r.term),
        recordedBy: r.recorded_by === null ? null : Number(r.recorded_by),
        recordedAt: dateOnly(r.recorded_at),
      })),
      homework: homework.map((r) => ({
        id: Number(r.id),
        classId: Number(r.class_id),
        subjectId: Number(r.subject_id),
        title: String(r.title),
        dueDate: dateOnly(r.due_date),
      })),
      announcements: announcements.map((r) => ({
        id: Number(r.id),
        title: String(r.title),
        body: String(r.body),
        audience: String(r.audience),
        createdAt: dateOnly(r.created_at),
      })),
      calendarEvents,
      tickets: await this.mapTickets(tickets as Record<string, unknown>[]),
      auditLog: [...auditLog].reverse(),
    });
  }
  async restoreBackup(input: BackupData, actorId: number): Promise<Record<string, number>> {
    const data = sanitizeBackup(input);
    await this.ensureSchema();
    const j = (v: unknown) => JSON.stringify(v);
    // Upsert-only restore: existing rows/password hashes are preserved, nothing is deleted.
    await this
      .sql`INSERT INTO users(id,role,name,username,phone) SELECT id,role,name,username,phone FROM jsonb_to_recordset(${j(data.users)}::jsonb) AS x(id int,role text,name text,username text,phone text)
      ON CONFLICT(id) DO UPDATE SET role=EXCLUDED.role,name=EXCLUDED.name,username=EXCLUDED.username,phone=EXCLUDED.phone`;
    await this
      .sql`INSERT INTO classes(id,name,grade_level) SELECT id,name,"gradeLevel" FROM jsonb_to_recordset(${j(data.classes)}::jsonb) AS x(id int,name text,"gradeLevel" int)
      ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,grade_level=EXCLUDED.grade_level`;
    await this
      .sql`INSERT INTO subjects(id,name) SELECT id,name FROM jsonb_to_recordset(${j(data.subjects)}::jsonb) AS x(id int,name text)
      ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name`;
    await this
      .sql`INSERT INTO students(user_id,class_id,student_code) SELECT "userId","classId","studentCode" FROM jsonb_to_recordset(${j(data.students)}::jsonb) AS x("userId" int,"classId" int,"studentCode" text)
      ON CONFLICT(user_id) DO UPDATE SET class_id=EXCLUDED.class_id,student_code=EXCLUDED.student_code`;
    await this
      .sql`INSERT INTO teacher_classes(teacher_id,class_id) SELECT "teacherId","classId" FROM jsonb_to_recordset(${j(data.teacherClasses)}::jsonb) AS x("teacherId" int,"classId" int) ON CONFLICT DO NOTHING`;
    if (data.teacherSubjects?.length) {
      await this.sql`DELETE FROM teacher_subjects`;
      await this
        .sql`INSERT INTO teacher_subjects(teacher_id,subject_id) SELECT "teacherId","subjectId" FROM jsonb_to_recordset(${j(data.teacherSubjects)}::jsonb) AS x("teacherId" int,"subjectId" int) ON CONFLICT DO NOTHING`;
    }
    await this
      .sql`INSERT INTO parent_students(parent_id,student_id) SELECT "parentId","studentId" FROM jsonb_to_recordset(${j(data.parentStudents)}::jsonb) AS x("parentId" int,"studentId" int) ON CONFLICT DO NOTHING`;
    await this
      .sql`INSERT INTO attendance(student_id,date,status,excuse_reason) SELECT "studentId",date,status,"excuseReason" FROM jsonb_to_recordset(${j(data.attendance)}::jsonb) AS x("studentId" int,date date,status text,"excuseReason" text)
      ON CONFLICT(student_id,date) DO UPDATE SET status=EXCLUDED.status,excuse_reason=EXCLUDED.excuse_reason`;
    await this
      .sql`INSERT INTO grades(id,student_id,subject_id,score,term,recorded_by,recorded_at) SELECT id,"studentId","subjectId",score,term,"recordedBy","recordedAt" FROM jsonb_to_recordset(${j(data.grades)}::jsonb) AS x(id int,"studentId" int,"subjectId" int,score numeric,term text,"recordedBy" int,"recordedAt" date)
      ON CONFLICT(id) DO UPDATE SET student_id=EXCLUDED.student_id,subject_id=EXCLUDED.subject_id,score=EXCLUDED.score,term=EXCLUDED.term,recorded_by=EXCLUDED.recorded_by,recorded_at=EXCLUDED.recorded_at`;
    await this
      .sql`INSERT INTO homework(id,class_id,subject_id,title,due_date) SELECT id,"classId","subjectId",title,"dueDate" FROM jsonb_to_recordset(${j(data.homework)}::jsonb) AS x(id int,"classId" int,"subjectId" int,title text,"dueDate" date)
      ON CONFLICT(id) DO UPDATE SET class_id=EXCLUDED.class_id,subject_id=EXCLUDED.subject_id,title=EXCLUDED.title,due_date=EXCLUDED.due_date`;
    await this
      .sql`INSERT INTO announcements(id,title,body,audience,created_at) SELECT id,title,body,audience,"createdAt" FROM jsonb_to_recordset(${j(data.announcements)}::jsonb) AS x(id int,title text,body text,audience text,"createdAt" date)
      ON CONFLICT(id) DO UPDATE SET title=EXCLUDED.title,body=EXCLUDED.body,audience=EXCLUDED.audience,created_at=EXCLUDED.created_at`;
    await this
      .sql`INSERT INTO calendar_events(id,title,description,type,date,class_id,created_by,created_at,updated_at) SELECT id,title,description,type,date,"classId","createdBy","createdAt","updatedAt" FROM jsonb_to_recordset(${j(data.calendarEvents)}::jsonb) AS x(id int,title text,description text,type text,date date,"classId" int,"createdBy" int,"createdAt" timestamptz,"updatedAt" timestamptz)
      ON CONFLICT(id) DO UPDATE SET title=EXCLUDED.title,description=EXCLUDED.description,type=EXCLUDED.type,date=EXCLUDED.date,class_id=EXCLUDED.class_id,created_by=EXCLUDED.created_by,created_at=EXCLUDED.created_at,updated_at=EXCLUDED.updated_at`;
    await this
      .sql`INSERT INTO tickets(id,sender_id,recipient_id,subject,status,created_at,updated_at,sender_read_at,recipient_read_at) SELECT id,"senderId","recipientId",subject,status,"createdAt","updatedAt","senderReadAt","recipientReadAt" FROM jsonb_to_recordset(${j(data.tickets)}::jsonb) AS x(id int,"senderId" int,"recipientId" int,subject text,status text,"createdAt" timestamptz,"updatedAt" timestamptz,"senderReadAt" timestamptz,"recipientReadAt" timestamptz)
      ON CONFLICT(id) DO UPDATE SET sender_id=EXCLUDED.sender_id,recipient_id=EXCLUDED.recipient_id,subject=EXCLUDED.subject,status=EXCLUDED.status,created_at=EXCLUDED.created_at,updated_at=EXCLUDED.updated_at,sender_read_at=EXCLUDED.sender_read_at,recipient_read_at=EXCLUDED.recipient_read_at`;
    const messages = data.tickets.flatMap((t) =>
      t.messages.map((m) => ({
        id: m.id,
        ticketId: t.id,
        senderId: m.senderId,
        body: m.body,
        createdAt: m.createdAt,
      })),
    );
    await this
      .sql`INSERT INTO ticket_messages(id,ticket_id,sender_id,body,created_at) SELECT id,"ticketId","senderId",body,"createdAt" FROM jsonb_to_recordset(${j(messages)}::jsonb) AS x(id int,"ticketId" int,"senderId" int,body text,"createdAt" timestamptz)
      ON CONFLICT(id) DO UPDATE SET ticket_id=EXCLUDED.ticket_id,sender_id=EXCLUDED.sender_id,body=EXCLUDED.body,created_at=EXCLUDED.created_at`;
    await this
      .sql`INSERT INTO audit_log(id,actor_id,action,entity,entity_id,details,created_at) SELECT id,"actorId",action,entity,"entityId",details,"createdAt" FROM jsonb_to_recordset(${j(data.auditLog)}::jsonb) AS x(id int,"actorId" int,action text,entity text,"entityId" text,details text,"createdAt" timestamptz)
      ON CONFLICT(id) DO UPDATE SET actor_id=EXCLUDED.actor_id,action=EXCLUDED.action,entity=EXCLUDED.entity,entity_id=EXCLUDED.entity_id,details=EXCLUDED.details,created_at=EXCLUDED.created_at`;
    await this
      .sql`SELECT setval(pg_get_serial_sequence('users','id'),COALESCE((SELECT MAX(id) FROM users),1),true)`;
    await this
      .sql`SELECT setval(pg_get_serial_sequence('classes','id'),COALESCE((SELECT MAX(id) FROM classes),1),true)`;
    await this
      .sql`SELECT setval(pg_get_serial_sequence('subjects','id'),COALESCE((SELECT MAX(id) FROM subjects),1),true)`;
    await this
      .sql`SELECT setval(pg_get_serial_sequence('grades','id'),COALESCE((SELECT MAX(id) FROM grades),1),true)`;
    await this
      .sql`SELECT setval(pg_get_serial_sequence('homework','id'),COALESCE((SELECT MAX(id) FROM homework),1),true)`;
    await this
      .sql`SELECT setval(pg_get_serial_sequence('announcements','id'),COALESCE((SELECT MAX(id) FROM announcements),1),true)`;
    await this
      .sql`SELECT setval(pg_get_serial_sequence('calendar_events','id'),COALESCE((SELECT MAX(id) FROM calendar_events),1),true)`;
    await this
      .sql`SELECT setval(pg_get_serial_sequence('tickets','id'),COALESCE((SELECT MAX(id) FROM tickets),1),true)`;
    await this
      .sql`SELECT setval(pg_get_serial_sequence('ticket_messages','id'),COALESCE((SELECT MAX(id) FROM ticket_messages),1),true)`;
    await this
      .sql`SELECT setval(pg_get_serial_sequence('audit_log','id'),COALESCE((SELECT MAX(id) FROM audit_log),1),true)`;
    await this.pruneExtraClasses();
    await this.recordAudit(
      actorId,
      'backup.restore',
      'backup',
      null,
      `پشتیبان ${data.exportedAt} بازیابی شد؛ رکوردهای موجود حذف نشدند و رمزها تغییر نکردند`,
    );
    return {
      users: data.users.length,
      classes: data.classes.length,
      subjects: data.subjects.length,
      students: data.students.length,
      teacherClasses: data.teacherClasses.length,
      teacherSubjects: data.teacherSubjects?.length ?? 0,
      parentStudents: data.parentStudents.length,
      attendance: data.attendance.length,
      grades: data.grades.length,
      homework: data.homework.length,
      announcements: data.announcements.length,
      calendarEvents: data.calendarEvents.length,
      tickets: data.tickets.length,
      auditLog: data.auditLog.length,
    };
  }

  async counts(): Promise<{
    students: number;
    classes: number;
    teachers: number;
    parents: number;
  }> {
    await this.ensureSchema();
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
