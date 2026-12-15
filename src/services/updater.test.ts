import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkForUpdates,
  compareVersions,
  isAllowedExternalUrl,
  pickPlatformAsset,
  RELEASES_PAGE_URL,
} from '../../electron/updater.cjs';

test('compareVersions handles v-prefixes, multi-digit segments, and prereleases', () => {
  assert.equal(compareVersions('1.0.1', '1.0.0'), 1);
  assert.equal(compareVersions('v1.10.0', '1.2.0'), 1);
  assert.equal(compareVersions('1.0.0', 'v1.0.0'), 0);
  assert.equal(compareVersions('1.0.0', '1.1.0'), -1);
  assert.equal(compareVersions('1.0.0', '1.0.0-beta.1'), 1);
  assert.equal(compareVersions('1.0.0-beta.1', '1.0.0'), -1);
  assert.equal(compareVersions('invalid', '1.0.0'), 0);
});

test('isAllowedExternalUrl permits only trusted HTTPS GitHub hosts', () => {
  assert.equal(isAllowedExternalUrl('https://github.com/MoTruong/PulseDesk/releases/tag/v1.0.0'), true);
  assert.equal(isAllowedExternalUrl('https://objects.githubusercontent.com/github-production-release-asset/foo.exe'), true);
  assert.equal(isAllowedExternalUrl('http://github.com/MoTruong/PulseDesk'), false);
  assert.equal(isAllowedExternalUrl('file:///etc/passwd'), false);
  assert.equal(isAllowedExternalUrl('javascript:alert(1)'), false);
  assert.equal(isAllowedExternalUrl('https://evil.example.com/PulseDesk.exe'), false);
});

test('pickPlatformAsset selects matching OS installer and arch preference while rejecting untrusted URLs', () => {
  const assets = [
    {
      name: 'PulseDesk-1.1.0-win-x64.exe',
      browser_download_url: 'https://github.com/MoTruong/PulseDesk/releases/download/v1.1.0/PulseDesk-1.1.0-win-x64.exe',
      size: 1000,
    },
    {
      name: 'PulseDesk-1.1.0-mac-arm64.dmg',
      browser_download_url: 'https://github.com/MoTruong/PulseDesk/releases/download/v1.1.0/PulseDesk-1.1.0-mac-arm64.dmg',
      size: 2000,
    },
    {
      name: 'PulseDesk-1.1.0-mac-x64.dmg',
      browser_download_url: 'https://github.com/MoTruong/PulseDesk/releases/download/v1.1.0/PulseDesk-1.1.0-mac-x64.dmg',
      size: 2100,
    },
    {
      name: 'PulseDesk-1.1.0-linux-amd64.deb',
      browser_download_url: 'https://github.com/MoTruong/PulseDesk/releases/download/v1.1.0/PulseDesk-1.1.0-linux-amd64.deb',
      size: 3000,
    },
    {
      name: 'PulseDesk-1.1.0-linux-arm64.deb',
      browser_download_url: 'https://evil.example.com/fake.deb',
      size: 999,
    },
  ];

  assert.equal(pickPlatformAsset(assets, 'win32', 'x64')?.name, 'PulseDesk-1.1.0-win-x64.exe');
  assert.equal(pickPlatformAsset(assets, 'darwin', 'arm64')?.name, 'PulseDesk-1.1.0-mac-arm64.dmg');
  assert.equal(pickPlatformAsset(assets, 'darwin', 'x64')?.name, 'PulseDesk-1.1.0-mac-x64.dmg');
  assert.equal(pickPlatformAsset(assets, 'linux', 'x64')?.name, 'PulseDesk-1.1.0-linux-amd64.deb');
  assert.equal(pickPlatformAsset(assets, 'linux', 'arm64')?.name, 'PulseDesk-1.1.0-linux-amd64.deb');
});

test('checkForUpdates handles update-available, up-to-date, 404, 403, and network errors cleanly', async () => {
  const available = await checkForUpdates({
    currentVersion: '1.0.0',
    platform: 'linux',
    arch: 'x64',
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          tag_name: 'v1.2.0',
          html_url: 'https://github.com/MoTruong/PulseDesk/releases/tag/v1.2.0',
          body: 'Fixed bugs and improved performance.',
          published_at: '2026-12-20T00:00:00Z',
          assets: [
            {
              name: 'PulseDesk-1.2.0-linux-amd64.deb',
              browser_download_url:
                'https://github.com/MoTruong/PulseDesk/releases/download/v1.2.0/PulseDesk-1.2.0-linux-amd64.deb',
              size: 5000,
            },
          ],
        }),
        { status: 200 }
      ),
  });
  assert.equal(available.status, 'update-available');
  assert.equal(available.latestVersion, '1.2.0');
  assert.equal(available.assetName, 'PulseDesk-1.2.0-linux-amd64.deb');

  const sameVersion = await checkForUpdates({
    currentVersion: '1.2.0',
    fetchImpl: async () =>
      new Response(JSON.stringify({ tag_name: 'v1.2.0', assets: [] }), { status: 200 }),
  });
  assert.equal(sameVersion.status, 'up-to-date');

  const noReleaseYet = await checkForUpdates({
    currentVersion: '1.0.0',
    fetchImpl: async () => new Response('Not Found', { status: 404 }),
  });
  assert.equal(noReleaseYet.status, 'up-to-date');
  assert.equal(noReleaseYet.releaseUrl, RELEASES_PAGE_URL);

  const rateLimited = await checkForUpdates({
    currentVersion: '1.0.0',
    fetchImpl: async () => new Response('Forbidden', { status: 403 }),
  });
  assert.equal(rateLimited.status, 'error');
  assert.equal(rateLimited.errorCode, 'rate-limited');

  const networkFail = await checkForUpdates({
    currentVersion: '1.0.0',
    fetchImpl: async () => {
      throw new Error('offline');
    },
  });
  assert.equal(networkFail.status, 'error');
  assert.equal(networkFail.errorCode, 'network');
});
