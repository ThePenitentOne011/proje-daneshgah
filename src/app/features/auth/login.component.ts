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
        <svg class="school-art" viewBox="0 0 520 210" aria-hidden="true">
          <rect width="520" height="210" rx="24" fill="#e8f3ee" />
          <circle cx="448" cy="42" r="24" fill="#f2c94c" />
          <rect y="176" width="520" height="34" fill="#b9dcc6" />
          <rect x="150" y="82" width="220" height="94" fill="#ffffff" />
          <path d="M132 86 L260 34 L388 86 Z" fill="#315c63" />
          <rect x="246" y="126" width="28" height="50" rx="14" fill="#315c63" />
          <g fill="#b9d9e8">
            <rect x="176" y="104" width="34" height="34" rx="4" />
            <rect x="310" y="104" width="34" height="34" rx="4" />
          </g>
          <path d="M260 34 V16 L292 22 L260 30" fill="#c85d4f" />
          <path d="M92 176 V132" stroke="#6b4a35" stroke-width="8" stroke-linecap="round" />
          <circle cx="92" cy="112" r="30" fill="#5da878" />
          <path d="M428 176 V132" stroke="#6b4a35" stroke-width="8" stroke-linecap="round" />
          <circle cx="428" cy="112" r="30" fill="#5da878" />
        </svg>

        <h1>سامانه مدیریت مدرسه</h1>
        <p class="login-subtitle">نقش خود را انتخاب کنید و وارد شوید.</p>

        <nav class="role-list" aria-label="انتخاب نقش">
          <button *ngFor="let role of roles" type="button" [class.active]="selectedRole === role.id"
            [attr.aria-pressed]="selectedRole === role.id" (click)="selectRole(role.id)">
            {{ role.label }}
          </button>
        </nav>

        <div *ngIf="error" class="error-box" role="alert">{{ error }}</div>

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
  private resendTimer: number | null = null;

  ngOnInit(): void { this.api.warmup().subscribe({ error: () => undefined }); }
  selectRole(id: RoleId): void { this.selectedRole = id; this.error = ''; }
  trackIndex(index: number): number { return index; }
  checkCaps(event: KeyboardEvent): void { this.capsOn = event.getModifierState?.('CapsLock') ?? false; }

  loginStaff(): void {
    if (!this.username.trim() || !this.password) { this.error = 'نام کاربری و رمز عبور را وارد کنید.'; return; }
    this.busy = true; this.error = '';
    this.api.login(this.username.trim(), this.password).subscribe({
      next: (response) => this.finishLogin(response.token, response.user),
      error: (error: unknown) => { this.busy = false; this.error = errorMessage(error, 'ورود انجام نشد. دوباره تلاش کنید.'); },
    });
  }

  requestOtp(): void {
    const phone = this.normalizePhone(this.phone);
    if (!/^09\d{9}$/.test(phone)) { this.error = 'شماره موبایل را با ۰۹ شروع کنید و ۱۱ رقم وارد کنید.'; return; }
    this.phone = phone; this.busy = true; this.error = '';
    this.api.requestOtp(phone).subscribe({
      next: (response) => {
        this.busy = false; this.otpToken = response.otpToken; this.demoCode = response.demoCode;
        this.otpDigits = ['', '', '', '']; this.startResendTimer();
        window.setTimeout(() => this.focusOtp(0), 60);
      },
      error: (error: unknown) => { this.busy = false; this.error = errorMessage(error, 'ارسال کد انجام نشد. دوباره تلاش کنید.'); },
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
