---
name: push-notifications
description: Build, fix or plan push notifications, with the iOS 16.4+ Home Screen web app (PWA) rules handled from the start. Use whenever someone asks for push notifications in any wording, including "notify users when...", "send alerts to their phone", web push, service worker push, VAPID keys, APNs or FCM for a web app, or "notifications don't work on iPhone", even if they never mention iOS or PWA. Not for in-app toasts only, email or SMS alerts, or Claude notifying the user about its own work.
---

# Push notifications

Web Push works on iPhone and iPad from iOS 16.4, with no Apple Developer account or App Store listing, but only for a web app the user has added to the Home Screen. Most failed attempts come from missing that, so design around it first.

## Pick the path

- **Web app (default):** standard Web Push. One implementation covers iOS, Android and desktop. Follow the rest of this file.
- **Must be in the App Store, or Add to Home Screen is too much friction:** wrap the web app (for example with Capacitor) and use APNs, directly or through FCM or OneSignal. Tell the user up front that this needs a paid Apple Developer account and App Review, which can reject apps that are only a website in a shell.
- **Existing native app:** use APNs/FCM. The files here don't apply.

## Before writing code

Read the project and answer these. Ask only what the code cannot tell you.

1. Is it served over HTTPS? (`localhost` is fine for desktop testing, not for a real iPhone.)
2. Is there a backend and a database? A static site (GitHub Pages, plain HTML) cannot hold the private key or send pushes, so say so and propose a function host (Supabase Edge Functions, Cloudflare Workers, Vercel).
3. What events send a notification, and to whom? Subscriptions need to be tied to a user or anonymous device ID.
4. Does it already have a manifest or service worker? Extend them. A second service worker on the same scope replaces the first and breaks caching.

## Build

Adapt the files in `assets/` to the project's stack and conventions.

| File | Purpose |
| --- | --- |
| `assets/manifest.json` | `display: standalone` plus icons |
| `assets/sw.js` | `push` and `notificationclick` handlers |
| `assets/push-client.js` | Platform state, permission, subscribe |
| `assets/push-server.mjs` | Node sender using `web-push` |

1. **Keys.** `npx web-push generate-vapid-keys`, once per app. Use `web-push` 4 or later, which has no default export, so older `import webpush from` snippets fail. Put them in server environment variables, with the public key also exposed to the client under the framework's public prefix (such as `NEXT_PUBLIC_`). The private key never reaches the client or git. Changing keys invalidates every subscription.
2. **Manifest and head tags.**
   ```html
   <link rel="manifest" href="/manifest.json">
   <link rel="apple-touch-icon" href="/icons/icon-180.png">
   <meta name="apple-mobile-web-app-capable" content="yes">
   ```
   Create the icon files the manifest names.
3. **Service worker** at the site root, so its scope covers the app. Register it on load.
4. **Client UI** driven by `pushState()`:
   - `needs-install`: show "Tap Share, then Add to Home Screen, then open the app from its new icon."
   - `ready`: show an "Enable notifications" button that calls `enablePush()`.
   - `denied`: explain how to re-enable in Settings. The app cannot prompt again.
   - `subscribed`: show a way to turn it off.
   - `unsupported`: hide the feature or say the browser lacks it (on iOS, suggest updating).
5. **Backend.** An endpoint to save a subscription, one to remove it, and a server-side function that sends. For Python use `pywebpush`; on edge runtimes check that the library runs there.

## Rules that are easy to break

- Call `Notification.requestPermission()` directly from a tap. iOS rejects prompts on load, and a slow `await` before the call can lose the gesture.
- Subscribe with `userVisibleOnly: true` and show a notification for every push. Silent pushes are not allowed and can cost you the subscription.
- The VAPID subject must be a real `mailto:` or `https:` address. Apple rejects placeholders such as `localhost`. Ask which address to use.
- Delete subscriptions that return 404 or 410. They are dead.
- Re-send the current subscription to the server on each launch (`syncPush()`), because it can change without warning.
- Protect the endpoints. Require the app's auth to save or remove a subscription, and never expose an open "send" route. A saved `endpoint` is a URL your server will POST to, so accept only known push services.
- Detecting iOS by user agent alone misses iPad, which reports itself as a Mac. The client file checks touch support too.

## Verify, then hand off

Check what you can: the manifest and worker load, the worker registers, a saved subscription receives a send without error. You cannot test an iPhone from here, so never report iOS delivery as working until the user confirms it. Give them this checklist:

1. Open the HTTPS site on an iPhone running 16.4 or later.
2. Share, then Add to Home Screen.
3. Open from the icon, tap Enable notifications, then Allow.
4. Send a test push and lock the phone. It should arrive on the lock screen.
5. Tap it. The app should open to the right page.

If nothing arrives, check in this order: opened from the icon (not a tab), permission allowed in Settings, Focus mode off, then the push service's status code and body in server logs.
