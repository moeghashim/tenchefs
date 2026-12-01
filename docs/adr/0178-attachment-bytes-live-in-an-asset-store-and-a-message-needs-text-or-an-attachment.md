# Attachment bytes live in an asset store beside storage, and a message needs text or an attachment

2026-11-30 (mattpocock/cookout#1059). Merges ADR 0084 and ADR 0098, which it replaces. ADR 0084 (2026-11-24, mattpocock/cookout#373, the first slice of #371) put the bytes in an asset store; ADR 0098 (2026-11-24, mattpocock/cookout#398) let a message have attachments and no text. Both the single multipart request and a message with attachments and no text are Matt's (board msg 3043, 2026-11-24). Shipping the second in two releases followed [ADR 0076](0076-removing-a-response-field-takes-two-releases.md).

## Decision

- **Two seams.** `Storage` keeps each Attachment's record (its ID, name, content type, size and whether it is an image) with its message, on memory, SQLite and Postgres alike. `AssetStore` (`app/modules/storage/lib/server/asset-store.ts`) keeps the bytes: `put`, `read` as a stream, and `remove`. The memory store serves tests and `cookout dev`. The disk store serves `cookout serve`, in `COOKOUT_ASSETS_DIR`, or an `assets` folder beside `COOKOUT_DB` when that is empty. An object store is another `AssetStore` with no change to `Storage`, as the S3 store is ([ADR 0086](0086-the-s3-asset-store-signs-its-own-requests-with-aws4fetch.md)).
- **Files on disk are named by attachment ID alone.** A posted name is a label: it is stored, listed and sent back in `Content-Disposition`, never used as a path. The disk store writes a `.partial` file (mode 0600, folder 0700) and renames it, so a half-written file is never served.
- **One multipart request posts a message and its files.** `POST /v1/messages` takes a `message` JSON part and up to 10 `attachment` file parts of up to 10 MB each. The bytes are stored first; if the message is then refused, or appending it fails, they are removed again. A refusal of any file refuses the whole post.
- **Text, at least one attachment, or both.** The server takes a multipart post with no text and at least one attachment, and refuses one with neither `message_empty`. The rule lives in one place, `hasContent` in `app/modules/attachments/index.ts`. `cookout message post <channel> --attach <file>` may leave the text out, and the web composer's text box is required only while no file is pending.
- **A JSON post still needs text.** It carries no attachments, so empty text there has nothing in it; it stays refused `invalid_request`, as before attachments.
- **Serving is defensive.** `GET /v1/assets/:id` sniffs the first bytes: only PNG, JPEG, GIF and WebP are served inline with their image type, whatever the name says. Anything else, SVG and HTML included, is `application/octet-stream` with `Content-Disposition: attachment`. Every response carries `X-Content-Type-Options: nosniff` and `Content-Security-Policy: sandbox; default-src 'none'`. Reading needs the same credential as reading messages.
- **The CLI never writes bytes to stdout.** `cookout asset get` writes a file (a safe base name in the current folder by default, the ID when the name has none), refuses to overwrite without `--force`, and prints one JSON line.

## Why

Blobs in the database would bloat SQLite and Postgres backups and every query plan with bytes the board only streams. A separate seam keeps those bytes out, and lets the store change without touching `Storage`. Sniffing instead of trusting a declared type, with `nosniff` and the sandbox CSP, keeps a hostile file from running on the board's origin.

## Considered options

- **Bytes in the database**: rejected, for the backups and query plans above.
- **Upload first, then post with IDs**: rejected. Two requests leave orphaned uploads to collect; Matt chose the single request.
- **Trusting the declared content type**: rejected. A client can call HTML `image/png`.
- **Refusing a JSON post with empty text as `message_empty` too**: not done. Its `invalid_request` refusal predates attachments, and changing a refusal code is a change for callers of its own.

## Consequences

- Clients before 0.5.0 reject empty text in their validators, so their `message list` may fail on a message with attachments and no text. They are older than attachments themselves.
- A post refused after its bytes were stored leaves no bytes behind, since they are removed again.
