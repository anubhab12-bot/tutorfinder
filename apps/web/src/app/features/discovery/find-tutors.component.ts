import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  BatchSize,
  DISTANCE_BANDS,
  TeachingArrangement,
} from '@tutorfinder/contracts';
import { AuthStore } from '../../core/services/auth.store';
import { TutorCatalogService } from '../../core/services/tutor-catalog.service';
import { StateBannerComponent } from '../../shared/components/state-banner.component';

@Component({
  selector: 'tf-find-tutors',
  standalone: true,
  imports: [FormsModule, RouterLink, StateBannerComponent],
  template: `
    <section class="wrap page">
      <div class="page-head">
        <div>
          <h1>Find tutors near you</h1>
          <p class="muted">
            Showing {{ filteredTutors().length }} approved tutors (mock preview data until teacher portal is live)
            · {{ userLocationLabel() }}
          </p>
        </div>
        <div class="head-actions">
          <button type="button" class="btn btn-outline" (click)="useMyLocation()">
            {{ locationEnabled() ? 'Location active' : 'Use my location' }}
          </button>
          <div class="mobile-toggle">
            <button
              type="button"
              class="btn"
              [class.btn-primary]="mobileView() === 'list'"
              [class.btn-outline]="mobileView() !== 'list'"
              (click)="mobileView.set('list')"
            >
              List
            </button>
            <button
              type="button"
              class="btn"
              [class.btn-primary]="mobileView() === 'map'"
              [class.btn-outline]="mobileView() !== 'map'"
              (click)="mobileView.set('map')"
            >
              Map
            </button>
          </div>
        </div>
      </div>

      @if (isSuggested()) {
        <div class="suggest-banner">
          <strong>Suggested automatically for your child's requirements</strong>
          <span>
            Matched from your registration details ({{ subject() || 'All subjects' }} ·
            {{ classLevel() || 'All classes' }} ·
            {{ batchLabel(batchSize()) || 'Any batch' }}). Adjust filters anytime below.
          </span>
        </div>
      }

      <div class="filters card">
        <label>
          <span>Subject</span>
          <select [ngModel]="subject()" (ngModelChange)="subject.set($event)">
            <option value="">All subjects</option>
            @for (s of catalog.subjects; track s) {
              <option [value]="s">{{ s }}</option>
            }
          </select>
        </label>
        <label>
          <span>Class</span>
          <select [ngModel]="classLevel()" (ngModelChange)="classLevel.set($event)">
            <option value="">All classes</option>
            @for (c of catalog.classes; track c) {
              <option [value]="c">{{ c }}</option>
            }
          </select>
        </label>
        <label>
          <span>Batch size</span>
          <select [ngModel]="batchSize()" (ngModelChange)="batchSize.set($event)">
            <option value="">All batch sizes</option>
            @for (b of catalog.batchOptions; track b.value) {
              <option [value]="b.value">{{ b.label }}</option>
            }
          </select>
        </label>
        <label>
          <span>Price filter</span>
          <select [ngModel]="priceBand()" (ngModelChange)="priceBand.set($event)">
            <option value="">Any price</option>
            <option value="0-3500">Under ₹3,500</option>
            <option value="3500-5000">₹3,500 – ₹5,000</option>
            <option value="5000-7000">₹5,000 – ₹7,000</option>
            <option value="7000+">₹7,000+</option>
          </select>
        </label>
        <label>
          <span>Distance</span>
          <select [ngModel]="distanceBand()" (ngModelChange)="distanceBand.set($event)">
            <option value="">Any distance</option>
            @for (d of distanceBands; track d.label) {
              <option [value]="d.label">{{ d.label }}</option>
            }
          </select>
        </label>
        <label>
          <span>Arrangement</span>
          <select [ngModel]="arrangement()" (ngModelChange)="arrangement.set($event)">
            <option value="">Any mode</option>
            <option [value]="HOME_VISIT">Home visit</option>
            <option [value]="TUTOR_LOCATION">Tutor location</option>
          </select>
        </label>
      </div>

      @if (filteredTutors().length === 0) {
        <tf-state-banner
          kind="empty"
          title="No tutors match these filters"
          message="Try selecting a wider distance band, batch size, or price range."
        />
      } @else {
        <div class="split-layout">
          <div class="list-col" [class.hidden-mobile]="mobileView() === 'map'">
            @for (t of filteredTutors(); track t.id) {
              <article
                class="card result-card"
                [class.active]="mapFocusMode() === 'tutor' && selectedId() === t.id"
                (click)="selectTutor(t.id)"
              >
                <div class="row-top">
                  <div class="avatar">{{ t.initials }}</div>
                  <div class="meta">
                    <h3>{{ t.displayName }}</h3>
                    <span class="muted">
                      {{ t.areaLabel }} · {{ t.distanceKm }} km · {{ t.yearsExperience }} yrs exp
                    </span>
                  </div>
                  <button
                    type="button"
                    class="fav-btn"
                    (click)="$event.stopPropagation(); catalog.toggleFavourite(t.id)"
                  >
                    {{ catalog.isFavourite(t.id) ? 'Saved' : 'Save' }}
                  </button>
                </div>

                <div class="tags">
                  <span class="pill">Verified</span>
                  @for (s of t.subjects; track s) {
                    <span class="tag">{{ s }}</span>
                  }
                  @for (b of t.batchSizes; track b) {
                    <span class="mode">{{ batchLabel(b) }}</span>
                  }
                </div>

                <div class="row-foot">
                  <div>
                    <strong class="price">₹{{ t.startingFee }}</strong>
                    <span class="muted"> / month</span>
                    <span class="score">Match {{ t.rankingScore }}/100</span>
                  </div>
                  <a [routerLink]="['/tutor', t.id]" class="btn btn-primary">View Profile</a>
                </div>
              </article>
            }
          </div>

          <aside class="map-col card" [class.hidden-mobile]="mobileView() === 'list'">
            <div class="map-toolbar">
              <div>
                <strong>Google Maps — Live Location Discovery</strong>
                <p class="map-sub muted">
                  @if (mapFocusMode() === 'me') {
                    Focused on your location ({{ userLocationLabel() }})
                  } @else if (activeTutor()) {
                    Focused on {{ activeTutor()!.displayName }} ({{ activeTutor()!.areaLabel }})
                  } @else {
                    Focused on {{ userLocationLabel() }}
                  }
                </p>
              </div>
              <span class="pill">Approximate</span>
            </div>

            <iframe
              class="gmap-frame"
              [src]="googleMapUrl()"
              loading="lazy"
              referrerpolicy="no-referrer-when-downgrade"
              title="TutorFinder Google Maps location view"
            ></iframe>

            <div class="pin-strip">
              <button
                type="button"
                class="pin-chip"
                [class.active]="mapFocusMode() === 'me'"
                (click)="focusMyLocation()"
              >
                My Location
              </button>
              @for (t of filteredTutors(); track t.id) {
                <button
                  type="button"
                  class="pin-chip"
                  [class.active]="mapFocusMode() === 'tutor' && selectedId() === t.id"
                  (click)="selectTutor(t.id)"
                >
                  {{ t.displayName }} · {{ t.distanceKm }} km
                </button>
              }
            </div>
          </aside>
        </div>
      }
    </section>
  `,
  styles: `
    .page { padding: 28px 0 48px; }
    .page-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; margin-bottom: 16px; flex-wrap: wrap; }
    .page-head h1 { font-size: 30px; }
    .page-head p { margin: 4px 0 0; }
    .head-actions { display: flex; gap: 10px; align-items: center; }
    .suggest-banner { background: var(--purple-soft); border: 1px solid #d7d2ff; color: #362e94; padding: 12px 16px; border-radius: 12px; margin-bottom: 16px; display: flex; flex-direction: column; gap: 2px; font-size: 13px; }
    .filters { display: grid; grid-template-columns: repeat(6, 1fr); gap: 12px; margin-bottom: 20px; padding: 16px; }
    .filters label { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 700; color: var(--muted); }
    .filters select { border: 1px solid var(--line); border-radius: 9px; padding: 8px; background: var(--white); color: var(--ink); }
    .split-layout { display: grid; grid-template-columns: 1.05fr 0.95fr; gap: 18px; align-items: start; }
    .list-col { display: grid; gap: 14px; }
    .result-card { cursor: pointer; transition: border-color 0.15s ease, box-shadow 0.15s ease; }
    .result-card.active { border-color: var(--purple); box-shadow: 0 8px 24px rgba(88, 72, 232, 0.12); }
    .row-top { display: flex; align-items: center; gap: 12px; }
    .meta h3 { font-size: 17px; }
    .avatar { width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; background: var(--purple-soft); color: var(--purple); font-weight: 800; flex-shrink: 0; }
    .fav-btn { margin-left: auto; border: 1px solid var(--line); background: var(--white); border-radius: 8px; padding: 6px 10px; font-size: 12px; font-weight: 700; cursor: pointer; }
    .tags { display: flex; flex-wrap: wrap; gap: 6px; margin: 12px 0; }
    .pill { background: var(--green-soft); color: var(--green); font-size: 11px; font-weight: 800; padding: 4px 8px; border-radius: 30px; }
    .tag { background: var(--purple-soft); color: var(--purple); font-size: 11px; font-weight: 700; padding: 4px 8px; border-radius: 7px; }
    .mode { background: #f3f4f6; color: var(--ink); font-size: 11px; font-weight: 600; padding: 4px 8px; border-radius: 7px; }
    .row-foot { display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--line); padding-top: 12px; gap: 8px; flex-wrap: wrap; }
    .price { font: 800 18px 'Plus Jakarta Sans', sans-serif; }
    .score { display: inline-block; margin-left: 8px; font-size: 11px; font-weight: 700; color: var(--purple); background: var(--purple-soft); padding: 3px 7px; border-radius: 20px; }
    .map-col { position: sticky; top: 88px; padding: 14px; display: grid; gap: 12px; }
    .map-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .map-sub { margin: 2px 0 0; font-size: 12px; }
    .gmap-frame { width: 100%; height: 430px; border: 1px solid var(--line); border-radius: 14px; }
    .pin-strip { display: flex; gap: 6px; flex-wrap: wrap; }
    .pin-chip { border: 1px solid var(--line); background: var(--white); padding: 6px 10px; border-radius: 20px; font-size: 12px; font-weight: 600; cursor: pointer; }
    .pin-chip.active { background: var(--purple); color: var(--white); border-color: var(--purple); }
    .mobile-toggle { display: none; gap: 8px; }
    .muted { color: var(--muted); }
    @media (max-width: 960px) {
      .filters { grid-template-columns: repeat(2, 1fr); }
      .split-layout { grid-template-columns: 1fr; }
      .mobile-toggle { display: flex; }
      .hidden-mobile { display: none; }
      .map-col { position: static; }
      .gmap-frame { height: 340px; }
    }
  `,
})
export class FindTutorsComponent implements OnInit {
  readonly catalog = inject(TutorCatalogService);
  private readonly auth = inject(AuthStore);
  private readonly route = inject(ActivatedRoute);
  private readonly sanitizer = inject(DomSanitizer);

  readonly HOME_VISIT = TeachingArrangement.HOME_VISIT;
  readonly TUTOR_LOCATION = TeachingArrangement.TUTOR_LOCATION;
  readonly distanceBands = DISTANCE_BANDS;

  readonly isSuggested = signal(
    this.route.snapshot.queryParamMap.get('suggested') === '1',
  );
  readonly subject = signal(this.route.snapshot.queryParamMap.get('subject') ?? '');
  readonly classLevel = signal(this.route.snapshot.queryParamMap.get('classLevel') ?? '');
  readonly batchSize = signal(this.route.snapshot.queryParamMap.get('batchSize') ?? '');
  readonly priceBand = signal('');
  readonly distanceBand = signal('');
  readonly arrangement = signal('');
  readonly selectedId = signal<string | null>(this.catalog.tutors()[0]?.id ?? null);
  readonly mapFocusMode = signal<'me' | 'tutor'>('me');
  readonly mobileView = signal<'list' | 'map'>('list');
  readonly locationEnabled = signal(!!this.auth.user()?.locationConsentGranted);
  readonly userCoords = signal<{ lat: number; lng: number }>({
    lat: this.auth.user()?.defaultLat ?? 22.5726,
    lng: this.auth.user()?.defaultLng ?? 88.3639,
  });
  readonly userLocationLabel = signal(
    this.auth.user()?.locality ||
      (this.auth.user()?.locationConsentGranted
        ? 'Your current location (approx.)'
        : 'Default area: Kolkata'),
  );

  ngOnInit(): void {
    const saved = this.auth.user();
    if (saved?.locationConsentGranted && saved.defaultLat != null && saved.defaultLng != null) {
      this.userCoords.set({ lat: saved.defaultLat, lng: saved.defaultLng });
      this.locationEnabled.set(true);
      this.mapFocusMode.set('me');
    } else if (this.isSuggested()) {
      this.useMyLocation();
    }
  }

  selectTutor(id: string): void {
    this.selectedId.set(id);
    this.mapFocusMode.set('tutor');
  }

  focusMyLocation(): void {
    this.mapFocusMode.set('me');
    if (!this.locationEnabled()) {
      this.useMyLocation();
    }
  }

  useMyLocation(): void {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        this.userCoords.set({ lat, lng });
        this.locationEnabled.set(true);
        this.mapFocusMode.set('me');
        this.userLocationLabel.set(
          `Your current location (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
        );
        this.auth.updateUserLocation(lat, lng);
      },
      () => {
        this.userLocationLabel.set('Location denied · Default area: Kolkata');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  batchLabel(value: string): string {
    if (value === BatchSize.SMALL_GROUP) return 'Small group';
    if (value === BatchSize.MEDIUM_GROUP) return 'Medium group';
    if (value === BatchSize.LARGE_GROUP) return 'Large group';
    return '';
  }

  readonly filteredTutors = computed(() => {
    const band = this.distanceBands.find((d) => d.label === this.distanceBand());
    const price = this.priceBand();

    return this.catalog
      .tutors()
      .filter((t) => {
        if (this.subject() && !t.subjects.includes(this.subject())) return false;
        if (this.classLevel() && !t.classes.includes(this.classLevel())) return false;
        if (this.batchSize() && !t.batchSizes.includes(this.batchSize() as BatchSize)) return false;
        if (
          this.arrangement() &&
          !t.arrangements.includes(this.arrangement() as TeachingArrangement)
        ) {
          return false;
        }
        if (band) {
          if (t.distanceKm < band.minKm) return false;
          if (band.maxKm !== null && t.distanceKm > band.maxKm) return false;
        }
        if (price === '0-3500' && t.startingFee >= 3500) return false;
        if (price === '3500-5000' && (t.startingFee < 3500 || t.startingFee > 5000)) return false;
        if (price === '5000-7000' && (t.startingFee < 5000 || t.startingFee > 7000)) return false;
        if (price === '7000+' && t.startingFee < 7000) return false;
        return true;
      })
      .sort((a, b) => b.rankingScore - a.rankingScore);
  });

  readonly activeTutor = computed(
    () =>
      this.filteredTutors().find((t) => t.id === this.selectedId()) ??
      this.filteredTutors()[0] ??
      null,
  );

  readonly googleMapUrl = computed<SafeResourceUrl>(() => {
    const focusMe = this.mapFocusMode() === 'me';
    const target = focusMe ? null : this.activeTutor();
    const lat = target?.lat ?? this.userCoords().lat;
    const lng = target?.lng ?? this.userCoords().lng;
    const url = `https://maps.google.com/maps?q=${lat},${lng}&z=15&output=embed`;
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  });
}
