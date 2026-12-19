// JavaScript: สิ่งที่เกิดขึ้นตอนกด

const goalNameInput = document.getElementById("goal-name");
const deadlineInput = document.getElementById("deadline");
const addButton = document.getElementById("add-button");
const goalList = document.getElementById("goal-list");
const totalCount = document.getElementById("total-count");
const doneCount = document.getElementById("done-count");
const loginCard = document.getElementById("login-card");
const addCard = document.getElementById("add-card");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const loginButton = document.getElementById("login-button");
const registerButton = document.getElementById("register-button");
const logoutButton = document.getElementById("logout-button");
const currentUserText = document.getElementById("current-user");

let ownerEmail = "";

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

function makeGoalRow(goal) {
  const item = document.createElement("li");
  item.dataset.id = goal.id;
  item.dataset.owner = goal.owner || "";

  const percent = goal.done ? 100 : 0;

  const row = document.createElement("div");
  row.className = "goal-row";

  const label = document.createElement("span");
  label.textContent = goal.title;

  const percentText = document.createElement("b");
  percentText.textContent = percent + "%";

  row.appendChild(label);

  if (goal.owner !== null && goal.owner !== undefined && goal.owner !== "") {
    const ownerTag = document.createElement("small");
    ownerTag.className = "owner";
    ownerTag.textContent = "👤 " + goal.owner;
    row.appendChild(ownerTag);
  }

  row.appendChild(percentText);

  const bar = document.createElement("div");
  bar.className = "bar";

  const fill = document.createElement("div");
  fill.className = "fill";
  fill.style.width = percent + "%";

  const actions = document.createElement("div");
  actions.className = "actions";

  const doneButton = document.createElement("button");
  doneButton.className = "done-button";
  doneButton.textContent = "+10%";
  if (percent === 100) {
    doneButton.textContent = "ทำแล้ว ✓";
    doneButton.classList.add("done");
  }

  const editButton = document.createElement("button");
  editButton.className = "edit-button";
  editButton.textContent = "แก้ไข";

  const minusButton = document.createElement("button");
  minusButton.className = "minus-button";
  minusButton.textContent = "-10%";

  const deleteButton = document.createElement("button");
  deleteButton.className = "delete-button";
  deleteButton.textContent = "ลบ";

  actions.appendChild(doneButton);
  actions.appendChild(editButton);
  actions.appendChild(minusButton);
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

const categoryOrder = ["เรียน", "สุขภาพ", "งานอดิเรก", "การเงิน", "พัฒนาตนเอง", "อื่นๆ"];

const categoryKeywords = {
  "เรียน": ["อ่าน", "เรียน", "การบ้าน", "สอบ", "ทบทวน", "ภาษา", "คณิต", "วิทย์", "เขียน"],
  "สุขภาพ": ["ดื่มน้ำ", "นอน", "วิ่ง", "ออกกำลัง", "กีฬา", "โยคะ", "เดิน", "สุขภาพ", "ลดน้ำหนัก", "ฟิตเนส"],
  "งานอดิเรก": ["เล่น", "วาดรูป", "ดูหนัง", "ฟังเพลง", "เกม", "ทำอาหาร", "ถ่ายรูป", "ร้องเพลง"],
  "การเงิน": ["ออม", "เงิน", "ลงทุน", "ประหยัด", "งบ", "ขาย", "รายได้"],
  "พัฒนาตนเอง": ["สมาธิ", "พัฒนา", "วางแผน", "สกิล", "คอร์ส"]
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
  return null;
}

const categoryIcons = {
  "เรียน": "📚",
  "สุขภาพ": "💪",
  "งานอดิเรก": "🎨",
  "การเงิน": "💰",
  "พัฒนาตนเอง": "✨",
  "อื่นๆ": "📌"
};

async function loadGoals() {
  const response = await fetch("/api/goals");
  if (!response.ok) {
    return;
  }
  const goals = await response.json();

  goalList.innerHTML = "";

  categoryOrder.forEach(function (category) {
    const group = goals.filter(function (goal) {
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
}

function showLoggedIn(email) {
  ownerEmail = email;
  currentUserText.textContent = "👤 " + email;
  loginCard.style.display = "none";
  addCard.style.display = "block";
  goalList.style.display = "block";
  loadGoals();
}

function showLoggedOut() {
  ownerEmail = "";
  loginCard.style.display = "block";
  addCard.style.display = "none";
  goalList.style.display = "none";
  goalList.innerHTML = "";
}

async function checkLogin() {
  const response = await fetch("/api/me");
  if (response.ok) {
    const user = await response.json();
    showLoggedIn(user.email);
  } else {
    showLoggedOut();
  }
}

checkLogin();

loginButton.addEventListener("click", async function () {
  const response = await callApi("POST", "/api/auth/login", { email: emailInput.value, password: passwordInput.value });
  if (!response.ok) {
    alert("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
    return;
  }
  const user = await response.json();
  emailInput.value = "";
  passwordInput.value = "";
  showLoggedIn(user.email);
});

registerButton.addEventListener("click", async function () {
  const response = await callApi("POST", "/api/auth/register", { email: emailInput.value, password: passwordInput.value });
  if (!response.ok) {
    const data = await response.json().catch(function () {
      return {};
    });
    alert(data.error || "สมัครไม่สำเร็จ");
    return;
  }
  const user = await response.json();
  emailInput.value = "";
  passwordInput.value = "";
  showLoggedIn(user.email);
});

logoutButton.addEventListener("click", async function () {
  await callApi("POST", "/api/auth/logout");
  showLoggedOut();
});

addButton.addEventListener("click", async function () {
  const title = goalNameInput.value.trim();
  if (title === "") {
    return;
  }

  const response = await callApi("POST", "/api/goals", { title: title, category: guessCategory(title), deadline: deadlineInput.value });
  if (!response.ok) {
    return;
  }

  await loadGoals();

  goalNameInput.value = "";
  deadlineInput.value = "";
});

function isNotMine(item) {
  const goalOwner = item.dataset.owner || "";
  return goalOwner !== "" && goalOwner !== ownerEmail;
}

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

  const minusButton = event.target.closest(".minus-button");
  if (minusButton !== null) {
    const item = minusButton.closest("li");
    if (isNotMine(item)) {
      alert("ปรับเปอร์เซ็นต์ได้เฉพาะเป้าหมายของตัวเองนะ");
      return;
    }
    const percentText = item.querySelector("b");
    let percent = parseInt(percentText.textContent, 10);
    const wasDone = percent === 100;
    percent = Math.max(percent - 10, 0);

    percentText.textContent = percent + "%";
    item.querySelector(".fill").style.width = percent + "%";

    if (wasDone) {
      const doneButton = item.querySelector(".done-button");
      doneButton.textContent = "+10%";
      doneButton.classList.remove("done");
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
      if (response.status === 403) {
        alert("ลบได้เฉพาะเป้าหมายของตัวเองนะ");
      }
      return;
    }
    item.remove();
    updateCounts();
    return;
  }

  const button = event.target.closest(".done-button");
  if (button === null || button.classList.contains("done")) {
    return;
  }

  const item = button.closest("li");
  if (isNotMine(item)) {
    alert("ปรับเปอร์เซ็นต์ได้เฉพาะเป้าหมายของตัวเองนะ");
    return;
  }
  const percentText = item.querySelector("b");
  let percent = parseInt(percentText.textContent, 10);
  percent = Math.min(percent + 10, 100);

  percentText.textContent = percent + "%";
  item.querySelector(".fill").style.width = percent + "%";

  if (percent === 100) {
    button.textContent = "ทำแล้ว ✓";
    button.classList.add("done");
    const response = await callApi("PUT", "/api/goals/" + item.dataset.id, { done: true });
    if (response.ok) {
      const updated = await response.json();
      if (updated.completedAt !== null && updated.completedAt !== undefined) {
        item.insertBefore(makeCompletedDate(updated.completedAt), item.querySelector(".bar"));
      }
    }
  }
  updateCounts();
});

const glitterSymbols = ["✦", "✧", "✩", "✪"];
const glitterColors = ["#ff6fae", "#5ac8fa", "#b98ec9", "#79c96b", "#ffd54a", "#dcdce4"];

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
