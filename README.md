<p align="center">
  <img src="mobile/assets/icon.png" alt="GarantiyAid logo" width="120" height="120" />
</p>

<h1 align="center">GarantiyAid</h1>

<p align="center">A capstone prototype for government assistance scheduling and claims.</p>

Beneficiaries use the mobile app to manage account access, submit documents and program applications, check enrollment and schedules, show a QR claim pass, and view assistance records. Staff use the shared web system to review enrollments, publish schedules, verify claims, and record releases.

The latest downloaded app source is in **[`team-updated/mobile/`](team-updated/mobile)**, with its standalone API in [`team-updated/backend/`](team-updated/backend). It includes the December 3 upstream snapshot `9202a27` from `VanzBoi/GarantiyAid`, branch `sms-gate-and-real-face`, plus the preserved local backend fixes. The root `mobile/` and `backend/` folders retain the earlier implementation.

Run the updated local browser demo from the repository root with `.\run-updated.cmd`. First setup installs dependencies and prepares a separate local database. See [the setup guide](RUN-UPDATED.md) for prerequisites, private configuration, and the distinction between the local scanner and the full staff website.

## What we tested

- A staff-published schedule sent a push notification to a physical Android phone. Tapping the alert opened the matching notification details.
- Signing out removed the phone's alert registration. Signing in again with the same account restored it.
- The staff website verified a test QR claim, rejected a duplicate attempt, and recorded a simulated physical release and receipt.

The local prototype uses development OTP codes and simulated face matching. The Wallet shows assistance records and simulated credits.

## Run locally

| Guide | Use it for |
| --- | --- |
| [Updated app and API](RUN-UPDATED.md) | Start the included `team-updated/` source with one command. |
| [Mobile app](mobile/README.md) | Run the React Native and Expo app in a browser or on Android. |
| [Shared team API](mobile/docs/team-backend-v5.md) | Connect the mobile app and staff website to the same backend and database. |
| [Standalone API](backend/README.md) | Run the older separate demo with its own sample data. |
| [Android phone alerts](mobile/docs/push-notifications.md) | Set up the development build and test staff-triggered alerts. |

See the [verification notes](mobile/docs/verification.md) and [remaining work](mobile/docs/remaining-work.md) for current test results and deployment status. The [PDF progress guide](output/pdf/GarantiyAid-Mobile-Update-and-Completed-Tasks.pdf) is an earlier project snapshot.

The December 3 update passed 176 mobile tests, 31 standalone backend unit tests, both TypeScript checks, and a browser login walkthrough. These are local results; SMS delivery, real face processing, and shared staff integration require their own configuration and validation. [Defense notes](DEFENSE-PREP.md) describe the roles and demonstration flow. [Portfolio cover](output/portfolio/garantiyaid-web-mobile-cover.png) uses generated device mockups and labelled demo data.
