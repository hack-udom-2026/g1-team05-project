// JavaScript: สิ่งที่เกิดขึ้นตอนกด

const goalNameInput = document.getElementById("goal-name");
const categoryInput = document.getElementById("category");
const deadlineInput = document.getElementById("deadline");
const addButton = document.getElementById("add-button");
const goalList = document.getElementById("goal-list");
const totalCount = document.getElementById("total-count");
const doneCount = document.getElementById("done-count");

function updateCounts() {
  const items = goalList.querySelectorAll("li");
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

function makeGoalRow(goal) {
  const item = document.createElement("li");
  item.dataset.id = goal.id;

  const percent = goal.done ? 100 : 0;

  const row = document.createElement("div");
  row.className = "goal-row";

  const label = document.createElement("span");
  label.textContent = goal.title;

  const percentText = document.createElement("b");
  percentText.textContent = percent + "%";

  row.appendChild(label);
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

  const deleteButton = document.createElement("button");
  deleteButton.className = "delete-button";
  deleteButton.textContent = "ลบ";

  actions.appendChild(doneButton);
  actions.appendChild(editButton);
  actions.appendChild(deleteButton);

  bar.appendChild(fill);
  item.appendChild(row);
  item.appendChild(bar);
  item.appendChild(actions);
  return item;
}

async function loadGoals() {
  const response = await fetch("/api/goals");
  const goals = await response.json();
  goals.forEach(function (goal) {
    goalList.appendChild(makeGoalRow(goal));
  });
  updateCounts();
}

loadGoals();

addButton.addEventListener("click", async function () {
  const title = goalNameInput.value.trim();
  if (title === "") {
    return;
  }

  const response = await callApi("POST", "/api/goals", { title: title });
  if (!response.ok) {
    return;
  }

  const goal = await response.json();
  goalList.appendChild(makeGoalRow(goal));

  goalNameInput.value = "";
  categoryInput.value = "หมวดหมู่";
  deadlineInput.value = "";
  updateCounts();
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

  const button = event.target.closest(".done-button");
  if (button === null || button.classList.contains("done")) {
    return;
  }

  const item = button.closest("li");
  const percentText = item.querySelector("b");
  let percent = parseInt(percentText.textContent, 10);
  percent = Math.min(percent + 10, 100);

  percentText.textContent = percent + "%";
  item.querySelector(".fill").style.width = percent + "%";

  if (percent === 100) {
    button.textContent = "ทำแล้ว ✓";
    button.classList.add("done");
    await callApi("PUT", "/api/goals/" + item.dataset.id, { done: true });
  }
  updateCounts();
});
