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
  pendingAgreement?: {
    classLevel: string;
    subject: string;
    tutorAgreed: boolean;
    guardianAgreed: boolean;
    proposedByRole: string;
  } | null;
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
                    <button
                      type="button"
                      class="wa-extra-btn"
                      (click)="extraConfirmOpen.set(!extraConfirmOpen())"
                    >
                      + Confirm Class
                    </button>
                  } @else {
                    <button
                      type="button"
                      class="wa-confirm-btn"
                      [disabled]="confirming() || agreeing()"
                      (click)="openAgreementPrompt(active.classLevel, active.subject, false)"
                    >
                      {{ confirming() || agreeing() ? 'Confirming...' : 'Confirm Admission' }}
                    </button>
                  }
                </div>
              </div>

              @if (active.pendingAgreement; as pa) {
                @let iAgreed = isTutor() ? pa.tutorAgreed : pa.guardianAgreed;
                <div class="wa-ai-intent-bar">
                  <div class="ai-intent-text">
                    <span class="ai-intent-pill">🤝 Mutual Agreement</span>
                    @if (iAgreed) {
                      <span>
                        You agreed to create <strong>{{ pa.classLevel }}</strong> ({{ pa.subject }}).
                        Waiting for {{ isTutor() ? 'Guardian' : 'Tutor' }}'s agreement.
                      </span>
                    } @else {
                      <span>
                        {{ isTutor() ? 'Guardian' : 'Tutor' }} agreed to create
                        <strong>{{ pa.classLevel }}</strong> ({{ pa.subject }}). Do you agree?
                      </span>
                    }
                  </div>
                  @if (!iAgreed) {
                    <div class="ai-intent-actions">
                      <button
                        type="button"
                        class="wa-confirm-btn sm"
                        [disabled]="agreeing()"
                        (click)="openAgreementPrompt(pa.classLevel, pa.subject, true)"
                      >
                        Review &amp; Agree
                      </button>
                    </div>
                  }
                </div>
              }

              @if (detectedIntent(); as intent) {
                @if (intent.hasNewClassIntent && intent.suggestedClassLevel) {
                  <div class="wa-ai-intent-bar">
                    <div class="ai-intent-text">
                      <span class="ai-intent-pill">✨ AI Intent · {{ intent.confidence }}%</span>
                      <span>
                        Guardian wants to join
                        <strong>{{ intent.suggestedClassLevel }}</strong>
                        @if (intent.suggestedSubject) {
                          <span> ({{ intent.suggestedSubject }})</span>
                        }
                      </span>
                    </div>
                    <div class="ai-intent-actions">
                      <button
                        type="button"
                        class="wa-confirm-btn sm"
                        [disabled]="confirming() || agreeing()"
                        (click)="
                          openAgreementPrompt(
                            intent.suggestedClassLevel!,
                            intent.suggestedSubject || active.subject,
                            false
                          )
                        "
                      >
                        {{ confirming() || agreeing() ? 'Confirming...' : 'Confirm ' + intent.suggestedClassLevel }}
                      </button>
                      <button
                        type="button"
                        class="ai-dismiss-btn"
                        aria-label="Dismiss AI suggestion"
                        (click)="detectedIntent.set(null)"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                }
              }

              @if (extraConfirmOpen()) {
                <div class="wa-extra-confirm-bar">
                  <span class="muted small">Confirm another class seat in this chat:</span>
                  <select
                    class="extra-class-select"
                    [value]="extraClass()"
                    (change)="extraClass.set($any($event.target).value)"
                  >
                    @for (c of extraClassOptions; track c) {
                      <option [value]="c">{{ c }}</option>
                    }
                  </select>
                  <button
                    type="button"
                    class="wa-confirm-btn sm"
                    [disabled]="confirming() || agreeing()"
                    (click)="openAgreementPrompt(extraClass(), active.subject, false)"
                  >
                    {{ confirming() || agreeing() ? 'Confirming...' : 'Confirm Seat' }}
                  </button>
                </div>
              }

              @if (maskNotice()) {
                <div class="wa-mask-alert">{{ maskNotice() }}</div>
              }

              <div #messagesBox class="wa-messages-scroll">
                <div class="wa-safety-pill">
                  🔒 Sharing phone numbers, emails, addresses &amp; external links is strictly prohibited — everything must be done via TutorFinder.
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
                        <p class="wa-text">
                          @for (part of getMessageParts(m.body); track $index) {
                            @if (part.blurred) {
                              <span
                                class="blur-protected"
                                title="Contact details and addresses are prohibited and blurred"
                              >{{ part.text }}</span>
                            } @else {
                              <span>{{ part.text }}</span>
                            }
                          }
                        </p>
                        <div class="wa-meta">
                          @if (m.wasMasked || hasBlurredPart(m.body)) {
                            <span class="masked-tag">Protected · Masked</span>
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
                  placeholder="Message via TutorFinder (numbers, addresses & contacts are masked)"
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

      @if (agreementModal(); as modal) {
        <div
          class="agree-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="agree-dialog-title"
          (click)="dismissAgreementModal()"
        >
          <div class="agree-card" (click)="$event.stopPropagation()">
            <span class="ai-intent-pill">🤝 Mutual Batch Agreement</span>
            <h3 id="agree-dialog-title">
              {{
                modal.otherPartyAgreed
                  ? 'Agree to Create ' + modal.classLevel + ' Batch?'
                  : 'Create & Confirm ' + modal.classLevel + ' Batch?'
              }}
            </h3>
            <p class="muted small">
              @if (modal.otherPartyAgreed) {
                The {{ isTutor() ? 'Guardian' : 'Tutor' }} agreed to create &amp; confirm
                <strong>{{ modal.classLevel }} ({{ modal.subject }})</strong>. Do you agree to
                create this batch and reserve Seat S1?
              } @else {
                Do you agree to create &amp; confirm a batch for
                <strong>{{ modal.classLevel }} ({{ modal.subject }})</strong>? Once both you and
                the {{ isTutor() ? 'Guardian' : 'Tutor' }} agree, the class batch &amp; Seat S1
                will be created automatically.
              }
            </p>
            <div class="agree-actions">
              <button
                type="button"
                class="btn btn-outline"
                [disabled]="agreeing()"
                (click)="modal.otherPartyAgreed ? submitAgreement(false) : dismissAgreementModal()"
              >
                {{ modal.otherPartyAgreed ? 'Decline' : 'Not Yet' }}
              </button>
              <button
                type="button"
                class="wa-confirm-btn"
                [disabled]="agreeing()"
                (click)="submitAgreement(true)"
              >
                {{
                  agreeing()
                    ? 'Saving...'
                    : modal.otherPartyAgreed
                      ? 'Yes, I Agree & Create Batch'
                      : 'Yes, I Agree'
                }}
              </button>
            </div>
          </div>
        </div>
      }
    </section>
  `,
  styles: `
    .page { padding-top: 16px; padding-bottom: 36px; display: grid; gap: 12px; }
    .wa-shell { display: grid; grid-template-columns: 330px minmax(0, 1fr); width: 100%; max-width: 100%; padding: 0; overflow: hidden; height: min(78vh, 660px); border-radius: 16px; border: 1px solid var(--line); box-shadow: 0 8px 28px rgba(17, 24, 39, 0.06); }
    .wa-sidebar { border-right: 1px solid var(--line); background: var(--white); display: flex; flex-direction: column; min-height: 0; min-width: 0; }
    .wa-sidebar-head { padding: 16px; border-bottom: 1px solid var(--line); background: #faf9f6; }
    .wa-title-row { display: flex; align-items: center; justify-content: space-between; }
    .wa-title-row h1 { font-size: 19px; margin: 0; color: var(--ink); }
    .wa-sub { margin: 2px 0 0; font-size: 12px; color: var(--muted); }
    .wa-count { background: var(--purple); color: #ffffff; font-size: 11px; font-weight: 800; padding: 2px 9px; border-radius: 20px; }
    .wa-thread-list { flex: 1; overflow-y: auto; }
    .wa-thread-item { width: 100%; text-align: left; border: 0; border-left: 3px solid transparent; border-bottom: 1px solid #f1f2f6; background: var(--white); padding: 12px 14px; display: flex; gap: 12px; align-items: center; cursor: pointer; transition: background 0.12s ease, border-color 0.12s ease; }
    .wa-thread-item:hover { background: #f8f9fc; }
    .wa-thread-item.active { background: var(--purple-soft); border-left-color: var(--purple); }
    .wa-avatar { width: 44px; height: 44px; border-radius: 14px; background: var(--purple-soft); color: var(--purple); display: grid; place-items: center; font-weight: 800; font-size: 14px; flex-shrink: 0; border: 1px solid #dbe4ff; }
    .wa-avatar-sm { width: 38px; height: 38px; border-radius: 12px; font-size: 13px; }
    .wa-thread-body { flex: 1; min-width: 0; display: grid; gap: 4px; }
    .wa-thread-top, .wa-thread-bottom { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .wa-thread-top strong { font-size: 14px; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .wa-thread-sub { font-size: 12px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .wa-thread-fee { font-size: 12px; font-weight: 700; color: var(--purple); flex-shrink: 0; }
    .wa-status { font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 20px; background: #fef3c7; color: #92400e; flex-shrink: 0; }
    .wa-status.confirmed { background: var(--green-soft); color: var(--green); }
    .wa-chat-pane { display: flex; flex-direction: column; min-height: 0; min-width: 0; width: 100%; background-color: #f6f5f0; background-image: radial-gradient(rgba(30, 58, 138, 0.055) 1px, transparent 1px); background-size: 20px 20px; }
    .wa-pane-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 10px 12px; background: var(--white); border-bottom: 1px solid var(--line); color: var(--ink); flex-shrink: 0; min-width: 0; }
    .wa-pane-left { display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; overflow: hidden; }
    .wa-back-btn { display: none; border: 1px solid var(--line); background: var(--bg); color: var(--ink); border-radius: 10px; font-size: 16px; font-weight: 700; width: 34px; height: 34px; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
    .wa-partner-meta { flex: 1; min-width: 0; overflow: hidden; }
    .wa-partner-meta h2 { font-size: 15px; margin: 0; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .wa-partner-sub { margin: 1px 0 0; font-size: 11px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .wa-pane-right { flex-shrink: 0; }
    .wa-confirm-btn { border: 0; background: var(--purple); color: #ffffff; font-size: 12px; font-weight: 700; padding: 8px 13px; border-radius: 10px; cursor: pointer; }
    .wa-confirm-btn:disabled { opacity: 0.6; cursor: not-allowed; }
    .wa-confirmed-badge { font-size: 11px; font-weight: 800; background: var(--green-soft); color: var(--green); border: 1px solid #a7f3d0; padding: 5px 10px; border-radius: 20px; }
    .wa-extra-btn { border: 1px solid var(--line); background: var(--white); color: var(--purple); font-size: 11px; font-weight: 700; padding: 5px 10px; border-radius: 20px; cursor: pointer; }
    .wa-extra-btn:hover { background: var(--purple-soft); border-color: var(--purple); }
    .wa-ai-intent-bar { margin: 8px 14px 0; background: linear-gradient(90deg, #eef2ff, #f5f3ff); border: 1px solid #c7d2fe; border-radius: 12px; padding: 8px 12px; display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
    .ai-intent-text { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12px; color: #1e1b4b; }
    .ai-intent-pill { background: var(--purple); color: #ffffff; font-size: 10px; font-weight: 800; padding: 2px 8px; border-radius: 999px; }
    .ai-intent-actions { display: flex; align-items: center; gap: 6px; }
    .wa-confirm-btn.sm { padding: 5px 11px; font-size: 11px; }
    .ai-dismiss-btn { border: 0; background: transparent; color: var(--muted); font-weight: 700; cursor: pointer; padding: 4px 6px; }
    .wa-extra-confirm-bar { margin: 8px 14px 0; background: var(--bg); border: 1px solid var(--line); border-radius: 10px; padding: 8px 12px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .extra-class-select { border: 1px solid var(--line); border-radius: 8px; padding: 5px 8px; background: var(--white); color: var(--ink); font-size: 12px; }
    .agree-backdrop { position: fixed; inset: 0; z-index: 1200; background: rgba(15, 23, 42, 0.5); backdrop-filter: blur(2px); display: grid; place-items: center; padding: 16px; }
    .agree-card { width: 100%; max-width: 430px; background: var(--white); border-radius: 16px; padding: 20px; box-shadow: 0 20px 44px rgba(15, 23, 42, 0.22); display: grid; gap: 12px; border: 1px solid var(--line); justify-items: start; }
    .agree-card h3 { margin: 0; font-size: 18px; }
    .agree-actions { display: flex; justify-content: flex-end; gap: 10px; width: 100%; margin-top: 4px; }
    .wa-mask-alert { margin: 8px 14px 0; background: #fffbeb; border: 1px solid #fcd34d; color: #78350f; padding: 8px 12px; border-radius: 10px; font-size: 12px; font-weight: 600; }
    .wa-messages-scroll { flex: 1; overflow-y: auto; padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; }
    .wa-safety-pill { align-self: center; background: rgba(255, 255, 255, 0.92); border: 1px solid var(--line); color: var(--muted); font-size: 11px; font-weight: 600; padding: 6px 12px; border-radius: 999px; text-align: center; max-width: 92%; margin-bottom: 4px; }
    .wa-system-pill { align-self: center; background: var(--green-soft); border: 1px solid #a7f3d0; color: #065f46; font-size: 11px; font-weight: 700; padding: 6px 14px; border-radius: 10px; text-align: center; margin: 4px 0; max-width: 90%; }
    .wa-row { display: flex; justify-content: flex-start; }
    .wa-row.mine { justify-content: flex-end; }
    .wa-bubble { position: relative; max-width: min(76%, 500px); background: var(--white); color: var(--ink); border: 1px solid var(--line); border-radius: 16px 16px 16px 4px; padding: 9px 13px 7px; box-shadow: 0 1px 3px rgba(17, 24, 39, 0.04); }
    .wa-bubble.mine { background: var(--purple); border-color: var(--purple); color: #ffffff; border-radius: 16px 16px 4px 16px; }
    .wa-sender { font-size: 11px; font-weight: 700; color: var(--purple); margin-bottom: 2px; }
    .wa-text { margin: 0; font-size: 14px; line-height: 1.45; word-break: break-word; }
    .wa-meta { display: flex; justify-content: flex-end; align-items: center; gap: 5px; margin-top: 4px; font-size: 10px; color: var(--muted); }
    .wa-bubble.mine .wa-meta { color: rgba(255, 255, 255, 0.78); }
    .wa-ticks { color: #93c5fd; font-weight: 800; letter-spacing: -1px; font-size: 11px; }
    .masked-tag { background: #fee2e2; color: #b91c1c; font-weight: 800; padding: 1px 6px; border-radius: 6px; }
    .blur-protected {
      display: inline-block;
      filter: blur(5px);
      -webkit-filter: blur(5px);
      user-select: none;
      -webkit-user-select: none;
      pointer-events: none;
      background: rgba(239, 68, 68, 0.18);
      border-radius: 6px;
      padding: 0 6px;
      margin: 0 2px;
    }
    .wa-sticker-bubble { background: var(--white); border: 1px solid var(--line); border-radius: 16px; padding: 10px 14px; display: grid; justify-items: center; gap: 4px; box-shadow: 0 2px 6px rgba(17, 24, 39, 0.05); }
    .wa-sticker-bubble.mine, .wa-media-bubble.mine { background: var(--purple-soft); border-color: #c7d2fe; }
    .wa-media-bubble { background: var(--white); border: 1px solid var(--line); border-radius: 14px; padding: 6px; display: grid; gap: 4px; max-width: 240px; box-shadow: 0 2px 6px rgba(17, 24, 39, 0.05); }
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
    .wa-composer { display: flex; gap: 8px; padding: 10px 12px; background: var(--white); border-top: 1px solid var(--line); align-items: center; flex-shrink: 0; }
    .wa-emoji-btn { border: 1px solid var(--line); background: var(--bg); font-size: 19px; width: 38px; height: 38px; border-radius: 50%; cursor: pointer; display: grid; place-items: center; flex-shrink: 0; }
    .wa-input { flex: 1; min-width: 0; border: 1px solid var(--line); border-radius: 22px; padding: 9px 16px; background: var(--bg); color: var(--ink); }
    .wa-send-btn { border: 0; background: var(--purple); color: #ffffff; width: 40px; height: 40px; border-radius: 50%; font-size: 15px; cursor: pointer; display: grid; place-items: center; flex-shrink: 0; }
    .wa-send-btn:disabled { opacity: 0.55; cursor: not-allowed; }
    @media (max-width: 820px) {
      .page { padding-top: 8px; padding-bottom: 12px; }
      .wa-shell { grid-template-columns: minmax(0, 1fr); height: calc(100vh - 96px); height: calc(100dvh - 96px); min-height: 420px; border-radius: 12px; }
      .wa-sidebar { border-right: 0; }
      .wa-chat-pane { display: none; }
      .wa-shell.mobile-chat-open .wa-sidebar { display: none; }
      .wa-shell.mobile-chat-open .wa-chat-pane { display: flex; height: 100%; }
      .wa-back-btn { display: inline-flex; }
      .wa-messages-scroll { padding: 10px 10px; }
      .wa-bubble { max-width: 84%; }
      .wa-system-pill, .wa-safety-pill { max-width: 96%; font-size: 11px; }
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
  readonly detectedIntent = signal<{
    hasNewClassIntent: boolean;
    suggestedClassLevel: string | null;
    suggestedSubject: string | null;
    confidence: number;
    reason: string;
  } | null>(null);
  readonly extraConfirmOpen = signal(false);
  readonly extraClass = signal('Class 12');
  readonly agreeing = signal(false);
  readonly dismissedAgreementKey = signal('');
  readonly agreementModal = signal<{
    classLevel: string;
    subject: string;
    otherPartyAgreed: boolean;
  } | null>(null);
  readonly extraClassOptions = [
    'Nursery',
    'LKG',
    'UKG',
    'Class 1',
    'Class 2',
    'Class 3',
    'Class 4',
    'Class 5',
    'Class 6',
    'Class 7',
    'Class 8',
    'Class 9',
    'Class 10',
    'Class 11',
    'Class 12',
    'JEE',
    'NEET',
  ];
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
    this.detectedIntent.set(null);
    this.extraConfirmOpen.set(false);
    this.loadThread(id, true);
  }

  private loadThread(id: string, updateActive: boolean): void {
    this.api
      .get<{
        enquiry: EnquiryRecordApi;
        messages: EnquiryMessageApi[];
        detectedIntent?: {
          hasNewClassIntent: boolean;
          suggestedClassLevel: string | null;
          suggestedSubject: string | null;
          confidence: number;
          reason: string;
        } | null;
      }>(`/enquiries/${id}/messages`)
      .subscribe({
        next: (res) => {
          if (updateActive || this.activeEnquiry()?._id === res.enquiry._id) {
            const prevCount = this.messages().length;
            this.activeEnquiry.set(res.enquiry);
            this.messages.set(res.messages);
            this.detectedIntent.set(res.detectedIntent ?? null);
            this.enquiries.update((list) =>
              list.map((item) => (item._id === res.enquiry._id ? res.enquiry : item)),
            );
            const pa = res.enquiry.pendingAgreement;
            if (pa) {
              const iAgreed = this.isTutor() ? pa.tutorAgreed : pa.guardianAgreed;
              const key = `${res.enquiry._id}:${pa.classLevel}:${pa.tutorAgreed}:${pa.guardianAgreed}`;
              if (!iAgreed && !this.agreementModal() && this.dismissedAgreementKey() !== key) {
                this.agreementModal.set({
                  classLevel: pa.classLevel,
                  subject: pa.subject,
                  otherPartyAgreed: true,
                });
              }
            }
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
        detectedIntent?: {
          hasNewClassIntent: boolean;
          suggestedClassLevel: string | null;
          suggestedSubject: string | null;
          confidence: number;
          reason: string;
          hasPositiveAgreement?: boolean;
          agreementTargetClass?: string | null;
          agreementTargetSubject?: string | null;
        } | null;
      }>(`/enquiries/${active._id}/messages`, { body })
      .subscribe({
        next: (res) => {
          this.sending.set(false);
          this.chatForm.reset({ body: '' });
          this.messages.update((list) => [...list, res.message]);
          if (res.detectedIntent !== undefined) {
            this.detectedIntent.set(res.detectedIntent);
            if (
              res.detectedIntent?.hasPositiveAgreement &&
              res.detectedIntent.agreementTargetClass
            ) {
              const pa = active.pendingAgreement;
              const otherAgreed = Boolean(
                pa &&
                  pa.classLevel.toLowerCase() ===
                    res.detectedIntent.agreementTargetClass.toLowerCase() &&
                  (this.isTutor() ? pa.guardianAgreed : pa.tutorAgreed),
              );
              this.agreementModal.set({
                classLevel: res.detectedIntent.agreementTargetClass,
                subject: res.detectedIntent.agreementTargetSubject || active.subject,
                otherPartyAgreed: otherAgreed,
              });
            }
          }
          this.scrollToBottom();
          if (res.wasMasked && res.notice) {
            this.maskNotice.set(res.notice);
          }
        },
        error: () => this.sending.set(false),
      });
  }

  openAgreementPrompt(
    classLevel: string,
    subject: string,
    otherPartyAgreed: boolean,
  ): void {
    this.agreementModal.set({ classLevel, subject, otherPartyAgreed });
  }

  dismissAgreementModal(): void {
    const active = this.activeEnquiry();
    const pa = active?.pendingAgreement;
    if (active && pa) {
      this.dismissedAgreementKey.set(
        `${active._id}:${pa.classLevel}:${pa.tutorAgreed}:${pa.guardianAgreed}`,
      );
    }
    this.agreementModal.set(null);
  }

  submitAgreement(agree: boolean): void {
    const active = this.activeEnquiry();
    const modal = this.agreementModal();
    if (!active || !modal || this.agreeing()) return;
    this.agreeing.set(true);
    this.api
      .post<{ enquiry: EnquiryRecordApi; finalized: boolean }>(
        `/enquiries/${active._id}/agree-batch`,
        {
          classLevel: modal.classLevel,
          subject: modal.subject,
          agree,
        },
      )
      .subscribe({
        next: () => {
          this.agreeing.set(false);
          this.agreementModal.set(null);
          this.extraConfirmOpen.set(false);
          this.detectedIntent.set(null);
          this.loadThread(active._id, true);
        },
        error: () => this.agreeing.set(false),
      });
  }

  confirmAdmission(id: string, classLevel?: string, subject?: string): void {
    if (this.confirming()) return;
    this.confirming.set(true);
    this.api
      .patch<EnquiryRecordApi>(`/enquiries/${id}/confirm-admission`, {
        classLevel,
        subject,
      })
      .subscribe({
        next: () => {
          this.confirming.set(false);
          this.maskNotice.set('');
          this.extraConfirmOpen.set(false);
          this.detectedIntent.set(null);
          this.loadThread(id, true);
        },
        error: () => this.confirming.set(false),
      });
  }

  getMessageParts(body: string): { text: string; blurred: boolean }[] {
    if (!body) return [];
    const pattern =
      /(\[protected — use TutorFinder platform\]|\[hidden until admission confirmed\]|[a-zA-Z0-9._%+-]+\s*(?:@|\[at\]|\(at\))\s*[a-zA-Z0-9.-]+\s*(?:\.|\[dot\]|\(dot\))\s*[a-zA-Z]{2,}|(?:https?:\/\/\S+|www\.\S+|(?:wa\.me|t\.me|instagram\.com|facebook\.com|linkedin\.com)\/\S+|(?:^|\s)@[a-zA-Z0-9_.]{3,30})|\b(?:address|addr|house\s*no\.?|flat\s*no\.?|apt\.?|apartment|plot\s*no\.?|door\s*no\.?|room\s*no\.?)\s*[:\-]?\s*[^\n.!?]{3,60}|\b(?:house|flat|plot|door|room|h\.?\s*no\.?|sector|block|phase|lane|gali|street|st\.?|road|rd\.?|marg|nagar|colony|enclave|vihar|puram|chowk|bazaar|society|apartments?|residency|villa)\b(?:\s*#?\s*[a-z0-9\-\/]+){1,4}|(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?){1,3}\d{3,5}[\s.-]?\d{3,5}|\b[1-9]\d{5}\b)/gi;

    const parts: { text: string; blurred: boolean }[] = [];
    let lastIndex = 0;
    for (const match of body.matchAll(pattern)) {
      const idx = match.index ?? 0;
      const token = match[0];
      // Preserve short numbers like fees (4000), class (12), or years (2026) unless 6-digit pincode or 8+ digits
      const digitsOnly = token.replace(/\D/g, '');
      const isShortNumberOnly =
        /^[+\d\s().-]+$/.test(token) &&
        digitsOnly.length < 8 &&
        !/^\s*[1-9]\d{5}\s*$/.test(token);
      if (isShortNumberOnly) continue;

      if (idx > lastIndex) {
        parts.push({ text: body.slice(lastIndex, idx), blurred: false });
      }
      parts.push({ text: token, blurred: true });
      lastIndex = idx + token.length;
    }
    if (lastIndex < body.length) {
      parts.push({ text: body.slice(lastIndex), blurred: false });
    }
    return parts.length ? parts : [{ text: body, blurred: false }];
  }

  hasBlurredPart(body: string): boolean {
    return this.getMessageParts(body).some((p) => p.blurred);
  }
}
