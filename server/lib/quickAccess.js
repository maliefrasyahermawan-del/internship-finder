import { getJobPrefs } from "./config.js";

// TODO: sambungkan ke sumber lowongan asli setelah sumber data dikonfirmasi
// (portal yang mengizinkan scraping sesuai robots.txt/ToS-nya, bukan yang
// punya proteksi anti-bot seperti LinkedIn). Untuk sekarang data di bawah
// ini contoh/demo agar alur Quick Access bisa dicoba end-to-end.
const DEMO_LISTINGS = [
  {
    company: "Contoh Startup A",
    position: "Backend Developer Intern",
    location: "Jakarta",
    deadline: "2026-08-15",
    link: "https://example.com/careers/a",
  },
  {
    company: "Contoh Startup B",
    position: "Data Analyst Intern",
    location: "Remote",
    deadline: "2026-08-01",
    link: "https://example.com/careers/b",
  },
  {
    company: "Contoh Perusahaan C",
    position: "Full Stack Developer Intern",
    location: "Bandung",
    deadline: "2026-08-20",
    link: "https://example.com/careers/c",
  },
];

export async function searchInternships() {
  const prefs = getJobPrefs();
  return {
    isDemo: true,
    prefs,
    listings: DEMO_LISTINGS,
    note: "Sumber lowongan asli belum disambungkan. Atur preferensi di dashboard web, lalu diskusikan sumber data (mis. Kalibrr/Glints/JobStreet) untuk mengaktifkan pencarian sungguhan.",
  };
}
