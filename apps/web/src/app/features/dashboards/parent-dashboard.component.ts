import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TutorCatalogService } from '../../core/services/tutor-catalog.service';

@Component({
  selector: 'tf-parent-dashboard',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="wrap page">
      <div class="head">
        <div>
          <h1>Parent Dashboard</h1>
          <p class="muted">Track your enquiries and saved tutors.</p>
        </div>
        <a routerLink="/find-tutors" class="btn btn-primary">Find More Tutors</a>
      </div>

      <div class="card">
        <h2>My Enquiries</h2>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr><th>Tutor</th><th>Subject / Class</th><th>Quoted fee</th><th>Status</th><th>Date</th></tr>
            </thead>
            <tbody>
              @for (e of catalog.enquiries(); track e.id) {
                <tr>
                  <td><a [routerLink]="['/tutor', e.tutorId]" class="link">{{ e.tutorName }}</a></td>
                  <td>{{ e.subject }} · {{ e.classLevel }}</td>
                  <td>₹{{ e.quotedFee }}</td>
                  <td><span class="pill">{{ e.status }}</span></td>
                  <td class="muted">{{ e.createdAt }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h2>Saved Favourites</h2>
        <div class="fav-grid">
          @for (t of favouriteTutors(); track t.id) {
            <div class="fav-card">
              <div>
                <strong>{{ t.displayName }}</strong>
                <p class="muted">{{ t.subjects.join(', ') }} · ₹{{ t.startingFee }}</p>
              </div>
              <a [routerLink]="['/tutor', t.id]" class="btn btn-outline">View</a>
            </div>
          }
        </div>
      </div>
    </section>
  `,
  styles: `
    .page { padding-top: 32px; padding-bottom: 32px; display: grid; gap: 20px; }
    .head { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; flex-wrap: wrap; }
    .table-wrap { overflow-x: auto; }
    .table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    .table th, .table td { text-align: left; padding: 12px 10px; border-bottom: 1px solid var(--line); }
    .table th { color: var(--muted); font-size: 12px; }
    .pill { background: var(--green-soft); color: var(--green); font-size: 11px; font-weight: 800; padding: 4px 8px; border-radius: 20px; }
    .fav-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; margin-top: 12px; }
    .fav-card { display: flex; justify-content: space-between; align-items: center; border: 1px solid var(--line); border-radius: 12px; padding: 14px; }
    .fav-card p { margin: 4px 0 0; font-size: 12px; }
    .link { color: var(--purple); font-weight: 700; }
    .muted { color: var(--muted); }
  `,
})
export class ParentDashboardComponent {
  readonly catalog = inject(TutorCatalogService);
  readonly favouriteTutors = computed(() =>
    this.catalog.tutors().filter((t) => this.catalog.favourites().includes(t.id)),
  );
}
