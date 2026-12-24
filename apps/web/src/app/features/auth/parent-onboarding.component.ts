import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormArray,
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import {
  BatchSize,
  ChildGender,
  ChildRequirement,
  TeachingArrangement,
} from '@tutorfinder/contracts';
import { ApiService } from '../../core/services/api.service';
import { AuthStore } from '../../core/services/auth.store';
import { GeocodingService } from '../../core/services/geocoding.service';
import {
  INDIA_STATES,
  INDIA_STATES_CITIES,
} from '../../core/constants/india-locations';
import { TutorCatalogService } from '../../core/services/tutor-catalog.service';
import { StateBannerComponent } from '../../shared/components/state-banner.component';

@Component({
  selector: 'tf-parent-onboarding',
  standalone: true,
  imports: [ReactiveFormsModule, StateBannerComponent],
  template: `
    <section class="form-wrap">
      <div class="card form-card">
        <div>
          <span class="eyebrow">Step 2 of 2 · Parent Setup</span>
          <h1>Set your location &amp; children's details</h1>
          <p class="muted">
            We use this to automatically suggest the best verified tutors nearby.
          </p>
        </div>

        @if (errorMessage()) {
          <tf-state-banner kind="error" title="Could not save details" [message]="errorMessage()" />
        }

        <form [formGroup]="form" (ngSubmit)="submit()">
          <div class="section-box">
            <div class="box-head">
              <h2>Location for nearby tutor discovery</h2>
              <button type="button" class="btn btn-outline" (click)="requestLocation()">
                {{ locationStatus() === 'granted' ? 'Location enabled' : 'Allow my location' }}
              </button>
            </div>
            <p class="muted small">
              @if (locationStatus() === 'granted') {
                Location saved for nearby discovery (approx. only — never continuous tracking).
              } @else if (locationStatus() === 'denied') {
                Location permission denied. Enter your locality below as fallback.
              } @else {
                Grant permission to discover tutors closest to you by default.
              }
            </p>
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
                <input
                  formControlName="pincode"
                  maxlength="6"
                  inputmode="numeric"
                  class="field"
                  placeholder="6-digit pincode"
                />
              </label>
            </div>
            <label>
              <span>Locality / Area</span>
              <input
                formControlName="locality"
                class="field"
                placeholder="Detected automatically or enter your locality"
              />
            </label>
          </div>

          <div class="section-box">
            <div class="box-head">
              <h2>Children's learning details</h2>
              <button type="button" class="btn btn-outline" (click)="addChild()">
                + Add another child
              </button>
            </div>

            <div formArrayName="children" class="children-list">
              @for (child of children.controls; track $index; let i = $index) {
                <div [formGroupName]="i" class="child-card">
                  <div class="child-head">
                    <strong>Child {{ i + 1 }}</strong>
                    @if (children.length > 1) {
                      <button type="button" class="link-btn" (click)="removeChild(i)">
                        Remove
                      </button>
                    }
                  </div>
                  <div class="two-col">
                    <label>
                      <span>Name / Nickname</span>
                      <input formControlName="name" class="field" placeholder="e.g. Aarav" />
                    </label>
                    <label>
                      <span>Age</span>
                      <input
                        type="number"
                        formControlName="age"
                        class="field"
                        min="3"
                        max="22"
                        (input)="onChildAgeChange(i, $event)"
                        (change)="onChildAgeChange(i, $event)"
                      />
                    </label>
                  </div>
                  <div class="two-col">
                    <label>
                      <span>School name</span>
                      <input
                        formControlName="schoolName"
                        class="field"
                        placeholder="e.g. Delhi Public School"
                      />
                    </label>
                    <label>
                      <span>Gender</span>
                      <select formControlName="gender" class="field">
                        <option [value]="ChildGender.FEMALE">Female</option>
                        <option [value]="ChildGender.MALE">Male</option>
                        <option [value]="ChildGender.OTHER">Other</option>
                        <option [value]="ChildGender.PREFER_NOT_TO_SAY">Prefer not to say</option>
                      </select>
                    </label>
                  </div>
                  <label class="consent-row">
                    <input type="checkbox" formControlName="okWithCoEdBatch" />
                    <span>
                      No problem with a co-ed batch (uncheck if you prefer a same-gender batch only — tutor suggestions will filter accordingly).
                    </span>
                  </label>
                  <div class="two-col">
                    <label>
                      <span>Class</span>
                      <select formControlName="classLevel" class="field">
                        @for (c of catalog.classes; track c) {
                          <option [value]="c">{{ c }}</option>
                        }
                      </select>
                    </label>
                    <label>
                      <span>Board</span>
                      <select formControlName="board" class="field">
                        @for (b of catalog.boards; track b) {
                          <option [value]="b">{{ b }}</option>
                        }
                      </select>
                    </label>
                  </div>
                  <div class="two-col">
                    <label>
                      <span>Primary subject</span>
                      <select formControlName="primarySubject" class="field">
                        @for (s of catalog.subjects; track s) {
                          <option [value]="s">{{ s }}</option>
                        }
                      </select>
                    </label>
                    <label>
                      <span>Preferred batch size</span>
                      <select formControlName="preferredBatchSize" class="field">
                        @for (b of catalog.batchOptions; track b.value) {
                          <option [value]="b.value">{{ b.label }}</option>
                        }
                      </select>
                    </label>
                  </div>
                  <label>
                    <span>Preferred teaching arrangement</span>
                    <select formControlName="preferredArrangement" class="field">
                      <option [value]="TeachingArrangement.HOME_VISIT">Home visit</option>
                      <option [value]="TeachingArrangement.TUTOR_LOCATION">Tutor location</option>
                    </select>
                  </label>
                </div>
              }
            </div>

            <label class="consent-row">
              <input type="checkbox" formControlName="parentalConsentAccepted" />
              <span>
                I confirm I am the parent/guardian providing minimal learning details for tutor matching.
              </span>
            </label>
          </div>

          <button type="submit" class="btn btn-primary full" [disabled]="form.invalid || saving()">
            {{ saving() ? 'Saving to database...' : 'Save & Suggest Matching Tutors' }}
          </button>
        </form>
      </div>
    </section>
  `,
  styles: `
    .form-wrap { max-width: 720px; margin: 36px auto; padding: 0 16px; }
    .form-card { padding: 30px; box-shadow: var(--shadow); display: grid; gap: 18px; }
    .eyebrow { display: inline-block; background: var(--purple-soft); color: var(--purple); padding: 5px 10px; border-radius: 20px; font-size: 11px; font-weight: 800; margin-bottom: 10px; }
    h1 { font-size: 26px; margin-bottom: 6px; }
    h2 { font-size: 16px; }
    form { display: grid; gap: 16px; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .three-col { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; }
    label { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 700; }
    .field { width: 100%; border: 1px solid var(--line); border-radius: 10px; padding: 10px; background: var(--white); color: var(--ink); }
    .section-box { border: 1px solid var(--line); border-radius: 14px; padding: 16px; background: var(--bg); display: grid; gap: 12px; }
    .box-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
    .children-list { display: grid; gap: 12px; }
    .child-card { background: var(--white); border: 1px solid var(--line); border-radius: 12px; padding: 14px; display: grid; gap: 10px; }
    .child-head { display: flex; justify-content: space-between; align-items: center; }
    .link-btn { background: transparent; border: 0; color: var(--danger); font-weight: 700; cursor: pointer; }
    .consent-row { flex-direction: row; align-items: flex-start; gap: 8px; font-weight: 500; color: var(--muted); }
    .small { font-size: 12px; margin: 0; }
    .full { width: 100%; }
    .muted { color: var(--muted); }
    @media (max-width: 640px) { .two-col, .three-col { grid-template-columns: minmax(0, 1fr); } }
  `,
})
export class ParentOnboardingComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthStore);
  private readonly geocoding = inject(GeocodingService);
  private readonly router = inject(Router);
  readonly catalog = inject(TutorCatalogService);

  readonly TeachingArrangement = TeachingArrangement;
  readonly ChildGender = ChildGender;
  readonly states = INDIA_STATES;
  readonly detectedCity = signal<string>('');
  readonly locationStatus = signal<'idle' | 'granted' | 'denied'>('idle');
  readonly coords = signal<{ lat: number; lng: number } | null>(null);
  readonly saving = signal(false);
  readonly errorMessage = signal('');

  readonly form = this.fb.nonNullable.group({
    state: [this.auth.user()?.state ?? ''],
    city: [this.auth.user()?.city ?? ''],
    pincode: [this.auth.user()?.pincode ?? '', [Validators.pattern(/^\d{6}$/)]],
    locality: [this.auth.user()?.locality ?? ''],
    parentalConsentAccepted: [true],
    children: this.fb.array(
      this.auth.user()?.children && this.auth.user()!.children!.length > 0
        ? this.auth.user()!.children!.map((c) => this.createChildGroup(c))
        : [this.createChildGroup()],
    ),
  });

  constructor() {
    this.form.controls.pincode.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((pin) => {
        if (/^\d{6}$/.test(pin ?? '') && this.locationStatus() !== 'granted') {
          void this.applyPincodeCoords(pin!);
        }
      });

    const initialPin = this.auth.user()?.pincode;
    if (
      initialPin &&
      /^\d{6}$/.test(initialPin) &&
      !this.auth.user()?.locationConsentGranted
    ) {
      void this.applyPincodeCoords(initialPin);
    }
  }

  private async applyPincodeCoords(pincode: string): Promise<void> {
    const hit = await this.geocoding.geocodePincode(
      pincode,
      this.form.controls.city.value,
      this.form.controls.state.value,
    );
    if (hit && this.locationStatus() !== 'granted') {
      this.coords.set({ lat: hit.lat, lng: hit.lng });
    }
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

  get children(): FormArray {
    return this.form.controls.children;
  }

  private createChildGroup(existing?: Partial<ChildRequirement>) {
    return this.fb.nonNullable.group({
      name: [existing?.name ?? '', Validators.required],
      age: [existing?.age ?? 14],
      schoolName: [existing?.schoolName ?? '', Validators.required],
      gender: [existing?.gender ?? ChildGender.PREFER_NOT_TO_SAY, Validators.required],
      okWithCoEdBatch: [existing?.okWithCoEdBatch ?? true],
      classLevel: [existing?.classLevel ?? 'Class 10', Validators.required],
      board: [existing?.board ?? 'CBSE', Validators.required],
      primarySubject: [existing?.subjects?.[0] ?? 'Mathematics', Validators.required],
      preferredBatchSize: [existing?.preferredBatchSize ?? BatchSize.SMALL_GROUP, Validators.required],
      preferredArrangement: [existing?.preferredArrangement ?? TeachingArrangement.HOME_VISIT, Validators.required],
    });
  }

  addChild(): void {
    this.children.push(this.createChildGroup());
  }

  onChildAgeChange(index: number, event: Event): void {
    const rawAge = Number((event.target as HTMLInputElement).value);
    if (!Number.isFinite(rawAge) || rawAge < 3) return;
    const suggestedClass = this.suggestClassFromAge(rawAge);
    const group = this.children.at(index);
    if (group) {
      group.get('classLevel')?.setValue(suggestedClass);
    }
  }

  private suggestClassFromAge(age: number): string {
    if (age <= 10) return 'Class 1-5';
    if (age <= 13) return 'Class 6-8';
    if (age === 14) return 'Class 9';
    if (age === 15) return 'Class 10';
    if (age === 16) return 'Class 11';
    return 'Class 12';
  }

  removeChild(index: number): void {
    this.children.removeAt(index);
  }

  requestLocation(): void {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.locationStatus.set('denied');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        this.coords.set({ lat, lng });
        this.locationStatus.set('granted');
        this.form.controls.locality.setValue(
          `Current location (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
        );

        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
            { headers: { Accept: 'application/json' } },
          );
          if (res.ok) {
            const data = (await res.json()) as {
              display_name?: string;
              address?: {
                suburb?: string;
                neighbourhood?: string;
                city?: string;
                town?: string;
                village?: string;
                state?: string;
                postcode?: string;
              };
            };
            const a = data.address;
            const cityVal = a?.city ?? a?.town ?? a?.village ?? '';
            if (a?.state) {
              this.form.controls.state.setValue(a.state);
            }
            if (cityVal) {
              this.detectedCity.set(cityVal);
              this.form.controls.city.setValue(cityVal);
            }
            if (a?.postcode) {
              this.form.controls.pincode.setValue(
                a.postcode.replace(/\D/g, '').slice(0, 6),
                { emitEvent: false },
              );
            }
            const shortLabel = [
              a?.neighbourhood ?? a?.suburb,
              cityVal,
              a?.state,
            ]
              .filter(Boolean)
              .join(', ');
            if (shortLabel) {
              this.form.controls.locality.setValue(shortLabel);
            } else if (data.display_name) {
              this.form.controls.locality.setValue(
                data.display_name.split(',').slice(0, 3).join(',').trim(),
              );
            }
          }
        } catch {
          // Keep coordinate fallback if reverse geocoding is unavailable
        }
      },
      () => this.locationStatus.set('denied'),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  submit(): void {
    if (this.form.invalid || this.saving()) return;
    const raw = this.form.getRawValue();
    const mappedChildren: ChildRequirement[] = raw.children.map((c) => ({
      name: c.name,
      age: c.age,
      schoolName: c.schoolName,
      gender: c.gender,
      okWithCoEdBatch: c.okWithCoEdBatch,
      classLevel: c.classLevel,
      board: c.board,
      subjects: [c.primarySubject],
      preferredBatchSize: c.preferredBatchSize,
      preferredArrangement: c.preferredArrangement,
    }));

    const current = this.auth.user();
    const defaultLat = this.coords()?.lat ?? current?.defaultLat ?? 22.5726;
    const defaultLng = this.coords()?.lng ?? current?.defaultLng ?? 88.3639;
    const locationConsentGranted = this.locationStatus() === 'granted';

    const finish = () => {
      if (current) {
        this.auth.setSession(
          {
            ...current,
            state: raw.state,
            city: raw.city,
            pincode: raw.pincode,
            locality: raw.locality,
            defaultLat,
            defaultLng,
            locationConsentGranted,
            children: mappedChildren,
          },
          this.auth.accessToken() ?? 'preview-session-token',
        );
      }

      const firstChild = mappedChildren[0];
      this.router.navigate(['/find-tutors'], {
        queryParams: {
          suggested: 1,
          subject: firstChild?.subjects[0] ?? null,
          classLevel: firstChild?.classLevel ?? null,
          batchSize: firstChild?.preferredBatchSize ?? null,
          sameGenderOnly: firstChild && !firstChild.okWithCoEdBatch ? 1 : null,
        },
      });
    };

    const token = this.auth.accessToken();
    if (!token || token.startsWith('preview-')) {
      this.errorMessage.set(
        'Your session is in preview mode or expired. Please log out and sign in with your Email & Password to save to the database.',
      );
      return;
    }

    this.saving.set(true);
    this.errorMessage.set('');
    this.api
      .patch('/parents/me', {
        state: raw.state || undefined,
        city: raw.city || undefined,
        pincode: raw.pincode || undefined,
        locality: raw.locality || undefined,
        defaultLat,
        defaultLng,
        locationConsentGranted,
        children: mappedChildren,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          finish();
        },
        error: (err: { error?: { message?: string | string[] } }) => {
          this.saving.set(false);
          const msg = err?.error?.message;
          this.errorMessage.set(
            Array.isArray(msg)
              ? msg.join(', ')
              : (msg ?? 'Could not save your details to the database. Please try again.'),
          );
        },
      });
  }
}
