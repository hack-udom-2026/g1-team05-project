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

addButton.addEventListener("click", function () {
  const name = goalNameInput.value.trim();
  if (name === "") {
    return;
  }

  const item = document.createElement("li");

  const row = document.createElement("div");
  row.className = "goal-row";

  const label = document.createElement("span");
  label.textContent = name;

  const percent = document.createElement("b");
  percent.textContent = "0%";

  row.appendChild(label);
  row.appendChild(percent);

  const bar = document.createElement("div");
  bar.className = "bar";

  const fill = document.createElement("div");
  fill.className = "fill";
  fill.style.width = "0%";

  const actions = document.createElement("div");
  actions.className = "actions";

  const doneButton = document.createElement("button");
  doneButton.className = "done-button";
  doneButton.textContent = "+10%";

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
  goalList.appendChild(item);

  goalNameInput.value = "";
  categoryInput.value = "หมวดหมู่";
  deadlineInput.value = "";
  updateCounts();
});

goalList.addEventListener("click", function (event) {
  const editButton = event.target.closest(".edit-button");
  if (editButton !== null) {
    const item = editButton.closest("li");
    const name = prompt("ชื่อเป้าหมายใหม่", item.querySelector("span").textContent);
    if (name !== null && name.trim() !== "") {
      item.querySelector("span").textContent = name.trim();
    }
    return;
  }

  const deleteButton = event.target.closest(".delete-button");
  if (deleteButton !== null) {
    deleteButton.closest("li").remove();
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
  }
  updateCounts();
});
