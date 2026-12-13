// ============================================================
//  مهامي: منطق التطبيق (Vanilla JS، من غير أي مكتبات)
//  الفكرة: مصفوفة tasks هي "مصدر الحقيقة"، وأي تغيير بنحفظه
//  في localStorage وبعدها بنعيد رسم القائمة.
// ============================================================

const STORAGE_KEY = "tasks.v1";

// عناصر الصفحة
const form = document.getElementById("add-form");
const input = document.getElementById("task-input");
const list = document.getElementById("task-list");
const counter = document.getElementById("counter");
const percentEl = document.getElementById("percent");
const bar = document.querySelector(".bar");
const barFill = document.getElementById("bar-fill");
const empty = document.getElementById("empty");
const emptyTitle = document.getElementById("empty-title");
const emptySub = document.getElementById("empty-sub");
const searchInput = document.getElementById("search-input");
const clearDoneBtn = document.getElementById("clear-done");
const filterBtns = document.querySelectorAll(".filter");
const toast = document.getElementById("toast");
const toastText = document.getElementById("toast-text");
const toastUndo = document.getElementById("toast-undo");
const todayEl = document.getElementById("today");

// الحالة
let tasks = loadTasks();
let filter = "all";   // all | active | done
let query = "";       // نص البحث
let undoSnapshot = null;   // نسخة من المهام قبل آخر مسح
let undoTimer = null;

// ------------------------------------------------------------
//  التخزين (localStorage)
// ------------------------------------------------------------

// بنقرأ المهام من المتصفح. لو مفيش حاجة محفوظة، بنبدأ ب٣ أمثلة
// عشان الصفحة متبقاش فاضية أول مرة.
function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return seedTasks();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeTask) : [];
  } catch (err) {
    return [];
  }
}

// بنضمن إن كل مهمة شكلها سليم، حتى لو الملف القديم ناقصه حاجة
function normalizeTask(task) {
  return {
    id: String(task.id || newId()),
    text: String(task.text || "").slice(0, 120),
    done: Boolean(task.done),
    priority: ["normal", "important", "urgent"].includes(task.priority)
      ? task.priority
      : "normal",
  };
}

function seedTasks() {
  const seeds = [
    { text: "مراجعة الـ Dockerfile قبل التسليم", priority: "urgent", done: false },
    { text: "تجربة الـ deployment على Kubernetes", priority: "important", done: false },
    { text: "كتابة خطوات التشغيل في الـ README", priority: "normal", done: true },
  ].map((t) => ({ id: newId(), ...t }));

  saveTasks(seeds);
  return seeds;
}

function saveTasks(next = tasks) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch (err) {
    // لو المتصفح رافض التخزين (وضع خاص مثلًا) التطبيق بيكمل شغل عادي
  }
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// ------------------------------------------------------------
//  أدوات مساعدة
// ------------------------------------------------------------

const PRIORITY_LABELS = {
  normal: "عادي",
  important: "مهم",
  urgent: "عاجل",
};

// عدّاد المهام بالعربي الصح (مفرد / مثنى / جمع)
function remainingLabel(count) {
  if (count === 0) return "كل المهام خلصت 🎉";
  if (count === 1) return "فاضل مهمة واحدة";
  if (count === 2) return "فاضل مهمتين";
  if (count <= 10) return `فاضل ${count} مهام`;
  return `فاضل ${count} مهمة`;
}

function matchesQuery(task, q) {
  return q === "" || task.text.toLowerCase().includes(q);
}

function visibleTasks() {
  const q = query.trim().toLowerCase();
  return tasks.filter((task) => {
    if (filter === "active" && task.done) return false;
    if (filter === "done" && !task.done) return false;
    return matchesQuery(task, q);
  });
}

// ------------------------------------------------------------
//  الرسم
// ------------------------------------------------------------

function render() {
  const shown = visibleTasks();
  list.innerHTML = "";

  shown.forEach((task) => {
    list.appendChild(buildTaskElement(task));
  });

  const nothingToShow = shown.length === 0;
  list.hidden = nothingToShow;
  empty.hidden = !nothingToShow;
  if (nothingToShow) renderEmptyState();

  renderProgress();
  clearDoneBtn.hidden = !tasks.some((t) => t.done);
}

// بنعمل عنصر <li> لكل مهمة بالـ DOM (مش innerHTML) عشان النص
// يتعرض كنص عادي وميتنفذش لو حد كتب HTML جوه المهمة.
function buildTaskElement(task) {
  const li = document.createElement("li");
  li.className = "task" + (task.done ? " is-done" : "");
  li.dataset.id = task.id;

  // ١) الشيك بوكس
  const check = document.createElement("input");
  check.type = "checkbox";
  check.className = "task-check";
  check.checked = task.done;
  check.setAttribute(
    "aria-label",
    task.done ? "رجّع المهمة كمتبقية" : "علّم إن المهمة خلصت"
  );
  check.addEventListener("change", () => toggleTask(task.id));

  // ٢) نص المهمة + تاج الأولوية
  const main = document.createElement("div");
  main.className = "task-main";

  const text = document.createElement("span");
  text.className = "task-text";
  text.textContent = task.text;
  text.title = "دوس دبل كليك للتعديل";
  text.addEventListener("dblclick", () => startEdit(li, task));

  const tag = document.createElement("span");
  tag.className = `tag tag-${task.priority}`;
  tag.innerHTML = '<span class="dot" aria-hidden="true"></span>';
  tag.append(PRIORITY_LABELS[task.priority]);

  main.append(text, tag);

  // ٣) أزرار التعديل والمسح
  const actions = document.createElement("div");
  actions.className = "task-actions";

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "icon-btn";
  editBtn.setAttribute("aria-label", "تعديل المهمة");
  editBtn.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16v4z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M13.5 6.5l4 4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>';
  editBtn.addEventListener("click", () => startEdit(li, task));

  const delBtn = document.createElement("button");
  delBtn.type = "button";
  delBtn.className = "icon-btn del";
  delBtn.setAttribute("aria-label", "مسح المهمة");
  delBtn.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" fill="none"/></svg>';
  delBtn.addEventListener("click", () => deleteTask(task.id));

  actions.append(editBtn, delBtn);

  li.append(check, main, actions);
  return li;
}

function renderEmptyState() {
  if (tasks.length === 0) {
    emptyTitle.textContent = "مفيش مهام لسه";
    emptySub.textContent = "ابدأ بكتابة أول مهمة فوق، وخدها واحدة واحدة.";
  } else if (query.trim() !== "") {
    emptyTitle.textContent = "مفيش نتائج للبحث ده";
    emptySub.textContent = "جرّب كلمة تانية، أو امسح البحث.";
  } else if (filter === "done") {
    emptyTitle.textContent = "مفيش مهام خلصت لسه";
    emptySub.textContent = "علّم على مهمة لما تخلصها وهتلاقيها هنا.";
  } else {
    emptyTitle.textContent = "مفيش مهام متبقية";
    emptySub.textContent = "كل حاجة خلصت. وقت الراحة.";
  }
}

// العداد وشريط التقدّم بيحسبوا القائمة كلها (مش نتايج البحث)
function renderProgress() {
  const total = tasks.length;
  const done = tasks.filter((t) => t.done).length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);

  counter.textContent = total === 0 ? "مفيش مهام لسه" : remainingLabel(total - done);
  percentEl.textContent = `${percent}%`;
  barFill.style.width = `${percent}%`;
  bar.setAttribute("aria-valuenow", String(percent));
}

// ------------------------------------------------------------
//  العمليات
// ------------------------------------------------------------

function addTask(text, priority) {
  const clean = text.trim();
  if (!clean) return;

  tasks.unshift({ id: newId(), text: clean, done: false, priority });
  saveTasks();

  // لو الفلتر على "خلص" أو في بحث، نرجّع "الكل" عشان المهمة تبان
  if (filter === "done") {
    filter = "all";
    syncFilterButtons();
  }
  if (query !== "") {
    query = "";
    searchInput.value = "";
  }

  render();
}

function toggleTask(id) {
  const task = tasks.find((t) => t.id === id);
  if (!task) return;
  task.done = !task.done;
  saveTasks();
  render();
}

function updateTask(id, text) {
  const task = tasks.find((t) => t.id === id);
  if (!task) return;
  task.text = text.slice(0, 120);
  saveTasks();
  render();
}

function deleteTask(id) {
  const snapshot = tasks.map((t) => ({ ...t }));   // نسخة للتراجع
  tasks = tasks.filter((t) => t.id !== id);
  saveTasks();
  render();
  showUndo("اتمسحت المهمة", snapshot);
}

function clearDone() {
  if (!tasks.some((t) => t.done)) return;
  const snapshot = tasks.map((t) => ({ ...t }));
  const removed = tasks.filter((t) => t.done).length;
  tasks = tasks.filter((t) => !t.done);
  saveTasks();
  render();
  showUndo(
    removed === 1 ? "اتمسحت مهمة واحدة" : `اتمسح ${removed} مهام مكتملة`,
    snapshot
  );
}

// ------------------------------------------------------------
//  التعديل في المكان (inline edit)
// ------------------------------------------------------------

function startEdit(li, task) {
  if (li.classList.contains("is-editing")) return;

  const main = li.querySelector(".task-main");
  const textEl = li.querySelector(".task-text");
  if (!main || !textEl) return;

  li.classList.add("is-editing");

  const editor = document.createElement("input");
  editor.type = "text";
  editor.className = "edit-input";
  editor.value = task.text;
  editor.maxLength = 120;
  editor.setAttribute("aria-label", "تعديل نص المهمة");

  const hint = document.createElement("span");
  hint.className = "edit-hint";
  hint.textContent = "Enter يحفظ · Esc يلغي";

  // تاج الأولوية بيتخفي وقت التعديل عشان السطر ميبقاش مزحوم
  const tag = main.querySelector(".tag");
  if (tag) tag.hidden = true;

  textEl.replaceWith(editor);
  main.insertBefore(hint, tag || null);
  editor.focus();
  editor.setSelectionRange(editor.value.length, editor.value.length);

  let finished = false;

  function finish(save) {
    if (finished) return;
    finished = true;

    const value = editor.value.trim();
    if (save && value !== "" && value !== task.text) {
      updateTask(task.id, value);
    } else {
      render();   // إلغاء أو مفيش تغيير: نرسم من الأول
    }
  }

  editor.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      finish(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      finish(false);
    }
  });

  editor.addEventListener("blur", () => finish(true));
}

// ------------------------------------------------------------
//  شريط التراجع
// ------------------------------------------------------------

function showUndo(message, snapshot) {
  undoSnapshot = snapshot;
  toastText.textContent = message;
  toast.hidden = false;

  // بنستنى إطار قبل كلاس الحركة عشان الـ transition يشتغل
  requestAnimationFrame(() => toast.classList.add("is-visible"));

  clearTimeout(undoTimer);
  undoTimer = setTimeout(hideUndo, 6000);
}

function hideUndo() {
  toast.classList.remove("is-visible");
  clearTimeout(undoTimer);
  undoTimer = setTimeout(() => {
    toast.hidden = true;
    undoSnapshot = null;
  }, 240);
}

toastUndo.addEventListener("click", () => {
  if (undoSnapshot) {
    tasks = undoSnapshot;
    saveTasks();
    render();
  }
  undoSnapshot = null;
  hideUndo();
});

// ------------------------------------------------------------
//  الأحداث
// ------------------------------------------------------------

const priorityInputs = form.querySelectorAll('input[name="priority"]');

// بنعلّم على الشريحة المختارة بكلاس، عشان تبان واضحة
function syncPriorityChips() {
  priorityInputs.forEach((radio) => {
    radio.closest(".prio").classList.toggle("is-selected", radio.checked);
  });
}

priorityInputs.forEach((radio) => {
  radio.addEventListener("change", syncPriorityChips);
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const priority = form.querySelector('input[name="priority"]:checked').value;
  addTask(input.value, priority);
  input.value = "";
  input.focus();
});

filterBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    filter = btn.dataset.filter;
    syncFilterButtons();
    render();
  });
});

function syncFilterButtons() {
  filterBtns.forEach((btn) => {
    const active = btn.dataset.filter === filter;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}

searchInput.addEventListener("input", () => {
  query = searchInput.value;
  render();
});

// Esc جوه البحث بيمسح البحث
searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && searchInput.value !== "") {
    event.preventDefault();
    searchInput.value = "";
    query = "";
    render();
  }
});

clearDoneBtn.addEventListener("click", clearDone);

// ------------------------------------------------------------
//  أول تشغيل
// ------------------------------------------------------------

// تاريخ النهارده بالعربي في الهيدر
try {
  todayEl.textContent = new Intl.DateTimeFormat("ar-EG", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
} catch (err) {
  todayEl.textContent = "";
}

syncPriorityChips();
syncFilterButtons();
render();
