# DSH Desktop screen-capture prototype (0.3.0)

This plugin's **Share screen** button needs source-level DSH Desktop changes that are not in the public `dsh-v0.3.0-rc.4` build. The patch was developed against the exact `dsh-v0.3.0-rc.4` source tree. It is a prototype, not an upstream change.

## Included changes

- `apps/desktop/src/display-capture.ts` — installs `session.setDisplayMediaRequestHandler`; only the application main frame, app origin, a user gesture, video-only requests and the primary display are accepted. Frame ownership is checked by `frameTreeNodeId`; the origin check normalises `dsh-app://app/`.
- `apps/desktop/src/microphone-permissions.ts` — permits Electron 44's display-capture permission request (reported as permission `media` with empty `mediaTypes`, or `display-capture`), but only from the owned main frame.
- `apps/desktop/src/screen-capture.ts` — main-process fallback IPC (`dsh-desktop:screen-capture`) that runs macOS `/usr/sbin/screencapture -x -t png <tempfile>` and returns a base64 PNG. `preload-app.ts` exposes it as `window.dshDesktop.screenCapture.capture()`.
- `apps/desktop/src/ipc.ts`, `main.ts`, `preload-app.ts` — types and wiring for the fallback IPC.
- `electron-builder-config.mjs`, `electron-builder.config.d.mts`, `development-app.ts`, `macos-signature.spec.ts` — add `NSScreenCaptureUsageDescription` to the packaged and development app Info.plists.
- `apps/desktop/tests/display-capture.spec.ts`, `microphone-permissions.spec.ts` — coverage for the new handler, permission path, frame-origin checks and denial cases.

## Why both paths exist

The `getDisplayMedia` handler was the clean path, but in this macOS 27.3.1 environment `desktopCapturer.getSources({ types: ['screen'] })` returned zero screen sources even though `systemPreferences.getMediaAccessStatus('screen')` was `granted`. The source-build fallback instead invokes macOS `screencapture` from the main process and was verified end-to-end. On a normal build where `desktopCapturer` works, the `getDisplayMedia` path remains the first handler.

## Apply and verify

```sh
# in a checkout of DSH v0.3.0-rc.4
git apply docs/dsh-desktop-screen-capture.patch
pnpm run build:artifacts
pnpm run build:check
./node_modules/.bin/vitest run apps/desktop/tests/display-capture.spec.ts apps/desktop/tests/microphone-permissions.spec.ts
```

Recorded verification in the local source build: `build:artifacts` 9/9 gates, `build:check` 2/2, 34 relevant unit tests passed, oxlint clean. Through the dev Desktop DevTools connection, `window.dshDesktop.screenCapture.capture()` returned an `image/png` that decoded to 3024×1964, and a screen-share voice prompt was persisted in the session log as `text + 4×image` (`image/webp`, 2541×1650). The underlying three local source commits are `6c670470`, `f508daeb` and `efa158bb` on top of the extracted `dsh-v0.3.0-rc.4` baseline.

## Caveats

- This patch is attached to the Deep Dive plugin repository for reproducibility only; it is not part of the plugin package and is not installed by npm/GitHub plugin install.
- The fallback captures one full-screen PNG per request (about 150 KB before DSH turns it into a WebP attachment). At 2/5 fps that is a sampled visual context, not a 30 fps video stream.
- Screen capture and microphone access remain OS/TCC-gated and require the user's own permission grants.
