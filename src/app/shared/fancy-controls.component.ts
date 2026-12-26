import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

export interface FancyOption {
  value: unknown;
  label: string;
  sub?: string;
}

const triggerCss = `
  .fc{position:relative}
  .fc-trigger{width:100%;display:flex;align-items:center;gap:.6rem;padding:.68rem .85rem;border:1.5px solid #e7e0cd;border-radius:16px;background:#fffdf7;cursor:pointer;font:inherit;text-align:right;transition:border-color .18s,box-shadow .18s,transform .18s}
  .fc-trigger:hover{border-color:#2a2c31;transform:translateY(-1px)}
  .fc-trigger.open{border-color:#2a2c31;box-shadow:0 10px 28px rgba(42,44,49,.16)}
  .fc-dot{flex:none;width:10px;height:10px;border-radius:50%;background:#fdd05b;box-shadow:0 0 0 3px #f8f0d2}
  .fc-label{flex:1;color:#2a2c31;font-size:.95rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .fc-label.placeholder{color:#8a8574}
  .fc-chev{color:#8a8574;transition:transform .2s}
  .fc-trigger.open .fc-chev{transform:rotate(180deg)}
  .fc-pop{position:absolute;z-index:90;max-height:min(70dvh,430px);overflow:auto;top:calc(100% + .55rem);right:0;left:0;min-width:min(280px,92vw);padding:.55rem;border:1px solid #eee5cf;border-radius:22px;background:#fffdf7;box-shadow:0 24px 60px rgba(42,44,49,.22);animation:fc-pop .22s cubic-bezier(.2,1.4,.4,1)}
  @keyframes fc-pop{from{opacity:0;transform:translateY(-6px) scale(.97)}to{opacity:1;transform:none}}
  .fc-filter{width:100%;box-sizing:border-box;padding:.55rem .8rem;margin-bottom:.45rem;border:1.5px solid #eee5cf;border-radius:13px;background:#f8f5ec;font:inherit;font-size:.88rem;outline:none}
  .fc-filter:focus{border-color:#2a2c31;background:#fff}
  .fc-list{max-height:264px;overflow:auto;display:grid;gap:.18rem}
  .fc-opt{display:flex;align-items:center;gap:.55rem;width:100%;padding:.58rem .7rem;border:0;border-radius:13px;background:transparent;font:inherit;text-align:right;cursor:pointer;transition:background .13s,transform .13s}
  .fc-opt:hover{background:#f3ecd7;transform:translateX(-2px)}
  .fc-opt.on{background:#2a2c31;color:#fff}
  .fc-opt .fc-check{flex:none;width:18px;color:#fdd05b;font-weight:800}
  .fc-opt .fc-text{flex:1;display:grid;line-height:1.35}
  .fc-opt small{color:#8a8574;font-size:.74rem}
  .fc-opt.on small{color:#d8d2bd}
  .fc-empty{padding:.8rem;text-align:center;color:#8a8574;font-size:.85rem}
`;

@Component({
  selector: 'app-fancy-select',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: ` <div class="fc">
    <button
      type="button"
      class="fc-trigger"
      [class.open]="open"
      (click)="toggle()"
      aria-haspopup="listbox"
      [attr.aria-expanded]="open"
    >
      <span class="fc-dot" aria-hidden="true"></span>
      <span class="fc-label" [class.placeholder]="!selected">{{
        selected?.label ?? placeholder
      }}</span>
      <span class="fc-chev" aria-hidden="true">▾</span>
    </button>
    <div class="fc-pop" *ngIf="open" role="listbox">
      <input
        *ngIf="options.length > 8"
        class="fc-filter"
        [(ngModel)]="filter"
        placeholder="جستجو در فهرست…"
        (click)="$event.stopPropagation()"
      />
      <div class="fc-list">
        <button
          *ngFor="let opt of visible"
          type="button"
          class="fc-opt"
          [class.on]="opt.value === value"
          role="option"
          [attr.aria-selected]="opt.value === value"
          (click)="pick(opt)"
        >
          <span class="fc-check">{{ opt.value === value ? '✓' : '' }}</span>
          <span class="fc-text"
            ><span>{{ opt.label }}</span
            ><small *ngIf="opt.sub">{{ opt.sub }}</small></span
          >
        </button>
        <div *ngIf="!visible.length" class="fc-empty">چیزی پیدا نشد.</div>
      </div>
    </div>
  </div>`,
  styles: [triggerCss],
})
export class FancySelectComponent {
  @Input() options: FancyOption[] = [];
  @Input() value: unknown = null;
  @Input() placeholder = 'انتخاب کنید';
  @Output() valueChange = new EventEmitter<unknown>();
  private host = inject(ElementRef<HTMLElement>);
  open = false;
  filter = '';
  get selected() {
    return this.options.find((o) => o.value === this.value) ?? null;
  }
  get visible() {
    const norm = (v: string) =>
      v
        .trim()
        .toLowerCase()
        .replace(/ي/g, 'ی')
        .replace(/ك/g, 'ک')
        .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
        .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
    const term = norm(this.filter);
    if (!term) return this.options;
    return this.options.filter(
      (o) => norm(o.label).includes(term) || norm(o.sub ?? '').includes(term),
    );
  }
  toggle() {
    this.open = !this.open;
    if (!this.open) this.filter = '';
  }
  pick(opt: FancyOption) {
    this.value = opt.value;
    this.valueChange.emit(opt.value);
    this.open = false;
    this.filter = '';
  }
  @HostListener('document:click', ['$event'])
  onDocClick(event: MouseEvent) {
    if (this.open && !this.host.nativeElement.contains(event.target as Node)) {
      this.open = false;
      this.filter = '';
    }
  }
  @HostListener('document:keydown.escape')
  onEscape() {
    this.open = false;
    this.filter = '';
  }
}

@Component({
  selector: 'app-fancy-search',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: ` <div class="fs">
    <svg
      class="fs-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.4"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.8-3.8" />
    </svg>
    <input
      type="text"
      [ngModel]="value"
      (ngModelChange)="valueChange.emit($event)"
      [placeholder]="placeholder"
      [attr.aria-label]="placeholder"
    />
    <button
      *ngIf="value"
      type="button"
      class="fs-clear"
      (click)="valueChange.emit('')"
      aria-label="پاک کردن جستجو"
    >
      ×
    </button>
  </div>`,
  styles: [
    `
      .fs {
        position: relative;
        display: flex;
        align-items: center;
      }
      .fs-icon {
        position: absolute;
        right: 0.85rem;
        width: 18px;
        height: 18px;
        color: #8a8574;
        pointer-events: none;
        transition:
          color 0.18s,
          transform 0.18s;
      }
      .fs:focus-within .fs-icon {
        color: #2a2c31;
        transform: scale(1.15) rotate(-8deg);
      }
      .fs input {
        width: 100%;
        min-height: 48px;
        box-sizing: border-box;
        padding: 0.68rem 2.5rem 0.68rem 2.2rem;
        border: 1.5px solid #e7e0cd;
        border-radius: 16px;
        background: #fffdf7;
        font: inherit;
        font-size: 0.95rem;
        color: #2a2c31;
        outline: none;
        transition:
          border-color 0.18s,
          box-shadow 0.18s;
      }
      .fs input::placeholder {
        color: #b3ac97;
      }
      .fs input:hover {
        border-color: #2a2c31;
      }
      .fs input:focus {
        border-color: #2a2c31;
        box-shadow: 0 10px 28px rgba(42, 44, 49, 0.14);
      }
      .fs-clear {
        position: absolute;
        left: 0.55rem;
        width: 26px;
        height: 26px;
        border: 0;
        border-radius: 50%;
        background: #f3ecd7;
        color: #2a2c31;
        font-size: 1rem;
        line-height: 1;
        cursor: pointer;
        transition: all 0.15s;
      }
      .fs-clear:hover {
        background: #2a2c31;
        color: #fdd05b;
        transform: rotate(90deg);
      }
    `,
  ],
})
export class FancySearchComponent {
  @Input() value = '';
  @Input() placeholder = 'جستجو…';
  @Output() valueChange = new EventEmitter<string>();
}
