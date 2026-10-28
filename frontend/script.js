let tasks = [];
let focusTimer = null;
let focusSecondsLeft = 25 * 60;
let isFocusPaused = true;
let currentFocusTaskId = null;

const API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') 
  ? 'http://localhost:5000'
  : 'https://dailydots-g1iy.onrender.com';

// --- AUTH LOGIC ---
function showSignup() {
  document.getElementById("loginCard").style.display = "none";
  document.getElementById("signupCard").style.display = "block";
  document.getElementById("signupCard").style.animation = "fadeIn 0.5s ease-out";
}

function showLogin() {
  document.getElementById("signupCard").style.display = "none";
  document.getElementById("loginCard").style.display = "block";
  document.getElementById("loginCard").style.animation = "fadeIn 0.5s ease-out";
}

async function signup() {
  const username = document.getElementById("signupUsername").value.trim();
  const email = document.getElementById("signupEmail").value.trim();
  const password = document.getElementById("signupPassword").value;
  if (!username || !email || !password) return alert("Please fill in all fields ✨");
  try {
    const res = await fetch(`${API_BASE}/signup`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, email, password })
    });
    const data = await res.json();
    if (res.ok) {
      alert("Account created! Please login.");
      showLogin();
      document.getElementById("loginUsername").value = username;
    } else alert(data.message || "Something went wrong");
  } catch (err) { alert("Backend server is not running"); }
}

async function login() {
  const username = document.getElementById("loginUsername").value.trim();
  const password = document.getElementById("loginPassword").value;
  if (!username || !password) return alert("Please enter both username and password");
  try {
    const res = await fetch(`${API_BASE}/login`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (data.token) {
      localStorage.setItem("token", data.token);
      localStorage.setItem("userId", data.userId);
      localStorage.setItem("username", data.username);
      initApp();
    } else alert(data.message || "Invalid credentials");
  } catch (err) { alert("Backend server is not running"); }
}

function logout() {
  localStorage.clear();
  location.reload();
}

function togglePassword(inputId, iconId) {
  const input = document.getElementById(inputId);
  const icon = document.getElementById(iconId);
  if (input.type === "password") {
    input.type = "text";
    icon.setAttribute("data-lucide", "eye-off");
  } else {
    input.type = "password";
    icon.setAttribute("data-lucide", "eye");
  }
  lucide.createIcons();
}

// --- APP INIT & ROUTING ---
function initApp() {
  document.getElementById("authPage").style.display = "none";
  document.getElementById("app").style.display = "flex";
  document.getElementById("topNavUsername").textContent = localStorage.getItem("username") || "User";
  loadTasks();
  loadRoutines();
  loadProfile();
  switchView("overview");
}

function switchView(view) {
  const views = ["overviewView", "tasksView", "profileView", "routinesView", "calendarView", "analyticsView"];
  views.forEach(v => {
    const el = document.getElementById(v);
    if(el) el.style.display = "none";
  });
  
  const navs = ["navOverview", "navTasks", "navRoutines", "navCalendar", "navAnalytics"];
  navs.forEach(n => {
    const el = document.getElementById(n);
    if(el) el.classList.remove("active");
  });

  if (view === 'overview') {
    document.getElementById("overviewView").style.display = "flex";
    document.getElementById("navOverview").classList.add("active");
    renderOverview();
  } else if (view === 'tasks') {
    document.getElementById("tasksView").style.display = "flex";
    document.getElementById("navTasks").classList.add("active");
  } else if (view === 'profile') {
    document.getElementById("profileView").style.display = "flex";
    loadProfile();
  } else if (view === 'routines') {
    document.getElementById("routinesView").style.display = "flex";
    document.getElementById("navRoutines").classList.add("active");
  } else if (view === 'calendar') {
    document.getElementById("calendarView").style.display = "flex";
    if(document.getElementById("navCalendar")) document.getElementById("navCalendar").classList.add("active");
    renderFullCalendar();
  } else if (view === 'analytics') {
    document.getElementById("analyticsView").style.display = "flex";
    if(document.getElementById("navAnalytics")) document.getElementById("navAnalytics").classList.add("active");
    renderAnalytics();
  }
  const profilePopup = document.getElementById("profilePopup");
  if (profilePopup) profilePopup.classList.remove("active");
  const noticePopup = document.getElementById("noticePopup");
  if (noticePopup) noticePopup.classList.remove("active");
  
  // Close mobile sidebar if open
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("mobileOverlay");
  if (sidebar && sidebar.classList.contains("mobile-open")) {
    sidebar.classList.remove("mobile-open");
    overlay.classList.remove("active");
  }

  lucide.createIcons();
}

// --- DATA FETCHING ---
async function loadTasks() {
  const userId = localStorage.getItem("userId");
  try {
    const res = await fetch(`${API_BASE}/tasks?userId=${userId}`);
    tasks = await res.json();
    renderTasks();
    renderOverview();
  } catch (err) { console.error("Failed to load tasks", err); }
}

// PROFILE POPUP LOGIC
function toggleProfilePopup() {
  const popup = document.getElementById('profilePopup');
  const notice = document.getElementById('noticePopup');
  if (notice) notice.classList.remove('active');
  if (popup) popup.classList.toggle('active');
}

function toggleNoticePopup() {
  const popup = document.getElementById('noticePopup');
  const profile = document.getElementById('profilePopup');
  if (profile) profile.classList.remove('active');
  if (popup) popup.classList.toggle('active');
  if (window.lucide) lucide.createIcons();
}

// MOBILE MENU LOGIC
function toggleMobileMenu() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('mobileOverlay');
  if (sidebar && overlay) {
    sidebar.classList.toggle('mobile-open');
    overlay.classList.toggle('active');
  }
}

// Close profile popup when clicking outside
document.addEventListener('click', function(e) {
  const popup = document.getElementById('profilePopup');
  const container = document.getElementById('profileDropdownContainer');
  if (popup && popup.classList.contains('active')) {
    if (!container.contains(e.target)) {
      popup.classList.remove('active');
    }
  }
  const notice = document.getElementById('noticePopup');
  const noticeWrap = document.getElementById('noticeWrap');
  if (notice && notice.classList.contains('active') && noticeWrap && !noticeWrap.contains(e.target)) {
    notice.classList.remove('active');
  }
});

async function loadProfile() {
  const userId = localStorage.getItem("userId");
  try {
    const res = await fetch(`${API_BASE}/profile/${userId}`);
    const data = await res.json();
    
    // Update old profile view (if still used)
    const profUser = document.getElementById("profileUsername");
    if (profUser) profUser.textContent = data.username;
    const profComp = document.getElementById("profileCompleted");
    if (profComp) profComp.textContent = data.totalCompleted;
    const profStreak = document.getElementById("profileStreak");
    if (profStreak) profStreak.textContent = data.streak ?? 0;
    const profSince = document.getElementById("profileMemberSince");
    if (profSince) profSince.textContent = new Date(data.memberSince).toLocaleDateString("en-US", { month: 'long', year: 'numeric' });
    
    // Update new popup
    const popupUser = document.getElementById("popupUsername");
    if (popupUser) popupUser.textContent = data.username;
    const popupEmail = document.getElementById("popupEmail");
    if (popupEmail) popupEmail.textContent = data.email || "hello@dailydots.com";
    
    // Set avatars to first letter
    const firstLetter = data.username ? data.username.charAt(0).toUpperCase() : 'U';
    const topNavAvatar = document.getElementById("topNavAvatarLetter");
    if (topNavAvatar) topNavAvatar.textContent = firstLetter;
    const popupAvatar = document.getElementById("popupAvatarLetter");
    if (popupAvatar) popupAvatar.textContent = firstLetter;

  } catch (err) { console.error("Failed to load profile", err); }
}

// --- QUICK ADD ---
async function handleQuickAdd(e) {
  if (e.key === "Enter") {
    e.preventDefault();
    await addTask();
  }
}

async function addTask() {
  const input = document.getElementById("taskInput");
  const title = input.value.trim();
  if (!title) return;
  const today = new Date();
  const dueDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const userId = localStorage.getItem("userId");
  const task = { title, description: "", category: "Work", dueDate, completed: false, userId, priority: "medium" };
  try {
    await fetch(`${API_BASE}/tasks`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(task)
    });
    input.value = "";
    loadTasks();
  } catch (err) { alert("Failed to add task"); }
}

// --- ADD / EDIT TASK MODAL LOGIC ---
let editingTaskId = null;

function toDateInputValue(value) {
  if (!value) return "";
  const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function setTaskModalMode(mode) {
  const isEdit = mode === "edit";
  document.getElementById("taskModalHeading").textContent = isEdit ? "Edit Task" : "Add Task";
  document.getElementById("taskModalSubheading").textContent = isEdit ? "Update any of the details below." : "Keep going, you got this!";
  document.getElementById("taskModalSubmitLabel").textContent = isEdit ? "Save Changes" : "Add Task";
}

function setTaskCategory(name) {
  const el = document.getElementById("modalTaskCategoryText");
  if (!el) return;
  const clean = categoryName(name);
  el.dataset.category = clean;
  el.innerHTML = `<i data-lucide="${categoryIcon(clean)}"></i> ${escapeInsightText(clean)}`;
  const list = document.getElementById("customCategoryList");
  if (list) list.style.display = "none";
  if (window.lucide) lucide.createIcons();
}

function openAddTaskModal() {
  editingTaskId = null;
  setTaskModalMode("add");

  const today = new Date();
  const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  
  document.getElementById("modalTaskTitle").value = "";
  const dateInput = document.getElementById("modalTaskDue");
  dateInput.value = dateStr;
  dateInput.min = dateStr; // Restrict past dates

  setTaskCategory("Work");
  
  const priText = document.getElementById("modalTaskPriorityText");
  if(priText) priText.innerText = "Medium";

  document.getElementById("modalTaskDesc").value = "";
  document.getElementById("customCategoryList").style.display = "none";
  document.getElementById("customPriorityList").style.display = "none";
  
  document.getElementById("addTaskModal").style.display = "flex";
  document.getElementById("modalTaskTitle").focus();
}

function closeAddTaskModal() {
  document.getElementById("addTaskModal").style.display = "none";
  document.getElementById("customCategoryList").style.display = "none";
  document.getElementById("customPriorityList").style.display = "none";
  editingTaskId = null;
}

let isSubmittingTask = false;
async function submitModalTask() {
  if (isSubmittingTask) return;
  
  const title = document.getElementById("modalTaskTitle").value.trim();
  const dueDate = document.getElementById("modalTaskDue").value;
  const category = document.getElementById("modalTaskCategoryText").dataset.category || "Work";
  const priority = document.getElementById("modalTaskPriorityText").innerText.trim().toLowerCase();
  const description = document.getElementById("modalTaskDesc").value.trim();

  if (!title) {
    alert("Please enter a task title.");
    return;
  }

  const userId = localStorage.getItem("userId");
  const task = { title, description, category, dueDate, priority };
  const taskId = editingTaskId;

  if (!taskId) {
    task.completed = false;
    task.userId = userId;
  }
  
  isSubmittingTask = true;
  try {
    const res = await fetch(taskId ? `${API_BASE}/tasks/${taskId}` : `${API_BASE}/tasks`, {
      method: taskId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(task)
    });
    if (!res.ok) throw new Error("Save failed");
    closeAddTaskModal();
    await loadTasks();
  } catch (err) {
    alert(taskId ? "Failed to update task." : "Failed to add task.");
  } finally {
  isSubmittingTask = false;
  }
}

// --- RENDER TASKS (MAIN) ---
function getPriority(dateString) {
  if (!dateString) return "medium";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dateString);
  due.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return "high";
  if (diffDays <= 2) return "high";
  if (diffDays <= 7) return "medium";
  return "low";
}

function taskPriority(task) {
  const stored = task && task.priority ? String(task.priority).toLowerCase() : "";
  if (stored === "high" || stored === "medium" || stored === "low") return stored;
  return getPriority(task && task.dueDate);
}

function completedBeforeToday(task) {
  if (!task || !task.completed || !task.completedAt) return false;
  const completedDate = new Date(task.completedAt);
  if (Number.isNaN(completedDate.getTime())) return false;
  completedDate.setHours(0, 0, 0, 0);
  const todayDate = new Date();
  todayDate.setHours(0, 0, 0, 0);
  return completedDate.getTime() < todayDate.getTime();
}

function scheduleEndOfDayRefresh() {
  const now = new Date();
  const nextMidnight = new Date(now);
  nextMidnight.setHours(24, 0, 0, 0);
  const delay = Math.max(nextMidnight.getTime() - now.getTime(), 1000);
  setTimeout(() => {
    renderTasks();
    renderOverview();
    if (document.getElementById("analyticsView")?.style.display === "flex") renderAnalytics();
    scheduleEndOfDayRefresh();
  }, delay);
}

function renderTasks() {
  const searchQuery = document.getElementById("searchInput")?.value.trim().toLowerCase() || "";
  const filterStatus = document.getElementById("filterStatus")?.value || "all";
  const filterCategory = document.getElementById("filterCategory")?.value || "all";
  const filterPriority = document.getElementById("filterPriority")?.value || "all";
  
  const overdueList = document.getElementById("overdueTasks");
  const routineList = document.getElementById("routineTasks");
  const todayList = document.getElementById("todayTasks");
  const upcomingList = document.getElementById("upcomingTasks");
  const completedList = document.getElementById("completedTasks");

  const overdueColumn = document.getElementById("overdueColumn");
  const routineColumn = document.getElementById("routinesColumn");
  const todayColumn = document.getElementById("todayColumn");
  const upcomingColumn = document.getElementById("upcomingColumn");
  const completedColumn = document.getElementById("completedColumn");
  const noTasksMessage = document.getElementById("noTasksMessage");

  if(overdueList) overdueList.innerHTML = "";
  if(routineList) routineList.innerHTML = "";
  if(todayList) todayList.innerHTML = "";
  if(upcomingList) upcomingList.innerHTML = "";
  if(completedList) completedList.innerHTML = "";

  let counts = { overdue: 0, routines: 0, today: 0, upcoming: 0, completed: 0 };

  tasks.forEach(task => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(task.dueDate);
    due.setHours(0, 0, 0, 0);
    const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    const priority = taskPriority(task);

    if (searchQuery && !(task.title || "").toLowerCase().includes(searchQuery)) return;
    if (filterStatus === "active" && task.completed) return;
    if (filterStatus === "completed" && !task.completed) return;
    if (filterCategory !== "all" && categoryName(task.category) !== filterCategory) return;
    if (filterPriority !== "all" && priority !== filterPriority) return;

    if (completedBeforeToday(task)) return;

    const div = document.createElement("div");
    div.className = `task ${task.completed ? 'completed' : ''}`;
    div.style.cursor = "pointer";
    div.onclick = (e) => {
      // prevent side panel if clicking checkbox
      if(!e.target.closest('button')) openTaskDetails(task._id);
    };

    div.innerHTML = `
      <div class="priority-dot dot-${priority}"></div>
      <div style="flex:1;">
        <strong>${task.title}</strong>
        ${task.description ? `<p style="font-size:13px; color:var(--text-muted); margin-bottom:8px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${task.description}</p>` : ""}
        <div style="margin-top: 8px;">
          ${task.category ? categoryBadge(task.category) : ""}
          <small>Due: ${task.dueDate}</small>
        </div>
      </div>
      <div class="buttons" style="margin-left:16px;">
        <button class="complete-btn ${task.completed ? 'done' : ''}" onclick="event.stopPropagation(); toggleComplete('${task._id}')" title="${task.completed ? 'Completed' : 'Mark as Done'}">
          ${task.completed ? '<i data-lucide="check"></i>' : ''}
        </button>
      </div>
    `;

    if (filterStatus === "completed") {
      if(completedList) completedList.appendChild(div);
      counts.completed++;
    } else if (diffDays < 0) {
      if(overdueList) overdueList.appendChild(div);
      counts.overdue++;
    } else if (diffDays === 0 || (task.completed && diffDays > 0)) {
      if(todayList) todayList.appendChild(div);
      counts.today++;
    } else {
      if(upcomingList) upcomingList.appendChild(div);
      counts.upcoming++;
    }
  });

  // Render Routines in Routines Column if not completed
  if (typeof routines !== 'undefined' && filterStatus !== "completed") {
    const todayStr = localDateKey(new Date());
    routines.forEach(r => {
      const status = routineDotStatus(r, todayStr);
      if (status !== "pending" && status !== "completed") return;
      const isCompleted = status === "completed";
      
      if (searchQuery && !(r.title || "").toLowerCase().includes(searchQuery)) return;
      if (filterCategory !== "all" && categoryName(r.category) !== filterCategory) return;
      if (filterPriority !== "all") return;
      
        const div = document.createElement("div");
      div.className = `task ${isCompleted ? 'completed' : ''}`;
        div.style.cursor = "pointer";
        div.onclick = (e) => {
          if(!e.target.closest('button')) switchView('routines');
        };
        div.innerHTML = `
          <div style="flex:1;">
          <strong class="labeled-icon">${routineIconHtml(r)} ${escapeInsightText(r.title || "")}</strong>
            <div style="margin-top: 8px;">
              <span class="category-badge" style="background:var(--bg-main); color:var(--text-muted); border: 1px solid var(--border);">Routine</span>
              ${r.category ? categoryBadge(r.category) : ""}
            </div>
          </div>
          <div class="buttons" style="margin-left:16px;">
          <button class="complete-btn ${isCompleted ? 'done' : ''}" onclick="event.stopPropagation(); ${isCompleted ? `undoRoutine('${r._id}')` : `completeRoutine('${r._id}')`}" title="${isCompleted ? 'Undo' : 'Mark as Done'}">
            ${isCompleted ? '<i data-lucide="check"></i>' : ''}
            </button>
          </div>
        `;
        if(routineList) routineList.appendChild(div);
        counts.routines++;
    });
  }

  if(overdueColumn) overdueColumn.style.display = counts.overdue > 0 ? "block" : "none";
  if(routineColumn) routineColumn.style.display = counts.routines > 0 ? "block" : "none";
  if(todayColumn) todayColumn.style.display = counts.today > 0 ? "block" : "none";
  if(upcomingColumn) upcomingColumn.style.display = counts.upcoming > 0 ? "block" : "none";
  if(completedColumn) completedColumn.style.display = counts.completed > 0 ? "block" : "none";

  const totalCounts = counts.overdue + counts.routines + counts.today + counts.upcoming + counts.completed;
  if (noTasksMessage) {
    if (totalCounts === 0) {
      if (tasks.length === 0) {
        noTasksMessage.innerHTML = `
          <p style="font-size:24px; color:var(--text-muted); font-weight:600;">Welcome!</p>
          <p style="font-size:15px; color:var(--text-muted); margin-top:8px;">Add your first task to get started.</p>
        `;
      } else {
        noTasksMessage.innerHTML = `
          <p style="font-size:24px; color:var(--text-muted); font-weight:600;">You're all caught up!</p>
          <p style="font-size:15px; color:var(--text-muted); margin-top:8px;">Enjoy your free time or add a new task.</p>
        `;
      }
      noTasksMessage.style.display = "block";
    } else {
      noTasksMessage.style.display = "none";
    }
  }

  lucide.createIcons();
}

function missedDaysBeforeToday(routine) {
  if (routine.paused) return 0;
  let missed = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  for (let i = 0; i < 21; i++) {
    cursor.setDate(cursor.getDate() - 1);
    const status = routineDotStatus(routine, localDateKey(cursor));
    if (status === "missed") missed += 1;
    else if (status === "off") continue;
    else break;
  }
  return missed;
}

function renderHomeNotes(overdueTasks, routineList, todayStr) {
  const box = document.getElementById("noticeList");
  const badge = document.getElementById("noticeBadge");
  if (!box) return;
  const notes = [];

  if (overdueTasks.length === 1) {
    notes.push({ kind: "overdue", icon: "clock", label: "Overdue", title: overdueTasks[0].title, detail: "Finish it soon" });
  } else if (overdueTasks.length === 2) {
    notes.push({ kind: "overdue", icon: "clock", label: "Overdue", title: `${overdueTasks[0].title} and ${overdueTasks[1].title}`, detail: "Finish them soon" });
  } else if (overdueTasks.length > 2) {
    notes.push({ kind: "overdue", icon: "clock", label: "Overdue", title: `${overdueTasks.length} tasks`, detail: "Finish them soon" });
  }

  const slipping = routineList
    .map((routine) => ({ routine, missed: missedDaysBeforeToday(routine) }))
    .filter((item) => item.missed >= 2 && routineDotStatus(item.routine, todayStr) !== "completed")
    .sort((a, b) => b.missed - a.missed);

  if (slipping.length === 1) {
    const { routine, missed } = slipping[0];
    const when = routineDotStatus(routine, todayStr) === "pending" ? "Do it today" : "Do it on the next day";
    notes.push({ kind: "routine", icon: "repeat", label: "Routine", title: routine.title, detail: `Missed ${missed} days. ${when}` });
  } else if (slipping.length > 1) {
    const first = slipping[0].routine.title;
    const second = slipping[1].routine.title;
    const named = slipping.length === 2 ? `${first} and ${second}` : `${first}, ${second}, and ${slipping.length - 2} more`;
    notes.push({ kind: "routine", icon: "repeat", label: "Routine", title: named, detail: "Missed a few days. Do them soon" });
  }

  if (badge) {
    badge.hidden = notes.length === 0;
    badge.textContent = notes.length ? String(notes.length) : "";
  }
  if (!notes.length) {
    box.innerHTML = `<p class="notice-empty">You're all caught up.</p>`;
    return;
  }
  box.innerHTML = notes.map((note) => `
    <article class="home-note is-${note.kind}">
      <span class="home-note-icon"><i data-lucide="${note.icon}"></i></span>
      <div class="home-note-copy">
        <small>${escapeInsightText(note.label)}</small>
        <strong>${escapeInsightText(note.title)}</strong>
        <span>${escapeInsightText(note.detail)}</span>
      </div>
    </article>
  `).join("");
}

// --- RENDER OVERVIEW (DASHBOARD) ---
function renderOverview() {
  const username = localStorage.getItem("username") || "there";
  const hour = new Date().getHours();
  let timeGreeting = "Good evening";
  if (hour < 12) timeGreeting = "Good morning";
  else if (hour < 18) timeGreeting = "Good afternoon";
  
  const elDashGreeting = document.getElementById("dashGreeting");
  if(elDashGreeting) elDashGreeting.textContent = `${timeGreeting}, ${username}`;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = localDateKey(today);
  const routineList = typeof routines !== "undefined" ? routines : [];

  const homeDate = document.getElementById("homeDate");
  if (homeDate) {
    homeDate.textContent = today.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  }

  const overdueTasks = tasks.filter(t => !t.completed && dueDay(t) && dueDay(t) < todayStr);
  const dueTodayTasks = tasks.filter(t => dueDay(t) === todayStr);
  const earlyDone = tasks.filter(t => taskCountDay(t) === todayStr && dueDay(t) > todayStr);
  const dueRoutines = routineList.filter(r => {
    const status = routineDotStatus(r, todayStr);
    return status === "pending" || status === "completed";
  });
  const openToday = overdueTasks.length + dueTodayTasks.filter(t => !t.completed).length + dueRoutines.filter(r => routineDotStatus(r, todayStr) !== "completed").length;
  const doneCount = dueTodayTasks.filter(t => t.completed).length + earlyDone.length + dueRoutines.filter(r => routineDotStatus(r, todayStr) === "completed").length;
  const totalToday = overdueTasks.length + dueTodayTasks.length + earlyDone.length + dueRoutines.length;
  const progressPct = totalToday ? Math.round((doneCount / totalToday) * 100) : 0;
  
  const elDashSub = document.getElementById("dashSubGreeting");
  if (elDashSub) {
    if (totalToday === 0) elDashSub.textContent = "Nothing on the list today.";
    else if (openToday === 0) elDashSub.textContent = "Today's list is finished.";
    else elDashSub.textContent = `${openToday} left to finish today.`;
  }

  const progressLabel = document.getElementById("homeProgressLabel");
  const progressPctEl = document.getElementById("homeProgressPct");
  const progressFill = document.getElementById("homeProgressFill");
  if (progressLabel) progressLabel.textContent = totalToday ? `${doneCount} of ${totalToday} done` : "No items for today";
  if (progressPctEl) progressPctEl.textContent = `${progressPct}%`;
  if (progressFill) progressFill.style.width = `${progressPct}%`;
  renderHomeNotes(overdueTasks, routineList, todayStr);

  const todayList = document.getElementById("homeTodayList");
  const todayCount = document.getElementById("homeTodayCount");
  if (todayList) {
    if (todayCount) todayCount.textContent = totalToday ? `${openToday} open` : "";

    const taskRow = (task, label) => `
      <div class="home-row ${task.completed ? "done" : ""}" onclick="openTaskDetails('${task._id}')">
        <button type="button" class="complete-btn ${task.completed ? "done" : ""}" onclick="event.stopPropagation(); toggleComplete('${task._id}')" title="${task.completed ? "Completed" : "Mark as Done"}">${task.completed ? '<i data-lucide="check"></i>' : ""}</button>
        <div class="home-row-copy">
          <strong>${escapeInsightText(task.title)}</strong>
          <small>${escapeInsightText(label)}</small>
        </div>
      </div>`;
    const routineRow = (routine) => {
      const done = routineDotStatus(routine, todayStr) === "completed";
      return `
        <div class="home-row ${done ? "done" : ""}" onclick="switchView('routines')">
          <button type="button" class="complete-btn ${done ? "done" : ""}" onclick="event.stopPropagation(); ${done ? `undoRoutine('${routine._id}')` : `completeRoutine('${routine._id}')`}" title="${done ? "Undo" : "Mark as Done"}">${done ? '<i data-lucide="check"></i>' : ""}</button>
          <div class="home-row-copy">
            <strong class="labeled-icon">${routineIconHtml(routine)} ${escapeInsightText(routine.title || "")}</strong>
            <small>Routine</small>
          </div>
        </div>`;
    };

    let html = "";
    if (overdueTasks.length) {
      html += `<div class="home-group-label">Overdue</div>`;
      overdueTasks.forEach(task => { html += taskRow(task, "Overdue"); });
    }
    const openDue = dueTodayTasks.filter(t => !t.completed);
    const openRoutines = dueRoutines.filter(r => routineDotStatus(r, todayStr) !== "completed");
    if (openDue.length || openRoutines.length) {
      if (overdueTasks.length) html += `<div class="home-group-label">Due today</div>`;
      openDue.forEach(task => { html += taskRow(task, categoryName(task.category || "Task")); });
      openRoutines.forEach(routine => { html += routineRow(routine); });
    }
    todayList.innerHTML = html || `<div class="home-empty-box"><p class="home-empty">Nothing planned for today.</p></div>`;

    const doneDue = dueTodayTasks.filter(t => t.completed);
    const doneRoutines = dueRoutines.filter(r => routineDotStatus(r, todayStr) === "completed");
    const doneCard = document.getElementById("homeDoneCard");
    const doneList = document.getElementById("homeDoneList");
    if (doneList) {
      let doneHtml = "";
      doneDue.forEach(task => { doneHtml += taskRow(task, categoryName(task.category || "Task")); });
      earlyDone.forEach(task => { doneHtml += taskRow(task, earlyDueLabel(task)); });
      doneRoutines.forEach(routine => { doneHtml += routineRow(routine); });
      doneList.innerHTML = doneHtml;
    }
    if (doneCard) doneCard.hidden = !(doneDue.length || earlyDone.length || doneRoutines.length);
  }

  const upcomingList = document.getElementById("homeUpcomingList");
  if (upcomingList) {
    const upcoming = tasks
      .filter(t => !t.completed && dueDay(t) && dueDay(t) > todayStr)
      .sort((a, b) => dueDay(a).localeCompare(dueDay(b)))
      .slice(0, 5);
    if (upcoming.length === 0) {
      upcomingList.innerHTML = `<div class="home-empty-box"><p class="home-empty">Nothing after today.</p></div>`;
    } else {
      upcomingList.innerHTML = upcoming.map(task => {
        const [year, month, day] = dueDay(task).split("-").map(Number);
        const when = new Date(year, month - 1, day).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
        return `<div class="home-row" onclick="openTaskDetails('${task._id}')">
          <div class="home-row-copy">
            <strong>${escapeInsightText(task.title)}</strong>
            <small>${escapeInsightText(categoryName(task.category || "Task"))}</small>
              </div>
          <span class="home-date-chip">${escapeInsightText(when)}</span>
        </div>`;
      }).join("");
    }
  }

  lucide.createIcons();
}

// --- TASK DETAILS SIDE PANEL ---
function openTaskDetails(id) {
  const task = tasks.find(t => t._id === id);
  if(!task) return;
  document.getElementById("panelTitle").textContent = task.title;
  document.getElementById("panelDesc").textContent = task.description || "No description provided.";
  document.getElementById("panelPriority").textContent = taskPriority(task).toUpperCase();
  document.getElementById("panelCategory").textContent = categoryName(task.category || "General");
  document.getElementById("panelDue").textContent = new Date(task.dueDate).toLocaleDateString("en-US", { day: 'numeric', month: 'short', year: 'numeric' });
  document.getElementById("panelCreated").textContent = new Date(task.createdAt).toLocaleDateString("en-US", { day: 'numeric', month: 'short', year: 'numeric' });
  
  document.getElementById("panelEditBtn").onclick = () => editTask(id);
  document.getElementById("panelDeleteBtn").onclick = () => { deleteTask(id); closeTaskDetails(); };
  
  document.getElementById("taskDetailsOverlay").style.display = "block";
  setTimeout(() => {
    document.getElementById("taskDetailsPanel").style.right = "0";
  }, 10);
}

function closeTaskDetails() {
  document.getElementById("taskDetailsPanel").style.right = "-450px";
  setTimeout(() => {
    document.getElementById("taskDetailsOverlay").style.display = "none";
  }, 300);
}

// --- ROUTINES LOGIC ---
let routines = [];

async function loadRoutines() {
  const userId = localStorage.getItem("userId");
  if (!userId) return;
  try {
    const res = await fetch(`${API_BASE}/routines?userId=${userId}`);
    if (res.ok) {
      routines = await res.json();
      renderRoutines();
      renderTasks();
      renderOverview();
      if (document.getElementById("analyticsView")?.style.display === "flex") renderAnalytics();
    }
  } catch (err) { console.error("Failed to load routines", err); }
}

function renderRoutines() {
  const list = document.getElementById("routinesList");
  if (!list) return;
  list.innerHTML = "";
  const todayStr = localDateKey(new Date());
  const weekKeys = currentWeekKeys(new Date());
  
  if (routines.length === 0) {
    list.innerHTML = `<div style="grid-column: 1 / -1; text-align:center; padding:50px 20px;">
      <p style="font-size:24px; color:var(--text-muted); font-weight:600;">Ready to set some daily goals?</p>
    </div>`;
    document.getElementById("routinesProgressText").textContent = "None today";
    document.getElementById("routinesProgressBar").style.width = `0%`;
    document.getElementById("routinesProgressMsg").textContent = `Ready to set some daily goals?`;
    return;
  }
  
  const dueToday = routines.filter((routine) => {
    const status = routineDotStatus(routine, todayStr);
    return status === "pending" || status === "completed";
  });
  const completedToday = dueToday.filter((routine) => routineDotStatus(routine, todayStr) === "completed").length;

  routines.forEach((routine) => {
    const status = routineDotStatus(routine, todayStr);
    const streak = `${routine.currentStreak || 0}-day streak`;
    const meta = routine.paused ? `Paused · ${streak} kept` : streak;
    let action = `<span class="routine-status">Not today</span>`;
    if (status === "pending") {
      action = `<button type="button" class="complete-btn" onclick="completeRoutine('${routine._id}')" title="Mark as Done"></button>`;
    } else if (status === "completed") {
      action = `<button type="button" class="complete-btn done" onclick="undoRoutine('${routine._id}')" title="Undo"><i data-lucide="check"></i></button><span class="routine-status done">Done today</span>`;
    } else if (status === "paused" || routine.paused) {
      action = `<span class="routine-status">Paused</span>`;
    }
    
    list.innerHTML += `
      <article class="routine-card ${routine.paused ? "is-paused" : ""}">
        <div class="routine-card-top">
          <div class="routine-icon">${routineIconHtml(routine)}</div>
          <div class="routine-card-actions">
            <button type="button" class="routine-icon-btn" onclick="editRoutine('${routine._id}')" title="Edit"><i data-lucide="pencil"></i></button>
            <button type="button" class="routine-icon-btn" onclick="toggleRoutinePause('${routine._id}')" title="${routine.paused ? "Resume" : "Pause"}"><i data-lucide="${routine.paused ? "play" : "pause"}"></i></button>
            <button type="button" class="routine-icon-btn danger" onclick="deleteRoutine('${routine._id}')" title="Delete Routine"><i data-lucide="trash-2"></i></button>
          </div>
        </div>
        <h4>${escapeInsightText(routine.title || "")}</h4>
        <div class="routine-meta">
          ${categoryBadge(routine.category || "Personal")}
          <span>${escapeInsightText(routineScheduleLabel(routine))}</span>
        </div>
        <p class="routine-streak"><i data-lucide="flame"></i> ${escapeInsightText(meta)}</p>
        <p class="routine-week-line">${escapeInsightText(routineWeekLine(routine, weekKeys, todayStr))}</p>
        <div class="routine-card-foot">${action}</div>
      </article>
    `;
  });
  
  const pct = dueToday.length ? Math.round((completedToday / dueToday.length) * 100) : 0;
  document.getElementById("routinesProgressText").textContent = dueToday.length ? `${completedToday} of ${dueToday.length}` : "None today";
  document.getElementById("routinesProgressBar").style.width = `${pct}%`;
  document.getElementById("routinesProgressMsg").textContent = dueToday.length
    ? `${completedToday} of ${dueToday.length} routines due today are finished.`
    : "No routines are scheduled for today.";
  
  lucide.createIcons();
}

let editingRoutineId = null;

function setRoutineModalDays(days) {
  document.querySelectorAll("#routineDays .day-chip").forEach((btn) => {
    btn.classList.toggle("active", days.includes(Number(btn.dataset.day)));
  });
}

function selectedRoutineDays() {
  return [...document.querySelectorAll("#routineDays .day-chip.active")].map((btn) => Number(btn.dataset.day));
}

function toggleRoutineDay(day) {
  const btn = document.querySelector(`#routineDays .day-chip[data-day="${day}"]`);
  if (!btn) return;
  if (btn.classList.contains("active") && selectedRoutineDays().length === 1) return;
  btn.classList.toggle("active");
}

function setRoutineDays(preset) {
  if (preset === "weekdays") setRoutineModalDays([1, 2, 3, 4, 5]);
  else if (preset === "weekends") setRoutineModalDays([0, 6]);
  else setRoutineModalDays([0, 1, 2, 3, 4, 5, 6]);
}

function openAddRoutineModal() {
  editingRoutineId = null;
  document.getElementById("routineModalHeading").textContent = "Create a Routine";
  document.getElementById("routineModalSubmit").textContent = "Save Routine";
  document.getElementById("routineTitle").value = "";
  const category = document.getElementById("routineCategory");
  if (category) category.value = "Personal";
  setRoutineDays("all");
  document.getElementById("addRoutineModal").style.display = "flex";
  document.getElementById("routineTitle").focus();
}

function editRoutine(id) {
  const routine = routines.find((item) => item._id === id);
  if (!routine) return;
  editingRoutineId = id;
  document.getElementById("routineModalHeading").textContent = "Edit Routine";
  document.getElementById("routineModalSubmit").textContent = "Save changes";
  document.getElementById("routineTitle").value = routine.title || "";
  const category = document.getElementById("routineCategory");
  if (category) category.value = categoryName(routine.category || "Personal");
  setRoutineModalDays(routineActiveDays(routine));
  document.getElementById("addRoutineModal").style.display = "flex";
  document.getElementById("routineTitle").focus();
}

function closeAddRoutineModal() {
  editingRoutineId = null;
  document.getElementById("addRoutineModal").style.display = "none";
}

let isSubmittingRoutine = false;
async function submitRoutine() {
  if (isSubmittingRoutine) return;
  const title = document.getElementById("routineTitle").value.trim();
  const category = document.getElementById("routineCategory") ? document.getElementById("routineCategory").value : "Personal";
  const icon = categoryIcon(category);
  const activeDays = selectedRoutineDays();
  const userId = localStorage.getItem("userId");
  
  if (!title) return alert("Please enter a routine name!");
  if (!activeDays.length) return alert("Pick at least one day.");
  
  isSubmittingRoutine = true;
  try {
    if (editingRoutineId) {
      await fetch(`${API_BASE}/routines/${editingRoutineId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, icon, category, activeDays })
      });
    } else {
    await fetch(`${API_BASE}/routines`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, title, icon, category, activeDays })
    });
    }
    closeAddRoutineModal();
    loadRoutines();
  } catch (err) {
    alert(editingRoutineId ? "Error saving routine." : "Error adding routine.");
  } finally {
    isSubmittingRoutine = false;
  }
}

async function completeRoutine(id) {
  try {
    const res = await fetch(`${API_BASE}/routines/${id}/complete`, { method: "PUT" });
    if (!res.ok) throw new Error("complete failed");
    loadRoutines();
  } catch (err) { alert("Error completing routine."); }
}

async function undoRoutine(id) {
  try {
    const res = await fetch(`${API_BASE}/routines/${id}/undo`, { method: "PUT" });
    if (!res.ok) throw new Error("undo failed");
    loadRoutines();
  } catch (err) { alert("Error undoing routine."); }
}

async function toggleRoutinePause(id) {
  const routine = routines.find((item) => item._id === id);
  if (!routine) return;
  try {
    const res = await fetch(`${API_BASE}/routines/${id}/pause`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paused: !routine.paused })
    });
    if (!res.ok) throw new Error("pause failed");
    loadRoutines();
  } catch (err) { alert("Error updating routine."); }
}

async function deleteRoutine(id) {
  if (!confirm("Are you sure you want to delete this routine? This will delete all its history.")) return;
  try {
    await fetch(`${API_BASE}/routines/${id}`, {
      method: "DELETE"
    });
    loadRoutines();
  } catch (err) { alert("Error deleting routine."); }
}

// --- API ACTIONS ---
async function toggleComplete(id) {
  const task = tasks.find(t => t._id === id);
  if (!task) return;
  const completed = !task.completed;
  const previousCompleted = task.completed;
  const previousCompletedAt = task.completedAt;
  task.completed = completed;
  task.completedAt = completed ? new Date().toISOString() : null;
  renderTasks();
  renderOverview();
  try {
    const res = await fetch(`${API_BASE}/tasks/${id}`, {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ 
        completed,
        completedAt: task.completedAt
      })
    });
    if (!res.ok) throw new Error("Update failed");
    loadTasks();
  } catch (err) {
    task.completed = previousCompleted;
    task.completedAt = previousCompletedAt;
    renderTasks();
    renderOverview();
    console.error(err);
  }
}

function editTask(id) {
  const task = tasks.find(t => t._id === id);
  if (!task) return;

  editingTaskId = id;
  setTaskModalMode("edit");

  document.getElementById("modalTaskTitle").value = task.title || "";
  const dateInput = document.getElementById("modalTaskDue");
  dateInput.value = toDateInputValue(task.dueDate);
  dateInput.removeAttribute("min");

  const catText = document.getElementById("modalTaskCategoryText");
  setTaskCategory(task.category || "Work");

  const priText = document.getElementById("modalTaskPriorityText");
  if (priText) {
    const priority = taskPriority(task);
    priText.innerText = priority.charAt(0).toUpperCase() + priority.slice(1);
  }

  document.getElementById("modalTaskDesc").value = task.description || "";
  document.getElementById("customCategoryList").style.display = "none";
  document.getElementById("customPriorityList").style.display = "none";

  document.getElementById("taskDetailsPanel").style.right = "-450px";
  document.getElementById("taskDetailsOverlay").style.display = "none";
  document.getElementById("addTaskModal").style.display = "flex";
  if (window.lucide) lucide.createIcons();
}

async function deleteTask(id) {
  if (!confirm("Delete this task?")) return;
  try {
    await fetch(`${API_BASE}/tasks/${id}`, { method: "DELETE" });
    loadTasks();
  } catch (err) { console.error(err); }
}

// --- INITIALIZATION & GLOBAL LISTENERS ---
const dailyThoughts = ["Discipline is the bridge between goals and success.", "Small steps every day lead to big changes.", "Focus on being productive instead of busy.", "Don't wait. The time will never be just right."];
function updateDailyThought() {
  const textEl = document.getElementById("dailyThoughtText");
  if(textEl) textEl.innerHTML = `"${dailyThoughts[new Date().getDay() % dailyThoughts.length]}"<br><span style="font-weight:600; font-style:normal; margin-top:8px; display:inline-block; color:var(--text-main);">— DailyDots</span>`;
}



document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.target.closest('button')) {
    const taskModal = document.getElementById('addTaskModal');
    const routineModal = document.getElementById('addRoutineModal');
    const taskOpen = taskModal && taskModal.style.display === 'flex';
    const routineOpen = routineModal && routineModal.style.display === 'flex';
    if (taskOpen || routineOpen) {
      e.preventDefault();
      if (taskOpen) submitModalTask();
      else submitRoutine();
      return;
    }
  }
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
    if (e.key === 'Escape') { e.target.blur(); document.getElementById('shortcutsHelp').style.display = 'none'; closeAddRoutineModal(); closeTaskDetails(); }
    return;
  }
  if (e.key === 'Escape') { document.getElementById('shortcutsHelp').style.display = 'none'; closeAddRoutineModal(); closeTaskDetails(); }
  else if (e.key.toLowerCase() === 'n') { e.preventDefault(); switchView('tasks'); document.getElementById("taskInput")?.focus(); }
  else if (e.key === '/') { e.preventDefault(); switchView('tasks'); document.getElementById("globalSearchInput")?.focus(); }
  else if (e.key.toLowerCase() === 'o') { switchView('overview'); }
  else if (e.key.toLowerCase() === 't') { switchView('tasks'); }
});

// --- CALENDAR LOGIC ---
let calDate = new Date();

// Dates that stay the same every year.
const fixedHolidays = {
  "01-01": "New Year's Day",
  "01-26": "Republic Day",
  "04-14": "Tamil New Year",
  "05-01": "May Day",
  "08-15": "Independence Day",
  "10-02": "Gandhi Jayanti",
  "12-25": "Christmas"
};

// Lunar festivals shift each year. Dates follow the Tamil Nadu holiday lists.
const yearHolidays = {
  2025: {
    "01-13": "Bhogi",
    "01-14": "Pongal",
    "01-15": "Thiruvalluvar Day",
    "01-16": "Uzhavar Thirunal",
    "08-16": "Krishna Jayanthi",
    "09-05": "Onam / Milad-un-Nabi",
    "10-01": "Ayudha Pooja",
    "10-02": "Vijaya Dasami",
    "10-20": "Diwali"
  },
  2026: {
    "01-14": "Bhogi",
    "01-15": "Pongal",
    "01-16": "Thiruvalluvar Day",
    "01-17": "Uzhavar Thirunal",
    "08-26": "Onam / Milad-un-Nabi",
    "09-04": "Krishna Jayanthi",
    "10-19": "Ayudha Pooja",
    "10-20": "Vijaya Dasami",
    "11-08": "Diwali"
  },
  2027: {
    "01-14": "Bhogi",
    "01-15": "Pongal",
    "01-16": "Thiruvalluvar Day",
    "01-17": "Uzhavar Thirunal",
    "08-15": "Milad-un-Nabi",
    "08-25": "Krishna Jayanthi",
    "09-12": "Onam",
    "10-08": "Ayudha Pooja",
    "10-09": "Vijaya Dasami",
    "10-29": "Diwali"
  }
};

function holidayOn(year, monthDay) {
  const names = [];
  if (fixedHolidays[monthDay]) names.push(fixedHolidays[monthDay]);
  const extra = yearHolidays[year] && yearHolidays[year][monthDay];
  if (extra) names.push(extra);
  return names.join(" / ");
}

function changeCalendarMonth(delta) {
  calDate.setMonth(calDate.getMonth() + delta);
  renderFullCalendar();
}

function renderFullCalendar() {
  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const year = calDate.getFullYear();
  const month = calDate.getMonth();
  document.getElementById("calendarMonthYear").textContent = `${monthNames[month]} ${year}`;
  
  const grid = document.getElementById("fullCalendarGrid");
  if(!grid) return;
  grid.innerHTML = "";
  
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();
  
  let dateHtml = "";
  
  // Previous month days
  for(let i = firstDay - 1; i >= 0; i--) {
    dateHtml += `<div class="calendar-day-cell other-month"><div class="calendar-date">${daysInPrevMonth - i}</div></div>`;
  }
  
  const today = new Date();
  const monthHolidays = [];
  
  // Current month days
  for(let i = 1; i <= daysInMonth; i++) {
    const isToday = (i === today.getDate() && month === today.getMonth() && year === today.getFullYear());
    const mStr = String(month+1).padStart(2, '0');
    const dStr = String(i).padStart(2, '0');
    const fullDateStr = `${year}-${mStr}-${dStr}`;
    const mdStr = `${mStr}-${dStr}`;
    
    let eventsHtml = "";
    
    const holiday = holidayOn(year, mdStr);
    if (holiday) {
      eventsHtml += `<div class="calendar-event calendar-holiday" title="${holiday}"><span class="holiday-desktop">${holiday}</span><span class="holiday-mobile">★ Holiday</span></div>`;
      monthHolidays.push({ date: i, name: holiday });
    }
    
    // Check for tasks
    const dayTasks = tasks.filter(t => t.dueDate === fullDateStr);
    if (dayTasks.length > 0) {
      eventsHtml += `<div class="calendar-event calendar-task-due">${dayTasks.length} task${dayTasks.length > 1 ? 's' : ''}</div>`;
    }
    
    dateHtml += `
      <div class="calendar-day-cell ${isToday ? 'today' : ''}">
        <div class="calendar-date">${i}</div>
        <div style="flex:1; display:flex; flex-direction:column; gap:2px; overflow-y:auto;">
          ${eventsHtml}
        </div>
      </div>
    `;
  }
  
  // Next month filler
  const totalCells = firstDay + daysInMonth;
  const nextDays = (totalCells > 35) ? 42 - totalCells : 35 - totalCells;
  for(let i = 1; i <= nextDays; i++) {
    dateHtml += `<div class="calendar-day-cell other-month"><div class="calendar-date">${i}</div></div>`;
  }
  
  grid.innerHTML = dateHtml;

  // Render Holidays List Below Calendar
  const holidaysList = document.getElementById("calendarHolidaysList");
  if(holidaysList) {
    if(monthHolidays.length > 0) {
      let html = `<h4 style="font-size:16px; color:var(--text-main); margin-bottom:8px;">Holidays in ${calDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h4>`;
      monthHolidays.forEach(h => {
        html += `<div style="background:var(--card-bg); border:1px solid var(--border); padding:12px 16px; border-radius:12px; display:flex; align-items:center; gap:12px; box-shadow: 0 2px 8px rgba(0,0,0,0.02);">
                   <div style="background:var(--primary); color:#fff; width:36px; height:36px; border-radius:8px; display:flex; align-items:center; justify-content:center; font-weight:700; font-size:14px; flex-shrink:0;">${h.date}</div>
                   <div style="font-size:14px; color:var(--text-main); font-weight:600;">${h.name}</div>
                 </div>`;
      });
      holidaysList.innerHTML = html;
    } else {
      holidaysList.innerHTML = `<p style="color:var(--text-muted); font-size:14px; font-style:italic;">No holidays this month.</p>`;
    }
  }
}

// --- ANALYTICS LOGIC ---
function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function dueDay(task) {
  if (!task || !task.dueDate) return "";
  const match = String(task.dueDate).match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : "";
}

function finishedOn(task, dateKey) {
  if (!task.completed || !task.completedAt) return false;
  const completed = new Date(task.completedAt);
  if (Number.isNaN(completed.getTime())) return false;
  return localDateKey(completed) === dateKey;
}

function taskCountDay(task) {
  const due = dueDay(task);
  if (!task.completed || !task.completedAt) return due;
  const completed = new Date(task.completedAt);
  if (Number.isNaN(completed.getTime())) return due;
  const finished = localDateKey(completed);
  if (due && finished < due) return finished;
  return due;
}

function earlyDueLabel(task) {
  const due = dueDay(task);
  const tomorrow = new Date();
  tomorrow.setHours(0, 0, 0, 0);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (due === localDateKey(tomorrow)) return "Due tomorrow";
  const [year, month, day] = due.split("-").map(Number);
  const when = new Date(year, month - 1, day).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  return `Due ${when}`;
}

function routineDoneOn(routine, dateKey) {
  return routineDotStatus(routine, dateKey) === "completed";
}

const CATEGORY_ICONS = {
  Work: "briefcase",
  Study: "book-open",
  Projects: "laptop",
  Personal: "house",
  Shopping: "shopping-bag"
};

function categoryName(value) {
  const text = String(value || "").replace(/^[^\p{L}\p{N}]+/u, "").trim();
  return text || "Personal";
}

function categoryIcon(value) {
  return CATEGORY_ICONS[categoryName(value)] || "circle";
}

function categoryBadge(value) {
  const name = categoryName(value);
  return `<span class="category-badge"><i data-lucide="${categoryIcon(name)}"></i>${escapeInsightText(name)}</span>`;
}

function routineIconName(routine) {
  const stored = String((routine && routine.icon) || "");
  if (/^[a-z0-9-]+$/i.test(stored)) return stored;
  return categoryIcon(routine && routine.category);
}

function routineIconHtml(routine) {
  return `<i data-lucide="${routineIconName(routine)}"></i>`;
}

function routineActiveDays(routine) {
  const days = Array.isArray(routine.activeDays) ? routine.activeDays.map(Number).filter((day) => day >= 0 && day <= 6) : [];
  return days.length ? [...new Set(days)] : [0, 1, 2, 3, 4, 5, 6];
}

function routineCreatedKey(routine) {
  if (!routine.createdAt) return "";
  const created = new Date(routine.createdAt);
  if (Number.isNaN(created.getTime())) return "";
  return localDateKey(created);
}

function routineDotStatus(routine, dateKey) {
  const createdKey = routineCreatedKey(routine);
  if (createdKey && dateKey < createdKey) return "empty";
  const entry = (routine.history || []).find((item) => item.date === dateKey);
  if (entry && entry.status) return entry.status;
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (!routineActiveDays(routine).includes(date.getDay())) return "off";
  if (routine.paused && (!routine.pausedAt || dateKey >= routine.pausedAt)) return "paused";
  const todayStr = localDateKey(new Date());
  if (dateKey === todayStr) return "pending";
  if (dateKey < todayStr) return "missed";
  return "off";
}

function routineScheduleLabel(routine) {
  const days = routineActiveDays(routine).slice().sort((a, b) => a - b);
  const key = days.join(",");
  if (key === "0,1,2,3,4,5,6") return "Every day";
  if (key === "1,2,3,4,5") return "Weekdays";
  if (key === "0,6") return "Weekends";
  return days.map((day) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][day]).join(", ");
}

function startOfWeek(date) {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  const weekday = day.getDay();
  const fromMonday = weekday === 0 ? 6 : weekday - 1;
  day.setDate(day.getDate() - fromMonday);
  return day;
}

function currentWeekKeys(date) {
  const start = startOfWeek(date);
  const keys = [];
  for (let i = 0; i < 7; i++) {
    const day = new Date(start);
    day.setDate(start.getDate() + i);
    keys.push(localDateKey(day));
  }
  return keys;
}

function monthDateKeys(year, monthIndex) {
  const last = new Date(year, monthIndex + 1, 0).getDate();
  const keys = [];
  for (let day = 1; day <= last; day++) keys.push(localDateKey(new Date(year, monthIndex, day)));
  return keys;
}

function routineWeekLine(routine, weekKeys, todayStr) {
  let due = 0;
  let done = 0;
  weekKeys.forEach((key) => {
    if (key > todayStr) return;
    const status = routineDotStatus(routine, key);
    if (status === "completed" || status === "missed" || status === "pending") {
      due += 1;
      if (status === "completed") done += 1;
    }
  });
  if (!due) return "Nothing scheduled this week yet.";
  return `${done} of ${due} done this week`;
}

function countLabel(count, singular) {
  return `${count} ${singular}${count === 1 ? "" : "s"}`;
}

function monthPerformanceMessage(done, planned, monthName, closed, singular) {
  const noun = singular || "item";
  if (!planned) {
    return closed ? `${monthName} had no ${noun}s on the list.` : `${monthName} is open, and no ${noun}s are scheduled yet.`;
  }
  const pct = Math.round((done / planned) * 100);
  const finished = `${countLabel(done, noun)} of ${planned}`;
  if (!closed) return `So far in ${monthName}, ${finished} are finished. The summary arrives on the last day.`;
  if (pct >= 85) return `${monthName} is complete. You finished ${finished}. That was a strong month.`;
  if (pct >= 60) return `${monthName} is complete. You finished ${finished}. A steady month.`;
  if (!done) return `${monthName} is complete. No ${noun}s were finished. Next month starts clean.`;
  return `${monthName} is complete. You finished ${finished}. Next month can be a little easier.`;
}

function insightDayStat(key, todayStr, kind) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  const ahead = key > todayStr;
  let planned = 0;
  let done = 0;
  if (!ahead && kind !== "routines") {
    const dueTasks = tasks.filter((task) => taskCountDay(task) === key);
    planned += dueTasks.length;
    done += dueTasks.filter((task) => task.completed).length;
  }
  if (!ahead && kind !== "tasks") {
    const plannedRoutines = (routines || []).filter((routine) => ["completed", "missed", "pending"].includes(routineDotStatus(routine, key)));
    planned += plannedRoutines.length;
    done += plannedRoutines.filter((routine) => routineDotStatus(routine, key) === "completed").length;
  }
  return {
    key,
    label: date.toLocaleDateString("en-US", { weekday: "short" }),
    fullLabel: date.toLocaleDateString("en-US", { weekday: "long" }),
    planned,
    done,
    pct: planned ? Math.round((done / planned) * 100) : 0,
    isToday: key === todayStr,
    ahead
  };
}

function weekBoardHtml(days) {
  return days.map((day) => {
    const value = day.ahead ? "·" : (!day.planned ? "–" : String(day.done));
    const done = !day.ahead && day.done > 0 ? "is-done" : "";
    return `
      <div class="day-tile ${day.isToday ? "is-today" : ""} ${day.ahead ? "is-ahead" : ""} ${done}">
        <span>${day.label}</span>
        <strong>${value}</strong>
      </div>
    `;
  }).join("");
}

function improvePhrase(label) {
  const name = String(label || "").toLowerCase();
  if (name.includes("english")) return "Practice English more.";
  if (name.includes("read")) return "Read more.";
  if (name.includes("study")) return "Study more.";
  if (name.includes("workout") || name.includes("exercise") || name.includes("gym")) return "Move more.";
  const clean = String(label || "").replace(/\s*\([^)]*\)/g, "").trim();
  return clean ? `Spend more time on ${clean}.` : "Pick one habit and stay with it.";
}

function monthCoachLines(keys) {
  const categories = {};
  let taskDone = 0;
  let routineDone = 0;
  keys.forEach((key) => {
    tasks.forEach((task) => {
      if (taskCountDay(task) !== key) return;
      const name = categoryName(task.category || "Personal");
      if (!categories[name]) categories[name] = { done: 0, planned: 0 };
      categories[name].planned += 1;
      if (task.completed) {
        categories[name].done += 1;
        taskDone += 1;
      }
    });
    (routines || []).forEach((routine) => {
      const status = routineDotStatus(routine, key);
      if (!["completed", "missed", "pending"].includes(status)) return;
      const name = categoryName(routine.category || "Personal");
      if (!categories[name]) categories[name] = { done: 0, planned: 0 };
      categories[name].planned += 1;
      if (status === "completed") {
        categories[name].done += 1;
        routineDone += 1;
      }
    });
  });

  let topCategory = "";
  let topDone = 0;
  let weakCategory = null;
  Object.entries(categories).forEach(([name, stat]) => {
    if (stat.done > topDone) {
      topCategory = name;
      topDone = stat.done;
    }
    if (stat.planned >= 2) {
      const ratio = stat.done / stat.planned;
      if (!weakCategory || ratio < weakCategory.ratio) weakCategory = { name, ratio };
    }
  });

  let weakRoutine = null;
  (routines || []).forEach((routine) => {
    let planned = 0;
    let done = 0;
    keys.forEach((key) => {
      const status = routineDotStatus(routine, key);
      if (!["completed", "missed", "pending"].includes(status)) return;
      planned += 1;
      if (status === "completed") done += 1;
    });
    if (planned < 3) return;
    const ratio = done / planned;
    if (!weakRoutine || ratio < weakRoutine.ratio) weakRoutine = { title: routine.title, ratio };
  });

  let focus = "Keep this pace next month.";
  if (weakRoutine && weakRoutine.ratio < 0.6) focus = improvePhrase(weakRoutine.title);
  else if (weakCategory && weakCategory.ratio < 0.6) focus = improvePhrase(weakCategory.name);

  return [
    `You finished ${taskDone} tasks and ${routineDone} routines.`,
    topCategory ? `You worked on ${topCategory} more.` : "",
    focus
  ].filter(Boolean);
}

function weekSummaryText(done, planned, prevDone, singular) {
  const open = Math.max(planned - done, 0);
  let summary = planned === 0
    ? `No ${singular}s were due from Monday through today.`
    : (open === 0 ? `All ${countLabel(done, singular)} finished since Monday.` : `Since Monday, ${countLabel(done, singular)} finished and ${open} still open.`);
  const gap = Math.abs(done - prevDone);
  if (gap >= 2) summary += ` ${gap} ${done > prevDone ? "more" : "fewer"} than last week.`;
  return summary;
}

function bestDaySentence(days) {
  const elapsed = days.filter((day) => !day.ahead && day.done > 0);
  if (!elapsed.length) return "";
  const maxDone = Math.max(...elapsed.map((day) => day.done));
  const winners = [...new Set(elapsed.filter((day) => day.done === maxDone).map((day) => day.fullLabel))];
  const lower = elapsed.filter((day) => day.done < maxDone).map((day) => day.done);
  const next = lower.length ? Math.max(...lower) : 0;
  if (winners.length === 1 && maxDone >= 2 && maxDone >= next + 2) return `${winners[0]} was the clearest day.`;
  return "";
}

function escapeInsightText(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function renderAnalytics() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = localDateKey(today);
  const routineList = routines || [];

  const dateEl = document.getElementById("insightsTodayDate");
  if (dateEl) dateEl.textContent = today.toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short" });

  const dueToday = tasks.filter(t => dueDay(t) === todayStr);
  const dueTodayDone = dueToday.filter(t => t.completed).length;
  const dueRoutines = routineList.filter(r => ["pending", "completed"].includes(routineDotStatus(r, todayStr)));
  const routinesDoneToday = dueRoutines.filter(r => routineDotStatus(r, todayStr) === "completed").length;
  const planned = dueToday.length + dueRoutines.length;
  const donePlanned = dueTodayDone + routinesDoneToday;
  const todayPct = planned ? Math.round((donePlanned / planned) * 100) : 0;

  const heroTitle = document.getElementById("insightHeroTitle");
  const heroSub = document.getElementById("insightHeroSub");
  if (planned === 0) {
    if (heroTitle) heroTitle.textContent = "Nothing due today";
    if (heroSub) heroSub.textContent = "Add a task or routine when you're ready.";
  } else {
    if (heroTitle) heroTitle.textContent = `${donePlanned} of ${planned} done`;
    const left = planned - donePlanned;
    if (heroSub) heroSub.textContent = left === 0 ? "Today's list is finished." : `${left} still open today.`;
  }
  const ring = document.getElementById("insightRing");
  if (ring) ring.style.setProperty("--pct", String(todayPct));
  const ringValue = document.getElementById("insightRingValue");
  if (ringValue) ringValue.textContent = `${todayPct}%`;

  const tasksFinishedToday = tasks.filter(t => finishedOn(t, todayStr)).length;
  const finishedToday = tasksFinishedToday + routinesDoneToday;
  const pending = tasks.filter(t => !t.completed).length;
  const overdue = tasks.filter(t => !t.completed && dueDay(t) && dueDay(t) < todayStr).length;

  let currentStreak = 0;
  let longestStreak = 0;
  routineList.forEach(r => {
    currentStreak = Math.max(currentStreak, r.currentStreak || 0);
    longestStreak = Math.max(longestStreak, r.longestStreak || 0);
  });

  const setText = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };
  setText("insightCompletedToday", finishedToday);
  setText("insightCompletedTodaySub", `${tasksFinishedToday} tasks · ${routinesDoneToday} routines`);
  setText("insightPendingTasks", pending);
  setText("insightCarryOver", overdue);
  setText("insightLongestStreak", currentStreak);
  setText("insightStreakSub", routineList.length === 0 ? "Start a routine to build one" : (longestStreak > currentStreak ? `Best ever ${longestStreak} days` : "days in a row"));

  if (overdue === 0) {
    setText("insightFocusTitle", "No overdue tasks");
    setText("insightFocusSub", "You're clear of yesterday's work.");
  } else {
    setText("insightFocusTitle", `${overdue} overdue task${overdue === 1 ? "" : "s"}`);
    setText("insightFocusSub", "Open Tasks to clear them.");
  }

  const weekKeys = currentWeekKeys(today);

  const paintChart = (kind, countId, boardId) => {
    const days = weekKeys.map((key) => insightDayStat(key, todayStr, kind));
    const done = days.reduce((sum, day) => sum + day.done, 0);
    setText(countId, done);
    const board = document.getElementById(boardId);
    if (board) board.innerHTML = weekBoardHtml(days);
  };
  paintChart("tasks", "taskWeekCount", "taskWeekProgress");
  paintChart("routines", "routineWeekCount", "routineWeekProgress");
  setText("taskWeekNote", overdue ? `${overdue} overdue` : "");

  const monthIndex = today.getMonth();
  const monthYear = today.getFullYear();
  const lastDay = new Date(monthYear, monthIndex + 1, 0).getDate();
  const isMonthEnd = today.getDate() === lastDay;
  const showLastMonth = today.getDate() <= 3 && !isMonthEnd;
  const monthPanel = document.getElementById("monthSummaryPanel");
  if (monthPanel) monthPanel.hidden = !(isMonthEnd || showLastMonth);
  if (isMonthEnd || showLastMonth) {
    const summaryMonth = showLastMonth ? new Date(monthYear, monthIndex - 1, 1) : today;
    const summaryKeys = monthDateKeys(summaryMonth.getFullYear(), summaryMonth.getMonth());
    setText("monthSummaryTitle", summaryMonth.toLocaleDateString("en-US", { month: "long" }));
    const lines = document.getElementById("monthSummaryLines");
    if (lines) {
      lines.innerHTML = monthCoachLines(summaryKeys).map((line) => `<li>${escapeInsightText(line)}</li>`).join("");
    }
  }

  const habitsBox = document.getElementById("insightHabits");
  if (habitsBox) {
    if (!routineList.length) {
      habitsBox.innerHTML = "";
    } else {
      habitsBox.innerHTML = routineList.map((routine) => {
        let due = 0;
        let done = 0;
        weekKeys.forEach((key) => {
          if (key > todayStr) return;
          const status = routineDotStatus(routine, key);
          if (!["completed", "missed", "pending"].includes(status)) return;
          due += 1;
          if (status === "completed") done += 1;
        });
        const streak = routine.currentStreak || 0;
        return `<div class="habit-row">
          <span class="habit-icon">${routineIconHtml(routine)}</span>
          <div class="habit-main">
            <strong>${escapeInsightText(routine.title || "")}</strong>
          </div>
          <span class="habit-score"><i data-lucide="flame"></i> ${streak} · ${done}/${due || 0}</span>
        </div>`;
      }).join("");
    }
  }

  if (window.lucide) lucide.createIcons();
}

window.onload = () => {
  if (localStorage.getItem("token")) initApp();
  else { document.getElementById("authPage").style.display = "flex"; document.getElementById("app").style.display = "none"; }
  updateDailyThought();
  scheduleEndOfDayRefresh();
};

window.addEventListener('click', () => {
  const catList = document.getElementById('customCategoryList');
  const priList = document.getElementById('customPriorityList');
  if (catList) catList.style.display = 'none';
  if (priList) priList.style.display = 'none';
});