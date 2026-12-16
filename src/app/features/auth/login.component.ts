import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnInit, QueryList, ViewChildren, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ROLE_HOME } from '../../core/models';
import { ToastService } from '../../core/toast.service';

type ZoneId = 'principal' | 'teacher' | 'student' | 'parent';

interface Zone {
  id: ZoneId;
  place: string;
  label: string;
  hint: string;
  number: string;
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main class="gate-page">
      <section class="gate-shell" aria-label="ورود به سامانه مدیریت مدرسه">
        <div class="campus" aria-hidden="true">
          <div class="campus-top">
            <span class="campus-kicker">درب اصلی مدرسه</span>
            <span class="campus-clock">۰۷:۳۰</span>
          </div>

          <svg class="campus-art" viewBox="0 0 760 430" role="presentation">
            <defs>
              <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="#d9e9fb" />
                <stop offset="1" stop-color="#eef7f0" />
              </linearGradient>
            </defs>
            <rect width="760" height="430" rx="34" fill="url(#sky)" />
            <circle cx="656" cy="72" r="34" fill="#f6d98b" />
            <path d="M0 342 C150 318 250 356 390 340 C540 322 650 350 760 332 L760 430 L0 430 Z" fill="#cfe8d8" />
            <path d="M318 430 L374 330 L410 330 L470 430 Z" fill="#f4ead8" />
            <path d="M374 330 L410 330 L470 430 L430 430 Z" fill="#eadfc9" />

            <!-- main school building -->
            <rect x="190" y="142" width="380" height="196" rx="10" fill="#fffaf0" />
            <rect x="190" y="142" width="380" height="196" rx="10" fill="none" stroke="#d8cdb8" stroke-width="2" />
            <path d="M168 148 L380 72 L592 148 Z" fill="#315c63" />
            <path d="M202 148 L380 88 L558 148 Z" fill="#3d7075" />
            <rect x="356" y="42" width="48" height="58" rx="6" fill="#fffaf0" stroke="#d8cdb8" stroke-width="2" />
            <circle cx="380" cy="71" r="17" fill="#ffffff" stroke="#315c63" stroke-width="4" />
            <path d="M380 71 L380 60 M380 71 L389 76" stroke="#315c63" stroke-width="4" stroke-linecap="round" />
            <path d="M380 42 L380 18 L420 27 L380 38" fill="#c85d4f" />

            <g fill="#b9d9e8" stroke="#7fa9ba" stroke-width="2">
              <rect x="222" y="178" width="52" height="62" rx="5" />
              <rect x="292" y="178" width="52" height="62" rx="5" />
              <rect x="416" y="178" width="52" height="62" rx="5" />
              <rect x="486" y="178" width="52" height="62" rx="5" />
            </g>
            <g stroke="#ffffff" stroke-width="3">
              <path d="M248 178 V240 M222 209 H274" />
              <path d="M318 178 V240 M292 209 H344" />
              <path d="M442 178 V240 M416 209 H468" />
              <path d="M512 178 V240 M486 209 H538" />
            </g>

            <!-- management wing, formal and distinct -->
            <rect x="596" y="196" width="112" height="142" rx="10" fill="#e7def8" stroke="#c9bce8" stroke-width="2" />
            <path d="M584 202 L652 164 L720 202 Z" fill="#57418f" />
            <rect x="632" y="252" width="40" height="86" rx="20" fill="#57418f" />
            <rect x="616" y="218" width="72" height="18" rx="9" fill="#ffffff" />

            <!-- family entrance through the yard -->
            <rect x="52" y="196" width="112" height="142" rx="10" fill="#dff1e5" stroke="#b9dcc6" stroke-width="2" />
            <path d="M40 202 L108 164 L176 202 Z" fill="#24765a" />
            <rect x="88" y="252" width="40" height="86" rx="20" fill="#24765a" />
            <rect x="72" y="218" width="72" height="18" rx="9" fill="#ffffff" />

            <rect x="348" y="252" width="64" height="86" rx="28" fill="#315c63" />
            <circle cx="398" cy="298" r="4" fill="#f6d98b" />
            <rect x="318" y="218" width="124" height="20" rx="10" fill="#ffffff" />

            <g>
              <path d="M96 338 V286" stroke="#6b4a35" stroke-width="9" stroke-linecap="round" />
              <circle cx="96" cy="266" r="34" fill="#5da878" />
              <circle cx="72" cy="284" r="24" fill="#79bd8d" />
              <circle cx="122" cy="284" r="24" fill="#79bd8d" />
              <path d="M664 338 V286" stroke="#6b4a35" stroke-width="9" stroke-linecap="round" />
              <circle cx="664" cy="266" r="34" fill="#5da878" />
              <circle cx="640" cy="284" r="24" fill="#79bd8d" />
              <circle cx="690" cy="284" r="24" fill="#79bd8d" />
            </g>
            <g fill="#ffffff" opacity="0.9">
              <ellipse cx="118" cy="78" rx="48" ry="17" />
              <ellipse cx="154" cy="68" rx="34" ry="15" />
              <ellipse cx="548" cy="92" rx="42" ry="15" />
            </g>
          </svg>

          <div class="campus-caption">
            <strong>هر نقش، درِ خودش را دارد.</strong>
            <span>از تابلوی ورودی، بخش خودتان را انتخاب کنید.</span>
          </div>
        </div>

        <div class="gate-panel">
          <header class="gate-head">
            <div class="gate-mark" aria-hidden="true">
              <svg viewBox="0 0 48 48"><path d="M8 40V18L24 7l16 11v22" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/><path d="M18 40V27h12v13M24 7V3" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/></svg>
            </div>
            <div>
              <p>ورود یکپارچه مدرسه</p>
              <h1>سامانه مدیریت مدرسه</h1>
            </div>
          </header>

          <nav class="entrance-list" aria-label="انتخاب نقش">
            <button
              *ngFor="let z of zones"
              type="button"
              class="entrance"
              [ngClass]="'entrance-' + z.id"
              [class.active]="zone === z.id"
              [attr.aria-pressed]="zone === z.id"
              (click)="selectZone(z.id)"
            >
              <span class="entrance-number">{{ z.number }}</span>
              <span class="entrance-copy">
                <strong>{{ z.place }}</strong>
                <small>{{ z.label }}</small>
              </span>
              <span class="entrance-arrow" aria-hidden="true">←</span>
            </button>
          </nav>

          <section class="login-form" aria-label="فرم ورود">
            <div class="form-heading">
              <div>
                <span>{{ activeZone.label }}</span>
                <h2>{{ activeZone.place }}</h2>
              </div>
              <p>{{ activeZone.hint }}</p>
            </div>

            <div *ngIf="error" class="error-box" role="alert">{{ error }}</div>

            <form *ngIf="tab === 'staff'" (ngSubmit)="loginStaff()" novalidate>
              <div class="field">
                <label for="username">نام کاربری</label>
                <input id="username" name="username" class="ltr" autocomplete="username" [(ngModel)]="username" required />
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
                  <button type="button" class="password-toggle" [attr.aria-pressed]="showPassword" (click)="showPassword = !showPassword">
                    {{ showPassword ? 'پنهان' : 'نمایش' }}
                  </button>
                </div>
                <span class="hint" *ngIf="capsOn">Caps Lock روشن است.</span>
              </div>
              <button type="submit" class="btn btn-primary btn-block gate-submit" [disabled]="busy">
                <span *ngIf="busy" class="spinner" aria-hidden="true"></span>
                {{ busy ? 'در حال ورود' : 'ورود به ' + activeZone.place }}
              </button>
            </form>

            <form *ngIf="tab === 'parent' && !otpToken" (ngSubmit)="requestOtp()" novalidate>
              <div class="field">
                <label for="phone">شماره موبایل والدین</label>
                <input id="phone" name="phone" class="ltr" inputmode="tel" autocomplete="tel" placeholder="09xxxxxxxxx" [(ngModel)]="phone" required />
                <span class="hint">شماره باید با ۰۹ شروع شود و ۱۱ رقم باشد.</span>
              </div>
              <button type="submit" class="btn btn-primary btn-block gate-submit" [disabled]="busy">
                <span *ngIf="busy" class="spinner" aria-hidden="true"></span>
                {{ busy ? 'در حال ارسال' : 'دریافت کد تایید' }}
              </button>
            </form>

            <form *ngIf="tab === 'parent' && otpToken" (ngSubmit)="verifyOtp()" novalidate>
              <div class="success-box" *ngIf="demoCode">
                کد تایید: <strong>{{ demoCode }}</strong>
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
              <button type="submit" class="btn btn-primary btn-block gate-submit" [disabled]="busy">
                <span *ngIf="busy" class="spinner" aria-hidden="true"></span>
                {{ busy ? 'در حال بررسی' : 'تایید و ورود' }}
              </button>
              <button type="button" class="btn btn-ghost btn-block" style="margin-top: 0.7rem" [disabled]="busy || resendIn > 0" (click)="requestOtp()">
                {{ resendIn > 0 ? 'ارسال دوباره تا ' + resendIn + ' ثانیه دیگر' : 'ارسال دوباره کد' }}
              </button>
            </form>
          </section>
        </div>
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

  ngOnInit(): void {
    this.api.warmup().subscribe({ error: () => undefined });
  }

  tab: 'staff' | 'parent' = 'staff';
  zone: ZoneId = 'principal';

  readonly zones: Zone[] = [
    { id: 'principal', place: 'مدیریت مدرسه', label: 'مدیر', hint: 'حضور امروز، کلاس‌ها و گزارش کلی مدرسه.', number: '۰۱' },
    { id: 'teacher', place: 'کلاس‌های درس', label: 'معلم', hint: 'ثبت حضور و غیاب، نمره و اطلاعیه کلاس.', number: '۰۲' },
    { id: 'student', place: 'کتابخانه و کارنامه', label: 'دانش‌آموز', hint: 'نمره‌ها، تکلیف‌ها و اطلاعیه‌های مدرسه.', number: '۰۳' },
    { id: 'parent', place: 'ورودی خانواده', label: 'والدین', hint: 'وضعیت امروز فرزندتان، فقط با شماره موبایل.', number: '۰۴' },
  ];

  get activeZone(): Zone {
    return this.zones.find((z) => z.id === this.zone) ?? this.zones[0];
  }

  selectZone(id: ZoneId): void {
    this.zone = id;
    this.tab = id === 'parent' ? 'parent' : 'staff';
    this.error = '';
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
  private resendTimer: number | null = null;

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
    if (event.key === 'Backspace' && !this.otpDigits[index] && index > 0) this.focusOtp(index - 1);
    if (event.key === 'ArrowLeft' && index < 3) this.focusOtp(index + 1);
    if (event.key === 'ArrowRight' && index > 0) this.focusOtp(index - 1);
  }

  onOtpPaste(event: ClipboardEvent): void {
    event.preventDefault();
    const text = event.clipboardData?.getData('text') ?? '';
    const digits = text.replace(/\D/g, '').slice(0, 4).split('');
    this.otpDigits = ['', '', '', ''].map((_, index) => digits[index] ?? '');
    if (digits.length === 4) window.setTimeout(() => this.verifyOtp(), 40);
    else this.focusOtp(Math.min(digits.length, 3));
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

  private finishLogin(token: string, user: Parameters<AuthService['saveSession']>[1]): void {
    this.busy = false;
    this.auth.saveSession(token, user);
    this.toast.success(`خوش آمدی ${user.name}`);
    void this.router.navigate([ROLE_HOME[user.role]]);
  }
}
