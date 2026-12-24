import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ChildRequirement, UserRole } from '@tutorfinder/contracts';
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

interface ParentMeResponse {
  state?: string;
  city?: string;
  pincode?: string;
  locality?: string;
  defaultLat?: number | null;
  defaultLng?: number | null;
  locationConsentGranted?: boolean;
  children?: ChildRequirement[];
}

interface TutorMeResponse {
  _id?: string;
  id?: string;
}

@Component({
  selector: 'tf-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, StateBannerComponent],
  template: `
    <section class="form-wrap">
      <div class="card form-card">
        <h1>Sign in to TutorFinder</h1>
        <p class="muted">Sign in with Google or your registered Gmail &amp; password.</p>

        <button type="button" class="btn btn-outline full google-btn" (click)="signInWithGoogle()">
          <span class="g-badge">G</span>
          Continue with Google
        </button>

        <div class="divider"><span>or sign in with email</span></div>

        @if (statusMessage()) {
          <tf-state-banner kind="empty" title="Info" [message]="statusMessage()" />
        }

        <form [formGroup]="emailForm" (ngSubmit)="submitEmail()">
          <label>
            <span>Email</span>
            <input type="email" formControlName="email" class="field" placeholder="you@gmail.com" />
          </label>
          <label>
            <span class="pwd-head">
              <span>Password</span>
              <a routerLink="/register" class="link small-link" (click)="$event.preventDefault(); openRecovery()">
                Forgot password?
              </a>
            </span>
            <div class="pwd-wrap">
              <input
                [type]="showPassword() ? 'text' : 'password'"
                formControlName="password"
                class="field pwd-input"
                placeholder="••••••••"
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
          </label>
          <label>
            <span>Workspace role</span>
            <select formControlName="role" class="field">
              <option [value]="UserRole.PARENT">Parent / Guardian</option>
              <option [value]="UserRole.TUTOR">Tutor</option>
              <option [value]="UserRole.ADMIN">Admin</option>
            </select>
          </label>
          <button type="submit" class="btn btn-primary full" [disabled]="emailForm.invalid || loading()">
            {{ loading() ? 'Signing in...' : 'Sign in' }}
          </button>
        </form>

        @if (recoveryOpen()) {
          <div class="recovery-box">
            <div class="recovery-head">
              <strong>Reset your password</strong>
              <button type="button" class="eye-btn" (click)="recoveryOpen.set(false)">Close</button>
            </div>
            @if (!recoveryCodeSent()) {
              <form [formGroup]="forgotForm" (ngSubmit)="requestRecovery()">
                <label>
                  <span>Registered Gmail</span>
                  <input type="email" formControlName="email" class="field" placeholder="you@gmail.com" />
                </label>
                <label>
                  <span>Registered Mobile Number (10 digits)</span>
                  <div class="phone-wrap">
                    <span class="prefix">+91</span>
                    <input
                      type="tel"
                      formControlName="phone"
                      maxlength="10"
                      inputmode="numeric"
                      class="field phone-input"
                      placeholder="9876543210"
                      (input)="sanitizeRecoveryPhone($event)"
                    />
                  </div>
                </label>
                <button type="submit" class="btn btn-outline full" [disabled]="forgotForm.invalid || loading()">
                  {{ loading() ? 'Verifying...' : 'Get Recovery Code' }}
                </button>
              </form>
            } @else {
              <form [formGroup]="resetForm" (ngSubmit)="submitReset()">
                <label>
                  <span>6-digit recovery code</span>
                  <input type="text" formControlName="recoveryCode" maxlength="6" class="field" />
                </label>
                <label>
                  <span>New password (8+ chars, A-z &amp; 0-9)</span>
                  <div class="pwd-wrap">
                    <input
                      [type]="showResetPassword() ? 'text' : 'password'"
                      formControlName="newPassword"
                      class="field pwd-input"
                      placeholder="New strong password"
                    />
                    <button
                      type="button"
                      class="eye-btn"
                      (click)="showResetPassword.set(!showResetPassword())"
                    >
                      {{ showResetPassword() ? 'Hide' : 'Show' }}
                    </button>
                  </div>
                </label>
                <button type="submit" class="btn btn-primary full" [disabled]="resetForm.invalid || loading()">
                  {{ loading() ? 'Resetting...' : 'Update Password' }}
                </button>
              </form>
            }
          </div>
        }

        <p class="footer-note muted">
          New to TutorFinder? <a routerLink="/register" class="link">Create an account</a>
        </p>
      </div>
    </section>
  `,
  styles: `
    .form-wrap { max-width: 480px; margin: 44px auto; padding: 0 16px; }
    .form-card { padding: 30px; box-shadow: var(--shadow); display: grid; gap: 14px; }
    h1 { font-size: 26px; }
    .auth-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; background: var(--bg); padding: 4px; border-radius: 11px; }
    .auth-tabs button { border: 0; background: transparent; padding: 9px; border-radius: 8px; font-weight: 700; color: var(--muted); cursor: pointer; }
    .auth-tabs button.active { background: var(--white); color: var(--purple); box-shadow: 0 2px 8px rgba(23, 25, 45, 0.06); }
    .google-btn { display: flex; align-items: center; justify-content: center; gap: 10px; font-weight: 700; }
    .g-badge { width: 22px; height: 22px; border-radius: 50%; background: var(--purple-soft); color: var(--purple); display: grid; place-items: center; font-weight: 800; }
    .divider { text-align: center; font-size: 12px; color: var(--muted); position: relative; }
    form { display: grid; gap: 12px; }
    label { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 700; }
    .inline-row { display: flex; gap: 8px; }
    .field { width: 100%; border: 1px solid var(--line); border-radius: 10px; padding: 11px; background: var(--white); }
    .pwd-head { display: flex; justify-content: space-between; align-items: center; }
    .small-link { font-size: 11px; }
    .pwd-wrap { display: flex; align-items: center; border: 1px solid var(--line); border-radius: 10px; background: var(--white); overflow: hidden; }
    .pwd-input { border: 0; border-radius: 0; flex: 1; }
    .eye-btn { border: 0; background: transparent; padding: 0 12px; font-size: 12px; font-weight: 700; color: var(--purple); cursor: pointer; }
    .recovery-box { border: 1px solid #d9d5ff; background: var(--purple-soft); border-radius: 14px; padding: 14px; display: grid; gap: 10px; }
    .recovery-head { display: flex; justify-content: space-between; align-items: center; font-size: 13px; }
    .phone-wrap { flex: 1; display: flex; align-items: center; border: 1px solid var(--line); border-radius: 10px; background: var(--white); overflow: hidden; }
    .prefix { padding: 11px 12px; background: var(--bg); border-right: 1px solid var(--line); font-weight: 700; font-size: 13px; color: var(--ink); }
    .phone-input { border: 0; border-radius: 0; }
    .full { width: 100%; }
    .footer-note { text-align: center; margin: 4px 0 0; }
    .link { color: var(--purple); font-weight: 700; }
    .muted { color: var(--muted); }
  `,
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthStore);
  private readonly firebasePhone = inject(FirebasePhoneAuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly UserRole = UserRole;

  readonly mode = signal<'email' | 'mobile'>('email');
  readonly otpSent = signal(false);
  readonly loading = signal(false);
  readonly showPassword = signal(false);
  readonly showResetPassword = signal(false);
  readonly recoveryOpen = signal(false);
  readonly recoveryCodeSent = signal(false);
  readonly statusMessage = signal('');

  readonly emailForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    role: [UserRole.PARENT, Validators.required],
  });

  readonly forgotForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
  });

  readonly resetForm = this.fb.nonNullable.group({
    recoveryCode: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(6)]],
    newPassword: [
      '',
      [
        Validators.required,
        Validators.minLength(8),
        Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/),
      ],
    ],
  });

  openRecovery(): void {
    this.recoveryOpen.set(true);
    this.recoveryCodeSent.set(false);
    this.statusMessage.set('');
    const currentEmail = this.emailForm.controls.email.value.trim();
    if (currentEmail) {
      this.forgotForm.controls.email.setValue(currentEmail);
    }
  }

  sanitizeRecoveryPhone(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 10);
    input.value = digits;
    this.forgotForm.controls.phone.setValue(digits, { emitEvent: false });
  }

  requestRecovery(): void {
    if (this.forgotForm.invalid || this.loading()) return;
    const { email, phone } = this.forgotForm.getRawValue();
    this.loading.set(true);
    this.statusMessage.set('');
    this.api
      .post<{ verified: boolean; recoveryCode: string }>('/auth/forgot-password', {
        email: email.trim(),
        phone: `+91${phone}`,
      })
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          this.recoveryCodeSent.set(true);
          this.resetForm.controls.recoveryCode.setValue(res.recoveryCode);
          this.statusMessage.set(
            `Identity verified! Your 6-digit recovery code is ${res.recoveryCode} (valid 10 mins). Enter your new password below.`,
          );
        },
        error: (err: { error?: { message?: string | string[] } }) => {
          this.loading.set(false);
          const msg = err?.error?.message;
          this.statusMessage.set(
            Array.isArray(msg) ? msg.join(', ') : (msg ?? 'Could not verify account details.'),
          );
        },
      });
  }

  submitReset(): void {
    if (this.resetForm.invalid || this.loading()) return;
    const email = this.forgotForm.controls.email.value.trim();
    const { recoveryCode, newPassword } = this.resetForm.getRawValue();
    this.loading.set(true);
    this.api
      .post('/auth/reset-password', {
        email,
        recoveryCode: recoveryCode.trim(),
        newPassword,
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.recoveryOpen.set(false);
          this.recoveryCodeSent.set(false);
          this.emailForm.controls.email.setValue(email);
          this.emailForm.controls.password.setValue('');
          this.statusMessage.set('Password updated! Sign in with your new password.');
        },
        error: (err: { error?: { message?: string | string[] } }) => {
          this.loading.set(false);
          const msg = err?.error?.message;
          this.statusMessage.set(
            Array.isArray(msg) ? msg.join(', ') : (msg ?? 'Could not reset password.'),
          );
        },
      });
  }

  readonly otpForm = this.fb.nonNullable.group({
    role: [UserRole.PARENT as UserRole.PARENT | UserRole.TUTOR, Validators.required],
    phone: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
    otp: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(6)]],
  });

  sanitizeOtpPhone(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 10);
    input.value = digits;
    this.otpForm.controls.phone.setValue(digits, { emitEvent: false });
  }

  constructor() {
    this.route.queryParamMap.subscribe((params) => {
      if (params.get('mode') === 'mobile') {
        this.mode.set('mobile');
      }
      const r = params.get('role');
      if (r === UserRole.TUTOR || r === UserRole.PARENT) {
        this.otpForm.controls.role.setValue(r);
        this.emailForm.controls.role.setValue(r);
      }
    });
  }

  async signInWithGoogle(): Promise<void> {
    if (this.loading()) return;
    if (!this.firebasePhone.isConfigured()) {
      this.statusMessage.set('Google Sign-In is not configured.');
      return;
    }
    this.loading.set(true);
    this.statusMessage.set('');
    try {
      const idToken = await this.firebasePhone.signInWithGoogle();
      const role = this.emailForm.controls.role.value;
      this.api
        .post<AuthResponse>('/auth/firebase-google', {
          idToken,
          role: role === UserRole.ADMIN ? UserRole.PARENT : role,
        })
        .subscribe({
          next: (res) => this.handleAuthenticatedUser(res),
          error: (err: { error?: { message?: string | string[] } }) => {
            this.loading.set(false);
            const msg = err?.error?.message;
            this.statusMessage.set(
              Array.isArray(msg) ? msg.join(', ') : (msg ?? 'Google Sign-In failed.'),
            );
          },
        });
    } catch (err: unknown) {
      this.loading.set(false);
      const msg = err instanceof Error ? err.message : 'Google Sign-In cancelled.';
      this.statusMessage.set(msg);
    }
  }

  async sendOtp(): Promise<void> {
    if (this.otpForm.controls.phone.invalid || this.loading()) {
      this.statusMessage.set('Enter a valid mobile number first.');
      return;
    }
    if (!this.firebasePhone.isConfigured()) {
      this.statusMessage.set(
        'Firebase Phone Auth is ready — add your Firebase Web config (apiKey, authDomain, projectId, appId) and FIREBASE_PROJECT_ID on Render to send real SMS OTPs.',
      );
      return;
    }
    const phone = `+91${this.otpForm.controls.phone.value.trim()}`;
    this.loading.set(true);
    this.statusMessage.set('');
    try {
      await this.firebasePhone.sendOtp(phone, 'recaptcha-container');
      this.loading.set(false);
      this.otpSent.set(true);
      this.statusMessage.set('SMS OTP sent via Firebase. Enter the 6-digit code below.');
    } catch (err: unknown) {
      this.loading.set(false);
      const msg = err instanceof Error ? err.message : 'Failed to send SMS OTP.';
      this.statusMessage.set(msg);
    }
  }

  async verifyOtp(): Promise<void> {
    if (this.otpForm.invalid || this.loading()) return;
    const { otp, role } = this.otpForm.getRawValue();
    this.loading.set(true);
    this.statusMessage.set('');
    try {
      const idToken = await this.firebasePhone.verifyOtp(otp);
      this.api
        .post<AuthResponse>('/auth/firebase-phone', {
          idToken,
          role,
        })
        .subscribe({
          next: (res) => this.handleAuthenticatedUser(res),
          error: (err: { error?: { message?: string | string[] } }) => {
            this.loading.set(false);
            const msg = err?.error?.message;
            this.statusMessage.set(
              Array.isArray(msg)
                ? msg.join(', ')
                : (msg ?? 'Could not verify Firebase phone token.'),
            );
          },
        });
    } catch (err: unknown) {
      this.loading.set(false);
      const msg = err instanceof Error ? err.message : 'Invalid or expired OTP.';
      this.statusMessage.set(msg);
    }
  }

  submitEmail(): void {
    if (this.emailForm.invalid || this.loading()) return;
    const { email, password } = this.emailForm.getRawValue();
    this.loading.set(true);
    this.statusMessage.set('');

    this.api
      .post<AuthResponse>('/auth/login', {
        email: email.trim(),
        password,
      })
      .subscribe({
        next: (res) => this.handleAuthenticatedUser(res, email),
        error: (err: { error?: { message?: string | string[] } }) => {
          this.loading.set(false);
          const msg = err?.error?.message;
          this.statusMessage.set(
            Array.isArray(msg)
              ? msg.join(', ')
              : (msg ?? 'Invalid email or password.'),
          );
        },
      });
  }

  private handleAuthenticatedUser(res: AuthResponse, fallbackEmail?: string): void {
    this.auth.setSession(
      {
        id: res.user.id,
        fullName: res.user.fullName,
        email: res.user.email ?? fallbackEmail,
        phone: res.user.phone ?? undefined,
        role: res.user.role,
        authProvider: res.user.authProvider ?? 'LOCAL',
        children: [],
      },
      res.accessToken,
    );

    if (res.user.role === UserRole.ADMIN) {
      this.loading.set(false);
      this.router.navigateByUrl('/admin');
      return;
    }

    if (res.user.role === UserRole.TUTOR) {
      this.api.get<TutorMeResponse>('/tutors/me').subscribe({
        next: (profile) => {
          this.loading.set(false);
          const profileId = profile._id ?? profile.id;
          if (profileId) {
            const current = this.auth.user();
            if (current) {
              this.auth.setSession(
                { ...current, tutorProfileId: profileId },
                res.accessToken,
              );
            }
            this.router.navigate(['/tutor', profileId]);
            return;
          }
          this.router.navigateByUrl('/tutor/onboarding');
        },
        error: () => {
          this.loading.set(false);
          this.router.navigateByUrl('/tutor/onboarding');
        },
      });
      return;
    }

    // PARENT — check saved profile in MongoDB
    this.api.get<ParentMeResponse | null>('/parents/me').subscribe({
      next: (profile) => {
        this.loading.set(false);
        if (profile && profile.children && profile.children.length > 0) {
          const current = this.auth.user();
          if (current) {
            this.auth.setSession(
              {
                ...current,
                state: profile.state,
                city: profile.city,
                pincode: profile.pincode,
                locality: profile.locality,
                defaultLat: profile.defaultLat,
                defaultLng: profile.defaultLng,
                locationConsentGranted: profile.locationConsentGranted,
                children: profile.children,
              },
              res.accessToken,
            );
          }
          this.navigateParentWithSuggestions(profile.children[0]);
          return;
        }
        this.router.navigateByUrl('/parent/onboarding');
      },
      error: () => {
        this.loading.set(false);
        this.router.navigateByUrl('/parent/onboarding');
      },
    });
  }

  private navigateParentWithSuggestions(firstChild?: {
    subjects?: string[];
    classLevel?: string;
    preferredBatchSize?: string;
    okWithCoEdBatch?: boolean;
  }): void {
    this.router.navigate(['/find-tutors'], {
      queryParams: {
        suggested: 1,
        subject: firstChild?.subjects?.[0] ?? null,
        classLevel: firstChild?.classLevel ?? null,
        batchSize: firstChild?.preferredBatchSize ?? null,
        sameGenderOnly:
          firstChild && firstChild.okWithCoEdBatch === false ? 1 : null,
      },
    });
  }
}
