import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { apiErrorMessage } from '../../core/api.service';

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
    <div class="login-hero">
      <div class="mark" aria-hidden="true">
        <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4">
          <polygon points="55,32 44.5,37.2 48.3,48.3 37.2,44.5 32,55 26.8,44.5 15.7,48.3 19.5,37.2 9,32 19.5,26.8 15.7,15.7 26.8,19.5 32,9 37.2,19.5 48.3,15.7 44.5,26.8"/>
          <circle cx="32" cy="32" r="4"/>
        </svg>
      </div>
      <div class="eyebrow">حضور و غیاب · نمرات · اطلاعیه‌ها</div>
      <h1>سامانه مدیریت مدرسه</h1>
      <p>همه‌چیز مدرسه در یک جا؛ برای مدیر، معلم، دانش‌آموز و والدین</p>
    </div>

    <div class="container narrow login-body">
      <div class="card login-card">
        <div class="tabs" role="tablist">
          <button type="button" [class.active]="tab === 'staff'" (click)="switchTab('staff')">
            مدیر، معلم و دانش‌آموز
          </button>
          <button type="button" [class.active]="tab === 'parent'" (click)="switchTab('parent')">
            والدین
          </button>
        </div>

        <div class="error-box" *ngIf="error">{{ error }}</div>

        <!-- ورود با نام کاربری -->
        <form *ngIf="tab === 'staff'" (ngSubmit)="loginStaff()">
          <div class="field">
            <label for="username">نام کاربری</label>
            <input id="username" class="ltr" name="username" [(ngModel)]="username"
                   autocomplete="username" placeholder="مثلاً modir" required />
          </div>
          <div class="field">
            <label for="password">رمز عبور</label>
            <input id="password" class="ltr" type="password" name="password"
                   [(ngModel)]="password" autocomplete="current-password" required />
          </div>
          <button class="btn block" type="submit" [disabled]="loading">
            {{ loading ? 'در حال ورود…' : 'ورود' }}
          </button>
        </form>

        <!-- ورود والدین با موبایل -->
        <form *ngIf="tab === 'parent' && !otpToken" (ngSubmit)="requestCode()">
          <div class="field">
            <label for="phone">شماره موبایل والدین</label>
            <input id="phone" class="ltr" name="phone" [(ngModel)]="phone"
                   inputmode="tel" autocomplete="tel" placeholder="09120000001" required />
          </div>
          <button class="btn block" type="submit" [disabled]="loading">
            {{ loading ? 'در حال ارسال…' : 'دریافت کد ورود' }}
          </button>
        </form>

        <form *ngIf="tab === 'parent' && otpToken" (ngSubmit)="verifyCode()">
          <div class="success-box">
            کد ورود شما: <strong>{{ demoCodeFa }}</strong>
            <span class="muted">(در نسخه واقعی با پیامک ارسال می‌شود)</span>
          </div>
          <div class="field">
            <label for="code">کد ورود را وارد کنید</label>
            <input id="code" class="ltr" name="code" [(ngModel)]="code"
                   inputmode="numeric" autocomplete="one-time-code" required />
          </div>
          <button class="btn block" type="submit" [disabled]="loading">
            {{ loading ? 'در حال ورود…' : 'ورود به سامانه' }}
          </button>
          <button class="btn secondary block" type="button" style="margin-top:0.6rem;"
                  (click)="resetOtp()">
            شماره دیگری وارد می‌کنم
          </button>
        </form>
      </div>

      <div class="demo-panel">
        <h2>حساب‌های نمونه برای ارائه</h2>
        <div class="list-item"><span>مدیر</span><span class="dots"></span><span class="cred">modir / modir123</span></div>
        <div class="list-item"><span>معلم هفتم الف</span><span class="dots"></span><span class="cred">moallem1 / moallem123</span></div>
        <div class="list-item"><span>معلم هشتم ب</span><span class="dots"></span><span class="cred">moallem2 / moallem123</span></div>
        <div class="list-item"><span>دانش‌آموز</span><span class="dots"></span><span class="cred">danesh1 / 123456</span></div>
        <div class="list-item"><span>والدین (دو فرزند)</span><span class="dots"></span><span class="cred">09120000001</span></div>
      </div>
    </div>
  `,
})
export class LoginComponent implements OnInit {
  private auth = inject(AuthService);
  private router = inject(Router);

  tab: 'staff' | 'parent' = 'staff';
  username = '';
  password = '';
  phone = '';
  code = '';
  otpToken = '';
  demoCode = '';
  error = '';
  loading = false;

  ngOnInit(): void {
    const user = this.auth.currentUser();
    if (this.auth.isLoggedIn && user) {
      void this.router.navigate([this.auth.homeRoute(user.role)]);
    }
  }

  get demoCodeFa(): string {
    return this.demoCode.replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
  }

  switchTab(tab: 'staff' | 'parent'): void {
    this.tab = tab;
    this.error = '';
  }

  loginStaff(): void {
    this.loading = true;
    this.error = '';
    this.auth.login(this.username.trim(), this.password).subscribe({
      next: (res) => {
        this.loading = false;
        void this.router.navigate([this.auth.homeRoute(res.user.role)]);
      },
      error: (err) => {
        this.loading = false;
        this.error = apiErrorMessage(err, 'ورود انجام نشد؛ نام کاربری و رمز را بررسی کنید.');
      },
    });
  }

  requestCode(): void {
    this.loading = true;
    this.error = '';
    this.auth.requestOtp(this.phone.trim()).subscribe({
      next: (res) => {
        this.loading = false;
        this.otpToken = res.otpToken;
        this.demoCode = res.demoCode;
        this.code = '';
      },
      error: (err) => {
        this.loading = false;
        this.error = apiErrorMessage(err, 'کد ورود ساخته نشد؛ شماره موبایل را بررسی کنید.');
      },
    });
  }

  verifyCode(): void {
    this.loading = true;
    this.error = '';
    this.auth.verifyOtp(this.phone.trim(), this.code.trim(), this.otpToken).subscribe({
      next: (res) => {
        this.loading = false;
        void this.router.navigate([this.auth.homeRoute(res.user.role)]);
      },
      error: (err) => {
        this.loading = false;
        this.error = apiErrorMessage(err, 'کد ورود اشتباه است.');
      },
    });
  }

  resetOtp(): void {
    this.otpToken = '';
    this.demoCode = '';
    this.code = '';
    this.error = '';
  }
}
