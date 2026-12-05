# Hosted staff website and Android preview

Both apps use one HTTPS host and the same PostgreSQL database. The package uses the staff frontend at `546aecd`, the backend at `ef3c4a7`, and the [mobile integration patch](../../integrations/shared-backend/mobile-v5.patch).

| Part | Target on the existing Railway test project |
| --- | --- |
| Staff sign-in | `https://preview-api-production-b62a9ac6.up.railway.app/login` |
| Beneficiary browser demo | `https://preview-api-production-b62a9ac6.up.railway.app/beneficiary` |
| Staff API | `https://preview-api-production-b62a9ac6.up.railway.app/api/v1` |
| Beneficiary API | `https://preview-api-production-b62a9ac6.up.railway.app/api/v1/mobile` |

## Consultation walkthrough

1. In the hosted staff site, sign in as `consultation.admin` with the temporary password in the private local file `.tmp/consultation-host-private/staff-sign-in.txt`. Set a new password and enroll your authenticator before the consultation.
2. Open the beneficiary browser demo on your phone, or [check the status of the Android build](https://expo.dev/accounts/ronan24/projects/garantiyaid-mobile/builds/9b773822-ef3f-4f85-817b-eed94c6b6980). When Expo shows it finished, use that page to install the APK.
3. Register a fictional beneficiary with a unique test name. Pick a Cebu City barangay. In the field next to **+63**, enter `900000` followed by four digits. Tap **Show test code**, then enter the code shown on the next screen. No SMS is sent. Choose **Continue with phone only** while email delivery is disabled.
4. As staff, find that beneficiary in **Beneficiaries → Beneficiary records**. Edit the name in the beneficiary app and refresh the staff record to show the update. If showing enrollment and claiming, review the enrollment, assign a schedule, then refresh on the beneficiary side to show the QR pass and claim status.

Suggested description: “The beneficiary mobile app and the staff website use one hosted database. We can demonstrate account registration, profile updates, and staff access to the same record. The consultation preview uses fictional beneficiaries and test codes.”

For your checklist, mark a feature as demonstrated once it works in the consultation setup. The browser demo does not test Android installation or push delivery. Use the advisor’s module list for any percentage.

## Redeploy the preview

The teammate’s Vercel website is a separate deployment. You do not need to change it to run this test.

1. Before deploying, confirm the Railway service is `preview-api` in **GarantiyAid Remote Preview** and the attached database contains test data only. Take a backup before applying the migrations. Keep the existing database, upload volume, and signing and encryption keys. Do not put secrets in the deployment package or in any `EXPO_PUBLIC_` variable.
2. Extract `GarantiyAid-Hosted-Team-Preview.zip`. Deploy that directory as the root of `preview-api` using the included Dockerfile. Keep `ENFORCE_HTTPS=true`, `TRUST_PROXY_HOPS=1`, and `DEV_QUICK_LOGIN_ENABLED=false`. Railway supplies `RAILWAY_PUBLIC_DOMAIN`; for a custom domain, set `GARANTIYAID_PREVIEW_ORIGIN` and rebuild the staff frontend with `VITE_API_URL` set to the same HTTPS origin plus `/api/v1`. Startup applies pending Prisma migrations. It does not reset the database.
3. Open `/api/v1/health/ready`, then `/login`. Sign in with a test staff account. If the test database has no administrator, set the `INITIAL_ADMIN_*` variables privately on the server and run `npm run prisma:seed` there once. Remove the bootstrap password from the service after setup. Complete authenticator setup at first sign-in. An administrator must give individual staff members their own accounts.
4. In Expo's `preview` environment, set `EXPO_PUBLIC_API_URL` to the beneficiary API from the table. Run `npm ci` and `npx eas-cli@latest build --platform android --profile preview` in `mobile/` or a clean copy with its own dependency installation. A `node_modules` junction pointing outside the build folder can cause Expo's local and cloud fingerprints to disagree. Share the finished internal APK install link. The phone only needs internet access.
5. Follow the consultation walkthrough on Android. Use `EXPO_PUBLIC_PREVIEW_TEST_PHONE=1` for browser exports against the consultation API, as the Android preview build profile does. Rebuild without the flag if switching the API to real SMS.

The preview uses visible codes for fictional phone numbers. Existing test accounts outside that range cannot sign in by phone code after the upgrade. Use synthetic names, addresses, and documents. Real phone verification needs the mobile SMS provider; email verification and password reset need transactional email. Real face matches need the team's biometric processor. Scheduled SMS jobs and realtime relay need an accessible Redis service and the notification worker. Expo push also needs the Android Firebase credentials, an opted-in device, and an end-to-end check after deployment.
