import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import nodemailer from "nodemailer";
import { getSettings } from "./config.js";
import { readRecruiters } from "./recruiters.js";
import { getSession, getAuthCredentials } from "./googleAuth.js";
import { getActiveProfile } from "./profiles.js";
import { getActiveResumePath } from "./resumes.js";
import { getActiveTemplate, renderTemplate } from "./templates.js";

const SERVER_ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_LOG_LINES = 300;

const state = {
  running: false,
  log: [],
  summary: { total: 0, sent: 0, failed: 0, skipped: 0 },
};

function pushLog(line) {
  state.log.push({ time: new Date().toISOString(), line });
  if (state.log.length > MAX_LOG_LINES) state.log.shift();
}

export function getState() {
  return state;
}

function resolvePath(p) {
  return path.isAbsolute(p) ? p : path.join(SERVER_ROOT, p);
}

function sentLogPath(settings) {
  return resolvePath(settings.SENT_LOG_PATH || "./sent-log.json");
}

function loadSentLog(logPath) {
  if (!fs.existsSync(logPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(logPath, "utf-8"));
  } catch {
    return {};
  }
}

function saveSentLog(logPath, log) {
  fs.writeFileSync(logPath, JSON.stringify(log, null, 2));
}

export function resetSentLog() {
  const settings = getSettings();
  const logPath = sentLogPath(settings);
  if (fs.existsSync(logPath)) fs.unlinkSync(logPath);
}

function textToHtml(text) {
  return text
    .split(/\n\s*\n/)
    .map((para) => `<p>${para.replace(/\n/g, "<br/>")}</p>`)
    .join("\n");
}

function buildVars(profile, name, company) {
  return {
    nama_hrd: name && name !== "Sir/Ma'am" ? name : "Bapak/Ibu HRD",
    perusahaan: company,
    nama_saya: profile.name || "",
    universitas: profile.university || "",
    jurusan: profile.major || "",
    posisi: profile.position || "Magang",
    no_hp: profile.phone || "",
    portfolio: profile.portfolio || "",
    github: profile.github || "",
  };
}

export async function startCampaign() {
  if (state.running) {
    return { started: false, message: "Campaign sedang berjalan." };
  }

  const settings = getSettings();
  const session = getSession();

  if (!session.connected && (!settings.EMAIL_USER || !settings.EMAIL_PASS)) {
    return { started: false, message: "Hubungkan akun Google dulu di tab Profil & Email." };
  }

  const profile = getActiveProfile();
  if (!profile) {
    return { started: false, message: "Buat profil dulu di tab Profil & Email." };
  }

  const resumePath = getActiveResumePath();
  if (!resumePath || !fs.existsSync(resumePath)) {
    return { started: false, message: "Pilih atau upload resume dulu di tab Resume." };
  }

  state.running = true;
  state.log = [];
  state.summary = { total: 0, sent: 0, failed: 0, skipped: 0 };
  pushLog("Campaign dimulai...");

  runCampaign(settings, profile, resumePath).catch((err) => {
    pushLog(`Error tak terduga: ${err.message}`);
    state.running = false;
  });

  return { started: true };
}

async function buildTransporter(settings) {
  const session = getSession();
  if (session.connected) {
    const creds = await getAuthCredentials();
    return {
      transporter: nodemailer.createTransport({
        service: "gmail",
        auth: {
          type: "OAuth2",
          user: creds.email,
          clientId: settings.GOOGLE_CLIENT_ID,
          clientSecret: settings.GOOGLE_CLIENT_SECRET,
          refreshToken: creds.refreshToken,
          accessToken: creds.accessToken,
        },
      }),
      fromAddress: creds.email,
    };
  }
  return {
    transporter: nodemailer.createTransport({
      service: "gmail",
      auth: { user: settings.EMAIL_USER, pass: settings.EMAIL_PASS },
    }),
    fromAddress: settings.EMAIL_USER,
  };
}

async function runCampaign(settings, profile, resumePath) {
  const { transporter, fromAddress } = await buildTransporter(settings);
  const template = getActiveTemplate();

  const logPath = sentLogPath(settings);
  const delayMs = Number(settings.EMAIL_DELAY_MS) || 60000;
  const sentLog = loadSentLog(logPath);

  const rows = await readRecruiters();
  const recipients = [];
  for (const row of rows) {
    if (row.Email && EMAIL_REGEX.test(row.Email.trim()) && row.Company) {
      recipients.push(row);
    } else {
      pushLog(`Melewati baris tidak valid: ${JSON.stringify(row)}`);
    }
  }

  const toSend = recipients.filter((row) => sentLog[row.Email]?.status !== "sent");
  const alreadySent = recipients.length - toSend.length;
  state.summary.total = recipients.length;
  state.summary.skipped = alreadySent;

  pushLog(`Ditemukan ${recipients.length} recruiter valid (${alreadySent} sudah pernah dikirim, ${toSend.length} akan diproses).`);

  for (const row of toSend) {
    try {
      const vars = buildVars(profile, row.Name, row.Company);
      const { subject, body } = renderTemplate(template, vars);

      await transporter.sendMail({
        from: fromAddress,
        to: row.Email,
        subject,
        html: textToHtml(body),
        attachments: [{ filename: path.basename(resumePath), path: resumePath }],
      });

      pushLog(`Email terkirim ke ${row.Email}`);
      sentLog[row.Email] = { status: "sent", company: row.Company, timestamp: new Date().toISOString() };
      state.summary.sent += 1;
    } catch (err) {
      pushLog(`Gagal mengirim ke ${row.Email}: ${err.message}`);
      sentLog[row.Email] = { status: "failed", company: row.Company, error: err.message, timestamp: new Date().toISOString() };
      state.summary.failed += 1;
    }

    saveSentLog(logPath, sentLog);
    await new Promise((r) => setTimeout(r, delayMs));
  }

  pushLog("Campaign selesai.");
  state.running = false;
}

export function getSentLog() {
  const settings = getSettings();
  return loadSentLog(sentLogPath(settings));
}
