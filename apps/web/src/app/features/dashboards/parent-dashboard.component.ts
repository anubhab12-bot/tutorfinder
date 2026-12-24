import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthStore } from '../../core/services/auth.store';
import { TutorCatalogService } from '../../core/services/tutor-catalog.service';

interface CarryoverRequestItem {
  tutorId: string;
  tutorName: string;
  batchId: string;
  batchName: string;
  currentClassLevel: string;
  nextClassLevel: string;
  studentName: string;
  carryoverAskDate: string;
  myDecision: 'YES' | 'NO' | null;
  targetBatchName?: string;
  assignedSeatNumber?: number | null;
}

@Component({
  selector: 'tf-parent-dashboard',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="wrap page">
      <div class="head">
        <div>
          <h1>Parent Dashboard</h1>
          <p class="muted">Track your enquiries, carryover requests, and saved tutors.</p>
        </div>
        <a routerLink="/find-tutors" class="btn btn-primary">Find More Tutors</a>
      </div>

      @if (carryoverRequests().length > 0) {
        <div class="card carryover-card">
          <h2>Next-Class Carryover Requests</h2>
          <p class="muted small">
            Your tutor is asking if you want to carry over your child to the next promotional class.
            Answer <strong>Yes</strong> to automatically reserve a seat in the next class.
          </p>
          <div class="carryover-list">
            @for (req of carryoverRequests(); track req.batchId) {
              <div class="carryover-item">
                <div>
                  <strong>
                    {{ req.studentName }} · {{ req.batchName }} → {{ req.nextClassLevel }}
                  </strong>
                  <p class="muted small">
                    Tutor:
                    <a [routerLink]="['/tutor', req.tutorId]" class="link">{{ req.tutorName }}</a>
                    · Scheduled date: {{ req.carryoverAskDate }}
                  </p>
                </div>
                @if (req.myDecision === 'YES') {
                  <span class="pill">
                    Carried Over ✓
                    @if (req.assignedSeatNumber) {
                      (Seat S{{ req.assignedSeatNumber }} · {{ req.targetBatchName }})
                    }
                  </span>
                } @else if (req.myDecision === 'NO') {
                  <span class="pill declined">Declined</span>
                } @else {
                  <div class="carryover-actions">
                    <button
                      type="button"
                      class="btn btn-outline"
                      [disabled]="respondingBatchId() === req.batchId"
                      (click)="respondCarryover(req, 'NO')"
                    >
                      No
                    </button>
                    <button
                      type="button"
                      class="btn btn-primary"
                      [disabled]="respondingBatchId() === req.batchId"
                      (click)="respondCarryover(req, 'YES')"
                    >
                      {{
                        respondingBatchId() === req.batchId
                          ? 'Booking...'
                          : 'Yes, Carry Over to ' + req.nextClassLevel
                      }}
                    </button>
                  </div>
                }
              </div>
            }
          </div>
        </div>
      }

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
    .carryover-card { border-color: #c7d2fe; background: linear-gradient(180deg, #eef2ff 0%, #ffffff 35%); }
    .carryover-list { display: grid; gap: 10px; margin-top: 12px; }
    .carryover-item { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding: 12px 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--white); }
    .carryover-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .table-wrap { overflow-x: auto; }
    .table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    .table th, .table td { text-align: left; padding: 12px 10px; border-bottom: 1px solid var(--line); }
    .table th { color: var(--muted); font-size: 12px; }
    .pill { background: var(--green-soft); color: var(--green); font-size: 11px; font-weight: 800; padding: 4px 10px; border-radius: 20px; }
    .pill.declined { background: #f3f4f6; color: var(--muted); }
    .fav-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; margin-top: 12px; }
    .fav-card { display: flex; justify-content: space-between; align-items: center; border: 1px solid var(--line); border-radius: 12px; padding: 14px; }
    .fav-card p { margin: 4px 0 0; font-size: 12px; }
    .link { color: var(--purple); font-weight: 700; }
    .small { font-size: 12px; margin: 4px 0 0; }
    .muted { color: var(--muted); }
  `,
})
export class ParentDashboardComponent {
  readonly catalog = inject(TutorCatalogService);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthStore);

  readonly carryoverRequests = signal<CarryoverRequestItem[]>([]);
  readonly respondingBatchId = signal<string | null>(null);
  readonly favouriteTutors = computed(() =>
    this.catalog.tutors().filter((t) => this.catalog.favourites().includes(t.id)),
  );

  constructor() {
    const token = this.auth.accessToken();
    if (token && !token.startsWith('preview-')) {
      this.loadCarryoverRequests();
    }
  }

  private loadCarryoverRequests(): void {
    this.api
      .get<{ items: CarryoverRequestItem[] }>('/tutors/my-carryover-requests')
      .subscribe({
        next: (res) => this.carryoverRequests.set(res.items ?? []),
      });
  }

  respondCarryover(req: CarryoverRequestItem, decision: 'YES' | 'NO'): void {
    if (this.respondingBatchId()) return;
    this.respondingBatchId.set(req.batchId);
    this.api
      .post<{
        decision: 'YES' | 'NO';
        targetBatchName?: string;
        assignedSeatNumber?: number | null;
      }>(`/tutors/${req.tutorId}/batches/${req.batchId}/carryover-response`, {
        decision,
      })
      .subscribe({
        next: (res) => {
          this.respondingBatchId.set(null);
          this.carryoverRequests.update((list) =>
            list.map((item) =>
              item.batchId === req.batchId
                ? {
                    ...item,
                    myDecision: res.decision,
                    targetBatchName: res.targetBatchName,
                    assignedSeatNumber: res.assignedSeatNumber ?? null,
                  }
                : item,
            ),
          );
        },
        error: () => this.respondingBatchId.set(null),
      });
  }
}
