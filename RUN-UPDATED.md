# Run the updated teammate branch

Updated December 3, 2026: this setup uses `VanzBoi/GarantiyAid`, branch `sms-gate-and-real-face`, commit `9202a27` (29 commits after the previous `4e98fb7`). The complete copy is in `team-updated/`. Your existing `mobile/`, backend, and hosted consultation preview are kept separately. The four local backend fixes were preserved; the pre-update diff is backed up in `.tmp/team-updated-before-dec3.patch`.

The update adds the Programs tab, state-based Home and Assistance screens, account recovery, live pickup updates with refresh fallbacks, clearer identity review and face-enrollment instructions, burial referral tracking, and temporary notices. Some features require the matching shared staff backend. Read [defense preparation](DEFENSE-PREP.md) before demonstrating them.

From PowerShell in this repository, run:

```powershell
cd 'C:\Users\Ronan\Documents\Garantiy-Aid'
.\run-updated.cmd
```

Keep that terminal open. First setup needs internet for dependencies and the face assets; later starts reuse the installation, including the cached database runtime instead of its network update check. Stop the previous run with **Ctrl+C** before starting it again. The launcher stops only the processes it started.

| Page | Address |
| --- | --- |
| Updated mobile browser app | http://localhost:8765 |
| This branch's staff scanner | http://localhost:3000/staff |
| API and database check | http://localhost:3000/health |

To try the seeded beneficiary, open **Log in → Log in with a code instead** and enter `9175550147` next to **+63**. In this local development setup, the next screen displays the verification code. Its historical sample schedule has expired; create a new distribution through the staff scanner when testing schedules.

The local staff username is `local.staff`. Its generated password is saved privately in `.tmp/team-updated-data/staff-login.txt`. This is an account for the small scanner included in the branch, separate from the main staff website's administrators.

## Files and data

- Edit this updated app in `team-updated/mobile/` and its API in `team-updated/backend/`. The source snapshot and local fixes are now included directly in this repository, so a fresh clone contains the updated app. Its upstream source is `VanzBoi/GarantiyAid` at `9202a27`; the original local checkout metadata is preserved privately in `.tmp/team-updated-git-before-publish-20261205/`.
- Private configuration is in `team-updated/backend/.env` and `team-updated/mobile/.env`. No teammate credentials were copied.
- This launcher's PostgreSQL uses port `51344`, with data under `.tmp/team-updated-data/`. Do not delete that folder if you want to keep local accounts. The previous local and hosted databases are separate.
- The launcher applies migrations only to its dedicated local database. It seeds the sample records and creates the staff login once, then retains your edits on later runs.
- Local fixes are recorded in `integrations/shared-backend/vanz-dec1-local-fixes.patch`: avoid incorrect TypeScript narrowing in the office-link test, and retain leading zeroes when Semaphore returns a code as a JSON number. Provider tests include the leading-zero case without sending any texts.

## Real SMS, face matching, and the main staff system

The downloaded source supports these integrations, but they need private setup:

- **SMSGate:** install and configure the SMSGate Android app, then set `SMS_PROVIDER=smsgate`, `SMSGATE_USERNAME`, `SMSGATE_PASSWORD`, and the gateway URL when using local mode in the updated API's `.env`. Restart the launcher. Its SIM needs signal and an active text plan. Without that setup, this local copy uses development codes and sends no SMS.
- **Face matching:** the browser assets for automatic capture are installed. The Python matcher service must run before enabling `FACE_PROCESSOR_MODE=REMOTE` with its URL, shared secret, and model version. This computer has no configured Python or Docker runtime, so the local API currently uses `SIMULATED`; it does not establish real identity verification. Follow `team-updated/backend/docs/automatic-face.md` for the processor protocol and `team-updated/face-service/Dockerfile` for the provided service.
- **Main staff website:** the latest mobile supports the team's shared backend directly when `EXPO_PUBLIC_API_URL` ends in `/api/v1/mobile`. This browser launcher retains your separate standalone API on port `3000`, with its optional `OFFICE_API_URL`/RSA-key link. The included `/staff` scanner runs locally; the larger staff system is not automatically linked to this demo database. Programs, pickups, account recovery and other shared-only functions depend on the chosen staff API and its enabled features. Never describe this local launcher as proof of the shared integration.
- **Android APK:** the previously installed consultation APK still points at its hosted preview. It will not become this new branch merely by starting the local server. Test this copy in the browser first, then prepare a new development/native build if moving it onto Android.

Verified again on December 3 at `9202a27`: mobile TypeScript and **176 mobile tests passed**; backend TypeScript and **31 unit tests passed**. The browser walkthrough passed API registration/development OTP/password setup, mobile login and the updated Home, and local staff scanner login. The launcher generated Prisma Client and found no pending migrations; the existing local database was retained.

The previous December 1 run also verified 10 standalone backend integration workflows, including the corrected Semaphore case. Those workflows were not rerun during this update; no backend files changed upstream. The shared-backend integration suite, a physical Android device, real SMS, and a real face processor were not tested during this update. Historical shared-backend reports in `team-updated/mobile/docs/` name the versions they tested and should not be presented as fresh results for this local setup.
