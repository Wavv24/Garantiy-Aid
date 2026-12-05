# GarantiyAid mobile

React Native + Expo beneficiary frontend built from Ronan's Figma mobile designs.

Use the [team backend setup](docs/team-backend-v5.md) to share accounts, schedules, claims and notifications with the staff website. The standalone API on port 3000 is available as a separate demo with its own records.

On a physical Android phone, we verified schedule push delivery, tapping through to the matching update, registration removal on logout, and automatic registration on sign-in. Use the [Android phone alerts guide](docs/push-notifications.md) for the development APK and shared API setup. See [remaining work](docs/remaining-work.md) for provider setup, device checks, and deployment.

See the capstone checklists for [account access](docs/account-access-checklist.md), [beneficiary enrollment](docs/beneficiary-enrollment-checklist.md), and [biometric authentication](docs/biometric-checklist.md).

## Run in the browser

Start the [team backend](docs/team-backend-v5.md) first. From the repository root, open another PowerShell terminal:

```powershell
cd mobile
npm install
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Set `EXPO_PUBLIC_API_URL=http://127.0.0.1:4000/api/v1/mobile` in `mobile/.env`, then run:

```powershell
npm run web -- --port 8765
```

Open `http://127.0.0.1:8765`. Allow this origin in the backend's `CORS_ORIGIN`. Restart Expo whenever its API URL changes. In the isolated demo, the development OTP appears on the verification screen; no text is sent.

## Run on your phone or emulator

Set `EXPO_PUBLIC_API_URL` in `mobile/.env` for the target device:

| Target | API URL |
| --- | --- |
| Browser on this computer | `http://127.0.0.1:4000/api/v1/mobile` |
| Android Studio emulator | `http://10.0.2.2:4000/api/v1/mobile` |
| Hosted Android preview | `https://<team-api-domain>/api/v1/mobile` |

The current local demo listens on this computer only. A phone on a different network needs a hosted API and a build configured for it. The private `.env` file is ignored by Git.

On the shared backend, open Profile > Face verification to save consent and view the facilitator's enrollment record. Face capture takes place with the barangay facilitator; mobile does not request camera access. Security & Privacy supports confirmed consent withdrawal. The current local processor is SIMULATED; real matching and physical-device checks remain pending. These endpoints are unavailable on the original port-3000 backend. See [biometrics setup](docs/biometrics-setup.md).

## Update the Android preview

From `mobile/`, build and install the first APK that supports EAS Update. Repeat this when you change native dependencies, the Expo SDK, or the system splash screen:

```powershell
npx eas-cli@latest build --platform android --profile preview
```

For later changes to screens, text, or JavaScript, use EAS Update. This skips the Android build queue and updates the compatible APK that testers already installed. Run this in PowerShell from `mobile/`:

```powershell
$env:EXPO_PUBLIC_PREVIEW_TEST_PHONE = '1'
npx eas-cli@latest update --platform android --channel preview --environment preview --message "Describe the change"
```

The Expo `preview` environment supplies the hosted `EXPO_PUBLIC_API_URL`. The phone flag is required for the consultation API, which displays test codes instead of sending SMS. Publish from the same project setup and locked dependencies used to build the APK. If the runtime fingerprint shown after publishing differs from the APK's runtime, that APK will skip the update. Launch GarantiyAid while online and reopen it after the update downloads. For quick checks while developing, use `npm run web` or an existing Android development build with `npx expo start --dev-client`.

## Implemented frontend

- English/Bisaya four-step account creation backed by PostgreSQL, including active-barangay validation, generated OTP verification, phone login, complete saved beneficiary details, and server-side logout.
- Shared biometric consent, staff-assisted enrollment status, simulation/model disclosure, expiry/review states and confirmed consent withdrawal.
- Database-backed program enrollment, Home claiming schedule, schedule details, queue number, and server-issued QR claim pass with empty/error/retry states. The shared staff website handles claim verification and release.
- Database-backed read-only claim status, assistance-ledger balance, transaction history, and receipt details. The ledger records distributed assistance and does not transfer or hold funds.
- Saved profile details and enrollment status from the backend. **Edit profile** saves names, address, and barangay, preserves entered values on failure, and shows confirmation after success. Mobile number, birth date, sex, and account status stay read-only.
- Database-backed notification inbox, message details, unread badge, and persistent read state with retry on failure. The shared API saves notification preferences. Recovery uses the existing login-code flow.
- **Enrollment documents** selects PDF/JPEG/PNG up to 5 MB, shows upload activity, and retains failed selections. The original backend saves received records. The shared backend also displays staff acceptance/rejection, notes and review time, and lets beneficiaries submit corrected files with version history. Files stay private to their owner.
- Help answers use saved schedule/claim data and general guidance. Shared Talk to staff saves concerns, follow-ups, staff replies and resolution, with manual refresh and request history. See [support setup](docs/support-setup.md).
- Schedule update and expired-QR states.

Session tokens are stored with Expo SecureStore on Android and iOS. The browser preview uses local storage. On startup the app validates the saved session through `/beneficiaries/me`. Expired sessions return to Welcome.

To test the standalone inbox, apply the backend migration and seed, then sign in as `0917 555 0147`. Tap the Home bell to view two demo messages. Open one, log out, and sign in again to verify that it stays read. For a staff-generated phone alert, follow the [Android testing steps](docs/push-notifications.md#android-testing-phone).

Profile test: sign in, open **Profile > Edit profile**, change a name or address, and tap **Save changes**. Return to Profile to see the saved values immediately. Log out and sign in again to confirm they persist. An invalid name highlights its field and retains the draft for correction. Choosing another barangay requires an active server-listed service area; loading/retry failures retain the existing selection. This feature uses the existing database fields and requires no new migration.

Document-upload test: sign in and open **Profile > Enrollment documents**. Choose a category, select a sample PDF or image under 5 MB, and press **Upload document**. Confirm the received entry persists after sign-out and sign-in. The shared backend supports [staff review and corrections](docs/document-checklists.md) and [private file viewing](docs/document-viewing.md).

## Figma reference

[Garantiy-Aid design](https://www.figma.com/design/tZEG9H4ZRsP86KvhBjtd3X/Garantiy-Aid?node-id=0-1)

The original canvas contains phone housing and flow annotations. The implementation recreates the actual app content inside those phones. It preserves the pale backgrounds, blue action buttons, green success states, compact forms, claiming card, and Home/Wallet/Help/Profile navigation. Touch targets and small text were enlarged for use on a real device. The QR screen renders the opaque value issued for the signed-in beneficiary and distribution. Inter and a recreated shield icon approximate the anonymously viewable design; replace the mark with the original exported Figma asset for exact brand fidelity.

## Project structure

```text
app/                 Expo Router screens and navigation
src/components.tsx   Shared controls and layout
src/theme.ts         Figma-derived colors and typography
src/state.tsx        Session, backend overview/wallet state, and remaining preview records
src/screens/         Entry flow, main tabs, detail screens, and help
docs/backend-contract.md  Integration work for the backend team
```

## Verification

```powershell
npm test
npm run typecheck
npm run export:web
npm run export:android
```

The regression tests cover delayed session responses, logout and account switching, token-storage ordering, and Wallet loading/error/empty states. They use controlled requests and storage without requiring an emulator.

Read the [update and testing guide](docs/app-update-and-testing-guide.md) or the [PDF version](../output/pdf/GarantiyAid-Mobile-Update-and-Completed-Tasks.pdf) for the full completed-task list and browser testing steps.

Android bundle export checks compilation, not device behavior. Test system Back, keyboard, larger text, and safe areas on a real phone before presenting the capstone.
