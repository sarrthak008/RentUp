import cookieParser from "cookie-parser";
import "dotenv/config";
import express from "express";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;
const ADMIN_KEY = process.env.ADMIN_KEY;

if (!JWT_SECRET || !ADMIN_KEY) {
  console.error("Missing JWT_SECRET or ADMIN_KEY in .env");
  process.exit(1);
}

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Helper to mint a license
function generateLicense(days) {
  const isPermanent = !days;
  const options = isPermanent ? {} : { expiresIn: `${Number(days)}d` };
  const plan = isPermanent ? "permanent" : "timed";

  const licenseKey = jwt.sign(
    {
      jti: crypto.randomUUID(),
      type: "license",
      plan,
    },
    JWT_SECRET,
    options
  );
  const decoded = jwt.decode(licenseKey);

  return {
    licenseKey,
    plan,
    expiresAt: decoded.exp ? new Date(decoded.exp * 1000).toISOString() : null,
  };
}

// Middleware to protect admin UI routes
function requireAdminUI(req, res, next) {
  if (req.cookies.admin_key !== ADMIN_KEY) {
    return res.redirect("/admin/login");
  }
  next();
}

// ---------- EJS UI ROUTES ----------

app.get("/", (req, res) => res.redirect("/admin"));

app.get("/admin/login", (req, res) => {
  if (req.cookies.admin_key === ADMIN_KEY) {
    return res.redirect("/admin");
  }
  res.render("login", { error: null });
});

app.post("/admin/login", (req, res) => {
  const { adminKey } = req.body;
  if (adminKey !== ADMIN_KEY) {
    return res.status(401).render("login", { error: "Invalid Admin Key" });
  }

  res.cookie("admin_key", adminKey, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 12, // 12 hours
  });
  return res.redirect("/admin");
});

app.post("/admin/logout", (req, res) => {
  res.clearCookie("admin_key");
  res.redirect("/admin/login");
});

app.get("/admin", requireAdminUI, (req, res) => {
  res.render("dashboard", { created: null, error: null });
});

app.post("/admin/create", requireAdminUI, (req, res) => {
  try {
    const { planType, days } = req.body;

    if (planType === "timed") {
      const numDays = Number(days);
      if (!Number.isFinite(numDays) || numDays <= 0) {
        return res.status(400).render("dashboard", {
          created: null,
          error: "Please enter a valid number of days (1 or more).",
        });
      }
      const created = generateLicense(numDays);
      return res.render("dashboard", { created, error: null });
    }

    const created = generateLicense(null);
    return res.render("dashboard", { created, error: null });
  } catch (error) {
    return res.status(500).render("dashboard", {
      created: null,
      error: error.message || "Failed to generate license",
    });
  }
});

// ---------- JSON API ROUTES ----------

app.get("/api/health", (req, res) => {
  return res.status(200).json({
    message: "server is running healthy",
    data: [],
    success: true,
  });
});

app.post("/api/admin/license", (req, res) => {
  try {
    if (req.headers["x-admin-key"] !== ADMIN_KEY) {
      return res.status(401).json({ message: "not allowed", data: [], success: false });
    }

    const { days } = req.body || {};
    if (days !== undefined && (!Number.isFinite(Number(days)) || Number(days) <= 0)) {
      return res.status(400).json({
        message: "days must be a positive number",
        data: [],
        success: false,
      });
    }

    const data = generateLicense(days);
    return res.status(200).json({
      message: "license created",
      data,
      success: true,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "could not create license",
      data: [],
      success: false,
    });
  }
});

app.post("/api/license/verify", (req, res) => {
  try {
    const { licenseKey } = req.body || {};
    if (!licenseKey) {
      return res.status(400).json({
        message: "licenseKey is required",
        data: [],
        success: false,
      });
    }

    const payload = jwt.verify(licenseKey, JWT_SECRET);

    return res.status(200).json({
      message: "license is valid",
      data: {
        plan: payload.plan,
        expiresAt: payload.exp ? new Date(payload.exp * 1000).toISOString() : null,
      },
      success: true,
    });
  } catch (error) {
    const expired = error.name === "TokenExpiredError";
    return res.status(403).json({
      message: expired ? "License expired" : "Invalid license",
      data: [],
      success: false,
    });
  }
});

app.listen(PORT, () => {
  console.log(`RentUp license system running on http://localhost:${PORT}/admin`);
});