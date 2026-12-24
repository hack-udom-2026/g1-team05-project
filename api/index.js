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
        "CREATE TABLE IF NOT EXISTS goals (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, category TEXT NOT NULL DEFAULT 'พัฒนาตนเอง', deadline TEXT, completed_at TEXT, owner TEXT)"
      ).run();
      try {
        await env.DB.prepare("ALTER TABLE goals ADD COLUMN category TEXT NOT NULL DEFAULT 'พัฒนาตนเอง'").run();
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
        "CREATE TABLE IF NOT EXISTS students (id INTEGER PRIMARY KEY AUTOINCREMENT, phone TEXT NOT NULL UNIQUE, student_id TEXT NOT NULL, password TEXT)"
      ).run();
      try {
        await env.DB.prepare("ALTER TABLE students ADD COLUMN password TEXT").run();
      } catch (error) {}
      await env.DB.prepare(
        "UPDATE goals SET category = 'พัฒนาตนเอง' WHERE category = 'อื่นๆ'"
      ).run();
    })();
  }
  return ready;
}

function toGoal(row) {
  return { id: row.id, title: row.title, done: row.done === 1, category: row.category || "พัฒนาตนเอง", deadline: row.deadline || null, completedAt: row.completed_at || null, owner: row.owner || null };
}

function getUser(req) {
  const header = req.headers.cookie || "";
  const match = header.match(/(?:^|;\s*)goal_user=([^;]+)/);
  return match === null ? null : decodeURIComponent(match[1]);
}

function sessionCookie(phone) {
  return "goal_user=" + encodeURIComponent(phone) + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000";
}

app.get("/api/goals", async (req, res) => {
  await ensureTable();
  const phone = getUser(req);
  let result;
  if (phone === null) {
    result = { results: [] };
  } else {
    result = await env.DB.prepare("SELECT * FROM goals WHERE owner = ? OR owner IS NULL OR owner = '' ORDER BY id").bind(phone).all();
  }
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

  const category = categories.includes(body.category) ? body.category : "พัฒนาตนเอง";
  const deadline = typeof body.deadline === "string" && body.deadline !== "" ? body.deadline : null;
  const phone = getUser(req);
  if (phone === null) {
    res.status(401).json({ error: "ต้องเข้าสู่ระบบก่อนเพิ่มเป้าหมาย" });
    return;
  }
  const result = await env.DB.prepare("INSERT INTO goals (title, done, category, deadline, owner) VALUES (?, 0, ?, ?, ?) RETURNING *").bind(title, category, deadline, phone).all();
  res.status(201).json(toGoal(result.results[0]));
});

app.put("/api/goals/:id", async (req, res) => {
  await ensureTable();
  const row = await env.DB.prepare("SELECT * FROM goals WHERE id = ?").bind(Number(req.params.id)).first();
  if (row === null) {
    res.status(404).json({ error: "ไม่พบเป้าหมายนี้" });
    return;
  }

  const goalOwner = row.owner || "";
  const phone = getUser(req);
  if (goalOwner !== "" && goalOwner !== phone) {
    res.status(403).json({ error: "แก้ไขได้เฉพาะเป้าหมายของตัวเอง" });
    return;
  }

  const body = req.body || {};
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
  const phone = getUser(req);
  if (goalOwner !== "" && goalOwner !== phone) {
    res.status(403).json({ error: "ลบได้เฉพาะเป้าหมายของตัวเอง" });
    return;
  }

  await env.DB.prepare("DELETE FROM goals WHERE id = ?").bind(row.id).run();
  res.status(204).end();
});

async function hashPassword(phone, password) {
  const data = new TextEncoder().encode("goal-tracker:" + phone + ":" + password);
  const buffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buffer)).map(function (byte) {
    return byte.toString(16).padStart(2, "0");
  }).join("");
}

app.post("/api/auth/register", async (req, res) => {
  await ensureTable();
  const body = req.body || {};
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const studentId = typeof body.studentId === "string" ? body.studentId.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!/^\d{10}$/.test(phone) || !/^\d{4,}$/.test(studentId) || password.length < 4) {
    res.status(400).json({ error: "สมัครต้องกรอกเบอร์โทร 10 หลัก รหัสนักเรียนอย่างน้อย 4 หลัก และรหัสผ่านอย่างน้อย 4 ตัว" });
    return;
  }

  const existing = await env.DB.prepare("SELECT id FROM students WHERE phone = ? OR student_id = ?").bind(phone, studentId).first();
  if (existing !== null) {
    res.status(409).json({ error: "เบอร์โทรหรือรหัสนักเรียนนี้สมัครแล้ว กดเข้าสู่ระบบแทนนะ" });
    return;
  }

  const hash = await hashPassword(phone, password);
  await env.DB.prepare("INSERT INTO students (phone, student_id, password) VALUES (?, ?, ?)").bind(phone, studentId, hash).run();
  res.setHeader("Set-Cookie", sessionCookie(phone));
  res.status(201).json({ phone: phone, studentId: studentId });
});

app.post("/api/auth/login", async (req, res) => {
  await ensureTable();
  const body = req.body || {};
  const identifier = typeof body.identifier === "string" ? body.identifier.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (identifier === "" || password.length < 4) {
    res.status(400).json({ error: "กรอกเบอร์โทรหรือรหัสนักเรียน และรหัสผ่าน 4 ตัวขึ้นไป" });
    return;
  }

  const row = await env.DB.prepare("SELECT * FROM students WHERE phone = ? OR student_id = ?").bind(identifier, identifier).first();
  if (row === null) {
    res.status(401).json({ error: "ยังไม่ได้สมัครสมาชิก กดปุ่มสมัครสมาชิกก่อนนะ" });
    return;
  }

  if (row.password === null || row.password === "") {
    const hash = await hashPassword(row.phone, password);
    await env.DB.prepare("UPDATE students SET password = ? WHERE id = ?").bind(hash, row.id).run();
    res.setHeader("Set-Cookie", sessionCookie(row.phone));
    res.json({ phone: row.phone });
    return;
  }

  const hash = await hashPassword(row.phone, password);
  if (row.password !== hash) {
    res.status(401).json({ error: "รหัสผ่านไม่ถูกต้อง" });
    return;
  }

  res.setHeader("Set-Cookie", sessionCookie(row.phone));
  res.json({ phone: row.phone });
});

app.post("/api/auth/logout", (req, res) => {
  res.setHeader("Set-Cookie", "goal_user=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
  res.status(204).end();
});

app.get("/api/me", (req, res) => {
  const phone = getUser(req);
  if (phone === null) {
    res.status(401).json({ error: "ยังไม่ได้เข้าสู่ระบบ" });
    return;
  }
  res.json({ phone: phone });
});

createServer(app).listen(8080);
export default httpServerHandler({ port: 8080 });
