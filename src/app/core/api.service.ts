import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import type {
  Announcement,
  AttendanceRow,
  AttendanceStatus,
  ChildSummary,
  ClassInfo,
  GradeRow,
  Homework,
  StudentInfo,
  Subject,
} from './models';

/** فراخوانی‌های API سامانه؛ توکن JWT توسط اینترسپتور اضافه می‌شود. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  constructor(private http: HttpClient) {}

  getStats(): Observable<{
    counts: { students: number; teachers: number; classes: number; parents: number };
    today: { present: number; absent: number; late: number };
  }> {
    return this.http.get('/api/stats') as Observable<{
      counts: { students: number; teachers: number; classes: number; parents: number };
      today: { present: number; absent: number; late: number };
    }>;
  }

  getClasses(): Observable<{ classes: ClassInfo[] }> {
    return this.http.get<{ classes: ClassInfo[] }>('/api/classes');
  }

  getStudents(classId?: number): Observable<{ students: StudentInfo[] }> {
    let params = new HttpParams();
    if (classId) params = params.set('classId', classId);
    return this.http.get<{ students: StudentInfo[] }>('/api/students', { params });
  }

  getSubjects(): Observable<{ subjects: Subject[] }> {
    return this.http.get<{ subjects: Subject[] }>('/api/subjects');
  }

  getAttendance(opts: { studentId?: number; date?: string } = {}): Observable<{
    attendance: AttendanceRow[];
  }> {
    let params = new HttpParams();
    if (opts.studentId) params = params.set('studentId', opts.studentId);
    if (opts.date) params = params.set('date', opts.date);
    return this.http.get<{ attendance: AttendanceRow[] }>('/api/attendance', { params });
  }

  saveAttendance(
    date: string,
    records: Array<{ studentId: number; status: AttendanceStatus }>,
  ): Observable<{ saved: number }> {
    return this.http.post<{ saved: number }>('/api/attendance', { date, records });
  }

  getGrades(studentId?: number): Observable<{ grades: GradeRow[]; average: number | null }> {
    let params = new HttpParams();
    if (studentId) params = params.set('studentId', studentId);
    return this.http.get<{ grades: GradeRow[]; average: number | null }>('/api/grades', {
      params,
    });
  }

  addGrade(input: {
    studentId: number;
    subjectId: number;
    score: number;
  }): Observable<{ grade: GradeRow }> {
    return this.http.post<{ grade: GradeRow }>('/api/grades', input);
  }

  getAnnouncements(): Observable<{ announcements: Announcement[] }> {
    return this.http.get<{ announcements: Announcement[] }>('/api/announcements');
  }

  addAnnouncement(input: {
    title: string;
    body: string;
    audience: string;
  }): Observable<{ announcement: Announcement }> {
    return this.http.post<{ announcement: Announcement }>('/api/announcements', input);
  }

  getHomework(): Observable<{ homework: Homework[] }> {
    return this.http.get<{ homework: Homework[] }>('/api/homework');
  }

  getChildren(): Observable<{ children: ChildSummary[]; today: string }> {
    return this.http.get<{ children: ChildSummary[]; today: string }>('/api/parent/children');
  }
}

/** متن خطای فارسی برگشتی از API را برای نمایش آماده می‌کند. */
export function apiErrorMessage(err: unknown, fallback = 'خطایی رخ داد؛ دوباره تلاش کنید.'): string {
  const anyErr = err as { error?: { error?: string } };
  return anyErr?.error?.error ?? fallback;
}
