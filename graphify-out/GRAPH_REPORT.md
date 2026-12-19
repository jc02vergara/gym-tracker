# Graph Report - gym-tracker  (2026-12-19)

## Corpus Check
- 49 files · ~23,288 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: .css 6, (none) 1, .woff2 1)

## Summary
- 191 nodes · 427 edges · 13 communities (10 shown, 3 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `da4e0ecc`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- RoutineList.jsx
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
2. `react` - 19 edges
3. `lucide-react` - 16 edges
4. `sonner` - 11 edges
5. `AnalyticsView()` - 11 edges
6. `ExerciseLogger()` - 11 edges
7. `RoutineList()` - 10 edges
8. `react-router` - 9 edges
9. `RoutineExercises()` - 8 edges
10. `SessionBanner()` - 8 edges

## Surprising Connections (you probably didn't know these)
- `AppRoutes()` --calls--> `AnalyticsView()`  [EXTRACTED]
  src/App.jsx → src/components/AnalyticsView.jsx
- `AnalyticsView()` --calls--> `useStore()`  [EXTRACTED]
  src/components/AnalyticsView.jsx → src/hooks/useStore.js
- `RoutineExercises()` --calls--> `ExercisePicker()`  [EXTRACTED]
  src/components/workout/RoutineExercises.jsx → src/components/ExercisePicker.jsx
- `ProgressView()` --calls--> `fmtNum()`  [EXTRACTED]
  src/components/ProgressView.jsx → src/utils/theme.js
- `ProgressView()` --calls--> `confirmAction()`  [EXTRACTED]
  src/components/ProgressView.jsx → src/utils/ui.jsx

## Import Cycles
- None detected.

## Communities (13 total, 3 thin omitted)

### Community 0 - "RoutineList.jsx"
Cohesion: 0.44
Nodes (9): react-router, RoutineExercises(), RoutineList(), useElapsed(), useFinishSession(), SessionBanner(), fmtElapsed(), loggedSince() (+1 more)

### Community 1 - "ExerciseLogger.jsx"
Cohesion: 0.22
Nodes (17): recharts@^3.6.0, recharts, sonner, EMPTY_FORM, entryToForm(), ExerciseHistory(), HistoryChart(), LogCard() (+9 more)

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
Cohesion: 0.21
Nodes (17): epley(), OneRepMaxSheet(), computeStats(), EMPTY_STATS, formatK(), intensityLevel(), MONTH_NAMES, resolveExName() (+9 more)

### Community 53 - "Gym Tracker"
Cohesion: 0.29
Nodes (6): Base de datos, Desarrollo, Despliegue (GitHub Pages), Gym Tracker, Login (código OTP por correo), Seguridad (RLS)

### Community 115 - "deploy.yml"
Cohesion: 0.12
Nodes (18): runs-on, steps, environment, needs, runs-on, steps, name, url (+10 more)

### Community 171 - "useStore"
Cohesion: 0.18
Nodes (16): lucide-react, react, App(), AppRoutes(), NAV_ITEMS, LoginView(), ProfileView(), ProgressView() (+8 more)

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `useStore` to `RoutineList.jsx`, `ExerciseLogger.jsx`, `package.json`, `Timer.jsx`, `ExercisePicker.jsx`, `AnalyticsView.jsx`?**
  _High betweenness centrality (0.154) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06280193236714976 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `useStore` to `RoutineList.jsx`, `ExerciseLogger.jsx`, `package.json`, `Timer.jsx`, `ExercisePicker.jsx`, `AnalyticsView.jsx`?**
  _High betweenness centrality (0.118) - this node is a cross-community bridge._
- **Should `deploy.yml` be split into smaller, more focused modules?**
  _Cohesion score 0.11764705882352941 - nodes in this community are weakly interconnected._
- **Why does `sonner` connect `ExerciseLogger.jsx` to `RoutineList.jsx`, `package.json`, `useStore`?**
  _High betweenness centrality (0.045) - this node is a cross-community bridge._