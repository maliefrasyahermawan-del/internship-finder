const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function toast(message, isError = false) {
  const container = $("#toast-container");
  const el = document.createElement("div");
  el.className = "toast" + (isError ? " error" : "");
  el.textContent = (isError ? "✗ " : "✓ ") + message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

// --- Tabs ---
$$(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    $$(".tab-btn").forEach((b) => b.classList.remove("active"));
    $$(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    $(`#tab-${btn.dataset.tab}`).classList.add("active");
  });
});

// --- Google OAuth ---
function renderGoogleStatus(session) {
  const badge = $("#google-status");
  const connectBtn = $("#google-connect-btn");
  const disconnectBtn = $("#google-disconnect-btn");
  if (session.connected) {
    badge.textContent = `Connected (${session.email})`;
    badge.className = "status-badge connected";
    connectBtn.style.display = "none";
    disconnectBtn.style.display = "inline-block";
  } else {
    badge.textContent = "Belum terhubung";
    badge.className = "status-badge disconnected";
    connectBtn.style.display = "inline-block";
    disconnectBtn.style.display = "none";
  }
}

async function loadGoogleStatus() {
  const res = await fetch("/api/auth/google/status");
  renderGoogleStatus(await res.json());
}

$("#google-connect-btn").addEventListener("click", async () => {
  const clientId = $("#google-client-id").value.trim();
  const clientSecret = $("#google-client-secret").value.trim();
  if (!clientId || !clientSecret) {
    toast("Isi Client ID dan Client Secret dulu.", true);
    return;
  }

  await fetch("/api/settings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret }),
  });

  const btn = $("#google-connect-btn");
  btn.disabled = true;
  btn.textContent = "Menunggu login di browser...";
  try {
    const res = await fetch("/api/auth/google/login", { method: "POST" });
    const data = await res.json();
    if (res.ok) {
      toast(`Terhubung sebagai ${data.email}.`);
      await loadGoogleStatus();
    } else {
      toast(data.message || "Login gagal.", true);
    }
  } catch {
    toast("Login gagal.", true);
  } finally {
    btn.disabled = false;
    btn.textContent = "🔐 Hubungkan Akun Google";
  }
});

$("#google-disconnect-btn").addEventListener("click", async () => {
  await fetch("/api/auth/google/logout", { method: "POST" });
  toast("Koneksi Google diputus.");
  await loadGoogleStatus();
});

// --- Settings (Client ID/Secret + delay) ---
async function loadSettings() {
  const res = await fetch("/api/settings");
  const data = await res.json();
  $("#google-client-id").value = data.GOOGLE_CLIENT_ID || "";
  $("#google-client-secret").value = data.GOOGLE_CLIENT_SECRET || "";
  $("#email-delay").value = data.EMAIL_DELAY_MS || "";
}

$("#save-delay-btn").addEventListener("click", async () => {
  const res = await fetch("/api/settings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ EMAIL_DELAY_MS: $("#email-delay").value }),
  });
  if (res.ok) toast("Pengaturan disimpan.");
  else toast("Gagal menyimpan.", true);
});

// --- Profiles ---
const PROFILE_FIELDS = ["label", "name", "university", "major", "position", "phone", "portfolio", "github"];
let editingProfileId = null;

function clearProfileForm() {
  for (const f of PROFILE_FIELDS) $(`#profile-${f}`).value = "";
  editingProfileId = null;
  $("#profile-save-btn").textContent = "+ Tambah Profil";
  $("#profile-cancel-btn").style.display = "none";
}

async function loadProfiles() {
  const res = await fetch("/api/profiles");
  const data = await res.json();
  const list = $("#profiles-list");
  list.innerHTML = "";

  for (const p of data.profiles) {
    const active = p.id === data.activeId;
    const div = document.createElement("div");
    div.className = "item-card" + (active ? " active" : "");
    div.innerHTML = `
      <div class="item-meta">
        <strong>${escapeHtml(p.label)}</strong>${active ? '<span class="status-badge connected">Aktif</span>' : ""}
        <p class="hint">${escapeHtml(p.name || "-")} &middot; ${escapeHtml(p.university || "-")} &middot; ${escapeHtml(p.position || "-")}</p>
      </div>
      <div class="item-actions">
        ${!active ? `<button data-action="select" data-id="${p.id}" class="secondary">Pilih</button>` : ""}
        <button data-action="edit" data-id="${p.id}" class="secondary">Edit</button>
        <button data-action="delete" data-id="${p.id}" class="btn-danger">Hapus</button>
      </div>
    `;
    list.appendChild(div);
  }

  list.querySelectorAll("[data-action='select']").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await fetch(`/api/profiles/${btn.dataset.id}/select`, { method: "POST" });
      toast("Profil aktif diganti.");
      loadProfiles();
    });
  });
  list.querySelectorAll("[data-action='edit']").forEach((btn) => {
    btn.addEventListener("click", () => {
      const profile = data.profiles.find((p) => p.id === btn.dataset.id);
      if (!profile) return;
      for (const f of PROFILE_FIELDS) $(`#profile-${f}`).value = profile[f] || "";
      editingProfileId = profile.id;
      $("#profile-save-btn").textContent = "Update Profil";
      $("#profile-cancel-btn").style.display = "inline-block";
    });
  });
  list.querySelectorAll("[data-action='delete']").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await fetch(`/api/profiles/${btn.dataset.id}`, { method: "DELETE" });
      toast("Profil dihapus.");
      if (editingProfileId === btn.dataset.id) clearProfileForm();
      loadProfiles();
    });
  });

  const atMax = data.profiles.length >= 3;
  $("#profiles-full-hint").style.display = atMax && !editingProfileId ? "block" : "none";
  $("#profile-form-wrap").style.display = atMax && !editingProfileId ? "none" : "block";
}

$("#profile-save-btn").addEventListener("click", async () => {
  const payload = {};
  for (const f of PROFILE_FIELDS) payload[f] = $(`#profile-${f}`).value.trim();
  if (!payload.name) {
    toast("Isi nama lengkap dulu.", true);
    return;
  }

  const url = editingProfileId ? `/api/profiles/${editingProfileId}` : "/api/profiles";
  const method = editingProfileId ? "PUT" : "POST";
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (res.ok) {
    toast(editingProfileId ? "Profil diperbarui." : "Profil ditambahkan.");
    clearProfileForm();
    loadProfiles();
  } else {
    const data = await res.json().catch(() => ({}));
    toast(data.message || "Gagal menyimpan profil.", true);
  }
});

$("#profile-cancel-btn").addEventListener("click", clearProfileForm);

// --- Resumes ---
async function loadResumes() {
  const res = await fetch("/api/resumes");
  const data = await res.json();
  const list = $("#resumes-list");
  list.innerHTML = "";

  for (const r of data.resumes) {
    const active = r.id === data.activeId;
    const div = document.createElement("div");
    div.className = "item-card" + (active ? " active" : "");
    div.innerHTML = `
      <div class="item-meta">
        <strong>${escapeHtml(r.label || r.originalName)}</strong>${active ? '<span class="status-badge connected">Aktif</span>' : ""}
        <p class="hint">${escapeHtml(r.originalName)} &middot; diupload ${new Date(r.uploadedAt).toLocaleString("id-ID")}</p>
      </div>
      <div class="item-actions">
        ${!active ? `<button data-action="select" data-id="${r.id}" class="secondary">Pilih</button>` : ""}
        <button data-action="relabel" data-id="${r.id}" data-label="${escapeHtml(r.label || r.originalName)}" class="secondary">Ganti Label</button>
        <button data-action="delete" data-id="${r.id}" class="btn-danger">Hapus</button>
      </div>
    `;
    list.appendChild(div);
  }

  list.querySelectorAll("[data-action='select']").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await fetch(`/api/resumes/${btn.dataset.id}/select`, { method: "POST" });
      toast("Resume aktif diganti.");
      loadResumes();
    });
  });
  list.querySelectorAll("[data-action='relabel']").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const newLabel = prompt("Label baru buat resume ini:", btn.dataset.label);
      if (newLabel === null) return;
      const res = await fetch(`/api/resumes/${btn.dataset.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: newLabel }),
      });
      if (res.ok) {
        toast("Label diperbarui.");
        loadResumes();
      } else {
        toast("Gagal mengubah label.", true);
      }
    });
  });
  list.querySelectorAll("[data-action='delete']").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await fetch(`/api/resumes/${btn.dataset.id}`, { method: "DELETE" });
      toast("Resume dihapus.");
      loadResumes();
    });
  });

  const atMax = data.resumes.length >= 10;
  $("#resume-full-hint").style.display = atMax ? "block" : "none";
  $("#resume-upload-area").style.display = atMax ? "none" : "flex";
}

$("#resume-upload-btn").addEventListener("click", async () => {
  const fileInput = $("#resume-file");
  if (!fileInput.files.length) {
    toast("Pilih file dulu.", true);
    return;
  }
  const formData = new FormData();
  formData.append("file", fileInput.files[0]);
  formData.append("label", $("#resume-label").value.trim());
  const res = await fetch("/api/resumes/upload", { method: "POST", body: formData });
  const data = await res.json();
  if (res.ok) {
    toast("CV/Resume berhasil diupload.");
    fileInput.value = "";
    $("#resume-label").value = "";
    loadResumes();
  } else {
    toast(data.message || "Gagal upload resume.", true);
  }
});

// --- Templates ---
let editingTemplateId = null;

function clearTemplateForm() {
  $("#template-label").value = "";
  $("#template-subject").value = "";
  $("#template-body").value = "";
  editingTemplateId = null;
  $("#template-save-btn").textContent = "+ Tambah Template";
  $("#template-cancel-btn").style.display = "none";
}

async function loadTemplates() {
  const res = await fetch("/api/templates");
  const data = await res.json();
  $("#placeholder-hint").textContent = data.placeholders.map((p) => `{{${p}}}`).join(", ");

  const list = $("#templates-list");
  list.innerHTML = "";

  for (const t of data.templates) {
    const active = t.id === data.activeId;
    const isDefault = t.id === "default";
    const div = document.createElement("div");
    div.className = "item-card" + (active ? " active" : "");
    div.innerHTML = `
      <div class="item-meta">
        <strong>${escapeHtml(t.label)}</strong>${active ? '<span class="status-badge connected">Aktif</span>' : ""}
        <p class="hint">${escapeHtml(t.subject)}</p>
      </div>
      <div class="item-actions">
        ${!active ? `<button data-action="select" data-id="${t.id}" class="secondary">Pilih</button>` : ""}
        ${!isDefault ? `<button data-action="edit" data-id="${t.id}" class="secondary">Edit</button>` : ""}
        ${!isDefault ? `<button data-action="delete" data-id="${t.id}" class="btn-danger">Hapus</button>` : ""}
      </div>
    `;
    list.appendChild(div);
  }

  list.querySelectorAll("[data-action='select']").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await fetch(`/api/templates/${btn.dataset.id}/select`, { method: "POST" });
      toast("Template aktif diganti.");
      loadTemplates();
    });
  });
  list.querySelectorAll("[data-action='edit']").forEach((btn) => {
    btn.addEventListener("click", () => {
      const template = data.templates.find((t) => t.id === btn.dataset.id);
      if (!template) return;
      $("#template-label").value = template.label;
      $("#template-subject").value = template.subject;
      $("#template-body").value = template.body;
      editingTemplateId = template.id;
      $("#template-save-btn").textContent = "Update Template";
      $("#template-cancel-btn").style.display = "inline-block";
    });
  });
  list.querySelectorAll("[data-action='delete']").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await fetch(`/api/templates/${btn.dataset.id}`, { method: "DELETE" });
      toast("Template dihapus.");
      if (editingTemplateId === btn.dataset.id) clearTemplateForm();
      loadTemplates();
    });
  });

  const customCount = data.templates.length - 1;
  const atMax = customCount >= 5;
  $("#templates-full-hint").style.display = atMax && !editingTemplateId ? "block" : "none";
  $("#template-form-wrap").style.display = atMax && !editingTemplateId ? "none" : "block";
}

$("#template-save-btn").addEventListener("click", async () => {
  const payload = {
    label: $("#template-label").value.trim(),
    subject: $("#template-subject").value.trim(),
    body: $("#template-body").value,
  };
  if (!payload.body.trim()) {
    toast("Isi email tidak boleh kosong.", true);
    return;
  }

  const url = editingTemplateId ? `/api/templates/${editingTemplateId}` : "/api/templates";
  const method = editingTemplateId ? "PUT" : "POST";
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (res.ok) {
    toast(editingTemplateId ? "Template diperbarui." : "Template ditambahkan.");
    clearTemplateForm();
    loadTemplates();
  } else {
    const data = await res.json().catch(() => ({}));
    toast(data.message || "Gagal menyimpan template.", true);
  }
});

$("#template-cancel-btn").addEventListener("click", clearTemplateForm);

// --- Recruiters ---
async function loadRecruiters() {
  const res = await fetch("/api/recruiters");
  const rows = await res.json();
  const tbody = $("#recruiters-table tbody");
  tbody.innerHTML = "";
  $("#recruiters-empty").style.display = rows.length ? "none" : "block";
  for (const row of rows) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(row.Name)}</td>
      <td>${escapeHtml(row.Company)}</td>
      <td>${escapeHtml(row.Email)}</td>
      <td><span class="delete-link" data-email="${escapeHtml(row.Email)}">Hapus</span></td>
    `;
    tbody.appendChild(tr);
  }
  tbody.querySelectorAll(".delete-link").forEach((link) => {
    link.addEventListener("click", async () => {
      await fetch(`/api/recruiters/${encodeURIComponent(link.dataset.email)}`, { method: "DELETE" });
      toast("Recruiter dihapus.");
      loadRecruiters();
    });
  });
}

$("#add-recruiter-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target;
  const payload = Object.fromEntries(new FormData(form).entries());
  const res = await fetch("/api/recruiters", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (res.ok) {
    toast("Recruiter berhasil ditambahkan.");
    form.reset();
    loadRecruiters();
  } else {
    const data = await res.json().catch(() => ({}));
    toast(data.message || "Gagal menambahkan recruiter.", true);
  }
});

$("#csv-upload-btn").addEventListener("click", async () => {
  const fileInput = $("#csv-file");
  if (!fileInput.files.length) {
    toast("Pilih file CSV dulu.", true);
    return;
  }
  const formData = new FormData();
  formData.append("file", fileInput.files[0]);
  const res = await fetch("/api/recruiters/upload", { method: "POST", body: formData });
  if (res.ok) {
    toast("CSV berhasil diganti.");
    loadRecruiters();
  } else {
    toast("Gagal upload CSV.", true);
  }
});

// --- Campaign ---
let pollTimer = null;

async function refreshCampaignStatus() {
  const res = await fetch("/api/campaign/status");
  const data = await res.json();
  $("#stat-total").textContent = data.summary.total;
  $("#stat-sent").textContent = data.summary.sent;
  $("#stat-failed").textContent = data.summary.failed;
  $("#stat-skipped").textContent = data.summary.skipped;
  $("#log-area").textContent = data.log.length
    ? data.log.map((l) => `[${new Date(l.time).toLocaleTimeString()}] ${l.line}`).join("\n")
    : "Belum ada aktivitas.";
  $("#log-area").scrollTop = $("#log-area").scrollHeight;

  const sendBtn = $("#send-btn");
  sendBtn.disabled = data.running;
  sendBtn.textContent = data.running ? "⏳ Mengirim..." : "🚀 Mulai Kirim Campaign";

  if (data.running && !pollTimer) {
    pollTimer = setInterval(refreshCampaignStatus, 2000);
  } else if (!data.running && pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

$("#send-btn").addEventListener("click", async () => {
  const res = await fetch("/api/campaign/send", { method: "POST" });
  const data = await res.json();
  if (data.started) {
    toast("Campaign dimulai.");
    refreshCampaignStatus();
    if (!pollTimer) pollTimer = setInterval(refreshCampaignStatus, 2000);
  } else {
    toast(data.message || "Tidak bisa memulai.", true);
  }
});

$("#reset-log-btn").addEventListener("click", async () => {
  await fetch("/api/campaign/reset", { method: "POST" });
  toast("Status kirim direset.");
  refreshCampaignStatus();
});

// --- Job Preferences ---
async function loadPrefs() {
  const res = await fetch("/api/job-prefs");
  const data = await res.json();
  const form = $("#prefs-form");
  for (const [key, value] of Object.entries(data)) {
    if (form.elements[key]) form.elements[key].value = value;
  }
}

$("#prefs-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  const res = await fetch("/api/job-prefs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (res.ok) toast("Preferensi berhasil disimpan.");
  else toast("Gagal menyimpan preferensi.", true);
});

// --- Init ---
loadSettings();
loadGoogleStatus();
loadProfiles();
loadTemplates();
loadResumes();
loadRecruiters();
loadPrefs();
refreshCampaignStatus();
