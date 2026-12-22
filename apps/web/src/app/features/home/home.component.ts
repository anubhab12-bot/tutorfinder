import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { StateBannerComponent } from '../../shared/components/state-banner.component';

@Component({
  selector: 'tf-home',
  standalone: true,
  imports: [RouterLink, StateBannerComponent],
  template: `
    <section class="hero">
      <div class="wrap">
        <span class="eyebrow">Hyperlocal Tutor Marketplace</span>
        <h1>Find trusted <em>home tutors</em> near you</h1>
        <p class="lead">
          Discover independent tutors offering home visits or teaching at their
          own location. Compare fees transparently and send enquiries safely.
        </p>
        <div class="actions">
          <a routerLink="/find-tutors" class="btn btn-primary">Find Tutors</a>
          <a routerLink="/register" class="btn btn-outline">Become a Tutor</a>
        </div>

        <div class="health-box">
          <button type="button" class="btn btn-outline" (click)="checkApiHealth()">
            Check API Status
          </button>
          @if (loading()) {
            <tf-state-banner kind="loading" title="Checking API health..." />
          } @else if (errorMessage()) {
            <tf-state-banner
              kind="error"
              title="API unavailable"
              [message]="errorMessage()"
            />
          } @else if (apiStatus()) {
            <div class="status-pill">API status: {{ apiStatus() }}</div>
          }
        </div>
      </div>
    </section>
  `,
  styles: `
    .hero {
      padding: 72px 0;
      background: linear-gradient(120deg, #fbfbff, #f2f1ff);
      border-bottom: 1px solid var(--line);
    }
    .eyebrow {
      display: inline-block;
      background: #ebe9ff;
      color: var(--purple);
      padding: 7px 12px;
      border-radius: 30px;
      font-size: 12px;
      font-weight: 700;
    }
    h1 {
      font-size: clamp(32px, 5vw, 52px);
      line-height: 1.1;
      margin: 18px 0 14px;
      max-width: 640px;
    }
    h1 em {
      color: var(--purple);
      font-style: normal;
    }
    .lead {
      color: var(--muted);
      font-size: 17px;
      max-width: 560px;
      margin-bottom: 28px;
    }
    .actions {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }
    .health-box {
      margin-top: 32px;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 12px;
    }
    .status-pill {
      background: var(--green-soft);
      color: var(--green);
      font-weight: 700;
      padding: 8px 14px;
      border-radius: 30px;
    }
  `,
})
export class HomeComponent {
  private readonly api = inject(ApiService);
  readonly loading = signal(false);
  readonly apiStatus = signal<string | null>(null);
  readonly errorMessage = signal<string>('');

  checkApiHealth(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.apiStatus.set(null);

    this.api.get<{ status: string }>('/health/live').subscribe({
      next: (res) => {
        this.apiStatus.set(res.status);
        this.loading.set(false);
      },
      error: (err: { message?: string }) => {
        this.errorMessage.set(err?.message ?? 'Could not connect to API.');
        this.loading.set(false);
      },
    });
  }
}
