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
        <div class="wa-shell card" [class.mobile-chat-open]="mobileShowChat()">
          <aside class="wa-sidebar">
            <div class="wa-sidebar-head">
              <div class="wa-title-row">
                <h1>Chats</h1>
                <span class="wa-count">{{ enquiries().length }}</span>
              </div>
              <p class="wa-sub">Parent–tutor admission conversations</p>
            </div>
            <div class="wa-thread-list">
              @for (e of enquiries(); track e._id) {
                @let partner = isTutor() ? e.parentName : e.tutorName;
                <button
                  type="button"
                  class="wa-thread-item"
                  [class.active]="activeEnquiry()?._id === e._id"
                  (click)="openChat(e._id)"
                >
                  <div class="wa-avatar">{{ initials(partner) }}</div>
                  <div class="wa-thread-body">
                    <div class="wa-thread-top">
                      <strong>{{ partner }}</strong>
                      <span
                        class="wa-status"
                        [class.confirmed]="e.admissionStatus === 'CONFIRMED'"
                      >
                        {{ e.admissionStatus === 'CONFIRMED' ? 'Confirmed ✓' : 'Enquiry' }}
                      </span>
                    </div>
                    <div class="wa-thread-bottom">
                      <span class="wa-thread-sub">{{ e.subject }} · {{ e.classLevel }}</span>
                      @if (!isTutor() && e.quotedFeeAmount) {
                        <span class="wa-thread-fee">₹{{ e.quotedFeeAmount }}/mo</span>
                      }
                    </div>
                  </div>
                </button>
              }
            </div>
          </aside>

          <div class="wa-chat-pane">
            @if (activeEnquiry(); as active) {
              @let partnerName = isTutor() ? active.parentName : active.tutorName;
              <div class="wa-pane-head">
                <div class="wa-pane-left">
                  <button
                    type="button"
                    class="wa-back-btn"
                    aria-label="Back to chats"
                    (click)="mobileShowChat.set(false)"
                  >
                    ←
                  </button>
                  <div class="wa-avatar wa-avatar-sm">{{ initials(partnerName) }}</div>
                  <div class="wa-partner-meta">
                    <h2>{{ partnerName }}</h2>
                    <p class="wa-partner-sub">
                      {{ active.subject }} · {{ active.classLevel }} ·
                      {{ active.arrangement === 'HOME_VISIT' ? 'Home visit' : 'Tutor location' }}
                      @if (!isTutor() && active.quotedFeeAmount) {
                        <span> · ₹{{ active.quotedFeeAmount }}/mo</span>
                      }
                    </p>
                  </div>
                </div>
                <div class="wa-pane-right">
                  @if (active.admissionStatus === 'CONFIRMED') {
                    <span class="wa-confirmed-badge">Confirmed ✓</span>
                  } @else {
                    <button
                      type="button"
                      class="wa-confirm-btn"
                      [disabled]="confirming()"
                      (click)="confirmAdmission(active._id)"
                    >
                      {{ confirming() ? 'Confirming...' : 'Confirm Admission' }}
                    </button>
                  }
                </div>
              </div>

              @if (maskNotice()) {
                <div class="wa-mask-alert">{{ maskNotice() }}</div>
              }

              <div #messagesBox class="wa-messages-scroll">
                <div class="wa-safety-pill">
                  🔒 Phone numbers, emails &amp; external links stay masked until admission is confirmed.
                </div>

                @for (m of messages(); track m._id) {
                  @if (m.senderName === 'TutorFinder System') {
                    <div class="wa-system-pill">{{ m.body }}</div>
                  } @else if (m.gifUrl) {
                    <div class="wa-row" [class.mine]="m.senderUserId === currentUserId()">
                      <div class="wa-media-bubble" [class.mine]="m.senderUserId === currentUserId()">
                        <img [src]="m.gifUrl" [alt]="m.body || 'GIF'" class="chat-gif" loading="lazy" />
                        <div class="wa-meta">
                          <span>{{ m.createdAt | date: 'shortTime' }}</span>
                          @if (m.senderUserId === currentUserId()) {
                            <span class="wa-ticks">✓✓</span>
                          }
                        </div>
                      </div>
                    </div>
                  } @else if (m.stickerId && getSticker(m.stickerId)) {
                    @let st = getSticker(m.stickerId)!;
                    <div class="wa-row" [class.mine]="m.senderUserId === currentUserId()">
                      <div class="wa-sticker-bubble" [class.mine]="m.senderUserId === currentUserId()">
                        <span class="sticker-emoji" [attr.data-anim]="st.anim">{{ st.emoji }}</span>
                        <span class="sticker-label">{{ st.label }}</span>
                        <div class="wa-meta">
                          <span>{{ m.createdAt | date: 'shortTime' }}</span>
                          @if (m.senderUserId === currentUserId()) {
                            <span class="wa-ticks">✓✓</span>
                          }
                        </div>
                      </div>
                    </div>
                  } @else {
                    <div class="wa-row" [class.mine]="m.senderUserId === currentUserId()">
                      <div class="wa-bubble" [class.mine]="m.senderUserId === currentUserId()">
                        @if (m.senderUserId !== currentUserId()) {
                          <div class="wa-sender">{{ m.senderName }}</div>
                        }
                        <p class="wa-text">{{ m.body }}</p>
                        <div class="wa-meta">
                          @if (m.wasMasked) {
                            <span class="masked-tag">Masked</span>
                          }
                          <span>{{ m.createdAt | date: 'shortTime' }}</span>
                          @if (m.senderUserId === currentUserId()) {
                            <span class="wa-ticks">✓✓</span>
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

              <form [formGroup]="chatForm" (ngSubmit)="sendMessage()" class="wa-composer">
                <button
                  type="button"
                  class="wa-emoji-btn"
                  title="Stickers & GIF reactions"
                  (click)="stickerPickerOpen.set(!stickerPickerOpen())"
                >
                  😊
                </button>
                <input
                  formControlName="body"
                  class="wa-input"
                  [placeholder]="
                    active.admissionStatus === 'CONFIRMED'
                      ? 'Message'
                      : 'Message (contacts masked until confirmed)'
                  "
                />
                <button
                  type="submit"
                  class="wa-send-btn"
                  aria-label="Send message"
                  [disabled]="chatForm.invalid || sending()"
                >
                  {{ sending() ? '…' : '➤' }}
                </button>
              </form>
            }
          </div>
        </div>
      }
    </section>
  `,
  styles: `
    .page { padding: 16px 0 36px; display: grid; gap: 12px; }
    .wa-shell { display: grid; grid-template-columns: 330px 1fr; padding: 0; overflow: hidden; height: min(78vh, 660px); border-radius: 14px; }
    .wa-sidebar { border-right: 1px solid var(--line); background: var(--white); display: flex; flex-direction: column; min-height: 0; }
    .wa-sidebar-head { padding: 14px 16px; border-bottom: 1px solid var(--line); background: #f0f2f5; }
    .wa-title-row { display: flex; align-items: center; justify-content: space-between; }
    .wa-title-row h1 { font-size: 20px; margin: 0; color: #111b21; }
    .wa-sub { margin: 2px 0 0; font-size: 12px; color: #667781; }
    .wa-count { background: #00a884; color: #ffffff; font-size: 11px; font-weight: 800; padding: 2px 8px; border-radius: 20px; }
    .wa-thread-list { flex: 1; overflow-y: auto; }
    .wa-thread-item { width: 100%; text-align: left; border: 0; border-bottom: 1px solid #f0f2f5; background: var(--white); padding: 12px 14px; display: flex; gap: 12px; align-items: center; cursor: pointer; transition: background 0.12s ease; }
    .wa-thread-item:hover { background: #f5f6f6; }
    .wa-thread-item.active { background: #f0f2f5; }
    .wa-avatar { width: 46px; height: 46px; border-radius: 50%; background: #d9fdd3; color: #075e54; display: grid; place-items: center; font-weight: 800; font-size: 15px; flex-shrink: 0; }
    .wa-avatar-sm { width: 38px; height: 38px; font-size: 13px; background: rgba(255, 255, 255, 0.2); color: #ffffff; }
    .wa-thread-body { flex: 1; min-width: 0; display: grid; gap: 4px; }
    .wa-thread-top, .wa-thread-bottom { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .wa-thread-top strong { font-size: 15px; color: #111b21; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .wa-thread-sub { font-size: 12px; color: #667781; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .wa-thread-fee { font-size: 12px; font-weight: 700; color: #075e54; flex-shrink: 0; }
    .wa-status { font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 20px; background: #fef3c7; color: #92400e; flex-shrink: 0; }
    .wa-status.confirmed { background: #d1fae5; color: #065f46; }
    .wa-chat-pane { display: flex; flex-direction: column; min-height: 0; background-color: #efeae2; background-image: radial-gradient(rgba(17, 27, 33, 0.06) 1px, transparent 1px); background-size: 18px 18px; }
    .wa-pane-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 10px 14px; background: #075e54; color: #ffffff; flex-shrink: 0; }
    .wa-pane-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .wa-back-btn { display: none; border: 0; background: transparent; color: #ffffff; font-size: 20px; font-weight: 700; padding: 4px 6px; cursor: pointer; line-height: 1; }
    .wa-partner-meta { min-width: 0; }
    .wa-partner-meta h2 { font-size: 15px; margin: 0; color: #ffffff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .wa-partner-sub { margin: 1px 0 0; font-size: 11px; color: rgba(255, 255, 255, 0.85); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .wa-pane-right { flex-shrink: 0; }
    .wa-confirm-btn { border: 0; background: #25d366; color: #052e16; font-size: 12px; font-weight: 800; padding: 7px 12px; border-radius: 20px; cursor: pointer; }
    .wa-confirm-btn:disabled { opacity: 0.6; cursor: not-allowed; }
    .wa-confirmed-badge { font-size: 11px; font-weight: 800; background: rgba(255, 255, 255, 0.18); color: #ffffff; padding: 5px 10px; border-radius: 20px; }
    .wa-mask-alert { margin: 8px 14px 0; background: #fff8c5; border: 1px solid #f59e0b; color: #78350f; padding: 8px 12px; border-radius: 8px; font-size: 12px; font-weight: 600; }
    .wa-messages-scroll { flex: 1; overflow-y: auto; padding: 14px 16px; display: flex; flex-direction: column; gap: 6px; }
    .wa-safety-pill { align-self: center; background: rgba(255, 248, 197, 0.95); color: #5c4813; font-size: 11px; font-weight: 600; padding: 6px 12px; border-radius: 8px; text-align: center; max-width: 92%; box-shadow: 0 1px 1px rgba(0, 0, 0, 0.06); margin-bottom: 6px; }
    .wa-system-pill { align-self: center; background: #d1fae5; color: #065f46; font-size: 11px; font-weight: 700; padding: 5px 12px; border-radius: 8px; text-align: center; margin: 4px 0; }
    .wa-row { display: flex; justify-content: flex-start; }
    .wa-row.mine { justify-content: flex-end; }
    .wa-bubble { position: relative; max-width: min(76%, 500px); background: #ffffff; color: #111b21; border-radius: 0 10px 10px 10px; padding: 7px 10px 6px; box-shadow: 0 1px 1px rgba(11, 20, 26, 0.13); }
    .wa-bubble.mine { background: #d9fdd3; border-radius: 10px 0 10px 10px; }
    .wa-sender { font-size: 11px; font-weight: 700; color: #075e54; margin-bottom: 2px; }
    .wa-text { margin: 0; font-size: 14px; line-height: 1.4; word-break: break-word; }
    .wa-meta { display: flex; justify-content: flex-end; align-items: center; gap: 5px; margin-top: 3px; font-size: 10px; color: #667781; }
    .wa-ticks { color: #53bdeb; font-weight: 800; letter-spacing: -1px; font-size: 11px; }
    .masked-tag { background: #fee2e2; color: #b91c1c; font-weight: 800; padding: 1px 6px; border-radius: 6px; }
    .wa-sticker-bubble { background: #ffffff; border-radius: 12px; padding: 10px 14px; display: grid; justify-items: center; gap: 4px; box-shadow: 0 1px 2px rgba(11, 20, 26, 0.12); }
    .wa-sticker-bubble.mine, .wa-media-bubble.mine { background: #d9fdd3; }
    .wa-media-bubble { background: #ffffff; border-radius: 10px; padding: 5px; display: grid; gap: 4px; max-width: 240px; box-shadow: 0 1px 2px rgba(11, 20, 26, 0.12); }
    .chat-gif { width: 100%; max-height: 180px; object-fit: cover; border-radius: 8px; display: block; }
    .sticker-emoji { font-size: 40px; line-height: 1.1; display: inline-block; }
    .sticker-emoji.sm { font-size: 26px; }
    .sticker-label { font-size: 12px; font-weight: 700; color: #111b21; }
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
    .wa-composer { display: flex; gap: 8px; padding: 8px 12px; background: #f0f2f5; align-items: center; flex-shrink: 0; }
    .wa-emoji-btn { border: 0; background: transparent; font-size: 22px; width: 38px; height: 38px; border-radius: 50%; cursor: pointer; display: grid; place-items: center; flex-shrink: 0; }
    .wa-input { flex: 1; min-width: 0; border: 0; border-radius: 22px; padding: 10px 16px; background: #ffffff; color: #111b21; box-shadow: 0 1px 1px rgba(0, 0, 0, 0.05); }
    .wa-send-btn { border: 0; background: #00a884; color: #ffffff; width: 42px; height: 42px; border-radius: 50%; font-size: 16px; cursor: pointer; display: grid; place-items: center; flex-shrink: 0; }
    .wa-send-btn:disabled { opacity: 0.55; cursor: not-allowed; }
    @media (max-width: 820px) {
      .wa-shell { grid-template-columns: 1fr; height: calc(100vh - 125px); min-height: 460px; }
      .wa-sidebar { border-right: 0; }
      .wa-chat-pane { display: none; }
      .wa-shell.mobile-chat-open .wa-sidebar { display: none; }
      .wa-shell.mobile-chat-open .wa-chat-pane { display: flex; height: 100%; }
      .wa-back-btn { display: inline-flex; }
      .wa-bubble { max-width: 86%; }
      .gif-grid, .sticker-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    }
    @media (max-width: 520px) {
      .gif-grid, .sticker-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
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
  readonly mobileShowChat = signal(false);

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
          if (requestedId) {
            this.mobileShowChat.set(true);
          }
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

  openChat(id: string): void {
    this.mobileShowChat.set(true);
    this.selectEnquiry(id);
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
