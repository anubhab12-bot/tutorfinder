import { Injectable } from '@angular/core';
import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  ConfirmationResult,
  GoogleAuthProvider,
  RecaptchaVerifier,
  getAuth,
  signInWithPhoneNumber,
  signInWithPopup,
} from 'firebase/auth';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class FirebasePhoneAuthService {
  private app: FirebaseApp | null = null;
  private auth: Auth | null = null;
  private recaptcha: RecaptchaVerifier | null = null;
  private confirmation: ConfirmationResult | null = null;

  isConfigured(): boolean {
    const cfg = environment.firebase;
    return Boolean(cfg?.apiKey && cfg?.authDomain && cfg?.projectId && cfg?.appId);
  }

  private ensureAuth(): Auth {
    if (!this.isConfigured()) {
      throw new Error('Firebase Web config is not set in environment.');
    }
    if (!this.app) {
      this.app = getApps().length
        ? getApps()[0]
        : initializeApp(environment.firebase!);
      this.auth = getAuth(this.app);
    }
    return this.auth!;
  }

  normalizeE164(raw: string): string {
    const cleaned = raw.replace(/[\s()-]/g, '');
    if (cleaned.startsWith('+')) return cleaned;
    const digits = cleaned.replace(/\D/g, '');
    if (digits.length === 10) return `+91${digits}`;
    return `+${digits}`;
  }

  async sendOtp(rawPhone: string, containerId = 'recaptcha-container'): Promise<void> {
    const auth = this.ensureAuth();
    if (this.recaptcha) {
      this.recaptcha.clear();
      this.recaptcha = null;
    }
    this.recaptcha = new RecaptchaVerifier(auth, containerId, {
      size: 'invisible',
    });
    const e164 = this.normalizeE164(rawPhone);
    this.confirmation = await signInWithPhoneNumber(auth, e164, this.recaptcha);
  }

  async signInWithGoogle(): Promise<string> {
    const auth = this.ensureAuth();
    const provider = new GoogleAuthProvider();
    const credential = await signInWithPopup(auth, provider);
    return credential.user.getIdToken();
  }

  async verifyOtp(code: string): Promise<string> {
    if (!this.confirmation) {
      throw new Error('Please request an OTP first.');
    }
    const credential = await this.confirmation.confirm(code.trim());
    return credential.user.getIdToken();
  }
}
