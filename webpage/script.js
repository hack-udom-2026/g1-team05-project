// JavaScript: สิ่งที่เกิดขึ้นตอนกด

const goalList = document.getElementById("goal-list");
const totalCount = document.getElementById("total-count");
const doneCount = document.getElementById("done-count");
const todayText = document.getElementById("today-text");
const fabAdd = document.getElementById("fab-add");
const hideDoneCheckbox = document.getElementById("hide-done");
const dayGoalsTitle = document.getElementById("day-goals-title");
const dayGoalsList = document.getElementById("day-goals-list");
const loginCard = document.getElementById("login-card");
const addCard = document.getElementById("add-card");
const identifierInput = document.getElementById("identifier");
const passwordInput = document.getElementById("password");
const loginButton = document.getElementById("login-button");
const registerButton = document.getElementById("register-button");
const logoutButton = document.getElementById("logout-button");
const currentUserText = document.getElementById("current-user");

let allGoals = [];
let userPhone = "";

const today = new Date();
todayText.textContent = today.toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const todayIso = isoDate(today.getFullYear(), today.getMonth(), today.getDate());

function updateCounts() {
  const items = goalList.querySelectorAll("li:not(.category-header)");
  let done = 0;
  items.forEach(function (item) {
    if (item.querySelector("b").textContent === "100%") {
      done++;
    }
  });
  totalCount.textContent = "จำนวนเป้าหมายทั้งหมด: " + items.length;
  doneCount.textContent = "ทำสำเร็จ: " + done;
}

async function callApi(method, path, body) {
  const response = await fetch(path, {
    method: method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return response;
}

function formatThaiDate(iso) {
  return new Date(iso + "T00:00:00").toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" });
}

function makeCompletedDate(iso) {
  const doneDate = document.createElement("div");
  doneDate.className = "completed-date";
  doneDate.textContent = "🎉 สำเร็จแล้ว " + formatThaiDate(iso);
  return doneDate;
}

function statusText(percent) {
  if (percent === 100) {
    return "คอมพลีท";
  }
  if (percent > 0) {
    return "กำลังทำ";
  }
  return "ยังไม่เริ่ม";
}

function setStatus(item, percent) {
  const status = item.querySelector(".status");
  status.textContent = statusText(percent);
  status.dataset.status = percent === 100 ? "done" : percent > 0 ? "doing" : "todo";
  item.querySelector("b").textContent = percent + "%";
  item.querySelector(".fill").style.width = percent + "%";
}

function makeGoalRow(goal) {
  const item = document.createElement("li");
  item.dataset.id = goal.id;

  const percent = goal.done ? 100 : 0;

  const row = document.createElement("div");
  row.className = "goal-row";

  const label = document.createElement("span");
  label.textContent = goal.title;

  const status = document.createElement("small");
  status.className = "status";
  status.textContent = statusText(percent);
  status.dataset.status = percent === 100 ? "done" : percent > 0 ? "doing" : "todo";

  const percentText = document.createElement("b");
  percentText.textContent = percent + "%";

  row.appendChild(label);
  row.appendChild(status);
  row.appendChild(percentText);

  const bar = document.createElement("div");
  bar.className = "bar";

  const fill = document.createElement("div");
  fill.className = "fill";
  fill.style.width = percent + "%";

  const actions = document.createElement("div");
  actions.className = "actions";

  const completeButton = document.createElement("button");
  completeButton.className = "complete-button";
  completeButton.textContent = "✓ เสร็จแล้ว";
  if (percent === 100) {
    completeButton.textContent = "คอมพลีท ✓";
    completeButton.classList.add("done");
  }

  const editButton = document.createElement("button");
  editButton.className = "edit-button";
  editButton.textContent = "แก้ไข";

  const fiftyButton = document.createElement("button");
  fiftyButton.className = "fifty-button";
  fiftyButton.textContent = "50%";

  const deleteButton = document.createElement("button");
  deleteButton.className = "delete-button";
  deleteButton.textContent = "ลบ";

  actions.appendChild(completeButton);
  actions.appendChild(editButton);
  actions.appendChild(fiftyButton);
  actions.appendChild(deleteButton);

  bar.appendChild(fill);
  item.appendChild(row);

  if (goal.deadline !== null && goal.deadline !== undefined && goal.deadline !== "") {
    const deadlineText = document.createElement("div");
    deadlineText.className = "deadline";
    deadlineText.textContent = "📅 " + formatThaiDate(goal.deadline);
    item.appendChild(deadlineText);
  }

  if (goal.completedAt !== null && goal.completedAt !== undefined) {
    item.appendChild(makeCompletedDate(goal.completedAt));
  }

  item.appendChild(bar);
  item.appendChild(actions);
  return item;
}

const categoryOrder = ["เรียน", "สุขภาพ", "งานอดิเรก", "การเงิน", "พัฒนาตนเอง"];

const categoryKeywords = {
  "เรียน": ["อ่าน", "เรียน", "การบ้าน", "สอบ", "ทบทวน", "ภาษา", "คณิต", "วิทย์", "เขียน", "ศึกษา", "คำศัพท์", "ติว", "รายงาน", "โปรเจกต์"],
  "สุขภาพ": ["ดื่มน้ำ", "นอน", "วิ่ง", "ออกกำลัง", "กีฬา", "โยคะ", "เดิน", "สุขภาพ", "ลดน้ำหนัก", "ฟิตเนส", "อาหาร", "กิน", "พักผ่อน", "ฟิต"],
  "งานอดิเรก": ["เล่น", "วาดรูป", "ดูหนัง", "ฟังเพลง", "เกม", "ทำอาหาร", "ถ่ายรูป", "ร้องเพลง", "กีตาร์", "ดนตรี", "ปลูกต้นไม้"],
  "การเงิน": ["ออม", "เงิน", "ลงทุน", "ประหยัด", "งบ", "ขาย", "รายได้", "บัญชี", "ธนาคาร"],
  "พัฒนาตนเอง": ["สมาธิ", "พัฒนา", "วางแผน", "สกิล", "คอร์ส", "นิสัย", "ฝึก", "ไดอารี่"]
};

function guessCategory(title) {
  for (const category of categoryOrder) {
    const keywords = categoryKeywords[category];
    if (keywords !== undefined && keywords.some(function (keyword) {
      return title.includes(keyword);
    })) {
      return category;
    }
  }
  return "พัฒนาตนเอง";
}

const categoryIcons = {
  "เรียน": "📚",
  "สุขภาพ": "💪",
  "งานอดิเรก": "🎨",
  "การเงิน": "💰",
  "พัฒนาตนเอง": "✨"
};

function isoDate(year, month, day) {
  return year + "-" + String(month + 1).padStart(2, "0") + "-" + String(day).padStart(2, "0");
}

function renderDayGoals() {
  dayGoalsTitle.textContent = "📌 วันนี้ต้องทำอะไร";
  const items = allGoals.filter(function (goal) {
    return goal.deadline === todayIso;
  });

  dayGoalsList.innerHTML = "";
  if (items.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "ไม่มีเป้าหมายสำหรับวันนี้";
    dayGoalsList.appendChild(empty);
    return;
  }

  items.forEach(function (goal) {
    const line = document.createElement("div");
    line.className = "day-goal-row";

    const name = document.createElement("span");
    name.textContent = goal.title;

    const status = document.createElement("small");
    status.className = "status";
    if (goal.done) {
      status.textContent = "คอมพลีท ✓";
      status.dataset.status = "done";
    } else {
      status.textContent = "ยังไม่เสร็จ";
      status.dataset.status = "todo";
    }

    line.appendChild(name);
    line.appendChild(status);
    dayGoalsList.appendChild(line);
  });
}

fabAdd.addEventListener("click", async function () {
  const title = prompt("ชื่อเป้าหมายที่อยากเพิ่ม");
  if (title === null || title.trim() === "") {
    return;
  }
  const response = await callApi("POST", "/api/goals", { title: title.trim(), category: guessCategory(title.trim()), deadline: todayIso });
  if (!response.ok) {
    return;
  }
  await loadGoals();
});

async function loadGoals() {
  const response = await fetch("/api/goals");
  if (!response.ok) {
    return;
  }
  const goals = await response.json();
  allGoals = goals;
  const shown = hideDoneCheckbox.checked ? goals.filter(function (goal) {
    return !goal.done;
  }) : goals;

  goalList.innerHTML = "";

  categoryOrder.forEach(function (category) {
    const group = shown.filter(function (goal) {
      return goal.category === category;
    });
    if (group.length === 0) {
      return;
    }

    const header = document.createElement("li");
    header.className = "category-header";
    header.dataset.category = category;
    header.textContent = categoryIcons[category] + " " + category;
    goalList.appendChild(header);

    group.forEach(function (goal) {
      goalList.appendChild(makeGoalRow(goal));
    });
  });

  updateCounts();
  renderDayGoals();
}

function showLoggedIn(phone) {
  userPhone = phone;
  currentUserText.textContent = "👤 " + phone;
  loginCard.style.display = "none";
  addCard.style.display = "block";
  goalList.style.display = "block";
  fabAdd.style.display = "block";
  loadGoals();
}

function showLoggedOut() {
  userPhone = "";
  currentUserText.textContent = "ยังไม่ได้เข้าสู่ระบบ";
  loginCard.style.display = "block";
  addCard.style.display = "none";
  goalList.style.display = "none";
  fabAdd.style.display = "none";
  goalList.innerHTML = "";
  allGoals = [];
  updateCounts();
  renderDayGoals();
}

async function checkLogin() {
  const response = await fetch("/api/me");
  if (response.ok) {
    const user = await response.json();
    showLoggedIn(user.phone);
  } else {
    showLoggedOut();
  }
}

checkLogin();

loginButton.addEventListener("click", async function () {
  const response = await callApi("POST", "/api/auth/login", { identifier: identifierInput.value, password: passwordInput.value });
  if (!response.ok) {
    const data = await response.json().catch(function () {
      return {};
    });
    alert(data.error || "เข้าสู่ระบบไม่สำเร็จ");
    return;
  }
  const user = await response.json();
  identifierInput.value = "";
  passwordInput.value = "";
  showLoggedIn(user.phone);
});

registerButton.addEventListener("click", async function () {
  const identifier = identifierInput.value.trim();
  const password = passwordInput.value;
  if (identifier === "" || password.length < 4) {
    alert("กรอกเบอร์โทรหรือรหัสนักเรียน พร้อมรหัสผ่าน 4 ตัวขึ้นไปก่อนนะ");
    return;
  }

  let phone = "";
  let studentId = "";
  if (/^\d{10}$/.test(identifier)) {
    phone = identifier;
    studentId = prompt("กรอกเบอร์โทรแล้ว ยืนยันรหัสนักเรียนของเธอด้วย");
  } else {
    studentId = identifier;
    phone = prompt("กรอกรหัสนักเรียนแล้ว ยืนยันเบอร์โทร 10 หลักของเธอด้วย");
  }
  if (phone === null || studentId === null) {
    return;
  }
  phone = phone.trim();
  studentId = studentId.trim();

  const response = await callApi("POST", "/api/auth/register", { phone: phone, studentId: studentId, password: password });
  if (!response.ok) {
    const data = await response.json().catch(function () {
      return {};
    });
    alert(data.error || "สมัครไม่สำเร็จ");
    return;
  }
  const user = await response.json();
  identifierInput.value = "";
  passwordInput.value = "";
  showLoggedIn(user.phone);
});

logoutButton.addEventListener("click", async function () {
  await callApi("POST", "/api/auth/logout");
  showLoggedOut();
});

goalList.addEventListener("click", async function (event) {
  const editButton = event.target.closest(".edit-button");
  if (editButton !== null) {
    const item = editButton.closest("li");
    const name = prompt("ชื่อเป้าหมายใหม่", item.querySelector("span").textContent);
    if (name === null || name.trim() === "") {
      return;
    }

    const response = await callApi("PUT", "/api/goals/" + item.dataset.id, { title: name.trim() });
    if (!response.ok) {
      return;
    }
    item.querySelector("span").textContent = name.trim();
    return;
  }

  const completeButton = event.target.closest(".complete-button");
  if (completeButton !== null) {
    if (completeButton.classList.contains("done")) {
      return;
    }
    const item = completeButton.closest("li");
    setStatus(item, 100);
    completeButton.textContent = "คอมพลีท ✓";
    completeButton.classList.add("done");
    const response = await callApi("PUT", "/api/goals/" + item.dataset.id, { done: true });
    if (response.ok) {
      const updated = await response.json();
      if (updated.completedAt !== null && updated.completedAt !== undefined) {
        item.insertBefore(makeCompletedDate(updated.completedAt), item.querySelector(".bar"));
      }
    }
    updateCounts();
    return;
  }

  const fiftyButton = event.target.closest(".fifty-button");
  if (fiftyButton !== null) {
    const item = fiftyButton.closest("li");
    const wasDone = parseInt(item.querySelector("b").textContent, 10) === 100;
    setStatus(item, 50);
    if (wasDone) {
      const completeButton = item.querySelector(".complete-button");
      completeButton.textContent = "✓ เสร็จแล้ว";
      completeButton.classList.remove("done");
      const doneDate = item.querySelector(".completed-date");
      if (doneDate !== null) {
        doneDate.remove();
      }
      await callApi("PUT", "/api/goals/" + item.dataset.id, { done: false });
    }
    updateCounts();
    return;
  }

  const deleteButton = event.target.closest(".delete-button");
  if (deleteButton !== null) {
    const item = deleteButton.closest("li");
    const response = await callApi("DELETE", "/api/goals/" + item.dataset.id);
    if (!response.ok) {
      return;
    }
    item.remove();
    updateCounts();
    return;
  }
});

const pages = {
  home: document.getElementById("page-home"),
  stats: document.getElementById("page-stats"),
  settings: document.getElementById("page-settings")
};

const bottomMenu = document.getElementById("bottom-menu");

function renderStats() {
  const total = allGoals.length;
  const done = allGoals.filter(function (goal) {
    return goal.done;
  }).length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  document.getElementById("stats-total").textContent = "จำนวนเป้าหมายทั้งหมด: " + total;
  document.getElementById("stats-done").textContent = "ทำสำเร็จ: " + done;
  document.getElementById("stats-not-done").textContent = "กำลังทำ: " + (total - done);
  document.getElementById("stats-percent").textContent = "ความสำเร็จรวม: " + percent + "%";
  document.getElementById("stats-fill").style.width = percent + "%";

  const box = document.getElementById("stats-categories");
  box.innerHTML = "";
  categoryOrder.forEach(function (category) {
    const group = allGoals.filter(function (goal) {
      return goal.category === category;
    });
    if (group.length === 0) {
      return;
    }
    const groupDone = group.filter(function (goal) {
      return goal.done;
    }).length;
    const groupPercent = Math.round((groupDone / group.length) * 100);

    const row = document.createElement("div");
    row.className = "stat-row";

    const top = document.createElement("div");
    top.className = "stat-row-top";
    const name = document.createElement("span");
    name.textContent = categoryIcons[category] + " " + category;
    const count = document.createElement("b");
    count.textContent = groupDone + "/" + group.length;
    top.appendChild(name);
    top.appendChild(count);

    const bar = document.createElement("div");
    bar.className = "bar";
    const fill = document.createElement("div");
    fill.className = "fill";
    fill.style.width = groupPercent + "%";
    bar.appendChild(fill);

    row.appendChild(top);
    row.appendChild(bar);
    box.appendChild(row);
  });
}

function showPage(name) {
  Object.keys(pages).forEach(function (key) {
    pages[key].classList.toggle("active", key === name);
  });
  bottomMenu.querySelectorAll(".menu-item").forEach(function (button) {
    button.classList.toggle("active", button.dataset.page === name);
  });
  if (name === "stats") {
    renderStats();
  }
}

bottomMenu.addEventListener("click", function (event) {
  const item = event.target.closest(".menu-item");
  if (item === null) {
    return;
  }
  showPage(item.dataset.page);
});

hideDoneCheckbox.addEventListener("change", function () {
  loadGoals();
});

const glitterSymbols = ["✦", "✧", "✩", "✪"];
const glitterColors = ["#7fb3e8", "#a8ccf0", "#5b8fc9", "#c9dff5", "#4a86c9", "#8fb6e0"];

for (let i = 0; i < 24; i++) {
  const sparkle = document.createElement("span");
  sparkle.className = "glitter";
  sparkle.textContent = glitterSymbols[Math.floor(Math.random() * glitterSymbols.length)];
  sparkle.style.color = glitterColors[Math.floor(Math.random() * glitterColors.length)];
  sparkle.style.left = Math.random() * 100 + "vw";
  sparkle.style.top = Math.random() * 100 + "vh";
  sparkle.style.fontSize = 12 + Math.random() * 14 + "px";
  sparkle.style.animationDuration = 1.5 + Math.random() * 2 + "s";
  sparkle.style.animationDelay = Math.random() * 3 + "s";
  document.body.appendChild(sparkle);
}
