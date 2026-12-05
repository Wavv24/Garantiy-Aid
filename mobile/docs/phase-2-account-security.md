# Phase 2 account security implementation

These are the original Phase 2 verification results. For the current shared V5 checkout and local demo, see [team backend setup](team-backend-v5.md).

The beneficiary app now supports email and password alongside phone OTP. New users can add email sign-in after verifying their phone or skip it and continue with phone only. Existing beneficiaries can add it through **Profile → Add email sign-in**. Staff accounts, staff TOTP, and staff eligibility verification retain their existing rules.

The authoritative API is the shared staff backend at `/api/v1/mobile`, based on backend version `42b4552`. It keeps the beneficiary and staff roles in the same PostgreSQL database. The older `backend/` is a standalone demonstration API with its own schema and known authentication gaps. Its migrations must not be applied to the shared database. A separate Phase 1 audit report was not available; the findings summarized in `GARANTIYAID.docx` were checked against both implementations.

## Module status

| Module | Previous state | Verified now | Remaining work |
| --- | --- | --- | --- |
| Register account | Phone registration worked in the shared demo. | The existing registration form verifies the phone first, then offers verified email and a password. PostgreSQL prevents duplicate phone and verified email credentials. Invalid names, future dates, invalid phone/email values, weak passwords and unknown fields are rejected. | Verify real phone and email delivery and repeat on Android. |
| Login account | Phone code only. | Phone code or normalized email and password. Unknown emails and wrong passwords get the same response. Suspended accounts and expired sessions were rejected. A refresh restored a valid session. Account-level throttling limits password attempts across IPs. | Test the deployed backend and Android login. |
| Logout | A successful logout revoked the session. | Repeated server logout is safe. Success removes the device session and associated push registration; private screens redirect to login. If the network fails, the app tells the user to retry. | Repeat on Android using hardware Back. |
| Email or OTP verification | Development phone code; SMS adapter available. | Email codes are accepted only after delivery acceptance and can be used once. Phone and email codes expire after five minutes, have five attempts and require a one-minute wait before a resend. Concurrent verification, expiry, exhausted attempts, and failed provider delivery are tested. | Real inbox and SMS arrival remain unverified. |
| Manage profile | Own-profile edit was already implemented. | Name and address changes persist on reload. Only approved fields can be edited. An authenticated account can load only its own profile. Phone and verified sign-in email are not editable through Profile Update. | Establish a staff-reviewed process for lost-number linking when required. |
| Change password | Placeholder screen. | Current password and a different replacement of at least 15 characters are required. Password confirmation is checked on screen. The password is hashed; saving revokes all beneficiary sessions and push registrations, and invalidates outstanding challenges. | Repeat on Android. |
| Forgot or reset password | Phone recovery requested a login code. | Email setup enables password recovery. The reset request returns the same public response for known and unknown addresses. The code expires after 15 minutes and is single-use. Reset revokes all mobile sessions and allows login with the new password. | Confirm delivery on a configured test sender. |

## Files and database

| File | Purpose |
| --- | --- |
| `mobile/src/screens/password-auth.tsx` | Adds email login and setup, reset and change forms using the existing fields and English/Bisaya UI. |
| `mobile/src/screens/entry.tsx`, `mobile/src/screens/details.tsx`, `mobile/src/screens/main.tsx` | Links the existing signup, login and Profile screens to the new forms, guards private routes, and handles logout feedback. |
| `mobile/src/api.ts`, `mobile/src/state.tsx` | Adds typed auth requests and updates the signed-in profile only for the current account. |
| `mobile/test/shared-password.integration.cjs` | Exercises actual mobile API requests, Express, PostgreSQL, and a mocked Brevo endpoint. |
| `mobile/test/regressions.test.cjs`, `mobile/test/push-notifications.test.cjs` | Updates fixtures for the new routes and private screen guard. |
| `integrations/shared-backend/mobile-password-auth.patch` | Carries the eight shared backend source and migration files described below. Apply after the push patch. |
| `backend/README.md`, `mobile/docs/account-access-checklist.md`, `mobile/docs/shared-backend-integration.md`, `mobile/docs/remaining-work.md`, `mobile/docs/phase-2-account-security.md` | Records backend ownership, application order, module status, and remaining validation. |

Inside the shared backend, `src/modules/mobile/mobilePassword.service.js` implements the email and password flows. `mobile.service.js` shares the locked challenge and session operations. `mobile.schemas.js` enforces strict auth bodies, and `mobile.routes.js` wires them into the existing router with rate limits and private responses. `src/modules/staffNotifications/staffEmail.template.js` and `gmailApi.provider.js` allow the existing providers to send a beneficiary message without a staff portal link. The staff email behavior is unchanged.

`prisma/schema.prisma` and `prisma/migrations/20261117000100_add_beneficiary_email_sign_in/migration.sql` add a unique, verified sign-in email and its password hash, two throttle fields, and an email destination for active challenges. Staff-managed contact email does not grant sign-in or serve as a reset destination. The migration adds fields and a constraint; it does not replace rows or invalidate existing phone credentials. It was tested on isolated PostgreSQL only. Neither the shared local database used for demos nor the hosted preview received this migration.

## Verification

- From `mobile/`: `npm.cmd run typecheck` and `npm.cmd test` passed; 78 tests passed. Expo web and Android exports completed. An Android export checks bundling; the new flow has not been run on a physical Android device.
- From `mobile/`: `npm.cmd run test:shared` passed all five suites with a fresh isolated PostgreSQL instance. These cover account access, profile and staff workflows, biometrics consent, push notifications, and support. An earlier run on another port was rejected by the existing safety guards in the biometrics and support suites; the final run used their required test port.
- From `shared-backend/`: `npm.cmd run prisma:validate`, `npm.cmd run prisma:generate` and `npm.cmd run prisma:migrate:deploy` passed with an isolated database. The full migration chain also applied to a fresh test instance. `npm.cmd test` passed with 422 tests and ten database cases skipped by default. Eight focused SMS, schema, configuration and staff password reset tests also passed with the SMS gateway mocked.
- All eleven backend patches applied to the clean `42b4552` source and reproduced the eight backend files changed here.
- To run the new integration independently, set `MOBILE_PASSWORD_TEST_DATABASE_URL` to an explicitly chosen, migrated, disposable local PostgreSQL instance. Run `node --test test/shared-password.integration.cjs` from `mobile/`. This test overrides the provider with a mock and uses fictional accounts.

| Required flow | Browser and API result using isolated PostgreSQL |
| --- | --- |
| A. Register → verify → sign in → Home | Passed. Phone verification opened email setup; the mocked inbox code enabled password sign-in. A valid session opened Home and survived a reload. |
| B. Sign in → view/edit profile → save → reload | Passed. The saved name persisted after reload. API tests also reject updates to protected fields and verify another account's data is unchanged. |
| C. Change password → sign in with the new password | Passed. Both current and other sessions became invalid, the old password failed, and the new password opened Home. |
| D. Forgot password → email code → reset → sign in | Passed with mocked email. Expired and already used codes were rejected by the API. |
| E. Logout → try a protected route | Passed. A simulated connection failure left sign-out unconfirmed; retry revoked the session. QR, notification details, email setup and profile deep links redirected to login. |

## Provider setup and readiness

Set `EMAIL_PROVIDER_MODE=BREVO_API` with `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` and `BREVO_SENDER_NAME`, or use `GMAIL_API` and the Gmail OAuth sender settings in the shared backend's `.env.example`. Set `PUBLIC_APP_URL` to the applicable HTTPS app URL for production. Configure these on the server only. Local email delivery is currently disabled; email codes and reset tokens are never returned by the API. Phone sign-in still uses the separate [SMS setup](sms-setup.md); the local development code is for test data only.

Test phone and email delivery on a shared, isolated environment before rolling out the updated APK. Existing beneficiaries keep phone OTP. Changes and recovery sign out all of that beneficiary's mobile sessions. The current reset delivery tries the provider after the generic response; if the provider is unavailable, the user can request a fresh code after the wait. The existing browser preview keeps its bearer session in local browser storage; Android uses SecureStore.

Seven of seven account requirements were exercised locally. That is not a production completion score. The Word brief refers to 27 modules, while Table 25 of `LIST-OF-MODULES.pdf` counts 34 across the four roles, including eight beneficiary modules. There is no verified 27-item baseline to score. See the separate [enrollment](beneficiary-enrollment-checklist.md) and [biometrics](biometric-checklist.md) checks for existing evidence. Local Phase 3 work can proceed: mobile already shows assigned schedules and QR passes, supports staff-assisted face enrollment, and displays simulated wallet history. Verify actual face capture, hosted staff-to-mobile integration, and fresh Android sessions before a pilot.
