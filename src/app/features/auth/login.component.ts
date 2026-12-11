import { CommonModule } from '@angular/common';
import { Component, ElementRef, QueryList, ViewChildren, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ROLE_HOME } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { RevealDirective } from '../../shared/fx';
import { MascotComponent } from '../../shared/mascot.component';

interface DemoAccount {
  label: string;
  kind: 'staff' | 'parent';
  username?: string;
  password?: string;
  phone?: string;
  hint: string;
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, MascotComponent, RevealDirective],
  template: `
    <div class="login-wrap">
      <div class="login-grid">
        <section class="login-art" reveal>
          <div class="mascot-float">
            <app-mascot [size]="132"></app-mascot>
          </div>
          <h1 class="display">
            مدرسه
            <span class="mark">ما</span>
            <br />
            همه‌چیز
            <span class="mark mark-coral">یکجا</span>
          </h1>
          <p class="lead">
            حضور و غیاب، نمره، تکلیف و اطلاعیه برای مدیر، معلم، دانش‌آموز و
            والدین. والدین با شماره موبایل وارد می‌شوند و وضعیت امروز فرزندشان را
            همان اول می‌بینند.
          </p>
          <div>
            <span class="tag tag-yellow">حضور و غیاب</span>
            <span class="tag tag-mint">نمره‌ها</span>
            <span class="tag tag-pink">اطلاعیه‌ها</span>
          </div>
        </section>

        <section class="panel panel-glass" reveal aria-label="فرم ورود">
          <span class="badge-float">ورود</span>

          <div class="segmented" role="group" aria-label="نوع ورود">
            <button
              type="button"
              [class.active]="tab === 'staff'"
              [attr.aria-pressed]="tab === 'staff'"
              (click)="setTab('staff')"
            >
              مدیر، معلم، دانش‌آموز
            </button>
            <button
              type="button"
              [class.active]="tab === 'parent'"
              [attr.aria-pressed]="tab === 'parent'"
              (click)="setTab('parent')"
            >
              والدین
            </button>
          </div>

          <div *ngIf="error" class="error-box" role="alert">{{ error }}</div>

          <form *ngIf="tab === 'staff'" (ngSubmit)="loginStaff()" novalidate>
            <div class="field">
              <label for="username">نام کاربری</label>
              <input
                id="username"
                name="username"
                class="ltr"
                autocomplete="username"
                [(ngModel)]="username"
                required
              />
            </div>
            <div class="field">
              <label for="password">رمز عبور</label>
              <input
                id="password"
                name="password"
                class="ltr"
                [type]="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                [(ngModel)]="password"
                required
                (keyup)="checkCaps($event)"
              />
              <span class="hint" *ngIf="capsOn">Caps Lock روشن است.</span>
            </div>
            <button
              type="button"
              class="btn btn-ghost btn-small"
              [attr.aria-pressed]="showPassword"
              (click)="showPassword = !showPassword"
            >
              {{ showPassword ? 'پنهان کردن رمز' : 'نمایش رمز' }}
            </button>
            <button
              type="submit"
              class="btn btn-coral btn-block"
              style="margin-top: 1rem"
              [disabled]="busy"
            >
              <span *ngIf="busy" class="spinner" aria-hidden="true"></span>
              {{ busy ? 'در حال ورود' : 'وارد شو' }}
            </button>
          </form>

          <form *ngIf="tab === 'parent' && !otpToken" (ngSubmit)="requestOtp()" novalidate>
            <div class="field">
              <label for="phone">شماره موبایل والدین</label>
              <input
                id="phone"
                name="phone"
                class="ltr"
                inputmode="tel"
                autocomplete="tel"
                placeholder="09120000001"
                [(ngModel)]="phone"
                required
              />
              <span class="hint">شماره باید با ۰۹ شروع شود و ۱۱ رقم باشد.</span>
            </div>
            <button type="submit" class="btn btn-cobalt btn-block" [disabled]="busy">
              <span *ngIf="busy" class="spinner" aria-hidden="true"></span>
              {{ busy ? 'در حال ارسال' : 'کد تایید را بفرست' }}
            </button>
          </form>

          <form *ngIf="tab === 'parent' && otpToken" (ngSubmit)="verifyOtp()" novalidate>
            <div class="success-box" *ngIf="demoCode">
              کد تایید نمونه: <strong>{{ demoCode }}</strong>
              <br />
              <span>برای ارائه دانشگاه، کد روی همین صفحه نشان داده می‌شود.</span>
            </div>
            <div class="field">
              <label id="otp-label">کد چهار رقمی</label>
              <div class="otp-row" role="group" aria-labelledby="otp-label">
                <input
                  *ngFor="let digit of otpDigits; let i = index; trackBy: trackIndex"
                  #otpInput
                  inputmode="numeric"
                  autocomplete="one-time-code"
                  maxlength="1"
                  [attr.aria-label]="'رقم ' + (i + 1) + ' کد تایید'"
                  [value]="otpDigits[i]"
                  (input)="onOtpInput(i, $event)"
                  (keydown)="onOtpKey(i, $event)"
                  (paste)="onOtpPaste($event)"
                />
              </div>
            </div>
            <button type="submit" class="btn btn-coral btn-block" [disabled]="busy">
              <span *ngIf="busy" class="spinner" aria-hidden="true"></span>
              {{ busy ? 'در حال بررسی' : 'تایید و ورود' }}
            </button>
            <button
              type="button"
              class="btn btn-ghost btn-block"
              style="margin-top: 0.7rem"
              [disabled]="busy || resendIn > 0"
              (click)="requestOtp()"
            >
              {{ resendIn > 0 ? 'ارسال دوباره تا ' + resendIn + ' ثانیه دیگر' : 'ارسال دوباره کد' }}
            </button>
          </form>
        </section>
      </div>

      <section class="panel offset-start" style="margin-top: 3rem" reveal>
        <span class="badge-float end">حساب‌های نمونه</span>
        <h2 class="section-title">برای ارائه، روی هر حساب کلیک کن</h2>
        <p class="muted" style="margin: 0.8rem 0 1.2rem">
          این حساب‌ها فقط برای نمایش دانشگاه‌اند و فرم ورود را خودکار پر می‌کنند.
        </p>
        <div class="demo-grid">
          <button
            *ngFor="let account of demoAccounts"
            type="button"
            class="demo-card"
            (click)="fillDemo(account)"
          >
            <span>{{ account.label }} <small class="muted">{{ account.hint }}</small></span>
            <code>{{ account.username || account.phone }}</code>
          </button>
        </div>
      </section>
    </div>
  `,
})
export class LoginComponent {
  @ViewChildren('otpInput') private otpInputs!: QueryList<
    ElementRef<HTMLInputElement>
  >;

  private api = inject(ApiService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);

  tab: 'staff' | 'parent' = 'staff';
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

  readonly demoAccounts: DemoAccount[] = [
    { label: 'مدیر', kind: 'staff', username: 'modir', password: 'modir123', hint: 'نمای کلی مدرسه' },
    { label: 'معلم هفتم الف', kind: 'staff', username: 'moallem1', password: 'moallem123', hint: 'حضور و نمره' },
    { label: 'معلم هشتم ب', kind: 'staff', username: 'moallem2', password: 'moallem123', hint: 'حضور و نمره' },
    { label: 'دانش‌آموز', kind: 'staff', username: 'danesh1', password: '123456', hint: 'امیر حسینی' },
    { label: 'والدین با دو فرزند', kind: 'parent', phone: '09120000001', hint: 'ورود با کد تایید' },
    { label: 'والدین', kind: 'parent', phone: '09120000002', hint: 'ورود با کد تایید' },
  ];

  trackIndex(index: number): number {
    return index;
  }

  setTab(tab: 'staff' | 'parent'): void {
    this.tab = tab;
    this.error = '';
  }

  checkCaps(event: KeyboardEvent): void {
    this.capsOn = event.getModifierState?.('CapsLock') ?? false;
  }

  fillDemo(account: DemoAccount): void {
    this.error = '';
    if (account.kind === 'staff') {
      this.tab = 'staff';
      this.username = account.username ?? '';
      this.password = account.password ?? '';
    } else {
      this.tab = 'parent';
      this.phone = account.phone ?? '';
      this.otpToken = '';
      this.demoCode = '';
      this.otpDigits = ['', '', '', ''];
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    this.toast.info('فرم با حساب نمونه پر شد. حالا دکمه ورود را بزن.');
  }

  loginStaff(): void {
    if (!this.username.trim() || !this.password) {
      this.error = 'نام کاربری و رمز عبور را وارد کنید.';
      return;
    }
    this.busy = true;
    this.error = '';
    this.api.login(this.username.trim(), this.password).subscribe({
      next: (response) => this.finishLogin(response.token, response.user),
      error: (error: unknown) => {
        this.busy = false;
        this.error = errorMessage(error, 'ورود انجام نشد. دوباره تلاش کنید.');
      },
    });
  }

  requestOtp(): void {
    const phone = this.normalizePhone(this.phone);
    if (!/^09\d{9}$/.test(phone)) {
      this.error = 'شماره موبایل را با ۰۹ شروع کنید و ۱۱ رقم وارد کنید.';
      return;
    }
    this.phone = phone;
    this.busy = true;
    this.error = '';
    this.api.requestOtp(phone).subscribe({
      next: (response) => {
        this.busy = false;
        this.otpToken = response.otpToken;
        this.demoCode = response.demoCode;
        this.otpDigits = ['', '', '', ''];
        this.startResendTimer();
        window.setTimeout(() => this.focusOtp(0), 60);
      },
      error: (error: unknown) => {
        this.busy = false;
        this.error = errorMessage(error, 'ارسال کد انجام نشد. دوباره تلاش کنید.');
      },
    });
  }

  verifyOtp(): void {
    const code = this.otpDigits.join('');
    if (code.length !== 4) {
      this.error = 'کد چهار رقمی را کامل وارد کنید.';
      return;
    }
    this.busy = true;
    this.error = '';
    this.api.verifyOtp(this.phone, code, this.otpToken).subscribe({
      next: (response) => this.finishLogin(response.token, response.user),
      error: (error: unknown) => {
        this.busy = false;
        this.error = errorMessage(error, 'کد تایید درست نیست.');
      },
    });
  }

  onOtpInput(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const digit = input.value.replace(/\D/g, '').slice(-1);
    this.otpDigits[index] = digit;
    input.value = digit;
    if (digit && index < 3) this.focusOtp(index + 1);
    if (digit && this.otpDigits.every((value) => value)) this.verifyOtp();
  }

  onOtpKey(index: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace' && !this.otpDigits[index] && index > 0) {
      this.focusOtp(index - 1);
    }
    if (event.key === 'ArrowLeft' && index < 3) this.focusOtp(index + 1);
    if (event.key === 'ArrowRight' && index > 0) this.focusOtp(index - 1);
  }

  onOtpPaste(event: ClipboardEvent): void {
    event.preventDefault();
    const text = event.clipboardData?.getData('text') ?? '';
    const digits = text.replace(/\D/g, '').slice(0, 4).split('');
    this.otpDigits = ['', '', '', ''].map((_, index) => digits[index] ?? '');
    if (digits.length === 4) {
      window.setTimeout(() => this.verifyOtp(), 40);
    } else {
      this.focusOtp(Math.min(digits.length, 3));
    }
  }

  private focusOtp(index: number): void {
    this.otpInputs?.get(index)?.nativeElement.focus();
  }

  private startResendTimer(): void {
    this.resendIn = 60;
    if (this.resendTimer) window.clearInterval(this.resendTimer);
    this.resendTimer = window.setInterval(() => {
      this.resendIn -= 1;
      if (this.resendIn <= 0 && this.resendTimer) {
        window.clearInterval(this.resendTimer);
        this.resendTimer = null;
      }
    }, 1000);
  }

  private normalizePhone(value: string): string {
    return value
      .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
      .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
      .replace(/[\s-]/g, '');
  }

  private finishLogin(
    token: string,
    user: Parameters<AuthService['saveSession']>[1],
  ): void {
    this.busy = false;
    this.auth.saveSession(token, user);
    this.toast.success(`خوش آمدی ${user.name}`);
    void this.router.navigate([ROLE_HOME[user.role]]);
  }
}
