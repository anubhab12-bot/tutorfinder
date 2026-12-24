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
        <p class="muted">Choose your preferred sign-in method.</p>

        <div class="auth-tabs" role="tablist">
          <button type="button" [class.active]="mode() === 'email'" (click)="mode.set('email')">
            Email
          </button>
          <button type="button" [class.active]="mode() === 'mobile'" (click)="mode.set('mobile')">
            Mobile OTP
          </button>
        </div>

        <button type="button" class="btn btn-outline full google-btn" (click)="signInWithGoogle()">
          <span class="g-badge">G</span>
          Continue with Google
        </button>

        <div class="divider"><span>or continue with {{ mode() === 'email' ? 'email' : 'mobile number' }}</span></div>

        @if (statusMessage()) {
          <tf-state-banner kind="empty" title="Info" [message]="statusMessage()" />
        }

        @if (mode() === 'email') {
          <form [formGroup]="emailForm" (ngSubmit)="submitEmail()">
            <label>
              <span>Email</span>
              <input type="email" formControlName="email" class="field" placeholder="you@example.com" />
            </label>
            <label>
              <span>Password</span>
              <input type="password" formControlName="password" class="field" placeholder="••••••••" />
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
        } @else {
          <form [formGroup]="otpForm" (ngSubmit)="verifyOtp()">
            <label>
              <span>Workspace role (for new accounts)</span>
              <select formControlName="role" class="field">
                <option [value]="UserRole.PARENT">Parent / Guardian</option>
                <option [value]="UserRole.TUTOR">Tutor</option>
              </select>
            </label>
            <label>
              <span>Mobile number (10 digits)</span>
              <div class="inline-row">
                <div class="phone-wrap">
                  <span class="prefix">+91</span>
                  <input
                    type="tel"
                    formControlName="phone"
                    maxlength="10"
                    inputmode="numeric"
                    class="field phone-input"
                    placeholder="9876543210"
                    (input)="sanitizeOtpPhone($event)"
                  />
                </div>
                <button type="button" class="btn btn-outline" [disabled]="loading() || otpForm.controls.phone.invalid" (click)="sendOtp()">
                  {{ otpSent() ? 'Resend' : 'Send OTP' }}
                </button>
              </div>
            </label>
            @if (otpSent()) {
              <label>
                <span>6-digit OTP</span>
                <input type="text" formControlName="otp" maxlength="6" class="field" placeholder="Enter 6-digit OTP" />
              </label>
              <button type="submit" class="btn btn-primary full" [disabled]="otpForm.invalid || loading()">
                {{ loading() ? 'Verifying...' : 'Verify & Sign in' }}
              </button>
            }
            <div id="recaptcha-container"></div>
          </form>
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
  readonly statusMessage = signal('');

  readonly emailForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    role: [UserRole.PARENT, Validators.required],
  });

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

  signInWithGoogle(): void {
    const saved = this.auth.findSavedProfile(UserRole.PARENT, {
      email: 'parent.google@example.com',
      authProvider: 'GOOGLE',
    });
    const user = saved ?? {
      id: 'google-preview-user',
      fullName: 'Google User',
      email: 'parent.google@example.com',
      role: UserRole.PARENT,
      authProvider: 'GOOGLE' as const,
      children: [],
    };
    this.auth.setSession(user, 'preview-google-session');
    if (user.children && user.children.length > 0) {
      this.navigateParentWithSuggestions(user.children[0]);
      return;
    }
    this.router.navigateByUrl('/parent/onboarding');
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
