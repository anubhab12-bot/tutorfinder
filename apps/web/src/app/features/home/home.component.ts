import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { UserRole } from '@tutorfinder/contracts';
import { AuthStore } from '../../core/services/auth.store';
import { GeocodingService } from '../../core/services/geocoding.service';
import { TutorCatalogService } from '../../core/services/tutor-catalog.service';
import { NearbyTutorsMapComponent } from '../../shared/components/nearby-tutors-map.component';

@Component({
  selector: 'tf-home',
  standalone: true,
  imports: [RouterLink, FormsModule, NearbyTutorsMapComponent],
  template: `
    <section class="hero">
      <div class="wrap hero-grid">
        <div>
          <span class="eyebrow">Hyperlocal Home-Tutor Marketplace</span>
          <h1>Find trusted <em>home tutors</em> near you</h1>
          <p class="lead">
            See verified tutors gathered around your location — just like finding
            a nearby cab. Compare fees transparently and send enquiries safely.
          </p>

          <form class="searchbox" (ngSubmit)="goSearch()">
            <label class="searchfield">
              <small>Subject</small>
              <select [(ngModel)]="subject" name="subject">
                <option value="">All subjects</option>
                @for (s of catalog.subjects; track s) {
                  <option [value]="s">{{ s }}</option>
                }
              </select>
            </label>
            <label class="searchfield">
              <small>Class</small>
              <select [(ngModel)]="classLevel" name="classLevel">
                <option value="">All classes</option>
                @for (c of catalog.classes; track c) {
                  <option [value]="c">{{ c }}</option>
                }
              </select>
            </label>
            <button type="submit" class="btn btn-primary">Find Nearby</button>
          </form>

          <div class="loc-row">
            <button type="button" class="btn btn-outline" (click)="locateMe()">
              {{ located() ? 'Location active' : 'Use my location' }}
            </button>
            <span class="muted small">{{ locationLabel() }}</span>
          </div>

          @if (isTutor()) {
            <div class="tutor-quick-bar">
              <a
                [routerLink]="auth.user()?.tutorProfileId ? ['/tutor', auth.user()!.tutorProfileId!] : '/tutor/onboarding'"
                class="btn btn-primary"
              >
                My Tutor Profile
              </a>
              <a routerLink="/messages" class="btn btn-outline">Enquiries &amp; Chat</a>
            </div>
          }
        </div>

        <div class="hero-art card">
          <div class="map-head">
            <strong>Top {{ Math.min(catalog.tutors().length, 5) }} tutors near you</strong>
            <span class="pill">{{ isTutor() ? 'Peer overview' : 'Top 5 nearby' }}</span>
          </div>
          <tf-nearby-tutors-map
            [centerLat]="catalog.centerCoords().lat"
            [centerLng]="catalog.centerCoords().lng"
            [radiusKm]="6"
            [height]="290"
            [tutors]="catalog.tutors().slice(0, 5)"
            [selectedId]="selectedId()"
            (tutorSelected)="selectedId.set($event)"
            (centerChanged)="onMapCenterChanged($event)"
          />
          <p class="map-hint muted">
            Showing top 5 ranked tutors nearby. Open Find Tutors to browse all {{ catalog.tutors().length }} tutors.
          </p>
        </div>
      </div>
    </section>

    <section class="wrap section">
      <div class="section-head">
        <div>
          <h2>Top 5 verified tutors near you</h2>
          <p class="muted">
            {{
              isTutor()
                ? 'Non-personal marketplace overview (personal bio, photo & schooling hidden for peer tutors)'
                : 'Highest-ranked profiles nearby — open the full directory to browse all tutors'
            }}
          </p>
        </div>
        <a routerLink="/find-tutors" class="btn btn-outline">
          Find all tutors ({{ catalog.tutors().length }}) →
        </a>
      </div>

      <div class="cards">
        @for (t of catalog.tutors().slice(0, 5); track t.id) {
          <article class="card tutor-card">
            <div class="person">
              @if (!isTutor() && t.profilePhotoUrl) {
                <img [src]="t.profilePhotoUrl" [alt]="t.displayName" class="avatar avatar-img" />
              } @else {
                <div class="avatar">{{ t.initials }}</div>
              }
              <div>
                <h3>{{ t.displayName }}</h3>
                <span class="muted">{{ t.distanceKm }} km away · {{ t.yearsExperience }} yrs exp</span>
              </div>
              <span class="pill">Verified</span>
            </div>
            <div class="tags">
              @for (s of t.subjects; track s) {
                <span class="tag">{{ s }}</span>
              }
            </div>
            @if (!isTutor()) {
              <p class="bio">
                {{ plainBioPreview(t.bio) }}
                <a
                  [routerLink]="auth.isAuthenticated() ? ['/tutor', t.id] : ['/login']"
                  class="see-more-link"
                >
                  See more →
                </a>
              </p>
            } @else {
              <p class="bio">
                {{ t.classes.join(', ') }} · {{ t.boards.join(', ') || 'All boards' }}
              </p>
            }
            <div class="cardfoot">
              <div>
                <strong class="price">₹{{ t.startingFee }}</strong>
                <span class="muted"> / month</span>
              </div>
              <a
                [routerLink]="auth.isAuthenticated() ? ['/tutor', t.id] : ['/login']"
                class="btn btn-outline"
              >
                {{ isTutor() ? 'View summary →' : (auth.isAuthenticated() ? 'View profile →' : 'Sign in to view →') }}
              </a>
            </div>
          </article>
        }
      </div>
    </section>
  `,
  styles: `
    .hero {
      padding: 52px 0 46px;
      background: linear-gradient(180deg, #ffffff 0%, #f5f3ee 100%);
      border-bottom: 1px solid var(--line);
    }
    .hero-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr);
      align-items: center;
      gap: 40px;
    }
    .hero-grid > * {
      min-width: 0;
      max-width: 100%;
    }
    .eyebrow {
      display: inline-block;
      background: var(--purple-soft);
      color: var(--purple);
      border: 1px solid #dbe4ff;
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
    }
    h1 {
      font-size: clamp(32px, 4.6vw, 50px);
      line-height: 1.1;
      margin: 18px 0 14px;
    }
    h1 em {
      color: var(--purple);
      font-style: normal;
    }
    .lead {
      color: var(--muted);
      font-size: 16px;
      max-width: 520px;
    }
    .searchbox {
      margin-top: 24px;
      background: var(--white);
      padding: 8px 10px;
      border: 1px solid var(--line);
      border-radius: 14px;
      box-shadow: var(--shadow);
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      max-width: 580px;
    }
    .searchfield {
      flex: 1 1 0;
      min-width: 0;
      padding: 6px 10px;
      border-right: 1px solid var(--line);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .searchfield:last-of-type {
      border-right: 0;
    }
    .searchfield small {
      color: var(--muted);
      font-size: 11px;
      font-weight: 600;
    }
    .searchfield select {
      border: 0;
      background: transparent;
      color: var(--ink);
      font-weight: 600;
      outline: none;
      width: 100%;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .searchbox .btn-primary {
      white-space: nowrap;
      flex-shrink: 0;
    }
    .loc-row {
      margin-top: 14px;
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .small { font-size: 12px; }
    .hero-art {
      padding: 14px;
      box-shadow: var(--shadow);
    }
    .map-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
    }
    .map-hint {
      margin: 8px 0 0;
      font-size: 11px;
    }
    .tutor-quick-bar {
      display: flex;
      gap: 10px;
      margin-top: 14px;
      flex-wrap: wrap;
    }
    .avatar-img {
      object-fit: cover;
      border: 1px solid var(--line);
    }
    .avatar {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: var(--purple-soft);
      color: var(--purple);
      font-weight: 800;
      flex-shrink: 0;
    }
    .section { padding: 48px 0; }
    .section-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      margin-bottom: 22px;
      flex-wrap: wrap;
    }
    .section-head p { margin: 4px 0 0; }
    .cards {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 18px;
    }
    .person { display: flex; align-items: center; gap: 12px; }
    .person h3 { font-size: 16px; }
    .pill {
      margin-left: auto;
      background: var(--green-soft);
      color: var(--green);
      font-size: 11px;
      font-weight: 800;
      padding: 5px 9px;
      border-radius: 30px;
    }
    .tags { margin-top: 12px; display: flex; gap: 6px; flex-wrap: wrap; }
    .tag {
      background: var(--purple-soft);
      color: var(--purple);
      padding: 4px 8px;
      border-radius: 7px;
      font-size: 11px;
      font-weight: 700;
    }
    .bio { color: var(--muted); font-size: 13px; margin: 12px 0; line-height: 1.5; }
    .see-more-link { color: var(--purple); font-weight: 700; margin-left: 4px; white-space: nowrap; }
    .cardfoot {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-top: 1px solid var(--line);
      padding-top: 12px;
    }
    .price { font: 800 18px 'Plus Jakarta Sans', sans-serif; }
    .muted { color: var(--muted); }
    @media (max-width: 900px) {
      .hero-grid, .cards { grid-template-columns: minmax(0, 1fr); gap: 24px; }
      .searchbox { flex-direction: column; align-items: stretch; }
      .searchfield { border-right: 0; border-bottom: 1px solid var(--line); }
      .searchfield:last-of-type { border-bottom: 0; }
    }
    @media (max-width: 600px) {
      .hero { padding: 28px 0 28px; }
      .searchbox { padding: 12px; }
      .hero-art { padding: 14px; }
      .map-head { flex-wrap: wrap; gap: 8px; }
    }
  `,
})
export class HomeComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly geocoding = inject(GeocodingService);
  readonly auth = inject(AuthStore);
  readonly catalog = inject(TutorCatalogService);
  readonly Math = Math;

  isTutor(): boolean {
    return this.auth.user()?.role === UserRole.TUTOR;
  }

  subject = '';
  classLevel = '';
  readonly selectedId = signal<string | null>(null);
  readonly located = signal(false);
  readonly locationLabel = signal('Detecting your location...');

  ngOnInit(): void {
    const saved = this.auth.user();
    if (saved?.locationConsentGranted && saved.defaultLat != null && saved.defaultLng != null) {
      this.catalog.setSearchCenter(saved.defaultLat, saved.defaultLng);
      this.located.set(true);
      this.locationLabel.set(saved.locality || 'Showing tutors around your saved location');
    } else {
      this.locateMe();
    }
  }

  locateMe(): void {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      void this.applyPincodeFallback();
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        this.catalog.setSearchCenter(lat, lng);
        this.auth.updateUserLocation(lat, lng);
        this.located.set(true);
        this.locationLabel.set(`Showing tutors around you (${lat.toFixed(3)}, ${lng.toFixed(3)})`);
      },
      () => {
        void this.applyPincodeFallback();
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  private async applyPincodeFallback(): Promise<void> {
    const saved = this.auth.user();
    if (saved?.pincode) {
      const geocoding = this.geocoding;
      const hit = await geocoding.geocodePincode(
        saved.pincode,
        saved.city,
        saved.state,
      );
      if (hit && !this.located()) {
        this.catalog.setSearchCenter(hit.lat, hit.lng);
        this.located.set(true);
        this.locationLabel.set(
          `Showing tutors near pincode ${saved.pincode} · Allow location for GPS`,
        );
        return;
      }
    }
    if (saved?.defaultLat != null && saved?.defaultLng != null && !this.located()) {
      this.catalog.setSearchCenter(saved.defaultLat, saved.defaultLng);
      this.located.set(true);
      this.locationLabel.set(saved.locality || 'Showing tutors near your saved area');
      return;
    }
    this.locationLabel.set('Location blocked · Tap the map to choose any area');
  }

  onMapCenterChanged(coords: { lat: number; lng: number }): void {
    this.catalog.setSearchCenter(coords.lat, coords.lng);
    this.located.set(true);
    this.locationLabel.set(`Selected spot (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)})`);
  }

  plainBioPreview(raw: string): string {
    const clean = (raw ?? '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (clean.length <= 115) return clean;
    return `${clean.slice(0, 115).trimEnd()}...`;
  }

  goSearch(): void {
    this.router.navigate(['/find-tutors'], {
      queryParams: {
        subject: this.subject || null,
        classLevel: this.classLevel || null,
      },
    });
  }
}
