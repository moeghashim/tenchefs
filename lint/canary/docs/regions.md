# A planted region

A block that is no longer its region of the example handler:

```ts region=packages/handler-example/app/modules/handler/server.ts#postResult
function postResult(cookoutUrl: string, call: WebhookCommandCall): Effect.Effect<void> {
  const cookout = createCookoutClient({ token: call.token, url: cookoutUrl });
  const reply = {
    channel: call.channel,
    data: { received: call.data },
    replyTo: call.threadId,
    text: `/${call.command} is finished.`,
  };
  return Effect.tryPromise({ catch: refusalOf, try: () => cookout.createMessage(reply) }).pipe(
    Effect.matchEffect({
      onFailure: ({ code, message }) =>
        Effect.logWarning(`The result reply for call ${call.callId} could not be posted: ${code}: ${message}`),
      onSuccess: () => Effect.void,
    }),
  );
}
```
