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
          <svg class="school-art" viewBox="0 0 520 220" role="img" aria-label="تصویر واحد مدرسه ایرانی">
            <defs>
              <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="#dff2f2"/><stop offset="1" stop-color="#f7ead2"/>
              </linearGradient>
              <clipPath id="school-frame"><rect width="520" height="220" rx="24"/></clipPath>
            </defs>
            <g clip-path="url(#school-frame)">
              <!-- One continuous Iranian school. Role selection only moves this camera. -->
              <g class="school-world">
                <rect x="-180" y="0" width="1420" height="220" fill="url(#sky)"/>
                <circle cx="1015" cy="34" r="24" fill="#f4c95d"/>
                <path d="M-180 192 Q80 172 330 190 T820 188 T1240 190 V220 H-180Z" fill="#b9dcc6"/>

                <!-- Exterior trees and entrance path -->
                <path d="M28 198 V148" stroke="#6b4a35" stroke-width="9" stroke-linecap="round"/><circle cx="28" cy="126" r="31" fill="#5da878"/>
                <path d="M1000 198 V148" stroke="#6b4a35" stroke-width="9" stroke-linecap="round"/><circle cx="1000" cy="126" r="31" fill="#5da878"/>
                <path d="M142 220 L178 198 H226 L262 220Z" fill="#e7d3ae"/>

                <!-- One school building, shown as a simple cutaway -->
                <rect x="78" y="62" width="884" height="138" fill="#fff7e8"/>
                <path d="M58 68 Q520 4 982 68 L958 88 Q520 34 82 88Z" fill="#315c63"/>
                <path d="M110 70 Q520 24 930 70" fill="none" stroke="#79b7ad" stroke-width="5" stroke-dasharray="14 10"/>
                <rect x="438" y="38" width="164" height="34" rx="9" fill="#ffffff"/>
                <text x="520" y="62" text-anchor="middle" class="scene-sign">مدرسه ایرانی</text>
                <path d="M520 8 V40" stroke="#6b4a35" stroke-width="5" stroke-linecap="round"/>
                <path d="M520 10 H566 V21 H520Z" fill="#239f40"/><path d="M520 21 H566 V32 H520Z" fill="#ffffff"/><path d="M520 32 H566 V43 H520Z" fill="#da0000"/>
                <path d="M78 200 H962" stroke="#d8c3a5" stroke-width="8"/>
                <path d="M306 82 V200 M714 82 V200" stroke="#d9c7aa" stroke-width="7"/>

                <!-- Parents area: the school entrance, inside the same image -->
                <g class="school-area area-parent">
                  <path d="M164 200 V126 Q202 96 240 126 V200Z" fill="#315c63"/>
                  <path d="M178 200 V134 Q202 116 226 134 V200Z" fill="#79b7ad"/>
                  <rect x="104" y="104" width="42" height="50" rx="20" fill="#b9d9e8"/>
                  <rect x="258" y="104" width="42" height="50" rx="20" fill="#b9d9e8"/>
                  <text x="202" y="94" text-anchor="middle" class="area-label">ورودی مدرسه</text>
                  <circle cx="126" cy="144" r="16" fill="#d99a6c"/><path d="M104 144 Q126 114 148 144 L152 176 H100Z" fill="#263238"/><path d="M108 200 Q112 164 126 164 Q140 164 144 200Z" fill="#5da878"/>
                  <circle cx="166" cy="160" r="12" fill="#b9774f"/><path d="M148 160 Q166 138 184 160 L186 180 H146Z" fill="#263238"/><path d="M152 200 Q155 178 166 178 Q177 178 180 200Z" fill="#e3a72f"/>
                  <path d="M140 174 L156 180" stroke="#d99a6c" stroke-width="7" stroke-linecap="round"/>
                  <rect x="184" y="166" width="24" height="32" rx="8" fill="#c85d4f"/>
                </g>

                <!-- Classroom area: teacher by the board, students at desks -->
                <g class="school-area area-classroom">
                  <rect x="338" y="92" width="218" height="72" rx="10" fill="#315c63"/>
                  <text x="447" y="122" text-anchor="middle" class="board-title">درس امروز</text>
                  <path d="M376 142 H518 M402 154 H492" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".75"/>
                  <circle cx="592" cy="116" r="18" fill="#d99a6c"/><path d="M570 116 Q592 88 614 116 L620 150 H564Z" fill="#263238"/>
                  <path d="M572 182 Q576 144 592 144 Q608 144 612 182Z" fill="#c85d4f"/>
                  <path d="M576 150 L536 122" stroke="#d99a6c" stroke-width="10" stroke-linecap="round"/>
                  <g>
                    <circle cx="386" cy="166" r="15" fill="#d99a6c"/><path d="M364 166 Q386 140 408 166 L411 186 H361Z" fill="#263238"/><path d="M368 198 Q371 178 386 178 Q401 178 404 198Z" fill="#315c63"/>
                    <circle cx="486" cy="166" r="15" fill="#b9774f"/><path d="M466 162 Q486 142 506 162 Q486 151 466 162" fill="#263238"/><path d="M468 198 Q471 178 486 178 Q501 178 504 198Z" fill="#e3a72f"/>
                    <circle cx="656" cy="166" r="15" fill="#e0aa7e"/><path d="M634 166 Q656 140 678 166 L681 186 H631Z" fill="#5b3a29"/><path d="M638 198 Q641 178 656 178 Q671 178 674 198Z" fill="#5da878"/>
                  </g>
                  <g fill="#8a5a3b"><rect x="340" y="190" width="92" height="13" rx="5"/><rect x="440" y="190" width="92" height="13" rx="5"/><rect x="610" y="190" width="92" height="13" rx="5"/></g>
                  <g fill="#ffffff"><rect x="368" y="179" width="36" height="11" rx="3"/><rect x="468" y="179" width="36" height="11" rx="3"/><rect x="638" y="179" width="36" height="11" rx="3"/></g>
                  <rect x="682" y="154" width="28" height="38" rx="11" fill="#c85d4f"/><rect x="690" y="165" width="12" height="16" rx="5" fill="#f2c94c"/>
                </g>

                <!-- Principal area: management office at the other end -->
                <g class="school-area area-principal">
                  <rect x="742" y="92" width="72" height="86" rx="8" fill="#8a5a3b"/>
                  <g><rect x="754" y="104" width="12" height="38" fill="#c85d4f"/><rect x="770" y="100" width="12" height="42" fill="#315c63"/><rect x="786" y="106" width="12" height="36" fill="#e3a72f"/><rect x="754" y="150" width="52" height="8" fill="#6b4a35"/></g>
                  <rect x="876" y="92" width="64" height="58" rx="30" fill="#b9d9e8" stroke="#315c63" stroke-width="6"/>
                  <path d="M908 92 V150 M876 121 H940" stroke="#315c63" stroke-width="4"/>
                  <rect x="812" y="82" width="58" height="24" rx="7" fill="#ffffff"/>
                  <text x="841" y="99" text-anchor="middle" class="area-label">مدیریت</text>
                  <path d="M834 112 V158" stroke="#6b4a35" stroke-width="5" stroke-linecap="round"/>
                  <path d="M834 114 H870 V125 H834Z" fill="#239f40"/><path d="M834 125 H870 V136 H834Z" fill="#ffffff"/><path d="M834 136 H870 V147 H834Z" fill="#da0000"/>
                  <circle cx="842" cy="132" r="18" fill="#d99a6c"/><path d="M821 132 Q842 106 863 132 Q863 116 842 114 Q821 116 821 132" fill="#263238"/>
                  <path d="M816 176 Q820 148 842 148 Q864 148 868 176Z" fill="#315c63"/>
                  <rect x="782" y="172" width="126" height="17" rx="6" fill="#8a5a3b"/><rect x="798" y="189" width="13" height="18" fill="#6b4a35"/><rect x="874" y="189" width="13" height="18" fill="#6b4a35"/>
                  <rect x="818" y="160" width="50" height="13" rx="3" fill="#ffffff"/>
                </g>
              </g>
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
