# Graph Report - gym-tracker  (2026-12-20)

## Corpus Check
- 50 files · ~24,265 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: .css 6, (none) 1, .woff2 1)

## Summary
- 200 nodes · 455 edges · 13 communities (10 shown, 3 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `83e7e09f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- react
- ExerciseLogger.jsx
- package.json
- deploy.yml
- Timer.jsx
- ExercisePicker.jsx
- AnalyticsView.jsx
- Gym Tracker
- CLAUDE.md
- .claude/CLAUDE.md
- deploy.yml
- useStore
- AGENTS.md

## God Nodes (most connected - your core abstractions)
1. `useStore()` - 21 edges
2. `react` - 20 edges
3. `lucide-react` - 16 edges
4. `sonner` - 12 edges
5. `ExerciseLogger()` - 11 edges
6. `AnalyticsView()` - 11 edges
7. `RoutineList()` - 10 edges
8. `fmtNum()` - 10 edges
9. `react-router` - 9 edges
10. `RoutineExercises()` - 8 edges

## Surprising Connections (you probably didn't know these)
- `ProfileView()` --calls--> `ProfileSummary()`  [EXTRACTED]
  src/components/ProfileView.jsx → src/components/profile/ProfileSummary.jsx
- `AppRoutes()` --calls--> `ProgressView()`  [EXTRACTED]
  src/App.jsx → src/components/ProgressView.jsx
- `ProgressView()` --calls--> `useStore()`  [EXTRACTED]
  src/components/ProgressView.jsx → src/hooks/useStore.js
- `ProfileSummary()` --calls--> `fmtNum()`  [EXTRACTED]
  src/components/profile/ProfileSummary.jsx → src/utils/theme.js
- `RoutineExercises()` --calls--> `ExercisePicker()`  [EXTRACTED]
  src/components/workout/RoutineExercises.jsx → src/components/ExercisePicker.jsx

## Import Cycles
- None detected.

## Communities (13 total, 3 thin omitted)

### Community 0 - "react"
Cohesion: 0.31
Nodes (7): react, StoreContext, fetchAll(), isTransientError(), LOCAL_KEYS, StoreProvider(), supabase

### Community 1 - "ExerciseLogger.jsx"
Cohesion: 0.22
Nodes (18): recharts@^3.6.0, recharts, sonner, EMPTY_FORM, entryToForm(), ProgressView(), ExerciseHistory(), HistoryChart() (+10 more)

### Community 2 - "package.json"
Cohesion: 0.06
Nodes (43): dependencies, jspdf@^4.2.0, jspdf-autotable@^5.0.7, lucide-react@^0.562.0, react@^19.2.0, react-dom@^19.2.0, react-router@^8.5.5, sonner@^2.0.7 (+35 more)

### Community 3 - "deploy.yml"
Cohesion: 0.15
Nodes (12): concurrency, cancel-in-progress, group, name, on, push, workflow_dispatch, permissions (+4 more)

### Community 4 - "Timer.jsx"
Cohesion: 0.57
Nodes (5): Timer(), cancelNotification(), pendingTimers, requestNotificationPermission(), scheduleNotification()

### Community 7 - "ExercisePicker.jsx"
Cohesion: 0.36
Nodes (7): ExercisePicker(), normalize(), BODY_PART_ES, BODY_PARTS, EQUIPMENT_ES, EXERCISE_CATALOG, TARGET_ES

### Community 9 - "AnalyticsView.jsx"
Cohesion: 0.15
Nodes (24): epley(), OneRepMaxSheet(), computeStats(), EMPTY_STATS, formatK(), intensityLevel(), MONTH_NAMES, resolveExName() (+16 more)

### Community 53 - "Gym Tracker"
Cohesion: 0.29
Nodes (6): Base de datos, Desarrollo, Despliegue (GitHub Pages), Gym Tracker, Login (código OTP por correo), Seguridad (RLS)

### Community 115 - "deploy.yml"
Cohesion: 0.12
Nodes (18): runs-on, steps, environment, needs, runs-on, steps, name, url (+10 more)

### Community 171 - "useStore"
Cohesion: 0.22
Nodes (18): lucide-react, react-router, App(), AppRoutes(), NAV_ITEMS, LoginView(), profileFromUser(), ProfileView() (+10 more)

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `ExerciseLogger.jsx`, `package.json`, `Timer.jsx`, `ExercisePicker.jsx`, `AnalyticsView.jsx`, `useStore`?**
  _High betweenness centrality (0.173) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06280193236714976 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `useStore` to `ExerciseLogger.jsx`, `package.json`, `Timer.jsx`, `ExercisePicker.jsx`, `AnalyticsView.jsx`?**
  _High betweenness centrality (0.105) - this node is a cross-community bridge._
- **Should `deploy.yml` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._
- **Why does `sonner` connect `ExerciseLogger.jsx` to `react`, `package.json`, `useStore`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._