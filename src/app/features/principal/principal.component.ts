import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import type {
  AnnouncementRow, AttendanceStatus, GradeRow, HomeworkRow, PrincipalDashboard,
  Role, StudentRow,
} from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { DatePickerComponent } from '../../shared/date-picker.component';
import { FancySearchComponent, FancySelectComponent, type FancyOption } from '../../shared/fancy-controls.component';
import { ShellComponent, type ShellSection } from '../../shared/shell.component';
import { TicketsComponent } from '../../shared/tickets.component';
import { STATUS_LABEL, faNum, faScore, initials, jalaliDate, jalaliShort, relativeDue, todayIso } from '../../shared/ui';

interface StudentStat { absent:number; late:number; present:number; average:number; risk:number; reasons:string[] }
interface Person { id:number; name:string; role:Role; meta:string; detail:string; risk:number; average:number; absent:number }

@Component({
  selector:'app-principal', standalone:true,
  imports:[CommonModule,FormsModule,ShellComponent,DatePickerComponent,FancySelectComponent,FancySearchComponent,TicketsComponent],
  templateUrl:'./principal.component.html', styleUrls:['./principal.component.css'],
})
export class PrincipalComponent implements OnInit, OnDestroy {
  private api=inject(ApiService); private auth=inject(AuthService); private toast=inject(ToastService);
  readonly sections:ShellSection[]=[
    {id:'overview',label:'نمای کلی'},{id:'attendance',label:'حضور و نمره'},
    {id:'people',label:'دانش‌آموز و معلم'},{id:'communication',label:'ارتباط'},
  ];
  section='overview'; classTab='attendance'; peopleTab='students'; commTab='tickets'; loading=true; saving=false; error='';
  data:PrincipalDashboard|null=null; selectedStudent:StudentRow|null=null;
  attendanceDate=todayIso(); attendanceClass:number|null=null; attendanceSearch=''; attendanceStatus='all';
  gradeSubject:number|null=null; gradeStudentId:number|null=null; gradeSubjectId:number|null=null; gradeScore:number|null=null; gradeScoreText=''; gradeClass:number|null=null; gradeTerm='مستمر نیمسال دوم'; karnameSearch=''; karnameClass:number|null=null;
  peopleSearch=''; peopleClass:number|null=null; peopleSort='name'; peopleRisk='all';
  teacherSearch=''; teacherClass:number|null=null;
  annTitle=''; annBody=''; annAudience='all'; annPersonId:number|null=null; annSearch=''; annFilter='all-filter';

  get todayLabel(){return jalaliDate()}
  get schoolAverage(){return this.average((this.data?.students??[]).map(s=>this.studentFinalAverage(s.userId)))}
  get below10Count(){return this.allFinals.filter(v=>v<10).length}
  get excellentCount(){return this.allFinals.filter(v=>v>=18).length}
  get allFinals(){return (this.data?.students??[]).flatMap(s=>(this.data?.subjects??[]).map(sub=>this.subjectFinal(s.userId,sub.id))).filter((v):v is number=>v!==null)}
  get attendanceRate30(){
    if(!this.data?.students.length)return 0;
    const from=this.isoOffset(-29);
    const rows=this.data.attendance.filter(a=>a.date>=from);
    const attended=rows.filter(a=>a.status==='present'||a.status==='late').length;
    const days=new Set(rows.map(a=>a.date)).size||1;
    return Math.round(attended/(this.data.students.length*days)*100);
  }
  get attendanceTrend(){return this.trend(14)}
  get attendanceTrend30(){return this.trend(30)}
  get subjectStats(){
    if(!this.data)return[];
    return this.data.subjects.map(subject=>{
      const scores=this.data!.students.map(st=>this.subjectFinal(st.userId,subject.id)).filter((v):v is number=>v!==null);
      return {id:subject.id,name:subject.name,average:this.average(scores),count:scores.length,
        below10:scores.filter(s=>s<10).length,min:scores.length?Math.min(...scores):0,max:scores.length?Math.max(...scores):0};
    }).sort((a,b)=>a.average-b.average);
  }
  get classPerformance(){
    if(!this.data)return[];
    return this.data.classStats.map(row=>{
      const ids=new Set(this.data!.students.filter(s=>s.classId===row.classId).map(s=>s.userId));
      return {...row,average:this.average([...ids].map(id=>this.studentFinalAverage(id)))};
    }).sort((a,b)=>b.average-a.average);
  }
  get atRisk(){
    if(!this.data)return[];
    return this.data.students.map(student=>({student,...this.studentStats(student.userId)}))
      .filter(row=>row.risk>0).sort((a,b)=>b.risk-a.risk||a.average-b.average);
  }
  get alerts(){
    if(!this.data)return[];
    const rows:{title:string;detail:string;studentId:number;level:string}[]=[];
    for(const row of this.atRisk.slice(0,8))rows.push({
      title:row.student.name,detail:row.reasons.join(' · '),studentId:row.student.userId,
      level:row.risk>=3?'danger':'warn'});
    if(this.data.today.unrecorded)rows.unshift({title:'حضور امروز کامل ثبت نشده',detail:`${this.fa(this.data.today.unrecorded)} دانش‌آموز وضعیت ندارند`,studentId:this.data.students[0]?.userId??0,level:'warn'});
    return rows;
  }
  get upcoming(){
    if(!this.data)return[];
    return this.data.announcements.slice(0,5).map(a=>({date:a.createdAt,title:a.title,detail:`اطلاعیه ${this.audienceLabel(a.audience)}`}));
  }
  get attendanceStudents(){
    if(!this.data)return[];
    const term=this.norm(this.attendanceSearch);
    return this.data.students.filter(s=>(this.attendanceClass===null||s.classId===this.attendanceClass)
      &&(this.attendanceStatus==='all'||(this.statusOnDate(s.userId)??'unrecorded')===this.attendanceStatus)
      &&(!term||this.norm(`${s.name} ${s.studentCode} ${s.className}`).includes(term)));
  }
  get attendanceSummary(){
    const rows=this.attendanceStudents.map(s=>this.statusOnDate(s.userId));
    return {present:rows.filter(x=>x==='present').length,absent:rows.filter(x=>x==='absent').length,
      late:rows.filter(x=>x==='late').length,unrecorded:rows.filter(x=>!x).length};
  }
  get gradeBands(){
    const grades=this.allFinals.map(score=>({score})); const total=grades.length||1;
    return [{label:'۱۸ تا ۲۰',count:grades.filter(g=>g.score>=18).length},
      {label:'۱۵ تا ۱۸',count:grades.filter(g=>g.score>=15&&g.score<18).length},
      {label:'۱۲ تا ۱۵',count:grades.filter(g=>g.score>=12&&g.score<15).length},
      {label:'۱۰ تا ۱۲',count:grades.filter(g=>g.score>=10&&g.score<12).length},
      {label:'زیر ۱۰',count:grades.filter(g=>g.score<10).length}]
      .map(x=>({...x,percent:Math.round(x.count/total*100)}));
  }
  get karnameRows(){
    if(!this.data)return[];
    return [...this.data.students].filter(st=>(this.karnameClass===null||st.classId===this.karnameClass)&&(!this.norm(this.karnameSearch)||this.norm(`${st.name} ${st.studentCode} ${st.className}`).includes(this.norm(this.karnameSearch))))
      .sort((a,b)=>a.classId-b.classId||a.studentCode.localeCompare(b.studentCode))
      .map(student=>{
        const scores:Record<number,number>={};
        const components:Record<number,Record<string,number>>={};
        for(const sub of this.data!.subjects){
          const final=this.subjectFinal(student.userId,sub.id);
          if(final!==null)scores[sub.id]=final;
          components[sub.id]={};
          for(const g of this.data!.grades.filter(g=>g.studentId===student.userId&&g.subjectId===sub.id)){
            components[sub.id][g.term==='نیمسال اول'?'امتحان نیمسال اول':g.term]=g.score;
          }
        }
        return {student,scores,components,average:this.average(Object.values(scores))};
      });
  }
  get filteredGrades(){return (this.data?.grades??[]).filter(g=>this.gradeSubject===null||g.subjectId===this.gradeSubject)}
  get filteredStudents():Person[]{
    if(!this.data)return[]; const term=this.norm(this.peopleSearch);
    let rows:Person[]=this.data.students.map(s=>{const st=this.studentStats(s.userId);return{
      id:s.userId,name:s.name,role:'student',meta:`${s.className} · کد ${s.studentCode}`,detail:'',risk:st.risk,average:st.average,absent:st.absent}});
    rows=rows.filter(p=>{
      const classOk=this.peopleClass===null||this.data!.students.find(s=>s.userId===p.id)?.classId===this.peopleClass;
      const riskOk=this.peopleRisk==='all'||(this.peopleRisk==='risk'?p.risk>0:p.risk===0); return classOk&&riskOk&&(!term||this.norm(`${p.name} ${p.meta}`).includes(term));
    });
    if(this.peopleSort==='risk')rows.sort((a,b)=>b.risk-a.risk);
    else if(this.peopleSort==='average')rows.sort((a,b)=>(a.average||99)-(b.average||99));
    else if(this.peopleSort==='absent')rows.sort((a,b)=>b.absent-a.absent);
    else rows.sort((a,b)=>a.name.localeCompare(b.name,'fa'));
    return rows;
  }
  classTeacherCount(classId:number){return (this.data?.directory??[]).filter(u=>u.role==='teacher'&&u.classIds.includes(classId)).length}
  get teachers(){
    if(!this.data)return[]; const term=this.norm(this.teacherSearch);
    return this.data.directory.filter(u=>u.role==='teacher')
      .filter(u=>(this.teacherClass===null||u.classIds.includes(this.teacherClass))
        &&(!term||this.norm(`${u.name} ${u.username??''} ${u.classNames.join(' ')}`).includes(term)))
      .map(u=>{
        const classStudents=this.data!.students.filter(s=>u.classIds.includes(s.classId));
        const ids=new Set(classStudents.map(s=>s.userId));
        const todayRows=this.data!.attendance.filter(a=>a.date===todayIso()&&ids.has(a.studentId));
        return {...u,studentCount:classStudents.length,
          average:this.average([...ids].map(id=>this.studentFinalAverage(id))),
          presentToday:todayRows.filter(a=>a.status==='present').length,
          absentToday:todayRows.filter(a=>a.status==='absent').length,
          homeworkCount:this.data!.homework.filter(h=>u.classIds.includes(h.classId)).length};
      }).sort((a,b)=>a.name.localeCompare(b.name,'fa'));
  }
  get classOptions():FancyOption[]{return [{value:null,label:'همه کلاس‌ها'},...(this.data?.classes??[]).map(c=>({value:c.id,label:c.name}))]}
  get studentOptions():FancyOption[]{return (this.data?.students??[]).filter(s=>this.gradeClass===null||s.classId===this.gradeClass).map(s=>({value:s.userId,label:s.name,sub:`${s.className} · کد ${s.studentCode}`}))}
  get attendanceStatusOptions():FancyOption[]{return [{value:'all',label:'همه وضعیت‌ها'},{value:'present',label:'حاضر'},{value:'absent',label:'غایب'},{value:'late',label:'با تأخیر'},{value:'unrecorded',label:'ثبت‌نشده'}]}
  get peopleRiskOptions():FancyOption[]{return [{value:'all',label:'همه دانش‌آموزان'},{value:'risk',label:'فقط نیازمند پیگیری'},{value:'ok',label:'بدون هشدار'}]}
  get gradeTermOptions():FancyOption[]{return this.gradeKinds.map(k=>({value:k.term,label:k.label}))}
  get subjectOptions():FancyOption[]{return (this.data?.subjects??[]).map(s=>({value:s.id,label:s.name}))}
  get sortOptions():FancyOption[]{return [{value:'name',label:'نام'},{value:'risk',label:'بیشترین هشدار'},{value:'average',label:'کمترین میانگین'},{value:'absent',label:'بیشترین غیبت'}]}
  get audienceOptions():FancyOption[]{return [{value:'all',label:'همه'},{value:'parent',label:'والدین'},{value:'student',label:'دانش‌آموزان'},{value:'teacher',label:'معلم‌ها'},{value:'personal',label:'شخصی',sub:'فقط یک نفر'}]}
  get annFilterOptions():FancyOption[]{return [{value:'all-filter',label:'همه اطلاعیه‌ها'},{value:'all',label:'همه'},{value:'parent',label:'والدین'},{value:'student',label:'دانش‌آموزان'},{value:'teacher',label:'معلم‌ها'},{value:'personal',label:'شخصی'}]}
  get personOptions():FancyOption[]{return (this.data?.directory??[]).filter(u=>u.role!=='principal').map(u=>({value:u.id,label:u.name,sub:this.roleLabel(u.role)}))}
  get filteredAnnouncements(){const term=this.norm(this.annSearch);return (this.data?.announcements??[])
    .filter(a=>(this.annFilter==='all-filter'||(this.annFilter==='personal'?a.audience.startsWith('user:'):a.audience===this.annFilter))&&(!term||this.norm(`${a.title} ${a.body}`).includes(term)))}
  get topStudents(){return (this.data?.students??[]).map(student=>({student,average:this.studentStats(student.userId).average})).sort((a,b)=>b.average-a.average).slice(0,5)}
  get worstGrades(){return [...(this.data?.grades??[])].sort((a,b)=>a.score-b.score||b.recordedAt.localeCompare(a.recordedAt)).slice(0,10)}
  get mostAbsent(){return (this.data?.students??[]).map(student=>({student,absent:this.studentStats(student.userId).absent})).sort((a,b)=>b.absent-a.absent).slice(0,5)}
  get weekSchedule(){
    if(!this.data)return[]; const days=['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه'];
    const subjects=this.data.subjects.map(s=>s.name);
    return days.map((day,di)=>({day,cells:this.data!.classes.map((_,ci)=>
      [0,1,2].map(k=>subjects[(di+ci+k)%subjects.length]).join(' · '))}));
  }

  private cacheData:PrincipalDashboard|null=null;
  private finalCache=new Map<string,number|null>();
  private statCache=new Map<number,StudentStat>();
  private clearCache(){this.finalCache.clear();this.statCache.clear()}
  private ensureCache(){if(this.cacheData!==this.data){this.cacheData=this.data;this.clearCache()}}
  norm(v:string){return v.trim().toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))}
  isoOffset(days:number){const d=new Date(`${todayIso()}T00:00:00Z`);d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)}
  studentSubjectGrades(id:number){return (this.data?.subjects??[]).map(subject=>({subject,final:this.subjectFinal(id,subject.id),components:this.gradeKinds.map(k=>({label:k.label,score:(this.data?.grades??[]).find(g=>g.studentId===id&&g.subjectId===subject.id&&g.term===k.term)?.score??null}))})).filter(r=>r.final!==null)}
  attendance60(id:number){const rows=this.studentAttendance(id);return{present:rows.filter(r=>r.status==='present').length,absent:rows.filter(r=>r.status==='absent').length,late:rows.filter(r=>r.status==='late').length,total:rows.length}}
  private refreshTimer:number|null=null;
  ngOnInit(){this.load();this.refreshTimer=window.setInterval(()=>this.load(),30*60*1000)}
  ngOnDestroy(){if(this.refreshTimer)window.clearInterval(this.refreshTimer)}
  load(announce=false){
    this.loading=true;this.error='';
    this.api.principalDashboard().subscribe({
      next:data=>{this.data=data;this.loading=false;if(announce)this.toast.success('اطلاعات پنل تازه شد.')},
      error:e=>{this.loading=false;this.error=errorMessage(e,'بارگذاری پنل مدیر انجام نشد.')}});
  }
  go(section:string){if(section==='students'){this.peopleTab='students';section='people'}else if(section==='teachers'){this.peopleTab='teachers';section='people'}else if(section==='reports'){this.peopleRisk='risk';section='people'}else if(section==='news'||section==='tickets'||section==='calendar'){this.commTab=section;section='communication'}if(section==='people'&&this.peopleTab==='students')this.selectedStudent=null;if(section==='grades'){this.classTab='grades';section='attendance'}else if(section==='attendance'){this.classTab='attendance'}this.section=section;window.scrollTo({top:0,behavior:'smooth'})}
  openClass(classId:number){this.peopleClass=classId;this.go('students')}
  openStudent(id:number){this.selectedStudent=this.data?.students.find(s=>s.userId===id)??null;if(this.selectedStudent){this.peopleTab='students';this.section='people';window.scrollTo({top:0,behavior:'smooth'})}}
  closeStudent(){this.selectedStudent=null;window.scrollTo({top:0,behavior:'smooth'})}
  studentStats(id:number):StudentStat{
    this.ensureCache();const cached=this.statCache.get(id);if(cached)return cached;
    const attendance=(this.data?.attendance??[]).filter(a=>a.studentId===id&&a.date>=this.isoOffset(-29));
    const grades=(this.data?.grades??[]).filter(g=>g.studentId===id);
    const absent=attendance.filter(a=>a.status==='absent').length;
    const late=attendance.filter(a=>a.status==='late').length;
    const present=attendance.filter(a=>a.status==='present').length;
    const average=this.studentFinalAverage(id); const reasons:string[]=[];let risk=0;
    if(absent>=2){risk+=absent>=4?3:2;reasons.push(`${this.fa(absent)} غیبت در ۳۰ روز`)}
    if(late>=3){risk+=1;reasons.push(`${this.fa(late)} تأخیر`)}
    if(grades.length&&average<12){risk+=average<10?3:2;reasons.push(`میانگین ${this.faScore(average)}`)}
    if(grades.some(g=>g.score<10)){risk+=1;reasons.push('نمره زیر ۱۰ دارد')}
    const result={absent,late,present,average,risk,reasons};this.statCache.set(id,result);return result;
  }
  statusText(id:number){const s=this.data?.attendance.find(a=>a.studentId===id&&a.date===todayIso())?.status;return s?STATUS_LABEL[s]:'ثبت نشده'}
  statusOnDate(id:number){return this.data?.attendance.find(a=>a.studentId===id&&a.date===this.attendanceDate)?.status??null}
  statusLabelOnDate(id:number){const s=this.statusOnDate(id);return s?STATUS_LABEL[s]:'ثبت نشده'}
  get gradeStudent(){return (this.data?.students??[]).find(s=>s.userId===this.gradeStudentId)??null}
  get gradeSubjectName(){return (this.data?.subjects??[]).find(s=>s.id===this.gradeSubjectId)?.name??null}
  get gradeScoreValid(){return this.gradeScore!==null&&Number.isFinite(this.gradeScore)&&this.gradeScore>=0&&this.gradeScore<=20&&Math.abs(this.gradeScore*4-Math.round(this.gradeScore*4))<1e-9}
  setGradeScore(value:string){this.gradeScoreText=value;const clean=value.replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٫,]/g,'.').trim();this.gradeScore=clean===''?null:Number(clean)}
  private syncScoreText(){this.gradeScoreText=this.gradeScore===null?'':this.faScore(this.gradeScore)}
  bumpScore(step:number){const base=this.gradeScore!==null&&Number.isFinite(this.gradeScore)?this.gradeScore:0;const next=Math.min(20,Math.max(0,base+step));this.gradeScore=Math.round(next*4)/4;this.syncScoreText()}
  submitGrade(){
    if(!this.gradeStudentId||!this.gradeSubjectId||!this.gradeScoreValid||this.gradeScore===null)return;this.saving=true;
    this.api.addGrade(this.gradeStudentId,this.gradeSubjectId,this.gradeScore,this.gradeTerm).subscribe({
      next:({grade})=>{this.saving=false;this.gradeScore=null;this.gradeScoreText='';if(this.data){const i=this.data.grades.findIndex(g=>g.studentId===grade.studentId&&g.subjectId===grade.subjectId&&g.term===grade.term);if(i>=0)this.data.grades[i]=grade;else this.data.grades.unshift(grade);this.clearCache();}this.toast.success('نمره ثبت شد.');},
      error:e=>{this.saving=false;this.toast.error(errorMessage(e,'ثبت نمره انجام نشد.'))}});
  }
  submitAnnouncement(){
    this.saving=true;
    this.api.addAnnouncement(this.annTitle.trim(),this.annBody.trim(),this.annAudience==='personal'?`user:${this.annPersonId}`:this.annAudience).subscribe({
      next:()=>{this.saving=false;this.annTitle='';this.annBody='';this.annPersonId=null;this.toast.success('اطلاعیه فرستاده شد.');this.load()},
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
  audienceLabel(a:string){
    if(a.startsWith('user:')){const person=(this.data?.directory??[]).find(u=>u.id===Number(a.slice(5)));return person?`شخصی · ${person.name}`:'شخصی';}
    return {all:'همه',principal:'مدیر',teacher:'معلم‌ها',student:'دانش‌آموزان',parent:'والدین'}[a]??a;
  }
  fa(v:number|string){return faNum(v)} faScore(v:number){return faScore(v)}
  faPrecise(v:number){return faNum(v.toFixed(2)).replace('.', '٫')}
  // متوسطه اول: نمره هر نوبت میانگین مستمر و پایانی است؛ نمره سالانه=(نوبت اول+۲×نوبت دوم)/۳.
  readonly gradeKinds:{term:string;label:string;weight:number}[]=[
    {term:'مستمر نیمسال اول',label:'مستمر نوبت اول',weight:1/6},
    {term:'امتحان نیمسال اول',label:'پایانی نوبت اول',weight:1/6},
    {term:'مستمر نیمسال دوم',label:'مستمر نوبت دوم',weight:1/3},
    {term:'امتحان نیمسال دوم',label:'پایانی نوبت دوم',weight:1/3},
  ];
  subjectFinal(studentId:number,subjectId:number):number|null{
    this.ensureCache();const key=`${studentId}:${subjectId}`;if(this.finalCache.has(key))return this.finalCache.get(key)!;
    const rows=(this.data?.grades??[]).filter(g=>g.studentId===studentId&&g.subjectId===subjectId);
    if(!rows.length){this.finalCache.set(key,null);return null;}
    let total=0,weight=0;
    for(const kind of this.gradeKinds){
      const row=rows.find(g=>g.term===kind.term)??(kind.term==='امتحان نیمسال اول'?rows.find(g=>g.term==='نیمسال اول'):undefined);
      if(row){total+=row.score*kind.weight;weight+=kind.weight;}
    }
    const result=!weight?this.average(rows.map(g=>g.score)):total/weight;this.finalCache.set(key,result);return result;
  }
  studentFinalAverage(id:number){
    const finals=(this.data?.subjects??[]).map(sub=>this.subjectFinal(id,sub.id)).filter((v):v is number=>v!==null);
    return this.average(finals);
  }
  initialsOf(name:string){return initials(name)} shortDate(iso:string){return jalaliShort(iso)}
  jalali(iso:string){return jalaliDate(iso)} relative(iso:string){return relativeDue(iso)}
  private trend(days:number){
    if(!this.data)return[];const total=this.data.students.length||1;const out=[];
    for(let offset=-(days-1);offset<=0;offset++){
      const date=new Date(`${todayIso()}T00:00:00Z`);date.setUTCDate(date.getUTCDate()+offset);
      const iso=date.toISOString().slice(0,10);
      const present=this.data.attendance.filter(a=>a.date===iso&&(a.status==='present'||a.status==='late')).length;
      out.push({date:iso,rate:Math.round(present/total*100),
        label:new Intl.DateTimeFormat('fa-IR',{day:'numeric'}).format(new Date(`${iso}T00:00:00`))});
    }return out;
  }
  private average(values:number[]){return values.length?values.reduce((a,b)=>a+b,0)/values.length:0}
  private dayDiff(iso:string){return Math.round((Date.parse(`${iso}T00:00:00Z`)-Date.parse(`${todayIso()}T00:00:00Z`))/86400000)}
}
