import { Component, input } from '@angular/core';

@Component({
  selector: 'tf-state-banner',
  standalone: true,
  template: `
    <div class="banner" [class]="'banner ' + kind()" role="status">
      <strong>{{ title() }}</strong>
      @if (message()) {
        <p>{{ message() }}</p>
      }
    </div>
  `,
  styles: `
    .banner {
      border-radius: var(--radius-md);
      padding: 16px 20px;
      border: 1px solid var(--line);
      background: var(--white);
    }
    .banner p {
      margin: 4px 0 0;
      color: var(--muted);
    }
    .loading {
      background: var(--purple-soft);
      border-color: #d9d5ff;
      color: var(--purple);
    }
    .empty {
      background: var(--white);
    }
    .error {
      background: var(--danger-soft);
      border-color: #f5c2c0;
      color: var(--danger);
    }
  `,
})
export class StateBannerComponent {
  readonly kind = input<'loading' | 'empty' | 'error'>('empty');
  readonly title = input.required<string>();
  readonly message = input<string>('');
}
