import { Component, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  BatchGenderMode,
  BatchSize,
  TeachingArrangement,
  TutorCommitment,
  TutorOccupation,
} from '@tutorfinder/contracts';
import { ApiService } from '../../core/services/api.service';
import { AuthStore } from '../../core/services/auth.store';
import {
  INDIA_STATES,
  INDIA_STATES_CITIES,
} from '../../core/constants/india-locations';
import { TutorCatalogService } from '../../core/services/tutor-catalog.service';
import { NearbyTutorsMapComponent } from '../../shared/components/nearby-tutors-map.component';
import { StateBannerComponent } from '../../shared/components/state-banner.component';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

@Component({
  selector: 'tf-tutor-onboarding',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, StateBannerComponent, NearbyTutorsMapComponent],
  template: `
    <section class="wrap page">
      <div class="card wizard">
        <span class="eyebrow">Tutor Onboarding · Step {{ step() }} of 4</span>
        <h1>Set up your tutor profile</h1>
        <p class="muted">
          Complete all details to submit for administrator verification. Only approved profiles appear publicly.
        </p>

        <div class="steps" aria-label="Onboarding progress">
          @for (s of [1, 2, 3, 4]; track s) {
            <div class="step" [class.done]="step() >= s"></div>
          }
        </div>

        @if (errorMessage()) {
          <tf-state-banner kind="error" title="Could not save tutor profile" [message]="errorMessage()" />
        }

        @if (submitted()) {
          <tf-state-banner
            kind="empty"
            title="Profile submitted for verification"
            message="Status is now PENDING_VERIFICATION. Your listing becomes publicly discoverable once an admin approves it."
          />
          <div class="actions">
            <a routerLink="/tutor/dashboard" class="btn btn-primary">Go to Tutor Dashboard</a>
          </div>
        } @else {
          <form [formGroup]="form" (ngSubmit)="submit()">
            @if (step() === 1) {
              <h2>1. Profile photo, schooling &amp; work status</h2>

              <div class="photo-row">
                @if (photoPreview()) {
                  <img [src]="photoPreview()!" alt="Tutor profile preview" class="avatar-img" />
                } @else {
                  <div class="avatar-placeholder">Photo</div>
                }
                <div class="photo-controls">
                  <label class="upload-label">
                    <span>Profile picture (JPG, PNG, WebP · max 2 MB)</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      class="field"
                      (change)="onPhotoSelected($event)"
                    />
                  </label>
                  @if (photoError()) {
                    <span class="error-text">{{ photoError() }}</span>
                  }
                </div>
              </div>

              <div class="two-col">
                <label>
                  <span>Full display name</span>
                  <input formControlName="displayName" class="field" placeholder="Your full name" />
                </label>
                <label>
                  <span>Years of teaching experience</span>
                  <input type="number" formControlName="yearsExperience" class="field" min="0" max="60" />
                </label>
              </div>

              <div class="two-col">
                <label>
                  <span>Schooling / Institution name</span>
                  <input
                    formControlName="schooling"
                    class="field"
                    placeholder="e.g. St. Xavier's, DPS, Calcutta University"
                  />
                </label>
                <label>
                  <span>Highest qualification</span>
                  <select formControlName="qualification" class="field">
                    <option value="">Select qualification</option>
                    @for (q of qualificationOptions; track q) {
                      <option [value]="q">{{ q }}</option>
                    }
                  </select>
                </label>
              </div>

              <div class="two-col">
                <label>
                  <span>Tuition is my</span>
                  <select formControlName="commitment" class="field">
                    <option [value]="TutorCommitment.FULL_TIME">Full-time job</option>
                    <option [value]="TutorCommitment.PART_TIME">Part-time job</option>
                  </select>
                </label>

                @if (form.controls.commitment.value === TutorCommitment.PART_TIME) {
                  <label>
                    <span>Current occupation / status</span>
                    <select formControlName="partTimeOccupation" class="field">
                      <option [value]="TutorOccupation.SCHOOL_TEACHER">School teacher</option>
                      <option [value]="TutorOccupation.COLLEGE_LECTURER">College lecturer / faculty</option>
                      <option [value]="TutorOccupation.SOFTWARE_ENGINEER">Software engineer</option>
                      <option [value]="TutorOccupation.CORPORATE_PROFESSIONAL">Corporate professional</option>
                      <option [value]="TutorOccupation.GOVERNMENT_EMPLOYEE">Government employee</option>
                      <option [value]="TutorOccupation.ASPIRANT_STUDENT">Aspirant / College student</option>
                      <option [value]="TutorOccupation.OTHER">Other (specify)</option>
                    </select>
                  </label>
                }
              </div>

              @if (
                form.controls.commitment.value === TutorCommitment.PART_TIME &&
                form.controls.partTimeOccupation.value === TutorOccupation.OTHER
              ) {
                <label>
                  <span>Specific job title</span>
                  <input formControlName="customJobTitle" class="field" placeholder="e.g. Research Scholar / Architect" />
                </label>
              }
            } @else if (step() === 2) {
              <h2>2. Subjects, teaching mode, fees &amp; batch preferences</h2>

              <div class="two-col">
                <div class="group-box">
                  <span class="label-title">Subjects taught</span>
                  <select class="field" (change)="addMulti('subjects', $event)">
                    <option value="">+ Add subject</option>
                    @for (s of catalog.subjects; track s) {
                      <option [value]="s" [disabled]="selectedList('subjects').includes(s)">{{ s }}</option>
                    }
                  </select>
                  <div class="chip-grid">
                    @for (s of selectedList('subjects'); track s) {
                      <button type="button" class="selected-chip" (click)="removeMulti('subjects', s)">
                        {{ s }} ×
                      </button>
                    }
                  </div>
                </div>

                <div class="group-box">
                  <span class="label-title">Classes</span>
                  <select class="field" (change)="addMulti('classes', $event)">
                    <option value="">+ Add class</option>
                    @for (c of catalog.classes; track c) {
                      <option [value]="c" [disabled]="selectedList('classes').includes(c)">{{ c }}</option>
                    }
                  </select>
                  <div class="chip-grid">
                    @for (c of selectedList('classes'); track c) {
                      <button type="button" class="selected-chip" (click)="removeMulti('classes', c)">
                        {{ c }} ×
                      </button>
                    }
                  </div>
                </div>
              </div>

              <div class="two-col">
                <div class="group-box">
                  <span class="label-title">Education boards</span>
                  <select class="field" (change)="addMulti('boards', $event)">
                    <option value="">+ Add board</option>
                    @for (b of catalog.boards; track b) {
                      <option [value]="b" [disabled]="selectedList('boards').includes(b)">{{ b }}</option>
                    }
                  </select>
                  <div class="chip-grid">
                    @for (b of selectedList('boards'); track b) {
                      <button type="button" class="selected-chip" (click)="removeMulti('boards', b)">
                        {{ b }} ×
                      </button>
                    }
                  </div>
                </div>
                <label>
                  <span>Teaching mode</span>
                  <select formControlName="teachingMode" class="field">
                    <option value="HOME_VISIT">Home tutor (visit student)</option>
                    <option value="TUTOR_LOCATION">Distance / Tutor location (student visits)</option>
                    <option value="BOTH">Comfortable in both</option>
                  </select>
                </label>
              </div>

              <div class="two-col">
                <label>
                  <span>Fee amount (₹)</span>
                  <input type="number" formControlName="feeAmount" class="field" min="0" />
                </label>
                <label>
                  <span>Billing unit</span>
                  <select formControlName="billingUnit" class="field">
                    <option value="MONTHLY">Per month</option>
                    <option value="PER_SESSION">Per session</option>
                    <option value="HOURLY">Per hour</option>
                  </select>
                </label>
              </div>

              <div class="group-box">
                <span class="label-title">Batch groups offered</span>
                <div class="chip-grid">
                  <label class="check-chip">
                    <input type="checkbox" formControlName="batchSmall" />
                    <span>Small group batches</span>
                  </label>
                  <label class="check-chip">
                    <input type="checkbox" formControlName="batchMedium" />
                    <span>Medium group batches</span>
                  </label>
                  <label class="check-chip">
                    <input type="checkbox" formControlName="batchLarge" />
                    <span>Large group batches</span>
                  </label>
                </div>
              </div>

              <div class="two-col">
                <label>
                  <span>Batch gender preference</span>
                  <select formControlName="batchGenderMode" class="field">
                    <option [value]="BatchGenderMode.CO_ED">Co-ed batches</option>
                    <option [value]="BatchGenderMode.BOYS_ONLY">Boys' batches only</option>
                    <option [value]="BatchGenderMode.GIRLS_ONLY">Girls' batches only</option>
                    <option [value]="BatchGenderMode.SEPARATE_BATCHES">Separate boys' &amp; girls' batches</option>
                  </select>
                </label>
                <label>
                  <span>Available time slot</span>
                  <select formControlName="availableTimeSlot" class="field">
                    <option value="Morning (6 AM – 9 AM)">Morning (6 AM – 9 AM)</option>
                    <option value="Morning (9 AM – 12 PM)">Morning (9 AM – 12 PM)</option>
                    <option value="Afternoon (2 PM – 5 PM)">Afternoon (2 PM – 5 PM)</option>
                    <option value="Evening (5 PM – 8 PM)">Evening (5 PM – 8 PM)</option>
                    <option value="Late Evening (8 PM – 10 PM)">Late Evening (8 PM – 10 PM)</option>
                    <option value="Flexible / Weekends">Flexible / Weekends</option>
                  </select>
                </label>
              </div>

              <div class="group-box batch-setup">
                <span class="label-title">Initial Batch &amp; Seat Booking Setup (admission open for first 3 months · students join from start date)</span>
                <div class="two-col">
                  <label>
                    <span>Batch name</span>
                    <input formControlName="batchName" class="field" placeholder="e.g. Evening Class 10 Batch" />
                  </label>
                  <label>
                    <span>Classes per week</span>
                    <select formControlName="daysPerWeek" class="field">
                      <option [value]="1">1 day / week</option>
                      <option [value]="2">2 days / week</option>
                      <option [value]="3">3 days / week</option>
                      <option [value]="4">4 days / week</option>
                      <option [value]="5">5 days / week</option>
                      <option [value]="6">6 days / week</option>
                    </select>
                  </label>
                </div>
                <div class="two-col">
                  <label>
                    <span>Schedule days &amp; time</span>
                    <input formControlName="scheduleDays" class="field" placeholder="e.g. Mon, Thu · 6:00 PM" />
                  </label>
                  <label>
                    <span>Seat booking start date</span>
                    <input type="date" formControlName="bookingStartDate" class="field" />
                  </label>
                </div>
                <div class="two-col">
                  <label>
                    <span>Existing carryover students (blocked seats)</span>
                    <input type="number" formControlName="carryoverCount" min="0" max="200" class="field" />
                  </label>
                  <label>
                    <span>New seats to open for booking</span>
                    <input type="number" formControlName="newSeatsToAdd" min="0" max="200" class="field" />
                  </label>
                </div>
              </div>
            } @else if (step() === 3) {
              <h2>3. Teaching location &amp; service radius</h2>

              <div class="loc-toolbar">
                <button type="button" class="btn btn-outline" (click)="requestLocation()">
                  {{ locationStatus() === 'granted' ? 'Location detected' : 'Allow my location' }}
                </button>
                <span class="muted small">
                  Exact address stays private — public discovery shows ~300 m approximate area only.
                </span>
              </div>

              <div class="three-col">
                <label>
                  <span>State</span>
                  <select formControlName="state" class="field">
                    <option value="">Select state</option>
                    @for (s of states; track s) {
                      <option [value]="s">{{ s }}</option>
                    }
                  </select>
                </label>
                <label>
                  <span>City</span>
                  <select formControlName="city" class="field">
                    <option value="">Select city</option>
                    @for (c of cityOptions(); track c) {
                      <option [value]="c">{{ c }}</option>
                    }
                  </select>
                </label>
                <label>
                  <span>Pincode</span>
                  <input formControlName="pincode" maxlength="6" inputmode="numeric" class="field" placeholder="6-digit pincode" />
                </label>
              </div>
              <div class="two-col">
                <label>
                  <span>Locality / Area</span>
                  <input
                    formControlName="areaLabel"
                    class="field"
                    placeholder="Detected or enter your area"
                  />
                </label>
                <label>
                  <span>Service radius: {{ form.controls.radiusKm.value }} km</span>
                  <input type="range" formControlName="radiusKm" min="1" max="20" />
                </label>
              </div>

              <tf-nearby-tutors-map
                [centerLat]="coords().lat"
                [centerLng]="coords().lng"
                [radiusKm]="form.controls.radiusKm.value"
                [height]="260"
                [tutors]="[]"
                (centerChanged)="onMapPinMoved($event)"
              />
              <span class="muted small">Tap anywhere on the map to adjust your approximate teaching location.</span>
            } @else {
              <h2>4. Verification documents &amp; submit</h2>
              <div class="notice">
                <strong>Privacy &amp; verification notice:</strong> Identity &amp; qualification documents are stored privately and visible only to you and authorized administrators. Verification confirms document review only — not a criminal background check or guaranteed outcome.
              </div>
              <label>
                <span>Upload ID / qualification document (PDF, JPG, PNG · max 5 MB)</span>
                <input type="file" class="field" accept=".pdf,.jpg,.jpeg,.png" />
              </label>
              <div class="ai-box">
                <div class="ai-head">
                  <div>
                    <span class="ai-badge">AI Bio Assistant</span>
                    <h3>Write your short description with AI</h3>
                  </div>
                  <select
                    class="field tone-select"
                    [value]="aiTone()"
                    (change)="aiTone.set($any($event.target).value)"
                  >
                    <option value="professional">Professional tone</option>
                    <option value="warm">Warm &amp; parent-friendly</option>
                    <option value="concise">Concise</option>
                  </select>
                </div>
                <label>
                  <span>Key points to highlight (optional)</span>
                  <input
                    type="text"
                    class="field"
                    [value]="aiKeyPoints()"
                    (input)="aiKeyPoints.set($any($event.target).value)"
                    placeholder="e.g. Concept-first teaching, weekly mock tests, 95%+ board results"
                  />
                </label>
                <div class="ai-actions">
                  <button
                    type="button"
                    class="btn btn-outline"
                    [disabled]="generatingBio()"
                    (click)="generateBioWithAi()"
                  >
                    {{ generatingBio() ? 'Generating...' : '✨ Generate Description with AI' }}
                  </button>
                  <span class="muted small">Uses your qualification, subjects, classes &amp; highlights above.</span>
                </div>
              </div>

              <div class="editor-wrap">
                <div class="editor-head">
                  <span>Short description (shown on your public profile)</span>
                  <span class="muted small">{{ bioLength() }} / 1500 chars</span>
                </div>
                <div class="editor-toolbar" role="toolbar" aria-label="Text formatting">
                  <button type="button" class="tool-btn" (click)="execFormat('bold')"><strong>B</strong></button>
                  <button type="button" class="tool-btn" (click)="execFormat('italic')"><em>I</em></button>
                  <button type="button" class="tool-btn" (click)="execFormat('insertUnorderedList')">• List</button>
                  <button type="button" class="tool-btn" (click)="execFormat('removeFormat')">Clear</button>
                </div>
                <div
                  #bioEditor
                  class="rich-editor"
                  contenteditable="true"
                  role="textbox"
                  aria-multiline="true"
                  data-placeholder="Share your teaching style, strengths, and achievements — or click Generate Description with AI above..."
                  (input)="onEditorInput()"
                ></div>
              </div>
            }

            <div class="actions">
              @if (step() > 1) {
                <button type="button" class="btn btn-outline" (click)="step.set(step() - 1)">Back</button>
              }
              @if (step() < 4) {
                <button type="button" class="btn btn-primary" (click)="nextStep()">Next step</button>
              } @else {
                <button type="submit" class="btn btn-primary" [disabled]="form.invalid || saving()">
                  {{ saving() ? 'Saving...' : 'Submit & Publish Profile' }}
                </button>
              }
            </div>
          </form>
        }
      </div>
    </section>
  `,
  styles: `
    .page { padding-top: 32px; padding-bottom: 48px; }
    .wizard { max-width: 760px; margin: 0 auto; padding: 30px; box-shadow: var(--shadow); display: grid; gap: 14px; }
    .eyebrow { display: inline-block; width: fit-content; background: var(--purple-soft); color: var(--purple); padding: 5px 10px; border-radius: 20px; font-size: 11px; font-weight: 800; }
    h1 { font-size: 28px; }
    h2 { font-size: 18px; margin-bottom: 4px; }
    .steps { display: flex; gap: 8px; margin: 6px 0 10px; }
    .step { height: 6px; flex: 1; border-radius: 6px; background: var(--line); }
    .step.done { background: var(--purple); }
    form { display: grid; gap: 14px; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .three-col { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; }
    label { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 700; }
    .field { width: 100%; border: 1px solid var(--line); border-radius: 10px; padding: 10px; background: var(--white); color: var(--ink); }
    .photo-row { display: flex; gap: 16px; align-items: center; flex-wrap: wrap; }
    .avatar-img, .avatar-placeholder { width: 78px; height: 78px; border-radius: 20px; object-fit: cover; border: 1px solid var(--line); flex-shrink: 0; }
    .avatar-placeholder { display: grid; place-items: center; background: var(--purple-soft); color: var(--purple); font-weight: 800; font-size: 12px; }
    .photo-controls { flex: 1; display: grid; gap: 6px; min-width: 220px; }
    .error-text { color: var(--danger); font-size: 12px; font-weight: 600; }
    .group-box { display: grid; gap: 8px; }
    .label-title { font-size: 12px; font-weight: 700; }
    .chip-grid { display: flex; gap: 10px; flex-wrap: wrap; }
    .batch-setup { border: 1px solid var(--line); border-radius: 12px; padding: 14px; background: var(--bg); }
    .check-chip { flex-direction: row; align-items: center; gap: 7px; border: 1px solid var(--line); border-radius: 10px; padding: 9px 12px; background: var(--bg); font-weight: 600; cursor: pointer; }
    .selected-chip { border: 1px solid #d9d5ff; background: var(--purple-soft); color: var(--purple); border-radius: 20px; padding: 5px 11px; font-size: 12px; font-weight: 700; cursor: pointer; }
    .loc-toolbar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .notice { background: var(--purple-soft); border: 1px solid #d9d5ff; color: #3c349e; padding: 12px; border-radius: 12px; font-size: 12px; }
    .ai-box { border: 1px solid #d9d5ff; background: var(--purple-soft); border-radius: 14px; padding: 14px; display: grid; gap: 10px; }
    .ai-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
    .ai-head h3 { font-size: 15px; margin: 4px 0 0; }
    .ai-badge { display: inline-block; background: var(--purple); color: var(--white); font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 20px; text-transform: uppercase; letter-spacing: 0.04em; }
    .tone-select { width: auto; min-width: 170px; }
    .ai-actions { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .editor-wrap { display: grid; gap: 6px; }
    .editor-head { display: flex; justify-content: space-between; align-items: center; font-size: 12px; font-weight: 700; }
    .editor-toolbar { display: flex; gap: 6px; padding: 6px; background: var(--bg); border: 1px solid var(--line); border-bottom: 0; border-radius: 10px 10px 0 0; }
    .tool-btn { border: 1px solid var(--line); background: var(--white); border-radius: 7px; padding: 4px 10px; font-size: 12px; cursor: pointer; }
    .tool-btn:hover { border-color: var(--purple); color: var(--purple); }
    .rich-editor { min-height: 130px; border: 1px solid var(--line); border-radius: 0 0 10px 10px; padding: 12px; background: var(--white); color: var(--ink); font-size: 14px; line-height: 1.55; outline: none; }
    .rich-editor:focus { border-color: var(--purple); }
    .rich-editor:empty::before { content: attr(data-placeholder); color: var(--muted); }
    .actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px; }
    .small { font-size: 12px; }
    .muted { color: var(--muted); }
    @media (max-width: 640px) { .two-col, .three-col { grid-template-columns: 1fr; } }
  `,
})
export class TutorOnboardingComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthStore);
  readonly catalog = inject(TutorCatalogService);
  private readonly router = inject(Router);

  readonly TutorCommitment = TutorCommitment;
  readonly TutorOccupation = TutorOccupation;
  readonly BatchGenderMode = BatchGenderMode;
  readonly states = INDIA_STATES;
  readonly qualificationOptions = [
    '10th Pass (Secondary)',
    '12th Pass (Higher Secondary)',
    'Undergraduate (Pursuing)',
    'B.A. / B.Com / B.Sc.',
    'B.Tech / B.E.',
    'B.Ed.',
    'M.A. / M.Com / M.Sc.',
    'M.Tech / M.E.',
    'Ph.D. / Doctorate',
    'Other',
  ];
  readonly detectedCity = signal('');

  @ViewChild('bioEditor') bioEditorRef?: ElementRef<HTMLDivElement>;

  readonly step = signal(1);
  readonly submitted = signal(false);
  readonly saving = signal(false);
  readonly generatingBio = signal(false);
  readonly aiKeyPoints = signal('');
  readonly aiTone = signal<'professional' | 'warm' | 'concise'>('professional');
  readonly errorMessage = signal('');
  readonly photoPreview = signal<string | null>(null);
  readonly photoError = signal('');
  readonly locationStatus = signal<'idle' | 'granted' | 'denied'>('idle');
  readonly coords = signal<{ lat: number; lng: number }>({
    lat: this.auth.user()?.defaultLat ?? 22.5726,
    lng: this.auth.user()?.defaultLng ?? 88.3639,
  });

  readonly form = this.fb.nonNullable.group({
    displayName: [this.auth.user()?.fullName ?? '', Validators.required],
    yearsExperience: [0, Validators.required],
    schooling: ['', Validators.required],
    qualification: ['', Validators.required],
    commitment: [TutorCommitment.FULL_TIME, Validators.required],
    partTimeOccupation: [TutorOccupation.ASPIRANT_STUDENT],
    customJobTitle: [''],
    subjects: ['', Validators.required],
    classes: ['', Validators.required],
    boards: ['CBSE, ICSE', Validators.required],
    teachingMode: ['BOTH', Validators.required],
    feeAmount: [4000, Validators.required],
    billingUnit: ['MONTHLY', Validators.required],
    batchSmall: [true],
    batchMedium: [false],
    batchLarge: [false],
    batchGenderMode: [BatchGenderMode.CO_ED, Validators.required],
    availableTimeSlot: ['Evening (5 PM – 8 PM)', Validators.required],
    batchName: ['Regular Tuition Batch'],
    daysPerWeek: [2],
    scheduleDays: ['Mon, Thu · 6:00 PM'],
    bookingStartDate: [new Date().toISOString().slice(0, 10)],
    carryoverCount: [0],
    newSeatsToAdd: [6],
    state: [this.auth.user()?.state ?? ''],
    city: [this.auth.user()?.city ?? ''],
    pincode: [this.auth.user()?.pincode ?? '', [Validators.pattern(/^\d{6}$/)]],
    areaLabel: [''],
    radiusKm: [5],
    bio: [''],
  });

  constructor() {
    const token = this.auth.accessToken();
    if (token && !token.startsWith('preview-')) {
      this.api.get<{
        displayName?: string;
        yearsExperience?: number;
        schooling?: string;
        qualifications?: string[];
        commitment?: TutorCommitment;
        partTimeOccupation?: TutorOccupation | null;
        customJobTitle?: string;
        profilePhotoUrl?: string;
        subjects?: string[];
        classes?: string[];
        boards?: string[];
        arrangements?: TeachingArrangement[];
        batchSizes?: BatchSize[];
        batchGenderMode?: BatchGenderMode;
        availableTimeSlots?: string[];
        fees?: { amount: number; billingUnit: string }[];
        areaLabel?: string;
        serviceRadiusKm?: number;
        bio?: string;
        batches?: {
          batchName: string;
          daysPerWeek: number;
          scheduleDays: string;
          bookingStartDate: string;
          carryoverCount: number;
          newSeatsToAdd: number;
        }[];
      }>('/tutors/me').subscribe({
        next: (doc) => {
          if (doc.profilePhotoUrl) {
            this.photoPreview.set(doc.profilePhotoUrl);
          }
          const arrangements = doc.arrangements ?? [];
          const teachingMode =
            arrangements.includes(TeachingArrangement.HOME_VISIT) &&
            arrangements.includes(TeachingArrangement.TUTOR_LOCATION)
              ? 'BOTH'
              : arrangements[0] === TeachingArrangement.TUTOR_LOCATION
                ? 'TUTOR_LOCATION'
                : 'HOME_VISIT';
          const firstBatch = doc.batches?.[0];
          this.form.patchValue({
            displayName: doc.displayName ?? this.form.controls.displayName.value,
            yearsExperience: doc.yearsExperience ?? 0,
            schooling: doc.schooling ?? '',
            qualification: doc.qualifications?.[0] ?? '',
            commitment: doc.commitment ?? TutorCommitment.FULL_TIME,
            partTimeOccupation: doc.partTimeOccupation ?? TutorOccupation.ASPIRANT_STUDENT,
            customJobTitle: doc.customJobTitle ?? '',
            subjects: (doc.subjects ?? []).join(', '),
            classes: (doc.classes ?? []).join(', '),
            boards: (doc.boards ?? []).join(', ') || 'CBSE, ICSE',
            teachingMode,
            feeAmount: doc.fees?.[0]?.amount ?? 4000,
            billingUnit: doc.fees?.[0]?.billingUnit ?? 'MONTHLY',
            batchSmall: doc.batchSizes?.includes(BatchSize.SMALL_GROUP) ?? true,
            batchMedium: doc.batchSizes?.includes(BatchSize.MEDIUM_GROUP) ?? false,
            batchLarge: doc.batchSizes?.includes(BatchSize.LARGE_GROUP) ?? false,
            batchGenderMode: doc.batchGenderMode ?? BatchGenderMode.CO_ED,
            availableTimeSlot: doc.availableTimeSlots?.[0] ?? 'Evening (5 PM – 8 PM)',
            areaLabel: doc.areaLabel ?? '',
            radiusKm: doc.serviceRadiusKm ?? 5,
            bio: doc.bio ?? '',
            ...(firstBatch
              ? {
                  batchName: firstBatch.batchName,
                  daysPerWeek: firstBatch.daysPerWeek,
                  scheduleDays: firstBatch.scheduleDays,
                  bookingStartDate: firstBatch.bookingStartDate,
                  carryoverCount: firstBatch.carryoverCount,
                  newSeatsToAdd: firstBatch.newSeatsToAdd,
                }
              : {}),
          });
        },
        error: () => {
          // New tutor — keep defaults
        },
      });
    }
  }

  nextStep(): void {
    const next = this.step() + 1;
    this.step.set(next);
    if (next === 4) {
      setTimeout(() => {
        if (this.bioEditorRef && this.form.controls.bio.value) {
          this.bioEditorRef.nativeElement.innerHTML = this.form.controls.bio.value;
        }
      });
    }
  }

  bioLength(): number {
    return (this.form.controls.bio.value ?? '').replace(/<[^>]*>/g, '').length;
  }

  onEditorInput(): void {
    const html = this.bioEditorRef?.nativeElement.innerHTML ?? '';
    this.form.controls.bio.setValue(html.slice(0, 1500));
  }

  execFormat(command: 'bold' | 'italic' | 'insertUnorderedList' | 'removeFormat'): void {
    if (!this.bioEditorRef) return;
    this.bioEditorRef.nativeElement.focus();
    document.execCommand(command, false);
    this.onEditorInput();
  }

  generateBioWithAi(): void {
    if (this.generatingBio()) return;
    const v = this.form.getRawValue();
    this.generatingBio.set(true);
    this.api
      .post<{ html: string }>('/tutors/generate-bio', {
        displayName: v.displayName.trim() || undefined,
        qualification: v.qualification || undefined,
        schooling: v.schooling.trim() || undefined,
        yearsExperience: Number(v.yearsExperience) || 0,
        subjects: this.selectedList('subjects'),
        classes: this.selectedList('classes'),
        boards: this.selectedList('boards'),
        teachingMode: v.teachingMode,
        keyPoints: this.aiKeyPoints().trim() || undefined,
        tone: this.aiTone(),
      })
      .subscribe({
        next: (res) => {
          this.generatingBio.set(false);
          const html = (res.html ?? '').slice(0, 1500);
          this.form.controls.bio.setValue(html);
          if (this.bioEditorRef) {
            this.bioEditorRef.nativeElement.innerHTML = html;
          }
        },
        error: () => {
          this.generatingBio.set(false);
        },
      });
  }

  selectedList(control: 'subjects' | 'classes' | 'boards'): string[] {
    return this.form.controls[control].value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  addMulti(control: 'subjects' | 'classes' | 'boards', event: Event): void {
    const select = event.target as HTMLSelectElement;
    const val = select.value.trim();
    if (!val) return;
    const current = this.selectedList(control);
    if (!current.includes(val)) {
      this.form.controls[control].setValue([...current, val].join(', '));
    }
    select.value = '';
  }

  removeMulti(control: 'subjects' | 'classes' | 'boards', item: string): void {
    const next = this.selectedList(control).filter((x) => x !== item);
    this.form.controls[control].setValue(next.join(', '));
  }

  cityOptions(): string[] {
    const selectedState = this.form.controls.state.value;
    const base = INDIA_STATES_CITIES[selectedState] ?? [];
    const extra = this.detectedCity();
    if (extra && !base.includes(extra)) {
      return [extra, ...base];
    }
    return base;
  }

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.photoError.set('');
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      this.photoError.set('Only JPG, PNG, or WebP images are allowed.');
      input.value = '';
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      this.photoError.set('Image must be 2 MB or smaller.');
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const img = new Image();
      img.onload = () => {
        const maxDim = 320;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          this.photoPreview.set(canvas.toDataURL('image/jpeg', 0.82));
        } else {
          this.photoPreview.set(dataUrl);
        }
      };
      img.onerror = () => this.photoPreview.set(dataUrl);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }

  onMapPinMoved(pos: { lat: number; lng: number }): void {
    this.coords.set(pos);
    this.locationStatus.set('granted');
    this.reverseGeocode(pos.lat, pos.lng);
  }

  requestLocation(): void {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.locationStatus.set('denied');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        this.coords.set({ lat, lng });
        this.locationStatus.set('granted');
        this.reverseGeocode(lat, lng);
      },
      () => this.locationStatus.set('denied'),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  private async reverseGeocode(lat: number, lng: number): Promise<void> {
    this.form.controls.areaLabel.setValue(
      `Selected location (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
    );
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
        { headers: { Accept: 'application/json' } },
      );
      if (res.ok) {
        const data = (await res.json()) as {
          address?: {
            neighbourhood?: string;
            suburb?: string;
            city?: string;
            town?: string;
            village?: string;
            state?: string;
            postcode?: string;
          };
        };
        const a = data.address;
        const cityVal = a?.city ?? a?.town ?? a?.village ?? '';
        if (a?.state) this.form.controls.state.setValue(a.state);
        if (cityVal) {
          this.detectedCity.set(cityVal);
          this.form.controls.city.setValue(cityVal);
        }
        if (a?.postcode) {
          this.form.controls.pincode.setValue(a.postcode.replace(/\D/g, '').slice(0, 6));
        }
        const label = [a?.neighbourhood ?? a?.suburb, cityVal, a?.state]
          .filter(Boolean)
          .join(', ');
        if (label) {
          this.form.controls.areaLabel.setValue(label);
        }
      }
    } catch {
      // Keep coordinate label if offline
    }
  }

  submit(): void {
    if (this.form.invalid || this.saving()) return;
    const v = this.form.getRawValue();
    const name = v.displayName.trim() || 'New Tutor';
    const initials = name
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('');

    const arrangements: TeachingArrangement[] =
      v.teachingMode === 'HOME_VISIT'
        ? [TeachingArrangement.HOME_VISIT]
        : v.teachingMode === 'TUTOR_LOCATION'
          ? [TeachingArrangement.TUTOR_LOCATION]
          : [TeachingArrangement.HOME_VISIT, TeachingArrangement.TUTOR_LOCATION];

    const batchSizes: BatchSize[] = [
      ...(v.batchSmall ? [BatchSize.SMALL_GROUP] : []),
      ...(v.batchMedium ? [BatchSize.MEDIUM_GROUP] : []),
      ...(v.batchLarge ? [BatchSize.LARGE_GROUP] : []),
    ];

    const splitList = (raw: string) =>
      raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    const subjects = splitList(v.subjects);
    const classes = splitList(v.classes);
    const boards = splitList(v.boards);
    const areaLabel =
      [v.areaLabel, v.city, v.state, v.pincode].filter(Boolean).join(', ') ||
      'Your locality (approx.)';

    const saveLocalAndNavigate = (id: string) => {
      this.catalog.addApprovedTutor({
        id,
        initials: initials || 'NT',
        profilePhotoUrl: this.photoPreview() ?? undefined,
        displayName: name,
        bio: v.bio.trim() || `Verified tutor offering ${v.subjects} for ${v.classes}.`,
        schooling: v.schooling.trim() || undefined,
        qualifications: [v.qualification.trim()].filter(Boolean),
        yearsExperience: Number(v.yearsExperience) || 0,
        commitment: v.commitment,
        partTimeOccupation:
          v.commitment === TutorCommitment.PART_TIME ? v.partTimeOccupation : null,
        customJobTitle: v.customJobTitle?.trim() || undefined,
        subjects,
        classes,
        boards,
        languages: ['English', 'Hindi'],
        arrangements,
        batchSizes: batchSizes.length > 0 ? batchSizes : [BatchSize.SMALL_GROUP],
        batchGenderMode: v.batchGenderMode,
        supportsSingleGenderBatch: v.batchGenderMode !== BatchGenderMode.CO_ED,
        areaLabel,
        lat: this.coords().lat,
        lng: this.coords().lng,
        distanceKm: 0,
        serviceRadiusKm: Number(v.radiusKm) || 5,
        startingFee: Number(v.feeAmount) || 0,
        billingUnit: v.billingUnit as 'MONTHLY' | 'PER_SESSION' | 'HOURLY',
        ratingAverage: null,
        ratingCount: 0,
        verified: true,
        rankingScore: 95,
        availableDays: [v.availableTimeSlot],
      });

      const current = this.auth.user();
      if (current) {
        this.auth.setSession(
          { ...current, tutorProfileId: id },
          this.auth.accessToken() ?? 'preview-session-token',
        );
      }

      this.router.navigate(['/tutor', id]);
    };

    const token = this.auth.accessToken();
    if (!token || token.startsWith('preview-')) {
      this.errorMessage.set(
        'Your session is in preview mode or expired. Please log out and sign in with your Email & Password to save your tutor profile to the database.',
      );
      return;
    }

    this.saving.set(true);
    this.errorMessage.set('');

    this.api
      .post<{ _id?: string; id?: string }>('/tutors/profile', {
        displayName: name,
        profilePhotoUrl: this.photoPreview() ?? undefined,
        bio: v.bio.trim() || `Verified tutor offering ${v.subjects} for ${v.classes}.`,
        schooling: v.schooling.trim(),
        qualifications: [v.qualification.trim()].filter(Boolean),
        yearsExperience: Number(v.yearsExperience) || 0,
        commitment: v.commitment,
        partTimeOccupation:
          v.commitment === TutorCommitment.PART_TIME ? v.partTimeOccupation : undefined,
        customJobTitle: v.customJobTitle?.trim() || undefined,
        subjects,
        classes,
        boards,
        languages: ['English', 'Hindi'],
        arrangements,
        batchSizes: batchSizes.length > 0 ? batchSizes : [BatchSize.SMALL_GROUP],
        batchGenderMode: v.batchGenderMode,
        availableTimeSlots: [v.availableTimeSlot],
        availableDays: [v.availableTimeSlot],
        areaLabel,
        latitude: this.coords().lat,
        longitude: this.coords().lng,
        serviceRadiusKm: Math.min(Math.max(Number(v.radiusKm) || 5, 1), 30),
        phoneOptIn: false,
        batches: [
          {
            batchName: v.batchName.trim() || 'Regular Tuition Batch',
            daysPerWeek: Number(v.daysPerWeek) || 2,
            scheduleDays: v.scheduleDays.trim() || v.availableTimeSlot,
            bookingStartDate: v.bookingStartDate || new Date().toISOString().slice(0, 10),
            carryoverCount: Math.max(0, Number(v.carryoverCount) || 0),
            newSeatsToAdd: Math.max(0, Number(v.newSeatsToAdd) || 0),
          },
        ],
      })
      .subscribe({
        next: (profile) => {
          const id = profile._id ?? profile.id ?? `tut-${Date.now()}`;
          const feeAmount = Number(v.feeAmount) || 0;
          if (feeAmount > 0 && subjects.length > 0 && classes.length > 0) {
            this.api
              .post('/tutors/fees', {
                subject: subjects[0],
                classLevel: classes[0],
                arrangement: arrangements[0],
                amount: feeAmount,
                billingUnit: v.billingUnit,
              })
              .subscribe({
                next: () => {
                  this.saving.set(false);
                  saveLocalAndNavigate(id);
                },
                error: () => {
                  this.saving.set(false);
                  saveLocalAndNavigate(id);
                },
              });
            return;
          }
          this.saving.set(false);
          saveLocalAndNavigate(id);
        },
        error: (err: { error?: { message?: string | string[] } }) => {
          this.saving.set(false);
          const msg = err?.error?.message;
          this.errorMessage.set(
            Array.isArray(msg)
              ? msg.join(', ')
              : (msg ?? 'Could not save tutor profile to the database. Please try again.'),
          );
        },
      });
  }
}
