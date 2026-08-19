import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart,
} from "recharts";
import {
  Home, Utensils, Dumbbell, TrendingUp, Target, User, Plus, Flame, Droplet,
  Footprints, Check, X, ChevronRight, Trophy, Moon, Battery, Smile, Pizza,
} from "lucide-react";

/* ---------------------------------------------------------------
   STORAGE
   Saves everything to this browser's localStorage, so your data
   stays on your phone/device between visits.
--------------------------------------------------------------- */
const STORE_KEY = "fitpath-state-v1";

const todayISO = () => new Date().toISOString().slice(0, 10);
const fmt1 = (n) => (Math.round(n * 10) / 10).toString();
const uid = () => Math.random().toString(36).slice(2, 10);

const DEFAULT_STATE = {
  profile: {
    name: "Athlete",
    age: 19,
    heightCm: 183,
    startWeight: 97,
    currentWeight: 96.5,
    goalWeight: 70,
    calorieTarget: 2100,
    proteinTarget: 170,
    waterTargetMl: 3000,
    stepTarget: 8000,
    unit: "kg",
  },
  weights: [], // {id, date, weight}
  foods: [], // {id, date, meal, name, cal, protein, carbs, fat, qty}
  water: [], // {id, date, ml}
  workouts: [], // {id, date, name, exercises:[{name,sets:[{reps,weight}]}], notes}
  goals: [
    { id: uid(), title: "Reach 90 kg", type: "weight", target: 90, deadline: "", done: false },
    { id: uid(), title: "Go to gym 4x this week", type: "custom", target: 4, current: 0, deadline: "", done: false },
    { id: uid(), title: "Hit protein target 5 days", type: "custom", target: 5, current: 0, deadline: "", done: false },
  ],
  checkins: [], // {id, date, sleep, energy, mood, hunger, workout, steps}
  steps: {}, // date -> number
};

function loadState(setState, setLoaded) {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      setState({ ...DEFAULT_STATE, ...parsed, profile: { ...DEFAULT_STATE.profile, ...parsed.profile } });
    } else {
      setState(DEFAULT_STATE);
    }
  } catch (e) {
    setState(DEFAULT_STATE);
  }
  setLoaded(true);
}

function saveState(state) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error("save failed", e);
  }
}

/* ---------------------------------------------------------------
   SMALL HELPERS
--------------------------------------------------------------- */
function bmi(weightKg, heightCm) {
  const h = heightCm / 100;
  return weightKg / (h * h);
}

function dailyTotals(foods, date) {
  return foods
    .filter((f) => f.date === date)
    .reduce(
      (acc, f) => ({
        cal: acc.cal + f.cal * f.qty,
        protein: acc.protein + f.protein * f.qty,
        carbs: acc.carbs + f.carbs * f.qty,
        fat: acc.fat + f.fat * f.qty,
      }),
      { cal: 0, protein: 0, carbs: 0, fat: 0 }
    );
}

function dailyWater(water, date) {
  return water.filter((w) => w.date === date).reduce((a, w) => a + w.ml, 0);
}

function computeStreak(dates) {
  // dates: sorted unique array of ISO date strings where condition was met
  if (dates.length === 0) return 0;
  const set = new Set(dates);
  let streak = 0;
  let d = new Date();
  for (;;) {
    const iso = d.toISOString().slice(0, 10);
    if (set.has(iso)) {
      streak += 1;
      d.setDate(d.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

const WORKOUT_TEMPLATES = {
  Push: ["Bench Press", "Overhead Press", "Incline Dumbbell Press", "Triceps Pushdown", "Lateral Raise"],
  Pull: ["Deadlift", "Lat Pulldown", "Barbell Row", "Face Pull", "Bicep Curl"],
  Legs: ["Squat", "Romanian Deadlift", "Leg Press", "Leg Curl", "Calf Raise"],
  "Full Body": ["Squat", "Bench Press", "Barbell Row", "Overhead Press", "Plank"],
};

/* ---------------------------------------------------------------
   ROOT APP
--------------------------------------------------------------- */
export default function App() {
  const [state, setState] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState("home");

  useEffect(() => {
    loadState(setState, setLoaded);
  }, []);

  useEffect(() => {
    if (loaded && state) {
      const t = setTimeout(() => saveState(state), 400);
      return () => clearTimeout(t);
    }
  }, [state, loaded]);

  const update = useCallback((fn) => {
    setState((prev) => {
      const next = typeof fn === "function" ? fn(prev) : fn;
      return { ...prev, ...next };
    });
  }, []);

  if (!loaded || !state) {
    return (
      <div style={styles.loadingWrap}>
        <div style={styles.loadingPulse} />
        <div style={{ color: "#8A8F98", fontFamily: FONT_BODY, marginTop: 14 }}>Loading FitPath…</div>
        <style>{GLOBAL_CSS}</style>
      </div>
    );
  }

  const today = todayISO();
  const todayFoodTotals = dailyTotals(state.foods, today);
  const todayWater = dailyWater(state.water, today);
  const todaySteps = state.steps[today] || 0;
  const todayWorkout = state.workouts.find((w) => w.date === today);
  const currentBMI = bmi(state.profile.currentWeight, state.profile.heightCm);

  const gymDates = [...new Set(state.workouts.map((w) => w.date))];
  const proteinHitDates = [...new Set(state.foods.map((f) => f.date))].filter(
    (d) => dailyTotals(state.foods, d).protein >= state.profile.proteinTarget * 0.9
  );
  const waterHitDates = [...new Set(state.water.map((w) => w.date))].filter(
    (d) => dailyWater(state.water, d) >= state.profile.waterTargetMl * 0.9
  );
  const checkinDates = state.checkins.map((c) => c.date);

  const streaks = {
    gym: computeStreak(gymDates),
    protein: computeStreak(proteinHitDates),
    water: computeStreak(waterHitDates),
    checkin: computeStreak(checkinDates),
  };

  const TABS = [
    { id: "home", label: "Home", icon: Home },
    { id: "food", label: "Food", icon: Utensils },
    { id: "workout", label: "Workout", icon: Dumbbell },
    { id: "progress", label: "Progress", icon: TrendingUp },
    { id: "goals", label: "Goals", icon: Target },
    { id: "profile", label: "Profile", icon: User },
  ];

  return (
    <div style={styles.app}>
      <style>{GLOBAL_CSS}</style>
      <div style={styles.shell}>
        <TopBar profile={state.profile} streaks={streaks} />
        <div style={styles.content}>
          {tab === "home" && (
            <HomeTab
              state={state}
              update={update}
              today={today}
              todayFoodTotals={todayFoodTotals}
              todayWater={todayWater}
              todaySteps={todaySteps}
              todayWorkout={todayWorkout}
              currentBMI={currentBMI}
              streaks={streaks}
              setTab={setTab}
            />
          )}
          {tab === "food" && <FoodTab state={state} update={update} today={today} totals={todayFoodTotals} />}
          {tab === "workout" && <WorkoutTab state={state} update={update} today={today} />}
          {tab === "progress" && <ProgressTab state={state} currentBMI={currentBMI} />}
          {tab === "goals" && <GoalsTab state={state} update={update} />}
          {tab === "profile" && <ProfileTab state={state} update={update} />}
        </div>
        <BottomNav tabs={TABS} tab={tab} setTab={setTab} />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   TOP BAR
--------------------------------------------------------------- */
function TopBar({ profile, streaks }) {
  const bestStreak = Math.max(streaks.gym, streaks.protein, streaks.water, streaks.checkin);
  return (
    <div style={styles.topBar}>
      <div>
        <div style={styles.topBarGreeting}>Hey, {profile.name}</div>
        <div style={styles.topBarSub}>{new Date().toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}</div>
      </div>
      <div style={styles.streakPill}>
        <Flame size={15} color="#C6FF3D" strokeWidth={2.4} />
        <span style={{ marginLeft: 5 }}>{bestStreak}</span>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   HOME TAB
--------------------------------------------------------------- */
function HomeTab({ state, update, today, todayFoodTotals, todayWater, todaySteps, todayWorkout, currentBMI, streaks, setTab }) {
  const { profile, weights } = state;
  const lost = profile.startWeight - profile.currentWeight;
  const remaining = Math.max(profile.currentWeight - profile.goalWeight, 0);
  const totalToLose = profile.startWeight - profile.goalWeight;
  const progressPct = totalToLose > 0 ? Math.min(Math.max((lost / totalToLose) * 100, 0), 100) : 0;

  const calRemaining = Math.max(profile.calorieTarget - todayFoodTotals.cal, 0);
  const proteinRemaining = Math.max(profile.proteinTarget - todayFoodTotals.protein, 0);

  const [quickWeight, setQuickWeight] = useState("");

  const logWeight = () => {
    const w = parseFloat(quickWeight);
    if (!w || w <= 0) return;
    update((prev) => {
      const filtered = prev.weights.filter((x) => x.date !== today);
      return {
        weights: [...filtered, { id: uid(), date: today, weight: w }].sort((a, b) => a.date.localeCompare(b.date)),
        profile: { ...prev.profile, currentWeight: w },
      };
    });
    setQuickWeight("");
  };

  return (
    <div style={styles.tabPad}>
      {/* Hero progress card */}
      <div style={styles.heroCard}>
        <div style={styles.heroLabel}>WEIGHT PROGRESS</div>
        <div style={styles.heroRow}>
          <div>
            <div style={styles.heroBig}>{fmt1(profile.currentWeight)}</div>
            <div style={styles.heroUnit}>kg current</div>
          </div>
          <ChevronRight size={22} color="#5A5F68" />
          <div>
            <div style={{ ...styles.heroBig, color: "#C6FF3D" }}>{fmt1(profile.goalWeight)}</div>
            <div style={styles.heroUnit}>kg goal</div>
          </div>
        </div>
        <div style={styles.progressTrack}>
          <div style={{ ...styles.progressFill, width: `${progressPct}%` }} />
        </div>
        <div style={styles.heroFooterRow}>
          <span>{fmt1(lost)} kg lost</span>
          <span>{Math.round(progressPct)}% there</span>
          <span>{fmt1(remaining)} kg to go</span>
        </div>
      </div>

      {/* Quick weight log */}
      <div style={styles.card}>
        <div style={styles.cardTitleRow}>
          <span style={styles.cardTitle}>Log today's weight</span>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <input
            style={styles.input}
            type="number"
            inputMode="decimal"
            placeholder={`${fmt1(profile.currentWeight)}`}
            value={quickWeight}
            onChange={(e) => setQuickWeight(e.target.value)}
          />
          <button style={styles.btnPrimary} onClick={logWeight}>
            Save
          </button>
        </div>
      </div>

      {/* Stat grid */}
      <div style={styles.statGrid}>
        <StatCard icon={<TrendingUp size={16} color="#C6FF3D" />} label="BMI" value={fmt1(currentBMI)} sub={bmiLabel(currentBMI)} />
        <StatCard icon={<Flame size={16} color="#FF5F5F" />} label="Calories left" value={Math.round(calRemaining)} sub={`of ${profile.calorieTarget}`} />
        <StatCard icon={<Dumbbell size={16} color="#7DD3FC" />} label="Protein left" value={`${Math.round(proteinRemaining)}g`} sub={`of ${profile.proteinTarget}g`} />
        <StatCard icon={<Footprints size={16} color="#C6FF3D" />} label="Steps" value={todaySteps} sub={`goal ${profile.stepTarget}`} />
      </div>

      {/* Water */}
      <div style={styles.card}>
        <div style={styles.cardTitleRow}>
          <span style={styles.cardTitle}>
            <Droplet size={15} color="#7DD3FC" style={{ marginRight: 6, verticalAlign: -2 }} />
            Water
          </span>
          <span style={styles.cardSub}>
            {(todayWater / 1000).toFixed(2)} / {(profile.waterTargetMl / 1000).toFixed(1)} L
          </span>
        </div>
        <div style={styles.progressTrackSm}>
          <div
            style={{
              ...styles.progressFillBlue,
              width: `${Math.min((todayWater / profile.waterTargetMl) * 100, 100)}%`,
            }}
          />
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          {[250, 500, 750].map((ml) => (
            <button
              key={ml}
              style={styles.chipBtn}
              onClick={() =>
                update((prev) => ({ water: [...prev.water, { id: uid(), date: today, ml }] }))
              }
            >
              +{ml}ml
            </button>
          ))}
        </div>
      </div>

      {/* Today's workout status */}
      <div style={styles.card} onClick={() => setTab("workout")}>
        <div style={styles.cardTitleRow}>
          <span style={styles.cardTitle}>Today's workout</span>
        </div>
        {todayWorkout ? (
          <div style={styles.workoutDoneRow}>
            <Check size={16} color="#C6FF3D" />
            <span style={{ marginLeft: 6 }}>{todayWorkout.name} logged — {todayWorkout.exercises.length} exercises</span>
          </div>
        ) : (
          <div style={styles.emptyRow}>No workout logged yet today. Tap Workout to add one.</div>
        )}
      </div>

      {/* Streak row */}
      <div style={styles.streakGrid}>
        <StreakChip label="Gym" value={streaks.gym} />
        <StreakChip label="Protein" value={streaks.protein} />
        <StreakChip label="Water" value={streaks.water} />
        <StreakChip label="Check-in" value={streaks.checkin} />
      </div>

      <DailyCheckin state={state} update={update} today={today} />
    </div>
  );
}

function bmiLabel(v) {
  if (v < 18.5) return "underweight";
  if (v < 25) return "normal";
  if (v < 30) return "overweight";
  return "obese range";
}

function StatCard({ icon, label, value, sub }) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statIconRow}>
        {icon}
        <span style={styles.statLabel}>{label}</span>
      </div>
      <div style={styles.statValue}>{value}</div>
      <div style={styles.statSub}>{sub}</div>
    </div>
  );
}

function StreakChip({ label, value }) {
  return (
    <div style={styles.streakChip}>
      <Flame size={13} color={value > 0 ? "#C6FF3D" : "#4A4E56"} />
      <div style={styles.streakChipVal}>{value}</div>
      <div style={styles.streakChipLabel}>{label}</div>
    </div>
  );
}

function DailyCheckin({ state, update, today }) {
  const existing = state.checkins.find((c) => c.date === today);
  const [vals, setVals] = useState(
    existing || { sleep: 3, energy: 3, mood: 3, hunger: 3, workout: 3, steps: 3 }
  );
  const [saved, setSaved] = useState(!!existing);

  const fields = [
    { key: "sleep", label: "Sleep", icon: Moon },
    { key: "energy", label: "Energy", icon: Battery },
    { key: "mood", label: "Mood", icon: Smile },
    { key: "hunger", label: "Hunger", icon: Pizza },
  ];

  const save = () => {
    update((prev) => {
      const filtered = prev.checkins.filter((c) => c.date !== today);
      return { checkins: [...filtered, { id: uid(), date: today, ...vals }] };
    });
    setSaved(true);
  };

  return (
    <div style={styles.card}>
      <div style={styles.cardTitleRow}>
        <span style={styles.cardTitle}>Daily check-in</span>
        {saved && <span style={{ ...styles.cardSub, color: "#C6FF3D" }}>Saved ✓</span>}
      </div>
      {fields.map((f) => (
        <div key={f.key} style={styles.ratingRow}>
          <div style={styles.ratingLabel}>
            <f.icon size={14} color="#8A8F98" style={{ marginRight: 6, verticalAlign: -2 }} />
            {f.label}
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                onClick={() => {
                  setVals((v) => ({ ...v, [f.key]: n }));
                  setSaved(false);
                }}
                style={{
                  ...styles.ratingDot,
                  background: vals[f.key] >= n ? "#C6FF3D" : "#22242A",
                  color: vals[f.key] >= n ? "#0E0F12" : "#5A5F68",
                }}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      ))}
      {!saved && (
        <button style={{ ...styles.btnPrimary, width: "100%", marginTop: 10 }} onClick={save}>
          Save check-in
        </button>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------
   FOOD TAB
--------------------------------------------------------------- */
function FoodTab({ state, update, today, totals }) {
  const [form, setForm] = useState({ name: "", cal: "", protein: "", carbs: "", fat: "", qty: 1, meal: "Breakfast" });
  const { profile } = state;

  const addFood = () => {
    if (!form.name || !form.cal) return;
    update((prev) => ({
      foods: [
        ...prev.foods,
        {
          id: uid(),
          date: today,
          meal: form.meal,
          name: form.name,
          cal: parseFloat(form.cal) || 0,
          protein: parseFloat(form.protein) || 0,
          carbs: parseFloat(form.carbs) || 0,
          fat: parseFloat(form.fat) || 0,
          qty: parseFloat(form.qty) || 1,
        },
      ],
    }));
    setForm({ name: "", cal: "", protein: "", carbs: "", fat: "", qty: 1, meal: form.meal });
  };

  const removeFood = (id) => update((prev) => ({ foods: prev.foods.filter((f) => f.id !== id) }));

  const meals = ["Breakfast", "Lunch", "Dinner", "Snack"];
  const todayFoods = state.foods.filter((f) => f.date === today);

  return (
    <div style={styles.tabPad}>
      <div style={styles.card}>
        <div style={styles.cardTitleRow}>
          <span style={styles.cardTitle}>Today's totals</span>
        </div>
        <div style={styles.macroGrid}>
          <MacroPill label="Cal" value={Math.round(totals.cal)} target={profile.calorieTarget} color="#FF5F5F" />
          <MacroPill label="Protein" value={Math.round(totals.protein)} target={profile.proteinTarget} color="#C6FF3D" unit="g" />
          <MacroPill label="Carbs" value={Math.round(totals.carbs)} unit="g" color="#7DD3FC" />
          <MacroPill label="Fat" value={Math.round(totals.fat)} unit="g" color="#FBBF77" />
        </div>
        <div style={styles.tinyNote}>Calorie & macro values are estimates you enter — not medical advice.</div>
      </div>

      <div style={styles.card}>
        <div style={styles.cardTitleRow}>
          <span style={styles.cardTitle}>Add food</span>
        </div>
        <div style={styles.mealSelectRow}>
          {meals.map((m) => (
            <button
              key={m}
              onClick={() => setForm((f) => ({ ...f, meal: m }))}
              style={{ ...styles.mealChip, ...(form.meal === m ? styles.mealChipActive : {}) }}
            >
              {m}
            </button>
          ))}
        </div>
        <input style={styles.input} placeholder="Food name (e.g. Chicken shawarma)" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
        <div style={styles.inputRow}>
          <input style={styles.inputSm} type="number" placeholder="kcal" value={form.cal} onChange={(e) => setForm((f) => ({ ...f, cal: e.target.value }))} />
          <input style={styles.inputSm} type="number" placeholder="protein g" value={form.protein} onChange={(e) => setForm((f) => ({ ...f, protein: e.target.value }))} />
          <input style={styles.inputSm} type="number" placeholder="carbs g" value={form.carbs} onChange={(e) => setForm((f) => ({ ...f, carbs: e.target.value }))} />
        </div>
        <div style={styles.inputRow}>
          <input style={styles.inputSm} type="number" placeholder="fat g" value={form.fat} onChange={(e) => setForm((f) => ({ ...f, fat: e.target.value }))} />
          <input style={styles.inputSm} type="number" placeholder="qty" value={form.qty} onChange={(e) => setForm((f) => ({ ...f, qty: e.target.value }))} />
          <button style={styles.btnPrimary} onClick={addFood}>
            <Plus size={16} />
          </button>
        </div>
      </div>

      {meals.map((m) => {
        const items = todayFoods.filter((f) => f.meal === m);
        if (items.length === 0) return null;
        return (
          <div key={m} style={styles.card}>
            <div style={styles.cardTitleRow}>
              <span style={styles.cardTitle}>{m}</span>
              <span style={styles.cardSub}>{Math.round(items.reduce((a, i) => a + i.cal * i.qty, 0))} kcal</span>
            </div>
            {items.map((f) => (
              <div key={f.id} style={styles.foodRow}>
                <div>
                  <div style={styles.foodName}>{f.name} {f.qty > 1 ? `×${f.qty}` : ""}</div>
                  <div style={styles.foodMacro}>{Math.round(f.cal * f.qty)} kcal · {Math.round(f.protein * f.qty)}g protein</div>
                </div>
                <button style={styles.iconBtn} onClick={() => removeFood(f.id)}>
                  <X size={14} color="#8A8F98" />
                </button>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

function MacroPill({ label, value, target, unit = "", color }) {
  return (
    <div style={styles.macroPill}>
      <div style={{ ...styles.macroPillBar, background: color }} />
      <div style={styles.macroPillLabel}>{label}</div>
      <div style={styles.macroPillValue}>
        {value}
        {unit}
        {target ? <span style={styles.macroPillTarget}>/{target}{unit}</span> : null}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   WORKOUT TAB
--------------------------------------------------------------- */
function WorkoutTab({ state, update, today }) {
  const [building, setBuilding] = useState(null); // {name, exercises: [{name, sets:[{reps,weight}]}]}
  const [customExName, setCustomExName] = useState("");

  const startTemplate = (name) => {
    const exercises = WORKOUT_TEMPLATES[name].map((n) => ({ name: n, sets: [{ reps: "", weight: "" }] }));
    setBuilding({ name, exercises, notes: "" });
  };

  const startBlank = () => setBuilding({ name: "Custom Workout", exercises: [], notes: "" });

  const addExercise = () => {
    if (!customExName) return;
    setBuilding((b) => ({ ...b, exercises: [...b.exercises, { name: customExName, sets: [{ reps: "", weight: "" }] }] }));
    setCustomExName("");
  };

  const updateSet = (exIdx, setIdx, field, value) => {
    setBuilding((b) => {
      const exercises = [...b.exercises];
      const sets = [...exercises[exIdx].sets];
      sets[setIdx] = { ...sets[setIdx], [field]: value };
      exercises[exIdx] = { ...exercises[exIdx], sets };
      return { ...b, exercises };
    });
  };

  const addSet = (exIdx) => {
    setBuilding((b) => {
      const exercises = [...b.exercises];
      exercises[exIdx] = { ...exercises[exIdx], sets: [...exercises[exIdx].sets, { reps: "", weight: "" }] };
      return { ...b, exercises };
    });
  };

  const saveWorkout = () => {
    if (!building || building.exercises.length === 0) return;
    update((prev) => ({
      workouts: [...prev.workouts.filter((w) => !(w.date === today && w.name === building.name)), { id: uid(), date: today, ...building }],
    }));
    setBuilding(null);
  };

  const todayWorkouts = state.workouts.filter((w) => w.date === today);
  const history = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);

  if (building) {
    return (
      <div style={styles.tabPad}>
        <div style={styles.card}>
          <div style={styles.cardTitleRow}>
            <span style={styles.cardTitle}>{building.name}</span>
            <button style={styles.iconBtn} onClick={() => setBuilding(null)}>
              <X size={16} color="#8A8F98" />
            </button>
          </div>
          {building.exercises.map((ex, exIdx) => (
            <div key={exIdx} style={styles.exerciseBlock}>
              <div style={styles.exerciseName}>{ex.name}</div>
              {ex.sets.map((s, setIdx) => (
                <div key={setIdx} style={styles.setRow}>
                  <span style={styles.setLabel}>Set {setIdx + 1}</span>
                  <input style={styles.inputXs} type="number" placeholder="reps" value={s.reps} onChange={(e) => updateSet(exIdx, setIdx, "reps", e.target.value)} />
                  <input style={styles.inputXs} type="number" placeholder="kg" value={s.weight} onChange={(e) => updateSet(exIdx, setIdx, "weight", e.target.value)} />
                </div>
              ))}
              <button style={styles.linkBtn} onClick={() => addSet(exIdx)}>
                + add set
              </button>
            </div>
          ))}
          <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
            <input style={styles.input} placeholder="Add exercise name" value={customExName} onChange={(e) => setCustomExName(e.target.value)} />
            <button style={styles.btnSecondary} onClick={addExercise}>
              Add
            </button>
          </div>
          <button style={{ ...styles.btnPrimary, width: "100%", marginTop: 14 }} onClick={saveWorkout}>
            Save workout
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.tabPad}>
      <div style={styles.card}>
        <div style={styles.cardTitleRow}>
          <span style={styles.cardTitle}>Start a workout</span>
        </div>
        <div style={styles.templateGrid}>
          {Object.keys(WORKOUT_TEMPLATES).map((t) => (
            <button key={t} style={styles.templateBtn} onClick={() => startTemplate(t)}>
              <Dumbbell size={16} color="#C6FF3D" />
              <span>{t}</span>
            </button>
          ))}
          <button style={styles.templateBtn} onClick={startBlank}>
            <Plus size={16} color="#C6FF3D" />
            <span>Custom</span>
          </button>
        </div>
      </div>

      {todayWorkouts.length > 0 && (
        <div style={styles.card}>
          <div style={styles.cardTitleRow}>
            <span style={styles.cardTitle}>Today</span>
          </div>
          {todayWorkouts.map((w) => (
            <div key={w.id} style={styles.workoutHistRow}>
              <Check size={14} color="#C6FF3D" />
              <span style={{ marginLeft: 8 }}>{w.name} — {w.exercises.length} exercises</span>
            </div>
          ))}
        </div>
      )}

      <div style={styles.card}>
        <div style={styles.cardTitleRow}>
          <span style={styles.cardTitle}>Recent history</span>
        </div>
        {history.length === 0 && <div style={styles.emptyRow}>No workouts logged yet.</div>}
        {history.map((w) => (
          <div key={w.id} style={styles.workoutHistRow}>
            <span style={styles.histDate}>{w.date.slice(5)}</span>
            <span style={{ marginLeft: 10 }}>{w.name}</span>
            <span style={{ marginLeft: "auto", color: "#5A5F68", fontSize: 12 }}>{w.exercises.length} ex</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   PROGRESS TAB
--------------------------------------------------------------- */
function ProgressTab({ state, currentBMI }) {
  const { profile, weights, workouts } = state;

  const weightData = useMemo(
    () => [{ date: "start", weight: profile.startWeight }, ...weights.map((w) => ({ date: w.date.slice(5), weight: w.weight }))],
    [weights, profile.startWeight]
  );

  const milestones = useMemo(() => {
    const start = profile.startWeight;
    const goal = profile.goalWeight;
    const steps = 5;
    const arr = [];
    for (let i = 0; i <= steps; i++) {
      arr.push(Math.round((start - ((start - goal) * i) / steps) * 10) / 10);
    }
    return arr;
  }, [profile.startWeight, profile.goalWeight]);

  // strength progression for bench-like exercise: pick most logged exercise
  const exerciseFreq = {};
  workouts.forEach((w) =>
    w.exercises.forEach((ex) => {
      exerciseFreq[ex.name] = (exerciseFreq[ex.name] || 0) + 1;
    })
  );
  const topExercise = Object.keys(exerciseFreq).sort((a, b) => exerciseFreq[b] - exerciseFreq[a])[0];
  const strengthData = [];
  if (topExercise) {
    workouts
      .filter((w) => w.exercises.some((e) => e.name === topExercise))
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach((w) => {
        const ex = w.exercises.find((e) => e.name === topExercise);
        const maxW = Math.max(...ex.sets.map((s) => parseFloat(s.weight) || 0));
        strengthData.push({ date: w.date.slice(5), weight: maxW });
      });
  }

  return (
    <div style={styles.tabPad}>
      <div style={styles.card}>
        <div style={styles.cardTitleRow}>
          <span style={styles.cardTitle}>Weight trend</span>
        </div>
        {weightData.length > 1 ? (
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={weightData}>
              <defs>
                <linearGradient id="wgrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#C6FF3D" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#C6FF3D" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#22242A" vertical={false} />
              <XAxis dataKey="date" stroke="#5A5F68" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis stroke="#5A5F68" fontSize={10} tickLine={false} axisLine={false} domain={["dataMin - 2", "dataMax + 2"]} />
              <Tooltip contentStyle={{ background: "#17191D", border: "1px solid #2A2D33", borderRadius: 8, fontSize: 12 }} />
              <Area type="monotone" dataKey="weight" stroke="#C6FF3D" strokeWidth={2} fill="url(#wgrad)" />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div style={styles.emptyRow}>Log a few weight entries to see your trend.</div>
        )}
      </div>

      <div style={styles.card}>
        <div style={styles.cardTitleRow}>
          <span style={styles.cardTitle}>Transformation ladder</span>
        </div>
        <div style={styles.ladderWrap}>
          {milestones.map((m, i) => {
            const passed = profile.currentWeight <= m + 0.05;
            return (
              <div key={i} style={styles.ladderRow}>
                <div style={{ ...styles.ladderDot, background: passed ? "#C6FF3D" : "#22242A" }} />
                <div style={{ ...styles.ladderVal, color: passed ? "#F5F6F7" : "#5A5F68" }}>{m} kg</div>
                {i === 0 && <span style={styles.ladderTag}>start</span>}
                {i === milestones.length - 1 && <span style={styles.ladderTag}>goal</span>}
              </div>
            );
          })}
        </div>
      </div>

      {topExercise && strengthData.length > 1 && (
        <div style={styles.card}>
          <div style={styles.cardTitleRow}>
            <span style={styles.cardTitle}>{topExercise} progression</span>
          </div>
          <ResponsiveContainer width="100%" height={160}>
            <LineChart data={strengthData}>
              <CartesianGrid stroke="#22242A" vertical={false} />
              <XAxis dataKey="date" stroke="#5A5F68" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis stroke="#5A5F68" fontSize={10} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: "#17191D", border: "1px solid #2A2D33", borderRadius: 8, fontSize: 12 }} />
              <Line type="monotone" dataKey="weight" stroke="#7DD3FC" strokeWidth={2} dot={{ r: 3, fill: "#7DD3FC" }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <div style={styles.card}>
        <div style={styles.cardTitleRow}>
          <span style={styles.cardTitle}>Body stats</span>
        </div>
        <div style={styles.macroGrid}>
          <MacroPill label="BMI" value={fmt1(currentBMI)} color="#C6FF3D" />
          <MacroPill label="Lost" value={fmt1(profile.startWeight - profile.currentWeight)} unit="kg" color="#FF5F5F" />
          <MacroPill label="To go" value={fmt1(Math.max(profile.currentWeight - profile.goalWeight, 0))} unit="kg" color="#7DD3FC" />
          <MacroPill label="Workouts" value={workouts.length} color="#FBBF77" />
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   GOALS TAB
--------------------------------------------------------------- */
function GoalsTab({ state, update }) {
  const [newGoal, setNewGoal] = useState("");
  const { goals, profile } = state;

  const addGoal = () => {
    if (!newGoal.trim()) return;
    update((prev) => ({
      goals: [...prev.goals, { id: uid(), title: newGoal.trim(), type: "custom", target: 1, current: 0, deadline: "", done: false }],
    }));
    setNewGoal("");
  };

  const toggleDone = (id) =>
    update((prev) => ({ goals: prev.goals.map((g) => (g.id === id ? { ...g, done: !g.done } : g)) }));

  const bump = (id, delta) =>
    update((prev) => ({
      goals: prev.goals.map((g) =>
        g.id === id ? { ...g, current: Math.max(0, Math.min((g.current || 0) + delta, g.target)) } : g
      ),
    }));

  const removeGoal = (id) => update((prev) => ({ goals: prev.goals.filter((g) => g.id !== id) }));

  return (
    <div style={styles.tabPad}>
      <div style={styles.card}>
        <div style={styles.cardTitleRow}>
          <span style={styles.cardTitle}>New goal</span>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <input style={styles.input} placeholder="e.g. Walk 8000 steps daily" value={newGoal} onChange={(e) => setNewGoal(e.target.value)} />
          <button style={styles.btnPrimary} onClick={addGoal}>
            <Plus size={16} />
          </button>
        </div>
      </div>

      {goals.map((g) => {
        const isWeightGoal = g.type === "weight";
        const pct = isWeightGoal
          ? Math.min(Math.max(((profile.startWeight - profile.currentWeight) / (profile.startWeight - g.target)) * 100, 0), 100)
          : Math.min(((g.current || 0) / g.target) * 100, 100);
        const done = isWeightGoal ? profile.currentWeight <= g.target : g.done || g.current >= g.target;
        return (
          <div key={g.id} style={styles.card}>
            <div style={styles.cardTitleRow}>
              <span style={{ ...styles.cardTitle, textDecoration: done ? "line-through" : "none", color: done ? "#5A5F68" : "#F5F6F7" }}>
                {g.title}
              </span>
              <button style={styles.iconBtn} onClick={() => removeGoal(g.id)}>
                <X size={13} color="#5A5F68" />
              </button>
            </div>
            <div style={styles.progressTrackSm}>
              <div style={{ ...styles.progressFill, width: `${pct}%`, background: done ? "#C6FF3D" : "#7DD3FC" }} />
            </div>
            <div style={styles.goalFooterRow}>
              {isWeightGoal ? (
                <span>{fmt1(profile.currentWeight)} / {g.target} kg</span>
              ) : (
                <>
                  <span>{g.current || 0} / {g.target}</span>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button style={styles.tinyBtn} onClick={() => bump(g.id, -1)}>−</button>
                    <button style={styles.tinyBtn} onClick={() => bump(g.id, 1)}>+</button>
                    <button style={styles.tinyBtn} onClick={() => toggleDone(g.id)}>
                      <Trophy size={12} />
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------
   PROFILE TAB
--------------------------------------------------------------- */
function ProfileTab({ state, update }) {
  const [form, setForm] = useState(state.profile);

  useEffect(() => setForm(state.profile), [state.profile]);

  const field = (key, label, type = "number") => (
    <div style={styles.settingsRow}>
      <label style={styles.settingsLabel}>{label}</label>
      <input
        style={styles.settingsInput}
        type={type}
        value={form[key]}
        onChange={(e) => setForm((f) => ({ ...f, [key]: type === "number" ? parseFloat(e.target.value) || 0 : e.target.value }))}
      />
    </div>
  );

  const save = () => update({ profile: form });

  return (
    <div style={styles.tabPad}>
      <div style={styles.card}>
        <div style={styles.cardTitleRow}>
          <span style={styles.cardTitle}>Personal settings</span>
        </div>
        {field("name", "Name", "text")}
        {field("age", "Age")}
        {field("heightCm", "Height (cm)")}
        {field("startWeight", "Starting weight (kg)")}
        {field("currentWeight", "Current weight (kg)")}
        {field("goalWeight", "Goal weight (kg)")}
        {field("calorieTarget", "Daily calorie target")}
        {field("proteinTarget", "Daily protein target (g)")}
        {field("waterTargetMl", "Water target (ml)")}
        {field("stepTarget", "Step target")}
        <button style={{ ...styles.btnPrimary, width: "100%", marginTop: 12 }} onClick={save}>
          Save settings
        </button>
      </div>
      <div style={styles.tinyNote}>
        Your data is stored privately in this browser on this device — it isn't sent anywhere or shared with anyone else. Clearing your browser data will erase it.
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
   BOTTOM NAV
--------------------------------------------------------------- */
function BottomNav({ tabs, tab, setTab }) {
  return (
    <div style={styles.bottomNav}>
      {tabs.map((t) => {
        const active = tab === t.id;
        return (
          <button key={t.id} onClick={() => setTab(t.id)} style={styles.navBtn}>
            <t.icon size={19} color={active ? "#C6FF3D" : "#5A5F68"} strokeWidth={active ? 2.4 : 2} />
            <span style={{ ...styles.navLabel, color: active ? "#C6FF3D" : "#5A5F68" }}>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------
   STYLES
--------------------------------------------------------------- */
const FONT_DISPLAY = "'Space Grotesk', 'Inter', sans-serif";
const FONT_BODY = "'Inter', sans-serif";
const FONT_MONO = "'JetBrains Mono', monospace";

const GLOBAL_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500&display=swap');
* { box-sizing: border-box; }
input:focus, button:focus { outline: 2px solid #C6FF3D; outline-offset: 1px; }
button { cursor: pointer; font-family: ${FONT_BODY}; }
input::placeholder { color: #5A5F68; }
::-webkit-scrollbar { width: 0px; height: 0px; }
`;

const styles = {
  app: {
    width: "100%",
    minHeight: 640,
    background: "#0B0C0E",
    display: "flex",
    justifyContent: "center",
    fontFamily: FONT_BODY,
  },
  shell: {
    width: "100%",
    maxWidth: 460,
    minHeight: 640,
    background: "#0E0F12",
    display: "flex",
    flexDirection: "column",
    position: "relative",
    borderRadius: 18,
    overflow: "hidden",
    border: "1px solid #1C1E23",
  },
  loadingWrap: {
    width: "100%",
    minHeight: 400,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    background: "#0E0F12",
  },
  loadingPulse: {
    width: 40,
    height: 40,
    borderRadius: "50%",
    background: "#C6FF3D",
    opacity: 0.7,
  },
  topBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "18px 18px 14px",
    borderBottom: "1px solid #1C1E23",
  },
  topBarGreeting: { color: "#F5F6F7", fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 18 },
  topBarSub: { color: "#5A5F68", fontSize: 12, marginTop: 2 },
  streakPill: {
    display: "flex",
    alignItems: "center",
    background: "#1A1C21",
    border: "1px solid #2A2D33",
    borderRadius: 20,
    padding: "6px 12px",
    color: "#F5F6F7",
    fontFamily: FONT_MONO,
    fontSize: 13,
  },
  content: { flex: 1, overflowY: "auto", paddingBottom: 90 },
  tabPad: { padding: "16px 16px 8px" },

  heroCard: {
    background: "linear-gradient(160deg, #17191D 0%, #121317 100%)",
    border: "1px solid #22242A",
    borderRadius: 20,
    padding: 20,
    marginBottom: 14,
  },
  heroLabel: { color: "#5A5F68", fontSize: 11, letterSpacing: 1.2, fontWeight: 600, marginBottom: 10 },
  heroRow: { display: "flex", alignItems: "center", gap: 16, marginBottom: 16 },
  heroBig: { fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 34, color: "#F5F6F7", lineHeight: 1 },
  heroUnit: { color: "#5A5F68", fontSize: 11, marginTop: 4 },
  progressTrack: { height: 8, background: "#22242A", borderRadius: 6, overflow: "hidden" },
  progressTrackSm: { height: 6, background: "#22242A", borderRadius: 6, overflow: "hidden", marginTop: 6 },
  progressFill: { height: "100%", background: "linear-gradient(90deg, #8FC93A, #C6FF3D)", borderRadius: 6, transition: "width .4s ease" },
  progressFillBlue: { height: "100%", background: "linear-gradient(90deg, #4AA8E0, #7DD3FC)", borderRadius: 6, transition: "width .4s ease" },
  heroFooterRow: { display: "flex", justifyContent: "space-between", marginTop: 10, color: "#8A8F98", fontSize: 11, fontFamily: FONT_MONO },

  card: {
    background: "#151619",
    border: "1px solid #1F2126",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  cardTitleRow: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  cardTitle: { color: "#F5F6F7", fontSize: 14, fontWeight: 600, fontFamily: FONT_BODY },
  cardSub: { color: "#5A5F68", fontSize: 12, fontFamily: FONT_MONO },
  tinyNote: { color: "#4A4E56", fontSize: 10.5, marginTop: 8, lineHeight: 1.4 },

  input: {
    flex: 1,
    background: "#1A1C21",
    border: "1px solid #2A2D33",
    borderRadius: 10,
    padding: "10px 12px",
    color: "#F5F6F7",
    fontSize: 13,
    fontFamily: FONT_BODY,
  },
  inputSm: {
    flex: 1,
    background: "#1A1C21",
    border: "1px solid #2A2D33",
    borderRadius: 10,
    padding: "9px 10px",
    color: "#F5F6F7",
    fontSize: 12,
    fontFamily: FONT_BODY,
    minWidth: 0,
  },
  inputXs: {
    width: 56,
    background: "#1A1C21",
    border: "1px solid #2A2D33",
    borderRadius: 8,
    padding: "7px 8px",
    color: "#F5F6F7",
    fontSize: 12,
    fontFamily: FONT_MONO,
  },
  inputRow: { display: "flex", gap: 8, marginTop: 8 },

  btnPrimary: {
    background: "#C6FF3D",
    color: "#0E0F12",
    border: "none",
    borderRadius: 10,
    padding: "10px 16px",
    fontWeight: 700,
    fontSize: 13,
    fontFamily: FONT_BODY,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  btnSecondary: {
    background: "#1F2126",
    color: "#F5F6F7",
    border: "1px solid #2A2D33",
    borderRadius: 10,
    padding: "10px 16px",
    fontWeight: 600,
    fontSize: 13,
  },
  chipBtn: {
    flex: 1,
    background: "#1A1C21",
    border: "1px solid #2A2D33",
    borderRadius: 10,
    padding: "8px 0",
    color: "#7DD3FC",
    fontSize: 12,
    fontWeight: 600,
    fontFamily: FONT_MONO,
  },
  iconBtn: { background: "transparent", border: "none", padding: 4, display: "flex" },
  linkBtn: { background: "transparent", border: "none", color: "#7DD3FC", fontSize: 12, padding: "4px 0" },
  tinyBtn: {
    background: "#1F2126",
    border: "1px solid #2A2D33",
    color: "#F5F6F7",
    width: 26,
    height: 26,
    borderRadius: 7,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 14,
  },

  statGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 },
  statCard: { background: "#151619", border: "1px solid #1F2126", borderRadius: 14, padding: 13 },
  statIconRow: { display: "flex", alignItems: "center", gap: 6, marginBottom: 8 },
  statLabel: { color: "#8A8F98", fontSize: 11, fontWeight: 500 },
  statValue: { fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 700, color: "#F5F6F7" },
  statSub: { color: "#4A4E56", fontSize: 10.5, marginTop: 2, fontFamily: FONT_MONO },

  workoutDoneRow: { display: "flex", alignItems: "center", color: "#B8BCC4", fontSize: 13 },
  emptyRow: { color: "#5A5F68", fontSize: 12.5, lineHeight: 1.5 },

  streakGrid: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginBottom: 12 },
  streakChip: { background: "#151619", border: "1px solid #1F2126", borderRadius: 12, padding: "10px 4px", textAlign: "center" },
  streakChipVal: { fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 16, color: "#F5F6F7", marginTop: 4 },
  streakChipLabel: { fontSize: 9.5, color: "#5A5F68", marginTop: 2 },

  ratingRow: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  ratingLabel: { color: "#B8BCC4", fontSize: 12.5, display: "flex", alignItems: "center" },
  ratingDot: { width: 24, height: 24, borderRadius: 6, border: "none", fontSize: 11, fontFamily: FONT_MONO, fontWeight: 600 },

  macroGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 },
  macroPill: { background: "#1A1C21", borderRadius: 12, padding: "10px 12px", position: "relative", overflow: "hidden" },
  macroPillBar: { position: "absolute", left: 0, top: 0, bottom: 0, width: 3 },
  macroPillLabel: { color: "#8A8F98", fontSize: 10.5, marginLeft: 6 },
  macroPillValue: { color: "#F5F6F7", fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 17, marginLeft: 6, marginTop: 2 },
  macroPillTarget: { color: "#5A5F68", fontSize: 11, fontFamily: FONT_MONO, fontWeight: 500 },

  mealSelectRow: { display: "flex", gap: 6, marginBottom: 10, flexWrap: "wrap" },
  mealChip: { background: "#1A1C21", border: "1px solid #2A2D33", borderRadius: 8, padding: "6px 12px", color: "#8A8F98", fontSize: 12 },
  mealChipActive: { background: "#C6FF3D", color: "#0E0F12", fontWeight: 700, border: "1px solid #C6FF3D" },

  foodRow: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderTop: "1px solid #1F2126" },
  foodName: { color: "#F5F6F7", fontSize: 13, fontWeight: 500 },
  foodMacro: { color: "#5A5F68", fontSize: 11, marginTop: 2, fontFamily: FONT_MONO },

  templateGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 },
  templateBtn: {
    background: "#1A1C21",
    border: "1px solid #2A2D33",
    borderRadius: 12,
    padding: "14px 10px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 8,
    color: "#F5F6F7",
    fontSize: 12.5,
    fontWeight: 600,
  },
  exerciseBlock: { borderTop: "1px solid #1F2126", paddingTop: 10, marginTop: 10 },
  exerciseName: { color: "#F5F6F7", fontSize: 13, fontWeight: 600, marginBottom: 8 },
  setRow: { display: "flex", alignItems: "center", gap: 8, marginBottom: 6 },
  setLabel: { color: "#5A5F68", fontSize: 11, width: 40, fontFamily: FONT_MONO },
  workoutHistRow: { display: "flex", alignItems: "center", padding: "8px 0", borderTop: "1px solid #1F2126", color: "#B8BCC4", fontSize: 13 },
  histDate: { color: "#5A5F68", fontFamily: FONT_MONO, fontSize: 11 },

  ladderWrap: { display: "flex", flexDirection: "column-reverse", gap: 10 },
  ladderRow: { display: "flex", alignItems: "center", gap: 10 },
  ladderDot: { width: 10, height: 10, borderRadius: "50%", flexShrink: 0 },
  ladderVal: { fontFamily: FONT_MONO, fontSize: 13, fontWeight: 600 },
  ladderTag: { color: "#5A5F68", fontSize: 10, marginLeft: 6, border: "1px solid #2A2D33", borderRadius: 6, padding: "1px 6px" },

  goalFooterRow: { display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8, color: "#8A8F98", fontSize: 12, fontFamily: FONT_MONO },

  settingsRow: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 0", borderTop: "1px solid #1F2126" },
  settingsLabel: { color: "#8A8F98", fontSize: 12.5 },
  settingsInput: { width: 110, background: "#1A1C21", border: "1px solid #2A2D33", borderRadius: 8, padding: "7px 10px", color: "#F5F6F7", fontSize: 12.5, textAlign: "right", fontFamily: FONT_MONO },

  bottomNav: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    display: "flex",
    background: "#121317",
    borderTop: "1px solid #1F2126",
    padding: "10px 4px 14px",
  },
  navBtn: { flex: 1, background: "transparent", border: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: 3 },
  navLabel: { fontSize: 9.5, fontWeight: 600 },
};
