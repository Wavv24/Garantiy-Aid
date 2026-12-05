# User Account & Access Management checklist

Updated November 17, 2026 after the [Phase 2 account security work](phase-2-account-security.md). The new beneficiary email features were tested on a separate local database with a mocked mail provider. The hosted Android preview still uses its separate test backend.

| # | Module requirement | Beneficiary Android app | Staff website |
| --- | --- | --- | --- |
| 1 | Register Account | **Tested locally.** Enter personal details and verify the phone, then optionally verify email and set a password. | Staff do not self-register. A System Administrator creates staff accounts. |
| 2 | Login Account | **Tested locally.** Use a phone code or a verified email and password. | **Works locally.** System Administrator, DSWD Staff, and Barangay Facilitator use their staff credentials and an authenticator code. |
| 3 | Logout | **Tested locally.** The server revokes the session and the app returns to login. | **Works locally.** The signed-out session no longer grants access. |
| 4 | Email / OTP Verification | **Tested with simulated delivery.** Configure providers before accepting real email or phone verification traffic. | Staff authenticate with an authenticator app for item 11. |
| 5 | Manage Profile | **Works.** A beneficiary can update their own name, address, and barangay. | **Works locally.** Staff can update permitted fields in My account & security. |
| 6 | Change Password | **Tested locally.** Enter the current password; changing it signs out all mobile sessions. | **Works locally.** Staff enter their current password and a fresh authenticator code. |
| 7 | Forgot / Reset Password | **Tested with simulated delivery.** Use the email reset code for an email-enabled account. Phone recovery still uses the registered phone; lost-number linking is separate. | **Implemented.** Reset token expiry, single use, and session revocation are tested. Real reset email arrival must be verified on the staff deployment. |
| 8 | Role-Based Access Control | **Works.** Beneficiary sessions can access their own records and cannot use staff endpoints. | **Works locally.** The server checks staff roles; a non-admin cannot manage staff accounts. |
| 9 | Manage User Accounts | Administrative action. | **Works locally.** A System Administrator can create, list, and edit DSWD Staff and Barangay Facilitator accounts. |
| 10 | Activate / Deactivate Account | Administrative action in this checklist. | **Works locally.** A System Administrator can deactivate and reactivate staff accounts. Deactivation revokes their sessions. |
| 11 | Two-Factor Authentication (TOTP) | **Staff only.** Beneficiaries sign in with email and password or a phone code. | **Works locally.** Staff enroll an authenticator and use fresh codes after entering their password. |

Verification: 78 mobile regressions, 28 staff backend account/security tests, nine staff frontend contract tests, and five mobile SMS tests passed. The mobile client integration and a separate staff HTTP walkthrough passed against isolated PostgreSQL. The SMS tests use a simulated gateway response; the staff walkthrough did not send email.

For the capstone demo, create a fictional beneficiary, verify the displayed demo code, edit the profile, sign out, and sign back in. On the staff system, use a test administrator and a disposable staff account to demonstrate creation, password and authenticator setup, and deactivation. When the hosted staff website and Android preview use the same test backend, confirm the Android registration appears in **Beneficiary records**. Follow the [SMS setup guide](sms-setup.md) for real phone verification.
