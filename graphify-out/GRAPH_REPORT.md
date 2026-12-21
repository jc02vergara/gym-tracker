# Graph Report - gym-tracker  (2026-12-20)

## Corpus Check
- 57 files · ~28,954 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: .css 6, (none) 1, .woff2 1)

## Summary
- 255 nodes · 587 edges · 14 communities (11 shown, 3 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 4 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3084e4d8`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- react
- ExerciseLogger.jsx
- package.json
- index.ts
- Timer.jsx
- ProfileSummary.jsx
- ExercisePicker.jsx
- AnalyticsView.jsx
- Gym Tracker
- CLAUDE.md
- .claude/CLAUDE.md
- deploy.yml
- useStore
- AGENTS.md

## God Nodes (most connected - your core abstractions)
1. `useStore()` - 23 edges
2. `react` - 23 edges
3. `lucide-react` - 19 edges
4. `fmtNum()` - 14 edges
5. `AnalyticsView()` - 12 edges
6. `ExerciseLogger()` - 12 edges
7. `sonner` - 12 edges
8. `unitLabelFor()` - 10 edges
9. `RoutineList()` - 10 edges
10. `react-router` - 9 edges

## Surprising Connections (you probably didn't know these)
- `AppRoutes()` --calls--> `AnalyticsView()`  [EXTRACTED]
  src/App.jsx → src/components/AnalyticsView.jsx
- `AppRoutes()` --calls--> `ProgressView()`  [EXTRACTED]
  src/App.jsx → src/components/ProgressView.jsx
- `App()` --calls--> `SessionSummarySheet()`  [EXTRACTED]
  src/App.jsx → src/components/workout/SessionSummarySheet.jsx
- `AnalyticsView()` --calls--> `useStore()`  [EXTRACTED]
  src/components/AnalyticsView.jsx → src/hooks/useStore.js
- `AskDataSheet()` --calls--> `useStore()`  [EXTRACTED]
  src/components/analytics/AskDataSheet.jsx → src/hooks/useStore.js

## Import Cycles
- None detected.

## Communities (14 total, 3 thin omitted)

### Community 0 - "react"
Cohesion: 0.25
Nodes (7): @supabase/supabase-js@^2.91.0, @supabase/supabase-js, fetchAll(), isTransientError(), LOCAL_KEYS, StoreProvider(), supabase

### Community 1 - "ExerciseLogger.jsx"
Cohesion: 0.20
Nodes (20): EMPTY_FORM, entryToForm(), ProgressView(), CoachCard(), DECISIONS, readCache(), ExerciseHistory(), HistoryChart() (+12 more)

### Community 2 - "package.json"
Cohesion: 0.06
Nodes (43): dependencies, jspdf@^4.2.0, jspdf-autotable@^5.0.7, lucide-react@^0.562.0, react@^19.2.0, react-dom@^19.2.0, react-router@^8.5.5, recharts@^3.6.0 (+35 more)

### Community 3 - "index.ts"
Cohesion: 0.09
Nodes (31): ACTIONS, CHAT_TOOLS, ChatMessage, chatWithData(), COACH_SCHEMA, coachSuggestion(), Content, corsHeaders (+23 more)

### Community 4 - "Timer.jsx"
Cohesion: 0.57
Nodes (5): Timer(), cancelNotification(), pendingTimers, requestNotificationPermission(), scheduleNotification()

### Community 5 - "ProfileSummary.jsx"
Cohesion: 0.46
Nodes (7): bmiLabel(), computeProfileSummary(), formatShortDate(), mondayKey(), parseLocalDate(), ProfileSummary(), weekStreak()

### Community 7 - "ExercisePicker.jsx"
Cohesion: 0.36
Nodes (7): ExercisePicker(), normalize(), BODY_PART_ES, BODY_PARTS, EQUIPMENT_ES, EXERCISE_CATALOG, TARGET_ES

### Community 9 - "AnalyticsView.jsx"
Cohesion: 0.17
Nodes (22): AskDataSheet(), epley(), OneRepMaxSheet(), computeStats(), EMPTY_STATS, formatK(), intensityLevel(), MONTH_NAMES (+14 more)

### Community 53 - "Gym Tracker"
Cohesion: 0.25
Nodes (7): Asistente de IA (Gemini), Base de datos, Desarrollo, Despliegue (GitHub Pages), Gym Tracker, Login (código OTP por correo), Seguridad (RLS)

### Community 115 - "deploy.yml"
Cohesion: 0.07
Nodes (30): runs-on, steps, concurrency, cancel-in-progress, group, environment, needs, runs-on (+22 more)

### Community 171 - "useStore"
Cohesion: 0.20
Nodes (22): lucide-react, react, react-router, sonner, App(), AppRoutes(), NAV_ITEMS, SUGGESTIONS (+14 more)

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `useStore` to `react`, `ExerciseLogger.jsx`, `package.json`, `Timer.jsx`, `ProfileSummary.jsx`, `ExercisePicker.jsx`, `AnalyticsView.jsx`?**
  _High betweenness centrality (0.126) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06280193236714976 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `useStore` to `ExerciseLogger.jsx`, `package.json`, `Timer.jsx`, `ExercisePicker.jsx`, `AnalyticsView.jsx`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **Should `index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09103840682788052 - nodes in this community are weakly interconnected._
- **Why does `sonner` connect `useStore` to `react`, `ExerciseLogger.jsx`, `package.json`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `deploy.yml` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._