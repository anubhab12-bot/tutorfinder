import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { UserRole } from '@tutorfinder/contracts';
import { ApiService } from '../../core/services/api.service';
import { AuthStore } from '../../core/services/auth.store';
import { FirebasePhoneAuthService } from '../../core/services/firebase-phone-auth.service';
import { StateBannerComponent } from '../../shared/components/state-banner.component';

interface AuthResponse {
  user: {
    id: string;
    fullName: string;
    email?: string | null;
    phone?: string | null;
    role: UserRole;
    authProvider?: 'LOCAL' | 'GOOGLE' | 'MOBILE_OTP';
  };
  accessToken: string;
  refreshToken: string;
}

@Component({
  selector: 'tf-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, StateBannerComponent],
  template: `
    <section class="form-wrap">
      <div class="card form-card">
        <h1>{{ tutorOnly() ? 'Create your Tutor account' : 'Create your TutorFinder account' }}</h1>
        <p class="muted">
          @if (tutorOnly()) {
            Quick sign-up — add your qualifications, subjects, fees, and teaching location right after.
          } @else {
            Quick sign-up — parents add location and children's details right after creating an account.
          }
        </p>

        @if (errorMessage()) {
          <tf-state-banner kind="error" title="Could not register" [message]="errorMessage()" />
        }

        <button type="button" class="btn btn-outline full" (click)="googleSignup()">
          Continue with Google
        </button>

        <form [formGroup]="form" (ngSubmit)="submit()">
          @if (tutorOnly()) {
            <div class="role-card selected">
              <strong>Tutor</strong>
              <span>Create your teaching profile &amp; receive parent enquiries</span>
            </div>
          } @else {
            <div class="role-grid">
              <button
                type="button"
                class="role-card"
                [class.selected]="form.controls.role.value === UserRole.PARENT"
                (click)="form.controls.role.setValue(UserRole.PARENT)"
              >
                <strong>Parent / Guardian</strong>
                <span>Find verified nearby tutors</span>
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
          }

          <div class="two-col">
            <label>
              <span>Full name</span>
              <input formControlName="fullName" class="field" placeholder="Parent / Tutor name" />
              @if (form.controls.fullName.touched && form.controls.fullName.invalid) {
                <span class="field-err">Enter your full name (min 2 characters).</span>
              }
            </label>
            <label>
              <span>Mobile number (10 digits)</span>
              <div class="phone-wrap">
                <span class="prefix">+91</span>
                <input
                  type="tel"
                  formControlName="phone"
                  maxlength="10"
                  inputmode="numeric"
                  class="field phone-input"
                  placeholder="9876543210"
                  (input)="sanitizePhone($event)"
                />
              </div>
              @if (form.controls.phone.touched && form.controls.phone.invalid) {
                <span class="field-err">Enter a valid 10-digit mobile number (no more than 10 digits).</span>
              }
            </label>
          </div>

          <div class="two-col">
            <label>
              <span>Gmail address</span>
              <input type="email" formControlName="email" class="field" placeholder="you@gmail.com" />
              @if (form.controls.email.touched && form.controls.email.invalid) {
                <span class="field-err">Email must end with &#64;gmail.com.</span>
              }
            </label>
            <label>
              <span>Password</span>
              <div class="pwd-wrap">
                <input
                  [type]="showPassword() ? 'text' : 'password'"
                  formControlName="password"
                  class="field pwd-input"
                  placeholder="Min 8 chars, A-z & 0-9"
                />
                <button
                  type="button"
                  class="eye-btn"
                  [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                  (click)="showPassword.set(!showPassword())"
                >
                  {{ showPassword() ? 'Hide' : 'Show' }}
                </button>
              </div>
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <span class="field-err">
                  Use at least 8 characters with 1 uppercase, 1 lowercase, and 1 number.
                </span>
              }
            </label>
          </div>

          <label>
            <span>Pincode (6 digits)</span>
            <input
              type="text"
              formControlName="pincode"
              maxlength="6"
              inputmode="numeric"
              class="field"
              placeholder="e.g. 700091"
            />
          </label>

          <button type="submit" class="btn btn-primary full" [disabled]="form.invalid || saving()">
            {{ saving() ? 'Creating account...' : 'Continue' }}
          </button>
        </form>

        <p class="footer-note muted">
          Already have an account? <a routerLink="/login" class="link">Sign in</a>
        </p>
      </div>
    </section>
  `,
  styles: `
    .form-wrap { max-width: 560px; margin: 44px auto; padding: 0 16px; }
    .form-card { padding: 30px; box-shadow: var(--shadow); display: grid; gap: 16px; }
    h1 { font-size: 26px; }
    .role-grid, .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    form { display: grid; gap: 14px; }
    .role-card { text-align: left; padding: 14px; border-radius: 12px; border: 1px solid var(--line); background: var(--white); cursor: pointer; display: flex; flex-direction: column; gap: 4px; }
    .role-card span { font-size: 12px; color: var(--muted); }
    .role-card.selected { border-color: var(--purple); background: var(--purple-soft); color: var(--purple); }
    label { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 700; }
    .field { width: 100%; border: 1px solid var(--line); border-radius: 10px; padding: 10px; background: var(--white); color: var(--ink); }
    .phone-wrap { display: flex; align-items: center; border: 1px solid var(--line); border-radius: 10px; background: var(--white); overflow: hidden; }
    .prefix { padding: 10px 12px; background: var(--bg); border-right: 1px solid var(--line); font-weight: 700; font-size: 13px; color: var(--ink); }
    .phone-input { border: 0; border-radius: 0; }
    .pwd-wrap { display: flex; align-items: center; border: 1px solid var(--line); border-radius: 10px; background: var(--white); overflow: hidden; }
    .pwd-input { border: 0; border-radius: 0; flex: 1; }
    .eye-btn { border: 0; background: transparent; padding: 0 12px; font-size: 12px; font-weight: 700; color: var(--purple); cursor: pointer; }
    .field-err { color: var(--danger); font-size: 11px; font-weight: 600; }
    .full { width: 100%; margin-top: 4px; }
    .footer-note { text-align: center; margin: 0; }
    .link { color: var(--purple); font-weight: 700; }
    .muted { color: var(--muted); }
    @media (max-width: 640px) { .two-col, .role-grid { grid-template-columns: 1fr; } }
  `,
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthStore);
  private readonly firebaseAuth = inject(FirebasePhoneAuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly UserRole = UserRole;

  readonly tutorOnly = signal(false);
  readonly saving = signal(false);
  readonly showPassword = signal(false);
  readonly errorMessage = signal('');

  readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(2)]],
    phone: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
    email: ['', [Validators.required, Validators.pattern(/^[a-zA-Z0-9._%+-]+@gmail\.com$/i)]],
    password: [
      '',
      [
        Validators.required,
        Validators.minLength(8),
        Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/),
      ],
    ],
    pincode: ['', [Validators.pattern(/^\d{6}$/)]],
    role: [UserRole.PARENT, Validators.required],
  });

  sanitizePhone(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 10);
    input.value = digits;
    this.form.controls.phone.setValue(digits, { emitEvent: false });
  }

  constructor() {
    this.route.queryParamMap.subscribe((params) => {
      const isTutor = params.get('role') === 'TUTOR';
      this.tutorOnly.set(isTutor);
      if (isTutor) {
        this.form.controls.role.setValue(UserRole.TUTOR);
      }
    });
  }

  async googleSignup(): Promise<void> {
    if (this.saving()) return;
    const role = this.form.controls.role.value;
    this.saving.set(true);
    this.errorMessage.set('');
    try {
      const idToken = await this.firebaseAuth.signInWithGoogle();
      this.api
        .post<AuthResponse>('/auth/firebase-google', { idToken, role })
        .subscribe({
          next: (res) => {
            this.saving.set(false);
            this.auth.setSession(
              {
                id: res.user.id,
                fullName: res.user.fullName,
                email: res.user.email ?? undefined,
                phone: res.user.phone ?? undefined,
                role: res.user.role,
                authProvider: 'GOOGLE',
                children: [],
              },
              res.accessToken,
            );
            this.router.navigateByUrl(
              res.user.role === UserRole.TUTOR ? '/tutor/onboarding' : '/parent/onboarding',
            );
          },
          error: (err: { error?: { message?: string | string[] } }) => {
            this.saving.set(false);
            const msg = err?.error?.message;
            this.errorMessage.set(
              Array.isArray(msg) ? msg.join(', ') : (msg ?? 'Google Sign-Up failed.'),
            );
          },
        });
    } catch (err: unknown) {
      this.saving.set(false);
      this.errorMessage.set(
        err instanceof Error ? err.message : 'Google Sign-Up cancelled.',
      );
    }
  }

  submit(): void {
    if (this.form.invalid || this.saving()) return;
    const raw = this.form.getRawValue();
    this.saving.set(true);
    this.errorMessage.set('');

    const fullPhone = `+91${raw.phone}`;

    this.api
      .post<AuthResponse>('/auth/register', {
        fullName: raw.fullName.trim(),
        email: raw.email.trim(),
        password: raw.password,
        phone: fullPhone,
        role: raw.role,
      })
      .subscribe({
        next: (res) => {
          this.saving.set(false);
          this.auth.setSession(
            {
              id: res.user.id,
              fullName: res.user.fullName,
              email: res.user.email ?? raw.email,
              phone: res.user.phone ?? fullPhone,
              pincode: raw.pincode || undefined,
              role: res.user.role,
              authProvider: res.user.authProvider ?? 'LOCAL',
              children: [],
            },
            res.accessToken,
          );
          this.router.navigateByUrl(
            raw.role === UserRole.TUTOR ? '/tutor/onboarding' : '/parent/onboarding',
          );
        },
        error: (err: { error?: { message?: string | string[] } }) => {
          this.saving.set(false);
          const msg = err?.error?.message;
          this.errorMessage.set(
            Array.isArray(msg)
              ? msg.join(', ')
              : (msg ?? 'Unable to connect to server. Please try again in a moment.'),
          );
        },
      });
  }
}
