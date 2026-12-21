import type { LoginAlert, LoginAlertEvent } from "../../../inbox/index.ts";
import type { OfflineAlert, UpdateAlert, UpdateAlertRelease } from "../../../presence/index.ts";
import type { IdentityName } from "../../../identities/index.ts";
import type { IsoTime } from "../../../time/index.ts";

type NewSessionEvent = Extract<LoginAlertEvent, { readonly kind: "new session" }>;

type StoredLoginEvent = Omit<NewSessionEvent, "ended"> | Extract<LoginAlertEvent, { readonly kind: "admin act" }>;

interface StoredLoginAlert extends Omit<LoginAlert, "login"> {
  readonly login: StoredLoginEvent;
}

type StoredUpdate = Pick<UpdateAlertRelease, "version" | "running" | "track" | "failed">;

interface StoredUpdateAlert extends Omit<UpdateAlert, "update"> {
  readonly update: StoredUpdate;
}

type StoredInboxAlert = OfflineAlert | StoredLoginAlert | StoredUpdateAlert;

interface NewLoginAlert {
  readonly owner: IdentityName;
  readonly login: StoredLoginEvent;
  readonly raisedAt: IsoTime;
}

interface NewUpdateAlert {
  readonly owner: IdentityName;
  readonly update: StoredUpdate;
  readonly raisedAt: IsoTime;
}

interface UpdateAlertRaised {
  readonly raised: StoredUpdateAlert | null;
  readonly replaced: readonly StoredUpdateAlert[];
}

export type {
  NewLoginAlert,
  NewUpdateAlert,
  StoredInboxAlert,
  StoredLoginAlert,
  StoredLoginEvent,
  StoredUpdate,
  StoredUpdateAlert,
  UpdateAlertRaised,
};
