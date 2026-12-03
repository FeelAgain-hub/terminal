import { NextRequest, NextResponse } from 'next/server';

function extractBearerToken(req: NextRequest): string | null {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  return token.length > 0 ? token : null;
}

export async function GET(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!token) {
    return NextResponse.json({ error: 'Missing Authorization Bearer token' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const query = (searchParams.get('q') || '').trim();
  const fileId = (searchParams.get('fileId') || '').trim();
  const download = searchParams.get('download') === '1';
  const pageSize = Math.min(Math.max(Number(searchParams.get('pageSize') || '15'), 1), 50);

  try {
    if (fileId && download) {
      const safeId = encodeURIComponent(fileId);
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files/${safeId}?alt=media`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!res.ok) {
        const errText = await res.text();
        return NextResponse.json({ error: errText || 'Failed to download Drive file' }, { status: res.status });
      }
      const content = await res.text();
      if (content.length > 2_000_000) {
        return NextResponse.json({ error: 'CSV file exceeds 2 MB import limit' }, { status: 413 });
      }
      return NextResponse.json({ content });
    }

    if (fileId) {
      const safeId = encodeURIComponent(fileId);
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files/${safeId}?fields=id,name,mimeType,modifiedTime,webViewLink,owners(displayName,emailAddress),size`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const data = await res.json();
      return NextResponse.json(data, { status: res.status });
    }

    const baseFilter = 'trashed = false';
    const sanitizedTerm = query.replace(/['\\]/g, '');
    const fullQuery = sanitizedTerm
      ? `${baseFilter} and name contains '${sanitizedTerm}'`
      : baseFilter;

    const params = new URLSearchParams({
      pageSize: String(pageSize),
      orderBy: 'modifiedTime desc',
      fields: 'files(id,name,mimeType,modifiedTime,webViewLink,iconLink)',
      q: fullQuery,
    });

    const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Google Drive API request failed' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!token) {
    return NextResponse.json({ error: 'Missing Authorization Bearer token' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim() : 'FEEL Again Banking Briefing';
    const content = typeof body.content === 'string' ? body.content : '';
    const mimeType = body.asGoogleDoc
      ? 'application/vnd.google-apps.document'
      : 'text/markdown';

    if (!content) {
      return NextResponse.json({ error: 'Briefing content is required' }, { status: 400 });
    }

    const boundary = `feelagain_boundary_${Date.now()}`;
    const metadata = JSON.stringify({
      name: title,
      mimeType,
    });

    const multipartBody = [
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      metadata,
      `--${boundary}`,
      'Content-Type: text/markdown; charset=UTF-8',
      '',
      content,
      `--${boundary}--`,
      '',
    ].join('\r\n');

    const res = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink,modifiedTime',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: multipartBody,
      }
    );

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save file to Google Drive' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const token = extractBearerToken(req);
  if (!token) {
    return NextResponse.json({ error: 'Missing Authorization Bearer token' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const fileId = (searchParams.get('fileId') || '').trim();
  if (!fileId) {
    return NextResponse.json({ error: 'fileId query parameter is required' }, { status: 400 });
  }

  try {
    const safeId = encodeURIComponent(fileId);
    // Move to trash instead of permanent hard delete for operational safety
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${safeId}?fields=id,name,trashed`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ trashed: true }),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to trash Drive file' },
      { status: 500 }
    );
  }
}
