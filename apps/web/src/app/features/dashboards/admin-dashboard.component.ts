import { Component, signal } from '@angular/core';

interface QueueItem {
  id: string;
  name: string;
  subjects: string;
  submittedOn: string;
  status: 'PENDING_VERIFICATION' | 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED';
}

interface AuditEntry {
  time: string;
  action: string;
  target: string;
}

@Component({
  selector: 'tf-admin-dashboard',
  standalone: true,
  template: `
    <section class="wrap page">
      <div>
        <h1>Admin Verification Console</h1>
        <p class="muted">Review tutor applications, enforce verification policy, and inspect audit history.</p>
      </div>

      <div class="card">
        <h2>Pending Verification Queue</h2>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr><th>Tutor</th><th>Subjects</th><th>Submitted</th><th>Status</th><th>Decision</th></tr>
            </thead>
            <tbody>
              @for (item of queue(); track item.id) {
                <tr>
                  <td><strong>{{ item.name }}</strong></td>
                  <td>{{ item.subjects }}</td>
                  <td class="muted">{{ item.submittedOn }}</td>
                  <td><span class="pill">{{ item.status }}</span></td>
                  <td>
                    @if (item.status === 'PENDING_VERIFICATION') {
                      <button type="button" class="btn-sm ok" (click)="decide(item.id, 'APPROVED')">Approve</button>
                      <button type="button" class="btn-sm" (click)="decide(item.id, 'CHANGES_REQUESTED')">Request changes</button>
                      <button type="button" class="btn-sm danger" (click)="decide(item.id, 'REJECTED')">Reject</button>
                    } @else {
                      <span class="muted">Recorded</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h2>Append-Only Audit Log</h2>
        <ul class="audit">
          @for (a of auditLogs(); track a.time + a.target) {
            <li><strong>{{ a.action }}</strong> · {{ a.target }} <span class="muted">({{ a.time }})</span></li>
          }
        </ul>
      </div>
    </section>
  `,
  styles: `
    .page { padding-top: 32px; padding-bottom: 32px; display: grid; gap: 20px; }
    .table-wrap { overflow-x: auto; }
    .table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    .table th, .table td { text-align: left; padding: 12px 10px; border-bottom: 1px solid var(--line); }
    .table th { color: var(--muted); font-size: 12px; }
    .pill { background: var(--purple-soft); color: var(--purple); font-size: 11px; font-weight: 800; padding: 4px 8px; border-radius: 20px; }
    .btn-sm { border: 1px solid var(--line); background: var(--white); border-radius: 8px; padding: 5px 10px; margin-right: 6px; cursor: pointer; font-weight: 700; }
    .btn-sm.ok { color: var(--green); }
    .btn-sm.danger { color: var(--danger); }
    .audit { list-style: none; padding: 0; margin: 12px 0 0; display: grid; gap: 10px; }
    .muted { color: var(--muted); }
  `,
})
export class AdminDashboardComponent {
  readonly queue = signal<QueueItem[]>([
    {
      id: 'q-1',
      name: 'Neha Banerjee',
      subjects: 'Chemistry, Biology (Class 11–12)',
      submittedOn: '2026-12-21',
      status: 'PENDING_VERIFICATION',
    },
    {
      id: 'q-2',
      name: 'Arjun Sen',
      subjects: 'Mathematics (Class 6–10)',
      submittedOn: '2026-12-22',
      status: 'PENDING_VERIFICATION',
    },
  ]);

  readonly auditLogs = signal<AuditEntry[]>([
    {
      time: '2026-12-20 14:10',
      action: 'TUTOR_STATUS_APPROVED',
      target: 'Ananya Roy (tut-101)',
    },
  ]);

  decide(
    id: string,
    status: 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED',
  ): void {
    const item = this.queue().find((q) => q.id === id);
    if (!item) return;

    this.queue.update((list) =>
      list.map((q) => (q.id === id ? { ...q, status } : q)),
    );
    this.auditLogs.update((logs) => [
      {
        time: new Date().toISOString().slice(0, 16).replace('T', ' '),
        action: `TUTOR_STATUS_${status}`,
        target: `${item.name} (${item.id})`,
      },
      ...logs,
    ]);
  }
}
