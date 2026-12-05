const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomInt, randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');

const testDatabase = process.env.MOBILE_PASSWORD_TEST_DATABASE_URL;

test('shared beneficiary email and phone sign-in: activation, profile, change, reset, and access revocation', { skip: !testDatabase }, async (t) => {
  const dbUrl = new URL(testDatabase);
  assert.equal(dbUrl.protocol, 'postgresql:');
  assert.ok(['localhost', '127.0.0.1'].includes(dbUrl.hostname), 'Use a disposable local test database.');
  const shared = resolve(process.env.GARANTIYAID_SHARED_BACKEND_DIR || resolve(__dirname, '../../shared-backend'));
  require(resolve(shared, 'node_modules/dotenv')).config({ path: resolve(shared, '.env'), quiet: true });
  Object.assign(process.env, {
    DATABASE_URL: testDatabase, NODE_ENV: 'test', MOBILE_AUTH_MODE: 'DEVELOPMENT',
    MOBILE_AUTH_SECRET: 'disposable-synthetic-beneficiary-auth-test-secret',
    EMAIL_PROVIDER_MODE: 'BREVO_API', BREVO_API_KEY: 'synthetic-test-key',
    BREVO_SENDER_EMAIL: 'tests@example.invalid', BREVO_SENDER_NAME: 'GarantiyAid Test',
    AUTH_RATE_LIMIT_PER_15_MINUTES: '100', PASSWORD_RESET_RATE_LIMIT_PER_15_MINUTES: '50',
    API_RATE_LIMIT_PER_15_MINUTES: '1000',
  });
  const realFetch = global.fetch;
  const outbox = [];
  let failDelivery = false;
  global.fetch = async (url, init) => {
    if (url !== 'https://api.brevo.com/v3/smtp/email') throw new Error('Unexpected outbound request');
    const message = JSON.parse(init.body);
    outbox.push(message);
    return failDelivery ? new Response('{}', { status: 503 }) : Response.json({ messageId: 'synthetic-provider-acceptance' });
  };
  t.after(() => { global.fetch = realFetch; });

  const load = name => import(pathToFileURL(resolve(shared, name)).href);
  const [{ default: app }, { default: prisma }] = await Promise.all([load('src/app.js'), load('src/lib/prisma.js')]);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api/v1/mobile`;
  const api = {};
  runInNewContext(ts.transpileModule(readFileSync(resolve(__dirname, '../src/api.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText, {
    exports: api, require: () => ({ Platform: { OS: 'web' } }), fetch: realFetch,
    AbortController, setTimeout, clearTimeout, FormData, process: { env: { EXPO_PUBLIC_API_URL: base } },
  });
  const call = async (path, body, token, method = 'POST') => {
    const res = await realFetch(base + path, {
      method, body: body ? JSON.stringify(body) : undefined,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
    return { status: res.status, headers: res.headers, body: res.status !== 204 ? await res.json() : null };
  };
  const status = (code, expected) => error => error.code === code && (!expected || error.status === expected);
  const barangayId = randomUUID();
  const people = [];
  t.after(async () => {
    await new Promise(done => server.close(done));
    await prisma.auditLog.deleteMany({ where: { recordId: { in: people } } });
    await prisma.beneficiary.deleteMany({ where: { barangayId } });
    await prisma.barangay.deleteMany({ where: { barangayId } });
    await prisma.$disconnect();
  });
  await prisma.barangay.create({ data: { barangayId, barangayCode: barangayId.slice(0, 20), barangayName: 'Synthetic password tests', city: 'Test', province: 'Test' } });
  const phone = () => `+639${randomInt(100_000_000, 1_000_000_000)}`;
  const data = { firstName: 'Synthetic', lastName: 'EmailTester', middleName: '', birthDate: '1999-03-02',
    sex: 'female', address: '123 Sample Street', barangayId, contactNumber: phone() };
  const email = `${randomUUID()}@example.invalid`;
  const oldPassword = 'test-only long passphrase one';
  const newPassword = 'test-only long passphrase two';
  const resetPassword = 'test-only long passphrase three';
  const emailLogin = (address = email, password = oldPassword) => api.loginWithEmail(address, password);

  for (const input of [{ birthDate: '2999-01-01' }, { firstName: '123' }, { contactNumber: 'garbage9171234567' }, { status: 'ACTIVE' }]) {
    await assert.rejects(api.registerBeneficiary({ ...data, ...input }), status('VALIDATION_ERROR', 400));
  }
  const signup = await api.registerBeneficiary(data);
  people.push(signup.beneficiary.id);
  assert.ok(!signup.beneficiary.signInEmail && !signup.beneficiary.phoneVerified);
  await assert.rejects(api.registerBeneficiary(data), status('PHONE_ALREADY_REGISTERED', 409));
  const owner = await prisma.beneficiaryMobileAccount.findUniqueOrThrow({ where: { beneficiaryId: signup.beneficiary.id } });
  assert.equal((await call('/auth/email/request', { email })).status, 401);
  const otpRace = await Promise.allSettled([1, 2].map(() => api.verifyOtp(data.contactNumber, 'register', signup.developmentOtp)));
  assert.equal(otpRace.filter(item => item.status === 'fulfilled').length, 1);
  const registrationToken = otpRace.find(item => item.status === 'fulfilled').value.accessToken;
  await assert.rejects(emailLogin(), status('INVALID_CREDENTIALS', 401));

  const moveChallenge = (accountId, purpose, fields) => prisma.beneficiaryMobileOtp.updateMany({ where: { accountId, purpose, consumedAt: null }, data: fields });
  const cooldown = (accountId, purpose) => prisma.beneficiaryMobileOtp.updateMany({
    where: { accountId, purpose }, data: { createdAt: new Date(Date.now() - 65_000) },
  });
  const codeFrom = purpose => {
    const pattern = purpose === 'email' ? />(\d{6})<\/p>/ : />([A-Za-z0-9_-]{43})<\/p>/;
    const captured = outbox.at(-1).htmlContent.match(pattern)?.[1];
    assert.ok(captured, 'Provider received a code');
    return captured;
  };
  await assert.rejects(api.sendEmailVerification(registrationToken, 'bad.email'), status('VALIDATION_ERROR', 400));
  failDelivery = true;
  await assert.rejects(api.sendEmailVerification(registrationToken, email), status('OTP_DELIVERY_FAILED', 503));
  await assert.rejects(api.verifySignInEmail(registrationToken, email, codeFrom('email'), oldPassword), status('OTP_EXPIRED', 400));
  failDelivery = false;
  await assert.rejects(api.sendEmailVerification(registrationToken, email), status('OTP_TOO_SOON', 429));
  await cooldown(owner.accountId, 'email');
  const sent = await call('/auth/email/request', { email: email.toUpperCase() }, registrationToken);
  assert.equal(sent.status, 202);
  assert.match(sent.headers.get('cache-control'), /no-store/);
  assert.deepEqual(Object.keys(sent.body.data), ['expiresInSeconds']);
  const firstCode = codeFrom('email');
  const wrongCode = firstCode === '123456' ? '654321' : '123456';
  await assert.rejects(api.verifySignInEmail(registrationToken, email, firstCode, 'short'), status('VALIDATION_ERROR', 400));
  for (let attempt = 0; attempt < 5; attempt++) {
    await assert.rejects(api.verifySignInEmail(registrationToken, email, wrongCode, oldPassword), status('OTP_INCORRECT', 400));
  }
  await assert.rejects(api.verifySignInEmail(registrationToken, email, firstCode, oldPassword), status('OTP_ATTEMPTS_EXCEEDED', 429));
  await cooldown(owner.accountId, 'email');
  await api.sendEmailVerification(registrationToken, email);
  await moveChallenge(owner.accountId, 'email', { expiresAt: new Date(Date.now() - 1000) });
  await assert.rejects(api.verifySignInEmail(registrationToken, email, codeFrom('email'), oldPassword), status('OTP_EXPIRED', 400));
  await cooldown(owner.accountId, 'email');
  await api.sendEmailVerification(registrationToken, email);
  const code = codeFrom('email');
  assert.ok(!JSON.stringify(sent.body).includes(code));
  const race = await Promise.allSettled([1, 2].map(() => api.verifySignInEmail(registrationToken, email, code, oldPassword)));
  assert.equal(race.filter(item => item.status === 'fulfilled').length, 1);
  assert.equal((await api.getCurrentBeneficiary(registrationToken)).signInEmail, email);
  const account = await prisma.beneficiaryMobileAccount.findUniqueOrThrow({ where: { accountId: owner.accountId } });
  assert.match(account.signInPasswordHash, /^\$2[ab]\$12\$/);
  assert.equal(account.signInEmail, email);
  assert.ok(!JSON.stringify(race).includes(account.signInPasswordHash));

  const second = await api.registerBeneficiary({ ...data, contactNumber: phone(), lastName: 'AnotherTester' });
  people.push(second.beneficiary.id);
  const secondPhone = await api.verifyOtp(second.beneficiary.contactNumber, 'register', second.developmentOtp);
  await api.sendEmailVerification(secondPhone.accessToken, email);
  await assert.rejects(api.verifySignInEmail(secondPhone.accessToken, email, codeFrom('email'), oldPassword), status('EMAIL_ALREADY_REGISTERED', 409));
  assert.equal((await api.getCurrentBeneficiary(secondPhone.accessToken)).signInEmail, null);

  const wrong = await call('/auth/password/login', { email, password: newPassword });
  const missing = await call('/auth/password/login', { email: 'unregistered@example.invalid', password: newPassword });
  assert.equal(wrong.body.error.code, missing.body.error.code);
  assert.equal(wrong.body.error.message, missing.body.error.message);
  const session = await emailLogin(email.toUpperCase());
  assert.equal((await api.getCurrentBeneficiary(session.accessToken)).id, signup.beneficiary.id);
  await assert.rejects(api.updateProfile(session.accessToken, { status: 'SUSPENDED' }), status('VALIDATION_ERROR', 400));
  const updatedProfile = await api.updateProfile(session.accessToken, { address: '456 Updated Synthetic Street' });
  assert.equal((await api.getCurrentBeneficiary(session.accessToken)).address, updatedProfile.address);
  const otherProfile = await api.getCurrentBeneficiary(secondPhone.accessToken);
  assert.notEqual(otherProfile.address, updatedProfile.address);
  assert.equal((await call('/beneficiaries/me', null, undefined, 'GET')).status, 401);

  await assert.rejects(api.changePassword(session.accessToken, newPassword, resetPassword), status('INCORRECT_CURRENT_PASSWORD', 400));
  await assert.rejects(api.changePassword(session.accessToken, oldPassword, 'short'), status('VALIDATION_ERROR', 400));
  await assert.rejects(api.changePassword(session.accessToken, oldPassword, oldPassword), status('PASSWORD_REUSED', 422));
  await api.changePassword(session.accessToken, oldPassword, newPassword);
  for (const token of [session.accessToken, registrationToken]) {
    await assert.rejects(api.getCurrentBeneficiary(token), status('SESSION_EXPIRED', 401));
  }
  await assert.rejects(emailLogin(), status('INVALID_CREDENTIALS', 401));
  const changed = await emailLogin(email, newPassword);

  const requestReset = async () => {
    await api.requestPasswordReset(email);
    for (let i = 0; i < 200; i++) {
      const pending = await prisma.beneficiaryMobileOtp.findFirst({ where: {
        accountId: owner.accountId, purpose: 'reset', consumedAt: null,
        deliveryAcceptedAt: { not: null }, expiresAt: { gt: new Date() },
      } });
      if (pending) return codeFrom('reset');
      await new Promise(done => setTimeout(done, 25));
    }
    assert.fail('The mocked provider did not complete reset delivery.');
  };
  const unknownReset = await call('/auth/password/reset/request', { email: 'unknown@example.invalid' });
  assert.equal(unknownReset.status, 202);
  assert.deepEqual(unknownReset.body, { success: true });
  const expiredReset = await requestReset();
  await moveChallenge(owner.accountId, 'reset', { expiresAt: new Date(Date.now() - 1000) });
  await assert.rejects(api.resetPassword(email, expiredReset, resetPassword), status('INVALID_RESET_CODE', 400));
  await cooldown(owner.accountId, 'reset');
  const validReset = await requestReset();
  await api.resetPassword(email, validReset, resetPassword);
  await assert.rejects(api.getCurrentBeneficiary(changed.accessToken), status('SESSION_EXPIRED', 401));
  await assert.rejects(api.resetPassword(email, validReset, oldPassword), status('INVALID_RESET_CODE', 400));
  await assert.rejects(emailLogin(email, newPassword), status('INVALID_CREDENTIALS', 401));
  const finalSession = await emailLogin(email, resetPassword);
  await prisma.beneficiaryMobileSession.updateMany({ where: { accountId: owner.accountId, revokedAt: null }, data: { expiresAt: new Date(Date.now() - 1000) } });
  await assert.rejects(api.getCurrentBeneficiary(finalSession.accessToken), status('SESSION_EXPIRED', 401));
  await cooldown(owner.accountId, 'register');
  const phoneCode = await api.requestOtp(data.contactNumber, 'login');
  const signedBackIn = await api.verifyOtp(data.contactNumber, 'login', phoneCode.developmentOtp);
  await api.logout(signedBackIn.accessToken);
  await api.logout(signedBackIn.accessToken);
  await assert.rejects(api.getCurrentBeneficiary(signedBackIn.accessToken), status('SESSION_EXPIRED', 401));
  const suspended = await emailLogin(email, resetPassword);
  await prisma.beneficiary.update({ where: { beneficiaryId: owner.beneficiaryId }, data: { status: 'SUSPENDED' } });
  await assert.rejects(emailLogin(email, resetPassword), status('INVALID_CREDENTIALS', 401));
  await assert.rejects(api.getCurrentBeneficiary(suspended.accessToken), status('SESSION_EXPIRED', 401));
  await assert.rejects(api.requestOtp(data.contactNumber, 'login'), status('ACCOUNT_INACTIVE', 403));
  await prisma.beneficiary.update({ where: { beneficiaryId: owner.beneficiaryId }, data: { status: 'ACTIVE' } });
  for (let attempt = 0; attempt < 8; attempt++) {
    await assert.rejects(emailLogin(email, 'incorrect long passphrase'), status('INVALID_CREDENTIALS', 401));
  }
  await assert.rejects(emailLogin(email, resetPassword), status('INVALID_CREDENTIALS', 401));
  await prisma.beneficiaryMobileAccount.update({ where: { accountId: owner.accountId }, data: { passwordWindowEndsAt: new Date(Date.now() - 1000) } });
  const unlocked = await emailLogin(email, resetPassword);
  await api.logout(unlocked.accessToken);
});
