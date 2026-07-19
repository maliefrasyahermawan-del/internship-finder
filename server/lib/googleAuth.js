import http from "http";
import { OAuth2Client } from "google-auth-library";
import open from "open";
import { getSettings } from "./config.js";

const REDIRECT_PORT = 43117;
const REDIRECT_URI = `http://127.0.0.1:${REDIRECT_PORT}/oauth/callback`;
// Nodemailer authenticates over raw SMTP (smtp.gmail.com), not the Gmail
// REST API, so it needs the broader https://mail.google.com/ scope. The
// narrower gmail.send REST-API scope looks right but does NOT work for
// SMTP XOAUTH2 and fails with "535 Username and Password not accepted".
const SCOPES = [
  "https://mail.google.com/",
  "https://www.googleapis.com/auth/userinfo.email",
  "openid",
];

// In-memory only. Never written to disk, so it's gone the moment the
// process exits (matches the "cleared when you close it" requirement).
let session = null;

if (process.env.GOOGLE_SESSION_ACCESS_TOKEN) {
  session = {
    email: process.env.GOOGLE_SESSION_EMAIL || "",
    accessToken: process.env.GOOGLE_SESSION_ACCESS_TOKEN,
    refreshToken: process.env.GOOGLE_SESSION_REFRESH_TOKEN || "",
    expiryDate: Number(process.env.GOOGLE_SESSION_EXPIRY) || null,
  };
}

export function getSession() {
  return session ? { connected: true, email: session.email } : { connected: false, email: null };
}

export function getSessionEnv() {
  if (!session) return {};
  return {
    GOOGLE_SESSION_EMAIL: session.email || "",
    GOOGLE_SESSION_ACCESS_TOKEN: session.accessToken || "",
    GOOGLE_SESSION_REFRESH_TOKEN: session.refreshToken || "",
    GOOGLE_SESSION_EXPIRY: session.expiryDate ? String(session.expiryDate) : "",
  };
}

export function logout() {
  session = null;
}

function getClient() {
  const settings = getSettings();
  if (!settings.GOOGLE_CLIENT_ID || !settings.GOOGLE_CLIENT_SECRET) {
    throw new Error("GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET belum diatur. Isi dulu di tab Profil & Email.");
  }
  return new OAuth2Client(settings.GOOGLE_CLIENT_ID, settings.GOOGLE_CLIENT_SECRET, REDIRECT_URI);
}

export async function login() {
  const client = getClient();
  const authUrl = client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: SCOPES,
  });

  const code = await new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, REDIRECT_URI);
      if (url.pathname !== "/oauth/callback") {
        res.writeHead(404);
        res.end();
        return;
      }
      const authCode = url.searchParams.get("code");
      const error = url.searchParams.get("error");
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(
        error
          ? "<h2>Login dibatalkan.</h2><p>Tutup tab ini dan coba lagi.</p>"
          : "<h2>Login berhasil.</h2><p>Tutup tab ini dan kembali ke aplikasi.</p>"
      );
      server.close();
      if (error) reject(new Error(error));
      else resolve(authCode);
    });
    server.on("error", reject);
    server.listen(REDIRECT_PORT, () => {
      open(authUrl).catch(() => {});
    });
  });

  const { tokens } = await client.getToken(code);
  client.setCredentials(tokens);
  const info = await client.getTokenInfo(tokens.access_token);

  session = {
    email: info.email,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiryDate: tokens.expiry_date,
  };

  return { email: session.email };
}

export async function getFreshAccessToken() {
  if (!session) return null;
  if (session.expiryDate && Date.now() < session.expiryDate - 60000) {
    return session.accessToken;
  }
  if (!session.refreshToken) return session.accessToken;

  const client = getClient();
  client.setCredentials({ refresh_token: session.refreshToken });
  const { credentials } = await client.refreshAccessToken();
  session.accessToken = credentials.access_token;
  session.expiryDate = credentials.expiry_date;
  return session.accessToken;
}

export async function getAuthCredentials() {
  if (!session) return null;
  const accessToken = await getFreshAccessToken();
  return {
    email: session.email,
    accessToken,
    refreshToken: session.refreshToken,
  };
}

export { REDIRECT_URI };
