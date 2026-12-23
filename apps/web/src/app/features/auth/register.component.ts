import { Component, inject, signal } from '@angular/core';
import {
  FormArray,
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  BatchSize,
  ChildRequirement,
  TeachingArrangement,
  UserRole,
} from '@tutorfinder/contracts';
import { AuthStore } from '../../core/services/auth.store';
import { TutorCatalogService } from '../../core/services/tutor-catalog.service';

@Component({
  selector: 'tf-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="form-wrap">
      <div class="card form-card">
        <h1>Create your TutorFinder account</h1>
        <p class="muted">
          Parents add children's details so we automatically suggest matching nearby tutors.
        </p>

        <div class="quick-auth">
          <button type="button" class="btn btn-outline" (click)="googleSignup()">
            Continue with Google
          </button>
          <a routerLink="/login" class="btn btn-outline">Sign up with Mobile OTP</a>
        </div>

        <form [formGroup]="form" (ngSubmit)="submit()">
          <div class="role-grid">
            <button
              type="button"
              class="role-card"
              [class.selected]="form.controls.role.value === UserRole.PARENT"
              (click)="form.controls.role.setValue(UserRole.PARENT)"
            >
              <strong>Parent / Guardian</strong>
              <span>Add children &amp; get instant tutor suggestions</span>
            </button>
            <button
              type="button"
              class="role-card"
              [class.selected]="form.controls.role.value === UserRole.TUTOR"
              (click)="form.controls.role.setValue(UserRole.TUTOR)"
            >
              <strong>Tutor</strong>
              <span>Create profile &amp; receive enquiries</span>
            </button>
          </div>

          <div class="two-col">
            <label>
              <span>Full name</span>
              <input formControlName="fullName" class="field" placeholder="Parent / Tutor name" />
            </label>
            <label>
              <span>Mobile number</span>
              <input formControlName="phone" class="field" placeholder="+91 98765 43210" />
            </label>
          </div>

          <div class="two-col">
            <label>
              <span>Email</span>
              <input type="email" formControlName="email" class="field" placeholder="you@example.com" />
            </label>
            <label>
              <span>Password (min 8 chars)</span>
              <input type="password" formControlName="password" class="field" placeholder="••••••••" />
            </label>
          </div>

          @if (form.controls.role.value === UserRole.PARENT) {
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
              <label>
                <span>Locality / Area</span>
                <input formControlName="locality" class="field" placeholder="e.g. Salt Lake Sector II, Kolkata" />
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
                        <button type="button" class="link-btn" (click)="removeChild(i)">Remove</button>
                      }
                    </div>
                    <div class="two-col">
                      <label>
                        <span>Name / Nickname</span>
                        <input formControlName="name" class="field" placeholder="e.g. Aarav" />
                      </label>
                      <label>
                        <span>Age</span>
                        <input type="number" formControlName="age" class="field" min="3" max="22" />
                      </label>
                    </div>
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
          }

          <button type="submit" class="btn btn-primary full" [disabled]="form.invalid">
            {{ form.controls.role.value === UserRole.PARENT ? 'Complete Registration & Suggest Tutors' : 'Create Tutor Account' }}
          </button>
        </form>

        <p class="footer-note muted">
          Already have an account? <a routerLink="/login" class="link">Sign in</a>
        </p>
      </div>
    </section>
  `,
  styles: `
    .form-wrap { max-width: 720px; margin: 36px auto; padding: 0 16px; }
    .form-card { padding: 30px; box-shadow: var(--shadow); display: grid; gap: 16px; }
    h1 { font-size: 28px; }
    h2 { font-size: 16px; }
    .quick-auth { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    form { display: grid; gap: 16px; }
    .role-grid, .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .role-card { text-align: left; padding: 14px; border-radius: 12px; border: 1px solid var(--line); background: var(--white); cursor: pointer; display: flex; flex-direction: column; gap: 4px; }
    .role-card span { font-size: 12px; color: var(--muted); }
    .role-card.selected { border-color: var(--purple); background: var(--purple-soft); color: var(--purple); }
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
    .footer-note { text-align: center; margin: 0; }
    .link { color: var(--purple); font-weight: 700; }
    .muted { color: var(--muted); }
    @media (max-width: 640px) { .two-col, .role-grid, .quick-auth { grid-template-columns: 1fr; } }
  `,
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  readonly catalog = inject(TutorCatalogService);

  readonly UserRole = UserRole;
  readonly TeachingArrangement = TeachingArrangement;
  readonly locationStatus = signal<'idle' | 'granted' | 'denied'>('idle');
  readonly coords = signal<{ lat: number; lng: number } | null>(null);

  readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(2)]],
    phone: [''],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    role: [UserRole.PARENT, Validators.required],
    locality: ['Salt Lake Sector II, Kolkata'],
    parentalConsentAccepted: [true],
    children: this.fb.array([this.createChildGroup()]),
  });

  get children(): FormArray {
    return this.form.controls.children;
  }

  private createChildGroup() {
    return this.fb.nonNullable.group({
      name: ['', Validators.required],
      age: [14],
      classLevel: ['Class 10', Validators.required],
      board: ['CBSE', Validators.required],
      primarySubject: ['Mathematics', Validators.required],
      preferredBatchSize: [BatchSize.SMALL_GROUP, Validators.required],
      preferredArrangement: [TeachingArrangement.HOME_VISIT, Validators.required],
    });
  }

  addChild(): void {
    this.children.push(this.createChildGroup());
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
      (pos) => {
        this.coords.set({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        this.locationStatus.set('granted');
      },
      () => this.locationStatus.set('denied'),
      { timeout: 6000 },
    );
  }

  googleSignup(): void {
    this.auth.setSession(
      {
        id: 'google-new-user',
        fullName: 'Google Parent',
        email: 'parent.google@example.com',
        role: UserRole.PARENT,
        authProvider: 'GOOGLE',
      },
      'preview-google-session',
    );
    this.router.navigate(['/find-tutors'], { queryParams: { suggested: 1 } });
  }

  submit(): void {
    if (this.form.invalid) return;
    const raw = this.form.getRawValue();
    const mappedChildren: ChildRequirement[] = raw.children.map((c) => ({
      name: c.name,
      age: c.age,
      classLevel: c.classLevel,
      board: c.board,
      subjects: [c.primarySubject],
      preferredBatchSize: c.preferredBatchSize,
      preferredArrangement: c.preferredArrangement,
    }));

    this.auth.setSession(
      {
        id: 'registered-user',
        fullName: raw.fullName,
        email: raw.email,
        phone: raw.phone || undefined,
        role: raw.role,
        authProvider: 'LOCAL',
        locality: raw.locality,
        defaultLat: this.coords()?.lat ?? 22.5726,
        defaultLng: this.coords()?.lng ?? 88.3639,
        locationConsentGranted: this.locationStatus() === 'granted',
        children: raw.role === UserRole.PARENT ? mappedChildren : [],
      },
      'preview-session-token',
    );

    if (raw.role === UserRole.TUTOR) {
      this.router.navigateByUrl('/tutor/onboarding');
      return;
    }

    const firstChild = mappedChildren[0];
    this.router.navigate(['/find-tutors'], {
      queryParams: {
        suggested: 1,
        subject: firstChild?.subjects[0] ?? null,
        classLevel: firstChild?.classLevel ?? null,
        board: firstChild?.board ?? null,
        batchSize: firstChild?.preferredBatchSize ?? null,
      },
    });
  }
}
