# Graph Report - gym-tracker  (2026-12-21)

## Corpus Check
- 60 files · ~32,184 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: .css 6, (none) 1, .woff2 1)

## Summary
- 306 nodes · 721 edges · 13 communities (10 shown, 3 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 4 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4f67a70f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- reportData.js
- ExerciseLogger.jsx
- package.json
- index.ts
- Timer.jsx
- pdfReport.js
- AnalyticsView.jsx
- Gym Tracker
- CLAUDE.md
- .claude/CLAUDE.md
- deploy.yml
- react
- AGENTS.md

## God Nodes (most connected - your core abstractions)
1. `useStore()` - 23 edges
2. `react` - 23 edges
3. `lucide-react` - 20 edges
4. `fmtNum()` - 19 edges
5. `ProfileView()` - 12 edges
6. `ExerciseLogger()` - 12 edges
7. `unitLabelFor()` - 12 edges
8. `toKg()` - 12 edges
9. `AnalyticsView()` - 12 edges
10. `sonner` - 12 edges

## Surprising Connections (you probably didn't know these)
- `AppRoutes()` --calls--> `ProfileView()`  [EXTRACTED]
  src/App.jsx → src/components/ProfileView.jsx
- `ProfileView()` --calls--> `ProfileSummary()`  [EXTRACTED]
  src/components/ProfileView.jsx → src/components/profile/ProfileSummary.jsx
- `ProfileView()` --calls--> `buildReportData()`  [EXTRACTED]
  src/components/ProfileView.jsx → src/components/profile/reportData.js
- `ProfileView()` --calls--> `useStore()`  [EXTRACTED]
  src/components/ProfileView.jsx → src/hooks/useStore.js
- `ProfileView()` --calls--> `askAI()`  [EXTRACTED]
  src/components/ProfileView.jsx → src/utils/ai.js

## Import Cycles
- None detected.

## Communities (13 total, 3 thin omitted)

### Community 0 - "reportData.js"
Cohesion: 0.34
Nodes (16): toKg(), bodyEvolution(), brief(), buildReportData(), consistency(), dayStr(), epley(), exerciseProgress() (+8 more)

### Community 1 - "ExerciseLogger.jsx"
Cohesion: 0.14
Nodes (32): lucide-react, react-router, recharts, sonner, setLabel(), signed(), writeExerciseProgress(), writeSummary() (+24 more)

### Community 2 - "package.json"
Cohesion: 0.06
Nodes (44): dependencies, jspdf@^4.2.0, jspdf-autotable@^5.0.7, lucide-react@^0.562.0, react@^19.2.0, react-dom@^19.2.0, react-router@^8.5.5, recharts@^3.6.0 (+36 more)

### Community 3 - "index.ts"
Cohesion: 0.08
Nodes (37): ACTIONS, CHAT_TOOLS, ChatMessage, chatWithData(), COACH_SCHEMA, coachSuggestion(), Content, corsHeaders (+29 more)

### Community 4 - "Timer.jsx"
Cohesion: 0.57
Nodes (5): Timer(), cancelNotification(), pendingTimers, requestNotificationPermission(), scheduleNotification()

### Community 7 - "pdfReport.js"
Cohesion: 0.10
Nodes (32): ExercisePicker(), normalize(), ACCENT, createReportPdf(), createWriter(), DARK, formatDate(), MUTED (+24 more)

### Community 9 - "AnalyticsView.jsx"
Cohesion: 0.16
Nodes (20): EMPTY_STATS, intensityLevel(), MONTH_NAMES, resolveExName(), SHORT_MONTHS, buildMonths(), DAY_NAMES, DayDetailSheet() (+12 more)

### Community 53 - "Gym Tracker"
Cohesion: 0.25
Nodes (7): Asistente de IA (Gemini), Base de datos, Desarrollo, Despliegue (GitHub Pages), Gym Tracker, Login (código OTP por correo), Seguridad (RLS)

### Community 115 - "deploy.yml"
Cohesion: 0.07
Nodes (30): runs-on, steps, concurrency, cancel-in-progress, group, environment, needs, runs-on (+22 more)

### Community 171 - "react"
Cohesion: 0.12
Nodes (26): react, App(), AppRoutes(), NAV_ITEMS, AskDataSheet(), SUGGESTIONS, epley(), OneRepMaxSheet() (+18 more)

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `ExerciseLogger.jsx`, `package.json`, `Timer.jsx`, `pdfReport.js`, `AnalyticsView.jsx`?**
  _High betweenness centrality (0.101) - this node is a cross-community bridge._
- **Should `ExerciseLogger.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.14242424242424243 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `ExerciseLogger.jsx` to `package.json`, `Timer.jsx`, `pdfReport.js`, `AnalyticsView.jsx`, `react`?**
  _High betweenness centrality (0.082) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.06105457909343201 - nodes in this community are weakly interconnected._
- **Why does `sonner` connect `ExerciseLogger.jsx` to `package.json`, `react`, `pdfReport.js`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Should `index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.07822410147991543 - nodes in this community are weakly interconnected._
- **Should `pdfReport.js` be split into smaller, more focused modules?**
  _Cohesion score 0.0990990990990991 - nodes in this community are weakly interconnected._