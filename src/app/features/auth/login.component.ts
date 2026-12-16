import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnInit, QueryList, ViewChildren, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ROLE_HOME } from '../../core/models';
import { ToastService } from '../../core/toast.service';

type RoleId = 'principal' | 'teacher' | 'student' | 'parent';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main class="login-page">
      <section class="login-card" aria-label="ورود به سامانه مدیریت مدرسه">
        <div class="scene-wrap" [attr.data-scene]="selectedRole" aria-hidden="true">
          <svg class="school-art" viewBox="0 0 520 220" role="img">
            <defs>
              <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="#dff2f2"/><stop offset="1" stop-color="#f7ead2"/>
              </linearGradient>
            </defs>
            <rect width="520" height="220" rx="24" fill="url(#sky)"/>
            <circle cx="462" cy="38" r="23" fill="#f4c95d"/>
            <path d="M0 190 Q130 168 260 188 T520 186 V220 H0Z" fill="#b9dcc6"/>

            <!-- Principal: Iranian school management office -->
            <g *ngIf="selectedRole === 'principal'" class="scene scene-principal">
              <rect x="58" y="34" width="404" height="154" rx="14" fill="#fff7e8"/>
              <path d="M58 62 Q260 20 462 62 V34 H58Z" fill="#315c63"/>
              <rect x="196" y="48" width="128" height="30" rx="8" fill="#ffffff"/>
              <text x="260" y="69" text-anchor="middle" class="scene-sign">مدیریت مدرسه</text>
              <rect x="82" y="92" width="76" height="82" rx="8" fill="#8a5a3b"/>
              <g><rect x="94" y="104" width="12" height="38" fill="#c85d4f"/><rect x="110" y="100" width="12" height="42" fill="#315c63"/><rect x="126" y="106" width="12" height="36" fill="#e3a72f"/><rect x="94" y="150" width="52" height="8" fill="#6b4a35"/></g>
              <rect x="362" y="88" width="72" height="62" rx="32" fill="#b9d9e8" stroke="#315c63" stroke-width="6"/>
              <path d="M398 88 V150 M362 119 H434" stroke="#315c63" stroke-width="4"/>
              <path d="M326 76 V132" stroke="#6b4a35" stroke-width="5" stroke-linecap="round"/>
              <path d="M326 78 H366 V90 H326Z" fill="#239f40"/><path d="M326 90 H366 V102 H326Z" fill="#ffffff"/><path d="M326 102 H366 V114 H326Z" fill="#da0000"/>
              <circle cx="260" cy="104" r="19" fill="#d99a6c"/><path d="M238 104 Q260 76 282 104 Q282 88 260 86 Q238 88 238 104" fill="#263238"/>
              <path d="M232 154 Q236 122 260 122 Q284 122 288 154Z" fill="#315c63"/>
              <rect x="190" y="150" width="140" height="18" rx="6" fill="#8a5a3b"/><rect x="206" y="168" width="14" height="24" fill="#6b4a35"/><rect x="300" y="168" width="14" height="24" fill="#6b4a35"/>
              <rect x="232" y="138" width="56" height="14" rx="3" fill="#ffffff"/><path d="M242 145 H278" stroke="#9db8bd" stroke-width="3"/>
            </g>

            <!-- Teacher: inside an Iranian classroom -->
            <g *ngIf="selectedRole === 'teacher'" class="scene scene-teacher">
              <rect x="48" y="30" width="424" height="160" rx="14" fill="#fff8ec"/>
              <rect x="92" y="48" width="252" height="92" rx="10" fill="#315c63"/>
              <text x="218" y="82" text-anchor="middle" class="board-title">درس امروز</text>
              <path d="M128 104 H308 M154 122 H282" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".75"/>
              <path d="M404 48 V104" stroke="#6b4a35" stroke-width="5" stroke-linecap="round"/>
              <path d="M404 50 H444 V62 H404Z" fill="#239f40"/><path d="M404 62 H444 V74 H404Z" fill="#ffffff"/><path d="M404 74 H444 V86 H404Z" fill="#da0000"/>
              <circle cx="382" cy="112" r="18" fill="#d99a6c"/><path d="M360 112 Q382 84 404 112 L410 148 H354Z" fill="#263238"/>
              <path d="M362 176 Q366 140 382 140 Q398 140 402 176Z" fill="#c85d4f"/>
              <path d="M366 146 L322 112" stroke="#d99a6c" stroke-width="10" stroke-linecap="round"/>
              <g fill="#8a5a3b"><rect x="92" y="164" width="76" height="14" rx="5"/><rect x="190" y="164" width="76" height="14" rx="5"/><rect x="288" y="164" width="76" height="14" rx="5"/></g>
              <g><circle cx="130" cy="148" r="13" fill="#d99a6c"/><circle cx="228" cy="148" r="13" fill="#b9774f"/><circle cx="326" cy="148" r="13" fill="#e0aa7e"/><path d="M112 166 Q130 154 148 166Z" fill="#315c63"/><path d="M210 166 Q228 154 246 166Z" fill="#e3a72f"/><path d="M308 166 Q326 154 344 166Z" fill="#5da878"/></g>
            </g>

            <!-- Student: classroom desks, books and backpack -->
            <g *ngIf="selectedRole === 'student'" class="scene scene-student">
              <rect x="48" y="30" width="424" height="160" rx="14" fill="#fff8ec"/>
              <rect x="142" y="46" width="236" height="76" rx="10" fill="#315c63"/>
              <text x="260" y="79" text-anchor="middle" class="board-title">کلاس درس</text>
              <path d="M184 100 H336" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".75"/>
              <path d="M78 46 V102" stroke="#6b4a35" stroke-width="5" stroke-linecap="round"/>
              <path d="M78 48 H118 V60 H78Z" fill="#239f40"/><path d="M78 60 H118 V72 H78Z" fill="#ffffff"/><path d="M78 72 H118 V84 H78Z" fill="#da0000"/>
              <g>
                <circle cx="150" cy="142" r="17" fill="#d99a6c"/><path d="M126 142 Q150 112 174 142 L178 166 H122Z" fill="#263238"/><path d="M128 184 Q132 160 150 160 Q168 160 172 184Z" fill="#315c63"/>
                <circle cx="260" cy="142" r="17" fill="#b9774f"/><path d="M238 138 Q260 116 282 138 Q260 126 238 138" fill="#263238"/><path d="M238 184 Q242 160 260 160 Q278 160 282 184Z" fill="#e3a72f"/>
                <circle cx="370" cy="142" r="17" fill="#e0aa7e"/><path d="M346 142 Q370 112 394 142 L398 166 H342Z" fill="#5b3a29"/><path d="M348 184 Q352 160 370 160 Q388 160 392 184Z" fill="#5da878"/>
              </g>
              <g fill="#8a5a3b"><rect x="104" y="180" width="92" height="14" rx="5"/><rect x="214" y="180" width="92" height="14" rx="5"/><rect x="324" y="180" width="92" height="14" rx="5"/></g>
              <g><rect x="132" y="168" width="36" height="12" rx="3" fill="#ffffff"/><rect x="242" y="168" width="36" height="12" rx="3" fill="#ffffff"/><rect x="352" y="168" width="36" height="12" rx="3" fill="#ffffff"/></g>
              <rect x="432" y="146" width="34" height="44" rx="12" fill="#c85d4f"/><rect x="442" y="158" width="14" height="18" rx="5" fill="#f2c94c"/>
            </g>

            <!-- Parents: Iranian school entrance with parent and child -->
            <g *ngIf="selectedRole === 'parent'" class="scene scene-parent">
              <rect x="132" y="76" width="256" height="112" fill="#fff7e8"/>
              <path d="M112 82 Q260 18 408 82 L392 98 Q260 48 128 98Z" fill="#315c63"/>
              <rect x="202" y="66" width="116" height="30" rx="8" fill="#ffffff"/>
              <text x="260" y="87" text-anchor="middle" class="scene-sign">مدرسه</text>
              <path d="M232 188 V132 Q260 108 288 132 V188Z" fill="#315c63"/>
              <g fill="#b9d9e8"><rect x="158" y="112" width="38" height="42" rx="18"/><rect x="324" y="112" width="38" height="42" rx="18"/></g>
              <path d="M260 42 V78" stroke="#6b4a35" stroke-width="5" stroke-linecap="round"/>
              <path d="M260 44 H304 V56 H260Z" fill="#239f40"/><path d="M260 56 H304 V68 H260Z" fill="#ffffff"/><path d="M260 68 H304 V80 H260Z" fill="#da0000"/>
              <path d="M226 220 L248 188 H272 L294 220Z" fill="#e7d3ae"/>
              <circle cx="196" cy="142" r="16" fill="#d99a6c"/><path d="M174 142 Q196 112 218 142 L222 174 H170Z" fill="#263238"/><path d="M178 196 Q182 162 196 162 Q210 162 214 196Z" fill="#5da878"/>
              <circle cx="232" cy="158" r="12" fill="#b9774f"/><path d="M214 158 Q232 136 250 158 L252 178 H212Z" fill="#263238"/><path d="M218 196 Q221 174 232 174 Q243 174 246 196Z" fill="#e3a72f"/>
              <path d="M210 172 L224 178" stroke="#d99a6c" stroke-width="7" stroke-linecap="round"/>
              <rect x="246" y="164" width="24" height="32" rx="8" fill="#c85d4f"/>
              <path d="M84 188 V146" stroke="#6b4a35" stroke-width="8" stroke-linecap="round"/><circle cx="84" cy="126" r="28" fill="#5da878"/>
              <path d="M436 188 V146" stroke="#6b4a35" stroke-width="8" stroke-linecap="round"/><circle cx="436" cy="126" r="28" fill="#5da878"/>
            </g>
          </svg>
          <p class="scene-caption">{{ sceneCaption }}</p>
        </div>

        <h1>سامانه مدیریت مدرسه</h1>
        <p class="login-subtitle">نقش خود را انتخاب کنید و وارد شوید.</p>

        <nav class="role-list" aria-label="انتخاب نقش">
          <button *ngFor="let role of roles" type="button" [class.active]="selectedRole === role.id"
            [attr.aria-pressed]="selectedRole === role.id" (click)="selectRole(role.id)">
            {{ role.label }}
          </button>
        </nav>

        <div *ngIf="error" class="error-box" role="alert">{{ error }}</div>

        <ng-template #captchaField>
          <div class="field captcha-field">
            <label for="captcha-answer">کد امنیتی</label>
            <div class="captcha-row">
              <img *ngIf="captchaImage" class="captcha-image" [src]="captchaImage"
                alt="تصویر کد امنیتی" width="200" height="60" />
              <button type="button" class="captcha-refresh" [disabled]="captchaBusy"
                aria-label="گرفتن کد امنیتی تازه" (click)="refreshCaptcha()">
                {{ captchaBusy ? '…' : 'کد تازه' }}
              </button>
            </div>
            <input id="captcha-answer" name="captchaAnswer" class="ltr" autocomplete="off"
              autocapitalize="characters" spellcheck="false" maxlength="5"
              aria-describedby="captcha-hint" placeholder="حروف و عددهای تصویر"
              [(ngModel)]="captchaAnswer" required />
            <span class="hint" id="captcha-hint">حروف و عددهای داخل تصویر را وارد کنید. اگر خوانا نیست، «کد تازه» را بزنید.</span>
          </div>
        </ng-template>

        <form *ngIf="selectedRole !== 'parent'" (ngSubmit)="loginStaff()" novalidate>
          <div class="field">
            <label for="username">نام کاربری</label>
            <input id="username" name="username" class="ltr" autocomplete="username" [(ngModel)]="username" required />
          </div>
          <div class="field">
            <label for="password">رمز عبور</label>
            <div class="password-wrap">
              <input id="password" name="password" class="ltr" [type]="showPassword ? 'text' : 'password'"
                autocomplete="current-password" [(ngModel)]="password" required (keyup)="checkCaps($event)" />
              <button type="button" class="password-toggle" [attr.aria-pressed]="showPassword"
                (click)="showPassword = !showPassword">{{ showPassword ? 'پنهان' : 'نمایش' }}</button>
            </div>
            <span class="hint" *ngIf="capsOn">Caps Lock روشن است.</span>
          </div>
          <ng-container *ngTemplateOutlet="captchaField"></ng-container>
          <button type="submit" class="btn btn-primary btn-block login-submit" [disabled]="busy">
            <span *ngIf="busy" class="spinner" aria-hidden="true"></span>
            {{ busy ? 'در حال ورود' : 'ورود' }}
          </button>
        </form>

        <form *ngIf="selectedRole === 'parent' && !otpToken" (ngSubmit)="requestOtp()" novalidate>
          <div class="field">
            <label for="phone">شماره موبایل</label>
            <input id="phone" name="phone" class="ltr" inputmode="tel" autocomplete="tel"
              placeholder="09xxxxxxxxx" [(ngModel)]="phone" required />
            <span class="hint">شماره باید با ۰۹ شروع شود و ۱۱ رقم باشد.</span>
          </div>
          <ng-container *ngTemplateOutlet="captchaField"></ng-container>
          <button type="submit" class="btn btn-primary btn-block login-submit" [disabled]="busy">
            <span *ngIf="busy" class="spinner" aria-hidden="true"></span>
            {{ busy ? 'در حال ارسال' : 'دریافت کد تایید' }}
          </button>
        </form>

        <form *ngIf="selectedRole === 'parent' && otpToken" (ngSubmit)="verifyOtp()" novalidate>
          <div class="success-box" *ngIf="demoCode">کد تایید: <strong>{{ demoCode }}</strong></div>
          <div class="field">
            <label id="otp-label">کد چهار رقمی</label>
            <div class="otp-row" role="group" aria-labelledby="otp-label">
              <input *ngFor="let digit of otpDigits; let i = index; trackBy: trackIndex" #otpInput
                inputmode="numeric" autocomplete="one-time-code" maxlength="1"
                [attr.aria-label]="'رقم ' + (i + 1) + ' کد تایید'" [value]="otpDigits[i]"
                (input)="onOtpInput(i, $event)" (keydown)="onOtpKey(i, $event)" (paste)="onOtpPaste($event)" />
            </div>
          </div>
          <button type="submit" class="btn btn-primary btn-block login-submit" [disabled]="busy">
            <span *ngIf="busy" class="spinner" aria-hidden="true"></span>
            {{ busy ? 'در حال بررسی' : 'تایید و ورود' }}
          </button>
          <ng-container *ngTemplateOutlet="captchaField"></ng-container>
          <button type="button" class="btn btn-ghost btn-block login-resend"
            [disabled]="busy || resendIn > 0" (click)="requestOtp()">
            {{ resendIn > 0 ? 'ارسال دوباره تا ' + resendIn + ' ثانیه دیگر' : 'ارسال دوباره کد' }}
          </button>
        </form>
      </section>
    </main>
  `,
})
export class LoginComponent implements OnInit {
  @ViewChildren('otpInput') private otpInputs!: QueryList<ElementRef<HTMLInputElement>>;
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);

  readonly roles: { id: RoleId; label: string }[] = [
    { id: 'principal', label: 'مدیر' },
    { id: 'teacher', label: 'معلم' },
    { id: 'student', label: 'دانش‌آموز' },
    { id: 'parent', label: 'والدین' },
  ];
  selectedRole: RoleId = 'principal';
  get sceneCaption(): string {
    return {
      principal: 'دفتر مدیریت مدرسه',
      teacher: 'کلاس درس و تدریس',
      student: 'کلاس دانش‌آموزان',
      parent: 'ورودی مدرسه و خانواده',
    }[this.selectedRole];
  }
  username = '';
  password = '';
  phone = '';
  showPassword = false;
  capsOn = false;
  busy = false;
  error = '';
  otpToken = '';
  demoCode = '';
  otpDigits = ['', '', '', ''];
  resendIn = 0;
  captchaToken = '';
  captchaImage = '';
  captchaAnswer = '';
  captchaBusy = false;
  private resendTimer: number | null = null;

  ngOnInit(): void {
    this.api.warmup().subscribe({ error: () => undefined });
    this.refreshCaptcha();
  }
  refreshCaptcha(): void {
    this.captchaBusy = true;
    this.api.captcha().subscribe({
      next: (response) => {
        this.captchaBusy = false;
        this.captchaToken = response.captchaToken;
        this.captchaImage = response.captchaImage;
        this.captchaAnswer = '';
      },
      error: () => { this.captchaBusy = false; },
    });
  }
  private captchaReady(): boolean {
    if (this.captchaToken && this.captchaAnswer.trim()) return true;
    this.error = 'کد امنیتی را وارد کنید.';
    if (!this.captchaToken) this.refreshCaptcha();
    return false;
  }
  selectRole(id: RoleId): void { this.selectedRole = id; this.error = ''; }
  trackIndex(index: number): number { return index; }
  checkCaps(event: KeyboardEvent): void { this.capsOn = event.getModifierState?.('CapsLock') ?? false; }

  loginStaff(): void {
    if (!this.username.trim() || !this.password) { this.error = 'نام کاربری و رمز عبور را وارد کنید.'; return; }
    if (!this.captchaReady()) return;
    this.busy = true; this.error = '';
    this.api.login(this.username.trim(), this.password, this.captchaToken, this.captchaAnswer.trim()).subscribe({
      next: (response) => this.finishLogin(response.token, response.user),
      error: (error: unknown) => { this.busy = false; this.error = errorMessage(error, 'ورود انجام نشد. دوباره تلاش کنید.'); this.refreshCaptcha(); },
    });
  }

  requestOtp(): void {
    const phone = this.normalizePhone(this.phone);
    if (!/^09\d{9}$/.test(phone)) { this.error = 'شماره موبایل را با ۰۹ شروع کنید و ۱۱ رقم وارد کنید.'; return; }
    if (!this.captchaReady()) return;
    this.phone = phone; this.busy = true; this.error = '';
    this.api.requestOtp(phone, this.captchaToken, this.captchaAnswer.trim()).subscribe({
      next: (response) => {
        this.busy = false; this.otpToken = response.otpToken; this.demoCode = response.demoCode;
        this.otpDigits = ['', '', '', '']; this.startResendTimer(); this.refreshCaptcha();
        window.setTimeout(() => this.focusOtp(0), 60);
      },
      error: (error: unknown) => { this.busy = false; this.error = errorMessage(error, 'ارسال کد انجام نشد. دوباره تلاش کنید.'); this.refreshCaptcha(); },
    });
  }

  verifyOtp(): void {
    const code = this.otpDigits.join('');
    if (code.length !== 4) { this.error = 'کد چهار رقمی را کامل وارد کنید.'; return; }
    this.busy = true; this.error = '';
    this.api.verifyOtp(this.phone, code, this.otpToken).subscribe({
      next: (response) => this.finishLogin(response.token, response.user),
      error: (error: unknown) => { this.busy = false; this.error = errorMessage(error, 'کد تایید درست نیست.'); },
    });
  }

  onOtpInput(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const digit = input.value.replace(/\D/g, '').slice(-1);
    this.otpDigits[index] = digit; input.value = digit;
    if (digit && index < 3) this.focusOtp(index + 1);
    if (digit && this.otpDigits.every((value) => value)) this.verifyOtp();
  }
  onOtpKey(index: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace' && !this.otpDigits[index] && index > 0) this.focusOtp(index - 1);
    if (event.key === 'ArrowLeft' && index < 3) this.focusOtp(index + 1);
    if (event.key === 'ArrowRight' && index > 0) this.focusOtp(index - 1);
  }
  onOtpPaste(event: ClipboardEvent): void {
    event.preventDefault();
    const digits = (event.clipboardData?.getData('text') ?? '').replace(/\D/g, '').slice(0, 4).split('');
    this.otpDigits = ['', '', '', ''].map((_, index) => digits[index] ?? '');
    if (digits.length === 4) window.setTimeout(() => this.verifyOtp(), 40);
    else this.focusOtp(Math.min(digits.length, 3));
  }
  private focusOtp(index: number): void { this.otpInputs?.get(index)?.nativeElement.focus(); }
  private startResendTimer(): void {
    this.resendIn = 60;
    if (this.resendTimer) window.clearInterval(this.resendTimer);
    this.resendTimer = window.setInterval(() => {
      this.resendIn -= 1;
      if (this.resendIn <= 0 && this.resendTimer) { window.clearInterval(this.resendTimer); this.resendTimer = null; }
    }, 1000);
  }
  private normalizePhone(value: string): string {
    return value.replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
      .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit))).replace(/[\s-]/g, '');
  }
  private finishLogin(token: string, user: Parameters<AuthService['saveSession']>[1]): void {
    this.busy = false; this.auth.saveSession(token, user);
    this.toast.success(`خوش آمدی ${user.name}`);
    void this.router.navigate([ROLE_HOME[user.role]]);
  }
}
