/* ===========================================================
   Focus Board — app logic
   State shape per task:
   { id, title, completed, priority, category, dueDate, createdAt }
   =========================================================== */

(function () {
  "use strict";

  const STORAGE_KEY = "focusboard.tasks.v1";

  /* ---------- DOM references ---------- */
  const form = document.getElementById("task-form");
  const input = document.getElementById("task-input");
  const inputError = document.getElementById("input-error");
  const toggleDetailsBtn = document.getElementById("toggle-details");
  const detailsRow = document.getElementById("details-row");
  const dateField = document.getElementById("task-date");
  const priorityField = document.getElementById("task-priority");
  const categoryField = document.getElementById("task-category");

  const tabs = Array.from(document.querySelectorAll(".tab"));
  const searchInput = document.getElementById("search-input");
  const clearCompletedBtn = document.getElementById("clear-completed");

  const taskList = document.getElementById("task-list");
  const emptyState = document.getElementById("empty-state");
  const emptyStateText = document.getElementById("empty-state__text");
  const counter = document.getElementById("counter");
  const template = document.getElementById("task-template");

  /* ---------- State ---------- */
  let tasks = loadTasks();
  let currentFilter = "all";
  let searchTerm = "";
  let editingId = null;

  /* ---------- Persistence ---------- */
  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return seedTasks();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : seedTasks();
    } catch (err) {
      console.warn("Could not read saved tasks, starting fresh.", err);
      return seedTasks();
    }
  }

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (err) {
      console.warn("Could not save tasks in this browser.", err);
    }
  }

  // A couple of realistic example tasks so a first-time user sees the app in action.
  function seedTasks() {
    const today = new Date();
    const inTwoDays = new Date(today);
    inTwoDays.setDate(today.getDate() + 2);

    return [
      {
        id: cryptoId(),
        title: "Finish DBMS assignment 3",
        completed: false,
        priority: "high",
        category: "study",
        dueDate: toDateInput(inTwoDays),
        createdAt: Date.now() - 3000,
      },
      {
        id: cryptoId(),
        title: "Reply to internship email",
        completed: false,
        priority: "medium",
        category: "work",
        dueDate: "",
        createdAt: Date.now() - 2000,
      },
      {
        id: cryptoId(),
        title: "Buy groceries",
        completed: true,
        priority: "low",
        category: "personal",
        dueDate: "",
        createdAt: Date.now() - 1000,
      },
    ];
  }

  function cryptoId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);
  }

  function toDateInput(d) {
    return d.toISOString().slice(0, 10);
  }

  /* ---------- Derived data ---------- */
  function getVisibleTasks() {
    return tasks
      .filter((t) => {
        if (currentFilter === "pending") return !t.completed;
        if (currentFilter === "completed") return t.completed;
        return true;
      })
      .filter((t) => {
        if (!searchTerm) return true;
        return t.title.toLowerCase().includes(searchTerm.toLowerCase());
      })
      .sort((a, b) => a.createdAt - b.createdAt);
  }

  function isOverdue(task) {
    if (!task.dueDate || task.completed) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(task.dueDate + "T00:00:00");
    return due < today;
  }

  function formatDate(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  /* ---------- Rendering ---------- */
  function render() {
    const visible = getVisibleTasks();

    taskList.innerHTML = "";

    if (visible.length === 0) {
      emptyState.hidden = false;
      taskList.hidden = true;
      emptyStateText.textContent = getEmptyMessage();
    } else {
      emptyState.hidden = true;
      taskList.hidden = false;
      visible.forEach((task) => taskList.appendChild(renderTask(task)));
    }

    updateCounter();
    updateClearCompletedState();
  }

  function getEmptyMessage() {
    if (tasks.length === 0) {
      return "Your board is clear — add your first task above.";
    }
    if (searchTerm) {
      return `No tasks match "${searchTerm}".`;
    }
    if (currentFilter === "completed") {
      return "No completed tasks yet — check one off when you're done.";
    }
    if (currentFilter === "pending") {
      return "Nothing pending. Nice work!";
    }
    return "No tasks match this view.";
  }

  function renderTask(task) {
    const node = template.content.firstElementChild.cloneNode(true);
    node.dataset.id = task.id;
    node.dataset.priority = task.priority || "none";
    node.classList.toggle("is-completed", task.completed);

    const checkBtn = node.querySelector(".task__check");
    checkBtn.setAttribute(
      "aria-label",
      task.completed ? "Mark task as pending" : "Mark task as completed"
    );

    node.querySelector(".task__title").textContent = task.title;

    const meta = node.querySelector(".task__meta");
    meta.innerHTML = "";
    if (task.priority && task.priority !== "none") {
      meta.appendChild(makeBadge(capitalize(task.priority) + " priority"));
    }
    if (task.category && task.category !== "none") {
      meta.appendChild(makeBadge(capitalize(task.category)));
    }
    if (task.dueDate) {
      const overdue = isOverdue(task);
      meta.appendChild(
        makeBadge((overdue ? "Overdue · " : "Due ") + formatDate(task.dueDate), overdue)
      );
    }

    if (editingId === task.id) {
      renderEditRow(node, task);
    }

    return node;
  }

  function makeBadge(text, overdue) {
    const span = document.createElement("span");
    span.className = "badge" + (overdue ? " badge--overdue" : "");
    span.textContent = text;
    return span;
  }

  function capitalize(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function updateCounter() {
    const pending = tasks.filter((t) => !t.completed).length;
    const completed = tasks.filter((t) => t.completed).length;
    counter.textContent = `${pending} pending · ${completed} completed`;
  }

  function updateClearCompletedState() {
    const anyCompleted = tasks.some((t) => t.completed);
    clearCompletedBtn.disabled = !anyCompleted;
  }

  /* ---------- Edit row ---------- */
  function renderEditRow(node, task) {
    node.classList.add("is-editing");
    const body = node.querySelector(".task__body");

    const wrap = document.createElement("div");
    wrap.className = "edit-row";

    const titleInput = document.createElement("input");
    titleInput.type = "text";
    titleInput.value = task.title;
    titleInput.maxLength = 120;
    titleInput.setAttribute("aria-label", "Edit task title");

    const fieldsRow = document.createElement("div");
    fieldsRow.className = "edit-row__fields";

    const dateInput = document.createElement("input");
    dateInput.type = "date";
    dateInput.value = task.dueDate || "";

    const prioritySelect = document.createElement("select");
    ["none", "low", "medium", "high"].forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p;
      opt.textContent = p === "none" ? "No priority" : capitalize(p);
      if (task.priority === p) opt.selected = true;
      prioritySelect.appendChild(opt);
    });

    const categorySelect = document.createElement("select");
    ["none", "study", "personal", "work"].forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c;
      opt.textContent = c === "none" ? "No category" : capitalize(c);
      if (task.category === c) opt.selected = true;
      categorySelect.appendChild(opt);
    });

    fieldsRow.append(dateInput, prioritySelect, categorySelect);

    const actions = document.createElement("div");
    actions.className = "edit-row__actions";

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "btn btn--primary";
    saveBtn.textContent = "Save";
    saveBtn.addEventListener("click", () => {
      const newTitle = titleInput.value.trim();
      if (!newTitle) {
        titleInput.focus();
        return;
      }
      updateTask(task.id, {
        title: newTitle,
        dueDate: dateInput.value,
        priority: prioritySelect.value,
        category: categorySelect.value,
      });
      editingId = null;
      render();
    });

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "btn btn--ghost";
    cancelBtn.textContent = "Cancel";
    cancelBtn.addEventListener("click", () => {
      editingId = null;
      render();
    });

    actions.append(saveBtn, cancelBtn);
    wrap.append(titleInput, fieldsRow, actions);
    body.appendChild(wrap);
  }

  /* ---------- Mutations ---------- */
  function addTask(title, details) {
    tasks.push({
      id: cryptoId(),
      title,
      completed: false,
      priority: details.priority || "none",
      category: details.category || "none",
      dueDate: details.dueDate || "",
      createdAt: Date.now(),
    });
    saveTasks();
  }

  function updateTask(id, changes) {
    tasks = tasks.map((t) => (t.id === id ? { ...t, ...changes } : t));
    saveTasks();
  }

  function toggleComplete(id) {
    tasks = tasks.map((t) =>
      t.id === id ? { ...t, completed: !t.completed } : t
    );
    saveTasks();
  }

  function deleteTask(id) {
    tasks = tasks.filter((t) => t.id !== id);
    saveTasks();
  }

  function clearCompleted() {
    tasks = tasks.filter((t) => !t.completed);
    saveTasks();
  }

  /* ---------- Event wiring ---------- */
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = input.value.trim();

    if (!title) {
      inputError.hidden = false;
      input.setAttribute("aria-invalid", "true");
      input.focus();
      return;
    }

    inputError.hidden = true;
    input.removeAttribute("aria-invalid");

    addTask(title, {
      dueDate: dateField.value,
      priority: priorityField.value,
      category: categoryField.value,
    });

    input.value = "";
    dateField.value = "";
    priorityField.value = "none";
    categoryField.value = "none";
    input.focus();
    render();
  });

  input.addEventListener("input", () => {
    if (!inputError.hidden && input.value.trim()) {
      inputError.hidden = true;
      input.removeAttribute("aria-invalid");
    }
  });

  toggleDetailsBtn.addEventListener("click", () => {
    const isOpen = !detailsRow.hidden;
    detailsRow.hidden = isOpen;
    toggleDetailsBtn.setAttribute("aria-expanded", String(!isOpen));
    toggleDetailsBtn.textContent = isOpen
      ? "+ Add due date, priority or category"
      : "− Hide extra details";
  });

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => {
        t.classList.remove("is-active");
        t.setAttribute("aria-selected", "false");
      });
      tab.classList.add("is-active");
      tab.setAttribute("aria-selected", "true");
      currentFilter = tab.dataset.filter;
      render();
    });
  });

  searchInput.addEventListener("input", (e) => {
    searchTerm = e.target.value.trim();
    render();
  });

  clearCompletedBtn.addEventListener("click", () => {
    if (!tasks.some((t) => t.completed)) return;
    clearCompleted();
    render();
  });

  // Event delegation for per-task actions (check, edit, delete)
  taskList.addEventListener("click", (e) => {
    const taskEl = e.target.closest(".task");
    if (!taskEl) return;
    const id = taskEl.dataset.id;

    if (e.target.closest(".task__check")) {
      toggleComplete(id);
      render();
      return;
    }

    if (e.target.closest(".task__delete")) {
      deleteTask(id);
      render();
      return;
    }

    if (e.target.closest(".task__edit")) {
      editingId = editingId === id ? null : id;
      render();
      return;
    }
  });

  /* ---------- Initial render ---------- */
  render();
})();
