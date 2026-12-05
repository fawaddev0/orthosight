# Mobile assessment implementation status

The app uses the production base URL in `.env.example`. For local Android emulator development use `http://10.0.2.2:8000/api`; a physical device needs a reachable LAN or HTTPS address. The URL is public configuration and must not contain credentials. Generate API types with `bun run generate:api` after updating the backend OpenAPI fixture.

Install dependencies with `bun install`, then use `bun run lint`, `bun run typecheck`, `bun run test`, and `bunx expo export --platform android`. Assessment snapshots are stored as unencrypted data in SQLite. Android backup is disabled in the native app configuration. Expo Go can run the application without a custom SQLCipher build. Configure the Expo project and Android application identity before using `bunx eas-cli build --platform android --profile development` or `--profile preview`. Do not publish this implementation before the checks below are complete.

Playfair Display is bundled from the repository website’s licensed font and converted from WOFF2 to a variable TrueType font. Both font families require visual verification in a new native build.

The assessment uses backend responses for routing and saves one local snapshot and the current draft. Resume opens the saved draft offline. Before the next clinical submission or exercise request, the app replays prior requests against the configured backend and checks each saved node and context. It does not automatically generate exercise recommendations. Starting over deletes saved progress. If an older encrypted snapshot cannot be opened, the app asks before discarding it.

## Outstanding acceptance work

- Build and install an Android development build. Verify backup exclusion, storage recovery, writes, process death, and restore on a real device. A preview APK has not been produced.
- Verify each of the 85 backend nodes and the complete branch matrix, exercise service, lifecycle and network failure cases on Android against the same backend as the website. The local environment had no Android device or EAS CLI; the production host could not resolve.
- Capture and compare all requested website and Android screenshots, verify the bundled Playfair Display and Noto Sans weights on Android, refine visual and accessible control states, and verify TalkBack, large fonts and small screens.
- Expand tests for native storage failures, all forms and result states, and all branch fixtures. Current tests do not establish clinical parity or native storage behavior.
- Run Expo Doctor and resolve any dependency issues. Its attempted run failed before diagnostics because Bun could not access its temporary directory.

Do not mark the checklist complete based on the current partial implementation or on JavaScript tests alone. The clinical datasets remain read-only.
