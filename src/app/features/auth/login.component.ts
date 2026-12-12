import { CommonModule } from '@angular/common';
import { Component, ElementRef, QueryList, ViewChildren, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ROLE_HOME } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { MascotComponent } from '../../shared/mascot.component';

interface DemoAccount {
  label: string;
  kind: 'staff' | 'parent';
  username?: string;
  password?: string;
  phone?: string;
  hint: string;
}

type ZoneId = 'principal' | 'teacher' | 'student' | 'parent';

interface Zone {
  id: ZoneId;
  place: string;
  label: string;
  hint: string;
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, MascotComponent],
  template: `
    <div class="login-wrap">
      <header class="login-head">
        <app-mascot [size]="64"></app-mascot>
        <div>
          <h1 class="display">مدرسه ما، همه‌چیز یکجا</h1>
          <p class="lead">
            روی نقشه مدرسه، بخش خودتان را انتخاب کنید تا فرم ورود همان بخش باز شود.
            والدین با شماره موبایل وارد می‌شوند.
          </p>
        </div>
      </header>

      <div class="login-grid">
        <section class="map-card" aria-label="نقشه مدرسه">
          <div class="map-search">
            <label class="visually-hidden" for="zone-search">جستجوی بخش مدرسه</label>
            <input
              id="zone-search"
              type="search"
              placeholder="جستجوی بخش مدرسه"
              [(ngModel)]="zoneQuery"
              name="zoneQuery"
            />
          </div>
          <div class="zone-chips" role="group" aria-label="انتخاب سریع بخش">
            <button
              *ngFor="let z of visibleZones"
              type="button"
              class="zone-chip"
              [class.active]="zone === z.id"
              [attr.aria-pressed]="zone === z.id"
              (click)="selectZone(z.id)"
            >
              {{ z.label }}
            </button>
          </div>

          <div class="school-map" role="group" aria-label="نقشه تعاملی مدرسه">
            <svg viewBox="0 0 640 460" aria-hidden="true" class="map-svg">
              <rect x="8" y="8" width="624" height="444" rx="28" fill="#e9f6ef" />
              <path d="M8 330 C160 300 300 360 632 320 L632 452 L8 452 Z" fill="#d8efe2" />
              <path d="M60 452 C180 360 300 330 430 452" fill="none" stroke="#ffffff" stroke-width="26" stroke-linecap="round" />
              <rect x="392" y="44" width="200" height="150" rx="18" fill="#ddd3f7" />
              <rect x="48" y="44" width="300" height="150" rx="18" fill="#cfe4fb" />
              <rect x="48" y="222" width="220" height="130" rx="18" fill="#fde3cf" />
              <rect x="392" y="222" width="200" height="130" rx="18" fill="#f9d7e4" />
              <circle cx="322" cy="382" r="34" fill="#bfe6d2" />
              <circle cx="322" cy="382" r="18" fill="#8fd0b2" />
              <circle cx="96" cy="392" r="22" fill="#bfe6d2" />
              <circle cx="548" cy="392" r="22" fill="#bfe6d2" />
            </svg>
            <button
              *ngFor="let z of zones"
              type="button"
              class="map-zone"
              [ngClass]="'zone-' + z.id"
              [class.active]="zone === z.id"
              [attr.aria-pressed]="zone === z.id"
              (click)="selectZone(z.id)"
            >
              <strong>{{ z.place }}</strong>
              <span>{{ z.label }}</span>
            </button>
          </div>
          <p class="muted map-note">بخش انتخاب‌شده: {{ activeZone.place }}، ورود {{ activeZone.label }}</p>
        </section>

        <section class="panel login-card" aria-label="فرم ورود">
          <span class="badge-float">ورود {{ activeZone.label }}</span>
          <h2 class="section-title">{{ activeZone.place }}</h2>
          <p class="muted" style="margin: 0.5rem 0 1.1rem">{{ activeZone.hint }}</p>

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
              class="btn btn-primary btn-block"
              style="margin-top: 1rem"
              [disabled]="busy"
            >
              <span *ngIf="busy" class="spinner" aria-hidden="true"></span>
              {{ busy ? 'در حال ورود' : 'ورود به سامانه' }}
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
            <button type="submit" class="btn btn-primary btn-block" [disabled]="busy">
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
            <button type="submit" class="btn btn-primary btn-block" [disabled]="busy">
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

      <section class="panel demo-panel" aria-label="حساب‌های نمونه">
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
  zone: ZoneId = 'principal';
  zoneQuery = '';

  readonly zones: Zone[] = [
    { id: 'principal', place: 'دفتر مدیر', label: 'مدیر', hint: 'نمای کلی مدرسه، حضور امروز و کلاس‌ها.' },
    { id: 'teacher', place: 'کلاس‌های درس', label: 'معلم', hint: 'ثبت حضور و غیاب، نمره و اطلاعیه کلاس.' },
    { id: 'student', place: 'کتابخانه', label: 'دانش‌آموز', hint: 'نمره‌ها، تکلیف‌ها و اطلاعیه‌های مدرسه.' },
    { id: 'parent', place: 'حیاط مدرسه', label: 'والدین', hint: 'وضعیت امروز فرزندتان، با ورود از راه شماره موبایل.' },
  ];

  get activeZone(): Zone {
    return this.zones.find((z) => z.id === this.zone) ?? this.zones[0];
  }

  get visibleZones(): Zone[] {
    const q = this.zoneQuery.trim();
    if (!q) return this.zones;
    return this.zones.filter((z) => z.place.includes(q) || z.label.includes(q));
  }

  selectZone(id: ZoneId): void {
    this.zone = id;
    this.setTab(id === 'parent' ? 'parent' : 'staff');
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
      this.zone =
        account.username === 'modir'
          ? 'principal'
          : account.username?.startsWith('danesh')
            ? 'student'
            : 'teacher';
      this.username = account.username ?? '';
      this.password = account.password ?? '';
    } else {
      this.tab = 'parent';
      this.zone = 'parent';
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
