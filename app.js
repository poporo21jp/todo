"use strict";

const STORAGE_KEY = "todo.tasks.v1";
const THEME_KEY = "todo.theme";

const uid = () =>
  (crypto.randomUUID && crypto.randomUUID()) ||
  Date.now().toString(36) + Math.random().toString(36).slice(2);

class TodoApp {
  constructor() {
    this.tasks = this.load();
    this.filter = "all";
    this.search = "";

    this.el = {
      form: document.getElementById("task-form"),
      input: document.getElementById("task-input"),
      priority: document.getElementById("task-priority"),
      due: document.getElementById("task-due"),
      list: document.getElementById("task-list"),
      template: document.getElementById("task-template"),
      count: document.getElementById("task-count"),
      clearCompleted: document.getElementById("clear-completed"),
      filters: document.querySelectorAll(".filter"),
      search: document.getElementById("search"),
      themeToggle: document.getElementById("theme-toggle"),
    };

    this.bindEvents();
    this.applyTheme(localStorage.getItem(THEME_KEY) || "light");
    this.render();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.tasks));
  }

  bindEvents() {
    this.el.form.addEventListener("submit", (e) => {
      e.preventDefault();
      this.addTask();
    });

    this.el.list.addEventListener("click", (e) => {
      const taskEl = e.target.closest(".task");
      if (!taskEl) return;
      const id = taskEl.dataset.id;
      if (e.target.matches(".task__delete")) this.deleteTask(id);
      else if (e.target.matches(".task__edit")) this.startEdit(id, taskEl);
    });

    this.el.list.addEventListener("change", (e) => {
      if (e.target.matches(".task__checkbox")) {
        this.toggleTask(e.target.closest(".task").dataset.id);
      }
    });

    this.el.filters.forEach((btn) => {
      btn.addEventListener("click", () => {
        this.el.filters.forEach((b) => {
          b.classList.remove("active");
          b.setAttribute("aria-selected", "false");
        });
        btn.classList.add("active");
        btn.setAttribute("aria-selected", "true");
        this.filter = btn.dataset.filter;
        this.render();
      });
    });

    this.el.search.addEventListener("input", (e) => {
      this.search = e.target.value.toLowerCase();
      this.render();
    });

    this.el.clearCompleted.addEventListener("click", () => this.clearCompleted());

    this.el.themeToggle.addEventListener("click", () => {
      const current = document.documentElement.dataset.theme || "light";
      this.applyTheme(current === "light" ? "dark" : "light");
    });

    document.addEventListener("keydown", (e) => {
      const isTyping = ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName);
      if (e.key === "/" && !isTyping) {
        e.preventDefault();
        this.el.search.focus();
      }
    });
  }

  applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    this.el.themeToggle.textContent = theme === "light" ? "🌙" : "☀️";
    localStorage.setItem(THEME_KEY, theme);
  }

  addTask() {
    const text = this.el.input.value.trim();
    if (!text) return;
    this.tasks.unshift({
      id: uid(),
      text,
      priority: this.el.priority.value,
      due: this.el.due.value || null,
      completed: false,
      createdAt: Date.now(),
    });
    this.el.input.value = "";
    this.el.due.value = "";
    this.save();
    this.render();
    this.el.input.focus();
  }

  toggleTask(id) {
    const task = this.tasks.find((t) => t.id === id);
    if (!task) return;
    task.completed = !task.completed;
    this.save();
    this.render();
  }

  deleteTask(id) {
    this.tasks = this.tasks.filter((t) => t.id !== id);
    this.save();
    this.render();
  }

  startEdit(id, taskEl) {
    const task = this.tasks.find((t) => t.id === id);
    if (!task) return;

    const textEl = taskEl.querySelector(".task__text");
    const input = document.createElement("input");
    input.type = "text";
    input.value = task.text;
    input.className = "task__edit-input";
    input.maxLength = 200;
    textEl.replaceWith(input);
    input.focus();
    input.select();

    let finished = false;
    const finish = (commit) => {
      if (finished) return;
      finished = true;
      const newText = input.value.trim();
      if (commit && newText) {
        task.text = newText;
        this.save();
      }
      this.render();
    };

    input.addEventListener("blur", () => finish(true));
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        input.blur();
      } else if (e.key === "Escape") {
        finish(false);
      }
    });
  }

  clearCompleted() {
    if (!this.tasks.some((t) => t.completed)) return;
    if (!confirm("完了済みのタスクをすべて削除しますか？")) return;
    this.tasks = this.tasks.filter((t) => !t.completed);
    this.save();
    this.render();
  }

  getFilteredTasks() {
    return this.tasks.filter((t) => {
      if (this.filter === "active" && t.completed) return false;
      if (this.filter === "completed" && !t.completed) return false;
      if (this.search && !t.text.toLowerCase().includes(this.search)) return false;
      return true;
    });
  }

  formatDue(due) {
    if (!due) return null;
    const d = new Date(due + "T00:00:00");
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.round((d - today) / 86400000);

    let label;
    if (diffDays === 0) label = "今日";
    else if (diffDays === 1) label = "明日";
    else if (diffDays === -1) label = "昨日";
    else label = `${d.getMonth() + 1}/${d.getDate()}`;

    return { text: `📅 ${label}`, overdue: diffDays < 0 };
  }

  priorityLabel(p) {
    return { low: "低", medium: "中", high: "高" }[p] || "中";
  }

  render() {
    const filtered = this.getFilteredTasks();
    this.el.list.innerHTML = "";

    if (filtered.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty";
      empty.textContent = this.tasks.length === 0
        ? "タスクはありません。最初の一件を追加しましょう ✨"
        : "条件に一致するタスクがありません";
      this.el.list.appendChild(empty);
    } else {
      const frag = document.createDocumentFragment();
      filtered.forEach((task) => frag.appendChild(this.renderTask(task)));
      this.el.list.appendChild(frag);
    }

    const remaining = this.tasks.filter((t) => !t.completed).length;
    this.el.count.textContent = `未完了 ${remaining} 件 / 全 ${this.tasks.length} 件`;
    this.el.clearCompleted.disabled = !this.tasks.some((t) => t.completed);
    this.el.clearCompleted.style.visibility =
      this.tasks.some((t) => t.completed) ? "visible" : "hidden";
  }

  renderTask(task) {
    const node = this.el.template.content.firstElementChild.cloneNode(true);
    node.dataset.id = task.id;
    node.classList.toggle("completed", task.completed);

    node.querySelector(".task__checkbox").checked = task.completed;
    node.querySelector(".task__text").textContent = task.text;

    const priorityEl = node.querySelector(".task__priority");
    priorityEl.textContent = this.priorityLabel(task.priority);
    priorityEl.classList.add(task.priority);

    const dueEl = node.querySelector(".task__due");
    const due = this.formatDue(task.due);
    if (due) {
      dueEl.textContent = due.text;
      if (due.overdue && !task.completed) dueEl.classList.add("overdue");
    } else {
      dueEl.remove();
    }

    return node;
  }
}

document.addEventListener("DOMContentLoaded", () => new TodoApp());
