export interface UpdateCheckResult {
  status: 'up-to-date' | 'update-available' | 'error';
  currentVersion: string;
  latestVersion: string | null;
  releaseUrl: string;
  downloadUrl: string | null;
  assetName: string | null;
  releaseNotes: string;
  publishedAt: string | null;
  errorCode?: 'rate-limited' | 'http-error' | 'network';
}

export const GITHUB_OWNER: string;
export const GITHUB_REPO: string;
export const RELEASES_PAGE_URL: string;
export const LATEST_RELEASE_API_URL: string;

export function compareVersions(a: string, b: string): number;
export function isAllowedExternalUrl(rawUrl: string): boolean;
export function pickPlatformAsset(
  assets: unknown[],
  platform?: string,
  arch?: string
): { name: string; url: string; size: number | null } | null;
export function checkForUpdates(options: {
  currentVersion: string;
  platform?: string;
  arch?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}): Promise<UpdateCheckResult>;
