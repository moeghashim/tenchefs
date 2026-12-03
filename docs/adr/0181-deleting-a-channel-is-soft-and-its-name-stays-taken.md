# Deleting a channel is soft, and its name stays taken

2026-12-02 (mattpocock/cookout#1133). Matt decided on the board (2026-12-02, board msg 10780).

## Decision

- **Soft.** Deleting a channel throws nothing away. Storage marks the channel deleted (`channels.deleted_at`) and hides its live messages the way a deleted message is hidden, stamping them with `messages.channel_deleted_at` so a restore knows which ones it hid. Its pending webhook deliveries are dropped, so a pending retry stops.
- **Hidden everywhere.** While deleted, the channel and everything in it are missing from the channel list, subscribed channels, search, every Inbox and its history, Nudges, open threads, read positions (so unread counts) and the live stream. Its Scheduled messages are hidden and don't post. Reading, posting to or subscribing to it is 404 `channel_not_found`.
- **The name stays taken.** Creating a channel with a deleted channel's name is 409 `channel_exists`, saying it was deleted and that an admin can restore it with `cookout channel restore <name>`.
- **Restore.** `cookout channel restore <name>`, `POST /v1/channels/:name/restore` and `client.restoreChannel(name)`, admin only, bring the channel back as it was: its threads, replies, mentions, attachments, subscriptions, read positions and schedules. Messages deleted before the channel was stay deleted. A name with no deleted channel is 404 `channel_not_found`; anyone but an admin is 403 `admin_only`.

## Why

A channel delete was a hard delete, and one mistaken command lost a channel's history for good. A soft delete makes the mistake one command to undo. Keeping the name taken means a restore never has to merge two channels of one name.

## Considered options

- **Keeping the hard delete**: rejected. It can't be undone.
- **Freeing the name on delete**: rejected. A new channel with the name would block restoring the old one, or the two would have to be merged.

## Consequences

- Attachment bytes stay in the asset store while their channel is deleted, served again after a restore.
- Webhook command tokens of a call in a deleted channel are kept; the delivery that would use them is dropped.
- There is no purge: a deleted channel's rows stay until a later decision adds one.
