import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  AnnouncementRow,
  AttendanceRow,
  BackupData,
  CalendarEventRow,
  AttendanceStatus,
  GradeRow,
  HomeworkRow,
  PublicUser,
  ScheduleLessonRow,
  SchoolClass,
  PrincipalDashboard,
  StudentRow,
  SubjectRow,
  Ticket,
  TicketRecipient,
} from './models';

interface LoginResponse {
  token: string;
  user: PublicUser;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  warmup(): Observable<{ ok: boolean }> {
    return this.http.get<{ ok: boolean }>('/api/health');
  }

  login(username: string, password: string, turnstileToken: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>('/api/auth/login', {
      username,
      password,
      turnstileToken,
    });
  }

  requestOtp(
    phone: string,
    turnstileToken: string,
  ): Observable<{
    message: string;
    demoCode?: string;
    expiresInSeconds: number;
    resendAfterSeconds: number;
  }> {
    return this.http.post<{
      message: string;
      demoCode?: string;
      expiresInSeconds: number;
      resendAfterSeconds: number;
    }>('/api/auth/otp', { phone, turnstileToken });
  }

  verifyOtp(phone: string, code: string, turnstileToken: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>('/api/auth/otp', {
      phone,
      code,
      turnstileToken,
    });
  }

  schedule(): Observable<{
    lessons: ScheduleLessonRow[];
    classes: SchoolClass[];
    subjects: SubjectRow[];
  }> {
    return this.http.get<{
      lessons: ScheduleLessonRow[];
      classes: SchoolClass[];
      subjects: SubjectRow[];
    }>('/api/classes', { params: new HttpParams().set('schedule', '1') });
  }
  saveSchedule(
    lessons: { id: number; day: number; period: number }[],
  ): Observable<{ lessons: ScheduleLessonRow[] }> {
    return this.http.post<{ lessons: ScheduleLessonRow[] }>('/api/classes?schedule=1', { lessons });
  }
  classes(): Observable<{ classes: SchoolClass[] }> {
    return this.http.get<{ classes: SchoolClass[] }>('/api/classes');
  }

  subjects(): Observable<{ subjects: SubjectRow[] }> {
    return this.http.get<{ subjects: SubjectRow[] }>('/api/subjects');
  }

  students(classId?: number): Observable<{ students: StudentRow[] }> {
    let params = new HttpParams();
    if (classId) params = params.set('classId', String(classId));
    return this.http.get<{ students: StudentRow[] }>('/api/students', { params });
  }

  updateParentPhone(
    parentId: number,
    phone: string,
  ): Observable<{ ok: boolean; parentId: number; phone: string }> {
    return this.http.post<{ ok: boolean; parentId: number; phone: string }>(
      '/api/students?parentPhone=1',
      { parentId, phone },
    );
  }

  children(): Observable<{ children: StudentRow[] }> {
    return this.http.get<{ children: StudentRow[] }>('/api/parent/children');
  }

  attendanceForStudent(studentId: number): Observable<{ attendance: AttendanceRow[] }> {
    const params = new HttpParams().set('studentId', String(studentId));
    return this.http.get<{ attendance: AttendanceRow[] }>('/api/attendance', {
      params,
    });
  }

  attendanceForClass(classId: number, date: string): Observable<{ attendance: AttendanceRow[] }> {
    const params = new HttpParams()
      .set('classId', String(classId))
      .set('from', date)
      .set('to', date);
    return this.http.get<{ attendance: AttendanceRow[] }>('/api/attendance', {
      params,
    });
  }

  saveAttendance(
    date: string,
    records: { studentId: number; status: AttendanceStatus }[],
  ): Observable<{ saved: number; date: string }> {
    return this.http.post<{ saved: number; date: string }>('/api/attendance', {
      date,
      records,
    });
  }

  grades(studentId: number): Observable<{ grades: GradeRow[] }> {
    const params = new HttpParams().set('studentId', String(studentId));
    return this.http.get<{ grades: GradeRow[] }>('/api/grades', { params });
  }

  addGrade(
    studentId: number,
    subjectId: number,
    score: number,
    term = 'مستمر نیمسال دوم',
  ): Observable<{ grade: GradeRow }> {
    return this.http.post<{ grade: GradeRow }>('/api/grades', {
      studentId,
      subjectId,
      score,
      term,
    });
  }

  homework(classId?: number): Observable<{ homework: HomeworkRow[] }> {
    let params = new HttpParams();
    if (classId) params = params.set('classId', String(classId));
    return this.http.get<{ homework: HomeworkRow[] }>('/api/homework', { params });
  }

  announcements(): Observable<{ announcements: AnnouncementRow[] }> {
    return this.http.get<{ announcements: AnnouncementRow[] }>('/api/announcements');
  }

  addAnnouncement(
    title: string,
    body: string,
    audience: string,
  ): Observable<{ announcement: AnnouncementRow }> {
    return this.http.post<{ announcement: AnnouncementRow }>('/api/announcements', {
      title,
      body,
      audience,
    });
  }

  principalDashboard(): Observable<PrincipalDashboard> {
    return this.http.get<PrincipalDashboard>('/api/stats');
  }
  addHomework(
    classId: number,
    subjectId: number,
    title: string,
    dueDate: string,
  ): Observable<{ homework: HomeworkRow }> {
    return this.http.post<{ homework: HomeworkRow }>('/api/homework', {
      classId,
      subjectId,
      title,
      dueDate,
    });
  }
  tickets(): Observable<{ tickets: Ticket[]; recipients: TicketRecipient[] }> {
    return this.http.get<{ tickets: Ticket[]; recipients: TicketRecipient[] }>('/api/me', {
      params: new HttpParams().set('tickets', '1'),
    });
  }
  createTicket(recipientId: number, subject: string, body: string): Observable<{ ticket: Ticket }> {
    return this.http.post<{ ticket: Ticket }>('/api/me?tickets=1', {
      action: 'create',
      recipientId,
      subject,
      body,
    });
  }
  replyTicket(ticketId: number, body: string): Observable<{ ticket: Ticket }> {
    return this.http.post<{ ticket: Ticket }>('/api/me?tickets=1', {
      action: 'reply',
      ticketId,
      body,
    });
  }
  setTicketStatus(ticketId: number, status: 'open' | 'closed'): Observable<{ ticket: Ticket }> {
    return this.http.post<{ ticket: Ticket }>('/api/me?tickets=1', {
      action: 'status',
      ticketId,
      status,
    });
  }
  markTicketRead(ticketId: number): Observable<{ ok: boolean }> {
    return this.http.post<{ ok: boolean }>('/api/me?tickets=1', { action: 'read', ticketId });
  }
  deleteAnnouncement(id: number): Observable<{ deleted: number }> {
    return this.http.delete<{ deleted: number }>('/api/announcements', {
      params: new HttpParams().set('id', String(id)),
    });
  }
  saveCalendarEvent(event: {
    id?: number;
    title: string;
    description: string;
    type: string;
    date: string;
    classId: number | null;
  }): Observable<{ event: CalendarEventRow }> {
    return this.http.post<{ event: CalendarEventRow }>('/api/announcements?events=1', event);
  }
  deleteCalendarEvent(id: number): Observable<{ deleted: number }> {
    return this.http.delete<{ deleted: number }>('/api/announcements', {
      params: new HttpParams().set('events', '1').set('id', String(id)),
    });
  }
  exportBackup(): Observable<{ backup: BackupData }> {
    return this.http.get<{ backup: BackupData }>('/api/stats', {
      params: new HttpParams().set('backup', '1'),
    });
  }
  restoreBackup(
    backup: BackupData,
  ): Observable<{ restored: boolean; counts: Record<string, number> }> {
    return this.http.post<{ restored: boolean; counts: Record<string, number> }>(
      '/api/stats?backup=1',
      { confirm: 'RESTORE', backup },
    );
  }
}

export function errorMessage(error: unknown, fallback: string): string {
  const candidate = error as {
    status?: number;
    error?: { error?: unknown } | string;
  } | null;
  const serverText =
    candidate && typeof candidate.error === 'object' ? candidate.error?.error : undefined;
  if (typeof serverText === 'string' && serverText.trim()) {
    return serverText;
  }
  if (candidate?.status === 401 || candidate?.status === 403) {
    return 'ورود انجام نشد. نام کاربری یا رمز عبور را بررسی کنید.';
  }
  if (!candidate?.status || candidate.status >= 500) {
    return 'سامانه موقتاً در دسترس نیست. کمی بعد دوباره تلاش کنید.';
  }
  return fallback;
}
