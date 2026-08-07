/**
 * Minimal OAuth 2.0 server for Claude.ai Remote MCP connector.
 *
 * Flow:
 *  1. Claude.ai discovers auth via /.well-known/oauth-authorization-server
 *  2. Claude.ai opens /api/mcp-oauth/authorize in a popup
 *  3. User enters the MCP API key in a simple form
 *  4. Server validates key → redirects back to Claude with ?code=<key>
 *  5. Claude exchanges code for token via POST /api/mcp-oauth/token
 *  6. Claude sends Authorization: Bearer <token> on all MCP requests
 *     (token == MCP_API_KEY, validated on the MCP endpoint)
 */

import { Router, type Request, type Response } from "express";

const router = Router();

/* ── OAuth metadata (RFC 8414) ──────────────────────────────────────── */

router.get("/metadata", (req: Request, res: Response) => {
  const base = `${req.protocol}://${req.get("host")}`;
  res.json({
    issuer: base,
    authorization_endpoint: `${base}/api/mcp-oauth/authorize`,
    token_endpoint: `${base}/api/mcp-oauth/token`,
    registration_endpoint: `${base}/api/mcp-oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code"],
    code_challenge_methods_supported: ["S256", "plain"],
  });
});

/* ── Dynamic client registration (RFC 7591) ─────────────────────────── */
// Claude.ai auto-registers itself before starting the OAuth flow.
// We accept any client and echo back a generated client_id.

router.post("/register", (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown> ?? {};
  const base = `${req.protocol}://${req.get("host")}`;
  const clientId = `claude-${Date.now()}`;
  res.status(201).json({
    client_id: clientId,
    client_id_issued_at: Math.floor(Date.now() / 1000),
    redirect_uris: body["redirect_uris"] ?? [],
    client_name: body["client_name"] ?? "Claude",
    grant_types: ["authorization_code"],
    response_types: ["code"],
    token_endpoint_auth_method: "none",
    registration_access_token: clientId,
    registration_client_uri: `${base}/api/mcp-oauth/register/${clientId}`,
  });
});

/* ── Authorization endpoint ─────────────────────────────────────────── */

router.get("/authorize", (req: Request, res: Response) => {
  const { redirect_uri, state, client_id, code_challenge, code_challenge_method } = req.query as Record<string, string>;

  if (!redirect_uri) {
    res.status(400).send("Missing redirect_uri");
    return;
  }

  // Render a simple HTML form asking for the API key
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Connect to SC Admin</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: #0f0f0f;
      color: #f0f0f0;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      padding: 24px;
    }
    .card {
      background: #1a1a1a;
      border: 1px solid #2a2a2a;
      border-radius: 12px;
      padding: 40px;
      width: 100%;
      max-width: 400px;
    }
    .logo {
      font-size: 28px;
      font-weight: 800;
      letter-spacing: -1px;
      margin-bottom: 8px;
    }
    .logo span { color: #f97316; }
    p { color: #888; font-size: 14px; margin-bottom: 28px; }
    label { display: block; font-size: 13px; color: #aaa; margin-bottom: 8px; }
    input[type="password"] {
      width: 100%;
      background: #111;
      border: 1px solid #333;
      border-radius: 8px;
      padding: 12px 16px;
      color: #f0f0f0;
      font-size: 15px;
      outline: none;
      margin-bottom: 20px;
    }
    input[type="password"]:focus { border-color: #f97316; }
    button {
      width: 100%;
      background: #f97316;
      color: #fff;
      border: none;
      border-radius: 8px;
      padding: 13px;
      font-size: 15px;
      font-weight: 600;
      cursor: pointer;
    }
    button:hover { background: #ea6c10; }
    .error {
      background: #3b1010;
      border: 1px solid #7f2020;
      border-radius: 8px;
      color: #f87171;
      font-size: 13px;
      padding: 10px 14px;
      margin-bottom: 16px;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="logo">Specialist<span>Crew</span></div>
    <p>Enter your API key to connect Claude to the SC Admin panel.</p>
    ${req.query.error ? `<div class="error">Invalid API key — try again.</div>` : ""}
    <form method="POST" action="/api/mcp-oauth/authorize">
      <input type="hidden" name="redirect_uri" value="${encodeURIComponent(redirect_uri)}" />
      <input type="hidden" name="state" value="${encodeURIComponent(state ?? "")}" />
      <input type="hidden" name="client_id" value="${encodeURIComponent(client_id ?? "")}" />
      <input type="hidden" name="code_challenge" value="${encodeURIComponent(code_challenge ?? "")}" />
      <input type="hidden" name="code_challenge_method" value="${encodeURIComponent(code_challenge_method ?? "")}" />
      <label for="apikey">API Key</label>
      <input type="password" id="apikey" name="apikey" placeholder="Paste your MCP API key" autofocus required />
      <button type="submit">Connect</button>
    </form>
  </div>
</body>
</html>`);
});

/* ── Authorization POST (form submission) ───────────────────────────── */

router.post("/authorize", (req: Request, res: Response) => {
  const { redirect_uri, state, apikey } = req.body as Record<string, string>;
  const expected = process.env["MCP_API_KEY"];

  if (!expected) {
    res.status(503).send("MCP_API_KEY not configured");
    return;
  }
  if (!redirect_uri) {
    res.status(400).send("Missing redirect_uri");
    return;
  }

  const decodedRedirect = decodeURIComponent(redirect_uri);
  const decodedState = state ? decodeURIComponent(state) : "";

  if (apikey !== expected) {
    // Redirect back to the form with an error flag
    const self = `${req.protocol}://${req.get("host")}/api/mcp-oauth/authorize`;
    const params = new URLSearchParams({
      redirect_uri: decodedRedirect,
      state: decodedState,
      error: "1",
      response_type: "code",
    });
    res.redirect(`${self}?${params.toString()}`);
    return;
  }

  // Key is valid — use the key itself as the auth code (stateless)
  const redirectUrl = new URL(decodedRedirect);
  redirectUrl.searchParams.set("code", apikey);
  if (decodedState) redirectUrl.searchParams.set("state", decodedState);
  res.redirect(redirectUrl.toString());
});

/* ── Token endpoint ─────────────────────────────────────────────────── */

router.post("/token", (req: Request, res: Response) => {
  const { grant_type, code } = req.body as Record<string, string>;
  const expected = process.env["MCP_API_KEY"];

  if (!expected) {
    res.status(503).json({ error: "server_error", error_description: "MCP_API_KEY not configured" });
    return;
  }

  if (grant_type !== "authorization_code") {
    res.status(400).json({ error: "unsupported_grant_type" });
    return;
  }

  if (code !== expected) {
    res.status(401).json({ error: "invalid_grant" });
    return;
  }

  res.json({
    access_token: expected,
    token_type: "bearer",
    expires_in: 315360000, // ~10 years — effectively permanent
  });
});

export default router;
