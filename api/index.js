import express from "express";
import { createServer } from "node:http";
import { httpServerHandler } from "cloudflare:node";
import { env } from "cloudflare:workers";

const app = express();
app.use(express.json());

let goals = [
  { id: 1, title: "อ่านหนังสือ 20 เล่ม", done: false },
  { id: 2, title: "ออกกำลังกายทุกวัน", done: false },
  { id: 3, title: "เรียนภาษาอังกฤษ", done: false },
];
let nextId = 4;

app.get("/api/goals", (req, res) => {
  res.json(goals);
});

app.post("/api/goals", (req, res) => {
  const body = req.body || {};
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (title === "") {
    res.status(400).json({ error: "title ห้ามเป็นค่าว่าง" });
    return;
  }

  const goal = { id: nextId, title: title, done: false };
  nextId = nextId + 1;
  goals.push(goal);
  res.status(201).json(goal);
});

app.put("/api/goals/:id", (req, res) => {
  const goal = goals.find((item) => item.id === Number(req.params.id));
  if (goal === undefined) {
    res.status(404).json({ error: "ไม่พบเป้าหมายนี้" });
    return;
  }

  const body = req.body || {};
  if (body.title !== undefined) {
    goal.title = String(body.title);
  }
  if (body.done !== undefined) {
    goal.done = Boolean(body.done);
  }
  res.json(goal);
});

app.delete("/api/goals/:id", (req, res) => {
  const index = goals.findIndex((item) => item.id === Number(req.params.id));
  if (index === -1) {
    res.status(404).json({ error: "ไม่พบเป้าหมายนี้" });
    return;
  }

  goals.splice(index, 1);
  res.status(204).end();
});

createServer(app).listen(8080);
export default httpServerHandler({ port: 8080 });
