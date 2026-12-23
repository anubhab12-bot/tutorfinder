import { Injectable, signal } from '@angular/core';
import { CommunityCategory } from '@tutorfinder/contracts';

export interface CommunityItem {
  id: string;
  name: string;
  category: CommunityCategory;
  schoolName: string;
  locality: string;
  description: string;
  memberCount: number;
  joined: boolean;
}

export interface PostComment {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  communityId: string;
  authorName: string;
  postType: 'REFERRAL' | 'DISCUSSION' | 'QUESTION' | 'FEEDBACK';
  body: string;
  createdAt: string;
  score: number;
  userVote: -1 | 0 | 1;
  comments: PostComment[];
  flagged: boolean;
}

export interface ChatMessage {
  id: string;
  communityId: string;
  senderName: string;
  text: string;
  time: string;
}

const DEFAULT_COMMUNITIES: CommunityItem[] = [
  {
    id: 'comm-1',
    name: 'Class 10 Board Prep Parents',
    category: CommunityCategory.SCHOOL_GROUP,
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
    schoolName: '',
    locality: 'All nearby blocks',
    description: 'Discuss gentle, patient tutors for early reading, English grammar, and basic maths.',
    memberCount: 15,
    joined: false,
  },
];

const DEFAULT_POSTS: CommunityPost[] = [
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
];

const DEFAULT_MESSAGES: ChatMessage[] = [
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
];

@Injectable({ providedIn: 'root' })
export class CommunityStore {
  readonly communities = signal<CommunityItem[]>(
    this.load('tf_communities', DEFAULT_COMMUNITIES),
  );
  readonly posts = signal<CommunityPost[]>(
    this.load('tf_community_posts', DEFAULT_POSTS),
  );
  readonly messages = signal<ChatMessage[]>(
    this.load('tf_community_messages', DEFAULT_MESSAGES),
  );

  private load<T>(key: string, fallback: T): T {
    if (typeof localStorage === 'undefined') return fallback;
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }

  private save<T>(key: string, value: T): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors
    }
  }

  addCommunity(item: CommunityItem): void {
    this.communities.update((list) => {
      const next = [item, ...list];
      this.save('tf_communities', next);
      return next;
    });
  }

  toggleJoin(id: string): void {
    this.communities.update((list) => {
      const next = list.map((g) =>
        g.id === id
          ? { ...g, joined: !g.joined, memberCount: g.memberCount + (g.joined ? -1 : 1) }
          : g,
      );
      this.save('tf_communities', next);
      return next;
    });
  }

  addPost(post: CommunityPost): void {
    this.posts.update((list) => {
      const next = [post, ...list];
      this.save('tf_community_posts', next);
      return next;
    });
  }

  votePost(postId: string, dir: 1 | -1): void {
    this.posts.update((list) => {
      const next = list.map((p) => {
        if (p.id !== postId) return p;
        const nextVote: -1 | 0 | 1 = p.userVote === dir ? 0 : dir;
        return { ...p, userVote: nextVote, score: p.score + (nextVote - p.userVote) };
      });
      this.save('tf_community_posts', next);
      return next;
    });
  }

  addComment(postId: string, comment: PostComment): void {
    this.posts.update((list) => {
      const next = list.map((p) =>
        p.id !== postId ? p : { ...p, comments: [...p.comments, comment] },
      );
      this.save('tf_community_posts', next);
      return next;
    });
  }

  flagPost(postId: string): void {
    this.posts.update((list) => {
      const next = list.map((p) => (p.id === postId ? { ...p, flagged: true } : p));
      this.save('tf_community_posts', next);
      return next;
    });
  }

  addMessage(msg: ChatMessage): void {
    this.messages.update((list) => {
      if (list.some((m) => m.id === msg.id)) return list;
      const next = [...list, msg];
      this.save('tf_community_messages', next);
      return next;
    });
  }
}
