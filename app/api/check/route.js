const DAPACHECKER_ENDPOINT = 'https://www.dapachecker.org/api/user/dapa-checker';

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const urls = body?.urls;
  if (!Array.isArray(urls) || urls.length === 0) {
    return Response.json({ error: 'Request must include a non-empty "urls" array' }, { status: 400 });
  }
  if (urls.length > 200) {
    return Response.json({ error: 'Maximum 200 URLs per request' }, { status: 400 });
  }

  const apiKey = process.env.DAPACHECKER_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: 'Server is missing DAPACHECKER_API_KEY environment variable' },
      { status: 500 }
    );
  }

  try {
    const res = await fetch(DAPACHECKER_ENDPOINT, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ urls }),
    });

    let data;
    try {
      data = await res.json();
    } catch {
      return Response.json(
        { error: `Upstream returned non-JSON (HTTP ${res.status})` },
        { status: 502 }
      );
    }

    if (!res.ok) {
      const message =
        data?.message ||
        data?.error ||
        (data?.type === 'invalid_request' ? 'Invalid request to upstream API' : `HTTP ${res.status}`);
      return Response.json({ error: message, upstreamStatus: res.status }, { status: res.status });
    }

    if (!Array.isArray(data?.data)) {
      return Response.json({ error: 'Upstream response missing data array' }, { status: 502 });
    }

    return Response.json({ data: data.data });
  } catch (e) {
    return Response.json({ error: e.message || 'Network error' }, { status: 502 });
  }
}
