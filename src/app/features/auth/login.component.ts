import { Component, ElementRef, OnDestroy, OnInit, QueryList, ViewChildren, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { apiErrorMessage } from '../../core/api.service';
import { normalizeDigits } from '../../shared/ui';
import { toFa } from '../../core/models';

interface DemoAccount {
  label: string;
  kind: 'staff' | 'parent';
  username?: string;
  password?: string;
  phone?: string;
  display: string;
}

/**
 * صفحه ورود.
 * مدیر، معلم و دانش‌آموز با نام کاربری و رمز؛ والدین با شماره موبایل و کد یک‌بارمصرف.
 * در فاز اول پیامک شبیه‌سازی می‌شود و کد روی صفحه نشان داده می‌شود.
 */
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="splash">
     <div class="splash-inner">
    <div class="login-hero">
      <span class="bubble bubble-a" aria-hidden="true"></span>
      <span class="bubble bubble-b" aria-hidden="true"></span>
      <span class="bubble bubble-c" aria-hidden="true"></span>
      <div class="mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 1.8 14.3 8.2 21 8.5 15.8 12.7 17.5 19.2 12 15.6 6.5 19.2 8.2 12.7 3 8.5 9.7 8.2z" />
        </svg>
      </div>
      <h1 class="chrome-title">سامانه مدیریت مدرسه</h1>
      <p>حضور و غیاب، نمرات، تکلیف‌ها و اطلاعیه‌ها در یک پنجره براق</p>
      <div class="hero-tags" aria-hidden="true">
        <span class="hero-tag tag-aqua">حضور و غیاب</span>
        <span class="hero-tag tag-pink">نمرات</span>
        <span class="hero-tag tag-lime">اطلاعیه‌ها</span>
      </div>
    </div>

    <div class="container narrow login-body">
      <div class="login-panel window" [class.shake]="shaking">
        <div class="window-bar" aria-hidden="true">
          <span class="window-title">ورود به سامانه</span>
          <span class="window-dots"><i></i><i></i><i></i></span>
        </div>
        <div class="tabs" role="group" aria-label="نوع ورود">
          <button type="button" [attr.aria-pressed]="tab === 'staff'"
                  [class.active]="tab === 'staff'" (click)="switchTab('staff')">
            مدیر، معلم و دانش‌آموز
          </button>
          <button type="button" [attr.aria-pressed]="tab === 'parent'"
                  [class.active]="tab === 'parent'" (click)="switchTab('parent')">
            والدین
          </button>
        </div>

        <div class="error-box" *ngIf="error" role="alert">{{ error }}</div>

        <!-- ورود با نام کاربری -->
        <form *ngIf="tab === 'staff'" (ngSubmit)="loginStaff()" novalidate>
          <div class="field">
            <label for="username">نام کاربری</label>
            <input id="username" class="ltr" name="username" [(ngModel)]="username"
                   autocomplete="username" placeholder="مثلاً modir" required
                   [class.invalid]="triedStaff && !username.trim()" />
            <p class="field-hint error" *ngIf="triedStaff && !username.trim()">
              نام کاربری را وارد کنید.
            </p>
          </div>
          <div class="field">
            <label for="password">رمز عبور</label>
            <div class="input-wrap">
              <input id="password" class="ltr" [type]="showPassword ? 'text' : 'password'"
                     name="password" [(ngModel)]="password"
                     autocomplete="current-password" required
                     [class.invalid]="triedStaff && !password"
                     (keyup)="checkCaps($event)" (keydown)="checkCaps($event)" />
              <button type="button" class="input-action"
                      [attr.aria-label]="showPassword ? 'پنهان کردن رمز' : 'نمایش رمز'"
                      (click)="showPassword = !showPassword">
                <svg *ngIf="!showPassword" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                     stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                <svg *ngIf="showPassword" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                     stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M9.9 4.6A9.8 9.8 0 0 1 12 4.5c6.5 0 10 7.5 10 7.5a17.6 17.6 0 0 1-3.2 4" />
                  <path d="M6.6 6.9A16.9 16.9 0 0 0 2 12s3.5 7.5 10 7.5c1.4 0 2.7-.3 3.9-.9" />
                  <path d="m2 2 20 20" />
                </svg>
              </button>
            </div>
            <p class="field-hint error" *ngIf="triedStaff && !password">رمز عبور را وارد کنید.</p>
            <p class="field-hint warn" *ngIf="capsLock">کلید Caps Lock روشن است.</p>
          </div>
          <button class="btn block" type="submit" [disabled]="loading">
            <span class="spinner" *ngIf="loading" aria-hidden="true"></span>
            {{ loading ? 'در حال ورود…' : 'ورود' }}
          </button>
        </form>

        <!-- ورود والدین با موبایل -->
        <form *ngIf="tab === 'parent' && !otpToken" (ngSubmit)="requestCode()" novalidate>
          <div class="field">
            <label for="phone">شماره موبایل والدین</label>
            <input id="phone" class="ltr" name="phone" [(ngModel)]="phone"
                   inputmode="tel" autocomplete="tel" placeholder="09120000001" required
                   maxlength="11" [class.invalid]="triedPhone && !phoneValid"
                   (ngModelChange)="onPhoneInput($event)" />
            <p class="field-hint" *ngIf="!triedPhone || phoneValid">
              شماره ۱۱ رقمی که با ۰۹ شروع می‌شود؛ کد ورود برایش ساخته می‌شود.
            </p>
            <p class="field-hint error" *ngIf="triedPhone && !phoneValid">
              شماره موبایل درست نیست؛ باید ۱۱ رقم و با ۰۹ شروع شود.
            </p>
          </div>
          <button class="btn block" type="submit" [disabled]="loading">
            <span class="spinner" *ngIf="loading" aria-hidden="true"></span>
            {{ loading ? 'در حال ساخت کد…' : 'دریافت کد ورود' }}
          </button>
        </form>

        <form *ngIf="tab === 'parent' && otpToken" (ngSubmit)="verifyCode()" novalidate>
          <div class="success-box">
            کد ورود شما: <strong class="demo-code">{{ demoCodeFa }}</strong>
            <span class="muted">(در نسخه واقعی با پیامک ارسال می‌شود)</span>
          </div>
          <div class="field">
            <label id="otpLabel" for="otp-0">کد چهاررقمی را وارد کنید</label>
            <div class="otp-row" dir="ltr" role="group" aria-labelledby="otpLabel"
                 (paste)="onOtpPaste($event)">
              <input #otpBox *ngFor="let digit of otpDigits; let i = index"
                     class="otp-box" type="text" inputmode="numeric"
                     [id]="'otp-' + i"
                     [attr.autocomplete]="i === 0 ? 'one-time-code' : 'off'"
                     maxlength="1" [value]="digit" [attr.aria-label]="'رقم ' + toFa(i + 1) + ' کد'"
                     (input)="onOtpInput(i, $event)" (keydown)="onOtpKeydown(i, $event)" />
            </div>
            <p class="field-hint">
              کد به شماره <span class="ltr-inline">{{ toFa(phone) }}</span> ساخته شد.
            </p>
          </div>
          <button class="btn block" type="submit" [disabled]="loading || code.length < 4">
            <span class="spinner" *ngIf="loading" aria-hidden="true"></span>
            {{ loading ? 'در حال ورود…' : 'ورود به سامانه' }}
          </button>
          <div class="otp-actions">
            <button class="link-btn" type="button" [disabled]="resendIn > 0 || loading"
                    (click)="resendCode()">
              {{ resendIn > 0 ? 'ارسال دوباره کد تا ' + toFa(resendIn) + ' ثانیه دیگر' : 'ارسال دوباره کد' }}
            </button>
            <button class="link-btn" type="button" (click)="resetOtp()">
              شماره دیگری وارد می‌کنم
            </button>
          </div>
        </form>
      </div>

      <div class="demo-panel window">
        <div class="window-bar" aria-hidden="true">
          <span class="window-title">حساب‌های نمونه</span>
          <span class="window-dots"><i></i><i></i><i></i></span>
        </div>
        <h2>برای ارائه، یک حساب نمونه انتخاب کنید</h2>
        <p class="demo-hint">این حساب‌ها نمونه‌اند؛ روی هر برچسب کلیک کنید تا فرم خودش پر شود.</p>
        <div class="sticker-grid">
          <button type="button" class="demo-card" *ngFor="let demo of demoAccounts"
                  (click)="fillDemo(demo)">
            <span class="demo-avatar" aria-hidden="true">{{ demo.label.charAt(0) }}</span>
            <span class="demo-label">{{ demo.label }}</span>
            <span class="cred">{{ demo.display }}</span>
          </button>
        </div>
      </div>
      <div class="splash-foot">سامانه مدیریت مدرسه · حضور و غیاب، نمرات و اطلاعیه‌ها</div>
     </div>
    </div>
  `,
})
export class LoginComponent implements OnInit, OnDestroy {
  @ViewChildren('otpBox') otpBoxes!: QueryList<ElementRef<HTMLInputElement>>;

  private auth = inject(AuthService);
  private router = inject(Router);

  readonly toFa = toFa;
  readonly normalizeDigits = normalizeDigits;

  tab: 'staff' | 'parent' = 'staff';
  username = '';
  password = '';
  phone = '';
  otpDigits: string[] = ['', '', '', ''];
  otpToken = '';
  demoCode = '';
  error = '';
  loading = false;
  showPassword = false;
  capsLock = false;
  triedStaff = false;
  triedPhone = false;
  shaking = false;
  resendIn = 0;
  private resendTimer: ReturnType<typeof setInterval> | null = null;

  readonly demoAccounts: DemoAccount[] = [
    { label: 'مدیر', kind: 'staff', username: 'modir', password: 'modir123', display: 'modir / modir123' },
    { label: 'معلم هفتم الف', kind: 'staff', username: 'moallem1', password: 'moallem123', display: 'moallem1 / moallem123' },
    { label: 'معلم هشتم ب', kind: 'staff', username: 'moallem2', password: 'moallem123', display: 'moallem2 / moallem123' },
    { label: 'دانش‌آموز', kind: 'staff', username: 'danesh1', password: '123456', display: 'danesh1 / 123456' },
    { label: 'والدین (دو فرزند)', kind: 'parent', phone: '09120000001', display: '09120000001' },
  ];

  get code(): string {
    return this.otpDigits.join('');
  }

  get phoneValid(): boolean {
    return /^09\d{9}$/.test(this.phone);
  }

  get demoCodeFa(): string {
    return toFa(this.demoCode);
  }

  ngOnInit(): void {
    const user = this.auth.currentUser();
    if (this.auth.isLoggedIn && user) {
      void this.router.navigate([this.auth.homeRoute(user.role)]);
    }
  }

  ngOnDestroy(): void {
    this.stopResendTimer();
  }

  switchTab(tab: 'staff' | 'parent'): void {
    this.tab = tab;
    this.error = '';
  }

  /** پر کردن فرم با حساب نمونه (برای ارائه). */
  fillDemo(demo: DemoAccount): void {
    this.error = '';
    if (demo.kind === 'staff') {
      this.tab = 'staff';
      this.username = demo.username ?? '';
      this.password = demo.password ?? '';
      this.triedStaff = false;
    } else {
      this.tab = 'parent';
      this.resetOtp();
      this.phone = demo.phone ?? '';
      this.triedPhone = false;
    }
    document.querySelector('.login-panel')?.scrollIntoView({ block: 'center' });
  }

  onPhoneInput(value: string): void {
    this.phone = normalizeDigits(value).replace(/[^0-9]/g, '').slice(0, 11);
  }

  checkCaps(event: KeyboardEvent): void {
    this.capsLock = event.getModifierState?.('CapsLock') ?? false;
  }

  loginStaff(): void {
    this.triedStaff = true;
    if (!this.username.trim() || !this.password) return;
    this.loading = true;
    this.error = '';
    this.auth.login(this.username.trim(), this.password).subscribe({
      next: (res) => {
        this.loading = false;
        void this.router.navigate([this.auth.homeRoute(res.user.role)]);
      },
      error: (err) => {
        this.loading = false;
        this.fail(apiErrorMessage(err, 'ورود انجام نشد؛ نام کاربری و رمز را بررسی کنید.'));
      },
    });
  }

  requestCode(): void {
    this.triedPhone = true;
    if (!this.phoneValid) return;
    this.loading = true;
    this.error = '';
    this.auth.requestOtp(this.phone).subscribe({
      next: (res) => {
        this.loading = false;
        this.otpToken = res.otpToken;
        this.demoCode = res.demoCode;
        this.otpDigits = ['', '', '', ''];
        this.startResendTimer();
        setTimeout(() => this.otpBoxes?.first?.nativeElement.focus(), 60);
      },
      error: (err) => {
        this.loading = false;
        this.fail(apiErrorMessage(err, 'کد ورود ساخته نشد؛ شماره موبایل را بررسی کنید.'));
      },
    });
  }

  resendCode(): void {
    if (this.resendIn > 0) return;
    this.otpToken = '';
    this.requestCode();
  }

  verifyCode(): void {
    if (this.code.length < 4) return;
    this.loading = true;
    this.error = '';
    this.auth.verifyOtp(this.phone, this.code, this.otpToken).subscribe({
      next: (res) => {
        this.loading = false;
        this.stopResendTimer();
        void this.router.navigate([this.auth.homeRoute(res.user.role)]);
      },
      error: (err) => {
        this.loading = false;
        this.fail(apiErrorMessage(err, 'کد ورود اشتباه است.'));
      },
    });
  }

  resetOtp(): void {
    this.otpToken = '';
    this.demoCode = '';
    this.otpDigits = ['', '', '', ''];
    this.error = '';
    this.stopResendTimer();
  }

  onOtpInput(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const digit = normalizeDigits(input.value).replace(/[^0-9]/g, '').slice(-1);
    this.otpDigits[index] = digit;
    input.value = digit;
    if (digit && index < 3) {
      this.otpBoxes.get(index + 1)?.nativeElement.focus();
    }
    if (this.code.length === 4 && !this.loading) this.verifyCode();
  }

  onOtpKeydown(index: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace' && !this.otpDigits[index] && index > 0) {
      this.otpBoxes.get(index - 1)?.nativeElement.focus();
    }
    if (event.key === 'ArrowLeft' && index < 3) this.otpBoxes.get(index + 1)?.nativeElement.focus();
    if (event.key === 'ArrowRight' && index > 0) this.otpBoxes.get(index - 1)?.nativeElement.focus();
  }

  onOtpPaste(event: ClipboardEvent): void {
    event.preventDefault();
    const text = normalizeDigits(event.clipboardData?.getData('text') ?? '')
      .replace(/[^0-9]/g, '')
      .slice(0, 4);
    if (!text) return;
    this.otpDigits = [0, 1, 2, 3].map((i) => text[i] ?? '');
    const next = Math.min(text.length, 3);
    setTimeout(() => this.otpBoxes.get(next)?.nativeElement.focus(), 0);
    if (this.code.length === 4 && !this.loading) this.verifyCode();
  }

  private fail(message: string): void {
    this.error = message;
    this.shaking = true;
    setTimeout(() => (this.shaking = false), 450);
  }

  private startResendTimer(): void {
    this.stopResendTimer();
    this.resendIn = 60;
    this.resendTimer = setInterval(() => {
      this.resendIn -= 1;
      if (this.resendIn <= 0) this.stopResendTimer();
    }, 1000);
  }

  private stopResendTimer(): void {
    if (this.resendTimer) clearInterval(this.resendTimer);
    this.resendTimer = null;
    this.resendIn = 0;
  }
}
