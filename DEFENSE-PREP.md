# GarantiyAid: Ronan's mobile defense practice

Prepared December 3, 2026, for the December 4 defense. This guide describes the downloaded code and separates local verification from reports included by the team. Your manuscript remains the source for the approved title, research method, respondents, evaluation results, and final scope; none of those results are invented here.

## 1. Your opening: about 40 seconds

> Good day, panel members. I am Ronan, responsible for the beneficiary mobile application of GarantiyAid. Our project supports the management and claiming of government assistance. On the mobile side, beneficiaries can manage their account, submit information and documents, follow their application and claiming status, and present their claim QR when scheduled. The staff system handles review, approval, scheduling, and release recording. My part connects the beneficiary screens to those saved records and presents the next action clearly. I will demonstrate the mobile flow and explain its integration, testing, and current limitations.

Practice this in your own words. Describe only work you personally did or can explain. Say "we" for team work and identify which integration or backend components your teammate owns.

## 2. Learn the flow before memorizing answers

**Create account → verify access → link to a beneficiary record and complete identity review → apply to a program and submit documents → staff decide eligibility → receive an assigned schedule → present the required identity evidence → staff verify → facilitator records handover → beneficiary sees status/history/receipt.**

These are different decisions:

- **Account verification:** checks access to the phone number/account. It does not establish program eligibility.
- **Account linking and identity review:** connects the mobile account to the correct beneficiary record. Sending an ID and selfie is not automatically approval.
- **Program approval:** staff review eligibility and required documents for that particular program.
- **Claim verification:** staff check the credential or identity evidence required by that event.
- **Release:** staff separately record the actual handover. A verified QR alone does not mean assistance was received.

Face enrollment and an identity review are also separate concepts: the face profile supports later matching; the office's identity decision follows its review workflow. Explain the policy and status shown by the connected backend. Features can differ between backend versions.

## 3. Know which system you are demonstrating

Latest downloaded source: `team-updated/`, branch `sms-gate-and-real-face`, commit `9202a27`. The previous checkout was `4e98fb7`; 29 commits were added and the four existing local backend fixes were preserved.

| Setup | What it proves | Important boundary |
| --- | --- | --- |
| `run-updated.cmd`: mobile `localhost:8765`, standalone API `localhost:3000`, small staff scanner `/staff` | The updated mobile can run with this branch's separate local API and demo database | This does not automatically connect the full staff website or enable every shared-only feature. Local codes send no SMS; local face processing is simulated. |
| Mobile configured with the team's API ending in `/api/v1/mobile` | The shared mobile/staff flow, when the matching backend and test accounts are available | Confirm the exact server, features, and account with your teammate before the defense. A folder update does not deploy that server. |
| Previously installed APK or hosted browser preview | Whatever source/API was included in that build or published update | Downloading Git changes does not update the installed APK or hosted site. Check its version and connection. |

Do not switch API addresses during the demonstration. Prepare your accounts in the database that your chosen app actually uses.

## 4. A five-minute mobile demonstration

Use synthetic people and documents. Prepare two accounts ahead of time: one awaiting review, and one approved with a current, unclaimed schedule. A new registration cannot demonstrate all approved states immediately.

1. **Welcome and login, 30 seconds.** Explain account creation versus signing in. Use the prepared account; avoid spending the demonstration waiting for SMS. If showing a development code, explicitly call it a development code.
2. **Account status, 40 seconds.** Show whether the account is linked, under review, or needs correction. Explain the next action. Do not call a pending account verified.
3. **Programs and documents, 50 seconds.** Show a program's saved application status and required documents. Explain that eligibility and approval belong to staff. This step requires the matching shared backend.
4. **Assistance and claim QR, 60 seconds.** Show the date, time, venue, queue number, and required verification method. Open the QR only for the scheduled test beneficiary.
5. **Staff/mobile handoff, 70 seconds.** Your teammate scans and confirms on the staff website. Show the changed mobile status. Explain that release recording is a separate step, then demonstrate it if it is within your allotted time. Reusing the QR should be refused by the server; use a prepared second credential if the live demonstration already consumed the first.
6. **History, notifications, logout, 50 seconds.** Show the saved result or receipt, open a relevant notice, and log out. Label simulated wallet transactions as simulated.

If a step is unavailable in the selected local setup, describe that boundary and show clearly labelled screenshots or a recording from the matching shared setup. Do not present a recording as live or use a simulated result as evidence of real face processing, SMS delivery, cash, or goods movement.

Before starting: check the event's current Philippine date and time window. An old schedule can produce an expired QR. Never change the computer clock to make a pass valid.

## 5. Likely panel questions and short answers

**What problem does your mobile part address?**

> It gives beneficiaries a way to submit and track their information, see their assigned claiming details, and follow staff decisions from their phone. Our goal is clearer communication and a traceable claiming process. Any measured improvement must come from our actual evaluation.

**What did you personally contribute?**

> I worked on the beneficiary mobile screens, forms, navigation, API integration, and testing of the mobile flows. The staff website and its administrative decisions are my teammates' responsibilities. [Replace this with the parts you actually implemented and can demonstrate.]

**Why React Native and Expo?**

> They let us build the mobile interface using React and TypeScript and use device features such as the camera and notifications. We chose them for our team's skills and development workflow. Android is our demonstrated target; we should not claim tested iOS support without testing it.

**How does mobile connect to the staff system?**

> The app sends authenticated HTTPS requests to the configured API. The backend validates the request and reads or changes PostgreSQL records through Prisma. In the shared setup, staff and mobile use that backend's records. The mobile app does not connect directly to PostgreSQL. Live updates can notify the app to fetch changed records again; refresh remains a fallback.

The local browser uses HTTP on this computer for development. Do not describe that as an HTTPS deployment. The repository includes both standalone and shared API support; name the one you are showing.

**Can anyone register and immediately receive assistance?**

> No. Registration creates access to the app. Staff still need to link/review the beneficiary and approve the program enrollment. The server checks these requirements before a claim can proceed.

**How do you protect accounts?**

> Authentication and permissions are enforced by the backend. The native app keeps its session token in SecureStore and clears its session when signing out. The latest app also warns after one minute of inactivity and signs out after two, with holds for uploads and active claim screens. We test expired sessions and unauthorized cases, and do not claim this makes the system immune to attacks.

Browser session storage differs from native SecureStore. Avoid saying every file or cached record is encrypted. Password hashing is a backend responsibility; do not guess its algorithm for a server you have not inspected.

**Why can the QR not be claimed twice?**

> The QR is a credential checked by the backend, tied to the correct beneficiary and claiming context, with expiration and a used state. The server rejects reuse. A QR image by itself is not proof of eligibility or a completed handover.

**Is your AI making the eligibility decision?**

> No. Face matching can support identity verification, and the chatbot can provide guidance. Staff review eligibility and approve or reject applications according to the program rules. We should not claim the AI has government decision authority.

**How accurate is face verification?**

> I can explain the capture, consent, server matching, and staff-review flow. I will report only accuracy and false-match results that our team actually measured using the stated method. The local simulated processor is for workflow testing and cannot establish real recognition accuracy.

The bundled standalone service and the team's shared processor are different implementations. Confirm the active processor with your teammate before naming a model. Do not assume InsightFace, DeepFace/ArcFace, and the local SFace adapter are interchangeable.

**Does the wallet transfer real money or GCash?**

> The prototype ledger and simulated payouts demonstrate the transaction workflow. They do not move real funds. Physical cash or goods receipt is recorded by authorized staff through the appropriate handover workflow.

**What happens if the internet fails?**

> The app can retain its last confirmed records for that session and explain that they could not be refreshed. A new install may have no saved records. Server actions such as approval, new authentication, and claim verification still require a connection. It is not a fully offline system.

**What did you test?**

> We have automated checks for mobile state and validation behavior and backend checks for authentication-related helpers, provider handling, and other server logic. Integration tests exercise routes and the database; manual tests check user and device behavior. These are different kinds of evidence. I will show the results for the exact version tested rather than claiming every automated test was a physical-phone test.

Current-run results are recorded in `RUN-UPDATED.md`. Earlier reports in `team-updated/mobile/docs/` describe tests on named shared backend versions; they are team reports, not a fresh test of your current local deployment.

**What are the limitations?**

> The demonstrated features depend on the configured backend, SMS service, face processor, and internet connection. Some additions are proposals awaiting teammate integration. Real payment movement is outside the simulated wallet. We distinguish completed workflows, configuration still needed, and features not yet validated on the target device.

**What would you improve next?**

> We would prioritize the gaps in our approved module checklist, complete the remaining shared-backend integrations, expand real-device and network testing, and evaluate face and usability performance using the approved research method.

## 6. If a question or demo step goes wrong

Use **answer → implementation → evidence → boundary**. Give two or three clear sentences, then allow follow-up questions.

- If you do not know: "That part is handled in our backend. I can explain the mobile request and response, and my teammate can explain the server implementation."
- If it fails: "This request did not complete. I will check the connection and saved status before retrying." Use your prepared backup. Repeated OTP requests can trigger rate limits; repeated staff submissions can affect records.
- If the panel finds a real gap: "That is a current limitation. We have implemented X; Y still needs Z." Do not argue that a feature is complete just because a button exists.
- If asked for a completion percentage: show the approved checklist, what counts as complete, and the numerator/denominator. Do not invent a percentage or count proposed patches as deployed features.

## 7. Tonight and tomorrow

1. Agree on who presents each section and which server, app build, test accounts, and network you will use.
2. Rehearse the same five-minute path once with your teammate. Check current schedules, unused QR passes, permissions, and the receipt/history result.
3. Keep screenshots or a short recording, your slides/manuscript, and the checklist available locally. Charge the laptop and phone and bring the cable and a tested internet backup.
4. Avoid untested deployments or native rebuilds immediately before presenting. Freeze a version that you have rehearsed.
5. Before speaking, take two slow breaths, place your feet on the floor, and say your first sentence slowly. Pause after a question. Asking the panel to repeat or clarify is acceptable.

Practice aloud: **What is GarantiyAid? What did I implement? How does mobile reach the database? Why is QR verification different from release? What is still limited?** If you can explain those five clearly and demonstrate one complete beneficiary journey, you have a useful foundation for your part of the defense.

## 8. Your Barangay Staff presentation

Checked December 3 against Bryllando's latest fetched source: frontend `9d7789a` and backend `cb4ba67`. This was a source inspection; their working checkouts were not merged or changed, and these latest staff flows were not run as a fresh end-to-end test here.

The system's role name is **Barangay Facilitator**, with internal role `BARANGAY_FACILITATOR`. Explain it as the barangay's operational role serving its assigned area.

### A short introduction you can say

> For the staff website, I will demonstrate the Barangay Facilitator role. This role assists beneficiaries within the assigned barangay: maintaining their records, submitting documents and enrollments for review, managing permitted schedules, verifying claims, and recording the physical handover with supporting evidence. Approval of enrollments belongs to Admin or DSWD, while the facilitator handles the barangay's operational steps.

### Explain each part by its purpose

| Screen or task | What to say | Permission boundary |
| --- | --- | --- |
| Beneficiaries | "We register, search, and update beneficiary information for our assigned barangay." | The backend restricts the barangay scope. Facilitators cannot change a beneficiary's barangay or lifecycle status. |
| Documents | "We upload supporting documents and replace returned documents so the reviewer has the required evidence." | Admin/DSWD perform document review; uploading does not accept the document. |
| Enrollments | "We submit the person to an assistance program, follow the review status, and resubmit after corrections." | Admin/DSWD approve or reject. Submission creates a review case. |
| Biometric records | "With consent and the configured processor, we capture/enroll a face profile and perform permitted identity checks." | Initial staff-side enrollment belongs to the facilitator. Duplicate-profile decisions belong to Admin/DSWD. Do not claim the local simulated processor proves identity. |
| AI distribution scheduler; Queue & schedules | "We review and manage allowed appointments within the event's area and capacity." | Admin creates/manages the distribution event. Scheduling is distinct from creating the event. AI suggestions require validation and staff confirmation. |
| Claim verification | "We check the person's assigned event and required identity evidence before confirming the claim verification." | Follow the event's configured method: QR, face, a required combination, or an explicitly permitted manual path. Staff cannot simply ignore a failed required check. |
| Releases & receipts | "After the required checks, we record the handover, evidence reference, and quantity when applicable, then issue/view the receipt." | Physical release belongs to the assigned facilitator. For physical cash, required DSWD credit authorization comes before handover. |
| Burial referrals | "We prepare and track the applicant's referral and supporting information." | A referral is not a promise that assistance has been approved or paid. Present this only if included in your allotted demonstration. |

### A practical staff demo order

1. Sign in using the prepared **Barangay Facilitator** account. Complete its authenticator step when prompted. Point out the assigned barangay.
2. Open **Beneficiary services → Beneficiaries**, search the prepared test person, and show the record and documents. Explain barangay scoping.
3. Open **Enrollments** and show the submitted/pending case. Let the teammate presenting Admin/DSWD demonstrate the decision, or use a separately prepared approved case.
4. Open **Queue & schedules** and choose the prepared, current event. Explain the beneficiary's slot and queue number. Demonstrate scheduling only if you rehearsed it.
5. Open **Claim verification** and select the correct event and allowed verification tool. Show the matching mobile QR, preview the person, and confirm only after the check. The status becomes verified; handover is still pending.
6. Open **Releases & receipts**. For the prepared test handover, enter the required evidence reference and goods quantity where applicable, confirm the handover, and show the saved result or receipt. State clearly if this is a simulated handover.
7. Return to the beneficiary app and show the saved result/notice from the same shared system. A separate local mobile database cannot demonstrate this shared update.

### Four panel answers to rehearse

**Why can Barangay Staff not approve their own enrollment?**

> The system separates submission from approval. Barangay Staff prepare the records and documents; Admin or DSWD review eligibility and make the final enrollment decision.

**Can you view people from another barangay by changing the URL?**

> The server checks the authenticated staff member's assigned barangay. The restriction is enforced in the backend, not only by hiding a menu item.

**Why are there both Verify and Handover actions?**

> Verification records that the required identity or credential checks passed. Handover records that the person actually received the assistance and identifies the release evidence and staff member. Keeping these separate avoids treating a scanned QR as proof of delivery.

**Does Barangay Staff authorize the cash credit?**

> DSWD handles the credit authorization in this role policy. The assigned facilitator records the permitted physical handover after the prerequisites are complete.

For the scheduling AI: the latest backend requests an AI draft, validates its assignments against capacity and service-area constraints, and requires confirmation before saving. Explain that controlled workflow rather than claiming autonomous approval or a measured reduction in waiting time without evaluation evidence.

### Source references

- [Frontend role menus](https://github.com/Bryllando/garantiyaid-frontend/blob/9d7789a/src/auth/staffAuth.js)
- [Beneficiary access and editing scope](https://github.com/Bryllando/garantiyaid-backend/blob/cb4ba67/src/modules/beneficiaries/beneficiary.policy.js)
- [Document upload versus review](https://github.com/Bryllando/garantiyaid-backend/blob/cb4ba67/src/modules/documents/beneficiaryDocument.policy.js)
- [Enrollment submission versus approval](https://github.com/Bryllando/garantiyaid-backend/blob/cb4ba67/src/modules/enrollments/enrollment.policy.js)
- [Face enrollment and verification roles](https://github.com/Bryllando/garantiyaid-backend/blob/cb4ba67/src/modules/biometrics/biometric.policy.js)
- [Scheduling, verification, release, and wallet roles](https://github.com/Bryllando/garantiyaid-backend/blob/cb4ba67/src/modules/distributions/distribution.policy.js)
- [AI scheduling validation](https://github.com/Bryllando/garantiyaid-backend/blob/cb4ba67/src/modules/distributions/distributionScheduleAi.service.js)
