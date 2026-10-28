require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("./models/user");
const Task = require("./models/task");
const Routine = require("./models/routine");

const app = express();

app.use(cors());
app.use(express.json());

/* CONNECT DATABASE */
mongoose.connect(process.env.MONGO_URL, {
  serverSelectionTimeoutMS: 5000 // 5 seconds timeout
})
  .then(() => console.log("✅ MongoDB Connected Successfully"))
  .catch(err => {
    console.error("❌ MongoDB Connection Error:");
    if (err.message.includes("IP is not whitelisted") || err.name === "MongooseServerSelectionError") {
      console.error("👉 YOUR IP IS NOT WHITELISTED in MongoDB Atlas.");
      console.error("   Please go to Atlas -> Network Access -> Add Current IP.");
    } else {
      console.error(err);
    }
  });

/* SIGNUP */
app.post("/signup", async (req, res) => {
  try {
    const { username, email, password } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ $or: [{ username }, { email }] });
    if (existingUser) {
      return res.status(400).json({
        message: existingUser.username === username ? "Username is already taken" : "Email is already registered"
      });
    }

    // HASH PASSWORD
    const hashedPassword = await bcrypt.hash(password, 10);

    // CREATE USER
    const user = new User({
      username,
      email,
      password: hashedPassword
    });

    await user.save();

    res.json({
      message: "User Created Successfully"
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error creating user" });
  }
});

/* LOGIN */
app.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    // FIND USER
    const user = await User.findOne({ username });

    if (!user) {
      return res.status(400).json({
        message: "User not found"
      });
    }

    // CHECK PASSWORD
    const validPassword = await bcrypt.compare(
      password,
      user.password
    );

    if (!validPassword) {
      return res.status(400).json({
        message: "Invalid Password"
      });
    }

    // CREATE TOKEN
    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET
    );

    // STREAK LOGIC
    const today = new Date().toISOString().split("T")[0];
    if (user.lastActiveDate !== today) {
      if (!user.lastActiveDate) {
        user.streak = 1;
      } else {
        const last = new Date(user.lastActiveDate);
        const curr = new Date(today);
        const diffDays = Math.floor((curr - last) / (1000 * 60 * 60 * 24));
        if (diffDays === 1) {
          user.streak += 1;
        } else if (diffDays > 1) {
          user.streak = 1; // Missed a day, reset streak
        }
      }
      user.lastActiveDate = today;
      await user.save();
    }

    res.json({
      token,
      userId: user._id,
      username: user.username
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

/* GET PROFILE */
app.get("/profile/:id", async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const totalCompleted = await Task.countDocuments({ userId: req.params.id, completed: true });

    res.json({
      username: user.username,
      email: user.email,
      streak: user.streak,
      memberSince: user.createdAt,
      totalCompleted
    });
  } catch (err) {
    res.status(500).json(err);
  }
});

/* GET TASKS */
app.get("/tasks", async (req, res) => {

  try {

    const userId = req.query.userId;

    const tasks = await Task.find({
      userId: userId
    });

    res.json(tasks);

  } catch (err) {

    res.status(500).json(err);

  }

});

/* ADD TASK */
app.post("/tasks", async (req, res) => {
  const task = new Task(req.body);
  await task.save();
  res.json(task);
});

/* DELETE TASK */
app.delete("/tasks/:id", async (req, res) => {
  await Task.findByIdAndDelete(req.params.id);
  res.json({ message: "Deleted" });
});

/* COMPLETE TASK */
app.put("/tasks/:id", async (req, res) => {
  const updated = await Task.findByIdAndUpdate(
    req.params.id,
    req.body,
    { new: true }
  );

  res.json(updated);
});

/* ----------------- ROUTINES ----------------- */

const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

function localDateKey(date) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function startOfLocalDay(date) {
  const d = date instanceof Date ? date : new Date(date);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addLocalDays(date, days) {
  const next = startOfLocalDay(date);
  next.setDate(next.getDate() + days);
  return next;
}

function normalizeActiveDays(days) {
  if (!Array.isArray(days)) return null;
  const cleaned = [...new Set(days.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))];
  return cleaned.length ? cleaned : null;
}

function activeDaysOf(routine) {
  return normalizeActiveDays(routine.activeDays) || ALL_WEEKDAYS.slice();
}

function syncRoutineHistory(routine) {
  const today = startOfLocalDay(new Date());
  const todayStr = localDateKey(today);
  const created = startOfLocalDay(routine.createdAt || new Date());
  if (created > today) created.setTime(today.getTime());

  const days = activeDaysOf(routine);
  routine.activeDays = days;
  if (typeof routine.paused !== "boolean") routine.paused = false;
  if (!routine.pausedAt) routine.pausedAt = "";

  const historyMap = {};
  (routine.history || []).forEach((entry) => {
    if (entry && entry.date) historyMap[entry.date] = entry.status;
  });

  const newHistory = [];
  let currentStreak = 0;
  for (let day = new Date(created); day <= today; day = addLocalDays(day, 1)) {
    const dateStr = localDateKey(day);
    const scheduled = days.includes(day.getDay());
    const existing = historyMap[dateStr];
    let status;

    if (existing === "completed") {
      status = "completed";
    } else if (!scheduled) {
      status = "off";
    } else if (routine.paused && dateStr >= (routine.pausedAt || todayStr)) {
      status = "paused";
    } else if (existing === "paused" && dateStr !== todayStr) {
      status = "paused";
    } else if (dateStr === todayStr) {
      status = "pending";
    } else if (existing === "off") {
      status = "off";
    } else {
      status = "missed";
    }

    newHistory.push({ date: dateStr, status });
    if (status === "completed") currentStreak++;
    else if (status === "missed") currentStreak = 0;
  }

  routine.history = newHistory;
  routine.currentStreak = currentStreak;
  if (currentStreak > (routine.longestStreak || 0)) {
    routine.longestStreak = currentStreak;
  }
  routine.totalCompleted = newHistory.filter((entry) => entry.status === "completed").length;
  routine.missedDays = newHistory.filter((entry) => entry.status === "missed").length;
  return routine;
}

app.get("/routines", async (req, res) => {
  try {
    const userId = req.query.userId;
    const routines = await Routine.find({ userId });

    for (const routine of routines) {
      const before = (routine.history || []).map((entry) => `${entry.date}:${entry.status}`).join("|");
      const streakBefore = routine.currentStreak || 0;
      const longestBefore = routine.longestStreak || 0;
      syncRoutineHistory(routine);
      const after = routine.history.map((entry) => `${entry.date}:${entry.status}`).join("|");
      if (before !== after || streakBefore !== routine.currentStreak || longestBefore !== routine.longestStreak) {
        await routine.save();
      }
    }

    res.json(routines);
  } catch (err) {
    res.status(500).json(err);
  }
});

app.post("/routines", async (req, res) => {
  try {
    const routine = new Routine({
      userId: req.body.userId,
      title: req.body.title,
      icon: req.body.icon || "💧",
      category: req.body.category || "🏠 Personal",
      activeDays: normalizeActiveDays(req.body.activeDays) || ALL_WEEKDAYS.slice(),
      paused: false,
      pausedAt: ""
    });
    syncRoutineHistory(routine);
    await routine.save();
    res.json(routine);
  } catch (err) {
    res.status(500).json(err);
  }
});

app.put("/routines/:id", async (req, res) => {
  try {
    const routine = await Routine.findById(req.params.id);
    if (!routine) return res.status(404).json({ message: "Routine not found" });
    if (typeof req.body.title === "string" && req.body.title.trim()) routine.title = req.body.title.trim();
    if (typeof req.body.icon === "string") routine.icon = req.body.icon.trim() || "💧";
    if (typeof req.body.category === "string" && req.body.category.trim()) routine.category = req.body.category.trim();
    const days = normalizeActiveDays(req.body.activeDays);
    if (days) routine.activeDays = days;
    syncRoutineHistory(routine);
    await routine.save();
    res.json(routine);
  } catch (err) {
    res.status(500).json(err);
  }
});

app.put("/routines/:id/complete", async (req, res) => {
  try {
    const routine = await Routine.findById(req.params.id);
    if (!routine) return res.status(404).json({ message: "Routine not found" });
    const today = startOfLocalDay(new Date());
    const todayStr = localDateKey(today);
    if (routine.paused) return res.status(400).json({ message: "Routine is paused" });
    if (!activeDaysOf(routine).includes(today.getDay())) {
      return res.status(400).json({ message: "Routine is not scheduled today" });
    }
    const todayEntry = routine.history.find((entry) => entry.date === todayStr);
    if (todayEntry) todayEntry.status = "completed";
    else routine.history.push({ date: todayStr, status: "completed" });
    syncRoutineHistory(routine);
    await routine.save();
    res.json(routine);
  } catch (err) {
    res.status(500).json(err);
  }
});

app.put("/routines/:id/undo", async (req, res) => {
  try {
    const routine = await Routine.findById(req.params.id);
    if (!routine) return res.status(404).json({ message: "Routine not found" });
    const todayStr = localDateKey(new Date());
    const todayEntry = routine.history.find((entry) => entry.date === todayStr);
    if (todayEntry && todayEntry.status === "completed") todayEntry.status = "pending";
    syncRoutineHistory(routine);
    await routine.save();
    res.json(routine);
  } catch (err) {
    res.status(500).json(err);
  }
});

app.put("/routines/:id/pause", async (req, res) => {
  try {
    const routine = await Routine.findById(req.params.id);
    if (!routine) return res.status(404).json({ message: "Routine not found" });
    const todayStr = localDateKey(new Date());
    if (req.body.paused) {
      if (!routine.paused) {
        routine.paused = true;
        routine.pausedAt = todayStr;
      }
    } else if (routine.paused) {
      syncRoutineHistory(routine);
      routine.paused = false;
      routine.pausedAt = "";
    }
    syncRoutineHistory(routine);
    await routine.save();
    res.json(routine);
  } catch (err) {
    res.status(500).json(err);
  }
});

app.delete("/routines/:id", async (req, res) => {
  await Routine.findByIdAndDelete(req.params.id);
  res.json({ message: "Deleted" });
});

/* SERVER */
app.listen(5000, () => {
  console.log("Server running on port 5000");
});