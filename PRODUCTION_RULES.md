# Persistent production requirements

Owner instructions (2026-12-01) override older presets.

- Preserve existing integrations, curriculum, history, accepted neon art, light, backgrounds, and depth. Work on the test branch; production promotion requires owner visual acceptance.
- Every Finance animation must satisfy all three goals together: visually beautiful/polished, logically continuous with purposeful cause-and-effect actions, and professionally easy to understand on first viewing. Clarity is not permission to simplify away the accepted visual quality; beauty is not a substitute for intelligible staging. For each beat, make the character's goal, action, object interaction, resulting change, and reaction visible through composition, timing, and camera direction.
- Finance: native 1080x1920 60 FPS, silent, no audio stream, no text/subtitles/cards. Visual hook, understandable cause and effect. Separate portrait blocking, never crop landscape.
- Lesson: native 1920x1080 60 FPS, natural Azerbaijani teacher audio. Scientific notation only, no verbatim subtitles. Minimum one independently staged 1080x1920 60 FPS narrated Short per long lesson, linked to its parent.
- Characters: about 30% screen height in normal shots, slightly full limbs, concealed joints, grounded feet, proportional props. Purposeful state-driven action, grip continuity, IK, anticipation, easing, balance and reaction. Preserve current graphics.
- Motion Canvas drives characters/story; Manim CE drives scientific visuals; FFmpeg composes. Remotion remains available for finishing. No interpolation or static-image slideshow fallback.
- Bot: owner-only natural Azerbaijani commands and contextual structured Gemini intents, never shell execution from model output. Persistent private project/lesson/context state. Ambiguous returned music video requires project choice, preserves metadata/thumbnail/music and original quality.
- All publishing requires owner approval, correct channel verification, idempotent claims and YouTube confirmation. Official publishAt scheduling uses Asia/Baku input. Main lesson precedes Shorts. Unsupported Related Video operations require honest manual instructions.
- Existing three Gemini slots remain secret; quotas are project scoped, respect cooldown and Retry-After, no quota evasion. Cache successful research/scripts/scenes. No paid services without approval.
- Latest owner update: Cloudflare Workers integration is paused. The owner accepts a local Windows Telegram controller with automatic sign-in startup and crash recovery. Preserve Cloudflare credentials for future use. Heavy Motion Canvas/Manim renders stay in GitHub Actions; never fall back to a heavy local render. Private state stays on local disk and is never committed.
- Technical and creative gates are separate. Probe dimensions/FPS/duration/audio, decode MP4 and review actual frame sequences. Owner decides visual acceptance; never invent a quality score.
- Per-project progress uses completed milestones and separate Azerbaijani notifications. System percentage requires audited scope; no invented percentage. Maximum two major visual iterations before reporting specific limitations.
- Preserve existing successful videos. Deliver MP4/thumbnail/report to Telegram and Desktop AUTOPILOT_RESULTS. No public test uploads.

## Current evidence

- Motion Canvas + Manim final proof run 46548393242 passed 1080p60 technical gates. Finance proof was landscape and does not satisfy the portrait production requirement.
- Lesson proof is 11.65 seconds, not a complete long lesson. Subjective story comprehension is still awaiting owner acceptance.
- Local polling and JSON state are not evidence of PC-independent operation.
