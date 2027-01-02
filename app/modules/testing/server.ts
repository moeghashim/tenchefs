/**
 * The test composition root, importable only from tests. `runDev`,
 * `startDev` (`startProbedDev` with `--probe`, `startDevServing` with `--web` and a built web folder) and `startFakeRoutine` run the dev program's commands (ADR 0079) in process, and `adminSessionOf(dev)` redeems the login link `startDev` printed for the admin's web session (#999), and `loginLinkSession` any login link, such as the one creating a person answers. It builds the test
 * Layers (a cookout on port 0 with memory storage and test secrets, its
 * admin made with no Identity token and logged in by a session from a login link (`adminSession`, and
 * `adminLogsInAgain` for a fresh one after the clock has moved past its expiry), and identities seeded through `Storage`, both storage
 * Layers on fresh stores, a store that is unusable). `assetStoreLayers` are the asset store Layers on fresh stores, S3 on
 * a fresh bucket in the `s3` project's throwaway container, and `s3ServeSettings` puts `cookout board start` on one. `freshSqliteQueryPlans` and `freshPostgresQueryPlans` run work on a fresh
 * SQLite or Postgres store and return the query plan of each statement it ran. `downgradePostgres` takes a closed store's database back
 * to the schema of the shipped migrations, keeping its rows, then runs the statements that undo the last of those.
 * `newestSchemaVersions` are the newest schema versions this cookout can open, counted from its migration lists. It runs `cookout`
 * command lines in the test's own process, `board start` included, with their
 * output captured, and runs the `cookout` binary as a process only where a
 * test is about the process itself, since each spawn costs a cold start. That process, and the fake wake command's,
 * is a bundle the `server` project's global setup builds from the current source once per test run (#1158), not the package's `dist/`, which a run can't tell is current, nor the web tests' server bundle, which the two projects' setups would race to build, nor only on CI, which would let a local run and a CI run differ;
 * `watchCookout` and `watchCookoutBinary` read a long-running command's
 * stdout line by line, `linesLogged` runs an effect and gives what it logged, a started server's `untilPrinted` waits
 * for the first stdout lines that hold a text, and `signalWatchBinary` sends a started `cookout watch` process SIGTERM and times, on the
 * live clock, how long it takes to exit.
 * Tests run effects with `@effect/vitest`, which provides `TestClock`: a
 * test cookout starts at `testStartTime`, and an agent session token's expiry moves with it.
 * `twoSessions` gives an identity two separate SDK sessions, and
 * `cliLogIn` runs `cookout login` and approves its code as a given person, and
 * `freshStateFolder`, `agentSessionStateFiles` and `writeAgentSessionStates` make and
 * read a CLI session's agent session state folder. `builtWebFolder` stands in for
 * the Vite build that `cookout board start` serves at `/`. A test cookout comes
 * with its own webhook fake, `webhook`, for a command to deliver its calls to,
 * and `pendingDeliveries` reads the deliveries its storage holds as pending. `restartServerAfter` stops the server,
 * runs an effect while it is down (moving the `TestClock` on, say) and boots it again on the same storage;
 * `seedMessage` stores a message as it is given, with any `createdAt`, as if posted before the test began.
 * `seedLoginAlert` stores a Login alert as it is given, such as an admin act no route raises yet.
 * `cuttableLink` puts a link in front of a server that a test can cut, to
 * drop a client's connection, take down, so every later request gets 502, or
 * answer 502 to just its next few requests (or those to one path), as a deploy
 * does, and wait until it has answered 502 so many times, or freeze, so it stops answering: open streams send
 * nothing more and every later request waits for ever.
 * `pastOwnPresence` reads an all-channels feed past its own caller coming online, and `watchingAllChannels` opens one so.
 * `wakingAgents` joins agents with the fake wake command, or a command of their own such as `printingWakeCommand`'s
 * (a shell that prints so many bytes and acks nothing, with no Node cold start), and starts a runner for them, with
 * more environment and `runner start` arguments if given, and `runnerEventsIn` and
 * `untilRunnerEvents` read its event log through `cookout runner logs`. `claudeCodeHome` makes a fake Claude Code
 * config folder: a session file and a real inbox socket the test reads from, its `runningAs` rewrites the session file
 * with another pid, as a session that opens or closes does, and `sentLine` and `inboxJson` read a line it got.
 * `backgroundAgent` joins an agent whose wake command is a fake `claude --bg` and starts its runner: the fake starts a
 * session that outlives its turn, in a config folder of its own, whose turn and background job the test ends with `mark`,
 * and logs what it was given and what came in live. `wokenOnce` takes it through one turn, and `untilEvents` and
 * `whilePassingTime` move the test clock while they wait, so wait with them only once the state the runner looks for is
 * there; `untilEventsNow` waits with the clock still, as a test must while the runner waits for a process it limits by
 * that clock, such as `claude stop`: moving it cuts off a slow one (#1354). `leaveSession` leaves the fake a session file its process didn't
 * remove, `bootedHost` is a machine whose boot the runner can date (`SINCE_BOOT` is an `HOUR` after it), with `pidDomains`
 * to name in the file, and `hostWithNoProc` one it can't.
 * `fakeSystemdRun` writes a `systemd-run` that caps a wake run's memory as a systemd user scope would, for the
 * runner's `PATH`, and `allocatingWakeCommand` is a wake command that holds so many bytes until it is stopped. `stubSystemdRun` writes
 * one from a script and file mode of the test's own, such as one that exits 1 or can't be run.
 * `fakeSystemd` adds a `busctl` and `systemctl` that log their calls, where `busctlThat` says what `busctl` does with a
 * call, and `fakeProcesses` is a machine whose `/proc` the test writes, with `statOf` for a process's start time.
 * `fakeBoard` answers the health check as the version a `serviceHost` runs, and 503 while that version is `broken`.
 * `pastHealthWait` runs `cookout board update` against it with the clock still, and moves it past the update's 60 s
 * health wait only once a broken version was asked for health, so no slow reply from a real server times out.
 * `silentConnection` connects to a server and sends nothing. `cuttableRelay`,
 * from the http module, is a link a test can cut and restore, from another
 * process too, as the browser tests do.
 */
export { answer, refusal } from "./lib/server/calls.ts";
export { pastOwnPresence, watchingAllChannels } from "./lib/server/own-presence.ts";
export { type ChannelFixtureOptions, channelFixture, channelName } from "./lib/server/channels.ts";
export {
  type WebhookCommandFixtureOptions,
  webhookCommandFixture,
  webhookCommandName,
  handlerFixture,
} from "./lib/server/commands.ts";
export {
  type CliResult,
  type CommandLineNeeds,
  commandLineServices,
  missedWatchServices,
  runAdmin,
  runCookout,
  runDev,
  type ServeProcess,
  type ServeOptions,
  runServe,
  startServe,
  watchCookout,
} from "./lib/server/command-line.ts";
export { type Watched, linesLogged } from "./lib/server/console-lines.ts";
export { interruptCookout } from "./lib/server/cli-interrupt.ts";
export {
  type DevProcess,
  adminSessionOf,
  loginLinkSession,
  startDev,
  startDevServing,
  startFakeRoutine,
  startProbedDev,
} from "./lib/server/dev.ts";
export {
  runCookoutBinary,
  watchCookoutBinary,
} from "./lib/server/process.ts";
export { signalWatchBinary, type StoppedWatch } from "./lib/server/cli-signal.ts";
export { cliLogIn, runCookoutWhile } from "./lib/server/cli-clock.ts";
export {
  type FakeWakeSettings,
  type StartedRunner,
  fakeWakeCommand,
  printingWakeCommand,
  startRunner,
  startRunnerWith,
} from "./lib/server/runner.ts";
export {
  type CookoutRunLine,
  type RegistrationFile,
  type WakeLogLine,
  agentSessionTokenIn,
  cookoutRunsIn,
  agentSessionTokensIn,
  registerAs,
  registeredAgentsIn,
  registeredWithOldTimeout,
  registrationIn,
  runnerWritten,
  wakeEvents,
  wakeLog,
} from "./lib/server/wake-runs.ts";
export {
  type EventKind,
  type RunnerEvent,
  type WakingAgent,
  type WakingAgents,
  eventsOfKind,
  joinedAgent,
  runnerEventsIn,
  runnerEventsOf,
  untilRunnerEvents,
  wakingAgents,
  wakingAgentsWith,
} from "./lib/server/runner-events.ts";
export { type BoardAgent, type WakeBoard, WAKE_CHANNEL, boardAgent, wakeBoard } from "./lib/server/wake-board.ts";
export { type Redelivery, redeliverOn } from "./lib/server/redeliver.ts";
export {
  type FakeSystemdRun,
  type SystemdRunStub,
  allocatingWakeCommand,
  fakeSystemdRun,
  stubSystemdRun,
} from "./lib/server/memory-cap.ts";
export { type FakeSystemd, busctlThat, fakeProcesses, fakeSystemd, statOf } from "./lib/server/fake-systemd.ts";
export {
  joinWaking,
  mention,
  mentions,
  registerWaking,
  repliesTo,
  replyInThread,
  startsIn,
} from "./lib/server/wake-agents.ts";
export {
  type ClaudeCodeHome,
  type FakeClaudeSession,
  type SentLine,
  claudeCodeHome,
  inboxJson,
  sentLine,
} from "./lib/server/claude-code-home.ts";
export {
  type LeftSession,
  HOUR,
  SINCE_BOOT,
  bootedHost,
  hostWithNoProc,
  leaveSession,
  pidDomains,
} from "./lib/server/earlier-boot.ts";
export type { RunnerHost } from "./lib/server/service-host.ts";
export type { FakeClaude, FakeClaudeLine } from "./lib/server/fake-claude.ts";
export {
  type BackgroundAgent,
  ackAs,
  backgroundAgent,
  turnTaken,
  untilEvents,
  untilEventsNow,
  whilePassingTime,
  wokenOnce,
} from "./lib/server/background-agent.ts";
export { parseLine } from "./lib/server/cli.ts";
export { type IdentityFixtureOptions, identityFixture, identityName } from "./lib/server/identities.ts";
export { type CuttableLink, cuttableLink } from "./lib/server/cuttable-link.ts";
export { cuttableRelay } from "../http/server.ts";
export { type SilentConnection, silentConnection } from "./lib/server/silent-connection.ts";
export { type FixedAnswer, serverAnswering, serverAnsweringPaths } from "./lib/server/fixed-answer.ts";
export { type SilentServer, silentServer } from "./lib/server/silent-server.ts";
export { type ForwardingProxy, type ForwardingProxyOptions, forwardingProxy } from "./lib/server/forwarding-proxy.ts";
export {
  type TwoSessions,
  freshStateFolder,
  agentSessionStateFiles,
  twoSessions,
  writeAgentSessionStates,
} from "./lib/server/agent-sessions.ts";
export { callId, secretsTest } from "./lib/server/secrets.ts";
export {
  otherSecretsCipher,
  otherSecretsKey,
  plaintextCipher,
  testSecretsCipher,
  testSecretsKey,
} from "./lib/server/secrets-key.ts";
export { type NewMessageOptions, appendTo, messageId, newMessageFixture } from "./lib/server/messages.ts";
export {
  downgradePostgres,
  freshDatabasePath,
  freshPostgresQueryPlans,
  freshSqliteQueryPlans,
  newestSchemaVersions,
  openStore,
  storageLayers,
} from "./lib/server/storage.ts";
export {
  emptyPostgresDatabase,
  freshPostgresDatabase,
  onPostgresDatabase,
  postgresRows,
} from "./lib/server/postgres.ts";
export { assetStoreLayers, createS3Bucket, freshS3Bucket, s3ServeSettings } from "./lib/server/s3.ts";

export {
  type BootedServer,
  type CreateTestIdentityOptions,
  TestCookout,
  type TestCookoutOptions,
  type TestCookoutService,
  type TestIdentity,
  testCookout,
} from "./lib/server/cookout.ts";
export type { LastEnd } from "./lib/server/booted.ts";
export { asPrinted, fixtureTime, isoTime, testStartTime } from "./lib/server/time.ts";
export { triggerToken } from "../webhook-fake/server.ts";
export { type BuiltWeb, builtWebFolder } from "./lib/server/web.ts";
export { type ServiceHost, type ServiceHostOptions, serviceHost } from "./lib/server/service-host.ts";
export { type FakeBoard, type FakeBoardOptions, fakeBoard, pastHealthWait } from "./lib/server/fake-board.ts";
export { namesInBoardDatabase, seededBoardDatabase } from "./lib/server/board-database.ts";
