import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  BatchGenderMode,
  BatchSize,
  TeachingArrangement,
  TutorCommitment,
  TutorOccupation,
  UserRole,
} from '@tutorfinder/contracts';
import { ApiService } from '../../core/services/api.service';
import { AuthStore } from '../../core/services/auth.store';
import { CommunityStore } from '../../core/services/community.store';
import { GeocodingService } from '../../core/services/geocoding.service';
import { NotificationsStore } from '../../core/services/notifications.store';
import {
  TuitionSlotView,
  TutorBatchView,
  TutorCard,
  TutorCatalogService,
  TutorReviewView,
} from '../../core/services/tutor-catalog.service';
import { NearbyTutorsMapComponent } from '../../shared/components/nearby-tutors-map.component';
import { StateBannerComponent } from '../../shared/components/state-banner.component';

interface PublicTutorApiResponse {
  id: string;
  userId?: string;
  displayName: string;
  profilePhotoUrl?: string;
  bio: string;
  schooling?: string;
  qualifications: string[];
  yearsExperience: number;
  commitment?: string;
  partTimeOccupation?: string | null;
  customJobTitle?: string;
  subjects: string[];
  classes: string[];
  boards: string[];
  languages: string[];
  arrangements: TeachingArrangement[];
  batchSizes?: BatchSize[];
  batchGenderMode?: string;
  availableTimeSlots?: string[];
  fees: { amount: number; billingUnit: 'HOURLY' | 'MONTHLY' | 'PER_SESSION' }[];
  batches?: TutorBatchView[];
  areaLabel: string;
  approxCoordinates: { lat: number; lng: number };
  serviceRadiusKm: number;
  availableDays: string[];
  ratingAverage: number | null;
  ratingCount: number;
  isAcceptingStudents?: boolean;
  contactPhone?: string;
  contactPhoneUnlocked?: boolean;
  reviews?: TutorReviewView[];
  tuitionSlots?: TuitionSlotView[];
}

interface TutorMetricsApiResponse {
  isAcceptingStudents: boolean;
  pendingEnquiries: number;
  confirmedStudents: number;
  totalSeats: number;
  filledSeats: number;
  estimatedMonthlyTotal: number;
  batchesRoster: {
    batchId: string;
    batchName: string;
    carryoverCount: number;
    newSeatsToAdd: number;
    waitlistCount: number;
    bookedSeats: {
      seatNumber: number;
      parentUserId: string;
      studentName: string;
      bookedAt: string;
    }[];
  }[];
}

@Component({
  selector: 'tf-tutor-profile',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, StateBannerComponent, NearbyTutorsMapComponent, DatePipe],
  template: `
    <section class="wrap page">
      @if (loading() && !tutor()) {
        <tf-state-banner
          kind="loading"
          title="Loading tutor profile..."
          message="Fetching saved details from the database."
        />
      } @else if (!tutor()) {
        <tf-state-banner
          kind="error"
          title="Tutor not found"
          message="This profile may be paused, unverified, or removed."
        />
        <p><a routerLink="/find-tutors" class="btn btn-outline">Back to Find Tutors</a></p>
      } @else {
        @let t = tutor()!;
        <div class="profile-grid">
          <div class="main-col">
            <article class="card hero-card">
              <div class="hero-row">
                @if (!isPeerTutorView() && t.profilePhotoUrl) {
                  <img [src]="t.profilePhotoUrl" [alt]="t.displayName" class="bigavatar bigavatar-img" />
                } @else {
                  <div class="bigavatar">{{ t.initials }}</div>
                }
                <div class="hero-meta">
                  <div class="name-line">
                    <h1>{{ t.displayName }}</h1>
                    <span class="pill">Verified Tutor</span>
                  </div>
                  @if (!isPeerTutorView()) {
                    <p class="headline">{{ workSummary(t) }}</p>
                    <p class="muted loc-line">
                      {{ cleanAreaLabel(t.areaLabel) }}
                      @if (t.distanceKm > 0) {
                        <span>· {{ t.distanceKm }} km away</span>
                      }
                    </p>
                  } @else {
                    <p class="headline">{{ t.subjects.join(', ') }} Tutor</p>
                    <p class="muted loc-line">
                      Nearby area · Personal details hidden for peer tutors
                    </p>
                  }
                  @if (!isOwnProfile() && !isPeerTutorView()) {
                    <p class="muted loc-line">
                      @if (t.contactPhoneUnlocked && t.contactPhone) {
                        <a [href]="'tel:' + t.contactPhone" class="phone-link">
                          {{ t.contactPhone }} · Unlocked
                        </a>
                      } @else {
                        <span>
                          {{ t.contactPhone || '+91 •••••• ••••' }} (unlocks after confirmation or seat booking)
                        </span>
                      }
                    </p>
                  }
                  <div class="share-actions">
                    <a
                      [routerLink]="auth.isAuthenticated() ? ['/messages'] : ['/login']"
                      class="btn btn-outline share-btn"
                      title="Open Chat"
                    >
                      Chat
                      @if (notifications.unreadChatCount() > 0) {
                        <span class="chat-pill-count">{{ notifications.unreadChatCount() }}</span>
                      }
                    </a>
                    @if (!isOwnProfile() && !isPeerTutorView()) {
                      <button type="button" class="btn btn-outline share-btn" (click)="copyProfileLink(t)">
                        {{ linkCopied() ? 'Link Copied' : 'Copy Profile Link' }}
                      </button>
                      <a
                        [href]="whatsappShareUrl(t)"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="btn btn-outline share-btn"
                      >
                        Share via WhatsApp
                      </a>
                      @if (joinedGuardianCommunities().length > 0) {
                        <button
                          type="button"
                          class="btn btn-outline share-btn"
                          (click)="toggleShareBox(t)"
                        >
                          Share to Community
                        </button>
                      }
                    }
                  </div>
                  @if (shareBoxOpen() && joinedGuardianCommunities().length > 0) {
                    <div class="share-direct-box">
                      <select
                        class="field share-select"
                        [value]="selectedCommunityId()"
                        (change)="selectedCommunityId.set($any($event.target).value)"
                      >
                        @for (c of joinedGuardianCommunities(); track c.id) {
                          <option [value]="c.id">{{ c.name }}</option>
                        }
                      </select>
                      <textarea
                        rows="2"
                        class="field share-note-input"
                        [value]="shareNote()"
                        (input)="shareNote.set($any($event.target).value)"
                        placeholder="Add a short note for parents (e.g. Explains concepts clearly, good for Class 10 Maths)..."
                      ></textarea>
                      <button
                        type="button"
                        class="btn btn-primary share-btn"
                        (click)="shareDirectlyToCommunity(t)"
                      >
                        Post Referral
                      </button>
                    </div>
                  }
                  @if (sharedCommunityName()) {
                    <p class="share-done">
                      Shared to <strong>{{ sharedCommunityName() }}</strong> ·
                      <a [routerLink]="['/community', lastSharedCommunityId()]">Open Community</a>
                    </p>
                  }
                </div>
              </div>

              <div class="stat-grid">
                <div class="stat-box">
                  <span class="stat-label">Experience</span>
                  <strong>{{ t.yearsExperience }} {{ t.yearsExperience === 1 ? 'year' : 'years' }}</strong>
                </div>
                <div class="stat-box">
                  <span class="stat-label">Service radius</span>
                  <strong>Within {{ t.serviceRadiusKm }} km</strong>
                </div>
                <div class="stat-box">
                  <span class="stat-label">Starting fee</span>
                  <strong>₹{{ t.startingFee }} / {{ formatUnit(t.billingUnit) }}</strong>
                </div>
                <div class="stat-box">
                  <span class="stat-label">Rating</span>
                  <strong>
                    {{ t.ratingAverage ? t.ratingAverage + ' ★ (' + t.ratingCount + ')' : 'New Tutor' }}
                  </strong>
                </div>
              </div>

              <div class="notice">
                <strong>Verification disclosure:</strong> Identity and qualification documents
                reviewed by TutorFinder. Does not constitute a criminal background check or
                guarantee of academic outcomes.
              </div>
            </article>

            @if (!isPeerTutorView()) {
              <article class="card section-card">
                <h2>About</h2>
                <div
                  class="body-copy"
                  [class.clamped]="!bioExpanded() && hasLongBio(t.bio)"
                  [innerHTML]="t.bio"
                ></div>
                @if (hasLongBio(t.bio)) {
                  <button
                    type="button"
                    class="see-more-btn"
                    (click)="bioExpanded.set(!bioExpanded())"
                  >
                    {{ bioExpanded() ? 'See less' : 'See more' }}
                  </button>
                }
              </article>

              <div class="detail-cards">
                <article class="card section-card">
                  <h2>Academic &amp; Background</h2>
                  <dl class="kv-list">
                    <div>
                      <dt>Qualification</dt>
                      <dd>{{ t.qualifications.length ? t.qualifications.join(', ') : 'Not specified' }}</dd>
                    </div>
                    <div>
                      <dt>Schooling / Institution</dt>
                      <dd>{{ t.schooling || 'Not specified' }}</dd>
                    </div>
                    <div>
                      <dt>Teaching commitment</dt>
                      <dd>{{ workSummary(t) }}</dd>
                    </div>
                    <div>
                      <dt>Languages</dt>
                      <dd>{{ t.languages.length ? t.languages.join(', ') : 'English' }}</dd>
                    </div>
                  </dl>
                </article>

                <article class="card section-card">
                  <h2>Teaching &amp; Batch Preferences</h2>
                  <dl class="kv-list">
                    <div>
                      <dt>Teaching mode</dt>
                      <dd>{{ formatArrangements(t.arrangements) }}</dd>
                    </div>
                    <div>
                      <dt>Batch sizes</dt>
                      <dd>{{ formatBatches(t.batchSizes) }}</dd>
                    </div>
                    <div>
                      <dt>Batch gender policy</dt>
                      <dd>{{ formatGenderMode(t.batchGenderMode) }}</dd>
                    </div>
                    <div>
                      <dt>Availability</dt>
                      <dd>{{ t.availableDays.length ? t.availableDays.join(' · ') : 'Flexible / By appointment' }}</dd>
                    </div>
                  </dl>
                </article>
              </div>
            } @else {
              <article class="card section-card">
                <h2>Teaching &amp; Batch Preferences</h2>
                <dl class="kv-list">
                  <div>
                    <dt>Teaching mode</dt>
                    <dd>{{ formatArrangements(t.arrangements) }}</dd>
                  </div>
                  <div>
                    <dt>Batch sizes</dt>
                    <dd>{{ formatBatches(t.batchSizes) }}</dd>
                  </div>
                  <div>
                    <dt>Batch gender policy</dt>
                    <dd>{{ formatGenderMode(t.batchGenderMode) }}</dd>
                  </div>
                  <div>
                    <dt>Languages</dt>
                    <dd>{{ t.languages.length ? t.languages.join(', ') : 'English' }}</dd>
                  </div>
                </dl>
              </article>
            }

            <article class="card section-card">
              <h2>Subjects, Classes &amp; Boards</h2>
              <div class="taxonomy-group">
                <div>
                  <span class="tax-label">Subjects taught</span>
                  <div class="tags">
                    @for (s of t.subjects; track s) { <span class="tag">{{ s }}</span> }
                  </div>
                </div>
                <div>
                  <span class="tax-label">Classes</span>
                  <div class="tags">
                    @for (c of t.classes; track c) { <span class="chip">{{ c }}</span> }
                  </div>
                </div>
                <div>
                  <span class="tax-label">Education boards</span>
                  <div class="tags">
                    @for (b of t.boards; track b) { <span class="chip">{{ b }}</span> }
                  </div>
                </div>
              </div>
            </article>

            <article class="card section-card">
              <h2>Fee Schedule</h2>
              <div class="fee-row">
                <div>
                  <strong>Standard Tuition Fee</strong>
                  <p class="muted small">Billed {{ formatUnit(t.billingUnit) }} · Agreed fees are locked per arrangement</p>
                </div>
                <strong class="fee-amt">₹{{ t.startingFee }}</strong>
              </div>
            </article>

            @if (!isPeerTutorView()) {
              <article class="card section-card">
                <div class="sec-head-row">
                  <h2>Guardian Feedback &amp; Ratings</h2>
                  <span class="rating-summary">
                    {{ t.ratingAverage ? t.ratingAverage + ' ★ (' + t.ratingCount + ')' : 'No ratings yet' }}
                  </span>
                </div>

                @if (!isOwnProfile() && auth.isAuthenticated()) {
                  <div class="feedback-form-box">
                    <div class="star-picker" role="radiogroup" aria-label="Rate tutor from 1 to 5 stars">
                      @for (star of [1, 2, 3, 4, 5]; track star) {
                        <button
                          type="button"
                          class="star-btn"
                          [class.active]="reviewRating() >= star"
                          [attr.aria-label]="star + ' stars'"
                          (click)="reviewRating.set(star)"
                        >
                          ★
                        </button>
                      }
                      <span class="muted small">{{ reviewRating() }} / 5</span>
                    </div>
                    <textarea
                      rows="2"
                      class="field"
                      [value]="reviewComment()"
                      (input)="reviewComment.set($any($event.target).value)"
                      placeholder="Optional comment about teaching style, clarity, or punctuality..."
                    ></textarea>
                    <div class="feedback-foot">
                      <button
                        type="button"
                        class="btn btn-primary"
                        [disabled]="submittingReview()"
                        (click)="submitReview()"
                      >
                        {{ submittingReview() ? 'Submitting...' : 'Submit Feedback' }}
                      </button>
                      @if (reviewStatus()) {
                        <span class="booking-ok">{{ reviewStatus() }}</span>
                      }
                    </div>
                  </div>
                }

                @if (!t.reviews || t.reviews.length === 0) {
                  <p class="muted small">No feedback submitted yet.</p>
                } @else {
                  <div class="reviews-list">
                    @for (rev of visibleReviews(t.reviews); track rev.id) {
                      <div class="review-item">
                        <div class="review-top">
                          <strong>{{ rev.parentName }}</strong>
                          <span class="review-stars">{{ '★'.repeat(rev.rating) }}{{ '☆'.repeat(5 - rev.rating) }}</span>
                          <small class="muted">{{ rev.createdAt | date: 'mediumDate' }}</small>
                        </div>
                        @if (rev.comment) {
                          <p class="review-comment">{{ rev.comment }}</p>
                        }
                      </div>
                    }
                  </div>
                  @if (t.reviews.length > 3) {
                    <button
                      type="button"
                      class="btn btn-outline see-more-btn"
                      (click)="reviewsExpanded.set(!reviewsExpanded())"
                    >
                      {{
                        reviewsExpanded()
                          ? 'Show less'
                          : 'See more (' + (t.reviews.length - 3) + ' more)'
                      }}
                    </button>
                  }
                }
              </article>

              <article class="card section-card">
                <div class="sec-head-row">
                  <h2>Tuition Schedule Calendar</h2>
                  <div class="cal-nav">
                    <button type="button" class="btn btn-outline cal-nav-btn" (click)="shiftCalendarMonth(-1)">‹</button>
                    <strong>{{ calendarMonthLabel() }}</strong>
                    <button type="button" class="btn btn-outline cal-nav-btn" (click)="shiftCalendarMonth(1)">›</button>
                  </div>
                </div>
                <p class="muted small">
                  {{
                    isOwnProfile()
                      ? 'Add real available dates & tuition time slots for guardians to book.'
                      : 'Select a highlighted date to view and book an available tuition time.'
                  }}
                </p>

                <div class="cal-weekdays">
                  @for (wd of ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']; track wd) {
                    <span>{{ wd }}</span>
                  }
                </div>
                <div class="cal-grid">
                  @for (cell of calendarCells(); track $index) {
                    @if (!cell) {
                      <span class="cal-empty"></span>
                    } @else {
                      <button
                        type="button"
                        class="cal-day"
                        [class.selected]="selectedCalendarDate() === cell.iso"
                        [class.has-open]="cell.openCount > 0"
                        [class.has-blocked]="cell.openCount === 0 && cell.blockedCount > 0"
                        [class.has-booked]="cell.openCount === 0 && cell.blockedCount === 0 && cell.bookedCount > 0"
                        (click)="selectedCalendarDate.set(cell.iso)"
                      >
                        <span>{{ cell.day }}</span>
                        <span class="cal-dots">
                          @if (cell.openCount > 0) {
                            <i class="cal-dot open"></i>
                          }
                          @if (cell.blockedCount > 0) {
                            <i class="cal-dot blocked"></i>
                          }
                          @if (cell.bookedCount > 0) {
                            <i class="cal-dot booked"></i>
                          }
                        </span>
                      </button>
                    }
                  }
                </div>

                @if (isOwnProfile()) {
                  <div class="cal-add-box">
                    <strong>Add Time Slot ({{ selectedCalendarDate() }})</strong>
                    <div class="cal-add-grid">
                      <input
                        #slotStartInput
                        type="time"
                        class="field"
                        value="17:00"
                        aria-label="Start time"
                      />
                      <input
                        #slotEndInput
                        type="time"
                        class="field"
                        value="18:00"
                        aria-label="End time"
                      />
                      <input
                        #slotTitleInput
                        type="text"
                        class="field"
                        placeholder="e.g. Class 12 Maths"
                        aria-label="Session title"
                      />
                      <button
                        type="button"
                        class="btn btn-primary"
                        [disabled]="savingSlot()"
                        (click)="addCalendarSlot(selectedCalendarDate(), slotStartInput.value, slotEndInput.value, slotTitleInput.value)"
                      >
                        {{ savingSlot() ? 'Adding...' : 'Add Slot' }}
                      </button>
                    </div>
                  </div>
                }

                <div class="cal-slots-list">
                  <strong>Schedule &amp; Reminders on {{ selectedCalendarDate() }}</strong>
                  @let autoBlocked = blockedBatchesForDate(selectedCalendarDate());
                  @for (bb of autoBlocked; track bb.batchId) {
                    <div class="cal-slot-row blocked">
                      <div>
                        <strong>{{ bb.timeLabel }}</strong>
                        <span class="muted small"> · {{ bb.batchName }}</span>
                        <span class="slot-blocked-tag">Batch Blocked</span>
                      </div>
                      <a
                        [href]="googleCalendarReminderUrl(selectedCalendarDate(), bb.batchName, bb.timeLabel)"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="btn btn-outline cal-book-btn"
                      >
                        + Reminder
                      </a>
                    </div>
                  }
                  @if (slotsForSelectedDate().length === 0 && autoBlocked.length === 0) {
                    <p class="muted small">No tuition slots or batch classes on this date.</p>
                  } @else {
                    @for (sl of slotsForSelectedDate(); track sl.slotId) {
                      <div class="cal-slot-row">
                        <div>
                          <strong>{{ sl.startTime }} – {{ sl.endTime }}</strong>
                          <span class="muted small"> · {{ sl.title }}</span>
                          @if (sl.bookedByParentId) {
                            <span class="slot-booked-tag">
                              {{ isOwnProfile() ? 'Booked by ' + (sl.bookedByName || 'Guardian') : 'Booked ✓' }}
                            </span>
                          }
                        </div>
                        @if (isOwnProfile()) {
                          <button
                            type="button"
                            class="release-btn"
                            (click)="deleteCalendarSlot(sl.slotId)"
                          >
                            Remove
                          </button>
                        } @else if (!sl.bookedByParentId) {
                          <button
                            type="button"
                            class="btn btn-primary cal-book-btn"
                            [disabled]="bookingSlotId() === sl.slotId"
                            (click)="bookCalendarSlot(sl.slotId)"
                          >
                            {{ bookingSlotId() === sl.slotId ? 'Booking...' : 'Book Time' }}
                          </button>
                        }
                      </div>
                    }
                  }
                  @if (calendarStatus()) {
                    <p class="booking-ok">{{ calendarStatus() }}</p>
                  }
                </div>
              </article>
            }
          </div>

          <aside class="side-col">
            @if (isOwnProfile()) {
              <div class="card sticky">
                <span class="owner-badge">Your Live Public Profile</span>
                <h3>Tutor Workspace &amp; Summary</h3>
                @if (metrics(); as m) {
                  <div class="metrics-mini">
                    <div class="m-box">
                      <span>Pending</span>
                      <strong>{{ m.pendingEnquiries }}</strong>
                    </div>
                    <div class="m-box">
                      <span>Confirmed</span>
                      <strong>{{ m.confirmedStudents }}</strong>
                    </div>
                    <div class="m-box">
                      <span>Seats</span>
                      <strong>{{ m.filledSeats }} / {{ m.totalSeats }}</strong>
                    </div>
                    <div class="m-box">
                      <span>Est. Monthly</span>
                      <strong>₹{{ m.estimatedMonthlyTotal }}</strong>
                    </div>
                  </div>
                }
                <div class="accepting-row">
                  <div>
                    <strong>Accepting New Students</strong>
                    <p class="muted small">
                      {{ t.isAcceptingStudents !== false ? 'Guardians can send new enquiries' : 'Paused for new enquiries' }}
                    </p>
                  </div>
                  <button
                    type="button"
                    class="btn"
                    [class.btn-primary]="t.isAcceptingStudents === false"
                    [class.btn-outline]="t.isAcceptingStudents !== false"
                    [disabled]="togglingAccepting()"
                    (click)="toggleAcceptingStudents()"
                  >
                    {{ t.isAcceptingStudents !== false ? 'Pause' : 'Resume' }}
                  </button>
                </div>
                <div class="owner-actions">
                  <a routerLink="/messages" class="btn btn-primary full">Enquiries &amp; Admission Chat</a>
                  <a routerLink="/tutor/onboarding" class="btn btn-outline full">Edit Profile Details</a>
                </div>
              </div>
            } @else if (isPeerTutorView()) {
              <div class="card sticky">
                <span class="owner-badge">Peer Privacy Mode</span>
                <h3>Limited tutor view</h3>
                <p class="muted small">
                  Personal details (profile photo, bio, schooling, occupation, batch seats, and exact
                  locality) are hidden when viewing another tutor.
                </p>
                <div class="owner-actions">
                  <a
                    [routerLink]="auth.user()?.tutorProfileId ? ['/tutor', auth.user()!.tutorProfileId!] : '/tutor/onboarding'"
                    class="btn btn-primary full"
                  >
                    Go to My Tutor Profile
                  </a>
                </div>
              </div>
            } @else {
              <div class="card sticky">
                <h3>Send an enquiry</h3>
                <p class="muted small">
                  Contact {{ t.displayName }} about schedule, trial classes, or fees. Your phone &amp;
                  address stay private until you choose to connect.
                </p>

                @if (t.isAcceptingStudents === false) {
                  <tf-state-banner
                    kind="empty"
                    title="Admissions Paused"
                    message="This tutor is currently not accepting new enquiries or bookings."
                  />
                } @else {
                @if (enquiryError()) {
                  <tf-state-banner kind="error" title="Could not send enquiry" [message]="enquiryError()" />
                }

                @if (submitted()) {
                  <tf-state-banner
                    kind="empty"
                    title="Enquiry sent!"
                    [message]="
                      maskedNotice() ||
                      'Your admission chat is now open. Personal contact details stay masked until admission is confirmed.'
                    "
                  />
                  <a
                    routerLink="/messages"
                    [queryParams]="{ enquiryId: createdEnquiryId() }"
                    class="btn btn-primary full"
                  >
                    Open Admission Chat
                  </a>
                } @else {
                  <form [formGroup]="form" (ngSubmit)="submitEnquiry()" class="enquiry-form">
                    <label>
                      <span>Subject</span>
                      <select formControlName="subject" class="field">
                        @for (s of t.subjects; track s) {
                          <option [value]="s">{{ s }}</option>
                        }
                      </select>
                    </label>
                    <label>
                      <span>Class</span>
                      <select formControlName="classLevel" class="field">
                        @for (c of t.classes; track c) {
                          <option [value]="c">{{ c }}</option>
                        }
                      </select>
                    </label>
                    <label>
                      <span>Preferred arrangement</span>
                      <select formControlName="arrangement" class="field">
                        @for (m of t.arrangements; track m) {
                          <option [value]="m">{{ m === HOME_VISIT ? 'Home visit' : 'Tutor location' }}</option>
                        }
                      </select>
                    </label>
                    <label>
                      <span>Short message</span>
                      <textarea
                        formControlName="message"
                        rows="3"
                        class="field"
                        placeholder="Share preferred schedule or learning goals..."
                      ></textarea>
                      @if (form.controls.message.touched && form.controls.message.invalid) {
                        <span class="field-err">Please write at least 2 characters.</span>
                      }
                    </label>
                    <button type="submit" class="btn btn-primary full" [disabled]="form.invalid || sendingEnquiry()">
                      {{ sendingEnquiry() ? 'Sending...' : 'Send Enquiry' }}
                    </button>
                  </form>
                }
                }
              </div>
            }

            @if (!isPeerTutorView()) {
            <article class="card section-card">
              <div class="batch-head">
                <div>
                  <h2>Batch Seat Booking</h2>
                  <p class="muted small">
                    Admission open for the first <strong>3 months</strong>. Students who book a seat must join from the tuition start date.
                  </p>
                </div>
                @if (isOwnProfile()) {
                  <button type="button" class="btn btn-outline" (click)="openAddBatch()">
                    + Add Batch
                  </button>
                }
              </div>

              @if (isOwnProfile() && showBatchEditor()) {
                <form [formGroup]="batchForm" (ngSubmit)="saveBatch()" class="batch-editor">
                  <div class="editor-title-row">
                    <strong>{{ editingBatchId() ? 'Edit Batch & Seats' : 'Add New Batch' }}</strong>
                    <button type="button" class="see-more-btn" (click)="showBatchEditor.set(false)">
                      Cancel
                    </button>
                  </div>
                  <div class="two-col">
                    <label>
                      <span>Batch name</span>
                      <input formControlName="batchName" class="field" placeholder="e.g. Mon & Thu Class 10" />
                    </label>
                    <label>
                      <span>Class level</span>
                      <select formControlName="classLevel" class="field">
                        <option value="">Any class</option>
                        @for (c of t.classes; track c) {
                          <option [value]="c">{{ c }}</option>
                        }
                      </select>
                    </label>
                  </div>
                  <div class="two-col">
                    <label>
                      <span>Days per week</span>
                      <select formControlName="daysPerWeek" class="field">
                        <option [value]="1">1 day / week</option>
                        <option [value]="2">2 days / week</option>
                        <option [value]="3">3 days / week</option>
                        <option [value]="4">4 days / week</option>
                        <option [value]="5">5 days / week</option>
                        <option [value]="6">6 days / week</option>
                      </select>
                    </label>
                    <label>
                      <span>Batch days &amp; time</span>
                      <input formControlName="scheduleDays" class="field" placeholder="e.g. Mon, Thu · 6:00 PM" />
                    </label>
                  </div>
                  <div class="two-col">
                    <label>
                      <span>Admission start date (3-mo window)</span>
                      <input type="date" formControlName="bookingStartDate" class="field" />
                    </label>
                    <label>
                      <span>Tuition start date (decided at 50% seats)</span>
                      <input type="date" formControlName="tuitionStartDate" class="field" />
                    </label>
                  </div>
                  <div class="two-col">
                    <label>
                      <span>Carryover (blocked)</span>
                      <input type="number" formControlName="carryoverCount" min="0" max="200" class="field" />
                    </label>
                    <label>
                      <span>New seats to open</span>
                      <input type="number" formControlName="newSeatsToAdd" min="0" max="200" class="field" />
                    </label>
                  </div>
                  <button type="submit" class="btn btn-primary" [disabled]="batchForm.invalid || savingBatch()">
                    {{ savingBatch() ? 'Saving batch...' : 'Save Batch & Update Seat Map' }}
                  </button>
                </form>
              }

              @if (!t.batches || t.batches.length === 0) {
                <p class="muted small">
                  {{ isOwnProfile() ? 'No batches configured yet. Click "+ Add Batch" above to open seats.' : 'This tutor has not opened batch seat booking yet — use Send Enquiry above to connect.' }}
                </p>
              } @else {
                <div class="batch-tabs">
                  @for (b of t.batches; track b.batchId) {
                    <button
                      type="button"
                      class="batch-tab"
                      [class.active]="activeBatch()?.batchId === b.batchId"
                      (click)="selectBatch(b.batchId)"
                    >
                      <div class="batch-tab-top">
                        <strong>{{ b.batchName }}</strong>
                        @if (availableSeatCount(b) === 0) {
                          <span class="batch-full-pill">FULL</span>
                        }
                      </div>
                      <span>{{ b.daysPerWeek }} days/wk · {{ b.scheduleDays }}</span>
                    </button>
                  }
                </div>

                @if (activeBatch(); as b) {
                  <div class="window-bar">
                    <span>
                      Admission: <strong>{{ b.bookingStartDate | date: 'mediumDate' }}</strong> →
                      <strong>{{ b.bookingEndDate | date: 'mediumDate' }}</strong>
                      (3 mo) · Tuition starts:
                      <strong>{{ b.tuitionStartDate ? (b.tuitionStartDate | date: 'mediumDate') : 'Decided by teacher at 50% seats' }}</strong>
                    </span>
                    <div class="window-actions">
                      <span
                        class="window-pill"
                        [class.closed]="!isBatchWindowOpen(b) || availableSeatCount(b) === 0"
                      >
                        {{
                          availableSeatCount(b) === 0
                            ? 'Batch Full'
                            : isBatchWindowOpen(b)
                              ? 'Open'
                              : 'Closed'
                        }}
                      </span>
                      @if (isOwnProfile()) {
                        <button type="button" class="edit-batch-btn" (click)="openEditBatch(b)">
                          Edit
                        </button>
                      }
                    </div>
                  </div>

                  @if (availableSeatCount(b) === 0) {
                    <div class="batch-full-banner">
                      <strong>This batch is full.</strong> All seats have been booked.
                      @if (!isOwnProfile() && t.isAcceptingStudents !== false) {
                        <div class="waitlist-row">
                          <button
                            type="button"
                            class="btn btn-outline"
                            [disabled]="joiningWaitlist() || joinedWaitlistBatchId() === b.batchId"
                            (click)="joinBatchWaitlist(b.batchId)"
                          >
                            {{
                              joinedWaitlistBatchId() === b.batchId
                                ? 'On Waitlist — You will be notified ✓'
                                : joiningWaitlist()
                                  ? 'Joining...'
                                  : 'Notify Me When Seat Opens'
                            }}
                          </button>
                        </div>
                      }
                    </div>
                  }

                  <div class="bms-stage">
                    <div class="whiteboard">WHITEBOARD · {{ b.daysPerWeek }} DAYS/WEEK</div>

                    <div class="seat-legend">
                      <span><i class="leg avail"></i> Open ({{ availableSeatCount(b) }})</span>
                      <span><i class="leg sel"></i> Selected</span>
                      <span><i class="leg block"></i> Carryover ({{ b.carryoverCount }})</span>
                      <span><i class="leg booked"></i> Booked ({{ b.bookedSeatNumbers.length }})</span>
                    </div>

                    <div class="seat-grid">
                      @for (seat of buildSeats(b); track seat.num) {
                        <button
                          type="button"
                          class="seat"
                          [class.blocked]="seat.state === 'blocked'"
                          [class.booked]="seat.state === 'booked'"
                          [class.selected]="selectedSeat() === seat.num"
                          [class.available]="seat.state === 'available'"
                          [disabled]="seat.state !== 'available' || isOwnProfile() || !isBatchWindowOpen(b) || t.isAcceptingStudents === false"
                          [title]="
                            seat.state === 'blocked'
                              ? 'Carryover student (blocked)'
                              : seat.state === 'booked'
                                ? 'Already booked'
                                : 'Seat S' + seat.num + ' — Available'
                          "
                          (click)="selectedSeat.set(seat.num)"
                        >
                          <span class="seat-num">S{{ seat.num }}</span>
                          <span class="seat-sub">
                            {{ seat.state === 'blocked' ? 'Locked' : seat.state === 'booked' ? 'Booked' : 'Open' }}
                          </span>
                        </button>
                      }
                    </div>
                  </div>

                  @if (bookingMessage()) {
                    <div class="booking-ok">{{ bookingMessage() }}</div>
                  }
                  @if (bookingError()) {
                    <div class="booking-err">{{ bookingError() }}</div>
                  }

                  @if (!isOwnProfile() && selectedSeat(); as sNum) {
                    <div class="confirm-seat-bar">
                      <div>
                        <strong>Seat S{{ sNum }}</strong>
                        <span class="muted small"> · {{ b.batchName }}</span>
                      </div>
                      <input
                        type="text"
                        class="field seat-student-input"
                        [value]="studentName()"
                        (input)="studentName.set($any($event.target).value)"
                        placeholder="Student name (optional)"
                      />
                      <button
                        type="button"
                        class="btn btn-primary full"
                        [disabled]="bookingSeat()"
                        (click)="confirmSeatBooking(b.batchId, sNum)"
                      >
                        {{ bookingSeat() ? 'Booking...' : 'Book Seat S' + sNum }}
                      </button>
                    </div>
                  }

                  @if (b.announcements?.length) {
                    <div class="batch-notices">
                      <strong>Batch Updates</strong>
                      @for (an of b.announcements!; track an.id) {
                        <div class="notice-item">
                          <p>{{ an.message }}</p>
                          <span class="muted small">{{ an.createdAt | date: 'mediumDate' }}</span>
                        </div>
                      }
                    </div>
                  }

                  @if (isOwnProfile()) {
                    <div class="tutor-batch-tools">
                      <div class="roster-box">
                        <div class="roster-head">
                          <strong>Booked Seat Roster</strong>
                          @if (b.waitlistCount) {
                            <span class="muted small">{{ b.waitlistCount }} on waitlist</span>
                          }
                        </div>
                        @if (activeBatchRoster(b.batchId); as roster) {
                          @if (roster.bookedSeats.length === 0) {
                            <p class="muted small">No online seats booked yet.</p>
                          } @else {
                            @for (s of roster.bookedSeats; track s.seatNumber) {
                              <div class="roster-row">
                                <span>
                                  <strong>S{{ s.seatNumber }}</strong> · {{ s.studentName }}
                                  <small class="muted">({{ s.bookedAt | date: 'mediumDate' }})</small>
                                </span>
                                <div class="roster-actions">
                                  <button
                                    type="button"
                                    class="promote-btn"
                                    [disabled]="promotingSeat() !== null || releasingSeat() !== null"
                                    (click)="requestPromoteSeat(b, s.seatNumber, s.studentName)"
                                  >
                                    Promote
                                  </button>
                                  <button
                                    type="button"
                                    class="release-btn"
                                    [disabled]="releasingSeat() === s.seatNumber"
                                    (click)="requestReleaseSeat(b.batchId, b.batchName, s.seatNumber, s.studentName)"
                                  >
                                    {{ releasingSeat() === s.seatNumber ? '...' : 'Release' }}
                                  </button>
                                </div>
                              </div>
                            }
                          }
                        }
                      </div>

                      <div class="carryover-poll-box">
                        <div class="poll-head">
                          <div>
                            <strong>Annual Carryover</strong>
                            <span class="poll-sub">→ {{ b.nextClassLevel || 'Next Class' }}</span>
                          </div>
                          <div class="poll-counts">
                            @if (b.carryoverPromptActive) {
                              <span class="poll-stat yes">Sent ✓</span>
                            } @else if (b.carryoverAskDate) {
                              <span class="poll-stat sched">Scheduled ✓</span>
                            }
                            <span class="poll-stat yes">Yes {{ b.carryoverYesCount ?? 0 }}</span>
                            <span class="poll-stat no">No {{ b.carryoverNoCount ?? 0 }}</span>
                          </div>
                        </div>
                        <p class="muted small">
                          @if (b.carryoverPromptActive) {
                            <span>Poll is active for enrolled guardians{{ b.carryoverAskDate ? ' (since ' + (b.carryoverAskDate | date: 'medium') + ')' : '' }}.</span>
                          } @else if (b.carryoverAskDate) {
                            <span>Scheduled for <strong>{{ b.carryoverAskDate | date: 'medium' }}</strong></span>
                          } @else {
                            <span>Set when to ask enrolled guardians (Yes / No)</span>
                          }
                        </p>
                        @if (carryoverNotice()) {
                          <p class="poll-saved-msg">{{ carryoverNotice() }}</p>
                        }
                        <div class="poll-datetime-grid">
                          <label class="poll-field">
                            <span>Date</span>
                            <input
                              #carryDateInput
                              type="date"
                              class="field poll-input"
                              [value]="formatDatePart(b.carryoverAskDate)"
                              aria-label="Carryover poll date"
                            />
                          </label>
                          <label class="poll-field">
                            <span>Time</span>
                            <input
                              #carryTimeInput
                              type="time"
                              class="field poll-input"
                              [value]="formatTimePart(b.carryoverAskDate) || '09:00'"
                              aria-label="Carryover poll time"
                            />
                          </label>
                        </div>
                        <div class="poll-actions">
                          <button
                            type="button"
                            class="btn btn-outline"
                            [disabled]="savingCarryoverSchedule()"
                            (click)="
                              saveCarryoverSchedule(
                                b.batchId,
                                carryDateInput.value
                                  ? carryDateInput.value + 'T' + (carryTimeInput.value || '09:00')
                                  : ''
                              )
                            "
                          >
                            {{ savingCarryoverSchedule() ? 'Saving...' : 'Schedule' }}
                          </button>
                          <button
                            type="button"
                            class="btn btn-primary"
                            [disabled]="askingCarryover()"
                            (click)="askCarryoverNow(b.batchId)"
                          >
                            {{ askingCarryover() ? 'Sending...' : 'Ask Now' }}
                          </button>
                        </div>
                      </div>

                      <div class="announce-box">
                        <strong>Send Notice to Enrolled Parents</strong>
                        <div class="announce-form">
                          <input
                            type="text"
                            class="field"
                            [value]="batchNoticeText()"
                            (input)="batchNoticeText.set($any($event.target).value)"
                            placeholder="e.g. Extra revision class Sunday 10 AM or holiday tomorrow"
                          />
                          <button
                            type="button"
                            class="btn btn-primary"
                            [disabled]="batchNoticeText().trim().length < 3 || sendingNotice()"
                            (click)="sendBatchAnnouncement(b.batchId)"
                          >
                            {{ sendingNotice() ? 'Sending...' : 'Notify Parents' }}
                          </button>
                        </div>
                        @if (noticeStatus()) {
                          <p class="booking-ok">{{ noticeStatus() }}</p>
                        }
                      </div>
                    </div>
                  } @else if (b.carryoverPromptActive && auth.isAuthenticated()) {
                    <div class="carryover-poll-box guardian">
                      <strong>Carryover to {{ b.nextClassLevel || 'Next Class' }}?</strong>
                      @if (b.myCarryoverDecision === 'YES') {
                        <p class="muted small">
                          You answered <strong>Yes</strong> — your seat for {{ b.nextClassLevel }} has been automatically booked!
                        </p>
                      } @else if (b.myCarryoverDecision === 'NO') {
                        <p class="muted small">You opted <strong>No</strong> for next-class carryover.</p>
                      } @else {
                        <p class="muted small">
                          Do you want to carry over your child to {{ b.nextClassLevel || 'the next class' }}? If Yes, a seat will be booked automatically.
                        </p>
                        <div class="carryover-yn-row">
                          <button
                            type="button"
                            class="btn btn-outline"
                            [disabled]="respondingCarryover()"
                            (click)="respondCarryover(t.id, b.batchId, 'NO')"
                          >
                            No
                          </button>
                          <button
                            type="button"
                            class="btn btn-primary"
                            [disabled]="respondingCarryover()"
                            (click)="respondCarryover(t.id, b.batchId, 'YES')"
                          >
                            {{ respondingCarryover() ? 'Booking...' : 'Yes, Carry Over' }}
                          </button>
                        </div>
                      }
                    </div>
                  }
                }
              }
            </article>
            }

            <article class="card section-card">
              <h2>Approximate Service Area</h2>
              <p class="muted small">
                Public pin is privacy-fuzzed (~300 m) — exact address is never shown.
              </p>
              <div class="map-box">
                <tf-nearby-tutors-map
                  [tutors]="[t]"
                  [centerLat]="viewerCoords()?.lat ?? t.lat"
                  [centerLng]="viewerCoords()?.lng ?? t.lng"
                  [selectedId]="t.id"
                  [height]="240"
                  (centerChanged)="onViewerLocationChanged($event)"
                />
              </div>

              <div class="travel-box">
                <div class="travel-head">
                  <div>
                    <strong>Distance from your location</strong>
                    <p class="muted small">
                      {{
                        viewerDistanceKm() !== null
                          ? viewerDistanceKm() + ' km away (approx.)'
                          : 'Detect or tap ◎ on map to calculate distance'
                      }}
                    </p>
                  </div>
                  <button type="button" class="btn btn-outline travel-loc-btn" (click)="detectViewerLocation()">
                    {{ viewerCoords() ? 'Update Location' : 'Detect Distance' }}
                  </button>
                </div>

                @if (viewerDistanceKm() !== null) {
                  <div class="travel-modes" role="tablist" aria-label="Travel modes">
                    @for (mode of travelModes; track mode.id) {
                      <button
                        type="button"
                        class="travel-mode-btn"
                        [class.active]="selectedTravelMode() === mode.id"
                        (click)="selectedTravelMode.set(mode.id)"
                      >
                        <span class="tm-label">{{ mode.label }}</span>
                        <strong>{{ estimateEta(viewerDistanceKm()!, mode.speedKmh) }}</strong>
                      </button>
                    }
                  </div>
                  <a
                    [href]="googleMapsDirectionsUrl(t)"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="btn btn-outline full travel-gmaps-link"
                  >
                    Open Route in Google Maps →
                  </a>
                }
              </div>
            </article>
          </aside>
        </div>
      }

      @if (pendingRelease(); as rel) {
        <div
          class="confirm-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="release-dialog-title"
          (click)="pendingRelease.set(null)"
        >
          <div class="confirm-card" (click)="$event.stopPropagation()">
            <h3 id="release-dialog-title">Release Seat S{{ rel.seatNumber }}?</h3>
            <p class="muted small">
              Do you want to release <strong>Seat S{{ rel.seatNumber }}</strong> booked by
              <strong>{{ rel.studentName }}</strong> in <strong>{{ rel.batchName }}</strong>?
              This will free the seat and notify the parent and waitlisted students.
            </p>
            <div class="confirm-actions">
              <button
                type="button"
                class="btn btn-outline"
                [disabled]="releasingSeat() !== null"
                (click)="pendingRelease.set(null)"
              >
                Cancel
              </button>
              <button
                type="button"
                class="btn btn-danger"
                [disabled]="releasingSeat() !== null"
                (click)="confirmReleaseSeat()"
              >
                {{ releasingSeat() !== null ? 'Releasing...' : 'Yes, Release Seat' }}
              </button>
            </div>
          </div>
        </div>
      }

      @if (pendingPromote(); as promo) {
        <div
          class="confirm-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="promote-dialog-title"
          (click)="pendingPromote.set(null)"
        >
          <div class="confirm-card" (click)="$event.stopPropagation()">
            <h3 id="promote-dialog-title">Promote &amp; Carry Over Student</h3>
            <p class="muted small">
              Move <strong>{{ promo.studentName }}</strong> (Seat S{{ promo.seatNumber }}) from
              <strong>{{ promo.fromBatchName }}</strong> into the promoted class batch. Their old
              seat will be freed and the parent will be notified.
            </p>
            <label class="promote-field">
              <span>Promoted Class</span>
              <select
                class="field"
                [value]="promoTargetClass()"
                (change)="promoTargetClass.set($any($event.target).value)"
              >
                @for (c of promoteClassOptions; track c) {
                  <option [value]="c">{{ c }}</option>
                }
              </select>
            </label>
            <div class="confirm-actions">
              <button
                type="button"
                class="btn btn-outline"
                [disabled]="promotingSeat() !== null"
                (click)="pendingPromote.set(null)"
              >
                Cancel
              </button>
              <button
                type="button"
                class="btn btn-primary"
                [disabled]="promotingSeat() !== null"
                (click)="confirmPromoteSeat()"
              >
                {{ promotingSeat() !== null ? 'Promoting...' : 'Confirm Carry Over' }}
              </button>
            </div>
          </div>
        </div>
      }

      @if (pendingBookSeat(); as bs) {
        <div
          class="confirm-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="book-seat-dialog-title"
          (click)="pendingBookSeat.set(null)"
        >
          <div class="confirm-card" (click)="$event.stopPropagation()">
            <h3 id="book-seat-dialog-title">Confirm Seat Booking?</h3>
            <p class="muted small">
              Are you sure you want to confirm and book
              <strong>Seat S{{ bs.seatNumber }}</strong> in
              <strong>{{ bs.batchName }}</strong>?
            </p>
            <div class="confirm-actions">
              <button
                type="button"
                class="btn btn-outline"
                [disabled]="bookingSeat()"
                (click)="pendingBookSeat.set(null)"
              >
                Cancel
              </button>
              <button
                type="button"
                class="btn btn-primary"
                [disabled]="bookingSeat()"
                (click)="executeSeatBooking()"
              >
                {{ bookingSeat() ? 'Confirming...' : 'Yes, Confirm' }}
              </button>
            </div>
          </div>
        </div>
      }
    </section>
  `,
  styles: `
    .page { padding-top: 28px; padding-bottom: 48px; }
    .profile-grid { display: grid; grid-template-columns: 1fr 390px; gap: 22px; align-items: start; }
    .main-col, .side-col { display: grid; gap: 16px; }
    .hero-card, .section-card { padding: 24px; }
    .hero-row { display: flex; gap: 20px; align-items: center; flex-wrap: wrap; }
    .hero-meta { flex: 1; min-width: 220px; }
    .bigavatar { width: 92px; height: 92px; border-radius: 22px; display: grid; place-items: center; background: linear-gradient(140deg, #e6e3ff, #f6ebff); color: var(--purple); font: 800 32px 'Plus Jakarta Sans', sans-serif; flex-shrink: 0; }
    .bigavatar-img { object-fit: cover; border: 1px solid var(--line); }
    .name-line { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .name-line h1 { font-size: 28px; margin: 0; }
    .share-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
    .phone-link { color: var(--green); font-weight: 700; }
    .share-btn { padding: 7px 14px; font-size: 12px; }
    .chat-pill-count { display: inline-grid; place-items: center; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px; background: #dc2626; color: #ffffff; font-size: 10px; font-weight: 800; }
    .share-direct-box { display: grid; gap: 8px; margin-top: 10px; max-width: 440px; }
    .share-select { width: 100%; padding: 7px 10px; font-size: 12px; }
    .share-note-input { width: 100%; padding: 8px 10px; font-size: 12px; }
    .share-done { margin: 8px 0 0; font-size: 12px; color: var(--green); }
    .share-done a { color: var(--purple); font-weight: 700; text-decoration: underline; }
    .headline { margin: 4px 0 2px; font-weight: 600; color: var(--ink); font-size: 14px; }
    .loc-line { margin: 0; font-size: 13px; }
    .stat-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-top: 18px; }
    .stat-box { background: var(--bg); border: 1px solid var(--line); border-radius: 12px; padding: 12px; display: grid; gap: 3px; }
    .stat-label { font-size: 11px; color: var(--muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.03em; }
    .stat-box strong { font-size: 14px; color: var(--ink); }
    .pill { background: var(--green-soft); color: var(--green); font-size: 11px; font-weight: 800; padding: 5px 10px; border-radius: 30px; }
    .notice { margin-top: 16px; background: var(--purple-soft); border: 1px solid #d9d5ff; color: #3c349e; padding: 12px 14px; border-radius: 12px; font-size: 12px; }
    h2 { font-size: 17px; margin: 0 0 12px; }
    .body-copy { margin: 0; line-height: 1.65; color: var(--ink); position: relative; }
    .body-copy.clamped { max-height: 112px; overflow: hidden; }
    .body-copy.clamped::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 40px; background: linear-gradient(transparent, var(--white)); pointer-events: none; }
    .see-more-btn { margin-top: 8px; padding: 0; border: 0; background: transparent; color: var(--purple); font-weight: 700; font-size: 13px; cursor: pointer; }
    .detail-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .kv-list { margin: 0; display: grid; gap: 12px; }
    .kv-list dt { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; color: var(--muted); margin-bottom: 2px; }
    .kv-list dd { margin: 0; font-size: 14px; font-weight: 600; color: var(--ink); }
    .taxonomy-group { display: grid; gap: 14px; }
    .tax-label { display: block; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; color: var(--muted); margin-bottom: 6px; }
    .tags { display: flex; flex-wrap: wrap; gap: 7px; }
    .tag { background: var(--purple-soft); color: var(--purple); padding: 6px 11px; border-radius: 8px; font-size: 12px; font-weight: 700; }
    .chip { background: var(--bg); border: 1px solid var(--line); padding: 6px 11px; border-radius: 8px; font-size: 12px; font-weight: 600; }
    .fee-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 14px; border-radius: 12px; background: var(--bg); border: 1px solid var(--line); }
    .fee-amt { font-size: 22px; color: var(--purple); }
    .sec-head-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
    .rating-summary { font-size: 13px; font-weight: 700; color: var(--purple); }
    .feedback-form-box { display: grid; gap: 10px; padding: 12px; border: 1px solid var(--line); border-radius: 12px; background: var(--bg); margin: 12px 0; }
    .star-picker { display: flex; align-items: center; gap: 4px; }
    .star-btn { border: 0; background: transparent; font-size: 24px; color: #d1d5db; cursor: pointer; padding: 0 2px; line-height: 1; }
    .star-btn.active { color: #f59e0b; }
    .feedback-foot { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .reviews-list { display: grid; gap: 10px; margin-top: 12px; }
    .see-more-btn { margin-top: 10px; padding: 6px 14px; font-size: 12px; }
    .review-item { border: 1px solid var(--line); border-radius: 10px; padding: 10px 12px; display: grid; gap: 4px; }
    .review-top { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .review-stars { color: #f59e0b; font-size: 13px; letter-spacing: 1px; }
    .review-comment { margin: 0; font-size: 13px; color: var(--ink); }
    .cal-nav { display: flex; align-items: center; gap: 8px; }
    .cal-nav-btn { padding: 4px 10px; font-size: 15px; line-height: 1; }
    .cal-weekdays { display: grid; grid-template-columns: repeat(7, 1fr); text-align: center; font-size: 11px; font-weight: 700; color: var(--muted); margin-top: 10px; }
    .cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; margin-top: 6px; }
    .cal-day { height: 38px; border: 1px solid var(--line); background: var(--white); border-radius: 8px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; font-size: 12px; font-weight: 600; cursor: pointer; color: var(--ink); }
    .cal-day.has-open { border-color: #a7f3d0; background: #f0fdf4; }
    .cal-day.has-blocked { border-color: #fed7aa; background: #fffbeb; }
    .cal-day.selected { border-color: var(--purple); background: var(--purple-soft); color: var(--purple); font-weight: 800; }
    .cal-dots { display: inline-flex; gap: 3px; align-items: center; }
    .cal-dot { width: 5px; height: 5px; border-radius: 50%; display: block; }
    .cal-dot.open { background: #10b981; }
    .cal-dot.blocked { background: #f59e0b; }
    .cal-dot.booked { background: #9ca3af; }
    .cal-slot-row.blocked { background: #fffbeb; border-color: #fde68a; }
    .slot-blocked-tag { display: inline-block; margin-left: 8px; font-size: 11px; font-weight: 700; color: #92400e; background: #fef3c7; padding: 2px 8px; border-radius: 999px; }
    .cal-add-box { margin-top: 12px; padding: 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg); display: grid; gap: 8px; }
    .cal-add-grid { display: grid; grid-template-columns: 1fr 1fr 1.5fr auto; gap: 8px; }
    .cal-slots-list { margin-top: 12px; display: grid; gap: 8px; }
    .cal-slot-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; flex-wrap: wrap; }
    .slot-booked-tag { display: inline-block; margin-left: 8px; font-size: 11px; font-weight: 700; color: var(--green); background: var(--green-soft); padding: 2px 8px; border-radius: 999px; }
    .cal-book-btn { padding: 6px 12px; font-size: 12px; }
    @media (max-width: 640px) { .cal-add-grid { grid-template-columns: 1fr 1fr; } }
    .map-box { margin-top: 10px; }
    .travel-box { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--line); display: grid; gap: 10px; }
    .travel-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 13px; }
    .travel-loc-btn { padding: 6px 10px; font-size: 11px; }
    .travel-modes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
    .travel-mode-btn { text-align: left; border: 1px solid var(--line); background: var(--bg); border-radius: 10px; padding: 8px 10px; display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 12px; cursor: pointer; }
    .travel-mode-btn.active { background: var(--purple-soft); border-color: #c7d2fe; color: var(--purple); }
    .tm-label { font-weight: 600; }
    .travel-gmaps-link { font-size: 12px; padding: 8px 12px; }
    .batch-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
    .batch-head h2 { margin-bottom: 4px; }
    .batch-editor { border: 1px solid #d9d5ff; background: var(--purple-soft); border-radius: 14px; padding: 14px; display: grid; gap: 10px; margin-bottom: 16px; }
    .editor-title-row { display: flex; justify-content: space-between; align-items: center; font-size: 13px; }
    .window-actions { display: flex; align-items: center; gap: 8px; }
    .edit-batch-btn { border: 1px solid var(--purple); background: var(--white); color: var(--purple); border-radius: 8px; padding: 4px 10px; font-size: 11px; font-weight: 700; cursor: pointer; }
    .batch-editor .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .batch-editor label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; font-weight: 700; }
    .batch-tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
    .batch-tab { text-align: left; border: 1px solid var(--line); background: var(--bg); border-radius: 12px; padding: 10px 14px; display: grid; gap: 2px; cursor: pointer; font-size: 12px; }
    .batch-tab-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .batch-full-pill { font-size: 10px; font-weight: 800; padding: 2px 7px; border-radius: 999px; background: #fee2e2; color: #b91c1c; }
    .batch-full-banner { margin-bottom: 12px; background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 10px 12px; border-radius: 10px; font-size: 12px; }
    .batch-tab.active { border-color: var(--purple); background: var(--purple-soft); color: var(--purple); }
    .window-bar { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 12px; margin-bottom: 12px; padding: 9px 12px; border-radius: 10px; background: var(--bg); border: 1px solid var(--line); }
    .window-pill { font-size: 11px; font-weight: 800; padding: 3px 9px; border-radius: 20px; background: var(--green-soft); color: var(--green); }
    .window-pill.closed { background: #fee2e2; color: #b91c1c; }
    .bms-stage { border: 1px solid var(--line); border-radius: 14px; padding: 16px; background: #fafbff; display: grid; gap: 14px; }
    .whiteboard { text-align: center; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; color: var(--purple); background: linear-gradient(180deg, #e9e7ff, #f6f6ff); border: 1px solid #d9d5ff; border-radius: 10px; padding: 7px 12px; }
    .seat-legend { display: flex; gap: 14px; flex-wrap: wrap; justify-content: center; font-size: 12px; color: var(--muted); }
    .seat-legend span { display: inline-flex; align-items: center; gap: 6px; }
    .leg { width: 14px; height: 14px; border-radius: 4px; display: inline-block; }
    .leg.avail { border: 2px solid #16a34a; background: #ffffff; }
    .leg.sel { background: var(--purple); border: 2px solid var(--purple); }
    .leg.block { background: #cbd5e1; border: 2px solid #94a3b8; }
    .leg.booked { background: #475569; border: 2px solid #334155; }
    .seat-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(48px, 1fr)); gap: 6px; max-height: 210px; overflow-y: auto; padding-right: 4px; }
    .seat { border-radius: 8px 8px 5px 5px; padding: 6px 2px; display: grid; justify-items: center; gap: 1px; cursor: pointer; transition: transform 0.12s ease; }
    .seat-num { font-size: 11px; font-weight: 800; }
    .seat-sub { font-size: 9px; font-weight: 600; }
    .seat.available { background: #ffffff; border: 2px solid #16a34a; color: #15803d; }
    .seat.available:hover:not(:disabled) { transform: translateY(-2px); background: #f0fdf4; }
    .seat.selected { background: var(--purple); border: 2px solid var(--purple); color: #ffffff; }
    .seat.blocked { background: #e2e8f0; border: 2px dashed #94a3b8; color: #475569; cursor: not-allowed; }
    .seat.booked { background: #475569; border: 2px solid #334155; color: #f8fafc; cursor: not-allowed; }
    .confirm-seat-bar { margin-top: 12px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 12px; border-radius: 12px; background: var(--purple-soft); border: 1px solid #d9d5ff; }
    .seat-student-input { flex: 1; min-width: 170px; }
    .booking-ok { margin-top: 10px; background: var(--green-soft); color: var(--green); padding: 10px 12px; border-radius: 10px; font-size: 12px; font-weight: 700; }
    .booking-err { margin-top: 10px; background: #fee2e2; color: #b91c1c; padding: 10px 12px; border-radius: 10px; font-size: 12px; font-weight: 700; }
    .sticky { display: grid; gap: 10px; }
    .owner-badge { display: inline-block; width: fit-content; background: var(--purple-soft); color: var(--purple); font-size: 11px; font-weight: 800; padding: 4px 10px; border-radius: 20px; }
    .metrics-mini { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .m-box { background: var(--bg); border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; display: grid; gap: 2px; }
    .m-box span { font-size: 11px; color: var(--muted); }
    .m-box strong { font-size: 15px; color: var(--ink); }
    .accepting-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; background: var(--bg); border: 1px solid var(--line); border-radius: 10px; font-size: 12px; }
    .waitlist-row { margin-top: 8px; }
    .batch-notices { margin-top: 12px; display: grid; gap: 6px; padding: 10px 12px; background: var(--bg); border: 1px solid var(--line); border-radius: 10px; font-size: 12px; }
    .notice-item { display: flex; justify-content: space-between; gap: 8px; border-top: 1px solid var(--line); padding-top: 6px; }
    .notice-item p { margin: 0; }
    .tutor-batch-tools { margin-top: 14px; display: grid; gap: 12px; }
    .roster-box, .announce-box { border: 1px solid var(--line); background: var(--bg); border-radius: 12px; padding: 12px; display: grid; gap: 8px; font-size: 12px; }
    .roster-head { display: flex; justify-content: space-between; align-items: center; }
    .roster-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 6px 8px; background: var(--white); border: 1px solid var(--line); border-radius: 8px; }
    .roster-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
    .promote-btn { border: 1px solid #c7d2fe; background: #eef2ff; color: var(--purple); border-radius: 6px; padding: 3px 8px; font-size: 11px; font-weight: 700; cursor: pointer; }
    .promote-field { display: grid; gap: 6px; font-size: 12px; font-weight: 700; }
    .carryover-poll-box { border: 1px solid var(--line); background: var(--bg); border-radius: 12px; padding: 14px; display: grid; gap: 10px; margin-top: 8px; }
    .poll-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
    .poll-sub { font-size: 12px; font-weight: 600; color: var(--muted); margin-left: 4px; }
    .poll-counts { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
    .poll-stat { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; }
    .poll-stat.yes { background: var(--green-soft); color: var(--green); }
    .poll-stat.sched { background: var(--purple-soft); color: var(--purple); }
    .poll-stat.no { background: var(--white); color: var(--muted); border: 1px solid var(--line); }
    .poll-saved-msg { margin: 0; font-size: 12px; font-weight: 700; color: var(--green); }
    .poll-datetime-grid { display: grid; grid-template-columns: 1.25fr 1fr; gap: 8px; }
    .poll-field { display: grid; gap: 4px; font-size: 11px; font-weight: 700; color: var(--muted); }
    .poll-input { padding: 8px 10px; font-size: 13px; border-radius: 9px; background: var(--white); }
    .poll-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .carryover-yn-row { display: flex; gap: 8px; flex-wrap: wrap; }
    .release-btn { border: 1px solid #fecaca; background: #fef2f2; color: #b91c1c; border-radius: 6px; padding: 3px 8px; font-size: 11px; font-weight: 700; cursor: pointer; }
    .confirm-backdrop { position: fixed; inset: 0; z-index: 1200; background: rgba(15, 23, 42, 0.5); backdrop-filter: blur(2px); display: grid; place-items: center; padding: 16px; }
    .confirm-card { width: 100%; max-width: 420px; background: var(--white); border-radius: 16px; padding: 20px; box-shadow: 0 20px 44px rgba(15, 23, 42, 0.22); display: grid; gap: 12px; border: 1px solid var(--line); }
    .confirm-card h3 { margin: 0; font-size: 18px; }
    .confirm-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 4px; }
    .btn-danger { background: #dc2626; color: #ffffff; border: 0; }
    .btn-danger:hover { background: #b91c1c; }
    .announce-form { display: flex; gap: 8px; flex-wrap: wrap; }
    .announce-form .field { flex: 1; min-width: 160px; padding: 8px 10px; font-size: 12px; }
    .owner-actions { display: grid; gap: 8px; margin-top: 4px; }
    .enquiry-form { display: grid; gap: 12px; margin-top: 4px; }
    .enquiry-form label { display: flex; flex-direction: column; gap: 5px; font-size: 12px; font-weight: 700; }
    .field { width: 100%; border: 1px solid var(--line); border-radius: 10px; padding: 10px; background: var(--white); color: var(--ink); }
    .field-err { color: var(--danger); font-size: 11px; font-weight: 600; }
    .btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .full { width: 100%; text-align: center; }
    .small { font-size: 12px; margin: 0; }
    .muted { color: var(--muted); }
    @media (max-width: 960px) {
      .profile-grid, .detail-cards { grid-template-columns: 1fr; }
      .stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .sticky { position: static; }
    }
    @media (max-width: 600px) {
      .hero-card, .section-card { padding: 16px; }
      .bigavatar { width: 68px; height: 68px; font-size: 24px; }
      .name-line h1 { font-size: 22px; }
      .batch-editor .two-col { grid-template-columns: 1fr; }
      .confirm-seat-bar { flex-direction: column; align-items: stretch; }
    }
  `,
})
export class TutorProfileComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthStore);
  private readonly catalog = inject(TutorCatalogService);
  private readonly communityStore = inject(CommunityStore);
  private readonly geocoding = inject(GeocodingService);
  readonly notifications = inject(NotificationsStore);

  readonly HOME_VISIT = TeachingArrangement.HOME_VISIT;
  readonly tutor = signal<TutorCard | null>(null);
  readonly loading = signal(false);
  readonly linkCopied = signal(false);
  readonly shareBoxOpen = signal(false);
  readonly selectedCommunityId = signal('');
  readonly shareNote = signal('');
  readonly sharedCommunityName = signal('');
  readonly lastSharedCommunityId = signal('');
  readonly joinedGuardianCommunities = computed(() =>
    this.communityStore
      .communities()
      .filter((c) => c.audience === 'GUARDIAN' && c.joined),
  );
  readonly restrictedForTutor = signal(false);
  readonly bioExpanded = signal(false);
  readonly submitted = signal(false);
  readonly sendingEnquiry = signal(false);
  readonly enquiryError = signal('');
  readonly maskedNotice = signal('');
  readonly createdEnquiryId = signal<string | null>(null);
  readonly selectedBatchId = signal<string | null>(null);
  readonly selectedSeat = signal<number | null>(null);
  readonly studentName = signal('');
  readonly bookingSeat = signal(false);
  readonly pendingBookSeat = signal<{
    batchId: string;
    batchName: string;
    seatNumber: number;
  } | null>(null);
  readonly bookingMessage = signal('');
  readonly bookingError = signal('');
  readonly showBatchEditor = signal(false);
  readonly editingBatchId = signal<string | null>(null);
  readonly savingBatch = signal(false);
  readonly metrics = signal<TutorMetricsApiResponse | null>(null);
  readonly togglingAccepting = signal(false);
  readonly releasingSeat = signal<number | null>(null);
  readonly promotingSeat = signal<number | null>(null);
  readonly askingCarryover = signal(false);
  readonly savingCarryoverSchedule = signal(false);
  readonly carryoverNotice = signal('');
  readonly respondingCarryover = signal(false);
  readonly reviewRating = signal(5);
  readonly reviewComment = signal('');
  readonly submittingReview = signal(false);
  readonly reviewStatus = signal('');
  readonly reviewsExpanded = signal(false);
  readonly calendarMonth = signal(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  readonly selectedCalendarDate = signal(new Date().toISOString().slice(0, 10));
  readonly savingSlot = signal(false);
  readonly bookingSlotId = signal<string | null>(null);
  readonly calendarStatus = signal('');
  readonly pendingRelease = signal<{
    batchId: string;
    batchName: string;
    seatNumber: number;
    studentName: string;
  } | null>(null);
  readonly pendingPromote = signal<{
    fromBatchId: string;
    fromBatchName: string;
    seatNumber: number;
    studentName: string;
  } | null>(null);
  readonly promoTargetClass = signal('Class 12');
  readonly promoteClassOptions = [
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
    'Competitive / UG',
  ];
  readonly batchNoticeText = signal('');
  readonly sendingNotice = signal(false);
  readonly noticeStatus = signal('');
  readonly joiningWaitlist = signal(false);
  readonly joinedWaitlistBatchId = signal<string | null>(null);
  readonly travelModes = [
    { id: 'bike', label: 'Bike', speedKmh: 26, gmaps: 'two-wheeler' },
    { id: 'car', label: 'Four-Wheeler', speedKmh: 22, gmaps: 'driving' },
    { id: 'bus', label: 'Bus', speedKmh: 16, gmaps: 'transit' },
    { id: 'train', label: 'Train / Metro', speedKmh: 32, gmaps: 'transit' },
  ] as const;
  readonly selectedTravelMode = signal<'bike' | 'car' | 'bus' | 'train'>('bike');
  readonly viewerCoords = signal<{ lat: number; lng: number } | null>(
    this.auth.user()?.defaultLat != null && this.auth.user()?.defaultLng != null
      ? { lat: this.auth.user()!.defaultLat!, lng: this.auth.user()!.defaultLng! }
      : null,
  );
  private readonly _initPincodeFallback = (() => {
    const user = this.auth.user();
    if (
      (user?.defaultLat == null || user?.defaultLng == null) &&
      user?.pincode &&
      /^\d{6}$/.test(user.pincode)
    ) {
      void this.geocoding
        .geocodePincode(user.pincode, user.city, user.state)
        .then((hit) => {
          if (hit && !this.viewerCoords()) {
            this.viewerCoords.set({ lat: hit.lat, lng: hit.lng });
          }
        });
    }
    return true;
  })();
  readonly viewerDistanceKm = computed(() => {
    const t = this.tutor();
    const v = this.viewerCoords();
    if (!t || !v) return null;
    return this.catalog.haversineKm(v.lat, v.lng, t.lat, t.lng);
  });
  readonly routeId = signal(this.route.snapshot.paramMap.get('id') ?? '');
  readonly isOwnProfile = computed(() => {
    const user = this.auth.user();
    return Boolean(user && user.tutorProfileId === this.routeId());
  });
  readonly isPeerTutorView = computed(
    () => this.auth.user()?.role === UserRole.TUTOR && !this.isOwnProfile(),
  );

  readonly batchForm = this.fb.nonNullable.group({
    batchName: ['Evening Class 10 Batch', [Validators.required, Validators.minLength(2)]],
    classLevel: [''],
    daysPerWeek: [2, [Validators.required, Validators.min(1), Validators.max(7)]],
    scheduleDays: ['Mon, Thu · 6:00 PM', Validators.required],
    bookingStartDate: [new Date().toISOString().slice(0, 10), Validators.required],
    tuitionStartDate: [''],
    carryoverCount: [0, [Validators.required, Validators.min(0)]],
    newSeatsToAdd: [6, [Validators.required, Validators.min(0)]],
    carryoverAskDate: [''],
  });

  readonly form = this.fb.nonNullable.group({
    subject: ['Mathematics', Validators.required],
    classLevel: ['Class 10', Validators.required],
    arrangement: [TeachingArrangement.HOME_VISIT, Validators.required],
    message: ['', [Validators.required, Validators.minLength(2)]],
  });

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const id = params.get('id') ?? '';
      this.routeId.set(id);
      this.restrictedForTutor.set(false);
      this.selectedBatchId.set(null);
      this.selectedSeat.set(null);
      this.pendingRelease.set(null);
      this.bookingMessage.set('');
      this.bookingError.set('');
      this.loadTutorById(id);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }

  private loadTutorById(id: string): void {
    const local = this.catalog.getById(id);
    if (local && !this.isPeerTutorView()) {
      this.applyTutor(local);
    } else {
      this.tutor.set(null);
    }
    if (!id) return;
    this.loading.set(true);
    this.api.get<PublicTutorApiResponse>(`/tutors/${id}`).subscribe({
      next: (doc) => {
        this.loading.set(false);
        const initials = doc.displayName
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => p.charAt(0).toUpperCase())
          .join('');
        const mapped: TutorCard = {
          id: doc.id,
          initials: initials || 'TF',
          profilePhotoUrl: doc.profilePhotoUrl || undefined,
          displayName: doc.displayName,
          bio: doc.bio,
          schooling: doc.schooling || undefined,
          qualifications: doc.qualifications,
          yearsExperience: doc.yearsExperience,
          commitment: doc.commitment,
          partTimeOccupation: doc.partTimeOccupation ?? null,
          customJobTitle: doc.customJobTitle || undefined,
          subjects: doc.subjects,
          classes: doc.classes,
          boards: doc.boards,
          languages: doc.languages,
          arrangements: doc.arrangements,
          batchSizes: doc.batchSizes?.length ? doc.batchSizes : [BatchSize.SMALL_GROUP],
          batchGenderMode: doc.batchGenderMode,
          supportsSingleGenderBatch: doc.batchGenderMode
            ? doc.batchGenderMode !== BatchGenderMode.CO_ED
            : false,
          areaLabel: doc.areaLabel,
          lat: doc.approxCoordinates.lat,
          lng: doc.approxCoordinates.lng,
          distanceKm: local?.distanceKm ?? 0,
          serviceRadiusKm: doc.serviceRadiusKm,
          startingFee: doc.fees?.[0]?.amount ?? local?.startingFee ?? 0,
          billingUnit: doc.fees?.[0]?.billingUnit ?? local?.billingUnit ?? 'MONTHLY',
          batches: doc.batches ?? [],
          ratingAverage: doc.ratingAverage,
          ratingCount: doc.ratingCount,
          verified: true,
          isAcceptingStudents: doc.isAcceptingStudents ?? true,
          contactPhone: doc.contactPhone,
          contactPhoneUnlocked: doc.contactPhoneUnlocked ?? false,
          reviews: doc.reviews ?? [],
          tuitionSlots: doc.tuitionSlots ?? [],
          rankingScore: 95,
          availableDays: doc.availableDays?.length
            ? doc.availableDays
            : (doc.availableTimeSlots ?? []),
        };
        this.catalog.addApprovedTutor(mapped);
        if (!this.isPeerTutorView()) {
          this.catalog.recordRecentView(mapped);
        }
        this.applyTutor(mapped);
        if (this.isOwnProfile()) {
          this.loadMetrics();
        }
      },
      error: (err) => {
        this.loading.set(false);
        if (err?.status === 403) {
          this.tutor.set(null);
          this.restrictedForTutor.set(true);
        }
      },
    });
  }

  private profileUrl(t: TutorCard): string {
    if (typeof window === 'undefined') return `/tutor/${t.id}`;
    const baseHref = document.querySelector('base')?.getAttribute('href') || '/';
    const prefix = baseHref.endsWith('/') ? baseHref.slice(0, -1) : baseHref;
    return `${window.location.origin}${prefix}/tutor/${t.id}`;
  }

  copyProfileLink(t: TutorCard): void {
    if (typeof window === 'undefined') return;
    navigator.clipboard?.writeText(this.profileUrl(t)).catch(() => {});
    this.linkCopied.set(true);
    setTimeout(() => this.linkCopied.set(false), 2500);
  }

  whatsappShareUrl(t: TutorCard): string {
    const subjects = t.subjects.slice(0, 3).join(', ') || 'school subjects';
    const classes = t.classes.slice(0, 3).join(', ') || 'school classes';
    const fee = t.startingFee ? ` · Starting ₹${t.startingFee}/${this.formatUnit(t.billingUnit)}` : '';
    const intro = this.isPeerTutorView()
      ? `Check out this verified ${subjects} tutor for ${classes}${fee} on TutorFinder:`
      : `Check out ${t.displayName} on TutorFinder — teaches ${subjects} for ${classes}${fee}:`;
    return `https://wa.me/?text=${encodeURIComponent(`${intro} ${this.profileUrl(t)}`)}`;
  }

  toggleShareBox(t: TutorCard): void {
    const next = !this.shareBoxOpen();
    this.shareBoxOpen.set(next);
    if (next) {
      this.shareNote.set(this.buildAutoReferralNote(t));
    }
  }

  private buildAutoReferralNote(t: TutorCard): string {
    const subjects = t.subjects.slice(0, 3).join(', ') || 'school subjects';
    const classes = t.classes.slice(0, 3).join(', ') || 'school classes';
    const boards = t.boards.length ? ` (${t.boards.slice(0, 2).join('/')})` : '';
    const modes = t.arrangements
      .map((a) => (a === TeachingArrangement.HOME_VISIT ? 'home visits' : 'tutor location batches'))
      .join(' & ');
    const exp =
      t.yearsExperience > 0
        ? `with ${t.yearsExperience}+ yrs of experience`
        : 'who is a verified tutor';
    const fee = t.startingFee ? ` Starting at ₹${t.startingFee}/${this.formatUnit(t.billingUnit)}.` : '';
    return `Sharing ${t.displayName} for parents looking for ${subjects} (${classes}${boards}) — ${exp} offering ${modes || 'structured tuition'}.${fee}`;
  }

  shareDirectlyToCommunity(t: TutorCard): void {
    const joined = this.joinedGuardianCommunities();
    if (joined.length === 0) return;
    const targetId = this.selectedCommunityId() || joined[0].id;
    const target = joined.find((c) => c.id === targetId) ?? joined[0];
    const note = this.shareNote().trim() || this.buildAutoReferralNote(t);
    const body = `${note} Profile: /tutor/${t.id} #Referral`;

    this.communityStore.addPost({
      id: `p-${Date.now()}`,
      communityId: target.id,
      authorName: this.auth.user()?.fullName || 'Guardian',
      postType: 'REFERRAL',
      body,
      createdAt: new Date().toISOString().slice(0, 10),
      score: 1,
      userVote: 1,
      comments: [],
      flagged: false,
    });
    this.shareNote.set('');
    this.shareBoxOpen.set(false);
    this.lastSharedCommunityId.set(target.id);
    this.sharedCommunityName.set(target.name);
  }

  hasLongBio(html?: string): boolean {
    if (!html) return false;
    const plain = html.replace(/<[^>]*>/g, '').trim();
    return plain.length > 220;
  }

  cleanAreaLabel(raw: string): string {
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return Array.from(new Set(parts)).join(', ') || 'Approximate service area';
  }

  workSummary(t: TutorCard): string {
    const occLabels: Record<string, string> = {
      [TutorOccupation.SCHOOL_TEACHER]: 'School Teacher',
      [TutorOccupation.COLLEGE_LECTURER]: 'College Lecturer',
      [TutorOccupation.SOFTWARE_ENGINEER]: 'Software Engineer',
      [TutorOccupation.CORPORATE_PROFESSIONAL]: 'Corporate Professional',
      [TutorOccupation.GOVERNMENT_EMPLOYEE]: 'Government Employee',
      [TutorOccupation.ASPIRANT_STUDENT]: 'Aspirant / College Student',
      [TutorOccupation.OTHER]: t.customJobTitle || 'Part-time Educator',
    };
    const qual = t.qualifications?.[0];
    if (t.commitment === TutorCommitment.PART_TIME) {
      const occ = t.partTimeOccupation ? (occLabels[t.partTimeOccupation] ?? 'Part-time') : 'Part-time Tutor';
      return qual ? `${qual} · Part-time Tutor (${occ})` : `Part-time Tutor (${occ})`;
    }
    return qual ? `${qual} · Full-time Home Tutor` : 'Full-time Home Tutor';
  }

  formatUnit(unit: string): string {
    if (unit === 'PER_SESSION') return 'session';
    if (unit === 'HOURLY') return 'hour';
    return 'month';
  }

  formatArrangements(items: TeachingArrangement[]): string {
    if (!items?.length) return 'Home visit';
    return items
      .map((a) => (a === TeachingArrangement.HOME_VISIT ? 'Home visit (visits student)' : 'Tutor location'))
      .join(' & ');
  }

  formatBatches(items: BatchSize[]): string {
    if (!items?.length) return 'Small group batches';
    const labels: Record<string, string> = {
      [BatchSize.SMALL_GROUP]: 'Small group',
      [BatchSize.MEDIUM_GROUP]: 'Medium group',
      [BatchSize.LARGE_GROUP]: 'Large group',
    };
    return items.map((b) => labels[b] ?? b).join(', ');
  }

  formatGenderMode(mode?: string): string {
    if (mode === BatchGenderMode.BOYS_ONLY) return "Boys' batches only";
    if (mode === BatchGenderMode.GIRLS_ONLY) return "Girls' batches only";
    if (mode === BatchGenderMode.SEPARATE_BATCHES) return "Separate boys' & girls' batches";
    return 'Co-ed batches';
  }

  private applyTutor(t: TutorCard): void {
    this.tutor.set(t);
    if (t.batches?.length && !this.selectedBatchId()) {
      this.selectedBatchId.set(t.batches[0].batchId);
    }
    this.form.patchValue({
      subject: t.subjects[0] ?? 'Mathematics',
      classLevel: t.classes[0] ?? 'Class 10',
      arrangement: t.arrangements[0] ?? TeachingArrangement.HOME_VISIT,
    });
  }

  activeBatch(): TutorBatchView | null {
    const list = this.tutor()?.batches ?? [];
    if (list.length === 0) return null;
    const id = this.selectedBatchId();
    return (id ? list.find((b) => b.batchId === id) : undefined) ?? list[0];
  }

  selectBatch(batchId: string): void {
    this.selectedBatchId.set(batchId);
    this.selectedSeat.set(null);
    this.bookingMessage.set('');
    this.bookingError.set('');
  }

  isBatchWindowOpen(b: TutorBatchView): boolean {
    const today = new Date().toISOString().slice(0, 10);
    return today >= b.bookingStartDate && today <= b.bookingEndDate;
  }

  availableSeatCount(b: TutorBatchView): number {
    return Math.max(0, b.newSeatsToAdd - (b.bookedSeatNumbers?.length ?? 0));
  }

  buildSeats(b: TutorBatchView): { num: number; state: 'blocked' | 'booked' | 'available' }[] {
    const total = Math.max(0, b.carryoverCount) + Math.max(0, b.newSeatsToAdd);
    const booked = new Set(b.bookedSeatNumbers ?? []);
    const seats: { num: number; state: 'blocked' | 'booked' | 'available' }[] = [];
    for (let i = 1; i <= total; i++) {
      if (i <= b.carryoverCount) {
        seats.push({ num: i, state: 'blocked' });
      } else if (booked.has(i)) {
        seats.push({ num: i, state: 'booked' });
      } else {
        seats.push({ num: i, state: 'available' });
      }
    }
    return seats;
  }

  openAddBatch(): void {
    this.editingBatchId.set(null);
    this.batchForm.reset({
      batchName: 'New Tuition Batch',
      daysPerWeek: 2,
      scheduleDays: 'Tue, Fri · 6:00 PM',
      bookingStartDate: new Date().toISOString().slice(0, 10),
      carryoverCount: 0,
      newSeatsToAdd: 6,
    });
    this.showBatchEditor.set(true);
  }

  openEditBatch(b: TutorBatchView): void {
    this.editingBatchId.set(b.batchId);
    this.batchForm.patchValue({
      batchName: b.batchName,
      classLevel: b.classLevel ?? '',
      daysPerWeek: b.daysPerWeek,
      scheduleDays: b.scheduleDays,
      bookingStartDate: b.bookingStartDate,
      tuitionStartDate: b.tuitionStartDate ?? '',
      carryoverCount: b.carryoverCount,
      newSeatsToAdd: b.newSeatsToAdd,
      carryoverAskDate: b.carryoverAskDate ?? '',
    });
    this.showBatchEditor.set(true);
  }

  saveBatch(): void {
    if (this.batchForm.invalid || this.savingBatch()) return;
    const v = this.batchForm.getRawValue();
    this.savingBatch.set(true);
    this.bookingError.set('');
    this.api
      .post<TutorBatchView[]>('/tutors/batches', {
        ...(this.editingBatchId() ? { batchId: this.editingBatchId()! } : {}),
        batchName: v.batchName.trim(),
        classLevel: v.classLevel || '',
        daysPerWeek: Number(v.daysPerWeek) || 2,
        scheduleDays: v.scheduleDays.trim(),
        bookingStartDate: v.bookingStartDate,
        tuitionStartDate: v.tuitionStartDate || '',
        carryoverCount: Number(v.carryoverCount) || 0,
        newSeatsToAdd: Number(v.newSeatsToAdd) || 0,
        carryoverAskDate: v.carryoverAskDate || '',
      })
      .subscribe({
        next: (batches) => {
          this.savingBatch.set(false);
          this.showBatchEditor.set(false);
          const editedId = this.editingBatchId();
          this.editingBatchId.set(null);
          const current = this.tutor();
          if (current) {
            this.tutor.set({ ...current, batches });
            if (editedId) {
              this.selectedBatchId.set(editedId);
            } else if (batches.length > 0) {
              this.selectedBatchId.set(batches[batches.length - 1].batchId);
            }
          }
          this.bookingMessage.set('Batch saved and seat map updated!');
          this.loadMetrics();
        },
        error: (err: { error?: { message?: string | string[] } }) => {
          this.savingBatch.set(false);
          const msg = err?.error?.message;
          this.bookingError.set(
            Array.isArray(msg) ? msg.join(', ') : (msg ?? 'Could not save batch.'),
          );
        },
      });
  }

  confirmSeatBooking(batchId: string, seatNumber: number): void {
    const t = this.tutor();
    if (!t || this.bookingSeat()) return;
    const token = this.auth.accessToken();
    if (!token || token.startsWith('preview-')) {
      this.bookingError.set('Please sign in as a Parent / Guardian to book a seat.');
      return;
    }
    const batch = t.batches?.find((b) => b.batchId === batchId);
    this.pendingBookSeat.set({
      batchId,
      batchName: batch?.batchName ?? 'Tuition Batch',
      seatNumber,
    });
  }

  executeSeatBooking(): void {
    const t = this.tutor();
    const bs = this.pendingBookSeat();
    if (!t || !bs || this.bookingSeat()) return;
    this.bookingSeat.set(true);
    this.bookingError.set('');
    this.bookingMessage.set('');
    this.api
      .post<{ bookedSeatNumber: number; batches: TutorBatchView[] }>(
        `/tutors/${t.id}/batches/${bs.batchId}/book`,
        {
          seatNumber: bs.seatNumber,
          studentName: this.studentName().trim() || undefined,
        },
      )
      .subscribe({
        next: (res) => {
          this.bookingSeat.set(false);
          this.pendingBookSeat.set(null);
          this.selectedSeat.set(null);
          this.studentName.set('');
          this.tutor.set({ ...t, batches: res.batches });
          this.bookingMessage.set(
            `Seat S${res.bookedSeatNumber} confirmed! Please join from the tuition start date.`,
          );
          if (this.isOwnProfile()) {
            this.loadMetrics();
          }
          this.loadTutorById(t.id);
        },
        error: (err: { error?: { message?: string | string[] } }) => {
          this.bookingSeat.set(false);
          this.pendingBookSeat.set(null);
          const msg = err?.error?.message;
          this.bookingError.set(
            Array.isArray(msg) ? msg.join(', ') : (msg ?? 'Could not book seat.'),
          );
        },
      });
  }

  private loadMetrics(): void {
    this.api.get<TutorMetricsApiResponse>('/tutors/me/metrics').subscribe({
      next: (m) => this.metrics.set(m),
    });
  }

  activeBatchRoster(batchId: string) {
    return this.metrics()?.batchesRoster.find((r) => r.batchId === batchId) ?? null;
  }

  toggleAcceptingStudents(): void {
    const t = this.tutor();
    if (!t || this.togglingAccepting()) return;
    const next = t.isAcceptingStudents === false;
    this.togglingAccepting.set(true);
    this.api
      .patch<{ isAcceptingStudents: boolean }>('/tutors/accepting-students', {
        isAcceptingStudents: next,
      })
      .subscribe({
        next: (res) => {
          this.togglingAccepting.set(false);
          this.tutor.set({ ...t, isAcceptingStudents: res.isAcceptingStudents });
        },
        error: () => this.togglingAccepting.set(false),
      });
  }

  formatDatePart(raw?: string): string {
    if (!raw) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
      const d = new Date(raw);
      if (!Number.isNaN(d.getTime()) && raw.includes('T')) {
        const pad = (n: number) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      }
      return raw.slice(0, 10);
    }
    return '';
  }

  formatTimePart(raw?: string): string {
    if (!raw || !raw.includes('T')) return '';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  visibleReviews(reviews: TutorReviewView[]): TutorReviewView[] {
    return this.reviewsExpanded() ? reviews : reviews.slice(0, 3);
  }

  submitReview(): void {
    const t = this.tutor();
    if (!t || this.submittingReview()) return;
    this.submittingReview.set(true);
    this.reviewStatus.set('');
    this.api
      .post<{
        ratingAverage: number;
        ratingCount: number;
        reviews: TutorReviewView[];
      }>(`/tutors/${t.id}/reviews`, {
        rating: this.reviewRating(),
        comment: this.reviewComment().trim(),
      })
      .subscribe({
        next: (res) => {
          this.submittingReview.set(false);
          this.reviewComment.set('');
          this.tutor.set({
            ...t,
            ratingAverage: res.ratingAverage,
            ratingCount: res.ratingCount,
            reviews: res.reviews,
          });
          this.reviewStatus.set('Thank you! Your feedback has been published.');
        },
        error: () => this.submittingReview.set(false),
      });
  }

  calendarMonthLabel(): string {
    return this.calendarMonth().toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }

  shiftCalendarMonth(delta: number): void {
    const cur = this.calendarMonth();
    this.calendarMonth.set(new Date(cur.getFullYear(), cur.getMonth() + delta, 1));
  }

  calendarCells(): ({
    day: number;
    iso: string;
    openCount: number;
    blockedCount: number;
    bookedCount: number;
  } | null)[] {
    const monthStart = this.calendarMonth();
    const year = monthStart.getFullYear();
    const month = monthStart.getMonth();
    const firstWeekday = monthStart.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const slots = this.tutor()?.tuitionSlots ?? [];
    const pad = (n: number) => String(n).padStart(2, '0');

    const cells: ({
      day: number;
      iso: string;
      openCount: number;
      blockedCount: number;
      bookedCount: number;
    } | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${pad(month + 1)}-${pad(d)}`;
      const daySlots = slots.filter((s) => s.date === iso);
      cells.push({
        day: d,
        iso,
        openCount: daySlots.filter((s) => !s.bookedByParentId).length,
        blockedCount: this.blockedBatchesForDate(iso).length,
        bookedCount: daySlots.filter((s) => Boolean(s.bookedByParentId)).length,
      });
    }
    return cells;
  }

  blockedBatchesForDate(
    isoDate: string,
  ): { batchId: string; batchName: string; timeLabel: string }[] {
    const batches = this.tutor()?.batches ?? [];
    if (!isoDate) return [];
    const dayOfWeek = new Date(`${isoDate}T00:00:00`).getDay();
    const dayMap: [RegExp, number][] = [
      [/\bsun(?:day)?\b/i, 0],
      [/\bmon(?:day)?\b/i, 1],
      [/\btue(?:sday)?\b/i, 2],
      [/\bwed(?:nesday)?\b/i, 3],
      [/\bthu(?:rsday)?\b/i, 4],
      [/\bfri(?:day)?\b/i, 5],
      [/\bsat(?:urday)?\b/i, 6],
    ];

    const hits: { batchId: string; batchName: string; timeLabel: string }[] = [];
    for (const b of batches) {
      const activeFrom = b.tuitionStartDate || b.bookingStartDate || '';
      if (activeFrom && isoDate < activeFrom) continue;
      const sched = b.scheduleDays || '';
      const matchedDays = dayMap
        .filter(([rx]) => rx.test(sched))
        .map(([, d]) => d);
      if (!matchedDays.includes(dayOfWeek)) continue;
      const timeMatch = sched.match(/\b\d{1,2}:\d{2}\s*(?:AM|PM)?\b/i);
      hits.push({
        batchId: b.batchId,
        batchName: b.batchName,
        timeLabel: timeMatch?.[0] ?? sched,
      });
    }
    return hits;
  }

  googleCalendarReminderUrl(
    isoDate: string,
    batchName: string,
    timeLabel: string,
  ): string {
    const compactDate = isoDate.replace(/-/g, '');
    const title = encodeURIComponent(`Tuition: ${batchName} (${timeLabel})`);
    const details = encodeURIComponent(
      `TutorFinder scheduled batch reminder for ${batchName} at ${timeLabel}.`,
    );
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${compactDate}/${compactDate}&details=${details}`;
  }

  slotsForSelectedDate(): TuitionSlotView[] {
    const date = this.selectedCalendarDate();
    return (this.tutor()?.tuitionSlots ?? []).filter((s) => s.date === date);
  }

  addCalendarSlot(
    date: string,
    startTime: string,
    endTime: string,
    title: string,
  ): void {
    const t = this.tutor();
    if (!t || this.savingSlot()) return;
    this.savingSlot.set(true);
    this.calendarStatus.set('');
    this.api
      .post<{ tuitionSlots: TuitionSlotView[] }>('/tutors/calendar-slots', {
        date,
        startTime,
        endTime,
        title: title.trim() || 'Tuition Session',
      })
      .subscribe({
        next: (res) => {
          this.savingSlot.set(false);
          this.tutor.set({ ...t, tuitionSlots: res.tuitionSlots });
          this.calendarStatus.set(`Slot added on ${date} (${startTime} – ${endTime}).`);
        },
        error: () => this.savingSlot.set(false),
      });
  }

  deleteCalendarSlot(slotId: string): void {
    const t = this.tutor();
    if (!t) return;
    this.api
      .delete<{ tuitionSlots: TuitionSlotView[] }>(`/tutors/calendar-slots/${slotId}`)
      .subscribe({
        next: (res) => {
          this.tutor.set({ ...t, tuitionSlots: res.tuitionSlots });
        },
      });
  }

  bookCalendarSlot(slotId: string): void {
    const t = this.tutor();
    if (!t || this.bookingSlotId()) return;
    if (!this.auth.isAuthenticated()) {
      this.calendarStatus.set('Please sign in as a Guardian to book a tuition time.');
      return;
    }
    this.bookingSlotId.set(slotId);
    this.calendarStatus.set('');
    this.api
      .post<{ tuitionSlots: TuitionSlotView[]; bookedSlot?: TuitionSlotView }>(
        `/tutors/${t.id}/calendar-slots/${slotId}/book`,
        {},
      )
      .subscribe({
        next: (res) => {
          this.bookingSlotId.set(null);
          this.tutor.set({ ...t, tuitionSlots: res.tuitionSlots });
          this.calendarStatus.set(
            res.bookedSlot
              ? `Booked ${res.bookedSlot.date} (${res.bookedSlot.startTime} – ${res.bookedSlot.endTime})!`
              : 'Tuition time booked!',
          );
        },
        error: () => {
          this.bookingSlotId.set(null);
          this.calendarStatus.set('Could not book this slot — it may already be taken.');
        },
      });
  }

  saveCarryoverSchedule(batchId: string, carryoverAskDate: string): void {
    const t = this.tutor();
    if (!t || this.savingCarryoverSchedule()) return;
    this.savingCarryoverSchedule.set(true);
    this.bookingError.set('');
    this.carryoverNotice.set('');
    const carryoverAskIso = carryoverAskDate
      ? new Date(carryoverAskDate).toISOString()
      : '';
    this.api
      .patch<{ batches: TutorBatchView[]; carryoverAskDate: string }>(
        `/tutors/batches/${batchId}/carryover-schedule`,
        { carryoverAskDate, carryoverAskIso },
      )
      .subscribe({
        next: (res) => {
          this.savingCarryoverSchedule.set(false);
          this.tutor.set({ ...t, batches: res.batches });
          this.notifications.refresh();
          this.loadMetrics();
          this.carryoverNotice.set(
            res.carryoverAskDate
              ? 'Saved! Scheduled notification added to your bell.'
              : 'Schedule cleared.',
          );
        },
        error: (err: { error?: { message?: string } }) => {
          this.savingCarryoverSchedule.set(false);
          this.carryoverNotice.set(
            err?.error?.message ?? 'Could not save schedule — backend may still be deploying. Try again in a minute.',
          );
        },
      });
  }

  askCarryoverNow(batchId: string): void {
    const t = this.tutor();
    if (!t || this.askingCarryover()) return;
    this.askingCarryover.set(true);
    this.api
      .post<{ batches: TutorBatchView[]; notifiedCount: number }>(
        `/tutors/batches/${batchId}/ask-carryover`,
        {},
      )
      .subscribe({
        next: (res) => {
          this.askingCarryover.set(false);
          this.tutor.set({ ...t, batches: res.batches });
          this.bookingMessage.set(
            `Carryover Yes/No poll sent to ${res.notifiedCount} enrolled guardian(s).`,
          );
        },
        error: () => this.askingCarryover.set(false),
      });
  }

  respondCarryover(
    tutorId: string,
    batchId: string,
    decision: 'YES' | 'NO',
  ): void {
    const t = this.tutor();
    if (!t || this.respondingCarryover()) return;
    this.respondingCarryover.set(true);
    this.bookingError.set('');
    this.api
      .post<{
        batches: TutorBatchView[];
        decision: 'YES' | 'NO';
        targetBatchName?: string;
        assignedSeatNumber?: number | null;
      }>(`/tutors/${tutorId}/batches/${batchId}/carryover-response`, { decision })
      .subscribe({
        next: (res) => {
          this.respondingCarryover.set(false);
          this.tutor.set({ ...t, batches: res.batches });
          this.bookingMessage.set(
            res.decision === 'YES'
              ? `Carryover confirmed! Seat S${res.assignedSeatNumber} has been automatically booked in ${res.targetBatchName}.`
              : 'Your No response has been recorded.',
          );
        },
        error: (err: { error?: { message?: string } }) => {
          this.respondingCarryover.set(false);
          this.bookingError.set(
            err?.error?.message ?? 'Only enrolled guardians in this batch can respond.',
          );
        },
      });
  }

  requestPromoteSeat(
    batch: TutorBatchView,
    seatNumber: number,
    studentName: string,
  ): void {
    if (this.promotingSeat() !== null) return;
    const src = `${batch.classLevel ?? ''} ${batch.batchName}`;
    const numMatch = src.match(/\b(?:class|std|grade)?\s*(1[0-2]|[1-9])\b/i)
      ?? src.match(/\bclass(1[0-2]|[1-9])\b/i);
    let nextClass = 'Class 12';
    if (numMatch?.[1]) {
      const n = Number(numMatch[1]);
      nextClass = n < 12 ? `Class ${n + 1}` : 'Competitive / UG';
    } else if (/\bukg\b/i.test(src)) {
      nextClass = 'Class 1';
    } else if (/\blkg\b/i.test(src)) {
      nextClass = 'UKG';
    }
    this.promoTargetClass.set(nextClass);
    this.pendingPromote.set({
      fromBatchId: batch.batchId,
      fromBatchName: batch.batchName,
      seatNumber,
      studentName,
    });
  }

  confirmPromoteSeat(): void {
    const promo = this.pendingPromote();
    const t = this.tutor();
    if (!promo || !t || this.promotingSeat() !== null) return;
    this.promotingSeat.set(promo.seatNumber);
    this.api
      .post<{
        batches: TutorBatchView[];
        promotion: {
          studentName: string;
          targetBatchName: string;
          assignedSeatNumber: number;
          nextClassLevel: string;
        };
      }>(
        `/tutors/batches/${promo.fromBatchId}/seats/${promo.seatNumber}/promote`,
        { targetClassLevel: this.promoTargetClass() },
      )
      .subscribe({
        next: (res) => {
          this.promotingSeat.set(null);
          this.pendingPromote.set(null);
          this.tutor.set({ ...t, batches: res.batches });
          this.loadMetrics();
          this.bookingMessage.set(
            `${res.promotion.studentName} promoted to ${res.promotion.targetBatchName} (Seat S${res.promotion.assignedSeatNumber}).`,
          );
        },
        error: () => {
          this.promotingSeat.set(null);
          this.pendingPromote.set(null);
        },
      });
  }

  requestReleaseSeat(
    batchId: string,
    batchName: string,
    seatNumber: number,
    studentName: string,
  ): void {
    if (this.releasingSeat() !== null) return;
    this.pendingRelease.set({ batchId, batchName, seatNumber, studentName });
  }

  confirmReleaseSeat(): void {
    const rel = this.pendingRelease();
    const t = this.tutor();
    if (!rel || !t || this.releasingSeat() !== null) return;
    this.releasingSeat.set(rel.seatNumber);
    this.api
      .delete<TutorBatchView[]>(
        `/tutors/batches/${rel.batchId}/seats/${rel.seatNumber}`,
      )
      .subscribe({
        next: (batches) => {
          this.releasingSeat.set(null);
          this.pendingRelease.set(null);
          this.tutor.set({ ...t, batches });
          this.loadMetrics();
          this.bookingMessage.set(`Seat S${rel.seatNumber} released.`);
        },
        error: () => {
          this.releasingSeat.set(null);
          this.pendingRelease.set(null);
        },
      });
  }

  sendBatchAnnouncement(batchId: string): void {
    const t = this.tutor();
    const message = this.batchNoticeText().trim();
    if (!t || message.length < 3 || this.sendingNotice()) return;
    this.sendingNotice.set(true);
    this.noticeStatus.set('');
    this.api
      .post<{ notifiedCount: number; batches: TutorBatchView[] }>(
        `/tutors/batches/${batchId}/announce`,
        { message },
      )
      .subscribe({
        next: (res) => {
          this.sendingNotice.set(false);
          this.batchNoticeText.set('');
          this.tutor.set({ ...t, batches: res.batches });
          this.noticeStatus.set(
            `Notice sent to ${res.notifiedCount} enrolled parent(s).`,
          );
        },
        error: () => this.sendingNotice.set(false),
      });
  }

  joinBatchWaitlist(batchId: string): void {
    const t = this.tutor();
    if (!t || this.joiningWaitlist()) return;
    const token = this.auth.accessToken();
    if (!token || token.startsWith('preview-')) {
      this.bookingError.set('Please sign in as a Parent / Guardian to join the waitlist.');
      return;
    }
    this.joiningWaitlist.set(true);
    this.api
      .post<{ joined: boolean; waitlistCount: number }>(
        `/tutors/${t.id}/batches/${batchId}/waitlist`,
        {},
      )
      .subscribe({
        next: () => {
          this.joiningWaitlist.set(false);
          this.joinedWaitlistBatchId.set(batchId);
        },
        error: () => this.joiningWaitlist.set(false),
      });
  }

  onViewerLocationChanged(coords: { lat: number; lng: number }): void {
    this.viewerCoords.set(coords);
  }

  detectViewerLocation(): void {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      this.viewerCoords.set(coords);
      this.auth.updateUserLocation(coords.lat, coords.lng);
    });
  }

  estimateEta(distanceKm: number, speedKmh: number): string {
    const mins = Math.max(2, Math.round((distanceKm / speedKmh) * 60) + 2);
    if (mins < 60) return `~${mins} min`;
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    return rem ? `~${hrs}h ${rem}m` : `~${hrs}h`;
  }

  googleMapsDirectionsUrl(t: TutorCard): string {
    const mode =
      this.travelModes.find((m) => m.id === this.selectedTravelMode())?.gmaps ??
      'driving';
    const v = this.viewerCoords();
    const originPart = v ? `&origin=${v.lat},${v.lng}` : '';
    return `https://www.google.com/maps/dir/?api=1${originPart}&destination=${t.lat},${t.lng}&travelmode=${mode}`;
  }

  submitEnquiry(): void {
    const t = this.tutor();
    if (!t || this.form.invalid || this.sendingEnquiry()) return;
    const token = this.auth.accessToken();
    if (!token || token.startsWith('preview-')) {
      this.enquiryError.set('Please sign in as a Parent / Guardian to send an enquiry.');
      return;
    }

    const v = this.form.getRawValue();
    this.sendingEnquiry.set(true);
    this.enquiryError.set('');

    this.api
      .post<{ enquiry: { _id: string }; wasMasked: boolean }>('/enquiries', {
        tutorId: t.id,
        subject: v.subject,
        classLevel: v.classLevel,
        arrangement: v.arrangement,
        message: v.message,
      })
      .subscribe({
        next: (res) => {
          this.sendingEnquiry.set(false);
          this.createdEnquiryId.set(res.enquiry._id);
          if (res.wasMasked) {
            this.maskedNotice.set(
              'Enquiry sent! Personal phone/email/links were masked until admission is confirmed.',
            );
          }
          this.catalog.addEnquiry({
            tutorId: t.id,
            tutorName: t.displayName,
            subject: v.subject,
            classLevel: v.classLevel,
            arrangement: v.arrangement,
            message: v.message,
            quotedFee: t.startingFee,
          });
          this.submitted.set(true);
        },
        error: (err: { error?: { message?: string | string[] } }) => {
          this.sendingEnquiry.set(false);
          const msg = err?.error?.message;
          this.enquiryError.set(
            Array.isArray(msg)
              ? msg.join(', ')
              : (msg ?? 'Could not send enquiry. Please try again.'),
          );
        },
      });
  }
}
