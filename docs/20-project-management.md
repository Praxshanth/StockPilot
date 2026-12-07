# Deliverable 20 — Project Management

> **Placeholders:** complete the **actual dates** in §20.4 and the **meeting minutes** in §20.5 with your real records. The plan below is the baseline; the execution timeline must reflect what actually happened.

## 20.1 Project activities (work breakdown structure)

| ID | Activity | Deliverables | Depends on | Effort (person-hours) |
|---|---|---|---|---|
| A0 | Project kick-off, team charter, tool set-up | — | — | 4 |
| **Phase I — Analysis** | | | | |
| A1 | Research the inventory domain and agentic AI (Gen AI prompts) | D1 | A0 | 8 |
| A2 | Write problem statement / systems proposal | D2 | A1 | 4 |
| A3 | Model to-be process in BPMN | D3 | A1 | 6 |
| A4 | Draw context diagram | D4 | A3 | 2 |
| A5 | Use-case diagram and descriptions | D5 | A3 | 8 |
| A6 | Data dictionary (data-structure notation) | D6 | A4, A5 | 6 |
| A7 | Class diagram (data model) | D7 | A6 | 4 |
| A8 | User stories (functional specification) | D9 | A5 | 5 |
| A9 | Identify agentic AI processes | D10 (I) | A3, A5 | 4 |
| M1 | **Milestone: Phase I review** | | A1–A9 | |
| **Phase II — Design** | | | | |
| A10 | Write agentic AI prompts | D10 (II) | A9 | 8 |
| A11 | Scope and architecture of in-house system | D11 | A9 | 3 |
| A12 | Sequence diagrams | D12 | A11, A7 | 6 |
| A13 | Interface design | D13 | A8 | 6 |
| A14 | Database design | D14 | A7 | 5 |
| A15 | Complete class diagram | D15 | A12, A14 | 5 |
| A16 | Method contracts and Structured English | D16 | A15 | 6 |
| M2 | **Milestone: Phase II review** | | A10–A16 | |
| **Phase III — Build & Deliver** | | | | |
| A17 | Vibe-code prototype; test; screenshots | D17 | A13–A16 | 14 |
| A18 | Executive summary | D18 | A17 | 2 |
| A19 | Presentation slides and voice-over recording | D19 | A17 | 8 |
| A20 | Project-management documentation | D20 | all | 3 |
| A21 | Compile and proof-read final report | Report | all | 4 |
| M3 | **Milestone: Final submission** | | A17–A21 | |

## 20.2 Allocation of activities to team members (RACI)
R = Responsible (does the work), A = Accountable (approves), C = Consulted.

| Activity | Aryan Prasad Hegde | Prashanth Gopinath | Dinah Talatu Matankari | Smitha Rajappa |
|---|---|---|---|---|
| A0 Kick-off, charter | **R/A** | C | C | C |
| A1 Research and Gen AI prompts | **R** | R | C | C |
| A2 Problem statement | **R/A** | C | C | C |
| A3 BPMN | A | **R** | C | C |
| A4 Context diagram | C | **R/A** | C | C |
| A5 Use cases | C | **R/A** | C | C |
| A6 Data dictionary | C | C | **R/A** | C |
| A7 Class diagram | C | C | **R/A** | C |
| A8 User stories | **R/A** | C | C | C |
| A9 Agentic AI processes | C | C | C | **R/A** |
| A10 AI prompts | C | C | C | **R/A** |
| A11 In-house scope | C | C | **R/A** | C |
| A12 Sequence diagrams | C | **R/A** | C | C |
| A13 Interface design | C | C | C | **R/A** |
| A14 Database design | C | C | **R/A** | C |
| A15 Complete class diagram | C | C | **R/A** | C |
| A16 Method contracts | C | **R** | **R/A** | C |
| A17 Prototype (vibe coding) | C | C | R | **R/A** |
| A18 Executive summary | **R/A** | C | C | C |
| A19 Presentation (all present) | R | R | R | R (A: Aryan Prasad Hegde) |
| A20 PM documentation | **R/A** | C | C | C |
| A21 Final report | **R/A** | R | R | R |

## 20.3 Planned timeline (baseline)

```mermaid
gantt
  title Planned timeline (Summer 2026, 10 weeks)
  dateFormat YYYY-MM-DD
  axisFormat Wk %W
  section Phase I Analysis
  A0 Kick-off                      :a0, 2026-06-01, 2d
  A1 Research + prompts            :a1, after a0, 5d
  A2 Problem statement             :a2, after a1, 3d
  A3 BPMN                          :a3, after a1, 5d
  A4 Context diagram               :a4, after a3, 2d
  A5 Use cases                     :a5, after a3, 5d
  A6 Data dictionary               :a6, after a5, 4d
  A7 Class diagram                 :a7, after a6, 3d
  A8 User stories                  :a8, after a5, 4d
  A9 Agentic AI processes          :a9, after a5, 3d
  M1 Phase I review                :milestone, m1, after a7, 0d
  section Phase II Design
  A10 AI prompts                   :a10, after m1, 6d
  A11 In-house scope               :a11, after m1, 2d
  A12 Sequence diagrams            :a12, after a11, 4d
  A13 Interface design             :a13, after m1, 5d
  A14 Database design              :a14, after m1, 4d
  A15 Complete class diagram       :a15, after a12, 3d
  A16 Method contracts             :a16, after a15, 4d
  M2 Phase II review               :milestone, m2, after a16, 0d
  section Phase III Build
  A17 Prototype                    :a17, after m2, 8d
  A18 Executive summary            :a18, after a17, 2d
  A19 Presentation                 :a19, after a17, 5d
  A20 PM documentation             :a20, after a17, 3d
  A21 Final report                 :a21, after a19, 3d
  M3 Final submission              :milestone, m3, after a21, 0d
```

## 20.4 Execution timeline (actual vs. planned)
*Fill in the actual dates from your team's records. The variance column explains any slip.*

| ID | Activity | Planned finish | Actual finish | Variance | Status | Notes |
|---|---|---|---|---|---|---|
| A1 | Research + prompts | Week 2 | [date] | [± days] | Done | |
| A2 | Problem statement | Week 2 | [date] | | Done | |
| A3 | BPMN | Week 2 | [date] | | Done | |
| A4 | Context diagram | Week 3 | [date] | | Done | |
| A5 | Use cases | Week 3 | [date] | | Done | |
| A6 | Data dictionary | Week 4 | [date] | | Done | |
| A7 | Class diagram | Week 4 | [date] | | Done | |
| A8 | User stories | Week 4 | [date] | | Done | |
| A9 | Agentic AI processes | Week 3 | [date] | | Done | Revised in Phase III to maximize LLM use per brief |
| A10 | AI prompts | Week 5 | [date] | | Done | |
| A11–A16 | Design deliverables | Week 6–7 | [date] | | Done | |
| A17 | Prototype | Week 8–9 | [date] | | Done | Built with Claude Code; extended with supplier email agent |
| A18–A21 | Summary, presentation, PM, report | Week 10 | [date] | | Done | |

## 20.5 Minutes of project meetings
*Record every meeting. The structure and suggested topics below follow the plan; replace the bracketed fields with what actually happened.*

### Meeting 1 — Kick-off
| | |
|---|---|
| **Date / time** | [YYYY-MM-DD, hh:mm–hh:mm] |
| **Location / medium** | [Teams / room] |
| **Present** | Aryan Prasad Hegde, Prashanth Gopinath, Dinah Talatu Matankari, Smitha Rajappa |
| **Absent** | [—] |
| **Topics discussed** | Project brief and deliverables; team roles; tools (Copilot / Claude, diagramming, shared drive); meeting cadence |
| **Decisions** | [to be completed] |
| **Action items** | [Owner — task — due date] |

### Meeting 2 — Process and requirements
| | |
|---|---|
| **Date / time** | [ ] |
| **Present** |   |
| **Topics discussed** | Review of research (D1); key processes P1–P9; BPMN draft; problem statement |
| **Decisions** | [ ] |
| **Action items** | [ ] |

### Meeting 3 — Phase I review
| | |
|---|---|
| **Date / time** | [ ] |
| **Present** |   |
| **Topics discussed** | Use cases, data dictionary, class diagram, user stories; which processes go to the AI agent |
| **Decisions** | [ ] |
| **Action items** | [ ] |

### Meeting 4 — Design
| | |
|---|---|
| **Date / time** | [ ] |
| **Present** |   |
| **Topics discussed** | Agent prompts; in-house architecture; sequence diagrams; database; interfaces; method contracts |
| **Decisions** | [ ] |
| **Action items** | [ ] |

### Meeting 5 — Prototype
| | |
|---|---|
| **Date / time** | [ ] |
| **Present** |   |
| **Topics discussed** | Vibe-coding session; demo of prototype; test results; UI improvements; extending the agent (PO emails, supplier messages, claims) to maximize LLM use |
| **Decisions** | [ ] |
| **Action items** | [ ] |

### Meeting 6 — Final review and presentation
| | |
|---|---|
| **Date / time** | [ ] |
| **Present** |   |
| **Topics discussed** | Executive summary; presentation split and rehearsal; final report proof-reading; submission |
| **Decisions** | [ ] |
| **Action items** | [ ] |

## 20.6 Risks and how they were managed
| Risk | Response |
|---|---|
| LLM gives wrong numbers | Numbers computed in code; LLM output clamped/validated; human approval |
| LLM unavailable | Rules-engine fallback for every agent task |
| Scope creep (real email/EDI, forecasting) | Kept in backlog (US-23, US-24) |
| Uneven workload | RACI allocation; weekly check-ins |
| Late integration of documents | Single shared report compiled from one source |
