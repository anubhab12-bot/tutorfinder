import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TutorCatalogService } from '../../core/services/tutor-catalog.service';

@Component({
  selector: 'tf-tutor-dashboard',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="wrap page">
      <div class="head">
        <div>
          <h1>Tutor Dashboard</h1>
          <p class="muted">Manage listing visibility, fees, and incoming enquiries.</p>
        </div>
        <div class="head-actions">
          <button type="button" class="btn btn-outline" (click)="published.set(!published())">
            {{ published() ? 'Pause Listing' : 'Publish Listing' }}
          </button>
          <a routerLink="/tutor/onboarding" class="btn btn-primary">Edit Onboarding</a>
        </div>
      </div>

      <div class="metrics">
        <div class="card"><span>Listing status</span><strong>{{ published() ? 'APPROVED' : 'PAUSED' }}</strong></div>
        <div class="card"><span>Total enquiries</span><strong>{{ catalog.enquiries().length }}</strong></div>
        <div class="card"><span>Verification</span><strong>Verified</strong></div>
      </div>

      <div class="card">
        <h2>Incoming Enquiries</h2>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr><th>Subject / Class</th><th>Mode</th><th>Quoted fee</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              @for (e of catalog.enquiries(); track e.id) {
                <tr>
                  <td><strong>{{ e.subject }}</strong> · {{ e.classLevel }}</td>
                  <td>{{ e.arrangement }}</td>
                  <td>₹{{ e.quotedFee }}</td>
                  <td><span class="pill">{{ e.status }}</span></td>
                  <td>
                    @if (e.status === 'PENDING') {
                      <button type="button" class="btn-sm" (click)="catalog.updateEnquiryStatus(e.id, 'ACCEPTED')">Accept</button>
                      <button type="button" class="btn-sm danger" (click)="catalog.updateEnquiryStatus(e.id, 'DECLINED')">Decline</button>
                    } @else {
                      <span class="muted">Responded</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </section>
  `,
  styles: `
    .page { padding-top: 32px; padding-bottom: 32px; display: grid; gap: 20px; }
    .head { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; flex-wrap: wrap; }
    .head-actions { display: flex; gap: 10px; }
    .metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
    .metrics span { color: var(--muted); font-size: 12px; font-weight: 700; }
    .metrics strong { display: block; font: 800 24px 'Plus Jakarta Sans', sans-serif; margin-top: 6px; }
    .table-wrap { overflow-x: auto; }
    .table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    .table th, .table td { text-align: left; padding: 12px 10px; border-bottom: 1px solid var(--line); }
    .table th { color: var(--muted); font-size: 12px; }
    .pill { background: var(--purple-soft); color: var(--purple); font-size: 11px; font-weight: 800; padding: 4px 8px; border-radius: 20px; }
    .btn-sm { border: 1px solid var(--line); background: var(--white); border-radius: 8px; padding: 5px 10px; margin-right: 6px; cursor: pointer; font-weight: 700; }
    .btn-sm.danger { color: var(--danger); }
    .muted { color: var(--muted); }
    @media (max-width: 760px) { .metrics { grid-template-columns: 1fr; } }
  `,
})
export class TutorDashboardComponent {
  readonly catalog = inject(TutorCatalogService);
  readonly published = signal(true);
}
