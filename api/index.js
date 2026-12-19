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
    })();
  }
  return ready;
}

function toGoal(row) {
  return { id: row.id, title: row.title, done: row.done === 1, category: row.category || "อื่นๆ", deadline: row.deadline || null, completedAt: row.completed_at || null, owner: row.owner || null };
}

app.get("/api/goals", async (req, res) => {
  await ensureTable();
  const result = await env.DB.prepare("SELECT * FROM goals ORDER BY id").all();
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
  const owner = typeof body.owner === "string" && body.owner.trim() !== "" ? body.owner.trim() : null;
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
  const requester = typeof body.owner === "string" ? body.owner.trim() : "";
  if (body.done !== undefined && goalOwner !== "" && goalOwner !== requester) {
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

  const body = req.body || {};
  const goalOwner = row.owner || "";
  const requester = typeof body.owner === "string" ? body.owner.trim() : "";
  if (goalOwner !== "" && goalOwner !== requester) {
    res.status(403).json({ error: "ลบได้เฉพาะเป้าหมายของตัวเอง" });
    return;
  }

  await env.DB.prepare("DELETE FROM goals WHERE id = ?").bind(row.id).run();
  res.status(204).end();
});

createServer(app).listen(8080);
export default httpServerHandler({ port: 8080 });
