import type { Detail } from "../plan-view.ts";

type IssueShown = Extract<Detail, { readonly kind: "issue" }>;

type ThreadShown = Extract<Detail, { readonly kind: "thread" }>;

export type { IssueShown, ThreadShown };
