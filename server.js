import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import cookieParser from "cookie-parser";
import csurf from "csurf";
import path from "path";
import { fileURLToPath } from "url";
import pg from "pg";

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable("x-powered-by");

// Render خلف Proxy (مهم للـ IP والكوكيز/HTTPS)
app.set("trust proxy", 1); // Express behind proxies :contentReference[oaicite:1]{index=1}

// Security headers
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        "default-src": ["'self'"],
        "script-src": ["'self'"],
        "style-src": ["'self'", "'unsafe-inline'"],
        "img-src": ["'self'", "data:"],
        "object-src": ["'none'"],
        "base-uri": ["'self'"],
        "frame-ancestors": ["'none'"],
        "form-action": ["'self'"]
      }
    }
  })
);

// Rate limit
app.use(
  rateLimit({
    windowMs: 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false
  })
);

app.use(express.urlencoded({ extended: false, limit: "16kb" }));
app.use(express.json({ limit: "16kb" }));
app.use(cookieParser());

// Static files
app.use(express.static(path.join(__dirname, "public"), { extensions: ["html"] }));
app.get("/", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

// Postgres (Render يوفّر DATABASE_URL عند الربط)
if (!process.env.DATABASE_URL) {
  console.error("Missing DATABASE_URL env var");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // كثيرًا تحتاج SSL مع قواعد بيانات مُدارة
  ssl: { rejectUnauthorized: false } // :contentReference[oaicite:2]{index=2}
});

// إنشاء الجدول عند الإقلاع
async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS submissions (
      id SERIAL PRIMARY KEY,
      email TEXT NOT NULL,
      note TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}
initDb().catch((e) => {
  console.error("DB init failed:", e);
  process.exit(1);
});

// CSRF cookie (Render HTTPS)
const csrfProtection = csurf({
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: true
  }
});

app.get("/api/csrf", csrfProtection, (req, res) => {
  res.json({ csrfToken: req.csrfToken() });
});

// حفظ بيانات غير حساسة فقط (email + note)
app.post("/api/submit", csrfProtection, async (req, res) => {
  try {
    const { email, note } = req.body || {};
    if (!email || !note) return res.status(400).json({ ok: false, msg: "Missing fields" });

    const e = String(email).trim().toLowerCase();
    const n = String(note).trim();

    if (e.length > 120 || n.length > 200) return res.status(400).json({ ok: false, msg: "Too long" });

    await pool.query("INSERT INTO submissions (email, note) VALUES ($1, $2)", [e, n]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, msg: "Server error" });
  }
});

// للتأكد بعد الرفع (اختياري)
app.get("/api/submissions", async (req, res) => {
  const r = await pool.query(
    "SELECT id, email, note, created_at FROM submissions ORDER BY id DESC LIMIT 50"
  );
  res.json({ ok: true, rows: r.rows });
});

// Render يمرّر PORT لازم تستخدمه
const PORT = process.env.PORT || 3000; // :contentReference[oaicite:3]{index=3}
app.listen(PORT, () => console.log(`Listening on ${PORT}`));