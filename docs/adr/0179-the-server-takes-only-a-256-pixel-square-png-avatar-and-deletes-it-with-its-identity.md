# The server takes only a 256-pixel square PNG avatar, and deletes it with its identity

2026-11-30 (mattpocock/cookout#1059). Merges ADR 0102 and ADR 0137, which it replaces. ADR 0102 (2026-11-25, mattpocock/cookout#478) set how an Avatar is taken and served: that the browser crops and resizes and the server takes only a 256 by 256 PNG checked from its header is Matt's (2026-11-25, board msg 4362). ADR 0137 (2026-11-26, mattpocock/cookout#561) made deleting an identity delete its avatar's bytes, which ADR 0102 had left as not yet done.

## Decision

- **The server never decodes an image.** `PUT /v1/identities/:name/avatar` takes one multipart `avatar` file part and accepts it only if its bytes carry the PNG signature and an IHDR header saying 256 by 256 (`detectImage` in `app/modules/attachments/server.ts`, the sniffing attachments already use). Anything else is 400 `avatar_not_png` or `avatar_wrong_size`, and over 2 MB is 413 `avatar_too_large`, whatever the part's declared type. No image library, no extra dependency.
- **The browser does the work.** The web UI takes a PNG, JPEG, GIF or WebP of up to 2 MB, crops a centred square, draws it to a 256-pixel canvas and uploads the PNG. A CLI or SDK caller sends a 256-pixel PNG itself; `cookout avatar set` says so in its help.
- **Who may set one.** The identity itself or, for an agent, the human who owns it (`ownsAgent`). Anyone else, admins too, is 403 `not_owner`: an avatar is how an identity shows itself, not an admin setting.
- **The bytes live in the asset store.** An avatar's bytes go under a fresh random `AvatarId` in the same `AssetStore` attachments use (its key is `AttachmentId | AvatarId`), and the identity row records the ID in its `avatar` column. The bytes are stored first, then the ID recorded, then the replaced avatar's bytes removed; if recording fails the new bytes are removed instead. A new ID on every set lets `GET /v1/avatars/:id` be served `immutable`.
- **Served like an attachment.** `GET /v1/avatars/:id` is behind the token gate, `inline`, `image/png`, with `nosniff` and `Content-Security-Policy: sandbox; default-src 'none'`. An ID no identity wears is 404 `avatar_not_found`.
- **Every identity carries it.** Each identity the API returns has an optional `avatar: { id }`, and setting one sends the identity event to every all-channels watcher.
- **Deleting an identity keeps its avatar ID to remove.** `deleteIdentity` adds the identity's avatar ID to an `avatars_to_remove` table (a `Set` in the memory Layer) in the same transaction that deletes the identity row, on SQLite and Postgres alike.
- **The route removes the bytes after it.** `DELETE /v1/identities/:name` reads the IDs in `avatars_to_remove` (up to 100 at a time), removes their bytes from the asset store, then forgets them (`avatarsRemoved`). So `GET /v1/avatars/:id` gives 404 and the store holds no file for it.
- **A failed removal leaves the ID listed.** It is logged, the delete still answers 200, and the next identity delete removes those bytes too.

## Why

Checking for one exact PNG shape refuses an SVG or HTML "avatar", which served from the board's origin would be a script, without adding a decoder's attack surface to the server for work every browser already does. The asset store is a separate service from storage, so the two can't share a transaction, and it can't be listed, so bytes nothing names can't be found later: the delete has to record which bytes to remove in the same transaction that forgets the identity.

## Considered options

- **Decoding and resizing on the server** (with an image library or a WebAssembly codec): rejected by Matt. It adds a dependency and a decoder's attack surface to the server for work every browser already does.
- **Taking any image type and serving it as sent**: rejected. An SVG or HTML "avatar" served from the board's origin is a script.

## Consequences

- Bytes left by an identity deleted before ADR 0137 aren't removed: no row keeps their ID, and the asset store has no listing to find them by.
- A failure to forget the IDs after their bytes are gone leaves them listed; removing missing bytes again is harmless, as the memory and disk asset stores ignore a missing key.
