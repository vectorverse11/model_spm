# VMTM progress presentation: script for 3 presenters

About 12 minutes in total, roughly 4 minutes each. The same lines are in the speaker notes of each slide (View → Notes in PowerPoint).

| Presenter | Slides | Topics |
|---|---|---|
| Person 1 | 1–5 | Introduction, 1 Development model, 2 Data & class, 3 Requirements & UML |
| Person 2 | 6–10 | 4 State transitions, 5 Maths, 6 Modules, 7 Functional dependencies, 8 Architecture |
| Person 3 | 11–15 | 9 Components, 10 Algorithms, 11 Refinement & progress, gallery, questions |

Tips: point at the picture while speaking, do not read the slide, and hand over by name ("Over to …").

## Slide 1: Title
**PERSON 1 (about 30 s)**

Good morning. Our project is VMTM, the Virtual Material Testing Machine, built for 7 FRAMES Structural Consultants.

It lets an engineer run three laboratory tests for steel storage racks on a computer instead of a physical test rig.

I will cover the development model, data model and requirements. Person 2 covers the modeling and design, and Person 3 covers the algorithms and our progress.

## Slide 2: What VMTM does today
**PERSON 1 (about 40 s)**

This is the screen where a staff member picks a test: Beam Stiffness, Stub Column Compression, or Column Buckling.

VMTM runs as a web app, so it opens on office PCs, laptops, iPads and Android tablets.

So far we have merged 36 increments, and 64 automated tests check the calculations and the server on every change.

## Slide 3: (1) Software development model
**PERSON 1 (about 50 s)**

We follow an iterative and incremental model.

Each increment starts from the engineers' formula sheet. We design the inputs and outputs, build the engine and the screens, run the automated tests, and review the result with the team.

Their feedback becomes the next increment. Every increment is one small pull request, and nothing is merged unless the tests pass.

## Slide 4: (2) Data and class modeling
**PERSON 1 (about 50 s)**

This is our class model.

A User creates Clients. Each Client has Tests, and each Test gets a project number such as P-2026-0142.

Every time a test is saved it becomes a new TestRun, which is a revision. We never overwrite a revision, and we store the software version with it.

Reports belong to a revision, with a report number and a SHA-256 fingerprint of the PDF.

The Catalogue holds the standard uprights, beams, connectors and steel grades.

## Slide 5: (3) Requirement analysis and UML
**PERSON 1 (about 50 s)**

Here are the use cases. Inside the company there are two actors: the administrator, who is also a staff member and additionally manages staff, and the staff engineer, who runs the tests.

The client is outside the system and only receives the External report.

Functional requirements are on the right: the three tests, reports, client records and staff-only accounts. The non-functional requirements are just as important: it must work on any device, client data must stay private, and the same inputs must always give the same result.

I will now hand over to Person 2.

## Slide 6: (4) State transition modeling
**PERSON 2 (about 50 s)**

Thank you. We modelled two state machines.

On the left, a staff account. The administrator adds a person, so the account starts as Invited. It becomes Active when they set a password with a 6-digit code. Five wrong passwords lock it for 15 minutes, and the administrator can disable it when someone leaves.

On the right, a test record. It goes from New test to Calculated when we press Run, to Revision saved, and then to Report issued. Editing the inputs and running again goes back to Calculated, and the next save creates a new revision.

## Slide 7: (5) Mathematical modeling
**PERSON 2 (about 60 s)**

Each test is formulated as one engineering question.

Beam stiffness: find the stiffness of the beam-to-upright connection. We add six component stiffnesses K1 to K6 in series to get S_j,ini, and the test stops at the deflection δ_max.

Stub column: find the failure load of a short perforated upright, following EN 15512. Effective widths give A_eff, and the failure load is χ times A_eff times f_y.

Column buckling: find the capacity of a long upright, using Euler's equation with the effective length factor K.

## Slide 8: (6) Module design and interfaces
**PERSON 2 (about 45 s)**

The software is built in layers, and each layer only talks to the layer below it.

The React screens call one module, api.js, which sends JSON over HTTPS with a login token.

The FastAPI routers check the user and call the services, and the services call pure-Python engines that know nothing about the web.

The second row shows four of our main interfaces: log in, calculate, save a revision, and create a report.

## Slide 9: (7) Functional dependencies
**PERSON 2 (about 45 s)**

Functional dependencies show what each result needs before it can be calculated.

For the beam, S_j,ini needs every K_i, and the stop load needs both S_j,ini and δ_max.

For the stub, the failure load needs A_eff and N_cr, which in turn need the section properties.

The right column is the database: an e-mail determines one user, a project number determines the client and test type, and a test plus its revision number determines its inputs and results, and a report number determines its PDF.

## Slide 10: (8) System architecture and deployment
**PERSON 2 (about 50 s)**

This is the deployment architecture. Everything runs on the office Synology NAS in two Docker containers: the VMTM server and a PostgreSQL database.

In the office, devices connect directly over the office network. Outside the office they connect through the NAS's own free OpenVPN server, so only one VPN port is opened and the app itself is never exposed to the internet.

The database is backed up every night, with a copy kept outside the office.

On the right are the five deployment steps. I will hand over to Person 3.

## Slide 11: (9) Component design
**PERSON 3 (about 45 s)**

Thank you. On the front end, App.jsx holds the state of the session: who is logged in, which step they are on, and which test is open.

It shows one page at a time: material, test selection, client, configuration, and the workbench with the forms and results. The shared building blocks in ui.jsx keep every screen consistent.

A good example is the result card on the right. It shows the value and unit, and "Show formula" reveals the formula with the numbers substituted. All three tests use it.

## Slide 12: (10) Algorithms and complexity
**PERSON 3 (about 60 s)**

Both virtual tests follow the same pattern, and the orange tags show the cost of each step: calculate the properties once, then step the load up and record the readings.

For CBFEM, a bisection finds the stop load in 200 iterations, and then we step the load in increments of ΔP, so the cost is linear in the number of steps.

For the stub column, each load step recalculates the effective section of five plates, so the cost is n times e.

We also tried a finite strip method. Its eigenvalue solves were much more expensive, and we removed it after the review.

The number of steps is capped at 200,000, so every run finishes in well under a second.

## Slide 13: (11) Model refinement and progress
**PERSON 3 (about 60 s)**

This is our progress since the start in September: first the beam test, then the stub column, then column buckling, then the full VMTM application, and in the last week the web app for tablets and the NAS deployment with the VPN.

We refined the model many times. We made the K4 units consistent, fixed the test stop condition, and dropped Alternative 3. We moved from a Windows-only app to a web app, and from a paid VPN to the free Synology VPN.

Still to do: install it on the office NAS, test it on a real iPad, and turn on e-mail codes.

## Slide 14: VMTM today (gallery)
**PERSON 3 (about 30 s)**

And this is VMTM today: the beam stiffness graph, the stub column result cards, the same results on an iPad, and the Internal PDF report with the 7 FRAMES header.

## Slide 15: Thank you / questions
**PERSON 3 (about 15 s)**

Thank you. We are happy to take your questions.

## Likely questions (anyone can answer)

- **Why a web app and not a Windows app?** Staff use iPads and Android tablets too; one web app works on all of them.
- **Is client data on the internet?** No. It stays on the office NAS; from outside you connect through the office VPN first.
- **How do you know the results are right?** 64 automated tests check the engines and server on every change, and every result shows its formula with the numbers substituted.
- **Why did you remove Alternative 3 (finite strip)?** It was much slower and the team agreed Alternatives 1 and 2 cover what they need.
