import express from "express";
import { createServer } from "node:http";
import { httpServerHandler } from "cloudflare:node";
import { env } from "cloudflare:workers";

const app = express();
app.use(express.json());

const categories = ["เรียน", "สุขภาพ", "งานอดิเรก", "การเงิน", "พัฒนาตนเอง"];

let ready;
function ensureTable() {
  if (ready === undefined) {
    ready = (async () => {
      await env.DB.prepare(
        "CREATE TABLE IF NOT EXISTS goals (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, category TEXT NOT NULL DEFAULT 'อื่นๆ', deadline TEXT, completed_at TEXT, owner TEXT)"
      ).run();
      try {
        await env.DB.prepare("ALTER TABLE goals ADD COLUMN category TEXT NOT NULL DEFAULT 'อื่นๆ'").run();
      } catch (error) {}
      try {
        await env.DB.prepare("ALTER TABLE goals ADD COLUMN deadline TEXT").run();
      } catch (error) {}
      try {
        await env.DB.prepare("ALTER TABLE goals ADD COLUMN completed_at TEXT").run();
      } catch (error) {}
      try {
        await env.DB.prepare("ALTER TABLE goals ADD COLUMN owner TEXT").run();
      } catch (error) {}
      await env.DB.prepare(
        "CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL)"
      ).run();
    })();
  }
  return ready;
}

function toGoal(row) {
  return { id: row.id, title: row.title, done: row.done === 1, category: row.category || "อื่นๆ", deadline: row.deadline || null, completedAt: row.completed_at || null, owner: row.owner || null };
}

function getEmail(req) {
  const header = req.headers.cookie || "";
  const match = header.match(/(?:^|;\s*)goal_user=([^;]+)/);
  return match === null ? null : decodeURIComponent(match[1]);
}

function sessionCookie(email) {
  return "goal_user=" + encodeURIComponent(email) + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000";
}

async function hashPassword(email, password) {
  const data = new TextEncoder().encode("goal-tracker:" + email + ":" + password);
  const buffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buffer)).map(function (byte) {
    return byte.toString(16).padStart(2, "0");
  }).join("");
}

app.get("/api/goals", async (req, res) => {
  await ensureTable();
  const email = getEmail(req);
  if (email === null) {
    res.status(401).json({ error: "ยังไม่ได้เข้าสู่ระบบ" });
    return;
  }
  const result = await env.DB.prepare("SELECT * FROM goals WHERE owner = ? ORDER BY id").bind(email).all();
  res.json(result.results.map(toGoal));
});

app.post("/api/goals", async (req, res) => {
  await ensureTable();
  const body = req.body || {};
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (title === "") {
    res.status(400).json({ error: "title ห้ามเป็นค่าว่าง" });
    return;
  }

  const category = categories.includes(body.category) ? body.category : "อื่นๆ";
  const deadline = typeof body.deadline === "string" && body.deadline !== "" ? body.deadline : null;
  const owner = getEmail(req);
  if (owner === null) {
    res.status(401).json({ error: "ต้องเข้าสู่ระบบก่อนเพิ่มเป้าหมาย" });
    return;
  }
  const result = await env.DB.prepare("INSERT INTO goals (title, done, category, deadline, owner) VALUES (?, 0, ?, ?, ?) RETURNING *").bind(title, category, deadline, owner).all();
  res.status(201).json(toGoal(result.results[0]));
});

app.put("/api/goals/:id", async (req, res) => {
  await ensureTable();
  const row = await env.DB.prepare("SELECT * FROM goals WHERE id = ?").bind(Number(req.params.id)).first();
  if (row === null) {
    res.status(404).json({ error: "ไม่พบเป้าหมายนี้" });
    return;
  }

  const body = req.body || {};
  const goalOwner = row.owner || "";
  if (body.done !== undefined && goalOwner !== "" && goalOwner !== getEmail(req)) {
    res.status(403).json({ error: "ปรับเปอร์เซ็นต์ได้เฉพาะเป้าหมายของตัวเอง" });
    return;
  }

  const title = body.title === undefined ? row.title : String(body.title);
  const done = body.done === undefined ? row.done : body.done ? 1 : 0;
  let completedAt = row.completed_at;
  if (body.done !== undefined) {
    completedAt = done === 1 ? new Date().toISOString().slice(0, 10) : null;
  }

  const result = await env.DB.prepare("UPDATE goals SET title = ?, done = ?, completed_at = ? WHERE id = ? RETURNING *").bind(title, done, completedAt, row.id).all();
  res.json(toGoal(result.results[0]));
});

app.delete("/api/goals/:id", async (req, res) => {
  await ensureTable();
  const row = await env.DB.prepare("SELECT * FROM goals WHERE id = ?").bind(Number(req.params.id)).first();
  if (row === null) {
    res.status(404).json({ error: "ไม่พบเป้าหมายนี้" });
    return;
  }

  const goalOwner = row.owner || "";
  if (goalOwner !== "" && goalOwner !== getEmail(req)) {
    res.status(403).json({ error: "ลบได้เฉพาะเป้าหมายของตัวเอง" });
    return;
  }

  await env.DB.prepare("DELETE FROM goals WHERE id = ?").bind(row.id).run();
  res.status(204).end();
});

app.post("/api/auth/register", async (req, res) => {
  await ensureTable();
  const body = req.body || {};
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (email === "" || !email.includes("@") || password.length < 4) {
    res.status(400).json({ error: "อีเมลไม่ถูกต้อง หรือรหัสผ่านต้องยาว 4 ตัวขึ้นไป" });
    return;
  }

  const existing = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
  if (existing !== null) {
    res.status(409).json({ error: "อีเมลนี้ถูกสมัครแล้ว" });
    return;
  }

  const hash = await hashPassword(email, password);
  await env.DB.prepare("INSERT INTO users (email, password_hash) VALUES (?, ?)").bind(email, hash).run();
  res.setHeader("Set-Cookie", sessionCookie(email));
  res.status(201).json({ email: email });
});

app.post("/api/auth/login", async (req, res) => {
  await ensureTable();
  const body = req.body || {};
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  const row = await env.DB.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();
  const hash = await hashPassword(email, password);
  if (row === null || row.password_hash !== hash) {
    res.status(401).json({ error: "อีเมลหรือรหัสผ่านไม่ถูกต้อง" });
    return;
  }

  res.setHeader("Set-Cookie", sessionCookie(email));
  res.json({ email: email });
});

app.post("/api/auth/logout", (req, res) => {
  res.setHeader("Set-Cookie", "goal_user=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
  res.status(204).end();
});

app.get("/api/me", (req, res) => {
  const email = getEmail(req);
  if (email === null) {
    res.status(401).json({ error: "ยังไม่ได้เข้าสู่ระบบ" });
    return;
  }
  res.json({ email: email });
});

createServer(app).listen(8080);
export default httpServerHandler({ port: 8080 });
