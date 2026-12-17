type TokenCache = {
  accessToken: string;
  expiresAt: number;
};

let tokenCache: TokenCache | null = null;

function trimSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

async function fetchManagementToken(): Promise<string> {
  const endpoint = trimSlash(process.env.LOGTO_ENDPOINT || '');
  const clientId = process.env.LOGTO_MANAGEMENT_CLIENT_ID || '';
  const clientSecret = process.env.LOGTO_MANAGEMENT_CLIENT_SECRET || '';
  const resource =
    process.env.LOGTO_MANAGEMENT_RESOURCE || (endpoint ? `${endpoint}/api` : '');

  if (!endpoint || !clientId || !clientSecret) {
    throw new Error('Logto Management API is not configured (LOGTO_ENDPOINT / LOGTO_MANAGEMENT_*)');
  }

  const now = Date.now();
  if (tokenCache && tokenCache.expiresAt > now) {
    return tokenCache.accessToken;
  }

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
    resource,
    scope: 'all',
  });

  const res = await fetch(`${endpoint}/oidc/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Logto token request failed (${res.status}): ${text}`);
  }

  const json = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!json.access_token) {
    throw new Error('Logto token response missing access_token');
  }

  const expiresIn = typeof json.expires_in === 'number' ? json.expires_in : 3600;
  const skewSec = Number(process.env.LOGTO_MANAGEMENT_TOKEN_SKEW_SEC || 60);
  tokenCache = {
    accessToken: json.access_token,
    expiresAt: now + Math.max(0, expiresIn - skewSec) * 1000,
  };

  return tokenCache.accessToken;
}

async function managementFetch(path: string, init?: RequestInit): Promise<Response> {
  const endpoint = trimSlash(process.env.LOGTO_ENDPOINT || '');
  const token = await fetchManagementToken();
  const url = `${endpoint}${path.startsWith('/') ? path : `/${path}`}`;
  return fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
}

export async function getLogtoUserByEmail(email: string): Promise<{ id: string } | null> {
  const q = encodeURIComponent(JSON.stringify({ primaryEmail: email }));
  const res = await managementFetch(`/api/users?search_params=${q}`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Logto user search failed (${res.status}): ${text}`);
  }
  const users = (await res.json()) as Array<{ id?: string }>;
  if (!Array.isArray(users) || users.length === 0 || !users[0]?.id) {
    return null;
  }
  return { id: users[0].id as string };
}

export type LogtoUserProfile = {
  username?: string | null;
  name?: string | null;
  primaryEmail?: string | null;
  primaryPhone?: string | null;
  isSuspended?: boolean;
};

export async function getLogtoUserProfile(
  logtoUserId: string,
): Promise<LogtoUserProfile | null> {
  const res = await managementFetch(`/api/users/${encodeURIComponent(logtoUserId)}`);
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Logto user fetch failed (${res.status}): ${text}`);
  }
  const json = (await res.json()) as LogtoUserProfile;
  return json;
}

export async function getLogtoUserCustomData(logtoUserId: string): Promise<Record<string, unknown>> {
  const res = await managementFetch(`/api/users/${encodeURIComponent(logtoUserId)}/custom-data`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Logto customData fetch failed (${res.status}): ${text}`);
  }
  const json = (await res.json()) as Record<string, unknown>;
  const nested = json.customData;
  if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
    return nested as Record<string, unknown>;
  }
  // Logto returns custom fields at the top level (no `customData` wrapper).
  if (json && typeof json === 'object' && !Array.isArray(json)) {
    const { customData: _ignored, ...rest } = json;
    return rest;
  }
  return {};
}
