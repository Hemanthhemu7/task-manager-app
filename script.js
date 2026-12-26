"use strict";

const STORAGE_KEY = "taskflow_tasks_v1";
const THEME_KEY = "taskflow_theme_v1";
const CATEGORIES = ["Study", "Work", "Personal", "IT", "Other"];
const PRIORITIES = ["High", "Medium", "Low"];
const PRIORITY_RANK = { High: 0, Medium: 1, Low: 2 };

let tasks = loadTasks();
let editingId = null;
let toastTimer = null;

const el = id => document.getElementById(id);

const taskForm = el("taskForm");
const taskTitle = el("taskTitle");
const taskCategory = el("taskCategory");
const taskPriority = el("taskPriority");
const taskDueDate = el("taskDueDate");
const taskNotes = el("taskNotes");
const submitBtn = el("submitBtn");
const cancelEditBtn = el("cancelEditBtn");
const formHeading = el("formHeading");

const searchInput = el("searchInput");
const statusFilter = el("statusFilter");
const priorityFilter = el("priorityFilter");
const sortSelect = el("sortSelect");
const taskList = el("taskList");
const listCount = el("listCount");

const themeToggle = el("themeToggle");
const restoreFileInput = el("restoreFileInput");

/* Storage helpers */
function loadTasks() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(item => item && typeof item === "object" && typeof item.title === "string")
      .map(normalizeTask);
  } catch (error) {
    console.error("Failed to load tasks:", error);
    return [];
  }
}

function normalizeTask(item) {
  return {
    id: String(item.id || createId()),
    title: String(item.title || "").trim(),
    category: CATEGORIES.includes(item.category) ? item.category : "Other",
    priority: PRIORITIES.includes(item.priority) ? item.priority : "Medium",
    dueDate: /^\d{4}-\d{2}-\d{2}$/.test(String(item.dueDate || "")) ? String(item.dueDate) : "",
    notes: String(item.notes || "").trim(),
    completed: Boolean(item.completed),
    createdAt: Number.isFinite(Number(item.createdAt)) ? Number(item.createdAt) : Date.now()
  };
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    return true;
  } catch (error) {
    console.error("Failed to save tasks:", error);
    showToast("Could not save tasks. Browser storage may be full.");
    return false;
  }
}

function createId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/* Date helpers */
function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isOverdue(task) {
  return !task.completed && Boolean(task.dueDate) && task.dueDate < todayISO();
}

function formatDueDate(dateStr) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

/* UI helpers */
function showToast(message) {
  const toast = el("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
  themeToggle.textContent = isDark ? "☀️ Light" : "🌙 Dark";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", isDark ? "#0b1120" : "#1e3a8a");
}

function initTheme() {
  let saved = "light";
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "dark" || stored === "light") {
      saved = stored;
    } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      saved = "dark";
    }
  } catch {
    saved = "light";
  }
  applyTheme(saved);
}

/* Filtering & sorting */
function getVisibleTasks() {
  const query = searchInput.value.trim().toLowerCase();
  const status = statusFilter.value;
  const priority = priorityFilter.value;
  const sort = sortSelect.value;

  const filtered = tasks.filter(task => {
    const matchesQuery =
      !query ||
      task.title.toLowerCase().includes(query) ||
      task.category.toLowerCase().includes(query) ||
      task.notes.toLowerCase().includes(query);

    const matchesStatus =
      status === "All" ||
      (status === "Active" && !task.completed) ||
      (status === "Completed" && task.completed) ||
      (status === "Overdue" && isOverdue(task));

    const matchesPriority = priority === "All" || task.priority === priority;

    return matchesQuery && matchesStatus && matchesPriority;
  });

  filtered.sort((a, b) => {
    if (sort === "due") {
      if (!a.dueDate && !b.dueDate) return b.createdAt - a.createdAt;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    }
    if (sort === "priority") {
      const diff = (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
      return diff !== 0 ? diff : b.createdAt - a.createdAt;
    }
    if (sort === "title") {
      return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
    }
    return b.createdAt - a.createdAt;
  });

  return filtered;
}

/* Rendering */
function updateStats() {
  const total = tasks.length;
  const completed = tasks.filter(t => t.completed).length;
  const active = total - completed;
  const high = tasks.filter(t => !t.completed && t.priority === "High").length;
  const overdue = tasks.filter(isOverdue).length;
  const percent = total ? Math.round((completed / total) * 100) : 0;

  el("statTotal").textContent = String(total);
  el("statActive").textContent = String(active);
  el("statCompleted").textContent = String(completed);
  el("statHigh").textContent = String(high);
  el("statOverdue").textContent = String(overdue);

  el("progressLabel").textContent = `${percent}%`;
  el("progressFill").style.width = `${percent}%`;
  el("progressBarWrap").setAttribute("aria-valuenow", String(percent));
}

function makeBadge(text, className) {
  const span = document.createElement("span");
  span.className = `badge ${className}`;
  span.textContent = text;
  return span;
}

function renderTasks() {
  updateStats();
  const visible = getVisibleTasks();
  listCount.textContent = `Showing ${visible.length} of ${tasks.length} task${tasks.length === 1 ? "" : "s"}`;

  taskList.replaceChildren();

  if (visible.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent =
      tasks.length === 0
        ? "No tasks yet. Add your first task above to get started!"
        : "No tasks match your current search or filters.";
    taskList.appendChild(empty);
    return;
  }

  visible.forEach(task => {
    const overdue = isOverdue(task);
    const card = document.createElement("article");
    card.className = `task-card${task.completed ? " completed" : ""}${overdue ? " overdue" : ""}`;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-check";
    checkbox.checked = task.completed;
    checkbox.setAttribute("aria-label", `Mark "${task.title}" as ${task.completed ? "active" : "completed"}`);
    checkbox.addEventListener("change", () => toggleTask(task.id));

    const body = document.createElement("div");
    body.className = "task-body";

    const title = document.createElement("h3");
    title.className = "task-title";
    title.textContent = task.title;
    body.appendChild(title);

    if (task.notes) {
      const notes = document.createElement("p");
      notes.className = "task-notes";
      notes.textContent = task.notes;
      body.appendChild(notes);
    }

    const meta = document.createElement("div");
    meta.className = "task-meta";
    meta.appendChild(makeBadge(task.category, "badge-category"));
    meta.appendChild(makeBadge(`${task.priority} Priority`, `badge-${task.priority.toLowerCase()}`));

    if (task.dueDate) {
      meta.appendChild(
        makeBadge(
          overdue ? `Overdue · ${formatDueDate(task.dueDate)}` : `Due ${formatDueDate(task.dueDate)}`,
          overdue ? "badge-overdue" : "badge-date"
        )
      );
    }

    body.appendChild(meta);

    const actions = document.createElement("div");
    actions.className = "task-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "icon-btn";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => startEdit(task.id));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "icon-btn delete";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => deleteTask(task.id));

    actions.append(editBtn, deleteBtn);
    card.append(checkbox, body, actions);
    taskList.appendChild(card);
  });
}

/* CRUD operations */
function resetForm() {
  taskForm.reset();
  taskCategory.value = "Study";
  taskPriority.value = "Medium";
  editingId = null;
  formHeading.textContent = "Add New Task";
  submitBtn.textContent = "Add Task";
  cancelEditBtn.hidden = true;
}

function handleSubmit(event) {
  event.preventDefault();
  const title = taskTitle.value.trim().replace(/\s+/g, " ");
  if (!title) {
    showToast("Please enter a task title.");
    taskTitle.focus();
    return;
  }

  const payload = {
    title,
    category: CATEGORIES.includes(taskCategory.value) ? taskCategory.value : "Other",
    priority: PRIORITIES.includes(taskPriority.value) ? taskPriority.value : "Medium",
    dueDate: taskDueDate.value,
    notes: taskNotes.value.trim()
  };

  if (editingId) {
    const existing = tasks.find(t => t.id === editingId);
    if (!existing) {
      resetForm();
      showToast("Task not found.");
      return;
    }
    Object.assign(existing, payload);
    if (saveTasks()) showToast("Task updated.");
  } else {
    tasks.unshift({
      id: createId(),
      ...payload,
      completed: false,
      createdAt: Date.now()
    });
    if (saveTasks()) showToast("Task added.");
  }

  resetForm();
  renderTasks();
}

function startEdit(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;

  editingId = task.id;
  taskTitle.value = task.title;
  taskCategory.value = task.category;
  taskPriority.value = task.priority;
  taskDueDate.value = task.dueDate;
  taskNotes.value = task.notes;

  formHeading.textContent = "Edit Task";
  submitBtn.textContent = "Save Changes";
  cancelEditBtn.hidden = false;
  taskTitle.focus();
  taskForm.scrollIntoView({ behavior: "smooth", block: "center" });
}

function toggleTask(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  task.completed = !task.completed;
  saveTasks();
  renderTasks();
}

function deleteTask(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  if (!confirm(`Delete "${task.title}"?`)) return;

  tasks = tasks.filter(t => t.id !== id);
  if (editingId === id) resetForm();
  saveTasks();
  renderTasks();
  showToast("Task deleted.");
}

/* Export & Backup */
function escapeCSV(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportCSV() {
  if (tasks.length === 0) {
    showToast("No tasks to export.");
    return;
  }
  const rows = [
    ["Title", "Category", "Priority", "Due Date", "Status", "Notes"],
    ...tasks.map(t => [
      t.title,
      t.category,
      t.priority,
      t.dueDate || "",
      t.completed ? "Completed" : isOverdue(t) ? "Overdue" : "Active",
      t.notes
    ])
  ];
  const csv = rows.map(r => r.map(escapeCSV).join(",")).join("\r\n");
  downloadBlob(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }), "taskflow-tasks.csv");
  showToast("Tasks exported to CSV.");
}

function backupJSON() {
  if (tasks.length === 0) {
    showToast("No tasks to back up.");
    return;
  }
  const payload = { application: "TaskFlow", version: 1, exportedAt: new Date().toISOString(), tasks };
  downloadBlob(
    new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }),
    "taskflow-backup.json"
  );
  showToast("JSON backup downloaded.");
}

function restoreJSON(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      const list = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.tasks) ? parsed.tasks : null;
      if (!list) throw new Error("Invalid backup structure");

      if (!confirm(`Restore ${list.length} task(s)? This replaces your current tasks.`)) {
        event.target.value = "";
        return;
      }

      tasks = list
        .filter(item => item && typeof item === "object" && typeof item.title === "string")
        .map(normalizeTask);

      resetForm();
      saveTasks();
      renderTasks();
      showToast(`Restored ${tasks.length} task(s).`);
    } catch (error) {
      console.error("Restore error:", error);
      showToast("Invalid JSON backup file.");
    }
    event.target.value = "";
  };
  reader.readAsText(file);
}

/* Events */
taskForm.addEventListener("submit", handleSubmit);
cancelEditBtn.addEventListener("click", () => {
  resetForm();
  showToast("Edit cancelled.");
});

searchInput.addEventListener("input", renderTasks);
statusFilter.addEventListener("change", renderTasks);
priorityFilter.addEventListener("change", renderTasks);
sortSelect.addEventListener("change", renderTasks);

el("exportCsvBtn").addEventListener("click", exportCSV);
el("backupJsonBtn").addEventListener("click", backupJSON);
el("restoreJsonBtn").addEventListener("click", () => restoreFileInput.click());
restoreFileInput.addEventListener("change", restoreJSON);

el("markAllDoneBtn").addEventListener("click", () => {
  if (tasks.length === 0 || tasks.every(t => t.completed)) {
    showToast("No active tasks to complete.");
    return;
  }
  tasks.forEach(t => { t.completed = true; });
  saveTasks();
  renderTasks();
  showToast("All tasks marked complete.");
});

el("clearCompletedBtn").addEventListener("click", () => {
  const completedCount = tasks.filter(t => t.completed).length;
  if (completedCount === 0) {
    showToast("No completed tasks to clear.");
    return;
  }
  if (!confirm(`Remove ${completedCount} completed task(s)?`)) return;
  tasks = tasks.filter(t => !t.completed);
  if (editingId && !tasks.some(t => t.id === editingId)) resetForm();
  saveTasks();
  renderTasks();
  showToast("Completed tasks cleared.");
});

themeToggle.addEventListener("click", () => {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  applyTheme(next);
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // Ignore storage errors for theme preference.
  }
});

/* Init */
initTheme();
renderTasks();
