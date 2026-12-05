const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const { mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');

module.exports = ({ config }) => {
  if (process.env.GARANTIYAID_REQUIRE_HOSTED_API === '1') {
    const base = process.env.EXPO_PUBLIC_API_URL?.trim();
    let url;
    try { url = new URL(base); } catch { /* Report the required public API format below. */ }
    if (url?.protocol !== 'https:' || url.pathname.replace(/\/$/, '') !== '/api/v1/mobile'
      || url.username || url.password || url.search || url.hash
      || !url.hostname.includes('.') || /^(localhost\.|127\.|0\.)/.test(url.hostname)) {
      throw new Error('The hosted Android preview needs an HTTPS EXPO_PUBLIC_API_URL ending in /api/v1/mobile.');
    }
  }
  if (process.env.GARANTIYAID_LOCAL_STAFF_BUILD !== '1') return config;

  const local = {
    ...config,
    name: 'GarantiyAid Local',
    updates: { ...config.updates, enabled: false },
  };

  return withDangerousMod(withAndroidManifest(local, (mod) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    app.$['android:networkSecurityConfig'] = '@xml/local_staff_network';
    return mod;
  }), ['android', async (mod) => {
    const directory = path.join(mod.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml');
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, 'local_staff_network.xml'), `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
  <domain-config cleartextTrafficPermitted="true">
    <domain>127.0.0.1</domain>
  </domain-config>
</network-security-config>
`);
    return mod;
  }]);
};
