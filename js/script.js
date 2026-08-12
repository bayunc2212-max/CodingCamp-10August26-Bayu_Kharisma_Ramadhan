(function () {
  "use strict";

  const KEY = {
    theme: "kiro:theme",
    name: "kiro:name",
    timer: "kiro:timer",
    tasks: "kiro:tasks",
    links: "kiro:links",
  };

  const DEFAULT_LINKS = [
    { name: "Google", url: "https://www.google.com" },
    { name: "YouTube", url: "https://www.youtube.com" },
    { name: "GitHub", url: "https://github.com" },
    { name: "Gmail", url: "https://mail.google.com" },
    { name: "Reddit", url: "https://www.reddit.com" },
    { name: "Wikipedia", url: "https://www.wikipedia.org" },
  ];

  const storage = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (err) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (err) {
        /* storage unavailable — ignore */
      }
    },
  };

  /* ---------------------------------- theme --------------------------------- */

  const themeToggle = document.getElementById("theme-toggle");

  function initTheme() {
    const saved = storage.get(KEY.theme, "dark");
    document.documentElement.dataset.theme = saved === "light" ? "light" : "dark";
  }

  function toggleTheme() {
    const current = document.documentElement.dataset.theme;
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    storage.set(KEY.theme, next);
  }

  themeToggle.addEventListener("click", toggleTheme);

  /* ------------------------------- clock + greeting -------------------------- */

  const clockEl = document.getElementById("clock");
  const dateEl = document.getElementById("date-line");
  const greetingEl = document.getElementById("greeting-text");
  const nameBtn = document.getElementById("name-btn");
  const nameValue = document.getElementById("name-value");
  const nameInput = document.getElementById("name-input");
  const nameHint = document.getElementById("name-hint");
  const DEFAULT_NAME = "there";

  function getGreeting(hour) {
    if (hour < 5) return "Good night";
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  }

  function updateClock() {
    const now = new Date();
    clockEl.textContent = now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    dateEl.textContent = now.toLocaleDateString([], {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    greetingEl.textContent = getGreeting(now.getHours());
  }

  function initName() {
    const saved = storage.get(KEY.name, DEFAULT_NAME);
    nameValue.textContent = saved;
    nameHint.hidden = saved !== DEFAULT_NAME;
  }

  function startNameEdit() {
    nameInput.value = nameValue.textContent;
    nameBtn.hidden = true;
    nameInput.hidden = false;
    nameInput.focus();
    nameInput.select();
  }

  function saveName() {
    const value = nameInput.value.trim() || DEFAULT_NAME;
    nameValue.textContent = value;
    nameBtn.hidden = false;
    nameInput.hidden = true;
    nameHint.hidden = value !== DEFAULT_NAME;
    storage.set(KEY.name, value);
  }

  nameBtn.addEventListener("click", startNameEdit);
  nameInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") saveName();
    if (event.key === "Escape") {
      nameInput.value = nameValue.textContent;
      nameBtn.hidden = false;
      nameInput.hidden = true;
    }
  });
  nameInput.addEventListener("blur", saveName);

  /* ---------------------------------- timer ---------------------------------- */

  const DEFAULT_DURATION = 25 * 60;
  const RING_CIRCUMFERENCE = 565.48;

  const timerDisplay = document.getElementById("timer-display");
  const timerLabel = document.getElementById("timer-label");
  const ringProgress = document.querySelector(".ring-progress");
  const startBtn = document.getElementById("timer-start");
  const pauseBtn = document.getElementById("timer-pause");
  const resetBtn = document.getElementById("timer-reset");
  const presetBtns = Array.from(document.querySelectorAll(".preset-btn"));

  let timer = {
    running: false,
    endAt: null,
    remaining: DEFAULT_DURATION,
    duration: DEFAULT_DURATION,
  };
  let timerTick = null;

  function formatTime(totalSeconds) {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
  }

  function renderTimer() {
    timerDisplay.textContent = formatTime(timer.remaining);
    timerLabel.textContent = Math.round(timer.duration / 60) + " MIN";
    const elapsed = timer.duration - timer.remaining;
    ringProgress.style.strokeDashoffset = String(
      RING_CIRCUMFERENCE * (elapsed / timer.duration)
    );
    timerDisplay.classList.toggle("is-done", timer.remaining === 0 && !timer.running);
    startBtn.disabled = timer.running;
    pauseBtn.disabled = !timer.running;
    presetBtns.forEach((btn) => {
      btn.disabled = timer.running;
      btn.classList.toggle("is-active", parseInt(btn.dataset.minutes, 10) * 60 === timer.duration);
    });
  }

  function saveTimer() {
    storage.set(KEY.timer, {
      running: timer.running,
      endAt: timer.endAt,
      remaining: timer.remaining,
      duration: timer.duration,
    });
  }

  function stopTicking() {
    if (timerTick) {
      clearInterval(timerTick);
      timerTick = null;
    }
  }

  function tick() {
    timer.remaining = Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
    if (timer.remaining === 0) finishTimer();
    renderTimer();
  }

  function startTimer() {
    if (timer.running) return;
    if (timer.remaining <= 0) timer.remaining = timer.duration;
    timer.running = true;
    timer.endAt = Date.now() + timer.remaining * 1000;
    renderTimer();
    saveTimer();
    stopTicking();
    timerTick = setInterval(tick, 250);
    requestNotificationPermission();
  }

  function pauseTimer() {
    if (!timer.running) return;
    timer.running = false;
    timer.endAt = null;
    stopTicking();
    renderTimer();
    saveTimer();
  }

  function resetTimer() {
    timer.running = false;
    timer.endAt = null;
    timer.remaining = timer.duration;
    stopTicking();
    renderTimer();
    saveTimer();
  }

  function setDuration(minutes) {
    if (timer.running) return;
    timer.duration = minutes * 60;
    timer.remaining = timer.duration;
    renderTimer();
    saveTimer();
  }

  function finishTimer() {
    timer.running = false;
    timer.endAt = null;
    saveTimer();
    stopTicking();
    renderTimer();
    beep();
    notify("Focus session complete!", "Time for a break.");
  }

  function beep() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.type = "sine";
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 1);
  }

  function requestNotificationPermission() {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }

  function notify(title, body) {
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(title, { body });
    }
  }

  function initTimer() {
    const saved = storage.get(KEY.timer, null);
    if (saved) {
      timer.duration = saved.duration || DEFAULT_DURATION;
      timer.remaining = Math.max(0, saved.remaining || 0);
      if (saved.running && saved.endAt) {
        timer.running = true;
        timer.endAt = saved.endAt;
        if (timer.endAt <= Date.now()) {
          timer.running = false;
          timer.endAt = null;
          timer.remaining = 0;
          saveTimer();
        } else {
          stopTicking();
          timerTick = setInterval(tick, 250);
        }
      }
    }
    renderTimer();
  }

  startBtn.addEventListener("click", startTimer);
  pauseBtn.addEventListener("click", pauseTimer);
  resetBtn.addEventListener("click", resetTimer);
  presetBtns.forEach((btn) => {
    btn.addEventListener("click", () => setDuration(parseInt(btn.dataset.minutes, 10)));
  });

  /* ---------------------------------- to-dos --------------------------------- */

  const todoForm = document.getElementById("todo-form");
  const todoInput = document.getElementById("todo-input");
  const todoList = document.getElementById("todo-list");
  const todoEmpty = document.getElementById("todo-empty");
  const todoError = document.getElementById("todo-error");

  let tasks = storage.get(KEY.tasks, []);
  let errorTimer = null;

  function normalize(text) {
    return text.trim().toLowerCase();
  }

  function findDuplicate(text, excludeId) {
    const needle = normalize(text);
    return tasks.some(
      (t) => t.id !== excludeId && normalize(t.text) === needle
    );
  }

  function showDuplicateError() {
    todoError.hidden = false;
    todoForm.classList.add("has-error");
    clearTimeout(errorTimer);
    errorTimer = setTimeout(() => {
      todoError.hidden = true;
      todoForm.classList.remove("has-error");
    }, 1600);
  }

  function nextId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function saveTasks() {
    storage.set(KEY.tasks, tasks);
  }

  function renderTasks() {
    todoList.textContent = "";
    const sorted = [...tasks].sort((a, b) => Number(a.done) - Number(b.done));
    sorted.forEach((task) => {
      const item = document.createElement("li");
      item.className = "todo-item" + (task.done ? " done" : "");
      item.dataset.id = task.id;

      const check = document.createElement("input");
      check.type = "checkbox";
      check.className = "todo-check";
      check.checked = task.done;
      check.setAttribute("aria-label", "Mark done");

      const text = document.createElement("span");
      text.className = "todo-text";
      text.textContent = task.text;

      const actions = document.createElement("div");
      actions.className = "todo-actions";

      const editBtn = makeIconBtn("edit", "Edit task");
      const delBtn = makeIconBtn("delete", "Delete task");
      delBtn.classList.add("danger");
      actions.append(editBtn, delBtn);

      item.append(check, text, actions);
      todoList.append(item);
    });
    todoEmpty.hidden = tasks.length > 0;
  }

  function makeIconBtn(kind, label) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "icon-btn";
    btn.title = label;
    btn.setAttribute("aria-label", label);

    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.classList.add("icon");

    if (kind === "edit") {
      svg.innerHTML =
        '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>' +
        '<path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>';
    } else {
      svg.innerHTML =
        '<path d="M3 6h18"></path><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"></path>' +
        '<path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>';
    }

    btn.append(svg);
    return btn;
  }

  function addTask(text) {
    if (findDuplicate(text)) {
      showDuplicateError();
      return false;
    }
    tasks.unshift({ id: nextId(), text, done: false });
    saveTasks();
    renderTasks();
    return true;
  }

  function toggleTask(id) {
    const task = tasks.find((t) => t.id === id);
    if (task) {
      task.done = !task.done;
      saveTasks();
      renderTasks();
    }
  }

  function deleteTask(id) {
    tasks = tasks.filter((t) => t.id !== id);
    saveTasks();
    renderTasks();
  }

  function editTask(item, id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;

    const textEl = item.querySelector(".todo-text");
    const input = document.createElement("input");
    input.type = "text";
    input.className = "todo-edit-input";
    input.maxLength = 120;
    input.value = task.text;

    const commit = (save) => {
      const value = input.value.trim();
      if (save && value) {
        if (findDuplicate(value, id)) {
          showDuplicateError();
          renderTasks();
          return;
        }
        task.text = value;
        saveTasks();
      }
      renderTasks();
    };

    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") commit(true);
      if (event.key === "Escape") commit(false);
    });
    input.addEventListener("blur", () => commit(true));

    textEl.replaceWith(input);
    input.focus();
    input.select();
  }

  todoForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = todoInput.value.trim();
    if (!value) return;
    if (addTask(value)) {
      todoInput.value = "";
    }
    todoInput.focus();
  });

  todoList.addEventListener("click", (event) => {
    const item = event.target.closest(".todo-item");
    if (!item) return;
    const id = item.dataset.id;

    if (event.target.classList.contains("todo-check")) {
      toggleTask(id);
    } else if (event.target.closest(".icon-btn")) {
      const btn = event.target.closest(".icon-btn");
      if (btn.title === "Edit task") editTask(item, id);
      if (btn.title === "Delete task") deleteTask(id);
    }
  });

  /* ---------------------------------- links ---------------------------------- */

  const linksGrid = document.getElementById("links-grid");
  const linksEmpty = document.getElementById("links-empty");
  const linkAddBtn = document.getElementById("link-add");
  const linkDialog = document.getElementById("link-dialog");
  const linkForm = document.getElementById("link-form");
  const linkDialogTitle = document.getElementById("link-dialog-title");
  const linkName = document.getElementById("link-name");
  const linkUrl = document.getElementById("link-url");
  const linkCancel = document.getElementById("link-cancel");

  let links = storage.get(KEY.links, null);
  if (!Array.isArray(links)) links = DEFAULT_LINKS.map((l) => ({ id: nextId(), ...l }));
  let editingLinkId = null;

  function saveLinks() {
    storage.set(KEY.links, links);
  }

  function normalizeUrl(raw) {
    const value = raw.trim();
    if (!value) return "";
    return /^[a-z][a-z\d+\-.]*:/i.test(value) ? value : "https://" + value;
  }

  function linkFavicon(url) {
    try {
      const host = new URL(url).hostname;
      return "https://www.google.com/s2/favicons?domain=" + host + "&sz=64";
    } catch (err) {
      return "";
    }
  }

  function renderLinks() {
    linksGrid.textContent = "";
    links.forEach((link) => {
      const anchor = document.createElement("a");
      anchor.className = "link-item";
      anchor.href = link.url;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.title = link.url;

      const icon = document.createElement("img");
      icon.className = "link-icon";
      icon.alt = "";
      const favicon = linkFavicon(link.url);
      if (favicon) {
        icon.src = favicon;
        icon.addEventListener("error", () => (icon.hidden = true));
      } else {
        icon.hidden = true;
      }

      const name = document.createElement("span");
      name.className = "link-name";
      name.textContent = link.name;

      const actions = document.createElement("div");
      actions.className = "link-actions";

      const editBtn = makeIconBtn("edit", "Edit link");
      const delBtn = makeIconBtn("delete", "Delete link");
      delBtn.classList.add("danger");
      actions.append(editBtn, delBtn);

      anchor.append(icon, name, actions);
      linksGrid.append(anchor);
    });
    linksEmpty.hidden = links.length > 0;
  }

  function openLinkDialog(link) {
    editingLinkId = link ? link.id : null;
    linkDialogTitle.textContent = link ? "Edit link" : "Add link";
    linkName.value = link ? link.name : "";
    linkUrl.value = link ? link.url.replace(/^https?:\/\//, "") : "";
    if (linkDialog.showModal) {
      linkDialog.showModal();
    } else {
      linkDialog.setAttribute("open", "");
    }
    linkName.focus();
  }

  function closeLinkDialog() {
    if (linkDialog.close) {
      linkDialog.close();
    } else {
      linkDialog.removeAttribute("open");
    }
    editingLinkId = null;
  }

  linkAddBtn.addEventListener("click", () => openLinkDialog(null));

  linkForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const url = normalizeUrl(linkUrl.value);
    const name = linkName.value.trim();
    if (!name || !url) return;

    if (editingLinkId) {
      const link = links.find((l) => l.id === editingLinkId);
      if (link) {
        link.name = name;
        link.url = url;
      }
    } else {
      links.unshift({ id: nextId(), name, url });
    }

    saveLinks();
    renderLinks();
    closeLinkDialog();
  });

  linkCancel.addEventListener("click", closeLinkDialog);

  linksGrid.addEventListener("click", (event) => {
    const item = event.target.closest(".link-item");
    if (!item) return;
    const id = links[Array.prototype.indexOf.call(linksGrid.children, item)].id;

    if (event.target.closest(".icon-btn")) {
      event.preventDefault();
      const btn = event.target.closest(".icon-btn");
      if (btn.title === "Edit link") {
        openLinkDialog(links.find((l) => l.id === id));
      } else if (btn.title === "Delete link") {
        links = links.filter((l) => l.id !== id);
        saveLinks();
        renderLinks();
      }
    }
  });

  /* ---------------------------------- init ----------------------------------- */

  initTheme();
  initName();
  initTimer();
  renderTasks();
  renderLinks();
  updateClock();
  setInterval(updateClock, 1000);
})();
