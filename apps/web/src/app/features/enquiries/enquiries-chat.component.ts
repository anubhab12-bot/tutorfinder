import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { UserRole } from '@tutorfinder/contracts';
import { ApiService } from '../../core/services/api.service';
import { AuthStore } from '../../core/services/auth.store';
import { StateBannerComponent } from '../../shared/components/state-banner.component';

interface EnquiryRecordApi {
  _id: string;
  parentUserId: string;
  tutorId: string;
  tutorUserId: string;
  parentName: string;
  tutorName: string;
  subject: string;
  classLevel: string;
  arrangement: string;
  message: string;
  quotedFeeAmount: number | null;
  quotedFeeUnit: string | null;
  status: string;
  admissionStatus: 'ENQUIRY' | 'CONFIRMED';
  createdAt: string;
}

interface EnquiryMessageApi {
  _id: string;
  enquiryId: string;
  senderUserId: string;
  senderRole: string;
  senderName: string;
  body: string;
  wasMasked: boolean;
  createdAt: string;
}

@Component({
  selector: 'tf-enquiries-chat',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, StateBannerComponent],
  template: `
    <section class="wrap page">
      <header class="page-head">
        <div>
          <h1>Enquiries &amp; Admission Chat</h1>
          <p class="muted">
            Discuss timings, fees, and learning goals safely on TutorFinder before admission is confirmed.
          </p>
        </div>
      </header>

      <div class="safety-banner">
        <strong>Platform Safety Rule:</strong> Phone numbers, emails, and external links (WhatsApp, social handles) are automatically masked until admission is confirmed by clicking <strong>Confirm Admission</strong>.
      </div>

      @if (loading()) {
        <tf-state-banner
          kind="loading"
          title="Loading enquiries..."
          message="Fetching your parent-tutor conversations from MongoDB."
        />
      } @else if (enquiries().length === 0) {
        <tf-state-banner
          kind="empty"
          title="No enquiries yet"
          [message]="
            isTutor()
              ? 'When a guardian sends an enquiry from your tutor profile, it will appear here so you can chat about admission.'
              : 'Send an enquiry from any tutor profile to start an admission conversation.'
          "
        />
        @if (!isTutor()) {
          <p><a routerLink="/find-tutors" class="btn btn-primary">Find Tutors</a></p>
        }
      } @else {
        <div class="chat-shell">
          <aside class="thread-list card">
            <h2>Conversations ({{ enquiries().length }})</h2>
            @for (e of enquiries(); track e._id) {
              <button
                type="button"
                class="thread-item"
                [class.active]="activeEnquiry()?._id === e._id"
                (click)="selectEnquiry(e._id)"
              >
                <div class="thread-top">
                  <strong>{{ isTutor() ? e.parentName : e.tutorName }}</strong>
                  <span
                    class="status-pill"
                    [class.confirmed]="e.admissionStatus === 'CONFIRMED'"
                  >
                    {{ e.admissionStatus === 'CONFIRMED' ? 'Confirmed' : 'In Discussion' }}
                  </span>
                </div>
                <span class="thread-sub">{{ e.subject }} · {{ e.classLevel }}</span>
                @if (e.quotedFeeAmount) {
                  <span class="thread-fee">₹{{ e.quotedFeeAmount }}</span>
                }
              </button>
            }
          </aside>

          <div class="chat-pane card">
            @if (activeEnquiry(); as active) {
              <div class="pane-head">
                <div>
                  <h2>{{ isTutor() ? active.parentName : active.tutorName }}</h2>
                  <p class="muted small">
                    {{ active.subject }} · {{ active.classLevel }} ·
                    {{ active.arrangement === 'HOME_VISIT' ? 'Home visit' : 'Tutor location' }}
                    @if (active.quotedFeeAmount) {
                      <span>· Quoted ₹{{ active.quotedFeeAmount }}</span>
                    }
                  </p>
                </div>
                @if (active.admissionStatus === 'CONFIRMED') {
                  <span class="status-pill confirmed">Admission Confirmed</span>
                } @else {
                  <button
                    type="button"
                    class="btn btn-primary"
                    [disabled]="confirming()"
                    (click)="confirmAdmission(active._id)"
                  >
                    {{ confirming() ? 'Confirming...' : 'Confirm Admission' }}
                  </button>
                }
              </div>

              @if (maskNotice()) {
                <div class="mask-alert">{{ maskNotice() }}</div>
              }

              <div class="messages-scroll">
                @for (m of messages(); track m._id) {
                  <div
                    class="msg-row"
                    [class.mine]="m.senderUserId === currentUserId()"
                    [class.system]="m.senderName === 'TutorFinder System'"
                  >
                    <div class="msg-meta">
                      <strong>{{ m.senderName }}</strong>
                      @if (m.wasMasked) {
                        <span class="masked-tag">Contact masked</span>
                      }
                    </div>
                    <p class="msg-body">{{ m.body }}</p>
                  </div>
                }
              </div>

              <form [formGroup]="chatForm" (ngSubmit)="sendMessage()" class="composer">
                <input
                  formControlName="body"
                  class="field"
                  [placeholder]="
                    active.admissionStatus === 'CONFIRMED'
                      ? 'Admission confirmed — write your message...'
                      : 'Discuss timings & fees (phone/email/links are masked until admission is confirmed)...'
                  "
                />
                <button
                  type="submit"
                  class="btn btn-primary"
                  [disabled]="chatForm.invalid || sending()"
                >
                  {{ sending() ? 'Sending...' : 'Send' }}
                </button>
              </form>
            }
          </div>
        </div>
      }
    </section>
  `,
  styles: `
    .page { padding: 28px 0 48px; display: grid; gap: 16px; }
    .page-head h1 { font-size: 26px; margin: 0 0 4px; }
    .safety-banner { background: var(--purple-soft); border: 1px solid #d9d5ff; color: #3c349e; padding: 12px 16px; border-radius: 12px; font-size: 13px; }
    .chat-shell { display: grid; grid-template-columns: 320px 1fr; gap: 18px; align-items: start; }
    .thread-list { padding: 16px; display: grid; gap: 8px; }
    .thread-list h2 { font-size: 15px; margin: 0 0 6px; }
    .thread-item { text-align: left; border: 1px solid var(--line); background: var(--bg); border-radius: 12px; padding: 12px; display: grid; gap: 4px; cursor: pointer; }
    .thread-item.active { border-color: var(--purple); background: var(--purple-soft); }
    .thread-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .thread-sub, .thread-fee { font-size: 12px; color: var(--muted); }
    .status-pill { font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 20px; background: #fff4e5; color: #b45309; }
    .status-pill.confirmed { background: var(--green-soft); color: var(--green); }
    .chat-pane { padding: 20px; display: grid; gap: 14px; }
    .pane-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; border-bottom: 1px solid var(--line); padding-bottom: 12px; }
    .pane-head h2 { font-size: 18px; margin: 0 0 2px; }
    .mask-alert { background: #fff4e5; border: 1px solid #f59e0b; color: #92400e; padding: 10px 12px; border-radius: 10px; font-size: 12px; font-weight: 600; }
    .messages-scroll { display: grid; gap: 10px; max-height: 420px; overflow-y: auto; padding: 4px 2px; }
    .msg-row { border: 1px solid var(--line); border-radius: 12px; padding: 10px 14px; background: var(--bg); display: grid; gap: 4px; }
    .msg-row.mine { background: var(--purple-soft); border-color: #d9d5ff; }
    .msg-row.system { background: var(--green-soft); border-color: #bbf7d0; }
    .msg-meta { display: flex; align-items: center; gap: 8px; font-size: 12px; }
    .masked-tag { background: #fee2e2; color: #b91c1c; font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 10px; }
    .msg-body { margin: 0; font-size: 14px; line-height: 1.5; }
    .composer { display: flex; gap: 10px; border-top: 1px solid var(--line); padding-top: 12px; }
    .field { flex: 1; border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px; background: var(--white); color: var(--ink); }
    .small { font-size: 12px; margin: 0; }
    .muted { color: var(--muted); }
    @media (max-width: 820px) { .chat-shell { grid-template-columns: 1fr; } }
  `,
})
export class EnquiriesChatComponent implements OnDestroy {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthStore);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  readonly loading = signal(true);
  readonly sending = signal(false);
  readonly confirming = signal(false);
  readonly maskNotice = signal('');
  readonly enquiries = signal<EnquiryRecordApi[]>([]);
  readonly activeEnquiry = signal<EnquiryRecordApi | null>(null);
  readonly messages = signal<EnquiryMessageApi[]>([]);

  readonly chatForm = this.fb.nonNullable.group({
    body: ['', [Validators.required, Validators.minLength(1)]],
  });

  private pollHandle: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.loadEnquiries();
    this.pollHandle = setInterval(() => {
      const active = this.activeEnquiry();
      if (active) {
        this.loadThread(active._id, false);
      }
    }, 5000);
  }

  ngOnDestroy(): void {
    if (this.pollHandle) {
      clearInterval(this.pollHandle);
    }
  }

  isTutor(): boolean {
    return this.auth.user()?.role === UserRole.TUTOR;
  }

  currentUserId(): string {
    return this.auth.user()?.id ?? '';
  }

  private loadEnquiries(): void {
    this.loading.set(true);
    this.api.get<EnquiryRecordApi[]>('/enquiries/my').subscribe({
      next: (list) => {
        this.loading.set(false);
        this.enquiries.set(list);
        const requestedId = this.route.snapshot.queryParamMap.get('enquiryId');
        const initial =
          (requestedId ? list.find((x) => x._id === requestedId) : undefined) ??
          list[0];
        if (initial) {
          this.selectEnquiry(initial._id);
        }
      },
      error: () => this.loading.set(false),
    });
  }

  selectEnquiry(id: string): void {
    this.maskNotice.set('');
    this.loadThread(id, true);
  }

  private loadThread(id: string, updateActive: boolean): void {
    this.api
      .get<{ enquiry: EnquiryRecordApi; messages: EnquiryMessageApi[] }>(
        `/enquiries/${id}/messages`,
      )
      .subscribe({
        next: (res) => {
          if (updateActive || this.activeEnquiry()?._id === res.enquiry._id) {
            this.activeEnquiry.set(res.enquiry);
            this.messages.set(res.messages);
            this.enquiries.update((list) =>
              list.map((item) => (item._id === res.enquiry._id ? res.enquiry : item)),
            );
          }
        },
      });
  }

  sendMessage(): void {
    const active = this.activeEnquiry();
    if (!active || this.chatForm.invalid || this.sending()) return;
    const body = this.chatForm.controls.body.value.trim();
    if (!body) return;

    this.sending.set(true);
    this.maskNotice.set('');
    this.api
      .post<{
        message: EnquiryMessageApi;
        wasMasked: boolean;
        notice: string | null;
      }>(`/enquiries/${active._id}/messages`, { body })
      .subscribe({
        next: (res) => {
          this.sending.set(false);
          this.chatForm.reset({ body: '' });
          this.messages.update((list) => [...list, res.message]);
          if (res.wasMasked && res.notice) {
            this.maskNotice.set(res.notice);
          }
        },
        error: () => this.sending.set(false),
      });
  }

  confirmAdmission(id: string): void {
    if (this.confirming()) return;
    this.confirming.set(true);
    this.api.patch<EnquiryRecordApi>(`/enquiries/${id}/confirm-admission`, {}).subscribe({
      next: () => {
        this.confirming.set(false);
        this.maskNotice.set('');
        this.loadThread(id, true);
      },
      error: () => this.confirming.set(false),
    });
  }
}
