import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TeachingArrangement } from '@tutorfinder/contracts';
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
            Showing {{ filteredTutors().length }} approved tutors · Approximate locations only
          </p>
        </div>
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
          <span>Board</span>
          <select [ngModel]="board()" (ngModelChange)="board.set($event)">
            <option value="">All boards</option>
            @for (b of catalog.boards; track b) {
              <option [value]="b">{{ b }}</option>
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
        <label>
          <span>Max radius: {{ maxDistance() }} km</span>
          <input
            type="range"
            min="2"
            max="15"
            [ngModel]="maxDistance()"
            (ngModelChange)="maxDistance.set(+$event)"
          />
        </label>
        <label>
          <span>Sort by</span>
          <select [ngModel]="sortBy()" (ngModelChange)="sortBy.set($event)">
            <option value="recommended">Recommended</option>
            <option value="nearest">Nearest</option>
            <option value="lowestFee">Lowest fee</option>
            <option value="experience">Most experienced</option>
          </select>
        </label>
      </div>

      @if (filteredTutors().length === 0) {
        <tf-state-banner
          kind="empty"
          title="No tutors match these filters"
          message="Try increasing the distance radius or clearing one of the filters."
        />
      } @else {
        <div class="split-layout">
          <div class="list-col" [class.hidden-mobile]="mobileView() === 'map'">
            @for (t of filteredTutors(); track t.id) {
              <article
                class="card result-card"
                [class.active]="selectedId() === t.id"
                (mouseenter)="selectedId.set(t.id)"
                (click)="selectedId.set(t.id)"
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
                    [attr.aria-label]="catalog.isFavourite(t.id) ? 'Remove favourite' : 'Save favourite'"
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
                  @for (m of t.arrangements; track m) {
                    <span class="mode">{{ m === HOME_VISIT ? 'Home visit' : 'Tutor location' }}</span>
                  }
                </div>

                <div class="row-foot">
                  <div>
                    <strong class="price">₹{{ t.startingFee }}</strong>
                    <span class="muted"> / {{ t.billingUnit.toLowerCase().replace('_', ' ') }}</span>
                    <span class="score">Match {{ t.rankingScore }}/100</span>
                  </div>
                  <a [routerLink]="['/tutor', t.id]" class="btn btn-primary">View Profile</a>
                </div>
              </article>
            }
          </div>

          <aside class="map-col card" [class.hidden-mobile]="mobileView() === 'list'">
            <div class="map-toolbar">
              <strong>Interactive Discovery Map</strong>
              <button type="button" class="btn btn-outline" (click)="searchThisArea()">
                {{ areaRefreshed() ? 'Area updated' : 'Search this area' }}
              </button>
            </div>
            <div class="map-canvas" role="region" aria-label="Approximate tutor locations map">
              <div class="grid-line"></div>
              <div class="grid-line r2"></div>
              <div class="grid-line r3"></div>
              @for (t of filteredTutors(); track t.id) {
                <button
                  type="button"
                  class="map-pin"
                  [class.active]="selectedId() === t.id"
                  [style.top.%]="t.pinTop"
                  [style.left.%]="t.pinLeft"
                  (click)="selectedId.set(t.id)"
                >
                  ₹{{ t.startingFee }}
                </button>
              }
              <div class="map-disclaimer">
                Approximate public pins only · Connect Google Maps / Mappls adapter in prod
              </div>
            </div>
          </aside>
        </div>
      }
    </section>
  `,
  styles: `
    .page { padding: 28px 0 48px; }
    .page-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; margin-bottom: 18px; }
    .page-head h1 { font-size: 30px; }
    .page-head p { margin: 4px 0 0; }
    .filters {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 12px;
      margin-bottom: 20px;
      padding: 16px;
    }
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
    .map-col { position: sticky; top: 88px; padding: 14px; }
    .map-toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; gap: 8px; }
    .map-canvas {
      height: 520px;
      border-radius: 14px;
      background: linear-gradient(145deg, #e7edf2, #dce5ec);
      position: relative;
      overflow: hidden;
      border: 1px solid #d5dee6;
    }
    .grid-line { position: absolute; height: 10px; background: #ffffffd6; width: 130%; top: 38%; left: -15%; transform: rotate(-16deg); }
    .grid-line.r2 { top: 65%; transform: rotate(24deg); height: 8px; }
    .grid-line.r3 { top: 20%; transform: rotate(10deg); height: 5px; }
    .map-pin {
      position: absolute;
      transform: translate(-50%, -50%);
      border: 1px solid var(--line);
      background: var(--white);
      color: var(--purple);
      font-weight: 800;
      padding: 7px 11px;
      border-radius: 22px;
      box-shadow: 0 4px 14px rgba(23, 25, 45, 0.16);
      cursor: pointer;
    }
    .map-pin.active { background: var(--purple); color: var(--white); border-color: var(--purple); transform: translate(-50%, -50%) scale(1.1); z-index: 2; }
    .map-disclaimer { position: absolute; bottom: 10px; left: 10px; right: 10px; background: #ffffffe6; padding: 7px 10px; border-radius: 8px; font-size: 11px; color: var(--muted); }
    .mobile-toggle { display: none; gap: 8px; }
    .muted { color: var(--muted); }
    @media (max-width: 960px) {
      .filters { grid-template-columns: repeat(2, 1fr); }
      .split-layout { grid-template-columns: 1fr; }
      .mobile-toggle { display: flex; }
      .hidden-mobile { display: none; }
      .map-col { position: static; }
      .map-canvas { height: 380px; }
    }
  `,
})
export class FindTutorsComponent {
  readonly catalog = inject(TutorCatalogService);
  private readonly route = inject(ActivatedRoute);

  readonly HOME_VISIT = TeachingArrangement.HOME_VISIT;
  readonly TUTOR_LOCATION = TeachingArrangement.TUTOR_LOCATION;

  readonly subject = signal(this.route.snapshot.queryParamMap.get('subject') ?? '');
  readonly classLevel = signal(this.route.snapshot.queryParamMap.get('classLevel') ?? '');
  readonly board = signal('');
  readonly arrangement = signal('');
  readonly maxDistance = signal(10);
  readonly sortBy = signal('recommended');
  readonly selectedId = signal<string | null>(this.catalog.tutors()[0]?.id ?? null);
  readonly mobileView = signal<'list' | 'map'>('list');
  readonly areaRefreshed = signal(false);

  readonly filteredTutors = computed(() => {
    const items = this.catalog.tutors().filter((t) => {
      if (this.subject() && !t.subjects.includes(this.subject())) return false;
      if (this.classLevel() && !t.classes.includes(this.classLevel())) return false;
      if (this.board() && !t.boards.includes(this.board())) return false;
      if (this.arrangement() && !t.arrangements.includes(this.arrangement() as TeachingArrangement)) return false;
      if (t.distanceKm > this.maxDistance()) return false;
      return true;
    });

    const sort = this.sortBy();
    return [...items].sort((a, b) => {
      if (sort === 'nearest') return a.distanceKm - b.distanceKm;
      if (sort === 'lowestFee') return a.startingFee - b.startingFee;
      if (sort === 'experience') return b.yearsExperience - a.yearsExperience;
      return b.rankingScore - a.rankingScore;
    });
  });

  searchThisArea(): void {
    this.areaRefreshed.set(true);
    setTimeout(() => this.areaRefreshed.set(false), 1800);
  }
}
