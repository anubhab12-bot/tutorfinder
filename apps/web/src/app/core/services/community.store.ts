import { Injectable, signal } from '@angular/core';
import { CommunityCategory } from '@tutorfinder/contracts';

export interface CommunityItem {
  id: string;
  name: string;
  category: CommunityCategory;
  audience: 'GUARDIAN' | 'TUTOR';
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
  reactions?: Record<string, number>;
  userReactions?: string[];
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
  reactions?: Record<string, number>;
  userReactions?: string[];
  comments: PostComment[];
  flagged: boolean;
}

export interface ChatMessage {
  id: string;
  communityId: string;
  senderName: string;
  text: string;
  time: string;
  reactions?: Record<string, number>;
  userReactions?: string[];
}

const DEMO_COMMUNITY_IDS = new Set([
  'comm-1',
  'comm-2',
  'comm-3',
  'tcomm-1',
  'tcomm-2',
  'tcomm-3',
]);
const DEMO_POST_IDS = new Set(['p-1', 'p-2']);
const DEMO_MESSAGE_IDS = new Set(['m-1', 'm-2']);

const DEFAULT_COMMUNITIES: CommunityItem[] = [];
const DEFAULT_POSTS: CommunityPost[] = [];
const DEFAULT_MESSAGES: ChatMessage[] = [];

@Injectable({ providedIn: 'root' })
export class CommunityStore {
  readonly communities = signal<CommunityItem[]>(
    this.loadCommunities(),
  );
  readonly posts = signal<CommunityPost[]>(
    this.load('tf_community_posts', DEFAULT_POSTS).filter(
      (p) => !DEMO_POST_IDS.has(p.id),
    ),
  );
  readonly messages = signal<ChatMessage[]>(
    this.load('tf_community_messages', DEFAULT_MESSAGES).filter(
      (m) => !DEMO_MESSAGE_IDS.has(m.id),
    ),
  );

  private loadCommunities(): CommunityItem[] {
    const saved = this.load<Partial<CommunityItem>[]>('tf_communities', DEFAULT_COMMUNITIES);
    return saved
      .filter((c) => !c.id || !DEMO_COMMUNITY_IDS.has(c.id))
      .map((c) => ({
        id: c.id ?? `comm-${Date.now()}`,
        name: c.name ?? 'Community',
        category: c.category ?? CommunityCategory.SCHOOL_GROUP,
        audience: c.audience === 'TUTOR' ? 'TUTOR' : 'GUARDIAN',
        schoolName: c.schoolName ?? '',
        locality: c.locality ?? '',
        description: c.description ?? '',
        memberCount: c.memberCount ?? 1,
        joined: Boolean(c.joined),
      }));
  }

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

  toggleReaction(postId: string, emoji: string): void {
    this.posts.update((list) => {
      const next = list.map((p) =>
        p.id === postId ? this.applyReactionToggle(p, emoji) : p,
      );
      this.save('tf_community_posts', next);
      return next;
    });
  }

  toggleCommentReaction(postId: string, commentId: string, emoji: string): void {
    this.posts.update((list) => {
      const next = list.map((p) => {
        if (p.id !== postId) return p;
        return {
          ...p,
          comments: p.comments.map((c) =>
            c.id === commentId ? this.applyReactionToggle(c, emoji) : c,
          ),
        };
      });
      this.save('tf_community_posts', next);
      return next;
    });
  }

  toggleMessageReaction(messageId: string, emoji: string): void {
    this.messages.update((list) => {
      const next = list.map((m) =>
        m.id === messageId ? this.applyReactionToggle(m, emoji) : m,
      );
      this.save('tf_community_messages', next);
      return next;
    });
  }

  private applyReactionToggle<
    T extends { reactions?: Record<string, number>; userReactions?: string[] },
  >(item: T, emoji: string): T {
    const reactions = { ...(item.reactions ?? {}) };
    const userSet = new Set(item.userReactions ?? []);
    if (userSet.has(emoji)) {
      userSet.delete(emoji);
      reactions[emoji] = Math.max(0, (reactions[emoji] ?? 1) - 1);
      if (reactions[emoji] === 0) delete reactions[emoji];
    } else {
      userSet.add(emoji);
      reactions[emoji] = (reactions[emoji] ?? 0) + 1;
    }
    return {
      ...item,
      reactions,
      userReactions: Array.from(userSet),
    };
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
