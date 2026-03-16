// Global middleware: Authentication + CORS
// Password: checked via env var AUTH_PASSWORD (default fallback for dev)
// Sessions: 1 week per IP, stored in a signed cookie

const COOKIE_NAME = 'matador_auth';
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 1 week
const AUTH_PASSWORD = 'FIRE!';

// Simple HMAC-like signing using Web Crypto
async function sign(value, secret) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value));
  const sigHex = [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
  return `${value}.${sigHex}`;
}

async function verify(cookie, secret) {
  if (!cookie || !cookie.includes('.')) return null;
  const lastDot = cookie.lastIndexOf('.');
  const value = cookie.substring(0, lastDot);
  const expected = await sign(value, secret);
  if (expected !== cookie) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function getClientIP(request) {
  return request.headers.get('CF-Connecting-IP')
    || request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim()
    || '0.0.0.0';
}

function parseCookies(request) {
  const header = request.headers.get('Cookie') || '';
  const cookies = {};
  header.split(';').forEach(c => {
    const [k, ...v] = c.trim().split('=');
    if (k) cookies[k] = v.join('=');
  });
  return cookies;
}

// The login page HTML
function loginPage(error = '') {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Matador Creative Engine — Login</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Inter', -apple-system, sans-serif;
      background: #0D0D0D;
      color: #F5F0EB;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
    }
    .login-box {
      background: #1A1A1A;
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 16px;
      padding: 48px 40px;
      max-width: 400px;
      width: 100%;
      text-align: center;
    }
    .logo {
      width: 64px;
      height: 64px;
      margin: 0 auto 24px;
      opacity: 0.9;
    }
    h1 {
      font-family: Georgia, serif;
      font-size: 1.6rem;
      font-weight: 700;
      margin-bottom: 8px;
    }
    .subtitle {
      color: #888;
      font-size: 0.85rem;
      margin-bottom: 32px;
    }
    form { display: flex; flex-direction: column; gap: 16px; }
    input[type="password"] {
      background: #0D0D0D;
      border: 1px solid rgba(255,255,255,0.15);
      border-radius: 8px;
      padding: 12px 16px;
      color: #F5F0EB;
      font-size: 1rem;
      outline: none;
      transition: border-color 0.2s;
      text-align: center;
      letter-spacing: 0.1em;
    }
    input[type="password"]:focus { border-color: #EC1B34; }
    button {
      background: #EC1B34;
      color: #fff;
      border: none;
      border-radius: 8px;
      padding: 12px;
      font-size: 1rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.2s;
    }
    button:hover { background: #d01830; }
    .error {
      background: rgba(236,27,52,0.15);
      color: #EC1B34;
      padding: 10px;
      border-radius: 8px;
      font-size: 0.85rem;
      margin-bottom: 8px;
    }
  </style>
</head>
<body>
  <div class="login-box">
    <svg class="logo" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M50 8L42 28L30 20L38 40L20 38L35 50L20 62L38 60L30 80L42 72L50 92L58 72L70 80L62 60L80 62L65 50L80 38L62 40L70 20L58 28L50 8Z" fill="#EC1B34"/>
    </svg>
    <h1>Matador Creative Engine</h1>
    <p class="subtitle">Enter the access code to continue</p>
    ${error ? `<div class="error">${error}</div>` : ''}
    <form method="POST" action="/__auth">
      <input type="password" name="password" placeholder="Access Code" autofocus required>
      <button type="submit">Enter</button>
    </form>
  </div>
</body>
</html>`;
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const signingSecret = env.AUTH_SECRET || 'matador-default-signing-secret-change-me';
  const password = env.AUTH_PASSWORD || AUTH_PASSWORD;

  // CORS preflight — always allow
  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Handle login form POST
  if (url.pathname === '/__auth' && request.method === 'POST') {
    const formData = await request.formData();
    const submitted = formData.get('password');

    if (submitted === password) {
      const ip = getClientIP(request);
      const expires = Date.now() + SESSION_DURATION_MS;
      const payload = JSON.stringify({ ip, expires });
      const signed = await sign(payload, signingSecret);

      return new Response(null, {
        status: 302,
        headers: {
          Location: '/',
          'Set-Cookie': `${COOKIE_NAME}=${signed}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 60 * 60}; Secure`,
        },
      });
    } else {
      return new Response(loginPage('Incorrect access code. Try again.'), {
        status: 403,
        headers: { 'Content-Type': 'text/html;charset=UTF-8' },
      });
    }
  }

  // Check authentication for all other requests
  const cookies = parseCookies(request);
  const authCookie = cookies[COOKIE_NAME];
  const session = await verify(authCookie, signingSecret);
  const clientIP = getClientIP(request);

  const isAuthed = session
    && session.ip === clientIP
    && session.expires > Date.now();

  if (!isAuthed) {
    // API calls get a 401 JSON; page requests get the login form
    if (url.pathname.startsWith('/api/')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }
    return new Response(loginPage(), {
      status: 200,
      headers: { 'Content-Type': 'text/html;charset=UTF-8' },
    });
  }

  // Authenticated — proceed to the actual page/API
  const response = await context.next();

  // Add CORS headers to API responses
  if (url.pathname.startsWith('/api/')) {
    const newResponse = new Response(response.body, response);
    for (const [key, value] of Object.entries(corsHeaders)) {
      newResponse.headers.set(key, value);
    }
    return newResponse;
  }

  return response;
}
