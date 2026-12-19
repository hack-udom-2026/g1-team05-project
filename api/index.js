import express from "express";
import { createServer } from "node:http";
import { httpServerHandler } from "cloudflare:node";
import { env } from "cloudflare:workers";

const app = express();
app.use(express.json());

let ready;
function ensureTable() {
  if (ready === undefined) {
    ready = env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS goals (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0)"
    ).run();
  }
  return ready;
}

function toGoal(row) {
  return { id: row.id, title: row.title, done: row.done === 1 };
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

  const result = await env.DB.prepare("INSERT INTO goals (title, done) VALUES (?, 0) RETURNING *").bind(title).all();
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
  const title = body.title === undefined ? row.title : String(body.title);
  const done = body.done === undefined ? row.done : body.done ? 1 : 0;

  const result = await env.DB.prepare("UPDATE goals SET title = ?, done = ? WHERE id = ? RETURNING *").bind(title, done, row.id).all();
  res.json(toGoal(result.results[0]));
});

app.delete("/api/goals/:id", async (req, res) => {
  await ensureTable();
  const result = await env.DB.prepare("DELETE FROM goals WHERE id = ?").bind(Number(req.params.id)).run();
  if (result.meta.changes === 0) {
    res.status(404).json({ error: "ไม่พบเป้าหมายนี้" });
    return;
  }
  res.status(204).end();
});

createServer(app).listen(8080);
export default httpServerHandler({ port: 8080 });
