# Run mobile and staff on the same backend

Use Bryllando's staff backend `ef3c4a7` (BACKEND V5.0.1) with the [mobile integration patch](../../integrations/shared-backend/mobile-v5.patch). The same server process and PostgreSQL database serve both apps. The staff website uses `/api/v1`; the beneficiary app uses `/api/v1/mobile`. A GitHub repository URL is the source code location, and cannot be used as the API URL.

| On this computer | Address |
| --- | --- |
| Staff website | `http://127.0.0.1:5173/login` |
| Mobile browser preview | `http://127.0.0.1:8765/` |
| Shared API readiness | `http://127.0.0.1:4000/api/v1/health/ready` |

## Test the local setup

1. Open the mobile preview and create a fictional beneficiary. Pick a Cebu City barangay such as **Tisa**, then enter the development code shown onscreen. Choose **Continue with phone only** while email delivery is disabled.
2. Open the staff website and sign in as the local test administrator. The generated login is stored privately in `.tmp/v5-team-demo-data/local-staff-login.txt` on the configured computer. Follow the authenticator setup if prompted.
3. Open **Beneficiaries → Beneficiary records** and search for the name you entered on mobile. Both apps read the same beneficiary record.

The local smoke test registered and verified a fictional beneficiary through the mobile browser and found the same beneficiary ID through the staff website. All five mobile API integration suites passed against a separate test database.

## Test the Android APK on this computer

The Expo `local-staff` profile builds **GarantiyAid Local**, a standalone APK with the bundled app and `http://127.0.0.1:4000/api/v1/mobile` as its API. It accepts plain HTTP only to the Android loopback address. The APK uses the existing Android package name, so installing it may replace the hosted preview on that device. It does not publish an update to the hosted preview channel.

1. Keep the local backend and database running. Start an Android emulator or connect your Android phone by USB, turn on **USB debugging**, and accept the computer's prompt on the phone.
2. From this repository's root, run the following commands. They use the workspace copy of [Android Platform-Tools](https://developer.android.com/tools/releases/platform-tools):

```powershell
$adb = '.\.tmp\official-android-platform-tools\platform-tools\adb.exe'
& $adb devices
& $adb reverse tcp:4000 tcp:4000
& $adb install -r .\output\apk\GarantiyAid-Local-Staff.apk
```

3. Install the local APK and open **GarantiyAid Local**. Use the development phone code to test registration or login, then look up the same fictional account on the staff website. Metro and Expo Go are unnecessary for this APK. Run the reverse command again after reconnecting the phone.

To build it again, run `npx eas-cli@latest build --platform android --profile local-staff` from `mobile/`. The hosted preview needs its own build with the team's HTTPS address once the backend is deployed.

While Expo is building the standalone APK, the existing Android development build can run the updated JavaScript from Metro. With `mobile/.env` pointing to `http://127.0.0.1:4000/api/v1/mobile`, run `npm.cmd start -- --dev-client --offline --port 8081` from `mobile/` if Metro is not already running. Connect the phone by USB and forward both the API and Metro ports:

```powershell
$adb = '.\.tmp\official-android-platform-tools\platform-tools\adb.exe'
& $adb reverse tcp:4000 tcp:4000
& $adb reverse tcp:8081 tcp:8081
```

In the development app, enter `http://127.0.0.1:8081` as the project URL. Keep Metro open for this option.

The running setup uses a new local demo database on port 51294, with 80 Cebu City barangays. The old standalone, V4 local, and hosted preview databases were not copied, migrated, or connected to it. Real SMS, email, remote face recognition, scheduled jobs, and Android push delivery are outside this local browser demo.

If the services have stopped on this workspace, use four PowerShell terminals. Run each from the Garantiy-Aid repository root and keep the terminals open:

```powershell
# 1. Database (run this first)
$env:LOCALAPPDATA = Join-Path (Get-Location) '.tmp/v5-team-demo-data'
node .tmp/start-phase2-auth-db.mjs 51294

# 2. API (in a new terminal, after database is ready)
cd .tmp/shared-v5-local
node serve-local-demo.mjs

# 3. Staff site (in a new terminal)
cd .tmp/web-integration-review-20261030/frontend
npm.cmd run dev -- --host 127.0.0.1 --port 5173

# 4. Mobile preview (in a new terminal)
cd mobile
npm.cmd run web -- --port 8765
```

## Apply the changes in the team's backend checkout

The combined patch is for a clean checkout of `ef3c4a7`; it already carries the previous mobile changes through email/password. Apply it once. Keep the V4 patches for V4 checkouts only. On another computer, replace the patch path with the path to its downloaded copy.

```powershell
git switch -c integration/mobile-v5 ef3c4a7
git apply --check C:\Users\Ronan\Documents\Garantiy-Aid\integrations\shared-backend\mobile-v5.patch
git apply C:\Users\Ronan\Documents\Garantiy-Aid\integrations\shared-backend\mobile-v5.patch
npm.cmd ci
npm.cmd run prisma:generate
# Set DATABASE_URL to a new, separate test database before this command.
npm.cmd run prisma:migrate:deploy
```

The V5 staff-assisted linking endpoints remain available for their configured external identity provider. The current mobile app uses its existing first-party phone/email sign-in routes. It does not automatically take ownership of an existing staff record; that still requires review. Staff link approval rejects a second login for a beneficiary who already has first-party mobile credentials.

For testing from another network, use the [hosted team preview setup](hosted-team-preview.md). It keeps the staff website and the Android preview on the same HTTPS API. Review the patch with the backend owner before adopting it in the team's main deployment.
