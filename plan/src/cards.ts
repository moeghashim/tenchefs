type Column = "doing" | "done" | "todo" | "waiting";

interface Card {
  readonly key: string;
  readonly column: Column;
  readonly title: string;
  readonly href: string;
  readonly meta: string;
}

interface Post {
  readonly key: string;
  readonly author: string;
  readonly text: string;
  readonly at: string;
}

interface Pull {
  readonly number: number;
  readonly title: string;
  readonly state: string;
}

interface IssueFacts {
  readonly number: number;
  readonly title: string;
  readonly state: string;
  readonly opened: Post;
  readonly assignees: readonly string[];
  readonly pulls: readonly Pull[];
  readonly url: string;
}

export type { Card, Column, IssueFacts, Post, Pull };
