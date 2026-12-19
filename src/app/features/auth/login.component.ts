import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, ElementRef, OnDestroy, QueryList, ViewChild, ViewChildren, inject } from '@angular/core';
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
      <section class="login-card" aria-label="ورود به سامانه مدیریت مدرسه">
        <div class="scene-wrap" [attr.data-scene]="selectedRole">
          <div class="school-viewport" aria-hidden="true">
            <svg class="plan-art" viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice">
              <rect class="plan-ground" x="0" y="0" width="800" height="450" />
              <path class="plan-path" d="M400 0 V450 M0 215 H800" />
              <circle class="plan-court" cx="400" cy="215" r="52" />
              <circle class="plan-court-ring" cx="400" cy="215" r="34" />
              <g class="plan-zone zone-teacher-art">
                <rect x="46" y="42" width="300" height="142" rx="22" />
                <path d="M76 92 H316 M76 122 H316 M76 152 H240" />
                <circle cx="292" cy="152" r="10" />
                <text x="196" y="76">دفتر معلم‌ها</text>
              </g>
              <g class="plan-zone zone-principal-art">
                <rect x="454" y="42" width="300" height="142" rx="22" />
                <path d="M486 118 H722 M486 148 H640" />
                <circle cx="694" cy="148" r="10" />
                <text x="604" y="82">دفتر مدیر</text>
              </g>
              <g class="plan-zone zone-student-art">
                <rect x="46" y="252" width="300" height="156" rx="22" />
                <path d="M84 318 h54 v34 h-54 Z M164 318 h54 v34 h-54 Z M244 318 h54 v34 h-54 Z M84 366 h54 v26 h-54 Z M164 366 h54 v26 h-54 Z M244 366 h54 v26 h-54 Z" />
                <text x="196" y="290">کلاس‌ها</text>
              </g>
              <g class="plan-zone zone-parent-art">
                <rect x="454" y="252" width="300" height="156" rx="22" />
                <path d="M520 408 V330 M688 408 V330 M520 330 H688" />
                <circle cx="604" cy="366" r="13" />
                <text x="604" y="290">ورودی و اولیا</text>
              </g>
              <g class="plan-trees">
                <circle cx="34" cy="222" r="13" /><circle cx="766" cy="222" r="13" />
                <circle cx="400" cy="26" r="11" /><circle cx="400" cy="426" r="11" />
              </g>
            </svg>
          </div>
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
          <ng-container *ngTemplateOutlet="turnstileBlock"></ng-container>
          <button type="submit" class="btn btn-primary btn-block login-submit" [disabled]="busy || !turnstileToken">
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
          <ng-container *ngTemplateOutlet="turnstileBlock"></ng-container>
          <button type="submit" class="btn btn-primary btn-block login-submit" [disabled]="busy || !turnstileToken">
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
          <ng-container *ngTemplateOutlet="turnstileBlock"></ng-container>
          <button type="submit" class="btn btn-primary btn-block login-submit" [disabled]="busy || !turnstileToken">
            <span *ngIf="busy" class="spinner" aria-hidden="true"></span>
            {{ busy ? 'در حال بررسی' : 'تایید و ورود' }}
          </button>
          <button type="button" class="btn btn-ghost btn-block login-resend"
            [disabled]="busy || resendIn > 0 || !turnstileToken" (click)="requestOtp()">
            {{ resendIn > 0 ? 'ارسال دوباره تا ' + resendIn + ' ثانیه دیگر' : 'ارسال دوباره کد' }}
          </button>
        </form>

        <ng-template #turnstileBlock>
          <div class="field turnstile-field">
            <div #turnstileWidget class="turnstile-widget" aria-label="بررسی امنیتی ورود"></div>
            <p class="turnstile-status" [class.ready]="!!turnstileToken" aria-live="polite">
              {{ turnstileStatus }}
            </p>
            <button *ngIf="turnstileLoadFailed" type="button" class="btn btn-ghost btn-block"
              (click)="retryTurnstile()">تلاش دوباره برای بارگذاری بررسی امنیتی</button>
          </div>
        </ng-template>
      </section>
    </main>
  `,
})
export class LoginComponent implements AfterViewInit, OnDestroy {
  @ViewChildren('otpInput') private otpInputs!: QueryList<ElementRef<HTMLInputElement>>;
  private turnstileContainer?: HTMLElement;

  @ViewChild('turnstileWidget')
  private set turnstileWidget(ref: ElementRef<HTMLElement> | undefined) {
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
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileLoad';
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
      callback: (token) => {
        this.turnstileToken = token;
        this.turnstileLoadFailed = false;
        this.turnstileStatus = 'بررسی امنیتی انجام شد.';
        if (this.selectedRole === 'parent' && this.otpToken && this.otpDigits.every((digit) => digit)) {
          this.verifyOtp();
        }
      },
      'expired-callback': () => {
        this.turnstileToken = '';
        this.turnstileStatus = 'بررسی امنیتی منقضی شد؛ لطفاً دوباره انجامش دهید.';
      },
      'timeout-callback': () => {
        this.turnstileToken = '';
        this.turnstileStatus = 'بررسی امنیتی طول کشید؛ لطفاً دوباره تلاش کنید.';
      },
      'error-callback': () => this.turnstileFailed(),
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
  selectRole(id: RoleId): void { this.selectedRole = id; this.error = ''; }
  trackIndex(index: number): number { return index; }
  checkCaps(event: KeyboardEvent): void { this.capsOn = event.getModifierState?.('CapsLock') ?? false; }

  loginStaff(): void {
    if (!this.username.trim() || !this.password) { this.error = 'نام کاربری و رمز عبور را وارد کنید.'; return; }
    if (!this.turnstileReady()) return;
    this.busy = true; this.error = '';
    this.api.login(this.username.trim(), this.password, this.turnstileToken).subscribe({
      next: (response) => this.finishLogin(response.token, response.user),
      error: (error: unknown) => { this.busy = false; this.error = errorMessage(error, 'ورود انجام نشد. دوباره تلاش کنید.'); this.resetTurnstile(); },
    });
  }

  requestOtp(): void {
    const phone = this.normalizePhone(this.phone);
    if (!/^09\d{9}$/.test(phone)) { this.error = 'شماره موبایل را با ۰۹ شروع کنید و ۱۱ رقم وارد کنید.'; return; }
    if (!this.turnstileReady()) return;
    this.phone = phone; this.busy = true; this.error = '';
    this.api.requestOtp(phone, this.turnstileToken).subscribe({
      next: (response) => {
        this.busy = false; this.otpToken = response.otpToken; this.demoCode = response.demoCode;
        this.otpDigits = ['', '', '', '']; this.startResendTimer(); this.resetTurnstile();
        window.setTimeout(() => this.focusOtp(0), 60);
      },
      error: (error: unknown) => { this.busy = false; this.error = errorMessage(error, 'ارسال کد انجام نشد. دوباره تلاش کنید.'); this.resetTurnstile(); },
    });
  }

  verifyOtp(): void {
    const code = this.otpDigits.join('');
    if (code.length !== 4) { this.error = 'کد چهار رقمی را کامل وارد کنید.'; return; }
    if (!this.turnstileReady()) return;
    this.busy = true; this.error = '';
    this.api.verifyOtp(this.phone, code, this.otpToken, this.turnstileToken).subscribe({
      next: (response) => this.finishLogin(response.token, response.user),
      error: (error: unknown) => { this.busy = false; this.error = errorMessage(error, 'کد تایید درست نیست.'); this.resetTurnstile(); },
    });
  }

  onOtpInput(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const digit = input.value.replace(/\D/g, '').slice(-1);
    this.otpDigits[index] = digit; input.value = digit;
    if (digit && index < 3) this.focusOtp(index + 1);
    if (digit && this.turnstileToken && this.otpDigits.every((value) => value)) this.verifyOtp();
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
    if (digits.length === 4 && this.turnstileToken) window.setTimeout(() => this.verifyOtp(), 40);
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
