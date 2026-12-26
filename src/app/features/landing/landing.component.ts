import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="landing">
      <header class="topbar">
        <div class="brand">
          <svg class="brand-mark" viewBox="0 0 120 120" aria-hidden="true">
            <rect x="12" y="16" width="96" height="92" rx="26" fill="#ddd3f7" />
            <circle cx="42" cy="58" r="15" fill="white" />
            <circle cx="78" cy="58" r="15" fill="white" />
            <circle cx="42" cy="58" r="6.5" fill="#3a3560" />
            <circle cx="78" cy="58" r="6.5" fill="#3a3560" />
            <path d="M52 72 L68 72 L60 84 Z" fill="#f4a261" />
          </svg>
          <span>سامانه مدیریت مدرسه</span>
        </div>
        <a class="login-link" routerLink="/login">ورود به سامانه</a>
      </header>

      <section class="hero">
        <p class="test-badge">این سامانه یک پروژهٔ دانشگاهی و نسخهٔ آزمایشی (تست) است.</p>
        <h1>سامانه مدیریت مدرسه</h1>
        <p class="lead">
          سامانه‌ای یکپارچه برای مدیریت امور روزانهٔ مدرسه: حضور و غیاب، نمره و
          کارنامه، تکلیف، اطلاعیه، برنامهٔ هفتگی کلاس‌ها و ارتباط مستقیم مدرسه
          با والدین.
        </p>
        <a class="cta" routerLink="/login">ورود به سامانه</a>
        <p class="note">
          ورود والدین با شمارهٔ موبایل و کد تایید پیامکی انجام می‌شود تا وضعیت
          فرزندشان را بدون مراجعهٔ حضوری ببینند.
        </p>
      </section>

      <section class="features" aria-label="امکانات سامانه">
        <article>
          <h2>حضور و غیاب</h2>
          <p>ثبت روزانهٔ حضور دانش‌آموزان و اطلاع‌رسانی غیبت به والدین.</p>
        </article>
        <article>
          <h2>نمره و کارنامه</h2>
          <p>ثبت نمره‌های درس‌ها و مشاهدهٔ کارنامه برای دانش‌آموز و والدین.</p>
        </article>
        <article>
          <h2>تکلیف و اطلاعیه</h2>
          <p>اعلام تکلیف کلاس‌ها و اطلاعیه‌های مدرسه در یک جای مشخص.</p>
        </article>
        <article>
          <h2>برنامهٔ هفتگی</h2>
          <p>جدول درس‌های هر کلاس از شنبه تا پنجشنبه، همیشه به‌روز.</p>
        </article>
      </section>

      <section class="roles" aria-label="کاربران سامانه">
        <h2>این سامانه برای چه کسانی است؟</h2>
        <ul>
          <li><strong>مدیر مدرسه:</strong> نمای کلی مدرسه، برنامهٔ هفتگی و پیگیری امور.</li>
          <li><strong>معلم:</strong> کلاس‌های خود، حضور و غیاب و ثبت نمره.</li>
          <li><strong>دانش‌آموز:</strong> برنامهٔ کلاس، نمره‌ها و تکلیف‌ها.</li>
          <li>
            <strong>والدین:</strong> مشاهدهٔ وضعیت فرزند با ورود از طریق کد
            تایید پیامکی.
          </li>
        </ul>
      </section>

      <footer class="footer">
        <p>سامانه مدیریت مدرسه</p>
        <p class="muted">
          برای پشتیبانی و پرسش دربارهٔ حساب کاربری، با دفتر مدرسه تماس بگیرید.
        </p>
      </footer>
    </main>
  `,
  styles: [
    `
      .landing {
        max-width: 960px;
        margin: 0 auto;
        padding: 1.2rem 1.1rem 3rem;
      }
      .topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        padding: 0.4rem 0 1.4rem;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 0.55rem;
        font-weight: 900;
        font-size: 1.05rem;
      }
      .brand-mark {
        width: 2.4rem;
        height: 2.4rem;
        flex: none;
      }
      .login-link {
        color: var(--violet-dark);
        font-weight: 800;
        text-decoration: none;
        background: var(--violet-soft);
        padding: 0.45rem 1rem;
        border-radius: 999px;
      }
      .hero {
        background: linear-gradient(135deg, var(--lavender), var(--mint));
        border-radius: 28px;
        padding: clamp(1.6rem, 5vw, 3rem);
        box-shadow: var(--shadow);
      }
      .test-badge {
        display: inline-block;
        background: #fff;
        color: var(--violet-dark);
        border: 2px dashed var(--violet);
        font-weight: 900;
        font-size: 0.98rem;
        padding: 0.35rem 1rem;
        border-radius: 999px;
        margin-bottom: 1rem;
      }
      .hero h1 {
        font-size: clamp(1.9rem, 5vw, 3rem);
        font-weight: 900;
        line-height: 1.5;
      }
      .hero .lead {
        color: var(--ink);
        font-size: 1.08rem;
        max-width: 38rem;
        margin-top: 0.7rem;
      }
      .cta {
        display: inline-block;
        margin-top: 1.4rem;
        background: var(--violet);
        color: #fff;
        font-weight: 900;
        text-decoration: none;
        padding: 0.8rem 2rem;
        border-radius: 999px;
        box-shadow: var(--shadow-lift);
      }
      .cta:hover {
        background: var(--violet-dark);
      }
      .note {
        margin-top: 1rem;
        color: var(--muted);
        font-size: 0.95rem;
      }
      .features {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 1rem;
        margin-top: 1.4rem;
      }
      .features article,
      .roles {
        background: var(--surface);
        border: 1px solid var(--line);
        border-radius: var(--radius);
        padding: 1.2rem 1.3rem;
        box-shadow: var(--shadow);
      }
      .features h2,
      .roles h2 {
        font-size: 1.1rem;
        font-weight: 900;
        margin-bottom: 0.35rem;
      }
      .features p {
        color: var(--muted);
        font-size: 0.95rem;
      }
      .roles {
        margin-top: 1.4rem;
      }
      .roles ul {
        margin: 0.4rem 0 0;
        padding-inline-start: 1.2rem;
        color: var(--muted);
      }
      .roles strong {
        color: var(--ink);
      }
      .footer {
        margin-top: 2rem;
        text-align: center;
        font-weight: 800;
      }
      .footer .muted {
        font-weight: 400;
        font-size: 0.92rem;
      }
    `,
  ],
})
export class LandingComponent {}
