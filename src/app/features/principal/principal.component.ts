import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import type {
  AnnouncementRow, AttendanceStatus, GradeRow, HomeworkRow, PrincipalDashboard,
  Role, StudentRow,
} from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { ShellComponent, type ShellSection } from '../../shared/shell.component';
import { STATUS_LABEL, faNum, faScore, greeting, initials, jalaliDate, jalaliShort, relativeDue, todayIso } from '../../shared/ui';

interface StudentStat { absent:number; late:number; present:number; average:number; risk:number; reasons:string[] }
interface Person { id:number; name:string; role:Role; meta:string; detail:string; risk:number; average:number; absent:number }

@Component({
  selector:'app-principal', standalone:true,
  imports:[CommonModule,FormsModule,ShellComponent],
  templateUrl:'./principal.component.html', styleUrls:['./principal.component.css'],
})
export class PrincipalComponent implements OnInit {
  private api=inject(ApiService); private auth=inject(AuthService); private toast=inject(ToastService);
  readonly sections:ShellSection[]=[
    {id:'overview',label:'نمای کلی'},{id:'attendance',label:'حضور و غیاب'},
    {id:'grades',label:'نمره‌ها'},{id:'students',label:'دانش‌آموزان'},
    {id:'teachers',label:'معلم‌ها'},{id:'student-file',label:'پرونده دانش‌آموز'},
    {id:'homework',label:'تکلیف‌ها'},{id:'news',label:'اطلاعیه‌ها'},
    {id:'reports',label:'گزارش و هشدار'},{id:'calendar',label:'تقویم و برنامه'},
    {id:'settings',label:'تنظیمات'},
  ];
  readonly statuses:{id:AttendanceStatus;label:string}[]=[
    {id:'present',label:'حاضر'},{id:'absent',label:'غایب'},{id:'late',label:'با تأخیر'}];
  section='overview'; loading=true; saving=false; error='';
  data:PrincipalDashboard|null=null; selectedStudent:StudentRow|null=null;
  attendanceDate=todayIso(); attendanceClass:number|null=null; attendanceSearch='';
  private draft=new Map<number,AttendanceStatus>();
  gradeSubject:number|null=null; gradeStudentId:number|null=null; gradeSubjectId:number|null=null; gradeScore:number|null=null;
  peopleSearch=''; peopleClass:number|null=null; peopleSort='name';
  teacherSearch=''; teacherClass:number|null=null; fileSearch='';
  homeworkClassId:number|null=null; homeworkSubjectId:number|null=null; homeworkTitle=''; homeworkDue='';
  homeworkSearch=''; homeworkFilter:number|null=null;
  annTitle=''; annBody=''; annAudience='all'; annSearch=''; annFilter='all-filter';
  compact=false; highContrast=false; showAlerts=true;

  get userName(){return this.auth.user()?.name??''}
  get username(){return this.auth.user()?.username??'—'}
  get greetingText(){return greeting()}
  get todayLabel(){return jalaliDate()}
  get generatedLabel(){return this.data?new Intl.DateTimeFormat('fa-IR',{hour:'2-digit',minute:'2-digit'}).format(new Date(this.data.generatedAt)):''}
  get quickActions(){
    if(!this.data)return[];
    return [
      {id:'attendance',label:'حضور امروز',icon:'✓',badge:this.data.today.absent+this.data.today.unrecorded},
      {id:'grades',label:'عملکرد آموزشی',icon:'٪',badge:this.below10Count},
      {id:'students',label:'دانش‌آموزان',icon:'◉',badge:0},
      {id:'teachers',label:'معلم‌ها',icon:'✎',badge:0},
      {id:'homework',label:'تکلیف نزدیک',icon:'▤',badge:this.dueSoon.length},
      {id:'news',label:'اطلاعیه',icon:'✉',badge:0},
      {id:'reports',label:'هشدارها',icon:'!',badge:this.atRisk.length},
      {id:'calendar',label:'تقویم',icon:'▦',badge:0},
    ];
  }
  get schoolAverage(){return this.average(this.data?.grades.map(g=>g.score)??[])}
  get below10Count(){return this.data?.grades.filter(g=>g.score<10).length??0}
  get excellentCount(){return this.data?.grades.filter(g=>g.score>=18).length??0}
  get attendanceRate30(){
    if(!this.data?.students.length)return 0;
    const present=this.data.attendance.filter(a=>a.status==='present').length;
    const days=new Set(this.data.attendance.map(a=>a.date)).size||1;
    return Math.round(present/(this.data.students.length*days)*100);
  }
  get attendanceTrend(){return this.trend(14)}
  get attendanceTrend30(){return this.trend(30)}
  get subjectStats(){
    if(!this.data)return[];
    return this.data.subjects.map(subject=>{
      const grades=this.data!.grades.filter(g=>g.subjectId===subject.id);
      const scores=grades.map(g=>g.score);
      return {id:subject.id,name:subject.name,average:this.average(scores),count:grades.length,
        below10:scores.filter(s=>s<10).length,min:scores.length?Math.min(...scores):0,max:scores.length?Math.max(...scores):0};
    }).sort((a,b)=>a.average-b.average);
  }
  get classPerformance(){
    if(!this.data)return[];
    return this.data.classStats.map(row=>{
      const ids=new Set(this.data!.students.filter(s=>s.classId===row.classId).map(s=>s.userId));
      return {...row,average:this.average(this.data!.grades.filter(g=>ids.has(g.studentId)).map(g=>g.score))};
    }).sort((a,b)=>b.average-a.average);
  }
  get atRisk(){
    if(!this.data)return[];
    return this.data.students.map(student=>({student,...this.studentStats(student.userId)}))
      .filter(row=>row.risk>0).sort((a,b)=>b.risk-a.risk||a.average-b.average);
  }
  get alerts(){
    if(!this.showAlerts||!this.data)return[];
    const rows:{title:string;detail:string;studentId:number;level:string}[]=[];
    for(const row of this.atRisk.slice(0,8))rows.push({
      title:row.student.name,detail:row.reasons.join(' · '),studentId:row.student.userId,
      level:row.risk>=3?'danger':'warn'});
    if(this.data.today.unrecorded)rows.unshift({title:'حضور امروز کامل ثبت نشده',detail:`${this.fa(this.data.today.unrecorded)} دانش‌آموز وضعیت ندارند`,studentId:this.data.students[0]?.userId??0,level:'warn'});
    return rows;
  }
  get upcoming(){
    if(!this.data)return[];
    const today=todayIso();
    const hw=this.data.homework.filter(h=>h.dueDate>=today).map(h=>({date:h.dueDate,title:h.title,detail:`تکلیف ${h.className} · ${h.subjectName}`}));
    const ann=this.data.announcements.slice(0,3).map(a=>({date:today,title:a.title,detail:`اطلاعیه ${this.audienceLabel(a.audience)}`}));
    return [...hw,...ann].sort((a,b)=>a.date.localeCompare(b.date));
  }
  get attendanceStudents(){
    if(!this.data)return[];
    const term=this.attendanceSearch.trim();
    return this.data.students.filter(s=>(this.attendanceClass===null||s.classId===this.attendanceClass)&&(!term||s.name.includes(term)||s.studentCode.includes(term)));
  }
  get attendanceSummary(){
    const rows=this.attendanceStudents.map(s=>this.draftStatus(s.userId));
    return {present:rows.filter(x=>x==='present').length,absent:rows.filter(x=>x==='absent').length,
      late:rows.filter(x=>x==='late').length,unrecorded:rows.filter(x=>!x).length};
  }
  get changedAttendance(){
    if(!this.data)return 0; let count=0;
    for(const [id,status] of this.draft){
      const old=this.data.attendance.find(a=>a.studentId===id&&a.date===this.attendanceDate)?.status;
      if(old!==status)count++;
    } return count;
  }
  get gradeBands(){
    const grades=this.data?.grades??[]; const total=grades.length||1;
    return [{label:'۱۸ تا ۲۰',count:grades.filter(g=>g.score>=18).length},
      {label:'۱۵ تا ۱۸',count:grades.filter(g=>g.score>=15&&g.score<18).length},
      {label:'۱۲ تا ۱۵',count:grades.filter(g=>g.score>=12&&g.score<15).length},
      {label:'۱۰ تا ۱۲',count:grades.filter(g=>g.score>=10&&g.score<12).length},
      {label:'زیر ۱۰',count:grades.filter(g=>g.score<10).length}]
      .map(x=>({...x,percent:Math.round(x.count/total*100)}));
  }
  get filteredGrades(){return (this.data?.grades??[]).filter(g=>this.gradeSubject===null||g.subjectId===this.gradeSubject)}
  get filteredStudents():Person[]{
    if(!this.data)return[]; const term=this.peopleSearch.trim().toLowerCase();
    let rows:Person[]=this.data.students.map(s=>{const st=this.studentStats(s.userId);return{
      id:s.userId,name:s.name,role:'student',meta:`${s.className} · کد ${s.studentCode}`,detail:'',risk:st.risk,average:st.average,absent:st.absent}});
    rows=rows.filter(p=>{
      const classOk=this.peopleClass===null||this.data!.students.find(s=>s.userId===p.id)?.classId===this.peopleClass;
      return classOk&&(!term||`${p.name} ${p.meta}`.toLowerCase().includes(term));
    });
    if(this.peopleSort==='risk')rows.sort((a,b)=>b.risk-a.risk);
    else if(this.peopleSort==='average')rows.sort((a,b)=>(a.average||99)-(b.average||99));
    else if(this.peopleSort==='absent')rows.sort((a,b)=>b.absent-a.absent);
    else rows.sort((a,b)=>a.name.localeCompare(b.name,'fa'));
    return rows;
  }
  get teachers(){
    if(!this.data)return[]; const term=this.teacherSearch.trim().toLowerCase();
    return this.data.directory.filter(u=>u.role==='teacher')
      .filter(u=>(this.teacherClass===null||u.classIds.includes(this.teacherClass))
        &&(!term||`${u.name} ${u.username??''} ${u.classNames.join(' ')}`.toLowerCase().includes(term)))
      .map(u=>{
        const classStudents=this.data!.students.filter(s=>u.classIds.includes(s.classId));
        const ids=new Set(classStudents.map(s=>s.userId));
        const todayRows=this.data!.attendance.filter(a=>a.date===todayIso()&&ids.has(a.studentId));
        return {...u,studentCount:classStudents.length,
          average:this.average(this.data!.grades.filter(g=>ids.has(g.studentId)).map(g=>g.score)),
          presentToday:todayRows.filter(a=>a.status==='present').length,
          absentToday:todayRows.filter(a=>a.status==='absent').length,
          homeworkCount:this.data!.homework.filter(h=>u.classIds.includes(h.classId)).length};
      }).sort((a,b)=>a.name.localeCompare(b.name,'fa'));
  }
  get fileStudents(){
    const term=this.fileSearch.trim().toLowerCase();
    return (this.data?.students??[]).filter(s=>!term||`${s.name} ${s.className} ${s.studentCode}`.toLowerCase().includes(term));
  }
  get dueSoon(){const t=todayIso();return (this.data?.homework??[]).filter(h=>h.dueDate>=t&&this.dayDiff(h.dueDate)<=1)}
  get overdueHomework(){return (this.data?.homework??[]).filter(h=>h.dueDate<todayIso())}
  get homeworkClassCount(){return new Set((this.data?.homework??[]).map(h=>h.classId)).size}
  get filteredHomework(){const term=this.homeworkSearch.trim();return (this.data?.homework??[])
    .filter(h=>(this.homeworkFilter===null||h.classId===this.homeworkFilter)&&(!term||h.title.includes(term)||h.subjectName.includes(term)))
    .sort((a,b)=>a.dueDate.localeCompare(b.dueDate))}
  get filteredAnnouncements(){const term=this.annSearch.trim();return (this.data?.announcements??[])
    .filter(a=>(this.annFilter==='all-filter'||a.audience===this.annFilter)&&(!term||a.title.includes(term)||a.body.includes(term)))}
  get topStudents(){return (this.data?.students??[]).map(student=>({student,average:this.studentStats(student.userId).average})).sort((a,b)=>b.average-a.average).slice(0,5)}
  get mostAbsent(){return (this.data?.students??[]).map(student=>({student,absent:this.studentStats(student.userId).absent})).sort((a,b)=>b.absent-a.absent).slice(0,5)}
  get weekSchedule(){
    if(!this.data)return[]; const days=['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه'];
    const subjects=this.data.subjects.map(s=>s.name);
    return days.map((day,di)=>({day,cells:this.data!.classes.map((_,ci)=>
      [0,1,2].map(k=>subjects[(di+ci+k)%subjects.length]).join(' · '))}));
  }

  ngOnInit(){this.restoreSettings();this.load()}
  load(announce=false){
    this.loading=true;this.error='';
    this.api.principalDashboard().subscribe({
      next:data=>{this.data=data;this.loading=false;this.syncAttendanceDraft();if(announce)this.toast.success('اطلاعات پنل تازه شد.')},
      error:e=>{this.loading=false;this.error=errorMessage(e,'بارگذاری پنل مدیر انجام نشد.')}});
  }
  go(section:string){this.section=section;window.scrollTo({top:0,behavior:'smooth'})}
  openClass(classId:number){this.peopleClass=classId;this.go('students')}
  openStudent(id:number){this.selectedStudent=this.data?.students.find(s=>s.userId===id)??null;if(this.selectedStudent)this.go('student-file')}
  closeStudent(){this.go('students')}
  studentStats(id:number):StudentStat{
    const attendance=(this.data?.attendance??[]).filter(a=>a.studentId===id);
    const grades=(this.data?.grades??[]).filter(g=>g.studentId===id);
    const absent=attendance.filter(a=>a.status==='absent').length;
    const late=attendance.filter(a=>a.status==='late').length;
    const present=attendance.filter(a=>a.status==='present').length;
    const average=this.average(grades.map(g=>g.score)); const reasons:string[]=[];let risk=0;
    if(absent>=2){risk+=absent>=4?3:2;reasons.push(`${this.fa(absent)} غیبت در ۳۰ روز`)}
    if(late>=3){risk+=1;reasons.push(`${this.fa(late)} تأخیر`)}
    if(grades.length&&average<12){risk+=average<10?3:2;reasons.push(`میانگین ${this.faScore(average)}`)}
    if(grades.some(g=>g.score<10)){risk+=1;reasons.push('نمره زیر ۱۰ دارد')}
    return {absent,late,present,average,risk,reasons};
  }
  statusText(id:number){const s=this.data?.attendance.find(a=>a.studentId===id&&a.date===todayIso())?.status;return s?STATUS_LABEL[s]:'ثبت نشده'}
  draftStatus(id:number){return this.draft.get(id)??null}
  setDraft(id:number,status:AttendanceStatus){this.draft.set(id,status)}
  syncAttendanceDraft(){
    this.draft.clear(); if(!this.data)return;
    for(const row of this.data.attendance.filter(a=>a.date===this.attendanceDate))this.draft.set(row.studentId,row.status);
  }
  saveAttendanceDraft(){
    const records=[...this.draft.entries()].map(([studentId,status])=>({studentId,status}));
    if(!records.length)return; this.saving=true;
    this.api.saveAttendance(this.attendanceDate,records).subscribe({
      next:()=>{this.saving=false;this.toast.success('حضور و غیاب ذخیره شد.');this.load()},
      error:e=>{this.saving=false;this.toast.error(errorMessage(e,'ذخیره حضور و غیاب انجام نشد.'))}});
  }
  submitGrade(){
    if(!this.gradeStudentId||!this.gradeSubjectId||this.gradeScore===null)return;this.saving=true;
    this.api.addGrade(this.gradeStudentId,this.gradeSubjectId,this.gradeScore).subscribe({
      next:()=>{this.saving=false;this.gradeScore=null;this.toast.success('نمره ثبت شد.');this.load()},
      error:e=>{this.saving=false;this.toast.error(errorMessage(e,'ثبت نمره انجام نشد.'))}});
  }
  submitHomework(){
    if(!this.homeworkClassId||!this.homeworkSubjectId||!this.homeworkDue)return;this.saving=true;
    this.api.addHomework(this.homeworkClassId,this.homeworkSubjectId,this.homeworkTitle.trim(),this.homeworkDue).subscribe({
      next:()=>{this.saving=false;this.homeworkTitle='';this.toast.success('تکلیف ثبت شد.');this.load()},
      error:e=>{this.saving=false;this.toast.error(errorMessage(e,'ثبت تکلیف انجام نشد.'))}});
  }
  submitAnnouncement(){
    this.saving=true;
    this.api.addAnnouncement(this.annTitle.trim(),this.annBody.trim(),this.annAudience).subscribe({
      next:()=>{this.saving=false;this.annTitle='';this.annBody='';this.toast.success('اطلاعیه فرستاده شد.');this.load()},
      error:e=>{this.saving=false;this.toast.error(errorMessage(e,'فرستادن اطلاعیه انجام نشد.'))}});
  }
  removeAnnouncement(id:number){
    if(!confirm('این اطلاعیه حذف شود؟'))return;
    this.api.deleteAnnouncement(id).subscribe({
      next:()=>{this.toast.success('اطلاعیه حذف شد.');this.load()},
      error:e=>this.toast.error(errorMessage(e,'حذف اطلاعیه انجام نشد.'))});
  }
  studentName(id:number){return this.data?.students.find(s=>s.userId===id)?.name??'—'}
  studentClass(id:number){return this.data?.students.find(s=>s.userId===id)?.className??'—'}
  studentGrades(id:number){return (this.data?.grades??[]).filter(g=>g.studentId===id)}
  studentParents(id:number){return (this.data?.directory??[]).filter(u=>u.role==='parent'&&u.childIds.includes(id))}
  studentAttendance(id:number){return (this.data?.attendance??[]).filter(a=>a.studentId===id).sort((a,b)=>b.date.localeCompare(a.date))}
  attendanceLabel(status:AttendanceStatus){return STATUS_LABEL[status]}
  studentHomework(student:StudentRow):HomeworkRow[]{return (this.data?.homework??[]).filter(h=>h.classId===student.classId)}
  roleLabel(role:Role){return {principal:'مدیر',teacher:'معلم',student:'دانش‌آموز',parent:'والدین'}[role]}
  audienceLabel(a:string){return {all:'همه',principal:'مدیر',teacher:'معلم‌ها',student:'دانش‌آموزان',parent:'والدین'}[a]??a}
  fa(v:number|string){return faNum(v)} faScore(v:number){return faScore(v)}
  initialsOf(name:string){return initials(name)} shortDate(iso:string){return jalaliShort(iso)}
  jalali(iso:string){return jalaliDate(iso)} relative(iso:string){return relativeDue(iso)}
  printReport(){window.print()}
  exportAttendance(){this.download('attendance.csv',['دانش‌آموز','کلاس','تاریخ','وضعیت'],
    (this.data?.attendance??[]).map(a=>[this.studentName(a.studentId),this.studentClass(a.studentId),a.date,STATUS_LABEL[a.status]]))}
  exportGrades(){this.download('grades.csv',['دانش‌آموز','کلاس','درس','نمره','تاریخ'],
    (this.data?.grades??[]).map(g=>[this.studentName(g.studentId),this.studentClass(g.studentId),g.subjectName,g.score,g.recordedAt]))}
  exportPeople(){this.download('students.csv',['نام','کلاس و کد','میانگین','غیبت'],
    this.filteredStudents.map(p=>[p.name,p.meta,p.average.toFixed(2),p.absent]))}
  exportStudents(){this.download('students-report.csv',['دانش‌آموز','کلاس','کد','وضعیت امروز','میانگین','غیبت','تأخیر','هشدار'],
    (this.data?.students??[]).map(s=>{const st=this.studentStats(s.userId);return[s.name,s.className,s.studentCode,this.statusText(s.userId),st.average.toFixed(2),st.absent,st.late,st.reasons.join(' - ')]}))}
  saveSettings(){localStorage.setItem('principal-settings',JSON.stringify({compact:this.compact,highContrast:this.highContrast,showAlerts:this.showAlerts}))}
  resetSettings(){this.compact=false;this.highContrast=false;this.showAlerts=true;this.saveSettings();this.toast.success('تنظیمات نمایش بازنشانی شد.')}
  private restoreSettings(){try{const s=JSON.parse(localStorage.getItem('principal-settings')??'{}');
    this.compact=!!s.compact;this.highContrast=!!s.highContrast;this.showAlerts=s.showAlerts!==false}catch{}}
  private trend(days:number){
    if(!this.data)return[];const total=this.data.students.length||1;const out=[];
    for(let offset=-(days-1);offset<=0;offset++){
      const date=new Date(`${todayIso()}T00:00:00Z`);date.setUTCDate(date.getUTCDate()+offset);
      const iso=date.toISOString().slice(0,10);
      const present=this.data.attendance.filter(a=>a.date===iso&&a.status==='present').length;
      out.push({date:iso,rate:Math.round(present/total*100),
        label:new Intl.DateTimeFormat('fa-IR',{day:'numeric'}).format(new Date(`${iso}T00:00:00`))});
    }return out;
  }
  private average(values:number[]){return values.length?values.reduce((a,b)=>a+b,0)/values.length:0}
  private dayDiff(iso:string){return Math.round((Date.parse(`${iso}T00:00:00Z`)-Date.parse(`${todayIso()}T00:00:00Z`))/86400000)}
  private download(name:string,headers:string[],rows:(string|number)[][]){
    const csv='\ufeff'+[headers,...rows].map(r=>r.map(v=>`"${String(v).replaceAll('"','""')}"`).join(',')).join('\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);
    this.toast.success('فایل گزارش ساخته شد.');
  }
}
