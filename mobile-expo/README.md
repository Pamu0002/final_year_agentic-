# AgentDine Expo mobile app (SDK 54)

React Native / Expo customer app for AgentDine. The app uses the same Express API, Firebase Authentication, PostgreSQL data, restaurant catalogue, reservations, and payment records as the web frontend.

## Run with Expo Go

1. Install Expo Go and sign in with your Expo account.
2. Copy `.env.example` to `.env`.
3. Replace the example IP address with your Windows PC's Wi-Fi IPv4 address from `ipconfig`.
4. Start the backend and AI service on the same network.
5. Install and verify the SDK-aligned dependencies:

```powershell
npm install
npx expo-doctor
npx expo start --tunnel
```

Scan the QR code with an Expo Go version compatible with SDK 54. `--tunnel` helps deliver the JavaScript bundle when local discovery does not work, but API requests still use `EXPO_PUBLIC_API_URL`. Use your PC's IPv4 address and allow ports 3000 and 8000 through the Windows firewall when testing from a physical phone.

If an earlier install mixed SDK 54 and SDK 55 packages, remove `node_modules` and `package-lock.json`, run `npm install`, and then run `npx expo-doctor` again. Do not use `--force` or `--legacy-peer-deps` to hide incompatible native packages.

## Google sign-in (optional)

Email/password login and password reset work in Expo Go without Google OAuth client IDs. The Google button only appears when the current platform has its own client ID configured. It is hidden in Expo Go because OAuth redirects require an app-specific scheme and a development build.

For Google sign-in, configure `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` for an iOS development build, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` for Android, or `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` for web. Use OAuth client IDs from the same Google/Firebase project, enable the Google provider in Firebase Authentication, and configure the appropriate redirect URI and app identifiers in Google Cloud. A Firebase API key or service-account key is not an OAuth client ID. Restart Metro with `npx expo start --clear` after changing `.env`.

See [Expo OAuth setup](https://docs.expo.dev/guides/authentication/) and [Google authentication](https://docs.expo.dev/guides/google-authentication/) for development-build requirements.

## Security

Only use `EXPO_PUBLIC_*` values that are safe for a customer to see. Never add Firebase Admin JSON, Vertex credentials, database passwords, Stripe secret keys, or webhook secrets to this app.

## Implemented screens

- Firebase email/password sign-in and onboarding
- Restaurant discovery backed by the live API
- Restaurant details, menu, offers, availability, booking, and Stripe checkout handoff
- AI chat backed by the configured AI service
- Reservations with real booking/payment status
- Favorites, payment history, and customer profile
- Shared burgundy, cream, charcoal, and brass light/dark visual theme

Push notifications are not yet implemented as native device notifications; in-app booking and payment states come from the backend API.

## Verify

```powershell
npm run typecheck
npx expo-doctor
```
