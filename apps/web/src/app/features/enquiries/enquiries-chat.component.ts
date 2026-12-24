import { DatePipe } from '@angular/common';
import { Component, ElementRef, OnDestroy, ViewChild, inject, signal } from '@angular/core';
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
  stickerId?: string | null;
  gifUrl?: string | null;
  wasMasked: boolean;
  createdAt: string;
}

interface ChatGifItem {
  id: string;
  title: string;
  url: string;
}

interface ChatSticker {
  id: string;
  emoji: string;
  label: string;
  anim: 'bounce' | 'pulse' | 'wiggle' | 'pop';
}

const CHAT_STICKERS: ChatSticker[] = [
  { id: 'wave-hi', emoji: '👋', label: 'Hello!', anim: 'wiggle' },
  { id: 'thumbs-up', emoji: '👍', label: 'Sounds good!', anim: 'bounce' },
  { id: 'calendar-ok', emoji: '📅', label: 'Timing works!', anim: 'pulse' },
  { id: 'book-yay', emoji: '📚', label: 'Ready to learn!', anim: 'bounce' },
  { id: 'bulb-idea', emoji: '💡', label: 'Quick question', anim: 'pulse' },
  { id: 'star-student', emoji: '🌟', label: 'Great progress!', anim: 'pop' },
  { id: 'trophy-top', emoji: '🏆', label: 'Exam ready!', anim: 'bounce' },
  { id: 'party-confirmed', emoji: '🎉', label: 'Confirmed!', anim: 'pop' },
  { id: 'clap-bravo', emoji: '👏', label: 'Well done!', anim: 'bounce' },
  { id: 'notes-pen', emoji: '✍️', label: 'Notes shared', anim: 'wiggle' },
  { id: 'target-goal', emoji: '🎯', label: 'On target!', anim: 'pulse' },
  { id: 'smile-thanks', emoji: '🙏', label: 'Thank you!', anim: 'pop' },
];

@Component({
  selector: 'tf-enquiries-chat',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, StateBannerComponent, DatePipe],
  template: `
    <section class="wrap page">
      <div class="safety-banner">
        <strong>Platform Safety Rule:</strong> Phone numbers, emails, and external links (WhatsApp, social handles) are automatically masked until admission is confirmed by clicking <strong>Confirm Admission</strong>.
      </div>

      @if (loading()) {
        <tf-state-banner
          kind="loading"
          title="Loading enquiries..."
          message="Fetching your parent-tutor conversations from MongoDB."
        />
      } @else if (loadError()) {
        <tf-state-banner
          kind="error"
          title="Could not load your chats"
          [message]="loadError()"
        />
        <p><a routerLink="/login" class="btn btn-primary">Sign in again</a></p>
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
        <div class="messenger card">
          <aside class="sidebar">
            <div class="sidebar-head">
              <h1>Chats</h1>
              <span class="count-badge">{{ enquiries().length }}</span>
            </div>
            <div class="thread-list">
              @for (e of enquiries(); track e._id) {
                @let partner = isTutor() ? e.parentName : e.tutorName;
                <button
                  type="button"
                  class="thread-item"
                  [class.active]="activeEnquiry()?._id === e._id"
                  (click)="selectEnquiry(e._id)"
                >
                  <div class="avatar">{{ initials(partner) }}</div>
                  <div class="thread-body">
                    <div class="thread-top">
                      <strong>{{ partner }}</strong>
                      <span
                        class="status-pill"
                        [class.confirmed]="e.admissionStatus === 'CONFIRMED'"
                      >
                        {{ e.admissionStatus === 'CONFIRMED' ? 'Confirmed' : 'Enquiry' }}
                      </span>
                    </div>
                    <span class="thread-sub">{{ e.subject }} · {{ e.classLevel }}</span>
                    @if (e.quotedFeeAmount) {
                      <span class="thread-fee">₹{{ e.quotedFeeAmount }}/mo</span>
                    }
                  </div>
                </button>
              }
            </div>
          </aside>

          <div class="chat-pane">
            @if (activeEnquiry(); as active) {
              @let partnerName = isTutor() ? active.parentName : active.tutorName;
              <div class="pane-head">
                <div class="pane-partner">
                  <div class="avatar">{{ initials(partnerName) }}</div>
                  <div>
                    <h2>{{ partnerName }}</h2>
                    <p class="muted small">
                      {{ active.subject }} · {{ active.classLevel }} ·
                      {{ active.arrangement === 'HOME_VISIT' ? 'Home visit' : 'Tutor location' }}
                      @if (active.quotedFeeAmount) {
                        <span>· Quoted ₹{{ active.quotedFeeAmount }}</span>
                      }
                    </p>
                  </div>
                </div>
                @if (active.admissionStatus === 'CONFIRMED') {
                  <span class="status-pill confirmed">Admission Confirmed ✓</span>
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

              <div #messagesBox class="messages-scroll">
                @for (m of messages(); track m._id) {
                  @if (m.senderName === 'TutorFinder System') {
                    <div class="system-pill">{{ m.body }}</div>
                  } @else if (m.gifUrl) {
                    <div class="bubble-wrap" [class.mine]="m.senderUserId === currentUserId()">
                      <div class="gif-bubble" [class.mine]="m.senderUserId === currentUserId()">
                        <img [src]="m.gifUrl" [alt]="m.body || 'GIF'" class="chat-gif" loading="lazy" />
                        <div class="msg-foot sticker-foot">
                          <span>{{ m.senderUserId === currentUserId() ? 'You' : m.senderName }}</span>
                          <span>· {{ m.createdAt | date: 'shortTime' }}</span>
                        </div>
                      </div>
                    </div>
                  } @else if (m.stickerId && getSticker(m.stickerId)) {
                    @let st = getSticker(m.stickerId)!;
                    <div class="bubble-wrap" [class.mine]="m.senderUserId === currentUserId()">
                      <div class="sticker-bubble" [class.mine]="m.senderUserId === currentUserId()">
                        <span class="sticker-emoji" [attr.data-anim]="st.anim">{{ st.emoji }}</span>
                        <span class="sticker-label">{{ st.label }}</span>
                        <div class="msg-foot sticker-foot">
                          <span>{{ m.senderUserId === currentUserId() ? 'You' : m.senderName }}</span>
                          <span>· {{ m.createdAt | date: 'shortTime' }}</span>
                        </div>
                      </div>
                    </div>
                  } @else {
                    <div class="bubble-wrap" [class.mine]="m.senderUserId === currentUserId()">
                      <div class="bubble" [class.mine]="m.senderUserId === currentUserId()">
                        <p class="msg-body">{{ m.body }}</p>
                        <div class="msg-foot">
                          <span>{{ m.senderUserId === currentUserId() ? 'You' : m.senderName }}</span>
                          <span>· {{ m.createdAt | date: 'shortTime' }}</span>
                          @if (m.wasMasked) {
                            <span class="masked-tag">Masked</span>
                          }
                        </div>
                      </div>
                    </div>
                  }
                }
              </div>

              @if (stickerPickerOpen()) {
                <div class="sticker-tray" role="region" aria-label="GIFs and Stickers">
                  <div class="tray-head">
                    <div class="tray-tabs">
                      <button
                        type="button"
                        class="tray-tab"
                        [class.active]="pickerTab() === 'gifs'"
                        (click)="switchPickerTab('gifs')"
                      >
                        GIFs
                      </button>
                      <button
                        type="button"
                        class="tray-tab"
                        [class.active]="pickerTab() === 'stickers'"
                        (click)="switchPickerTab('stickers')"
                      >
                        Stickers
                      </button>
                    </div>
                    <input
                      type="search"
                      class="tray-search"
                      [value]="mediaSearch()"
                      (input)="onMediaSearch($any($event.target).value)"
                      [placeholder]="pickerTab() === 'gifs' ? 'Search GIFs...' : 'Filter stickers...'"
                    />
                    <button type="button" class="tray-close" (click)="stickerPickerOpen.set(false)">✕</button>
                  </div>

                  @if (pickerTab() === 'gifs') {
                    <div class="gif-grid">
                      @for (g of gifs(); track g.id) {
                        <button type="button" class="gif-btn" (click)="sendGif(g)">
                          <img [src]="g.url" [alt]="g.title" loading="lazy" />
                        </button>
                      }
                    </div>
                  } @else {
                    <div class="sticker-grid">
                      @for (st of filteredStickers(); track st.id) {
                        <button type="button" class="sticker-btn" (click)="sendSticker(st)">
                          <span class="sticker-emoji sm" [attr.data-anim]="st.anim">{{ st.emoji }}</span>
                          <span>{{ st.label }}</span>
                        </button>
                      }
                    </div>
                  }
                </div>
              }

              <form [formGroup]="chatForm" (ngSubmit)="sendMessage()" class="composer">
                <button
                  type="button"
                  class="btn btn-outline sticker-toggle"
                  title="Stickers & GIF reactions"
                  (click)="stickerPickerOpen.set(!stickerPickerOpen())"
                >
                  😊
                </button>
                <input
                  formControlName="body"
                  class="field"
                  [placeholder]="
                    active.admissionStatus === 'CONFIRMED'
                      ? 'Type a message...'
                      : 'Write a message (phone/email/links masked until confirmed)...'
                  "
                />
                <button
                  type="submit"
                  class="btn btn-primary send-btn"
                  [disabled]="chatForm.invalid || sending()"
                >
                  {{ sending() ? '...' : 'Send' }}
                </button>
              </form>
            }
          </div>
        </div>
      }
    </section>
  `,
  styles: `
    .page { padding: 24px 0 44px; display: grid; gap: 14px; }
    .safety-banner { background: var(--purple-soft); border: 1px solid #d9d5ff; color: #3c349e; padding: 11px 16px; border-radius: 12px; font-size: 13px; }
    .messenger { display: grid; grid-template-columns: 310px 1fr; padding: 0; overflow: hidden; min-height: 540px; }
    .sidebar { border-right: 1px solid var(--line); background: var(--bg); display: flex; flex-direction: column; }
    .sidebar-head { padding: 16px; border-bottom: 1px solid var(--line); display: flex; align-items: center; justify-content: space-between; background: var(--white); }
    .sidebar-head h1 { font-size: 18px; margin: 0; }
    .count-badge { background: var(--purple-soft); color: var(--purple); font-size: 12px; font-weight: 800; padding: 3px 9px; border-radius: 20px; }
    .thread-list { padding: 10px; display: grid; gap: 6px; overflow-y: auto; }
    .thread-item { text-align: left; border: 1px solid transparent; background: transparent; border-radius: 12px; padding: 10px; display: flex; gap: 10px; align-items: center; cursor: pointer; }
    .thread-item:hover { background: var(--white); }
    .thread-item.active { background: var(--white); border-color: #d9d5ff; box-shadow: 0 2px 10px rgba(79, 70, 229, 0.08); }
    .avatar { width: 42px; height: 42px; border-radius: 50%; background: var(--purple-soft); color: var(--purple); display: grid; place-items: center; font-weight: 800; font-size: 14px; flex-shrink: 0; }
    .thread-body { flex: 1; min-width: 0; display: grid; gap: 2px; }
    .thread-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
    .thread-top strong { font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .thread-sub, .thread-fee { font-size: 12px; color: var(--muted); }
    .status-pill { font-size: 10px; font-weight: 700; padding: 3px 8px; border-radius: 20px; background: #fff4e5; color: #b45309; flex-shrink: 0; }
    .status-pill.confirmed { background: var(--green-soft); color: var(--green); }
    .chat-pane { display: flex; flex-direction: column; height: 560px; background: #f8f9fc; }
    .pane-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding: 14px 18px; background: var(--white); border-bottom: 1px solid var(--line); }
    .pane-partner { display: flex; align-items: center; gap: 12px; }
    .pane-head h2 { font-size: 16px; margin: 0 0 2px; }
    .mask-alert { margin: 10px 16px 0; background: #fff4e5; border: 1px solid #f59e0b; color: #92400e; padding: 9px 12px; border-radius: 10px; font-size: 12px; font-weight: 600; }
    .messages-scroll { flex: 1; overflow-y: auto; padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; }
    .system-pill { align-self: center; background: var(--green-soft); color: var(--green); font-size: 12px; font-weight: 700; padding: 6px 14px; border-radius: 20px; text-align: center; }
    .bubble-wrap { display: flex; justify-content: flex-start; }
    .bubble-wrap.mine { justify-content: flex-end; }
    .bubble { max-width: min(74%, 520px); background: var(--white); border: 1px solid var(--line); border-radius: 16px 16px 16px 4px; padding: 10px 14px; box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04); }
    .bubble.mine { background: var(--purple); border-color: var(--purple); color: var(--white); border-radius: 16px 16px 4px 16px; }
    .msg-body { margin: 0; font-size: 14px; line-height: 1.45; word-break: break-word; }
    .msg-foot { display: flex; align-items: center; gap: 6px; margin-top: 5px; font-size: 10px; opacity: 0.78; }
    .masked-tag { background: #fee2e2; color: #b91c1c; font-weight: 800; padding: 1px 6px; border-radius: 8px; opacity: 1; }
    .sticker-bubble { background: var(--white); border: 1px solid var(--line); border-radius: 18px; padding: 12px 16px; display: grid; justify-items: center; gap: 4px; box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05); }
    .sticker-bubble.mine, .gif-bubble.mine { background: var(--purple-soft); border-color: #d9d5ff; }
    .gif-bubble { background: var(--white); border: 1px solid var(--line); border-radius: 16px; padding: 6px; display: grid; gap: 4px; max-width: 240px; box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05); }
    .chat-gif { width: 100%; max-height: 180px; object-fit: cover; border-radius: 12px; display: block; }
    .sticker-emoji { font-size: 40px; line-height: 1.1; display: inline-block; }
    .sticker-emoji.sm { font-size: 26px; }
    .sticker-label { font-size: 12px; font-weight: 700; color: var(--ink); }
    .sticker-foot { color: var(--muted); opacity: 1; padding: 0 4px; }
    .sticker-tray { background: var(--white); border-top: 1px solid var(--line); padding: 10px 14px; display: grid; gap: 10px; max-height: 250px; overflow-y: auto; }
    .tray-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .tray-tabs { display: flex; gap: 4px; background: var(--bg); padding: 3px; border-radius: 8px; }
    .tray-tab { border: 0; background: transparent; padding: 5px 10px; border-radius: 6px; font-size: 12px; font-weight: 700; color: var(--muted); cursor: pointer; }
    .tray-tab.active { background: var(--white); color: var(--purple); box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08); }
    .tray-search { flex: 1; border: 1px solid var(--line); border-radius: 8px; padding: 6px 10px; font-size: 12px; background: var(--bg); }
    .tray-close { border: 0; background: transparent; color: var(--muted); font-weight: 700; cursor: pointer; font-size: 14px; padding: 4px; }
    .gif-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
    .gif-btn { border: 1px solid var(--line); border-radius: 10px; overflow: hidden; padding: 0; height: 82px; cursor: pointer; background: var(--bg); }
    .gif-btn img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .gif-btn:hover { border-color: var(--purple); }
    .sticker-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
    .sticker-btn { border: 1px solid var(--line); background: var(--bg); border-radius: 12px; padding: 8px 6px; display: grid; justify-items: center; gap: 3px; font-size: 11px; font-weight: 600; cursor: pointer; }
    .sticker-btn:hover { border-color: var(--purple); background: var(--purple-soft); }
    .sticker-toggle { border-radius: 50%; width: 42px; height: 42px; padding: 0; display: grid; place-items: center; font-size: 18px; flex-shrink: 0; }
    [data-anim='bounce'] { animation: tfBounce 1.8s ease-in-out infinite; }
    [data-anim='wiggle'] { animation: tfWiggle 1.6s ease-in-out infinite; }
    [data-anim='pulse'] { animation: tfPulse 1.8s ease-in-out infinite; }
    [data-anim='pop'] { animation: tfPop 2s ease-in-out infinite; }
    @keyframes tfBounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
    @keyframes tfWiggle { 0%, 100% { transform: rotate(0deg); } 25% { transform: rotate(-12deg); } 75% { transform: rotate(12deg); } }
    @keyframes tfPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.14); } }
    @keyframes tfPop { 0%, 100% { transform: scale(1) rotate(0deg); } 50% { transform: scale(1.12) rotate(6deg); } }
    .composer { display: flex; gap: 8px; padding: 10px 12px; background: var(--white); border-top: 1px solid var(--line); align-items: center; }
    .field { flex: 1; min-width: 0; border: 1px solid var(--line); border-radius: 24px; padding: 10px 14px; background: var(--bg); color: var(--ink); }
    .send-btn { border-radius: 24px; padding: 10px 18px; flex-shrink: 0; }
    .small { font-size: 12px; margin: 0; }
    .muted { color: var(--muted); }
    @media (max-width: 820px) {
      .messenger { grid-template-columns: 1fr; }
      .sidebar { border-right: 0; border-bottom: 1px solid var(--line); max-height: 220px; }
      .chat-pane { height: min(70vh, 520px); }
      .bubble { max-width: 88%; }
      .gif-grid, .sticker-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    }
    @media (max-width: 520px) {
      .gif-grid, .sticker-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .composer { padding: 8px 10px; gap: 6px; }
      .send-btn { padding: 9px 14px; }
    }
  `,
})
export class EnquiriesChatComponent implements OnDestroy {
  @ViewChild('messagesBox') messagesBox?: ElementRef<HTMLDivElement>;

  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthStore);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly sending = signal(false);
  readonly confirming = signal(false);
  readonly stickerPickerOpen = signal(false);
  readonly pickerTab = signal<'gifs' | 'stickers'>('gifs');
  readonly mediaSearch = signal('');
  readonly gifs = signal<ChatGifItem[]>([]);
  readonly stickers = CHAT_STICKERS;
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
    this.loadGifs('');
    this.pollHandle = setInterval(() => {
      this.refreshEnquiriesList();
      const active = this.activeEnquiry();
      if (active) {
        this.loadThread(active._id, false);
      }
    }, 4000);
  }

  private refreshEnquiriesList(): void {
    this.api.get<EnquiryRecordApi[]>('/enquiries/my').subscribe({
      next: (list) => this.enquiries.set(list),
    });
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

  initials(name: string): string {
    return (
      name
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p.charAt(0).toUpperCase())
        .join('') || 'TF'
    );
  }

  private scrollToBottom(): void {
    setTimeout(() => {
      const el = this.messagesBox?.nativeElement;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }, 40);
  }

  private loadEnquiries(): void {
    this.loading.set(true);
    this.loadError.set('');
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
      error: (err: { status?: number; error?: { message?: string } }) => {
        this.loading.set(false);
        if (err?.status === 401) {
          this.loadError.set(
            'Your login session expired (your chats are still safely saved in MongoDB). Please sign in again.',
          );
          return;
        }
        this.loadError.set(
          err?.error?.message ?? 'Unable to reach server right now. Please refresh in a moment.',
        );
      },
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
            const prevCount = this.messages().length;
            this.activeEnquiry.set(res.enquiry);
            this.messages.set(res.messages);
            this.enquiries.update((list) =>
              list.map((item) => (item._id === res.enquiry._id ? res.enquiry : item)),
            );
            if (updateActive || res.messages.length > prevCount) {
              this.scrollToBottom();
            }
          }
        },
      });
  }

  switchPickerTab(tab: 'gifs' | 'stickers'): void {
    this.pickerTab.set(tab);
    if (tab === 'gifs' && this.gifs().length === 0) {
      this.loadGifs(this.mediaSearch());
    }
  }

  onMediaSearch(q: string): void {
    this.mediaSearch.set(q);
    if (this.pickerTab() === 'gifs') {
      this.loadGifs(q);
    }
  }

  filteredStickers(): ChatSticker[] {
    const q = this.mediaSearch().trim().toLowerCase();
    if (!q) return this.stickers;
    return this.stickers.filter((s) => s.label.toLowerCase().includes(q));
  }

  private loadGifs(q: string): void {
    this.api
      .get<{ items: ChatGifItem[] }>(`/enquiries/gifs?q=${encodeURIComponent(q.trim())}`)
      .subscribe({
        next: (res) => this.gifs.set(res.items ?? []),
      });
  }

  sendGif(gif: ChatGifItem): void {
    const active = this.activeEnquiry();
    if (!active || this.sending()) return;
    this.sending.set(true);
    this.stickerPickerOpen.set(false);
    this.api
      .post<{ message: EnquiryMessageApi }>(`/enquiries/${active._id}/messages`, {
        gifUrl: gif.url,
        body: gif.title,
      })
      .subscribe({
        next: (res) => {
          this.sending.set(false);
          this.messages.update((list) => [...list, res.message]);
          this.scrollToBottom();
        },
        error: () => this.sending.set(false),
      });
  }

  getSticker(id: string): ChatSticker | undefined {
    return CHAT_STICKERS.find((s) => s.id === id);
  }

  sendSticker(sticker: ChatSticker): void {
    const active = this.activeEnquiry();
    if (!active || this.sending()) return;
    this.sending.set(true);
    this.stickerPickerOpen.set(false);
    this.api
      .post<{
        message: EnquiryMessageApi;
        wasMasked: boolean;
        notice: string | null;
      }>(`/enquiries/${active._id}/messages`, {
        stickerId: sticker.id,
        body: sticker.label,
      })
      .subscribe({
        next: (res) => {
          this.sending.set(false);
          this.messages.update((list) => [...list, res.message]);
          this.scrollToBottom();
        },
        error: () => this.sending.set(false),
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
          this.scrollToBottom();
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
