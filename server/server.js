import express from "express";
import dotenv from "dotenv";
import path from "path";
import multer from "multer";
import { fileURLToPath } from "url";
import { getSettings, saveSettings, getJobPrefs, saveJobPrefs } from "./lib/config.js";
import { readRecruiters, addRecruiter, deleteRecruiter, replaceRecruitersFile } from "./lib/recruiters.js";
import { startCampaign, getState, getSentLog, resetSentLog } from "./lib/campaign.js";
import { getSession, login, logout } from "./lib/googleAuth.js";
import { listProfiles, addProfile, updateProfile, selectProfile, deleteProfile } from "./lib/profiles.js";
import { listResumes, addResume, selectResume, deleteResume, updateResumeLabel } from "./lib/resumes.js";
import { listTemplates, addTemplate, updateTemplate, selectTemplate, deleteTemplate, PLACEHOLDERS } from "./lib/templates.js";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = process.env.PORT || 8000;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/settings", (req, res) => {
  res.json(getSettings());
});

app.post("/api/settings", (req, res) => {
  res.json(saveSettings(req.body || {}));
});

app.get("/api/job-prefs", (req, res) => {
  res.json(getJobPrefs());
});

app.post("/api/job-prefs", (req, res) => {
  res.json(saveJobPrefs(req.body || {}));
});

app.get("/api/recruiters", async (req, res) => {
  res.json(await readRecruiters());
});

app.post("/api/recruiters", async (req, res) => {
  try {
    res.json(await addRecruiter(req.body || {}));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.delete("/api/recruiters/:email", async (req, res) => {
  res.json(await deleteRecruiter(decodeURIComponent(req.params.email)));
});

app.post("/api/recruiters/upload", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ message: "File tidak ditemukan." });
  replaceRecruitersFile(req.file.buffer);
  res.json({ message: "recruiters.csv berhasil diganti." });
});

app.get("/api/profiles", (req, res) => {
  res.json(listProfiles());
});

app.post("/api/profiles", (req, res) => {
  try {
    res.json(addProfile(req.body || {}));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.put("/api/profiles/:id", (req, res) => {
  try {
    res.json(updateProfile(req.params.id, req.body || {}));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.post("/api/profiles/:id/select", (req, res) => {
  try {
    res.json(selectProfile(req.params.id));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.delete("/api/profiles/:id", (req, res) => {
  res.json(deleteProfile(req.params.id));
});

app.get("/api/resumes", (req, res) => {
  res.json(listResumes());
});

app.post("/api/resumes/upload", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ message: "File tidak ditemukan." });
  try {
    res.json(addResume(req.file.originalname, req.file.buffer, req.body?.label));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.put("/api/resumes/:id", (req, res) => {
  try {
    res.json(updateResumeLabel(req.params.id, req.body?.label));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.post("/api/resumes/:id/select", (req, res) => {
  try {
    res.json(selectResume(req.params.id));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.delete("/api/resumes/:id", (req, res) => {
  try {
    res.json(deleteResume(req.params.id));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.get("/api/templates", (req, res) => {
  res.json({ ...listTemplates(), placeholders: PLACEHOLDERS });
});

app.post("/api/templates", (req, res) => {
  try {
    res.json(addTemplate(req.body || {}));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.put("/api/templates/:id", (req, res) => {
  try {
    res.json(updateTemplate(req.params.id, req.body || {}));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.post("/api/templates/:id/select", (req, res) => {
  try {
    res.json(selectTemplate(req.params.id));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.delete("/api/templates/:id", (req, res) => {
  try {
    res.json(deleteTemplate(req.params.id));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.get("/api/auth/google/status", (req, res) => {
  res.json(getSession());
});

app.post("/api/auth/google/login", async (req, res) => {
  try {
    const result = await login();
    res.json({ connected: true, email: result.email });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.post("/api/auth/google/logout", (req, res) => {
  logout();
  res.json({ connected: false });
});

app.post("/api/campaign/send", async (req, res) => {
  res.json(await startCampaign());
});

app.get("/api/campaign/status", (req, res) => {
  res.json({ ...getState(), sentLog: getSentLog() });
});

app.post("/api/campaign/reset", (req, res) => {
  resetSentLog();
  res.json({ message: "Status kirim direset." });
});

app.listen(port, () => {
  console.log(`Server berjalan di port ${port}`);
});
