const TOKEN_URL = "https://oauth2.googleapis.com/token";

export async function refreshGoogleDriveToken(refreshToken: string): Promise<{
  accessToken: string;
  expiresAt: string;
}> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      grant_type: "refresh_token",
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Token refresh failed (${res.status}): ${text}`);
  }

  const data = await res.json();
  return {
    accessToken: data.access_token as string,
    expiresAt: new Date(Date.now() + (data.expires_in as number) * 1000).toISOString(),
  };
}

const SUPPORTED_MIME_TYPES = new Set([
  "application/vnd.google-apps.document",
  "text/plain",
  "text/markdown",
  "text/x-markdown",
]);

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
}

// Drive's query parser requires RFC 3339 without milliseconds.
function toQueryDate(iso: string): string {
  return iso.replace(/\.\d{3}Z$/, "Z");
}

export async function listModifiedFiles(
  accessToken: string,
  since: string,
  folderIds?: string[]
): Promise<DriveFile[]> {
  if (folderIds !== undefined && folderIds.length === 0) return [];

  const conditions: string[] = [`modifiedTime > '${toQueryDate(since)}'`];

  if (folderIds && folderIds.length > 0) {
    conditions.push(
      `(${folderIds.map((id) => `'${id}' in parents`).join(" or ")})`
    );
  }

  conditions.push(
    `(${[...SUPPORTED_MIME_TYPES].map((m) => `mimeType = '${m}'`).join(" or ")})`
  );
  conditions.push("trashed = false");

  const q = conditions.join(" and ");

  const url = new URL("https://www.googleapis.com/drive/v3/files");
  url.searchParams.set("q", q);
  url.searchParams.set("fields", "files(id,name,mimeType,modifiedTime)");
  url.searchParams.set("pageSize", "100");
  url.searchParams.set("supportsAllDrives", "true");
  url.searchParams.set("includeItemsFromAllDrives", "true");

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Drive list failed (${res.status}): ${body}`);
  }

  const { files } = await res.json();
  return (files as DriveFile[]) ?? [];
}

export async function fetchFileContent(
  accessToken: string,
  file: DriveFile
): Promise<string | null> {
  let res: Response;

  if (file.mimeType === "application/vnd.google-apps.document") {
    res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${file.id}/export?mimeType=text/plain`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
  } else {
    res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
  }

  if (!res.ok) return null;

  const text = await res.text();
  return text.trim() || null;
}
