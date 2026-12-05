import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const origin = new URL(process.env.GARANTIYAID_PREVIEW_ORIGIN || `https://${process.env.RAILWAY_PUBLIC_DOMAIN || ''}`);
if (origin.protocol !== 'https:' || origin.href !== `${origin.origin}/` || !origin.hostname.includes('.')
  || origin.hostname === 'localhost' || /^(127\.|0\.)/.test(origin.hostname)) {
  throw new Error('Set GARANTIYAID_PREVIEW_ORIGIN to the public HTTPS origin used to build the staff site.');
}
if (process.env.ENFORCE_HTTPS !== 'true' || process.env.TRUST_PROXY_HOPS !== '1') {
  throw new Error('The hosted preview requires HTTPS and one trusted Railway proxy hop.');
}
const site = fileURLToPath(new URL('./staff-dist/', import.meta.url));
const index = fileURLToPath(new URL('./staff-dist/index.html', import.meta.url));
if (!existsSync(index)) throw new Error('Build the staff frontend into staff-dist before starting the preview.');

// The compiled staff client lives on this same origin; native Expo requests need no extra CORS origin.
process.env.CORS_ORIGIN = [...new Set([...(process.env.CORS_ORIGIN || '').split(',').filter(Boolean), origin.origin])].join(',');
process.env.PUBLIC_APP_URL = origin.origin;

const [{ default: api }, { env }, { errorHandler }, { enforceHttps }, { mobileOtpRequestSchema }] = await Promise.all([
  import('./src/app.js'),
  import('./src/config/env.js'),
  import('./src/middleware/errorHandler.js'),
  import('./src/middleware/security.js'),
  import('./src/modules/mobile/mobile.schemas.js'),
]);

const host = express();
host.disable('x-powered-by');
host.set('trust proxy', env.trustProxyHops);
host.use(enforceHttps);

if (env.mobileAuthMode === 'DEVELOPMENT') {
  // Visible OTPs are for disposable accounts only. These development codes never send SMS.
  host.post(['/api/v1/mobile/auth/register', '/api/v1/mobile/auth/otp/request', '/api/v1/mobile/auth/otp/verify'],
    express.json({ limit: '16kb' }), (req, res, next) => {
      const phone = mobileOtpRequestSchema.safeParse({ contactNumber: req.body?.contactNumber, purpose: 'login' });
      if (phone.success && /^\+63900000\d{4}$/.test(phone.data.contactNumber)) return next();
      return res.status(422).set('Cache-Control', 'no-store').json({
        success: false,
        error: { code: 'PREVIEW_TEST_NUMBER_REQUIRED', message: 'This demo does not send SMS. After +63, enter 900000 followed by four digits, like 9000001234.' },
      });
    });
}

host.use((req, res, next) => /^\/(api|socket\.io)(\/|$)/i.test(req.path) ? api(req, res, next) : next());
host.use(helmet({ contentSecurityPolicy: { directives: {
  imgSrc: ["'self'", 'data:', 'blob:'],
  frameSrc: ["'self'", 'blob:'],
  connectSrc: ["'self'", `wss://${origin.host}`],
} } }));
const beneficiarySite = fileURLToPath(new URL('./beneficiary-dist/', import.meta.url));
if (existsSync(new URL('./beneficiary-dist/index.html', import.meta.url))) {
  host.use('/beneficiary', express.static(beneficiarySite, { index: false, redirect: false }), (req, res, next) => {
    if (req.method !== 'GET' || /\.[^/]+$/.test(req.path) || !req.accepts('html')) return next();
    res.set('Cache-Control', 'no-store').sendFile('index.html', { root: beneficiarySite });
  });
}
host.use(express.static(site, { index: false, redirect: false }));
host.get('/{*staffPath}', (req, res, next) => {
  if (/\.[^/]+$/.test(req.path) || !req.accepts('html')) return next();
  res.set('Cache-Control', 'no-store').sendFile('index.html', { root: site });
});
host.use(errorHandler);
export default host;
