# Production system audit — 2026-12-01

This is an interim audit, not a claim that the final production system is complete.

## Verified deliverables

- Test branch: `autopilot/professional-upgrade-test`. Animation format commit: `0a09925`; current safety changes: `339bd3b`. Main was not changed.
- GitHub Actions run [46550660473](https://github.com/celil1199huseyn-jpg/ders-asandir/actions/runs/46550660473) succeeded. The run took approximately 6 minutes 30 seconds including dependencies, render, composition, TTS and artifacts.
- Finance proof: 1080×1920, 60/1 FPS, 12.95 seconds, video stream only. Separate portrait scene, no downstream landscape crop or interpolation.
- Lesson proof: 1920×1080, 60/1 FPS, 11.65 seconds; narration track also 11.65 seconds.
- Lesson Short proof: 1080×1920, 60/1 FPS, 11.65 seconds; narration track also 11.65 seconds. The scene renders again in portrait with its own camera positions, not from cropped landscape footage.
- All three MP4s passed complete local FFmpeg decode after download. Contact sheets were visually inspected. This does not constitute owner creative acceptance or a claim that all in-between motions are natural.
- Designed SVG/JPEG cover candidates and channel-specific metadata were created. They are not random video frames. Five media deliveries (three videos and two covers) plus metadata were acknowledged by Telegram.
- Results: Desktop `AUTOPILOT_RESULTS/production-format-proof`. Earlier videos remain intact.
- Music-return fixture: video stream copied while adding a quiet test tone. Encoded video SHA-256 matched the silent source. The fixture is explicitly test-only; it was not sent as an owner music version or published.
- Three Gemini keys authenticated to model discovery. Historical model names returned 404 on generation; `gemini-flash-lite-latest` returned text for all three slots. Those three small successful checks used 18 tokens total. All three slot names now exist as encrypted GitHub Secrets.
- Nine new focused tests passed: subject/class/number parsing, contextual subject, Baku date conversion, allowlisted intents, refusal to infer publication from preparation, orientation/audio gates, ambiguous return-project choice, metadata retention, and private/publishAt scheduling contract.
- A live intent test incorrectly classified a preparation request as publication. Staging now rejects publication without an explicit owner publishing verb. This agent has not been connected to production actions.
- No YouTube upload, playlist mutation, paid subscription activation, or production animation promotion occurred.
- Existing credential values were checked against committed diffs; no matches. Local staging secret and test state are ignored.
- Legacy engine render workflow is now manual-only to prevent a duplicate heavy render on every test-branch push.

## Existing implementations preserved, not newly certified

The local backend already contains Gemini natural-language routing, normalized commands, subject/grade selection, publication history, a local atomic job file, publish claims, Trends/Breakout research, return-video handling, playlist helpers, metadata/thumbnails and analytics. Their presence in source does not prove the entire live flow. The original report and previous successful samples remain available.

## Incomplete integration and acceptance

- The 11.65-second lesson is a proof, not the requested complete long lesson. A complete narrated lesson, exercises, scientifically reviewed content and its separately directed Short are still outstanding.
- Finance portrait story and character acting await owner visual review. No automatic 90% or 100% creative score has been assigned. Rig action-state control, sustained grips, planted foot gait and prop contact still need broader motion review across different stories.
- Staging intent/media/scheduling contracts exist under `studio/`; they are not yet wired into the existing bot or actual YouTube publisher. The music fixture is not an end-to-end Telegram return/publish test.
- The current production bot still polls from a computer. Telegram has no webhook configured. Cloudflare had no Workers; deployment of the private Durable Object staging controller failed HTTP 403: `No access to the specified resource`. No external memory/recovery test ran because deployment failed. Owner is updating token permissions. The staging route is a planner only, not a complete render orchestration or publishing service.
- Full safe webhook activation requires wiring the existing callbacks, render dispatch/result delivery, private media storage, durable outbox/recovery, publication leases, return-file validation and scheduling before replacing polling. Existing bot behavior must be preserved during migration.
- Returned videos with ambiguous projects must use the tested selection contract rather than silently taking the newest pending project. Existing production handler still needs this change and live verification.
- PublishAt behavior is tested as a payload contract only. Actual channel verification, duplicate prevention across restarts, upload confirmation and scheduled upload remain unverified. No public test is authorized.
- Current curriculum is mainly starting-grade topic lists. A versioned zero-to-university curriculum for all three subjects, prerequisites, independent lesson numbering and reviewed scientific scene families remain incomplete. Do not mislabel generated topic lists as officially validated curriculum.
- Parent-before-Short publication, playlist reuse/order, rejection repair by scene, progress/context persistence and analytics feedback need end-to-end verification after the private controller is deployed.
- The bot's runtime owner authentication and startup registration behavior must be hardened for webhook operation. Staging uses a configured owner and a private shared secret; it cannot register the first stranger.
- Gemini's existing quota switching policy still requires project-aware cooldown review. Google documents that quotas are per project, not per key; sharing a project does not create three quotas. Staging does not retry quota failures through another key.

## Next executable work

1. Retry staging deployment after the owner updates the existing Cloudflare token. Test private state across independent requests, duplicate claims and owner rejection before activating a webhook.
2. Connect the tested structured intent and return-media contracts to existing bot functions; keep animation production gated by actual owner visual acceptance.
3. Complete render job dispatch/result delivery and private media persistence. Then verify operation from an external client with the local bot stopped; a health endpoint alone is insufficient.
4. Produce one complete scientifically reviewed long lesson and its original portrait Short, then exercise safe publishing/scheduling on an explicitly approved destination.

## Activation and rollback

Production remains on its existing branch and bot mechanism. Do not setWebhook or switch the main renderer merely because tests pass. Deployment entry point for staging is `node studio/deploy-staging.mjs`; its current external test cannot run without Cloudflare script write permission. Keep secrets in the existing ignored environment file and service secret bindings.

For animation comparison use the previously delivered `character-proportion-v2` files, or create a separate worktree at `32cc1c5`. Revert individual test commits if needed; do not reset the owner's dirty primary workspace. Cloudflare deployment failed, so no webhook rollback is needed. GitHub backup snapshot and bundle from the earlier report are retained.

## Progress accounting

Current format-proof tranche: seven of eight equal milestones complete (audit, rules, source, focused tests, cloud render, local media review, delivery). Owner visual acceptance is eighth: 87.5% complete, 12.5% remaining for this tranche only. This is not the overall system completion percentage. An overall percentage is intentionally withheld while required production flows remain unverified; previous 90% proof status must not be interpreted as 90% completion of the final system.

References: [Cloudflare Durable Objects](https://developers.cloudflare.com/durable-objects/get-started/), [Gemini project-level rate limits](https://ai.google.dev/gemini-api/docs/rate-limits), [Telegram webhook API](https://core.telegram.org/bots/api#setwebhook).
