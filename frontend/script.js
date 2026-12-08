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

function escapeInsightText(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

let insightsPeriod = "week";
let insightsMonthCursor = new Date();
insightsMonthCursor.setDate(1);
insightsMonthCursor.setHours(0, 0, 0, 0);

function setInsightsPeriod(period) {
  insightsPeriod = period === "month" ? "month" : "week";
  if (insightsPeriod === "month") {
    const now = new Date();
    insightsMonthCursor = new Date(now.getFullYear(), now.getMonth(), 1);
  }
  const weekBtn = document.getElementById("insightsPeriodWeek");
  const monthBtn = document.getElementById("insightsPeriodMonth");
  const page = document.getElementById("analyticsView");
  if (weekBtn) {
    weekBtn.classList.toggle("active", insightsPeriod === "week");
    weekBtn.setAttribute("aria-selected", insightsPeriod === "week" ? "true" : "false");
  }
  if (monthBtn) {
    monthBtn.classList.toggle("active", insightsPeriod === "month");
    monthBtn.setAttribute("aria-selected", insightsPeriod === "month" ? "true" : "false");
  }
  if (page) {
    page.classList.toggle("is-week", insightsPeriod === "week");
    page.classList.toggle("is-month", insightsPeriod === "month");
  }
  const monthNav = document.getElementById("insightsMonthNav");
  if (monthNav) monthNav.hidden = insightsPeriod !== "month";
  renderAnalytics();
}

function shiftInsightsMonth(delta) {
  insightsMonthCursor = new Date(insightsMonthCursor.getFullYear(), insightsMonthCursor.getMonth() + delta, 1);
  const now = new Date();
  const maxMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  if (insightsMonthCursor > maxMonth) insightsMonthCursor = maxMonth;
  renderAnalytics();
}

function addDaysKey(date, days) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  next.setDate(next.getDate() + days);
  return next;
}

function insightsAnchorDate() {
  if (insightsPeriod === "month") return new Date(insightsMonthCursor);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

function insightsDateKeys(period, anchor = new Date()) {
  const day = new Date(anchor);
  day.setHours(0, 0, 0, 0);
  if (period === "month") {
    return monthDateKeys(day.getFullYear(), day.getMonth());
  }
  return currentWeekKeys(day);
}

function insightsPrevKeys(period, anchor = new Date()) {
  const day = new Date(anchor);
  day.setHours(0, 0, 0, 0);
  if (period === "month") {
    const prev = new Date(day.getFullYear(), day.getMonth() - 1, 1);
    return monthDateKeys(prev.getFullYear(), prev.getMonth());
  }
  const lastWeekAnchor = addDaysKey(startOfWeek(day), -1);
  return currentWeekKeys(lastWeekAnchor);
}

function insightsMonthCutoff(keys, todayStr) {
  const lastKey = keys[keys.length - 1] || todayStr;
  return lastKey < todayStr ? lastKey : todayStr;
}

function insightsPrevMonthName(anchor) {
  const prev = new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1);
  return prev.toLocaleDateString("en-US", { month: "long" });
}

function insightsElapsedKeys(keys, todayStr) {
  return keys.filter((key) => key <= todayStr);
}

function insightsDayDoneCount(key) {
  const taskDone = tasks.filter((task) => task.completed && taskCountDay(task) === key).length;
  const routineDone = (routines || []).filter((routine) => routineDotStatus(routine, key) === "completed").length;
  return taskDone + routineDone;
}

function insightsDayPlannedCount(key) {
  const taskPlanned = tasks.filter((task) => taskCountDay(task) === key).length;
  const routinePlanned = (routines || []).filter((routine) => ["completed", "missed", "pending"].includes(routineDotStatus(routine, key))).length;
  return taskPlanned + routinePlanned;
}

function insightsPeriodTotals(keys, todayStr) {
  const elapsed = insightsElapsedKeys(keys, todayStr);
  let planned = 0;
  let done = 0;
  elapsed.forEach((key) => {
    planned += insightsDayPlannedCount(key);
    done += insightsDayDoneCount(key);
  });
  return { planned, done, pct: planned ? Math.round((done / planned) * 100) : 0, elapsed };
}

function insightsWeekBuckets(keys, todayStr) {
  const buckets = [];
  for (let start = 0; start < keys.length; start += 7) {
    const slice = keys.slice(start, start + 7);
    if (!slice.length) continue;
    let done = 0;
    let planned = 0;
    let hasToday = false;
    let allAhead = true;
    slice.forEach((key) => {
      if (key === todayStr) hasToday = true;
      if (key <= todayStr) {
        allAhead = false;
        done += insightsDayDoneCount(key);
        planned += insightsDayPlannedCount(key);
      }
    });
    const index = buckets.length + 1;
    const pct = planned ? Math.round((done / planned) * 100) : 0;
    buckets.push({
      key: `w${index}`,
      label: `Wk ${index}`,
      fullLabel: `Week ${index}`,
      done,
      planned,
      pct,
      isToday: hasToday,
      ahead: allAhead
    });
  }
  return buckets;
}

function insightsBarDays(keys, todayStr, period) {
  if (period === "week") {
    return keys.map((key) => {
      const [year, month, day] = key.split("-").map(Number);
      const date = new Date(year, month - 1, day);
      return {
        key,
        label: date.toLocaleDateString("en-US", { weekday: "short" }).slice(0, 3),
        fullLabel: date.toLocaleDateString("en-US", { weekday: "long" }),
        done: key > todayStr ? 0 : insightsDayDoneCount(key),
        planned: key > todayStr ? 0 : insightsDayPlannedCount(key),
        isToday: key === todayStr,
        ahead: key > todayStr
      };
    });
  }
  return insightsWeekBuckets(keys, todayStr);
}

function insightsHeatLevel(done, maxDone) {
  if (!done) return 0;
  if (!maxDone) return 1;
  const ratio = done / maxDone;
  if (ratio >= 0.85) return 4;
  if (ratio >= 0.6) return 3;
  if (ratio >= 0.35) return 2;
  return 1;
}

function insightsBestStreakInKeys(routine, keys, todayStr) {
  let best = 0;
  let current = 0;
  keys.forEach((key) => {
    if (key > todayStr) return;
    const status = routineDotStatus(routine, key);
    if (status === "completed") {
      current += 1;
      best = Math.max(best, current);
    } else if (status === "missed" || status === "pending") {
      current = 0;
    }
  });
  return Math.max(best, routine.longestStreak || 0, routine.currentStreak || 0);
}

function insightsWeekendDipDetail(keys, todayStr) {
  let weekendPlanned = 0;
  let weekendDone = 0;
  let weekdayPlanned = 0;
  let weekdayDone = 0;
  keys.forEach((key) => {
    if (key > todayStr) return;
    const [year, month, day] = key.split("-").map(Number);
    const weekday = new Date(year, month - 1, day).getDay();
    const planned = insightsDayPlannedCount(key);
    const done = insightsDayDoneCount(key);
    if (weekday === 0 || weekday === 6) {
      weekendPlanned += planned;
      weekendDone += done;
    } else {
      weekdayPlanned += planned;
      weekdayDone += done;
    }
  });
  if (!weekendPlanned && !weekdayPlanned) return { text: "Weekends look calm so far." };
  const weekendPct = weekendPlanned ? weekendDone / weekendPlanned : 0;
  const weekdayPct = weekdayPlanned ? weekdayDone / weekdayPlanned : 0;
  if (weekdayPlanned >= 2 && weekendPlanned >= 1 && weekdayPct > 0) {
    const drop = Math.round(Math.max(0, (weekdayPct - weekendPct) / weekdayPct) * 100);
    if (drop >= 15) return { text: `Saturdays and Sundays are ${drop}% lower than weekdays.` };
  }
  if (!weekendDone) return { text: "Nothing logged on weekends." };
  return { text: `${weekendDone} finished across weekends.` };
}

function insightsTasksOnTime(periodTasks) {
  const done = periodTasks.filter((task) => task.completed);
  if (!done.length) {
    return {
      onTime: 0,
      late: 0,
      total: 0,
      pct: 0,
      title: "No finished tasks yet",
      lateText: "Nothing finished late"
    };
  }
  const onTime = done.filter((task) => {
    const due = dueDay(task);
    if (!due || !task.completedAt) return true;
    const completed = new Date(task.completedAt);
    if (Number.isNaN(completed.getTime())) return true;
    return localDateKey(completed) <= due;
  }).length;
  const late = Math.max(done.length - onTime, 0);
  const pct = Math.round((onTime / done.length) * 100);
  return {
    onTime,
    late,
    total: done.length,
    pct,
    title: `${onTime} of ${done.length} finished before the due date`,
    lateText: `${late} finished late`
  };
}

function insightsRoutinePeriodStats(routine, keys, todayStr) {
  let due = 0;
  let done = 0;
  let missed = 0;
  keys.forEach((key) => {
    if (key > todayStr) return;
    const status = routineDotStatus(routine, key);
    if (!["completed", "missed", "pending"].includes(status)) return;
    due += 1;
    if (status === "completed") done += 1;
    if (status === "missed") missed += 1;
  });
  return { due, done, missed, pct: due ? Math.round((done / due) * 100) : 0 };
}

function insightsBestDay(days) {
  const elapsed = days.filter((day) => !day.ahead && day.done > 0);
  if (!elapsed.length) return null;
  return elapsed.reduce((best, day) => (day.done > best.done ? day : best), elapsed[0]);
}

function insightsMostSkipped(routineList, keys, todayStr) {
  let worst = null;
  routineList.forEach((routine) => {
    const stats = insightsRoutinePeriodStats(routine, keys, todayStr);
    if (stats.missed <= 0) return;
    if (!worst || stats.missed > worst.missed || (stats.missed === worst.missed && stats.pct < worst.pct)) {
      worst = { title: routine.title || "Routine", missed: stats.missed, pct: stats.pct };
    }
  });
  return worst;
}

function insightsWeekendDip(keys, todayStr) {
  let weekendPlanned = 0;
  let weekendDone = 0;
  let weekdayPlanned = 0;
  let weekdayDone = 0;
  keys.forEach((key) => {
    if (key > todayStr) return;
    const [year, month, day] = key.split("-").map(Number);
    const weekday = new Date(year, month - 1, day).getDay();
    const planned = insightsDayPlannedCount(key);
    const done = insightsDayDoneCount(key);
    if (weekday === 0 || weekday === 6) {
      weekendPlanned += planned;
      weekendDone += done;
    } else {
      weekdayPlanned += planned;
      weekdayDone += done;
    }
  });
  if (!weekendPlanned && !weekdayPlanned) return null;
  if (!weekendDone && weekendPlanned === 0) {
    return { text: "Nothing logged on weekends yet." };
  }
  if (!weekendDone) return { text: "Nothing logged on weekends." };
  const weekendPct = weekendPlanned ? weekendDone / weekendPlanned : 0;
  const weekdayPct = weekdayPlanned ? weekdayDone / weekdayPlanned : 0;
  if (weekdayPlanned >= 2 && weekendPlanned >= 1 && weekendPct + 0.2 < weekdayPct) {
    return { text: `Weekends are softer — ${Math.round(weekendPct * 100)}% done.` };
  }
  return { text: `${weekendDone} finished across weekends.` };
}

function insightsCategoryBreakdown(keys, todayStr) {
  const map = {};
  insightsElapsedKeys(keys, todayStr).forEach((key) => {
    tasks.forEach((task) => {
      if (taskCountDay(task) !== key || !task.completed) return;
      const name = categoryName(task.category || "Personal");
      map[name] = (map[name] || 0) + 1;
    });
    (routines || []).forEach((routine) => {
      if (routineDotStatus(routine, key) !== "completed") return;
      const name = categoryName(routine.category || "Personal");
      map[name] = (map[name] || 0) + 1;
    });
  });
  return Object.entries(map)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);
}

function insightsMomentumCopy(pct, streak) {
  if (pct >= 85) return { title: "On a roll", sub: "Beautiful consistency — protect this rhythm." };
  if (pct >= 65) return { title: "Steady momentum", sub: "You're keeping a solid pace. One more win today helps." };
  if (pct >= 40) return { title: "Building pace", sub: streak > 0 ? `Keep the ${streak}-day streak warm with one small win.` : "Small finishes stack into a stronger week." };
  if (pct > 0) return { title: "Gentle start", sub: "Pick one easy item and cross it off — momentum loves beginnings." };
  return { title: "Fresh page", sub: "Nothing finished yet. Start tiny and let the chart grow." };
}

function renderAnalytics() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = localDateKey(today);
  const period = insightsPeriod;
  const anchor = insightsAnchorDate();
  const routineList = routines || [];
  const keys = insightsDateKeys(period, anchor);
  const prevKeys = insightsPrevKeys(period, anchor);
  const cutoff = period === "month" ? insightsMonthCutoff(keys, todayStr) : todayStr;
  const current = insightsPeriodTotals(keys, cutoff);
  const prevCutoff = period === "month"
    ? (prevKeys[prevKeys.length - 1] || cutoff)
    : localDateKey(addDaysKey(today, -7));
  const previous = insightsPeriodTotals(prevKeys, prevCutoff);
  const weekBuckets = period === "month" ? insightsWeekBuckets(keys, cutoff) : [];
  const barDays = insightsBarDays(keys, cutoff, period);
  const delta = current.pct - previous.pct;
  const weekKeys = currentWeekKeys(today);
  const page = document.getElementById("analyticsView");
  if (page) {
    page.classList.toggle("is-week", period === "week");
    page.classList.toggle("is-month", period === "month");
  }
  const monthNav = document.getElementById("insightsMonthNav");
  if (monthNav) monthNav.hidden = period !== "month";

  const setText = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  if (period === "month") {
    setText("insightsMonthTitle", anchor.toLocaleDateString("en-US", { month: "long", year: "numeric" }));
    setText("insightsRangeLabel", "Monthly overview");
    setText("insightHeroKicker", "This month");
  } else {
    setText("insightsRangeLabel", "This week so far");
    setText("insightHeroKicker", "This week");
  }

  setText("insightPctValue", `${current.pct}%`);
  const donut = document.getElementById("insightDonut");
  if (donut) requestAnimationFrame(() => donut.style.setProperty("--pct", String(current.pct)));

  if (!current.planned) {
    setText("insightHeroTitle", period === "month" ? "Nothing planned this month yet." : "Nothing planned this week yet.");
  } else {
    setText("insightHeroTitle", `Done ${current.pct}% of what you planned.`);
  }

  const deltaEl = document.getElementById("insightHeroDelta");
  if (deltaEl) {
    deltaEl.classList.remove("is-up", "is-down", "is-neutral");
    const compareLabel = period === "month" ? insightsPrevMonthName(anchor) : "last week";
    if (!previous.planned && !current.planned) {
      deltaEl.classList.add("is-neutral");
      deltaEl.textContent = period === "month" ? `vs ${compareLabel}` : "vs last week";
    } else if (delta > 0) {
      deltaEl.classList.add("is-up");
      deltaEl.textContent = `+${delta}% vs ${compareLabel}`;
    } else if (delta < 0) {
      deltaEl.classList.add("is-down");
      deltaEl.textContent = `${delta}% vs ${compareLabel}`;
    } else {
      deltaEl.classList.add("is-neutral");
      deltaEl.textContent = period === "month" ? `Same pace as ${compareLabel}` : "Same pace as last week";
    }
  }

  setText(
    "insightHeroHint",
    current.planned
      ? `${current.done} finished · ${Math.max(current.planned - current.done, 0)} still open`
      : "Add a task or check a routine to light this up."
  );

  let monthRoutineDone = 0;
  let monthRoutineDue = 0;
  let monthBestStreak = 0;
  routineList.forEach((routine) => {
    const stats = insightsRoutinePeriodStats(routine, keys, cutoff);
    monthRoutineDone += stats.done;
    monthRoutineDue += stats.due;
    monthBestStreak = Math.max(monthBestStreak, insightsBestStreakInKeys(routine, keys, cutoff));
  });
  const monthTaskKeys = insightsElapsedKeys(keys, cutoff);
  const monthPeriodTasks = tasks.filter((task) => {
    const day = taskCountDay(task);
    return day && monthTaskKeys.includes(day);
  });
  const monthTaskDone = monthPeriodTasks.filter((task) => task.completed).length;
  if (period === "month") {
    setText("insightMonthRoutineStat", `${monthRoutineDone} / ${monthRoutineDue}`);
    setText("insightMonthTaskStat", `${monthTaskDone} / ${monthPeriodTasks.length}`);
    setText("insightMonthStreakStat", `${monthBestStreak} day${monthBestStreak === 1 ? "" : "s"}`);
  }

  const bars = document.getElementById("insightDailyBars");
  if (bars && period === "week") {
    bars.style.setProperty("--insight-bar-cols", String(Math.max(barDays.length, 1)));
    const maxDone = Math.max(...barDays.map((day) => day.done), 1);
    bars.innerHTML = barDays.map((day) => {
      const height = day.ahead ? 0 : Math.max(day.done ? Math.round((day.done / maxDone) * 100) : 0, day.done ? 12 : 0);
      return `
        <div class="insight-day-col ${day.isToday ? "is-today" : ""} ${day.ahead ? "is-ahead" : ""}">
          <span class="insight-day-value">${day.ahead ? "·" : day.done}</span>
          <div class="insight-day-track">
            <div class="insight-day-fill" style="height:0%" data-height="${height}%"></div>
          </div>
          <span class="insight-day-name">${escapeInsightText(day.label)}</span>
        </div>
      `;
    }).join("");
    requestAnimationFrame(() => {
      bars.querySelectorAll(".insight-day-fill").forEach((fill) => {
        fill.style.height = fill.getAttribute("data-height") || "0%";
      });
    });
  }

  if (period === "month") {
    const heat = document.getElementById("insightHeatmap");
    if (heat) {
      const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
      const startPad = (first.getDay() + 6) % 7; // Monday-first
      const counts = keys.map((key) => ({ key, done: key > cutoff ? 0 : insightsDayDoneCount(key) }));
      const maxDone = Math.max(...counts.map((item) => item.done), 1);
      let html = "";
      for (let i = 0; i < startPad; i++) html += `<div class="insight-heat-cell is-empty"></div>`;
      counts.forEach((item) => {
        const level = item.key > cutoff ? 0 : insightsHeatLevel(item.done, maxDone);
        html += `<div class="insight-heat-cell lvl-${level}${item.key === todayStr ? " is-today" : ""}" title="${escapeInsightText(item.key)} · ${item.done} done"></div>`;
      });
      heat.innerHTML = html;
    }

    const trend = document.getElementById("insightWeekTrend");
    if (trend) {
      const bestPct = Math.max(...weekBuckets.filter((week) => !week.ahead).map((week) => week.pct), -1);
      trend.style.setProperty("--insight-trend-cols", String(Math.max(weekBuckets.length, 1)));
      trend.innerHTML = weekBuckets.map((week) => {
        const height = week.ahead ? 0 : Math.max(week.pct, week.planned ? 8 : 0);
        const isBest = !week.ahead && week.pct === bestPct && bestPct > 0;
        return `
          <div class="insight-trend-col ${isBest ? "is-best" : ""} ${week.ahead ? "is-ahead" : ""}">
            <span class="insight-trend-value">${week.ahead ? "·" : `${week.pct}%`}</span>
            <div class="insight-trend-track">
              <div class="insight-trend-fill" style="height:0%" data-height="${height}%"></div>
            </div>
            <span class="insight-trend-name">${escapeInsightText(week.label)}</span>
          </div>
        `;
      }).join("");
      requestAnimationFrame(() => {
        trend.querySelectorAll(".insight-trend-fill").forEach((fill) => {
          fill.style.height = fill.getAttribute("data-height") || "0%";
        });
      });
    }
  }

  const routinesBox = document.getElementById("insightRoutinesList");
  const routineSummary = document.getElementById("insightRoutineSummary");
  if (routinesBox) {
    if (!routineList.length) {
      routinesBox.innerHTML = `<div class="insight-empty">No routines yet. Create one to track streaks here.</div>`;
      if (routineSummary) routineSummary.textContent = "";
    } else {
      let totalDue = 0;
      let totalDone = 0;
      routinesBox.innerHTML = routineList.map((routine) => {
        const stats = insightsRoutinePeriodStats(routine, keys, cutoff);
        totalDue += stats.due;
        totalDone += stats.done;
        if (period === "month") {
          const best = insightsBestStreakInKeys(routine, keys, cutoff);
          return `
            <article class="insight-routine-card is-month-style">
              <div class="insight-routine-top">
                <h4>${escapeInsightText(routine.title || "Routine")}</h4>
                <span class="insight-routine-best"><i data-lucide="flame"></i> Best streak ${best}</span>
              </div>
              <div class="insight-routine-bar-track">
                <div class="insight-routine-bar-fill" style="width:${stats.pct}%"></div>
              </div>
              <div class="insight-routine-foot">
                <span>${stats.done} of ${stats.due || 0} days</span>
                <strong>${stats.pct}%</strong>
              </div>
            </article>
          `;
        }
        const streak = routine.currentStreak || 0;
        const dots = weekKeys.map((key) => {
          const [year, month, day] = key.split("-").map(Number);
          const date = new Date(year, month - 1, day);
          const status = routineDotStatus(routine, key);
          const letter = date.toLocaleDateString("en-US", { weekday: "narrow" });
          return `
            <div class="insight-dot-cell">
              <span>${escapeInsightText(letter)}</span>
              <div class="insight-dot ${escapeInsightText(status)}${key === todayStr ? " is-today" : ""}"></div>
            </div>
          `;
        }).join("");
        return `
          <article class="insight-routine-card">
            <div class="insight-routine-top">
              <div>
                <h4>${escapeInsightText(routine.title || "Routine")}</h4>
                <div class="insight-routine-streak"><i data-lucide="flame"></i> ${streak} day streak · ${stats.done}/${stats.due || 0}</div>
              </div>
              <span class="insight-routine-pct">${stats.pct}%</span>
            </div>
            <div class="insight-week-dots">${dots}</div>
          </article>
        `;
      }).join("");
      if (routineSummary) routineSummary.textContent = totalDue ? `${totalDone}/${totalDue} done` : "Nothing due yet";
    }
  }

  const taskKeys = insightsElapsedKeys(keys, cutoff);
  const periodTasks = tasks.filter((task) => {
    const day = taskCountDay(task);
    return day && taskKeys.includes(day);
  });
  const taskDone = periodTasks.filter((task) => task.completed).length;
  const overdueCount = periodTasks.filter((task) => {
    const due = dueDay(task);
    return !task.completed && due && due < todayStr;
  }).length;
  const taskPending = periodTasks.filter((task) => {
    if (task.completed) return false;
    const due = dueDay(task);
    return !(due && due < todayStr);
  }).length;

  const completedPct = periodTasks.length ? Math.round((taskDone / periodTasks.length) * 100) : 0;
  setText("insightTaskTotal", periodTasks.length);
  setText("insightTaskDone", taskDone);
  setText("insightTaskPending", taskPending);
  setText("insightTaskOverdue", overdueCount);
  setText("insightTaskPeriodLabel", period === "month" ? "tasks this month" : "tasks this week");
  setText("insightTaskCompletedPct", `${completedPct}% completed`);

  const statusFill = document.getElementById("insightTaskStatusFill");
  if (statusFill) {
    requestAnimationFrame(() => { statusFill.style.width = `${completedPct}%`; });
  }

  const ontime = insightsTasksOnTime(periodTasks);
  setText("insightOntimePct", `${ontime.pct}%`);
  setText("insightOntimeTitle", ontime.title);
  setText("insightOntimeLate", ontime.lateText);
  const ontimeDonut = document.getElementById("insightOntimeDonut");
  if (ontimeDonut) {
    requestAnimationFrame(() => ontimeDonut.style.setProperty("--pct", String(ontime.pct)));
  }

  const highlights = document.getElementById("insightHighlights");
  if (highlights) {
    let cards;
    if (period === "month") {
      const scored = weekBuckets.filter((week) => !week.ahead && week.planned > 0);
      const bestWeek = scored.length ? scored.reduce((best, week) => (week.pct > best.pct ? week : best), scored[0]) : null;
      let skippedCard = null;
      routineList.forEach((routine) => {
        const stats = insightsRoutinePeriodStats(routine, keys, cutoff);
        if (!stats.due) return;
        if (!skippedCard || stats.pct < skippedCard.pct || (stats.pct === skippedCard.pct && stats.done < skippedCard.done)) {
          skippedCard = { title: routine.title || "Routine", done: stats.done, due: stats.due, pct: stats.pct };
        }
      });
      const weekend = insightsWeekendDipDetail(keys, cutoff);
      cards = [
        {
          icon: "sparkles",
          label: "Best week",
          text: bestWeek ? `${bestWeek.fullLabel} at ${bestWeek.pct}%, your strongest this month.` : "No strong week yet."
        },
        {
          icon: "circle-off",
          label: "Most skipped",
          text: skippedCard && skippedCard.pct < 100
            ? `${skippedCard.title}, only ${skippedCard.done} of ${skippedCard.due} days.`
            : "No skips worth noting."
        },
        {
          icon: "cloud-sun",
          label: "Weekend dip",
          text: weekend.text
        }
      ];
    } else {
      const best = insightsBestDay(barDays);
      const skipped = insightsMostSkipped(routineList, keys, cutoff);
      const weekend = insightsWeekendDip(keys, cutoff);
      cards = [
        {
          icon: "sparkles",
          label: "Best day",
          text: best ? `${best.fullLabel}, ${best.done} done.` : "No peak day yet."
        },
        {
          icon: "circle-off",
          label: "Most skipped",
          text: skipped ? `${skipped.title} · missed ${skipped.missed}.` : "No skips worth noting."
        },
        {
          icon: "cloud-sun",
          label: "Weekend dip",
          text: weekend ? weekend.text : "Weekends look calm so far."
        }
      ];
    }
    highlights.innerHTML = cards.map((card) => `
      <article class="insight-chip">
        <p class="insights-kicker"><i data-lucide="${card.icon}"></i> ${escapeInsightText(card.label)}</p>
        <p>${escapeInsightText(card.text)}</p>
      </article>
    `).join("");
  }

  if (period === "week") {
    let bestStreak = 0;
    routineList.forEach((routine) => {
      bestStreak = Math.max(bestStreak, routine.currentStreak || 0);
    });
    const weekOverdue = tasks.filter((task) => !task.completed && dueDay(task) && dueDay(task) < todayStr).length;
    const momentumScore = Math.min(100, Math.round((current.pct * 0.7) + Math.min(bestStreak, 14) * 2 + (weekOverdue ? 0 : 8)));
    const momentum = insightsMomentumCopy(current.pct, bestStreak);
    setText("insightMomentumTitle", momentum.title);
    setText("insightMomentumSub", momentum.sub);
    setText("insightMomentumScore", String(momentumScore));
    const fill = document.getElementById("insightMomentumFill");
    if (fill) requestAnimationFrame(() => { fill.style.width = `${momentumScore}%`; });
    const strip = document.getElementById("insightCategoryStrip");
    if (strip) {
      const cats = insightsCategoryBreakdown(keys, cutoff);
      strip.innerHTML = cats.length
        ? cats.map((cat) => `
            <span class="insight-cat-pill">
              <i data-lucide="${categoryIcon(cat.name)}"></i>
              ${escapeInsightText(cat.name)} · ${cat.count}
            </span>
          `).join("")
        : `<span class="insight-cat-pill">No finished categories yet</span>`;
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