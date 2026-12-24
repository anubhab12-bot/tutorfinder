import { Component, OnDestroy, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CommunityCategory, UserRole } from '@tutorfinder/contracts';
import { AuthStore } from '../../core/services/auth.store';
import { CommunityChatService } from '../../core/services/community-chat.service';
import {
  ChatMessage,
  CommunityItem,
  CommunityPost,
  CommunityStore,
} from '../../core/services/community.store';
import { TutorCatalogService } from '../../core/services/tutor-catalog.service';

@Component({
  selector: 'tf-community',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule, RouterLink],
  template: `
    <section class="wrap page">
      @if (!routeCommunityId()) {
        <!-- FULL-PAGE COMMUNITY DIRECTORY -->
        <div class="page-head">
          <div>
            <h1>
              {{ activeAudience() === 'TUTOR' ? 'Tutors Community' : 'Students & Guardians Community' }}
            </h1>
            <p class="muted">
              {{
                activeAudience() === 'TUTOR'
                  ? 'Peer space for educators to discuss pedagogy, batch management, and curriculum.'
                  : 'Browse school tutor groups, join referral circles, and open any community page.'
              }}
            </p>
          </div>
          <button type="button" class="btn btn-primary" (click)="showCreate.set(!showCreate())">
            {{ showCreate() ? 'Close' : '+ Create Community' }}
          </button>
        </div>

        @if (!auth.isAuthenticated()) {
          <div class="space-switcher" role="tablist" aria-label="Community space">
            <button
              type="button"
              class="space-btn"
              [class.active]="activeAudience() === 'GUARDIAN'"
              (click)="setAudienceTab('GUARDIAN')"
            >
              <strong>Students &amp; Guardians</strong>
              <span>School groups, referrals &amp; parent circles</span>
            </button>
            <button
              type="button"
              class="space-btn"
              [class.active]="activeAudience() === 'TUTOR'"
              (click)="setAudienceTab('TUTOR')"
            >
              <strong>Tutors Community</strong>
              <span>Pedagogy, batch sizing &amp; educator peer lounge</span>
            </button>
          </div>
        }

        <div class="privacy-note">
          <strong>{{ activeAudience() === 'TUTOR' ? 'Educator guideline:' : 'Child safety rule:' }}</strong>
          {{
            activeAudience() === 'TUTOR'
              ? 'Keep student and parent details confidential—never post personal contact numbers or student names.'
              : "Never share a child's full name, phone number, photo, or exact home address in public community pages."
          }}
        </div>

        @if (pendingShareTutor(); as st) {
          <div class="share-banner">
            <strong>Sharing Tutor Profile: {{ st.name }}</strong>
            <span>Open any community below to publish this tutor's profile link directly to the group.</span>
          </div>
        }

        @if (showCreate()) {
          <form [formGroup]="createForm" (ngSubmit)="createCommunity()" class="card create-card">
            <h2>Create a new community</h2>
            <div class="two-col">
              <label>
                <span>Community name</span>
                <input formControlName="name" class="field" placeholder="e.g. DPS Class 10 Maths Parents" />
              </label>
              <label>
                <span>Category</span>
                <select formControlName="category" class="field">
                  @for (c of categories; track c.value) {
                    <option [value]="c.value">{{ c.label }}</option>
                  }
                </select>
              </label>
            </div>
            <div class="two-col">
              <label>
                <span>School name (optional)</span>
                <input formControlName="schoolName" class="field" placeholder="e.g. Delhi Public School" />
              </label>
              <label>
                <span>Locality / Area</span>
                <input formControlName="locality" class="field" placeholder="e.g. Salt Lake / Indiranagar" />
              </label>
            </div>
            <label>
              <span>Purpose / Guidelines</span>
              <textarea formControlName="description" rows="2" class="field" placeholder="Describe what parents will discuss or refer here..."></textarea>
            </label>
            <button type="submit" class="btn btn-primary" [disabled]="createForm.invalid">
              Publish Community
            </button>
          </form>
        }

        <div class="toolbar">
          <input
            class="field search"
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
            placeholder="Search by school, locality, or group name..."
          />
          <div class="chip-row">
            <button type="button" class="chip" [class.active]="categoryFilter() === ''" (click)="categoryFilter.set('')">
              All Groups
            </button>
            @for (c of categories; track c.value) {
              <button
                type="button"
                class="chip"
                [class.active]="categoryFilter() === c.value"
                (click)="categoryFilter.set(c.value)"
              >
                {{ c.label }}
              </button>
            }
          </div>
        </div>

        @if (filteredCommunities().length === 0) {
          <div class="card empty-comm-card">
            <h3>No community group yet</h3>
            <p class="muted">
              No community group yet — create your first one!
            </p>
            @if (auth.isAuthenticated()) {
              <button type="button" class="btn btn-primary" (click)="showCreate.set(true)">
                Create Your First Community
              </button>
            }
          </div>
        } @else {
          <div class="directory-grid">
            @for (g of filteredCommunities(); track g.id) {
            <article class="card group-card">
              <div class="group-top">
                <span class="pill">{{ categoryLabel(g.category) }}</span>
                <span class="muted small">{{ g.memberCount }} members</span>
              </div>
              <h2>
                <a [routerLink]="['/community', g.id]" class="group-link">{{ g.name }}</a>
              </h2>
              <p class="muted small">
                @if (g.schoolName) { {{ g.schoolName }} · } {{ g.locality || 'All areas' }}
              </p>
              <p class="desc">{{ g.description }}</p>
              <div class="card-actions">
                <a [routerLink]="['/community', g.id]" class="btn btn-primary">Open Page</a>
                <button type="button" class="btn btn-outline" (click)="toggleJoin(g.id)">
                  {{ g.joined ? 'Joined' : 'Join Group' }}
                </button>
              </div>
            </article>
          }
          </div>
        }
      } @else if (activeCommunity() && !canAccessCommunity(activeCommunity()!)) {
        <a routerLink="/community" class="back-link">← Back to My Community</a>
        <div class="privacy-note">
          <strong>Access restricted:</strong>
          {{
            auth.user()?.role === TUTOR_ROLE
              ? 'Students & Guardians communities are only accessible to parent and student accounts.'
              : 'Tutors communities are only accessible to registered tutor accounts.'
          }}
        </div>
      } @else if (activeCommunity()) {
        <!-- DEDICATED FULL-PAGE COMMUNITY VIEW (NO BUBBLES) -->
        <a routerLink="/community" class="back-link">← All Communities</a>

        <header class="card community-banner">
          <div>
            <span class="pill">{{ categoryLabel(activeCommunity()!.category) }}</span>
            <h1>{{ activeCommunity()!.name }}</h1>
            <p class="muted">
              @if (activeCommunity()!.schoolName) { {{ activeCommunity()!.schoolName }} · }
              {{ activeCommunity()!.locality || 'All areas' }} ·
              <span class="live-dot"></span> {{ activeCommunity()!.memberCount }} members
            </p>
            <p class="desc">{{ activeCommunity()!.description }}</p>
          </div>
          <button
            type="button"
            class="btn"
            [class.btn-outline]="activeCommunity()!.joined"
            [class.btn-primary]="!activeCommunity()!.joined"
            (click)="toggleJoin(activeCommunity()!.id)"
          >
            {{ activeCommunity()!.joined ? 'Joined' : 'Join Community' }}
          </button>
        </header>

        <div class="tab-bar" role="tablist">
          <button type="button" [class.active]="activeTab() === 'posts'" (click)="activeTab.set('posts')">
            Posts &amp; Referrals
          </button>
          <button type="button" [class.active]="activeTab() === 'chat'" (click)="activeTab.set('chat')">
            Live Discussion
            @if (chat.connected()) {
              <span class="ws-badge">LIVE · {{ chat.onlineCount() || 1 }}</span>
            }
          </button>
        </div>

        @if (activeTab() === 'posts') {
          <div class="card full-section">
            <div class="sort-bar">
              <span class="muted small">Sort posts:</span>
              <button type="button" class="sort-btn" [class.active]="postSort() === 'hot'" (click)="postSort.set('hot')">Hot</button>
              <button type="button" class="sort-btn" [class.active]="postSort() === 'new'" (click)="postSort.set('new')">New</button>
              <button type="button" class="sort-btn" [class.active]="postSort() === 'top'" (click)="postSort.set('top')">Top</button>
              @if (hashtagFilter()) {
                <button type="button" class="sort-btn active" (click)="hashtagFilter.set('')">
                  #{{ hashtagFilter() }} ×
                </button>
              }
            </div>

            <form [formGroup]="postForm" (ngSubmit)="submitPost()" class="post-form">
              <div class="post-form-top">
                <select formControlName="postType" class="field post-type-select">
                  <option value="REFERRAL">{{ activeAudience() === 'TUTOR' ? 'Resource Share' : 'Tutor Referral' }}</option>
                  <option value="DISCUSSION">Discussion</option>
                  <option value="QUESTION">Question</option>
                  <option value="FEEDBACK">Feedback</option>
                </select>
                @if (catalog.tutors().length > 0) {
                  <select class="field post-type-select" (change)="attachTutorToPost($event)">
                    <option value="">🔗 Share a Tutor Profile...</option>
                    @for (t of catalog.tutors(); track t.id) {
                      <option [value]="t.id">{{ t.displayName }} ({{ t.subjects[0] || 'Tutor' }})</option>
                    }
                  </select>
                }
              </div>
              <div class="quick-tags">
                @for (tag of quickTokens; track tag) {
                  <button type="button" class="token-chip" (click)="insertTokenInPost(tag)">
                    {{ tag }}
                  </button>
                }
              </div>
              <textarea
                formControlName="body"
                rows="3"
                class="field"
                placeholder="Write a post... Use @everyone or @name to mention, #hashtags to tag, or share a /tutor/<id> link"
              ></textarea>
              <div class="post-form-foot">
                <button type="submit" class="btn btn-primary" [disabled]="postForm.invalid">
                  Publish Post
                </button>
              </div>
            </form>

            <div class="posts">
              @for (p of displayedPosts(); track p.id) {
                <article class="reddit-post">
                  <div class="vote-col">
                    <button type="button" class="vote-btn" [class.up]="p.userVote === 1" (click)="vote(p.id, 1)">▲</button>
                    <strong>{{ p.score }}</strong>
                    <button type="button" class="vote-btn" [class.down]="p.userVote === -1" (click)="vote(p.id, -1)">▼</button>
                  </div>

                  <div class="post-content">
                    <div class="post-meta">
                      <strong>{{ p.authorName }}</strong>
                      <span class="tag">{{ p.postType }}</span>
                      <span class="muted small">{{ p.createdAt }}</span>
                    </div>
                    <p class="post-body">
                      @for (tok of tokenizeText(p.body); track $index) {
                        @if (tok.kind === 'everyone') {
                          <span class="mention-everyone">{{ tok.text }}</span>
                        } @else if (tok.kind === 'mention') {
                          <span class="mention-pill">{{ tok.text }}</span>
                        } @else if (tok.kind === 'hashtag') {
                          <button type="button" class="hash-pill" (click)="hashtagFilter.set(tok.value)">
                            {{ tok.text }}
                          </button>
                        } @else if (tok.kind === 'tutorLink') {
                          <a [routerLink]="['/tutor', tok.value]" class="tutor-link-pill">
                            👤 View Tutor Profile →
                          </a>
                        } @else {
                          <span>{{ tok.text }}</span>
                        }
                      }
                    </p>

                    <div class="react-row">
                      @for (emoji of reactionOptions; track emoji) {
                        <button
                          type="button"
                          class="react-btn"
                          [class.active]="hasReacted(p, emoji)"
                          (click)="toggleReaction(p.id, emoji)"
                        >
                          <span>{{ emoji }}</span>
                          @if (reactionCount(p, emoji) > 0) {
                            <span>{{ reactionCount(p, emoji) }}</span>
                          }
                        </button>
                      }
                    </div>

                    <div class="action-bar">
                      <button type="button" class="act-btn" (click)="toggleComments(p.id)">
                        {{ p.comments.length }} Replies
                      </button>
                      <button type="button" class="act-btn" (click)="flagPost(p.id)">
                        {{ p.flagged ? 'Reported' : 'Report' }}
                      </button>
                    </div>

                    @if (expandedPostId() === p.id) {
                      <div class="comments-box">
                        @for (c of p.comments; track c.id) {
                          <div class="comment">
                            <span class="c-meta"><strong>{{ c.authorName }}</strong> · {{ c.createdAt }}</span>
                            <p>
                              @for (tok of tokenizeText(c.body); track $index) {
                                @if (tok.kind === 'everyone') {
                                  <span class="mention-everyone">{{ tok.text }}</span>
                                } @else if (tok.kind === 'mention') {
                                  <span class="mention-pill">{{ tok.text }}</span>
                                } @else if (tok.kind === 'hashtag') {
                                  <button type="button" class="hash-pill" (click)="hashtagFilter.set(tok.value)">
                                    {{ tok.text }}
                                  </button>
                                } @else if (tok.kind === 'tutorLink') {
                                  <a [routerLink]="['/tutor', tok.value]" class="tutor-link-pill">
                                    👤 View Tutor Profile →
                                  </a>
                                } @else {
                                  <span>{{ tok.text }}</span>
                                }
                              }
                            </p>
                            <div class="react-row react-row-sm">
                              @for (emoji of reactionOptions; track emoji) {
                                <button
                                  type="button"
                                  class="react-btn react-btn-sm"
                                  [class.active]="hasReacted(c, emoji)"
                                  (click)="toggleCommentReaction(p.id, c.id, emoji)"
                                >
                                  <span>{{ emoji }}</span>
                                  @if (reactionCount(c, emoji) > 0) {
                                    <span>{{ reactionCount(c, emoji) }}</span>
                                  }
                                </button>
                              }
                            </div>
                          </div>
                        }
                        <form class="reply-row" (ngSubmit)="addComment(p.id)">
                          <input
                            class="field"
                            [(ngModel)]="commentDraft"
                            [name]="'reply-' + p.id"
                            placeholder="Write a reply..."
                            autocomplete="off"
                          />
                          <button type="submit" class="btn btn-outline" [disabled]="!commentDraft.trim()">
                            Reply
                          </button>
                        </form>
                      </div>
                    }
                  </div>
                </article>
              }
            </div>
          </div>
        } @else {
          <!-- FLAT FULL-WIDTH DISCUSSION STREAM (NO CHAT BUBBLES) -->
          <div class="card full-section">
            <div class="stream" role="log" aria-label="Community live discussion">
              @for (m of activeMessages(); track m.id) {
                <article class="stream-row">
                  <div class="avatar">{{ m.senderName.charAt(0).toUpperCase() }}</div>
                  <div class="stream-body">
                    <div class="stream-meta">
                      <strong>{{ m.senderName }}</strong>
                      <span class="muted small">{{ m.time }}</span>
                    </div>
                    <p>
                      @for (tok of tokenizeText(m.text); track $index) {
                        @if (tok.kind === 'everyone') {
                          <span class="mention-everyone">{{ tok.text }}</span>
                        } @else if (tok.kind === 'mention') {
                          <span class="mention-pill">{{ tok.text }}</span>
                        } @else if (tok.kind === 'hashtag') {
                          <span class="hash-pill">{{ tok.text }}</span>
                        } @else if (tok.kind === 'tutorLink') {
                          <a [routerLink]="['/tutor', tok.value]" class="tutor-link-pill">
                            👤 View Tutor Profile →
                          </a>
                        } @else {
                          <span>{{ tok.text }}</span>
                        }
                      }
                    </p>
                    <div class="react-row react-row-sm">
                      @for (emoji of reactionOptions; track emoji) {
                        <button
                          type="button"
                          class="react-btn react-btn-sm"
                          [class.active]="hasReacted(m, emoji)"
                          (click)="toggleMessageReaction(m.id, emoji)"
                        >
                          <span>{{ emoji }}</span>
                          @if (reactionCount(m, emoji) > 0) {
                            <span>{{ reactionCount(m, emoji) }}</span>
                          }
                        </button>
                      }
                    </div>
                  </div>
                </article>
              }
              @if (activeMessages().length === 0) {
                <p class="muted small">No messages yet. Start the discussion below!</p>
              }
            </div>

            <form class="chat-input" (ngSubmit)="sendChat()">
              <input
                class="field"
                [(ngModel)]="chatDraft"
                name="chatDraft"
                placeholder="Write a message to this community..."
                autocomplete="off"
              />
              <button type="submit" class="btn btn-primary" [disabled]="!chatDraft.trim()">
                Post Message
              </button>
            </form>
          </div>
        }
      } @else {
        <div class="card">
          <h1>Community not found</h1>
          <a routerLink="/community" class="btn btn-outline">← Back to Communities</a>
        </div>
      }
    </section>
  `,
  styles: `
    .page { padding-top: 28px; padding-bottom: 48px; display: grid; gap: 16px; }
    .page-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; flex-wrap: wrap; }
    .page-head h1, .community-banner h1 { font-size: 30px; margin: 6px 0 4px; }
    .page-head p { margin: 4px 0 0; }
    .privacy-note { background: var(--purple-soft); border: 1px solid #d7d2ff; color: #362e94; padding: 11px 14px; border-radius: 12px; font-size: 12px; }
    .create-card, .full-section { display: grid; gap: 14px; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    label { display: flex; flex-direction: column; gap: 5px; font-size: 12px; font-weight: 700; }
    .field { width: 100%; border: 1px solid var(--line); border-radius: 10px; padding: 10px; background: var(--white); color: var(--ink); }
    .toolbar { display: grid; gap: 10px; }
    .search { max-width: 440px; }
    .chip-row { display: flex; gap: 8px; flex-wrap: wrap; }
    .chip { border: 1px solid var(--line); background: var(--white); padding: 7px 12px; border-radius: 20px; font-size: 12px; font-weight: 700; cursor: pointer; }
    .chip.active { background: var(--purple); color: var(--white); border-color: var(--purple); }
    .directory-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); gap: 16px; }
    .empty-comm-card { text-align: center; padding: 36px 20px; display: grid; justify-items: center; gap: 10px; }
    .empty-comm-card h3 { margin: 0; font-size: 18px; }
    .group-card { display: grid; gap: 10px; }
    .group-top { display: flex; justify-content: space-between; align-items: center; }
    .group-link { color: var(--ink); }
    .group-link:hover { color: var(--purple); }
    .card-actions { display: flex; gap: 10px; margin-top: 4px; }
    .desc { margin: 0; font-size: 13px; color: var(--muted); }
    .back-link { color: var(--purple); font-weight: 700; font-size: 13px; width: fit-content; }
    .community-banner { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
    .live-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: var(--green); margin: 0 3px; }
    .ws-badge { margin-left: 6px; font-size: 10px; font-weight: 800; background: var(--green-soft); color: var(--green); padding: 2px 7px; border-radius: 20px; }
    .tab-bar { display: flex; gap: 8px; border-bottom: 1px solid var(--line); padding-bottom: 8px; overflow-x: auto; white-space: nowrap; }
    .tab-bar button { border: 0; background: transparent; padding: 9px 16px; border-radius: 10px; font-weight: 700; color: var(--muted); cursor: pointer; }
    .tab-bar button.active { background: var(--purple-soft); color: var(--purple); }
    .sort-bar { display: flex; align-items: center; gap: 8px; }
    .sort-btn { border: 1px solid var(--line); background: var(--white); padding: 5px 12px; border-radius: 16px; font-size: 12px; font-weight: 700; cursor: pointer; color: var(--muted); }
    .sort-btn.active { background: var(--purple-soft); color: var(--purple); border-color: #c9c3ff; }
    .space-switcher { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .space-btn { text-align: left; border: 1px solid var(--line); background: var(--white); border-radius: 12px; padding: 12px 16px; display: grid; gap: 2px; cursor: pointer; transition: border-color 0.15s ease, background 0.15s ease; }
    .space-btn strong { font-size: 14px; color: var(--ink); }
    .space-btn span { font-size: 12px; color: var(--muted); }
    .space-btn.active { border-color: var(--purple); background: var(--purple-soft); }
    .space-btn.active strong { color: var(--purple); }
    .post-form { display: grid; gap: 10px; border-bottom: 1px solid var(--line); padding-bottom: 14px; }
    .post-form-top { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .post-type-select { max-width: 240px; }
    .quick-tags { display: flex; gap: 6px; flex-wrap: wrap; }
    .token-chip { border: 1px solid var(--line); background: var(--bg); color: var(--ink); border-radius: 999px; padding: 4px 10px; font-size: 11px; font-weight: 700; cursor: pointer; }
    .token-chip:hover { border-color: var(--purple); color: var(--purple); }
    .mention-everyone { background: #fef3c7; color: #92400e; font-weight: 800; padding: 1px 6px; border-radius: 6px; }
    .mention-pill { background: var(--purple-soft); color: var(--purple); font-weight: 700; padding: 1px 6px; border-radius: 6px; }
    .hash-pill { border: 0; background: #ecfdf5; color: #065f46; font-weight: 700; padding: 1px 7px; border-radius: 6px; cursor: pointer; font-size: inherit; }
    .tutor-link-pill { display: inline-flex; align-items: center; gap: 4px; background: var(--purple); color: #ffffff; font-size: 12px; font-weight: 700; padding: 3px 10px; border-radius: 999px; margin: 2px 3px; }
    .share-banner { background: var(--purple-soft); border: 1px solid #c7d2fe; color: var(--purple); padding: 12px 16px; border-radius: 12px; font-size: 13px; display: flex; flex-direction: column; gap: 2px; }
    .post-form-foot { display: flex; justify-content: flex-end; }
    .posts { display: grid; gap: 12px; }
    .reddit-post { display: grid; grid-template-columns: 44px 1fr; gap: 12px; border: 1px solid var(--line); border-radius: 12px; padding: 14px; background: var(--bg); }
    .vote-col { display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 13px; }
    .vote-btn { border: 0; background: transparent; color: var(--muted); cursor: pointer; font-size: 14px; padding: 2px 6px; border-radius: 6px; }
    .vote-btn.up { color: var(--purple); background: var(--purple-soft); }
    .vote-btn.down { color: var(--danger); background: var(--danger-soft); }
    .post-content { display: grid; gap: 6px; }
    .post-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .post-body { margin: 0; font-size: 14px; line-height: 1.55; }
    .action-bar { display: flex; gap: 14px; }
    .react-row { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 2px; }
    .react-row-sm { margin-top: 6px; }
    .react-btn { border: 1px solid var(--line); background: var(--white); color: var(--muted); border-radius: 999px; padding: 3px 9px; font-size: 12px; font-weight: 600; display: inline-flex; align-items: center; gap: 4px; cursor: pointer; transition: border-color 0.12s ease, background 0.12s ease; }
    .react-btn-sm { padding: 2px 7px; font-size: 11px; }
    .react-btn:hover { border-color: var(--purple); color: var(--ink); }
    .react-btn.active { background: var(--purple-soft); border-color: #c7d2fe; color: var(--purple); font-weight: 700; }
    .act-btn { border: 0; background: transparent; color: var(--muted); font-size: 12px; font-weight: 700; cursor: pointer; padding: 2px 0; }
    .act-btn:hover { color: var(--purple); }
    .comments-box { margin-top: 6px; border-left: 2px solid #d5d0ff; padding-left: 12px; display: grid; gap: 8px; }
    .comment p { margin: 2px 0 0; font-size: 13px; }
    .c-meta { font-size: 11px; color: var(--muted); }
    .reply-row, .chat-input { display: flex; gap: 10px; }
    .reply-row input, .chat-input input { flex: 1; min-width: 0; }
    .stream { display: grid; }
    .stream-row { display: flex; gap: 12px; padding: 14px 0; border-bottom: 1px solid var(--line); }
    .stream-row:last-child { border-bottom: 0; }
    .avatar { width: 36px; height: 36px; border-radius: 10px; background: var(--purple-soft); color: var(--purple); display: grid; place-items: center; font-weight: 800; flex-shrink: 0; }
    .stream-body { display: grid; gap: 3px; }
    .stream-body p { margin: 0; font-size: 14px; }
    .stream-meta { display: flex; gap: 8px; align-items: center; }
    .pill { display: inline-block; background: var(--purple-soft); color: var(--purple); font-size: 11px; font-weight: 800; padding: 4px 8px; border-radius: 20px; }
    .tag { background: var(--green-soft); color: var(--green); font-size: 10px; font-weight: 800; padding: 3px 7px; border-radius: 20px; }
    .small { font-size: 12px; margin: 0; }
    .muted { color: var(--muted); }
    @media (max-width: 720px) { .two-col, .space-switcher { grid-template-columns: 1fr; } }
    @media (max-width: 600px) {
      .reddit-post { grid-template-columns: 36px 1fr; gap: 8px; padding: 10px; }
      .reply-row, .chat-input { flex-direction: column; }
      .post-type-select { max-width: 100%; }
      .post-form-foot .btn { width: 100%; }
    }
  `,
})
export class CommunityComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  readonly auth = inject(AuthStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly chat = inject(CommunityChatService);
  readonly store = inject(CommunityStore);
  readonly catalog = inject(TutorCatalogService);

  readonly TUTOR_ROLE = UserRole.TUTOR;
  readonly quickTokens = ['@everyone', '#Referral', '#Maths', '#CBSE', '#BatchOpen'];
  readonly reactionOptions = ['👍', '❤️', '🎉', '👏', '💡'];
  readonly hashtagFilter = signal('');
  readonly pendingShareTutor = signal<{ id: string; name: string } | null>(null);
  readonly routeCommunityId = signal<string | null>(null);
  readonly audienceTab = signal<'GUARDIAN' | 'TUTOR'>('GUARDIAN');
  readonly activeAudience = computed<'GUARDIAN' | 'TUTOR'>(() => {
    const role = this.auth.user()?.role;
    if (role === UserRole.TUTOR) return 'TUTOR';
    if (role === UserRole.PARENT) return 'GUARDIAN';
    return this.audienceTab();
  });
  readonly showCreate = signal(false);
  readonly searchQuery = signal('');
  readonly categoryFilter = signal('');
  readonly activeTab = signal<'posts' | 'chat'>('posts');
  readonly postSort = signal<'hot' | 'new' | 'top'>('hot');
  readonly expandedPostId = signal<string | null>('p-1');
  chatDraft = '';
  commentDraft = '';

  constructor() {
    effect(() => {
      const msg = this.chat.incomingMessage();
      if (!msg) return;
      this.store.addMessage(msg);
    });
  }

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((qp) => {
      const shareId = qp.get('shareTutorId');
      const shareName = qp.get('shareTutorName');
      if (shareId && shareName) {
        this.pendingShareTutor.set({ id: shareId, name: shareName });
        this.postForm.patchValue({
          postType: 'REFERRAL',
          body: `@everyone Check out ${shareName}'s verified TutorFinder profile: /tutor/${shareId} #Referral`,
        });
      }
    });
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      this.routeCommunityId.set(id);
      if (id) {
        this.chat.joinCommunity(id);
      } else {
        this.chat.leaveCommunity();
      }
    });
  }

  ngOnDestroy(): void {
    this.chat.leaveCommunity();
  }

  readonly categories = [
    { value: CommunityCategory.SCHOOL_GROUP, label: 'School Group' },
    { value: CommunityCategory.LOCALITY_CIRCLE, label: 'Locality Circle' },
    { value: CommunityCategory.TUTOR_REFERRAL, label: 'Tutor Referrals' },
    { value: CommunityCategory.SUBJECT_DISCUSSION, label: 'Subject Discussion' },
  ];

  readonly communities = signal<CommunityItem[]>([
    {
      id: 'comm-1',
      name: 'Class 10 Board Prep Parents',
      category: CommunityCategory.SCHOOL_GROUP,
      audience: 'GUARDIAN',
      schoolName: 'CBSE & ICSE Schools',
      locality: 'Your area',
      description: 'Permanent guardian group for referring vetted Maths, Physics, and Chemistry tutors.',
      memberCount: 28,
      joined: true,
    },
    {
      id: 'comm-2',
      name: 'Same-Gender Batch Referral Circle',
      category: CommunityCategory.TUTOR_REFERRAL,
      audience: 'GUARDIAN',
      schoolName: '',
      locality: 'Local neighborhoods',
      description: 'Parents sharing verified tutors who offer dedicated girls-only and boys-only batches.',
      memberCount: 19,
      joined: false,
    },
    {
      id: 'comm-3',
      name: 'Primary Foundation (Class 1–5)',
      category: CommunityCategory.LOCALITY_CIRCLE,
      audience: 'GUARDIAN',
      schoolName: '',
      locality: 'All nearby blocks',
      description: 'Discuss gentle, patient tutors for early reading, English grammar, and basic maths.',
      memberCount: 15,
      joined: false,
    },
  ]);

  readonly posts = signal<CommunityPost[]>([
    {
      id: 'p-1',
      communityId: 'comm-1',
      authorName: 'Rituparna M.',
      postType: 'REFERRAL',
      body: 'Recommending a Maths tutor offering small-group batches (max 5 students) — very clear conceptual explanations.',
      createdAt: '2026-12-22',
      score: 14,
      userVote: 0,
      comments: [
        {
          id: 'c-1',
          authorName: 'Debashish S.',
          body: 'Thanks! Does the tutor also cover ICSE Class 10 trigonometry?',
          createdAt: '2026-12-23',
        },
      ],
      flagged: false,
    },
    {
      id: 'p-2',
      communityId: 'comm-2',
      authorName: 'Sneha K.',
      postType: 'QUESTION',
      body: 'Looking for a female Physics tutor who runs a separate girls-only batch for Class 11 CBSE. Any leads?',
      createdAt: '2026-12-23',
      score: 9,
      userVote: 0,
      comments: [],
      flagged: false,
    },
  ]);

  readonly messages = signal<ChatMessage[]>([
    {
      id: 'm-1',
      communityId: 'comm-1',
      senderName: 'Rituparna M.',
      text: 'Hi everyone! Has anyone started board revision batches yet?',
      time: '10:15 AM',
    },
    {
      id: 'm-2',
      communityId: 'comm-1',
      senderName: 'Debashish S.',
      text: 'Yes, we found a small-group Maths tutor nearby for evening slots (5–8 PM). Happy to share the profile link!',
      time: '10:22 AM',
    },
  ]);

  readonly createForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    category: [CommunityCategory.SCHOOL_GROUP, Validators.required],
    schoolName: [''],
    locality: [''],
    description: ['', [Validators.required, Validators.minLength(8)]],
  });

  readonly postForm = this.fb.nonNullable.group({
    postType: ['REFERRAL' as const, Validators.required],
    body: ['', [Validators.required, Validators.minLength(5)]],
  });

  readonly filteredCommunities = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const audience = this.activeAudience();
    return this.store.communities().filter((g) => {
      if (g.audience !== audience) return false;
      if (this.categoryFilter() && g.category !== this.categoryFilter()) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.schoolName.toLowerCase().includes(q) ||
        g.locality.toLowerCase().includes(q)
      );
    });
  });

  canAccessCommunity(c: CommunityItem): boolean {
    const role = this.auth.user()?.role;
    if (role === UserRole.TUTOR) return c.audience === 'TUTOR';
    if (role === UserRole.PARENT) return c.audience === 'GUARDIAN';
    return true;
  }

  setAudienceTab(tab: 'GUARDIAN' | 'TUTOR'): void {
    this.audienceTab.set(tab);
    this.categoryFilter.set('');
  }

  readonly activeCommunity = computed(() =>
    this.store.communities().find((c) => c.id === this.routeCommunityId()) ?? null,
  );

  readonly displayedPosts = computed(() => {
    const id = this.routeCommunityId();
    const tag = this.hashtagFilter().toLowerCase();
    const base = this.store.posts().filter((p) => {
      if (p.communityId !== id) return false;
      if (tag && !p.body.toLowerCase().includes(`#${tag}`)) return false;
      return true;
    });
    const sort = this.postSort();
    return [...base].sort((a, b) => {
      if (sort === 'new') return b.createdAt.localeCompare(a.createdAt);
      if (sort === 'top') return b.score - a.score;
      return b.score + b.comments.length * 2 - (a.score + a.comments.length * 2);
    });
  });

  insertTokenInPost(token: string): void {
    const cur = this.postForm.controls.body.value;
    const spacer = cur && !cur.endsWith(' ') ? ' ' : '';
    this.postForm.controls.body.setValue(`${cur}${spacer}${token} `);
  }

  attachTutorToPost(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const id = select.value;
    if (!id) return;
    const tutor = this.catalog.tutors().find((t) => t.id === id);
    if (tutor) {
      const subjects = tutor.subjects.slice(0, 3).join(', ') || 'core subjects';
      const classes = tutor.classes.slice(0, 3).join(', ') || 'school classes';
      this.insertTokenInPost(
        `Sharing a tutor option nearby: ${tutor.displayName} (${subjects} · ${classes} · ${tutor.yearsExperience} yrs exp · ₹${tutor.startingFee}/mo). Profile: /tutor/${tutor.id} #Referral`,
      );
    }
    select.value = '';
  }

  tokenizeText(text: string): { kind: 'text' | 'everyone' | 'mention' | 'hashtag' | 'tutorLink'; text: string; value: string }[] {
    const regex = /((?:https?:\/\/[^\s]+)?\/tutor\/([A-Za-z0-9_-]+)|@[A-Za-z0-9_]+|#[A-Za-z0-9_]+)/g;
    const out: { kind: 'text' | 'everyone' | 'mention' | 'hashtag' | 'tutorLink'; text: string; value: string }[] = [];
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      if (m.index > last) {
        out.push({ kind: 'text', text: text.slice(last, m.index), value: '' });
      }
      const token = m[1];
      if (m[2]) {
        out.push({ kind: 'tutorLink', text: token, value: m[2] });
      } else if (token.toLowerCase() === '@everyone') {
        out.push({ kind: 'everyone', text: token, value: 'everyone' });
      } else if (token.startsWith('@')) {
        out.push({ kind: 'mention', text: token, value: token.slice(1) });
      } else {
        out.push({ kind: 'hashtag', text: token, value: token.slice(1) });
      }
      last = regex.lastIndex;
    }
    if (last < text.length) {
      out.push({ kind: 'text', text: text.slice(last), value: '' });
    }
    return out;
  }

  readonly activeMessages = computed(() =>
    this.store.messages().filter((m) => m.communityId === this.routeCommunityId()),
  );

  categoryLabel(cat: CommunityCategory): string {
    return this.categories.find((c) => c.value === cat)?.label ?? cat;
  }

  toggleJoin(id: string): void {
    this.store.toggleJoin(id);
  }

  vote(postId: string, dir: 1 | -1): void {
    this.store.votePost(postId, dir);
  }

  toggleComments(postId: string): void {
    this.expandedPostId.set(this.expandedPostId() === postId ? null : postId);
    this.commentDraft = '';
  }

  addComment(postId: string): void {
    const body = this.commentDraft.trim();
    if (!body) return;
    this.store.addComment(postId, {
      id: `c-${Date.now()}`,
      authorName: this.auth.user()?.fullName || 'You',
      body,
      createdAt: new Date().toISOString().slice(0, 10),
    });
    this.commentDraft = '';
  }

  createCommunity(): void {
    if (this.createForm.invalid) return;
    const v = this.createForm.getRawValue();
    const id = `comm-${Date.now()}`;
    this.store.addCommunity({
      id,
      ...v,
      audience: this.activeAudience(),
      memberCount: 1,
      joined: true,
    });
    this.createForm.reset({
      name: '',
      category: CommunityCategory.SCHOOL_GROUP,
      schoolName: '',
      locality: '',
      description: '',
    });
    this.showCreate.set(false);
    this.router.navigate(['/community', id]);
  }

  sendChat(): void {
    const text = this.chatDraft.trim();
    const id = this.routeCommunityId();
    if (!text || !id) return;
    const senderName = this.auth.user()?.fullName || 'You';
    const sentLive = this.chat.sendMessage(id, senderName, text);
    if (!sentLive) {
      const time = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      this.store.addMessage({
        id: `m-${Date.now()}`,
        communityId: id,
        senderName,
        text,
        time,
      });
    }
    this.chatDraft = '';
  }

  submitPost(): void {
    const id = this.routeCommunityId();
    if (this.postForm.invalid || !id) return;
    const v = this.postForm.getRawValue();
    this.store.addPost({
      id: `p-${Date.now()}`,
      communityId: id,
      authorName: this.auth.user()?.fullName || 'Guardian',
      postType: v.postType,
      body: v.body,
      createdAt: new Date().toISOString().slice(0, 10),
      score: 1,
      userVote: 1,
      comments: [],
      flagged: false,
    });
    this.postForm.reset({ postType: 'REFERRAL', body: '' });
  }

  flagPost(id: string): void {
    this.store.flagPost(id);
  }

  toggleReaction(postId: string, emoji: string): void {
    this.store.toggleReaction(postId, emoji);
  }

  toggleCommentReaction(postId: string, commentId: string, emoji: string): void {
    this.store.toggleCommentReaction(postId, commentId, emoji);
  }

  toggleMessageReaction(messageId: string, emoji: string): void {
    this.store.toggleMessageReaction(messageId, emoji);
  }

  reactionCount(
    item: { reactions?: Record<string, number> },
    emoji: string,
  ): number {
    return item.reactions?.[emoji] ?? 0;
  }

  hasReacted(
    item: { userReactions?: string[] },
    emoji: string,
  ): boolean {
    return Boolean(item.userReactions?.includes(emoji));
  }
}
