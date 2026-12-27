import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  QueryList,
  ViewChild,
  ViewChildren,
  NgZone,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ROLE_HOME } from '../../core/models';
import { ToastService } from '../../core/toast.service';

type RoleId = 'principal' | 'teacher' | 'student' | 'parent';

const TURNSTILE_SITE_KEY = '0x4AAAAAAGzFF7LRtmY9fMUJ';
const TURNSTILE_SCRIPT_ID = 'cloudflare-turnstile-script';

interface TurnstileApi {
  render(
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      language: string;
      theme: 'light';
      size: 'flexible';
      appearance: 'always';
      retry: 'auto';
      'refresh-expired': 'auto';
      callback: (token: string) => void;
      'expired-callback': () => void;
      'timeout-callback': () => void;
      'error-callback': () => void;
    },
  ): string;
  reset(widgetId?: string): void;
  remove(widgetId?: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
    onTurnstileLoad?: () => void;
  }
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main class="login-page">
      <div class="login-board">
        <section class="login-hero">
          <span class="login-date">{{ todayLabel }}</span>
          <h1>سامانه مدیریت مدرسه</h1>
          <p class="login-subtitle">نقش خود را از روی تخته برنامه انتخاب کنید و وارد شوید.</p>
          <div class="login-strip" aria-hidden="true">
            <span *ngFor="let role of roles" [class.active]="selectedRole === role.id"></span>
          </div>
          <nav class="role-list" aria-label="انتخاب نقش">
            <button
              *ngFor="let role of roles"
              type="button"
              [class.active]="selectedRole === role.id"
              [attr.aria-pressed]="selectedRole === role.id"
              (click)="selectRole(role.id)"
            >
              <strong>{{ role.label }}</strong>
              <span>{{ role.hint }}</span>
            </button>
          </nav>
        </section>

        <section class="login-card" aria-label="ورود به سامانه مدیریت مدرسه">
          <h2>ورود {{ selectedLabel }}</h2>
          <p class="login-card-sub">اطلاعات ورود را وارد کنید.</p>

          <div *ngIf="error" class="error-box" role="alert">{{ error }}</div>

          <form *ngIf="selectedRole !== 'parent'" (ngSubmit)="loginStaff()" novalidate>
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
              <div class="password-wrap">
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
                <button
                  type="button"
                  class="password-toggle"
                  [attr.aria-pressed]="showPassword"
                  (click)="showPassword = !showPassword"
                >
                  {{ showPassword ? 'پنهان' : 'نمایش' }}
                </button>
              </div>
              <span class="hint" *ngIf="capsOn">Caps Lock روشن است.</span>
            </div>
            <ng-container *ngTemplateOutlet="turnstileBlock"></ng-container>
            <button
              type="submit"
              class="btn btn-primary btn-block login-submit"
              [disabled]="busy || !turnstileToken"
            >
              <span *ngIf="busy" class="spinner" aria-hidden="true"></span>
              {{ busy ? 'در حال ورود…' : 'ورود' }}
            </button>
            <p class="hint login-help">
              رمزتان را فراموش کرده‌اید؟ برای بازنشانی رمز به دفتر مدرسه مراجعه کنید.
            </p>
          </form>

          <form *ngIf="selectedRole === 'parent' && !otpSent" (ngSubmit)="requestOtp()" novalidate>
            <div class="field">
              <label for="phone">شماره موبایل</label>
              <input
                id="phone"
                name="phone"
                class="ltr"
                inputmode="tel"
                autocomplete="tel"
                placeholder="09xxxxxxxxx"
                [(ngModel)]="phone"
                required
              />
              <span class="hint">شماره باید با ۰۹ شروع شود و ۱۱ رقم باشد.</span>
            </div>
            <ng-container *ngTemplateOutlet="turnstileBlock"></ng-container>
            <button
              type="submit"
              class="btn btn-primary btn-block login-submit"
              [disabled]="busy || !turnstileToken"
            >
              <span *ngIf="busy" class="spinner" aria-hidden="true"></span>
              {{ busy ? 'در حال ارسال' : 'دریافت کد تایید' }}
            </button>
          </form>

          <form *ngIf="selectedRole === 'parent' && otpSent" (ngSubmit)="verifyOtp()" novalidate>
            <div class="success-box" *ngIf="otpMessage">
              {{ otpMessage
              }}<ng-container *ngIf="demoCode">
                کد تایید: <strong>{{ demoCode }}</strong></ng-container
              >
            </div>
            <div class="field">
              <label id="otp-label">کد شش رقمی پیامک‌شده</label>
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
            <ng-container *ngTemplateOutlet="turnstileBlock"></ng-container>
            <button
              type="submit"
              class="btn btn-primary btn-block login-submit"
              [disabled]="busy || !turnstileToken"
            >
              <span *ngIf="busy" class="spinner" aria-hidden="true"></span>
              {{ busy ? 'در حال بررسی' : 'تایید و ورود' }}
            </button>
            <button
              type="button"
              class="btn btn-ghost btn-block login-resend"
              [disabled]="busy || resendIn > 0 || !turnstileToken"
              (click)="requestOtp()"
            >
              {{ resendIn > 0 ? 'ارسال دوباره تا ' + resendIn + ' ثانیه دیگر' : 'ارسال دوباره کد' }}
            </button>
          </form>

          <ng-template #turnstileBlock>
            <div class="field turnstile-field">
              <div #turnstileWidget class="turnstile-widget" aria-label="بررسی امنیتی ورود"></div>
              <p *ngIf="!turnstileToken" class="turnstile-status" aria-live="polite">
                {{ turnstileStatus }}
              </p>
              <button
                *ngIf="turnstileLoadFailed"
                type="button"
                class="btn btn-ghost btn-block"
                (click)="retryTurnstile()"
              >
                تلاش دوباره برای بارگذاری بررسی امنیتی
              </button>
            </div>
          </ng-template>
        </section>
      </div>
    </main>
  `,
})
export class LoginComponent implements AfterViewInit, OnDestroy {
  @ViewChildren('otpInput') private otpInputs!: QueryList<ElementRef<HTMLInputElement>>;
  private turnstileContainer?: HTMLElement;

  @ViewChild('turnstileWidget')
  set turnstileWidget(ref: ElementRef<HTMLElement> | undefined) {
    const container = ref?.nativeElement;
    if (container === this.turnstileContainer) return;
    this.turnstileContainer = container;
    queueMicrotask(() => {
      if (this.turnstileWidgetId) window.turnstile?.remove(this.turnstileWidgetId);
      this.turnstileWidgetId = '';
      this.turnstileToken = '';
      if (this.turnstileContainer && window.turnstile) this.renderTurnstile();
    });
  }
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);
  private zone = inject(NgZone);

  readonly roles: { id: RoleId; label: string; hint: string }[] = [
    { id: 'principal', label: 'مدیر مدرسه', hint: 'نمای کلی و پیگیری مدرسه' },
    { id: 'teacher', label: 'معلم', hint: 'کلاس‌های من، حضور و نمره' },
    { id: 'student', label: 'دانش‌آموز', hint: 'برنامه، نمره و تکلیف' },
    { id: 'parent', label: 'والدین', hint: 'وضعیت فرزندتان با کد پیامکی' },
  ];

  get todayLabel(): string {
    const parts = new Intl.DateTimeFormat('fa-IR', {
      timeZone: 'Asia/Tehran',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).formatToParts(new Date());
    const part = (type: string) => parts.find((x) => x.type === type)?.value ?? '';
    return `${part('weekday')} ${part('day')} ${part('month')}`;
  }

  get selectedLabel(): string {
    return this.roles.find((role) => role.id === this.selectedRole)?.label ?? '';
  }
  selectedRole: RoleId = 'principal';
  username = '';
  password = '';
  phone = '';
  showPassword = false;
  capsOn = false;
  busy = false;
  error = '';
  otpSent = false;
  otpMessage = '';
  demoCode = '';
  otpDigits = ['', '', '', '', '', ''];
  resendIn = 0;
  turnstileToken = '';
  turnstileStatus = 'در حال بارگذاری بررسی امنیتی…';
  turnstileLoadFailed = false;
  private turnstileWidgetId = '';
  private turnstileScriptTimer: number | null = null;
  private resendTimer: number | null = null;

  ngAfterViewInit(): void {
    this.api.warmup().subscribe({ error: () => undefined });
    this.loadTurnstile();
  }

  ngOnDestroy(): void {
    if (this.resendTimer) window.clearInterval(this.resendTimer);
    if (this.turnstileScriptTimer) window.clearTimeout(this.turnstileScriptTimer);
    if (this.turnstileWidgetId) window.turnstile?.remove(this.turnstileWidgetId);
  }

  retryTurnstile(): void {
    this.turnstileLoadFailed = false;
    this.turnstileStatus = 'در حال بارگذاری بررسی امنیتی…';
    if (this.turnstileWidgetId) window.turnstile?.remove(this.turnstileWidgetId);
    this.turnstileWidgetId = '';
    document.getElementById(TURNSTILE_SCRIPT_ID)?.remove();
    delete window.turnstile;
    this.loadTurnstile();
  }

  private loadTurnstile(): void {
    if (window.turnstile) {
      this.renderTurnstile();
      return;
    }
    window.onTurnstileLoad = () => this.renderTurnstile();
    const existing = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
    if (!existing) {
      const script = document.createElement('script');
      script.id = TURNSTILE_SCRIPT_ID;
      script.src =
        'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileLoad';
      script.async = true;
      script.defer = true;
      script.onerror = () => this.turnstileFailed();
      document.head.appendChild(script);
    }
    if (this.turnstileScriptTimer) window.clearTimeout(this.turnstileScriptTimer);
    this.turnstileScriptTimer = window.setTimeout(() => {
      if (!this.turnstileWidgetId) this.turnstileFailed();
    }, 15000);
  }

  private renderTurnstile(): void {
    const container = this.turnstileContainer;
    if (!container || !window.turnstile || this.turnstileWidgetId) return;
    if (this.turnstileScriptTimer) window.clearTimeout(this.turnstileScriptTimer);
    this.turnstileLoadFailed = false;
    this.turnstileStatus = 'برای ادامه، بررسی امنیتی را کامل کنید.';
    this.turnstileWidgetId = window.turnstile.render(container, {
      sitekey: TURNSTILE_SITE_KEY,
      action: 'login',
      language: 'fa',
      theme: 'light',
      size: 'flexible',
      appearance: 'always',
      retry: 'auto',
      'refresh-expired': 'auto',
      callback: (token) => this.zone.run(() => {
        this.turnstileToken = token;
        this.turnstileLoadFailed = false;
        this.turnstileStatus = 'بررسی امنیتی انجام شد.';
        if (
          this.selectedRole === 'parent' &&
          this.otpSent &&
          this.otpDigits.every((digit) => digit)
        ) {
          this.verifyOtp();
        }
      }),
      'expired-callback': () =>
        this.zone.run(() => {
          this.turnstileToken = '';
          this.turnstileStatus = 'بررسی امنیتی منقضی شد؛ لطفاً دوباره انجامش دهید.';
        }),
      'timeout-callback': () =>
        this.zone.run(() => {
          this.turnstileToken = '';
          this.turnstileStatus = 'بررسی امنیتی طول کشید؛ لطفاً دوباره تلاش کنید.';
        }),
      'error-callback': () => this.zone.run(() => this.turnstileFailed()),
    });
  }

  private turnstileFailed(): void {
    this.turnstileToken = '';
    this.turnstileLoadFailed = true;
    this.turnstileStatus = 'بررسی امنیتی بارگذاری نشد. اتصال اینترنت را بررسی و دوباره تلاش کنید.';
  }

  private resetTurnstile(): void {
    this.turnstileToken = '';
    this.turnstileStatus = 'برای ادامه، بررسی امنیتی را کامل کنید.';
    if (this.turnstileWidgetId) window.turnstile?.reset(this.turnstileWidgetId);
  }

  private turnstileReady(): boolean {
    if (this.turnstileToken) return true;
    this.error = this.turnstileLoadFailed
      ? 'بررسی امنیتی بارگذاری نشد. اتصال اینترنت را بررسی و دوباره تلاش کنید.'
      : 'برای ادامه، بررسی امنیتی را کامل کنید.';
    return false;
  }
  selectRole(id: RoleId): void {
    this.selectedRole = id;
    this.error = '';
  }
  trackIndex(index: number): number {
    return index;
  }
  checkCaps(event: KeyboardEvent): void {
    this.capsOn = event.getModifierState?.('CapsLock') ?? false;
  }

  loginStaff(): void {
    if (!this.username.trim() || !this.password) {
      this.error = 'نام کاربری و رمز عبور را وارد کنید.';
      return;
    }
    if (!this.turnstileReady()) return;
    this.busy = true;
    this.error = '';
    this.api.login(this.username.trim(), this.password, this.turnstileToken).subscribe({
      next: (response) => this.finishLogin(response.token, response.user),
      error: (error: unknown) => {
        this.busy = false;
        this.error = errorMessage(error, 'ورود انجام نشد. دوباره تلاش کنید.');
        this.resetTurnstile();
      },
    });
  }

  requestOtp(): void {
    const phone = this.normalizePhone(this.phone);
    if (!/^09\d{9}$/.test(phone)) {
      this.error = 'شماره موبایل را با ۰۹ شروع کنید و ۱۱ رقم وارد کنید.';
      return;
    }
    if (!this.turnstileReady()) return;
    this.phone = phone;
    this.busy = true;
    this.error = '';
    this.api.requestOtp(phone, this.turnstileToken).subscribe({
      next: (response) => {
        this.busy = false;
        this.otpSent = true;
        this.demoCode = response.demoCode ?? '';
        this.otpMessage = response.message;
        this.otpDigits = ['', '', '', '', '', ''];
        this.startResendTimer(response.resendAfterSeconds);
        this.resetTurnstile();
        window.setTimeout(() => this.focusOtp(0), 60);
      },
      error: (error: unknown) => {
        this.busy = false;
        this.error = errorMessage(error, 'ارسال کد انجام نشد. دوباره تلاش کنید.');
        this.resetTurnstile();
      },
    });
  }

  verifyOtp(): void {
    const code = this.otpDigits.join('');
    if (code.length !== 6) {
      this.error = 'کد شش رقمی را کامل وارد کنید.';
      return;
    }
    if (!this.turnstileReady()) return;
    this.busy = true;
    this.error = '';
    this.api.verifyOtp(this.phone, code, this.turnstileToken).subscribe({
      next: (response) => this.finishLogin(response.token, response.user),
      error: (error: unknown) => {
        this.busy = false;
        this.error = errorMessage(error, 'کد تایید درست نیست.');
        this.resetTurnstile();
      },
    });
  }

  onOtpInput(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const digit = input.value.replace(/\D/g, '').slice(-1);
    this.otpDigits[index] = digit;
    input.value = digit;
    if (digit && index < 5) this.focusOtp(index + 1);
    if (digit && this.turnstileToken && this.otpDigits.every((value) => value)) this.verifyOtp();
  }
  onOtpKey(index: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace' && !this.otpDigits[index] && index > 0) this.focusOtp(index - 1);
    if (event.key === 'ArrowLeft' && index < 5) this.focusOtp(index + 1);
    if (event.key === 'ArrowRight' && index > 0) this.focusOtp(index - 1);
  }
  onOtpPaste(event: ClipboardEvent): void {
    event.preventDefault();
    const digits = (event.clipboardData?.getData('text') ?? '')
      .replace(/\D/g, '')
      .slice(0, 6)
      .split('');
    this.otpDigits = ['', '', '', '', '', ''].map((_, index) => digits[index] ?? '');
    if (digits.length === 6 && this.turnstileToken) window.setTimeout(() => this.verifyOtp(), 40);
    else this.focusOtp(Math.min(digits.length, 5));
  }
  private focusOtp(index: number): void {
    this.otpInputs?.get(index)?.nativeElement.focus();
  }
  private startResendTimer(seconds = 60): void {
    this.resendIn = seconds;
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
  private finishLogin(token: string, user: Parameters<AuthService['saveSession']>[1]): void {
    this.zone.run(() => {
      this.busy = false;
      this.auth.saveSession(token, user);
      this.toast.success(`خوش آمدی ${user.name}`);
      const home = ROLE_HOME[user.role];
      // If client-side navigation is dropped (stale lazy chunk, guard race),
      // fall back to a hard navigation instead of leaving the user on the
      // login page until they refresh manually.
      this.router
        .navigateByUrl(home)
        .then((navigated) => {
          if (!navigated && window.location.pathname !== home) {
            window.location.assign(home);
          }
        })
        .catch(() => window.location.assign(home));
    });
  }
}
