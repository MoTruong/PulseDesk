const GITHUB_OWNER = 'MoTruong';
const GITHUB_REPO = 'PulseDesk';
const RELEASES_PAGE_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases`;
const LATEST_RELEASE_API_URL = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`;
const ALLOWED_EXTERNAL_HOSTS = new Set(['github.com', 'objects.githubusercontent.com']);

function parseSemver(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().replace(/^v/i, '');
  const withoutBuild = trimmed.split('+')[0];
  const dashIdx = withoutBuild.indexOf('-');
  const corePart = dashIdx >= 0 ? withoutBuild.slice(0, dashIdx) : withoutBuild;
  const prerelease = dashIdx >= 0 ? withoutBuild.slice(dashIdx + 1) : '';
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(corePart);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease,
  };
}

function compareVersions(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return 0;

  if (pa.major !== pb.major) return pa.major > pb.major ? 1 : -1;
  if (pa.minor !== pb.minor) return pa.minor > pb.minor ? 1 : -1;
  if (pa.patch !== pb.patch) return pa.patch > pb.patch ? 1 : -1;

  if (!pa.prerelease && !pb.prerelease) return 0;
  if (!pa.prerelease && pb.prerelease) return 1;
  if (pa.prerelease && !pb.prerelease) return -1;
  if (pa.prerelease === pb.prerelease) return 0;
  return pa.prerelease > pb.prerelease ? 1 : -1;
}

function isAllowedExternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && ALLOWED_EXTERNAL_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function pickPlatformAsset(assets, platform = process.platform, arch = process.arch) {
  if (!Array.isArray(assets)) return null;

  const valid = assets.filter(
    (item) =>
      item &&
      typeof item === 'object' &&
      typeof item.name === 'string' &&
      isAllowedExternalUrl(item.browser_download_url)
  );

  let candidates = [];
  if (platform === 'win32') {
    candidates = valid.filter((a) => a.name.toLowerCase().endsWith('.exe'));
  } else if (platform === 'darwin') {
    candidates = valid.filter((a) => a.name.toLowerCase().endsWith('.dmg'));
  } else if (platform === 'linux') {
    candidates = valid.filter((a) => a.name.toLowerCase().endsWith('.deb'));
    if (candidates.length === 0) {
      candidates = valid.filter((a) => a.name.toLowerCase().endsWith('.appimage'));
    }
  }

  if (candidates.length === 0) return null;

  const archTokens =
    arch === 'arm64'
      ? ['arm64', 'aarch64']
      : arch === 'x64'
        ? ['x64', 'amd64', 'x86_64']
        : [String(arch).toLowerCase()];

  const archMatched =
    candidates.find((a) => {
      const lower = a.name.toLowerCase();
      return archTokens.some((tok) => lower.includes(tok));
    }) || candidates[0];

  return {
    name: archMatched.name,
    url: archMatched.browser_download_url,
    size: typeof archMatched.size === 'number' ? archMatched.size : null,
  };
}

async function checkForUpdates({
  currentVersion,
  platform = process.platform,
  arch = process.arch,
  fetchImpl = globalThis.fetch,
  timeoutMs = 8000,
}) {
  const baseResult = {
    currentVersion,
    latestVersion: null,
    releaseUrl: RELEASES_PAGE_URL,
    downloadUrl: null,
    assetName: null,
    releaseNotes: '',
    publishedAt: null,
  };

  if (typeof fetchImpl !== 'function') {
    return { ...baseResult, status: 'error', errorCode: 'network' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchImpl(LATEST_RELEASE_API_URL, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': `PulseDesk/${currentVersion}`,
      },
      signal: controller.signal,
    });

    if (res.status === 404) {
      return {
        ...baseResult,
        status: 'up-to-date',
        latestVersion: currentVersion,
      };
    }

    if (!res.ok) {
      return {
        ...baseResult,
        status: 'error',
        errorCode: res.status === 403 ? 'rate-limited' : 'http-error',
      };
    }

    const data = await res.json();
    const rawTag = typeof data?.tag_name === 'string' ? data.tag_name : '';
    const latestVersion = rawTag.trim().replace(/^v/i, '');
    if (!parseSemver(latestVersion)) {
      return { ...baseResult, status: 'error', errorCode: 'network' };
    }

    const hasUpdate = compareVersions(latestVersion, currentVersion) > 0;
    const asset = pickPlatformAsset(data?.assets, platform, arch);
    const releaseUrl = isAllowedExternalUrl(data?.html_url) ? data.html_url : RELEASES_PAGE_URL;
    const rawNotes = typeof data?.body === 'string' ? data.body.trim() : '';
    const releaseNotes = rawNotes.length > 1200 ? `${rawNotes.slice(0, 1197)}...` : rawNotes;
    const publishedAt = typeof data?.published_at === 'string' ? data.published_at : null;

    return {
      status: hasUpdate ? 'update-available' : 'up-to-date',
      currentVersion,
      latestVersion,
      releaseUrl,
      downloadUrl: asset ? asset.url : null,
      assetName: asset ? asset.name : null,
      releaseNotes,
      publishedAt,
    };
  } catch {
    return { ...baseResult, status: 'error', errorCode: 'network' };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  GITHUB_OWNER,
  GITHUB_REPO,
  RELEASES_PAGE_URL,
  LATEST_RELEASE_API_URL,
  parseSemver,
  compareVersions,
  isAllowedExternalUrl,
  pickPlatformAsset,
  checkForUpdates,
};
