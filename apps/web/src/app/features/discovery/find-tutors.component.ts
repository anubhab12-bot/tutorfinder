import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  BatchSize,
  DISTANCE_BANDS,
  TeachingArrangement,
  UserRole,
} from '@tutorfinder/contracts';
import { AuthStore } from '../../core/services/auth.store';
import { GeocodingService } from '../../core/services/geocoding.service';
import { TutorCatalogService } from '../../core/services/tutor-catalog.service';
import { NearbyTutorsMapComponent } from '../../shared/components/nearby-tutors-map.component';
import { StateBannerComponent } from '../../shared/components/state-banner.component';

@Component({
  selector: 'tf-find-tutors',
  standalone: true,
  imports: [FormsModule, RouterLink, StateBannerComponent, NearbyTutorsMapComponent, DatePipe],
  template: `
    <section class="wrap page">
      @if (auth.user()?.role === TUTOR_ROLE) {
        <div class="suggest-banner">
          <strong>Peer Privacy Mode</strong>
          <span>
            You can view other tutors' non-personal teaching details (subjects, classes, experience, fees &amp; approximate area). Personal photos, bios, schooling, and occupation are hidden.
          </span>
        </div>
      }
      <div class="page-head">
        <div>
          <h1>Find tutors near you</h1>
          <p class="muted">
            {{ filteredTutors().length }} available tutors gathered around {{ userLocationLabel() }}
          </p>
        </div>
        <div class="head-actions">
          <button type="button" class="btn btn-outline" (click)="useMyLocation()">
            {{ locationEnabled() ? 'Location active' : 'Use my location' }}
          </button>
          <button
            type="button"
            class="btn filter-toggle-btn"
            [class.btn-primary]="filtersOpen()"
            [class.btn-outline]="!filtersOpen()"
            (click)="filtersOpen.set(!filtersOpen())"
          >
            Filters{{ activeFilterCount() ? ' (' + activeFilterCount() + ')' : '' }}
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
            Matched from your onboarding details ({{ subject() || 'All subjects' }} ·
            {{ classLevel() || 'All classes' }} ·
            {{ batchLabel(batchSize()) || 'Any batch' }}). Adjust filters anytime below.
          </span>
        </div>
      }

      <div
        class="filter-drawer"
        [class.open]="filtersOpen()"
        (click)="filtersOpen.set(false)"
      >
        <div class="filter-popup-card" (click)="$event.stopPropagation()">
          <div class="filter-popup-head">
            <div>
              <strong>Filter Tutors</strong>
              @if (activeFilterCount()) {
                <span class="filter-count-pill">{{ activeFilterCount() }} active</span>
              }
            </div>
            <button
              type="button"
              class="filter-close-btn"
              aria-label="Close filters"
              (click)="filtersOpen.set(false)"
            >
              ✕
            </button>
          </div>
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

      <div class="coed-bar">
        <label class="coed-toggle">
          <input
            type="checkbox"
            [ngModel]="sameGenderOnly()"
            (ngModelChange)="sameGenderOnly.set($event)"
          />
          <span>
            Show only tutors offering <strong>separate / single-gender batches</strong>
            (unchecked = co-ed batches allowed)
          </span>
        </label>
      </div>
          <div class="filter-popup-foot">
            <button type="button" class="btn btn-outline" (click)="resetFilters()">
              Reset
            </button>
            <button
              type="button"
              class="btn btn-primary"
              (click)="filtersOpen.set(false)"
            >
              Show {{ filteredTutors().length }} tutors
            </button>
          </div>
        </div>
      </div>

      <div class="split-layout">
        <div class="list-col" [class.hidden-mobile]="mobileView() === 'map'">
          @if (filteredTutors().length === 0) {
            <tf-state-banner
              kind="empty"
              title="No tutors match these filters"
              message="Try selecting a wider distance band, batch size, or price range."
            />
          } @else {
            @for (t of pagedTutors(); track t.id) {
              <article
                class="card result-card"
                [class.active]="selectedId() === t.id"
                (click)="selectedId.set(t.id)"
              >
                <div class="row-top">
                  @if (t.profilePhotoUrl) {
                    <img [src]="t.profilePhotoUrl" [alt]="t.displayName" class="avatar avatar-img" />
                  } @else {
                    <div class="avatar">{{ t.initials }}</div>
                  }
                  <div class="meta">
                    <h3>{{ t.displayName }}</h3>
                    <span class="muted">
                      {{ t.distanceKm }} km away · {{ t.yearsExperience }} yrs exp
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
                    @if (auth.user()?.role !== TUTOR_ROLE) {
                      <span class="masked-phone-pill" title="Number unlocks after confirmation or seat booking">
                        {{ t.contactPhone || '+91 ••••••' }}
                      </span>
                    }
                  </div>
                  <div class="card-cta-row">
                    <a
                      [routerLink]="auth.isAuthenticated() ? ['/messages'] : ['/login']"
                      class="btn btn-outline chat-icon-btn"
                      title="Open Chat"
                      aria-label="Chat with tutor"
                      (click)="$event.stopPropagation()"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" aria-hidden="true">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                      </svg>
                    </a>
                    <a
                      [routerLink]="auth.isAuthenticated() ? ['/tutor', t.id] : ['/login']"
                      class="btn btn-primary"
                    >
                      {{ auth.isAuthenticated() ? 'View Profile →' : 'Sign in to view →' }}
                    </a>
                  </div>
                </div>
              </article>
            }

            @if (totalPages() > 1) {
              <nav class="pagination" aria-label="Tutor list pagination">
                <button
                  type="button"
                  class="btn btn-outline page-btn"
                  [disabled]="safePage() <= 1"
                  (click)="goToPage(safePage() - 1)"
                >
                  ← Prev
                </button>
                <div class="page-nums">
                  @for (p of pageNumbers(); track p) {
                    <button
                      type="button"
                      class="page-num"
                      [class.active]="p === safePage()"
                      (click)="goToPage(p)"
                    >
                      {{ p }}
                    </button>
                  }
                </div>
                <button
                  type="button"
                  class="btn btn-outline page-btn"
                  [disabled]="safePage() >= totalPages()"
                  (click)="goToPage(safePage() + 1)"
                >
                  Next →
                </button>
              </nav>
            }
          }
        </div>

        <aside class="side-col" [class.hidden-mobile]="mobileView() === 'list'">
          <div class="map-col card">
            <div class="map-toolbar">
              <div>
                <strong>Nearby Tutors Around You</strong>
                <p class="map-sub muted">
                  Blue dot = your location · Tap anywhere on the map to move pin
                </p>
              </div>
              <span class="pill">{{ filteredTutors().length }} pins</span>
            </div>

            <tf-nearby-tutors-map
              [centerLat]="catalog.centerCoords().lat"
              [centerLng]="catalog.centerCoords().lng"
              [radiusKm]="activeRadiusKm()"
              [height]="360"
              [tutors]="filteredTutors()"
              [selectedId]="selectedId()"
              (tutorSelected)="selectedId.set($event)"
              (centerChanged)="onMapCenterChanged($event)"
            />
          </div>

          <section class="card side-panel" aria-label="Announcements and recently viewed tutors">
            <div class="side-panel-tabs" role="tablist">
              <button
                type="button"
                class="side-tab"
                [class.active]="sideTab() === 'announcements'"
                (click)="sideTab.set('announcements')"
              >
                <span>Start Dates</span>
                <span class="side-count">{{ batchAnnouncements().length }}</span>
              </button>
              <button
                type="button"
                class="side-tab"
                [class.active]="sideTab() === 'recent'"
                (click)="sideTab.set('recent')"
              >
                <span>Recently Viewed</span>
                <span class="side-count">{{ catalog.recentlyViewed().length }}</span>
              </button>
            </div>

            <div class="side-scroll">
              @if (sideTab() === 'announcements') {
                @if (batchAnnouncements().length === 0) {
                  <p class="side-empty">No upcoming batch or tuition start-date announcements nearby yet.</p>
                } @else {
                  @for (a of batchAnnouncements(); track a.key) {
                    <a
                      [routerLink]="auth.isAuthenticated() ? ['/tutor', a.tutorId] : ['/login']"
                      class="announce-card"
                    >
                      <div class="announce-top">
                        <strong>{{ a.tutorName }} · {{ a.batchName }}</strong>
                        <span class="announce-badge" [class.tuition]="a.kind === 'TUITION'">
                          {{ a.kind === 'TUITION' ? 'Tuition Start' : 'Seat Booking' }}
                        </span>
                      </div>
                      <p class="announce-date">
                        {{ a.kind === 'TUITION' ? 'Tuition starts:' : 'Booking opens:' }}
                        <strong>{{ a.date | date: 'mediumDate' }}</strong>
                        · {{ a.scheduleDays }}
                      </p>
                    </a>
                  }
                }
              } @else {
                @if (catalog.recentlyViewed().length === 0) {
                  <p class="side-empty">Open any tutor profile to see your recently viewed tutors here.</p>
                } @else {
                  @for (r of catalog.recentlyViewed(); track r.id) {
                    <a
                      [routerLink]="auth.isAuthenticated() ? ['/tutor', r.id] : ['/login']"
                      class="announce-card"
                    >
                      <div class="announce-top">
                        <strong>{{ r.displayName }}</strong>
                        <span class="announce-badge">₹{{ r.startingFee }}/mo</span>
                      </div>
                      <p class="announce-date">
                        {{ r.subjects.slice(0, 2).join(', ') }} · {{ r.yearsExperience }} yrs exp
                      </p>
                    </a>
                  }
                }
              }
            </div>
          </section>
        </aside>
      </div>
    </section>
  `,
  styles: `
    .page { padding-top: 28px; padding-bottom: 48px; }
    .page-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; margin-bottom: 16px; flex-wrap: wrap; }
    .page-head h1 { font-size: 30px; }
    .page-head p { margin: 4px 0 0; }
    .head-actions { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    .suggest-banner { background: var(--purple-soft); border: 1px solid #d7d2ff; color: #362e94; padding: 12px 16px; border-radius: 12px; margin-bottom: 16px; display: flex; flex-direction: column; gap: 2px; font-size: 13px; }
    .filters { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 12px; margin-bottom: 12px; padding: 16px; width: 100%; max-width: 100%; }
    .coed-bar { margin: 14px 0 20px; padding: 0 2px; }
    .coed-toggle { display: flex; align-items: flex-start; gap: 10px; font-size: 13px; line-height: 1.45; color: var(--ink); cursor: pointer; width: 100%; }
    .coed-toggle input { margin-top: 3px; flex-shrink: 0; }
    .filters label { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 700; color: var(--muted); min-width: 0; max-width: 100%; }
    .filters select { width: 100%; max-width: 100%; min-width: 0; text-overflow: ellipsis; border: 1px solid var(--line); border-radius: 9px; padding: 8px 10px; background: var(--white); color: var(--ink); }
    .split-layout { display: grid; grid-template-columns: minmax(0, 1.02fr) minmax(0, 0.98fr); gap: 18px; align-items: start; }
    .list-col { display: grid; gap: 16px; }
    .result-card { cursor: pointer; transition: border-color 0.15s ease, box-shadow 0.15s ease; display: grid; gap: 2px; }
    .result-card.active { border-color: var(--purple); box-shadow: 0 8px 24px rgba(88, 72, 232, 0.12); }
    .row-top { display: flex; align-items: center; gap: 12px; }
    .meta h3 { font-size: 17px; }
    .avatar { width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; background: var(--purple-soft); color: var(--purple); font-weight: 800; flex-shrink: 0; }
    .avatar-img { object-fit: cover; border: 1px solid var(--line); }
    .fav-btn { margin-left: auto; border: 1px solid var(--line); background: var(--white); border-radius: 8px; padding: 6px 10px; font-size: 12px; font-weight: 700; cursor: pointer; }
    .tags { display: flex; flex-wrap: wrap; gap: 6px; margin: 12px 0; }
    .pill { background: var(--green-soft); color: var(--green); font-size: 11px; font-weight: 800; padding: 4px 8px; border-radius: 30px; }
    .tag { background: var(--purple-soft); color: var(--purple); font-size: 11px; font-weight: 700; padding: 4px 8px; border-radius: 7px; }
    .mode { background: #f3f4f6; color: var(--ink); font-size: 11px; font-weight: 600; padding: 4px 8px; border-radius: 7px; }
    .row-foot { display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--line); padding-top: 12px; gap: 8px; flex-wrap: wrap; }
    .price { font: 800 18px 'Plus Jakarta Sans', sans-serif; }
    .score { display: inline-block; margin-left: 8px; font-size: 11px; font-weight: 700; color: var(--purple); background: var(--purple-soft); padding: 3px 7px; border-radius: 20px; }
    .masked-phone-pill { display: inline-block; margin-left: 6px; font-size: 11px; font-weight: 700; color: var(--muted); background: #f3f4f6; padding: 3px 8px; border-radius: 20px; }
    .card-cta-row { display: flex; align-items: center; gap: 8px; }
    .chat-icon-btn { padding: 8px 11px; font-size: 15px; line-height: 1; }
    .side-col { position: sticky; top: 88px; display: grid; gap: 16px; }
    .map-col { padding: 14px; display: grid; gap: 10px; }
    .side-panel { padding: 16px; display: grid; gap: 14px; }
    .side-panel-tabs { display: flex; gap: 20px; border-bottom: 1px solid var(--line); }
    .side-tab { border: 0; border-bottom: 2px solid transparent; background: transparent; color: var(--muted); padding: 0 2px 10px; font-size: 13px; font-weight: 600; cursor: pointer; display: inline-flex; align-items: center; gap: 7px; margin-bottom: -1px; transition: color 0.15s ease, border-color 0.15s ease; }
    .side-tab:hover { color: var(--ink); }
    .side-tab.active { color: var(--ink); border-bottom-color: var(--ink); font-weight: 700; }
    .side-count { font-size: 11px; font-weight: 700; padding: 1px 7px; border-radius: 999px; background: var(--bg); color: var(--muted); border: 1px solid var(--line); }
    .side-tab.active .side-count { background: var(--ink); color: var(--white); border-color: var(--ink); }
    .side-scroll { max-height: 290px; overflow-y: auto; display: grid; gap: 8px; padding-right: 4px; }
    .side-empty { margin: 8px 0; font-size: 12px; color: var(--muted); text-align: center; }
    .announce-card { display: grid; gap: 4px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg); transition: border-color 0.12s ease; }
    .announce-card:hover { border-color: var(--purple); background: var(--white); }
    .announce-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 13px; }
    .announce-badge { font-size: 10px; font-weight: 800; padding: 2px 8px; border-radius: 999px; background: var(--purple-soft); color: var(--purple); white-space: nowrap; }
    .announce-badge.tuition { background: var(--green-soft); color: var(--green); }
    .announce-date { margin: 0; font-size: 12px; color: var(--muted); }
    .map-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .map-sub { margin: 2px 0 0; font-size: 12px; }
    .mobile-toggle { display: none; gap: 8px; }
    .filter-toggle-btn { display: none; }
    .filter-popup-head, .filter-popup-foot { display: none; }
    .filter-count-pill { font-size: 11px; font-weight: 700; background: var(--purple-soft); color: var(--purple); padding: 2px 8px; border-radius: 999px; margin-left: 8px; }
    .filter-close-btn { border: 1px solid var(--line); background: var(--white); color: var(--ink); width: 32px; height: 32px; border-radius: 999px; font-size: 14px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
    .pagination { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding-top: 8px; flex-wrap: wrap; }
    .page-nums { display: flex; gap: 6px; flex-wrap: wrap; }
    .page-num { min-width: 36px; height: 36px; border-radius: 10px; border: 1px solid var(--line); background: var(--white); color: var(--ink); font-weight: 700; cursor: pointer; }
    .page-num.active { background: var(--purple); border-color: var(--purple); color: #ffffff; }
    .page-btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .muted { color: var(--muted); }
    @media (max-width: 960px) {
      .filters { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
      .split-layout { grid-template-columns: minmax(0, 1fr); gap: 20px; }
      .mobile-toggle { display: flex; }
      .hidden-mobile { display: none; }
      .side-col { position: static; }
    }
    @media (max-width: 768px) {
      .filter-toggle-btn { display: inline-flex; }
      .filter-drawer { display: none; }
      .filter-drawer.open {
        display: flex;
        position: fixed;
        inset: 0;
        z-index: 1200;
        background: rgba(15, 23, 42, 0.48);
        backdrop-filter: blur(2px);
        align-items: flex-end;
        justify-content: center;
        padding: 16px;
      }
      .filter-popup-card {
        width: 100%;
        max-width: 520px;
        max-height: 84vh;
        overflow-y: auto;
        background: var(--white);
        border-radius: 18px;
        padding: 18px;
        box-shadow: 0 20px 44px rgba(15, 23, 42, 0.22);
        display: grid;
        gap: 12px;
      }
      .filter-popup-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-bottom: 10px;
        border-bottom: 1px solid var(--line);
      }
      .filter-popup-foot {
        display: grid;
        grid-template-columns: 1fr 1.6fr;
        gap: 10px;
        padding-top: 10px;
        border-top: 1px solid var(--line);
      }
      .filter-popup-card .filters {
        box-shadow: none;
        border: 0;
        padding: 0;
        margin-bottom: 0;
      }
      .filter-popup-card .coed-bar {
        margin: 4px 0 0;
      }
    }
    @media (max-width: 540px) {
      .page { padding-top: 18px; padding-bottom: 40px; }
      .page-head { gap: 12px; margin-bottom: 16px; }
      .page-head h1 { font-size: 24px; }
      .filters { grid-template-columns: minmax(0, 1fr); gap: 12px; padding: 16px; }
      .list-col { gap: 18px; }
      .row-foot { padding-top: 14px; gap: 12px; }
    }
  `,
})
export class FindTutorsComponent implements OnInit {
  readonly catalog = inject(TutorCatalogService);
  readonly auth = inject(AuthStore);
  private readonly route = inject(ActivatedRoute);
  private readonly geocoding = inject(GeocodingService);

  readonly HOME_VISIT = TeachingArrangement.HOME_VISIT;
  readonly TUTOR_LOCATION = TeachingArrangement.TUTOR_LOCATION;
  readonly TUTOR_ROLE = UserRole.TUTOR;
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
  readonly sameGenderOnly = signal(
    this.route.snapshot.queryParamMap.get('sameGenderOnly') === '1',
  );
  readonly selectedId = signal<string | null>(null);
  readonly mobileView = signal<'list' | 'map'>('list');
  readonly sideTab = signal<'announcements' | 'recent'>('announcements');
  readonly batchAnnouncements = computed(() => {
    const items: {
      key: string;
      tutorId: string;
      tutorName: string;
      batchName: string;
      kind: 'TUITION' | 'BOOKING';
      date: string;
      scheduleDays: string;
    }[] = [];
    for (const t of this.filteredTutors()) {
      for (const b of t.batches ?? []) {
        if (b.tuitionStartDate) {
          items.push({
            key: `${t.id}-${b.batchId}-tuition`,
            tutorId: t.id,
            tutorName: t.displayName,
            batchName: b.batchName,
            kind: 'TUITION',
            date: b.tuitionStartDate,
            scheduleDays: b.scheduleDays,
          });
        }
        if (b.bookingStartDate) {
          items.push({
            key: `${t.id}-${b.batchId}-booking`,
            tutorId: t.id,
            tutorName: t.displayName,
            batchName: b.batchName,
            kind: 'BOOKING',
            date: b.bookingStartDate,
            scheduleDays: b.scheduleDays,
          });
        }
      }
    }
    return items.sort((a, b) => b.date.localeCompare(a.date));
  });
  readonly filtersOpen = signal(false);
  readonly pageSize = 5;
  readonly currentPage = signal(1);
  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filteredTutors().length / this.pageSize)),
  );
  readonly safePage = computed(() =>
    Math.min(this.currentPage(), this.totalPages()),
  );
  readonly pagedTutors = computed(() => {
    const start = (this.safePage() - 1) * this.pageSize;
    return this.filteredTutors().slice(start, start + this.pageSize);
  });
  readonly pageNumbers = computed(() =>
    Array.from({ length: this.totalPages() }, (_, i) => i + 1),
  );

  goToPage(page: number): void {
    const clamped = Math.min(Math.max(page, 1), this.totalPages());
    this.currentPage.set(clamped);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  resetFilters(): void {
    this.subject.set('');
    this.classLevel.set('');
    this.batchSize.set('');
    this.priceBand.set('');
    this.distanceBand.set('');
    this.arrangement.set('');
    this.sameGenderOnly.set(false);
    this.currentPage.set(1);
  }
  readonly activeFilterCount = computed(() => {
    let n = 0;
    if (this.subject()) n++;
    if (this.classLevel()) n++;
    if (this.batchSize()) n++;
    if (this.priceBand()) n++;
    if (this.distanceBand()) n++;
    if (this.arrangement()) n++;
    if (this.sameGenderOnly()) n++;
    return n;
  });
  readonly locationEnabled = signal(!!this.auth.user()?.locationConsentGranted);
  readonly userLocationLabel = signal(
    this.auth.user()?.locality ||
      (this.auth.user()?.locationConsentGranted
        ? 'your current location'
        : 'the selected area'),
  );

  ngOnInit(): void {
    const saved = this.auth.user();
    if (saved?.locationConsentGranted && saved.defaultLat != null && saved.defaultLng != null) {
      this.catalog.setSearchCenter(saved.defaultLat, saved.defaultLng);
      this.locationEnabled.set(true);
    } else {
      this.useMyLocation();
    }
  }

  useMyLocation(): void {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      void this.applyPincodeFallback();
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        this.catalog.setSearchCenter(lat, lng);
        this.locationEnabled.set(true);
        this.userLocationLabel.set(
          `your location (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
        );
        this.auth.updateUserLocation(lat, lng);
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
      const hit = await this.geocoding.geocodePincode(
        saved.pincode,
        saved.city,
        saved.state,
      );
      if (hit && !this.locationEnabled()) {
        this.catalog.setSearchCenter(hit.lat, hit.lng);
        this.userLocationLabel.set(
          `pincode ${saved.pincode} (allow location for GPS)`,
        );
        return;
      }
    }
    if (saved?.defaultLat != null && saved?.defaultLng != null && !this.locationEnabled()) {
      this.catalog.setSearchCenter(saved.defaultLat, saved.defaultLng);
      this.userLocationLabel.set(saved.locality || 'your saved area');
      return;
    }
    this.userLocationLabel.set('the selected area (tap map to move pin)');
  }

  onMapCenterChanged(coords: { lat: number; lng: number }): void {
    this.catalog.setSearchCenter(coords.lat, coords.lng);
    this.locationEnabled.set(true);
    this.userLocationLabel.set(
      `selected spot (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)})`,
    );
  }

  batchLabel(value: string): string {
    if (value === BatchSize.SMALL_GROUP) return 'Small group';
    if (value === BatchSize.MEDIUM_GROUP) return 'Medium group';
    if (value === BatchSize.LARGE_GROUP) return 'Large group';
    return '';
  }

  readonly activeRadiusKm = computed(() => {
    const band = this.distanceBands.find((d) => d.label === this.distanceBand());
    return band?.maxKm ?? 8;
  });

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
        if (this.sameGenderOnly() && !t.supportsSingleGenderBatch) return false;
        return true;
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  });
}
