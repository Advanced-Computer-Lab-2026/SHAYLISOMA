# University Scheduling System — Requirements and Evaluation Specification

Source: `GUC_316_70_71577_2026-10-05T10_27_22.xlsx`. All four worksheets are reproduced in workbook order. Blank cells remain blank; formula results are preserved as stored, with formulas in Markdown comments.

## 1. Functional Requirements

### Requirement 1

- **Depends on:** —
- **As a [stakeholder]:** Normal Student / Advising Student / Advisor / Coordinator / Administrator
- **I should be able to [action]:** log in using my GUC email and password
- **Sprint:** 1
- **Marks:** 5

**Extra comments / Advising rules you MUST follow:**

There is no sign-up. Credentials already exist in the database. Advisor, Coordinator and Administrator emails end in @guc.edu.eg. Student emails end in @student.guc.edu.eg. Only active accounts may log in.

### Requirement 2

- **Depends on:** 1
- **As a [stakeholder]:** Normal Student / Advising Student / Advisor / Coordinator / Administrator
- **I should be able to [action]:** reset my password using a one-time password sent to my GUC email
- **Sprint:** 1
- **Marks:** 5

### Requirement 3

- **Depends on:** 1
- **As a [stakeholder]:** Normal Student / Advising Student / Advisor / Coordinator / Administrator
- **I should be able to [action]:** log out from the system
- **Sprint:** 1
- **Marks:** 5

### Requirement 4

- **Depends on:** 1
- **As a [stakeholder]:** Normal Student / Advising Student / Advisor / Coordinator / Administrator
- **I should be able to [action]:** view my profile information applicable to my role
- **Sprint:** 1
- **Marks:** 5

**Extra comments / Advising rules you MUST follow:**

Every user sees their full name, GUC email and role. Student profiles also show student ID, student type, major, current semester, academic standing, assigned Advisor when applicable and schedule status. Each user may view only their own profile.

### Requirement 5

- **Depends on:** 1
- **As a [stakeholder]:** Normal Student / Advising Student / Advisor / Coordinator / Administrator
- **I should be able to [action]:** view my in-app notifications and mark them as read
- **Sprint:** 1
- **Marks:** 5

### Requirement 6

- **Depends on:** 1
- **As a [stakeholder]:** Coordinator / Administrator
- **I should be able to [action]:** view a list of all GUC students and their current scheduling workflow status
- **Sprint:** 1
- **Marks:** 4

**Extra comments / Advising rules you MUST follow:**

The list includes Normal Students and Advising Students and shows full name, GUC email, student ID, student type, major, current semester, assigned Advisor when applicable, workflow status, blocking step and last update time. The status is calculated from completed workflow actions; Advisors do not manually overwrite it. Normal-student statuses include Schedule Assigned, Swap Request Open, Swap Completed, Swap Withdrawn and Swap Expired. Advising-student statuses include Not Started, Draft, Ready for Student Review, Change Request Pending, Pending Approval, Awaiting Payment Choice, Deferred to Next Installment, Ready to Process, Processed and Reopened.

### Requirement 7

- **Depends on:** 6
- **As a [stakeholder]:** Coordinator / Administrator
- **I should be able to [action]:** search for a GUC student using the student ID, full name or GUC email
- **Sprint:** 1
- **Marks:** 4

### Requirement 8

- **Depends on:** 6
- **As a [stakeholder]:** Coordinator / Administrator
- **I should be able to [action]:** filter GUC students by student type, assigned Advisor, major, current semester, academic standing, workflow status, blocking step and account status
- **Sprint:** 1
- **Marks:** 4

### Requirement 9

- **Depends on:** 6,7
- **As a [stakeholder]:** Coordinator / Administrator
- **I should be able to [action]:** view and select a GUC student from the displayed search or filter results to open the student's details
- **Sprint:** 1
- **Marks:** 4

### Requirement 10

- **Depends on:** 9
- **As a [stakeholder]:** Administrator
- **I should be able to [action]:** activate or deactivate a user account
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Deactivation prevents login without deleting the user's academic, scheduling or audit history.

### Requirement 11

- **Depends on:** 1
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** add an advisor using the advisor's GUC email
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

When a valid email is entered, the advisor's full name is displayed.

### Requirement 12

- **Depends on:** 1
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** remove an advisor from the advising system using the advisor's GUC email
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Removing an advisor does not delete the advisor's previous actions from the schedule activity history.

### Requirement 13

- **Depends on:** 46338
- **As a [stakeholder]:** Advisor
- **I should be able to [action]:** receive an email when I am added to or removed from the advising system
- **Sprint:** 1
- **Marks:** 2

### Requirement 14

- **Depends on:** 11
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** assign or reassign an advisor to an advising student
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Reassignment preserves the student's schedule, requests, plans and advisor history.

### Requirement 15

- **Depends on:** 14
- **As a [stakeholder]:** Advising Student
- **I should be able to [action]:** view the name and GUC email of my assigned advisor
- **Sprint:** 1
- **Marks:** 2

### Requirement 16

- **Depends on:** 1
- **As a [stakeholder]:** Administrator
- **I should be able to [action]:** create an academic term and define its registration and advising-season dates
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

The dates include the term start and end, teaching start and end, advising deadline and normal-student whole-schedule-swap deadline. Affected actions are blocked after their applicable deadline.

### Requirement 17

- **Depends on:** 16
- **As a [stakeholder]:** Administrator
- **I should be able to [action]:** update an academic term and its registration and advising-season dates
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

The dates include the term start and end, teaching start and end, advising deadline and normal-student whole-schedule-swap deadline. Affected actions are blocked after their applicable deadline.

### Requirement 18

- **Depends on:** 1
- **As a [stakeholder]:** Administrator
- **I should be able to [action]:** create a course in the course catalogue
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Each course includes its code, name, credit hours, course type (core, elective, huma), faculty/major, recommended semester, offering season and prerequisites. Electives are managed through the same course catalogue. **Refer to the MET and DMET Curriculum sheet.**

### Requirement 19

- **Depends on:** 1
- **As a [stakeholder]:** Administrator
- **I should be able to [action]:** view the course catalogue and the details of each course
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Each course includes its code, name, credit hours, course type (core, elective, huma),faculty/major, recommended semester, offering season and prerequisites. Electives are managed through the same course catalogue. **Refer to the MET and DMET Curriculum sheet.**

### Requirement 20

- **Depends on:** 19
- **As a [stakeholder]:** Administrator
- **I should be able to [action]:** update a course in the course catalogue
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Each course includes its code, name, credit hours, course type (core, elective, huma), faculty/major, recommended semester, offering season and prerequisites. Electives are managed through the same course catalogue. Refer to the MET and DMET Curriculum sheet.

### Requirement 21

- **Depends on:** 19
- **As a [stakeholder]:** Administrator
- **I should be able to [action]:** delete a course from the course catalogue
- **Sprint:** 1
- **Marks:** 2

### Requirement 22

- **Depends on:** 16, 18
- **As a [stakeholder]:** Administrator
- **I should be able to [action]:** create a course offering and its lecture, tutorial and lab slots
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

A course offering is a catalogue course delivered in one academic term. It includes the academic year and term, assigned instructor(s), eligible major/semester groups, publication status, and all lecture, tutorial and lab groups. Every group records its type, group number, day, start and end times, room, maximum capacity, assigned-student count and system-calculated remaining capacity. A course without a published offering in the selected term cannot be scheduled. **Refer to the MET and DMET Curriculum sheet.**

### Requirement 23

- **Depends on:** 1
- **As a [stakeholder]:** Administrator
- **I should be able to [action]:** view course offerings for an academic term and select an offering to view all of its details and slots
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

A course offering is a catalogue course delivered in one academic term. It includes the academic year and term, assigned instructor(s), eligible major/semester groups, publication status, and all lecture, tutorial and lab groups. Every group records its type, group number, day, start and end times, room, maximum capacity, assigned-student count and system-calculated remaining capacity. A course without a published offering in the selected term cannot be scheduled. **Refer to the MET and DMET Curriculum sheet.**

### Requirement 24

- **Depends on:** 16, 23
- **As a [stakeholder]:** Administrator
- **I should be able to [action]:** duplicate course offerings from a selected previous Winter, Spring or Summer term into a target academic term
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

The Administrator selects the source academic year and season and an existing target term. The system copies the offered courses, assigned instructors, eligible major and semester groups, and lecture, tutorial and lab group structures including their days, times, rooms and maximum capacities. Every copy is created as an unpublished draft in the target term. Do not copy enrolled students, assigned-student counts, remaining-capacity values, schedule assignments, swap or change requests, publication status or activity history. Recalculate remaining capacity from the copied maximum capacity, flag room or instructor conflicts, and skip rather than overwrite any course offering that already exists in the target term. The Administrator must review and publish the copied offerings before scheduling uses them.

### Requirement 25

- **Depends on:** 23
- **As a [stakeholder]:** Administrator
- **I should be able to [action]:** update a course offering or one of its lecture, tutorial or lab slots
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

A course offering is a catalogue course delivered in one academic term. It includes the academic year and term, assigned instructor(s), eligible major/semester groups, publication status, and all lecture, tutorial and lab groups. Every group records its type, group number, day, start and end times, room, maximum capacity, assigned-student count and system-calculated remaining capacity. A course without a published offering in the selected term cannot be scheduled. Updating a slot must not create a timetable conflict or reduce capacity below its assigned-student count. **Refer to the MET and DMET Curriculum sheet.**

### Requirement 26

- **Depends on:** 23
- **As a [stakeholder]:** Administrator
- **I should be able to [action]:** delete a course offering or one of its lecture, tutorial or lab slots
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

A course offering is a catalogue course delivered in one academic term. It includes the academic year and term, assigned instructor(s), eligible major/semester groups, publication status, and all lecture, tutorial and lab groups. Every group records its type, group number, day, start and end times, room, maximum capacity, assigned-student count and system-calculated remaining capacity. A course without a published offering in the selected term cannot be scheduled. An offering or slot with assigned students cannot be deleted until those assignments are moved or removed. **Refer to the MET and DMET Curriculum sheet.**

### Requirement 27

- **Depends on:** 16,26
- **As a [stakeholder]:** Administrator
- **I should be able to [action]:** publish or unpublish course offerings for a term
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Only published offerings appear during schedule creation, graduation planning or slot-change requests. Unpublishing is blocked when it would invalidate an active or processed schedule.

### Requirement 28

- **Depends on:** 26
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** create a standard schedule template for normal students by major, semester and study group
- **Sprint:** 1
- **Marks:** 2

### Requirement 29

- **Depends on:** 27
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** update a standard schedule template for normal students by major, semester and study group
- **Sprint:** 1
- **Marks:** 2

### Requirement 30

- **Depends on:** 27
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** assign or reassign normal students to a standard schedule group
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

A student's processed schedule is created from the assigned group's published template.

### Requirement 31

- **Depends on:** 1
- **As a [stakeholder]:** Normal Student / Advising Student / Advisor / Coordinator / Administrator
- **I should be able to [action]:** view a student's current weekly schedule including course code, course name, lecture, tutorial and lab times and locations
- **Sprint:** 1
- **Marks:** 5

**Extra comments / Advising rules you MUST follow:**

A Normal Student may view only their own processed standard schedule. An Advising Student may view their own completed draft after an Advisor or Coordinator marks it Ready for Student Review, and may continue to view the final processed schedule. A completed draft has every required course and lecture, tutorial and lab slot assigned, has no blocking validation issue, and is not yet final. Incomplete drafts remain hidden from the student. Advisors and Coordinators may view an advising student's draft, review-ready or processed schedule, and Administrators have read-only access. The schedule is displayed as a weekly calendar and shows days off.

### Requirement 32

- **Depends on:** 30
- **As a [stakeholder]:** Normal Student / Advising Student
- **I should be able to [action]:** view my registered courses, the credit hours of each course and my total registered credit hours
- **Sprint:** 1
- **Marks:** 2

### Requirement 33

- **Depends on:** 30
- **As a [stakeholder]:** Normal Student / Advising Student
- **I should be able to [action]:** select a registered course and view its assigned lecture, tutorial and lab details
- **Sprint:** 1
- **Marks:** 2

### Requirement 34

- **Depends on:** 30, 31
- **As a [stakeholder]:** Normal Student
- **I should be able to [action]:** view eligible destination group numbers and their complete weekly schedules for a whole-schedule swap
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Show only standard schedule groups for the same term whose registered course-code set exactly matches the student's subjects, with no additional or missing subject. Display each group number and its complete lecture, tutorial and lab schedule.

### Requirement 35

- **Depends on:** 31,34
- **As a [stakeholder]:** Normal Student
- **I should be able to [action]:** submit a whole-schedule swap request by selecting one or more desired group numbers before the deadline
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

The system auto-populates the student's current group number and complete current schedule from the processed record; the student cannot edit them. The student selects one or more eligible desired groups and may have only one active swap request.

### Requirement 36

- **Depends on:** 30, 31
- **As a [stakeholder]:** Normal Student
- **I should be able to [action]:** view open whole-schedule swap requests that I am eligible to complete
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

A request is visible only when the viewer's current group is one of the requester's desired groups, both students have the exact same registered course-code set and term, and both schedules are processed. Show the requester's current group, complete schedule and desired group options, but do not reveal the requester's identity.

### Requirement 37

- **Depends on:** 35
- **As a [stakeholder]:** Normal Student
- **I should be able to [action]:** complete an eligible open whole-schedule swap request and move into the requester's current group
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Immediately before completion, revalidate the deadline, request status, desired-group membership, exact subject match, term and both processed schedules. Then atomically exchange the two students' group assignments and every lecture, tutorial and lab slot. Do not apply a partial swap or change either student's registered subjects. Only the first valid completion may succeed.

### Requirement 38

- **Depends on:** 34
- **As a [stakeholder]:** Normal Student
- **I should be able to [action]:** view my submitted or completed whole-schedule swap requests, their group details and statuses
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Statuses are Open, Completed, Withdrawn and Expired.

### Requirement 39

- **Depends on:** 16, 32, 79
- **As a [stakeholder]:** Normal Student
- **I should be able to [action]:** withdraw my own open whole-schedule swap request
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

A completed, withdrawn or expired request cannot be withdrawn.

### Requirement 40

- **Depends on:** 30, 32
- **As a [stakeholder]:** Advising Student
- **I should be able to [action]:** request a change to one assigned lecture, tutorial or lab slot in my completed schedule before it is processed and include an optional preference note
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

This action is available only while the completed schedule is Ready for Student Review and before the advising deadline. The request identifies the course, component type and current slot. The preference note may mention a preferred group or day. The student cannot directly change the slot.

### Requirement 41

- **Depends on:** 39
- **As a [stakeholder]:** Advising Student
- **I should be able to [action]:** view my slot-change requests, their statuses and the Advisor or Coordinator response
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Statuses are Pending, Approved, Rejected and Withdrawn. The response identifies any approved replacement slot.

### Requirement 42

- **Depends on:** 39
- **As a [stakeholder]:** Advising Student
- **I should be able to [action]:** withdraw my pending slot-change request
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Only a Pending request may be withdrawn. A request that has already been approved, rejected or withdrawn cannot be withdrawn again.

### Requirement 43

- **Depends on:** 39
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** view a list of advising-student slot-change requests
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

An Advisor sees requests from assigned advising students. A Coordinator may see all advising-student requests.

### Requirement 44

- **Depends on:** 42
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** search advising-student slot-change requests using a student ID, student name or course code
- **Sprint:** 2
- **Marks:** 4

### Requirement 45

- **Depends on:** 42
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** filter advising-student slot-change requests by request status, Advisor, course and submission date
- **Sprint:** 2
- **Marks:** 4

### Requirement 46

- **Depends on:** 42, 43, 44
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** view and select an advising-student slot-change request from the displayed search or filter results to open its details
- **Sprint:** 2
- **Marks:** 2

### Requirement 47

- **Depends on:** 45
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** compare the student's current slot with available alternatives, remaining seats and timetable clashes
- **Sprint:** 2
- **Marks:** 4

### Requirement 48

- **Depends on:** 46
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** approve or reject an advising-student slot-change request and provide an optional response note
- **Sprint:** 2
- **Marks:** 4

**Extra comments / Advising rules you MUST follow:**

Approval selects the exact replacement slot. Revalidate capacity and timetable clashes, then update the completed schedule and both slot capacities atomically so the same final seat cannot be assigned twice. The schedule remains Ready for Student Review until all pending requests are resolved and it is processed.

### Requirement 49

- **Depends on:** 30
- **As a [stakeholder]:** Normal Student / Advising Student
- **I should be able to [action]:** download or print my processed schedule
- **Sprint:** 1
- **Marks:** 2

### Requirement 50

- **Depends on:** 1
- **As a [stakeholder]:** Advisor
- **I should be able to [action]:** view a list of advising students
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Advisors can view all advising students, including students assigned to other Advisors. Show each student's assigned Advisor, workflow status, blocking step and last update time. Student IDs use the XX-XXXX format, for example 64-12345.

### Requirement 51

- **Depends on:** 49
- **As a [stakeholder]:** Advisor
- **I should be able to [action]:** search for an advising student using the student ID, full name or GUC email
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Search covers all advising students. Student IDs use the XX-XXXX format, for example 64-12345.

### Requirement 52

- **Depends on:** 49
- **As a [stakeholder]:** Advisor
- **I should be able to [action]:** filter advising students by Advisor, major, advising reason, schedule status and pending-request type
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Filters may be combined and cleared. An Advisor can choose themselves in the Advisor filter to display 'My assigned students', but may also view students assigned to other Advisors.

### Requirement 53

- **Depends on:** 49, 50, 51
- **As a [stakeholder]:** Advisor
- **I should be able to [action]:** view and select an advising student from the displayed search or filter results to open the student's advising details
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Any Advisor may open a student from the displayed results to view the academic and advising information permitted by the remaining requirements.

### Requirement 54

- **Depends on:** 1
- **As a [stakeholder]:** Advising Student / Advisor / Coordinator
- **I should be able to [action]:** view a student's academic history organized into completed courses with grades, current courses and remaining courses
- **Sprint:** 1
- **Marks:** 3

**Extra comments / Advising rules you MUST follow:**

Show the student's Advisor, major, GPA, completed hours and current semester. Every remaining course shows its credit hours, prerequisites and offering season. An Advising Student may view only their own academic history. Advisors and Coordinators may view any advising student.

### Requirement 55

- **Depends on:** 53
- **As a [stakeholder]:** Advising Student / Advisor / Coordinator
- **I should be able to [action]:** select an attended academic year and view the corresponding transcript
- **Sprint:** 1
- **Marks:** 3

**Extra comments / Advising rules you MUST follow:**

The transcript includes Winter, Spring, Summer, first-makeup and second-makeup results where applicable. An Advising Student may view only their own transcript.

### Requirement 56

- **Depends on:** 54
- **As a [stakeholder]:** Advising Student / Advisor / Coordinator
- **I should be able to [action]:** download the displayed transcript as a PDF
- **Sprint:** 1
- **Marks:** 3

**Extra comments / Advising rules you MUST follow:**

An Advising Student may download only their own transcript.

### Requirement 57

- **Depends on:** 31
- **As a [stakeholder]:** Advising Student
- **I should be able to [action]:** submit or update my scheduling preferences before the advising deadline
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Preferences may include preferred or avoided days, preferred or avoided time ranges, preferred groups, desired days off and an optional note. The student may rank preferences by priority. Preferences are not guaranteed and cannot override mandatory courses, prerequisites, published offerings, capacity, timetable-clash rules, credit-hour limits or approved extra-hour rules.

### Requirement 58

- **Depends on:** 52, 57
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** view an advising student's submitted scheduling preferences while creating or updating the draft schedule
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Show the latest submitted preferences, their priority order and last update time. The Advisor or Coordinator may satisfy them when feasible but must preserve all academic and scheduling rules. A student who submitted no preferences may still receive a schedule.

### Requirement 59

- **Depends on:** 58,61
- **As a [stakeholder]:** Advisor / Coordinator / Administrator
- **I should be able to [action]:** view an advising student's advising reason, system-calculated credit-hour allowance, schedule status and bachelor-project eligibility
- **Sprint:** 2
- **Marks:** 3

**Extra comments / Advising rules you MUST follow:**

Advising reasons are probation, more than two failed courses in a season, unattended courses, undeclared CS or DMET major, or transfer from another major/university. Standard allowances are 34 hours for semesters 3-4, 30 for semesters 5-6, 28 for semester 7, and 24 from semester 8 onward. On the GUC scale, probation is GPA 3.70 or above; probation students receive 25% less hours than normal student (any decimal points to be rounded up) hours and cannot receive an increase. Workflow status is calculated automatically from the student's draft, pending approvals, settlement decision and processing actions; it is not manually selected by an Advisor. Bachelor-project eligibility requires completion of all courses from semesters 1-6 and all English courses including RPW. A student with only one or two failed courses from semesters 1-6 remains eligible if all English courses including RPW are complete.

### Requirement 60

- **Depends on:** 58
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** add the bachelor project to an eligible student's schedule and select whether it will be taken in Winter or Spring
- **Sprint:** 2
- **Marks:** 4

**Extra comments / Advising rules you MUST follow:**

A bachelor student may take up to four courses with the project: at most two core courses and two humanities. Humanities are German courses, Seminar, Introduction to Management and Project Management. These courses are treated as extra hours and follow the extra-hours approval and payment flow.

### Requirement 61

- **Depends on:** 53
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** view an advising student's failed and unattended courses as mandatory-course candidates
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Failed and unattended courses are mandatory unless an approved removal applies.

### Requirement 62

- **Depends on:** 52, 58
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** create an open draft schedule for an advising student
- **Sprint:** 2
- **Marks:** 4

**Extra comments / Advising rules you MUST follow:**

Display any submitted scheduling preferences while the draft is created. Preferences are optional and their absence does not block schedule creation.

### Requirement 63

- **Depends on:** 60, 61
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** select the mandatory courses to include in an advising student's schedule
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Mandatory courses are selected before other courses and consume the student's available credit hours. If mandatory courses consume all allowed hours, no other course may be added without approved extra hours.

### Requirement 64

- **Depends on:** 60
- **As a [stakeholder]:** Advisor
- **I should be able to [action]:** request the removal of a mandatory course and provide the reason
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Valid cases include an incorrect mandatory designation due to first- or second-makeup eligibility, or deferral when the student completed more than 157 hours or would otherwise take restricted pairs of CS, Math or Physics courses in the same term. Students always receive a first makeup. A second makeup is available only when the student has one or two failed courses.

### Requirement 65

- **Depends on:** 63
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** view a list of mandatory-course removal requests
- **Sprint:** 2
- **Marks:** 2

### Requirement 66

- **Depends on:** 64
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** search mandatory-course removal requests using a student ID, course code or Advisor's name or GUC email
- **Sprint:** 2
- **Marks:** 2

### Requirement 67

- **Depends on:** 64
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** filter mandatory-course removal requests by Advisor, request status and submission date
- **Sprint:** 2
- **Marks:** 2

### Requirement 68

- **Depends on:** 64, 65, 66
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** view and select a mandatory-course removal request from the displayed search or filter results to open its details
- **Sprint:** 2
- **Marks:** 2

### Requirement 69

- **Depends on:** 70
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** approve or reject a mandatory-course removal request and provide a response note
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Approval removes the course from the mandatory list and any unprocessed draft schedule. Rejection leaves it mandatory.

### Requirement 70

- **Depends on:** 61, 62
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** view the other courses an advising student is eligible to take in the selected term
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Exclude completed courses, courses with unmet prerequisites and courses not offered in the selected season. Eligibility follows the student's semester progression and published course offerings.

### Requirement 71

- **Depends on:** 69
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** add an eligible non-mandatory course to an advising student's draft schedule
- **Sprint:** 2
- **Marks:** 4

### Requirement 72

- **Depends on:** 61
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** remove a non-mandatory course from an advising student's draft schedule
- **Sprint:** 2
- **Marks:** 4

### Requirement 73

- **Depends on:** 62, 70
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** view the selected, allowed, extra and remaining credit hours while building an advising student's schedule
- **Sprint:** 2
- **Marks:** 2

### Requirement 74

- **Depends on:** 26,61
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** save an advising student's incomplete schedule as a draft and continue editing it later
- **Sprint:** 2
- **Marks:** 4

### Requirement 75

- **Depends on:** 70
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** select a chosen course and view its available lecture, tutorial and lab slots with remaining capacities
- **Sprint:** 2
- **Marks:** 4

### Requirement 76

- **Depends on:** 75
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** assign a student's lecture, tutorial and lab slots for a selected course
- **Sprint:** 2
- **Marks:** 4

**Extra comments / Advising rules you MUST follow:**

The action must prevent overlapping slots and must update remaining capacity atomically so two users cannot take the same final seat.

### Requirement 77

- **Depends on:** 75
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** change a student's assigned lecture, tutorial or lab slot
- **Sprint:** 2
- **Marks:** 4

**Extra comments / Advising rules you MUST follow:**

The action must prevent overlapping slots and must update remaining capacity atomically so two users cannot take the same final seat.

### Requirement 78

- **Depends on:** 61
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** remove a student's assigned lecture, tutorial or lab slot
- **Sprint:** 2
- **Marks:** 4

**Extra comments / Advising rules you MUST follow:**

The action must prevent overlapping slots and must update remaining capacity atomically so two users cannot take the same final seat.

### Requirement 79

- **Depends on:** 62, 70, 75
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** view all validation issues in a draft schedule before processing it
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Validation covers missing mandatory courses, missing required slots, prerequisites, unpublished offerings, timetable clashes, capacity and allowed or approved credit hours.

### Requirement 80

- **Depends on:** 78
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** mark a completed and valid advising schedule as Ready for Student Review
- **Sprint:** 2
- **Marks:** 4

**Extra comments / Advising rules you MUST follow:**

The action is allowed only when every required course and lecture, tutorial and lab slot is assigned and no blocking validation issue remains. It gives the Advising Student read-only access to the completed schedule and enables pre-processing slot-change requests.

### Requirement 81

- **Depends on:** 79
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** process a valid advising schedule
- **Sprint:** 2
- **Marks:** 4

**Extra comments / Advising rules you MUST follow:**

Processing finalizes the schedule. It is blocked while any slot-change request is Pending or while a required approval or payment choice remains unresolved. After processing, the student may view and download the final schedule but cannot submit a new pre-processing slot-change request.

### Requirement 82

- **Depends on:** 80
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** reopen a processed advising schedule and provide a reason
- **Sprint:** 2
- **Marks:** 4

**Extra comments / Advising rules you MUST follow:**

Reopening returns the schedule to Draft status and hides it from the student until it is completed, validated and marked Ready for Student Review again. A reason is required.

### Requirement 83

- **Depends on:** 72
- **As a [stakeholder]:** Advisor
- **I should be able to [action]:** request extra credit hours for an advising student and specify the courses and requested hours
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Probation students cannot receive extra hours. Other students may not exceed 34 total hours. A student not graduating within one year may add at most three hours above the standard allowance. A student graduating within one year may add hours up to the 34-hour maximum. Repeated-course hours cost EGP 1,000 each; new-course hours cost EGP 800 each.

### Requirement 84

- **Depends on:** 82
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** view all extra-hours requests and their details
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Each request shows the student, requesting Advisor, requested courses and hours, eligibility checks, itemized cost, Coordinator decision, settlement status and submission date.

### Requirement 85

- **Depends on:** 83
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** search extra-hours requests using a student ID
- **Sprint:** 2
- **Marks:** 2

### Requirement 86

- **Depends on:** 83
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** filter extra-hours requests by requesting Advisor, Coordinator decision, settlement option and settlement status
- **Sprint:** 2
- **Marks:** 2

### Requirement 87

- **Depends on:** 83
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** approve or reject an extra-hours request and provide a response note
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Approval confirms the eligibility rules and itemized cost, then makes the request available for the student to settle. Approval alone does not activate the extra hours or add the courses to the usable schedule.

### Requirement 88

- **Depends on:** 86
- **As a [stakeholder]:** Advising Student
- **I should be able to [action]:** view a Coordinator-approved extra-hours request with its courses, credit hours, price per hour, subtotals and total cost
- **Sprint:** 2
- **Marks:** 2

### Requirement 89

- **Depends on:** 1
- **As a [stakeholder]:** Advising Student
- **I should be able to [action]:** view my wallet balance and wallet transaction history
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

The history shows refund credits and payment debits with the amount, date, related request or payment, and resulting balance.

### Requirement 90

- **Depends on:** 87
- **As a [stakeholder]:** Advising Student
- **I should be able to [action]:** choose to pay an approved extra-hours request now or add its amount to my next university installment
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

The request remains Awaiting Payment Choice until one option is confirmed.

### Requirement 91

- **Depends on:** 88, 89
- **As a [stakeholder]:** Advising Student
- **I should be able to [action]:** choose my wallet or a third-party payment gateway and pay the approved extra-hours amount now
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Wallet payment requires a sufficient balance; split payments are not required. The gateway is a sandbox, and the platform must not store card numbers, CVVs or gateway passwords. Apply the approved hours and courses only after successful payment.

### Requirement 92

- **Depends on:** 89
- **As a [stakeholder]:** Advising Student
- **I should be able to [action]:** confirm that the approved extra-hours amount will be added to my next university installment
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Confirmation creates an outstanding deferred charge linked to the next installment and immediately activates the approved hours and courses. The amount must not also be charged to the wallet or gateway.

### Requirement 93

- **Depends on:** 90
- **As a [stakeholder]:** Advising Student
- **I should be able to [action]:** retry a failed or cancelled third-party gateway payment
- **Sprint:** 2
- **Marks:** 2

### Requirement 94

- **Depends on:** 90, 91
- **As a [stakeholder]:** Advising Student
- **I should be able to [action]:** view and download a payment receipt or deferred-payment confirmation
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

A paid receipt includes the payment method and transaction reference. A deferred-payment confirmation includes the related installment, amount due and confirmation date and must not be labelled as a paid receipt.

### Requirement 95

- **Depends on:** 82
- **As a [stakeholder]:** Advising Student / Advisor / Coordinator
- **I should be able to [action]:** view the status and decision history of an extra-hours request
- **Sprint:** 2
- **Marks:** 3

**Extra comments / Advising rules you MUST follow:**

The history shows the Coordinator decision and whether the request is Awaiting Payment Choice, Paid, Deferred to Next Installment, Failed, Cancelled or Refunded.

### Requirement 96

- **Depends on:** 90
- **As a [stakeholder]:** Advisor
- **I should be able to [action]:** withdraw an extra-hours request before Coordinator approval
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

An approved, rejected, paid or deferred request cannot be withdrawn. Approved requests use the cancellation or refund flow.

### Requirement 97

- **Depends on:** 90
- **As a [stakeholder]:** Advising Student
- **I should be able to [action]:** view my extra-hours payment and deferred-charge history including each record's settlement option and status
- **Sprint:** 2
- **Marks:** 2

### Requirement 98

- **Depends on:** 90, 91
- **As a [stakeholder]:** Coordinator / Administrator
- **I should be able to [action]:** view a list of extra-hours financial records
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Each record shows the student, request, amount, settlement option, transaction or deferred-charge reference, relevant date and status.

### Requirement 99

- **Depends on:** 97
- **As a [stakeholder]:** Coordinator / Administrator
- **I should be able to [action]:** search extra-hours financial records using a student ID, request ID, transaction reference or deferred-charge reference
- **Sprint:** 2
- **Marks:** 4

### Requirement 100

- **Depends on:** 97
- **As a [stakeholder]:** Coordinator / Administrator
- **I should be able to [action]:** filter extra-hours financial records by date, settlement option and status
- **Sprint:** 2
- **Marks:** 4

### Requirement 101

- **Depends on:** 100
- **As a [stakeholder]:** Coordinator / Administrator
- **I should be able to [action]:** view and select an extra-hours financial record from the displayed search or filter results to open its details
- **Sprint:** 2
- **Marks:** 4

### Requirement 102

- **Depends on:** 100
- **As a [stakeholder]:** Coordinator / Administrator
- **I should be able to [action]:** refund a paid extra-hours charge or cancel an unpaid deferred charge for an eligible cancelled request
- **Sprint:** 2
- **Marks:** 4

**Extra comments / Advising rules you MUST follow:**

A paid amount is refunded to the student's wallet and cannot be refunded twice. An unpaid deferred charge is removed from the next installment without crediting the wallet. In both cases, revoke the related extra hours and unapplied schedule additions and retain the reversal history.

### Requirement 103

- **Depends on:** 53
- **As a [stakeholder]:** Advisor
- **I should be able to [action]:** create a graduation plan and assign every remaining course to the next Winter, Spring or Summer term
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Every remaining course must be assigned. Course offering seasons and prerequisite order must be respected. Each term must remain within the student's standard or separately approved credit-hour limit. An approved exit exam may replace the single failed course covered by that approval.

### Requirement 104

- **Depends on:** 102
- **As a [stakeholder]:** Advisor
- **I should be able to [action]:** update a graduation plan that I created while it is still a draft
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

A submitted plan cannot be updated.

### Requirement 105

- **Depends on:** 102
- **As a [stakeholder]:** Advisor
- **I should be able to [action]:** delete a graduation plan that I created while it is still a draft
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

A submitted plan cannot be deleted.

### Requirement 106

- **Depends on:** 102
- **As a [stakeholder]:** Advisor
- **I should be able to [action]:** save an unfinished graduation plan as a private draft
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

A draft is visible only to the Advisor who created it. It is not visible to the Coordinator, student or other Advisors until submitted.

### Requirement 107

- **Depends on:** 102
- **As a [stakeholder]:** Advisor
- **I should be able to [action]:** submit a finalized graduation plan
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Submission is allowed only when every remaining course is assigned to the next Winter, Spring or Summer term, or when the only unassigned failed course has an approved exit-exam request. The submitted plan becomes read-only while awaiting the Coordinator's decision.

### Requirement 108

- **Depends on:** 53
- **As a [stakeholder]:** Advisor
- **I should be able to [action]:** request an exit exam for an advising student who has exactly one remaining failed course that cannot be repeated before graduation
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

The request identifies the course and explains why it cannot be placed in the next Winter, Spring or Summer term, such as the course not being offered or no valid placement remaining.

### Requirement 109

- **Depends on:** 107
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** approve or reject an exit-exam request and provide a response note
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Approval allows the course to be represented by an exit exam in the graduation plan. Rejection requires the Advisor to place the course in a valid term before submitting the plan.

### Requirement 110

- **Depends on:** 106
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** view submitted graduation plans and their statuses
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

An Advisor sees plans they submitted. A Coordinator sees all submitted plans. Private drafts remain visible only to their creating Advisor.

### Requirement 111

- **Depends on:** 109
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** filter submitted graduation plans by status, Advisor and submission date
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Private drafts are excluded because they are visible only to their creating Advisor.

### Requirement 112

- **Depends on:** 109
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** search submitted graduation plans using a student ID or Advisor's name or GUC email
- **Sprint:** 2
- **Marks:** 2

### Requirement 113

- **Depends on:** 109
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** accept or reject a submitted graduation plan and provide a response note
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Acceptance confirms that the student can complete the remaining graduation requirements within one year. Rejection returns the plan to its creating Advisor as a private draft that can be corrected and resubmitted.

### Requirement 114

- **Depends on:** 112
- **As a [stakeholder]:** Advising Student
- **I should be able to [action]:** view my accepted graduation plan
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

The plan becomes visible to the student only after Coordinator acceptance.

### Requirement 115

- **Depends on:** 30
- **As a [stakeholder]:** Advising Student
- **I should be able to [action]:** view the status and Coordinator response for an exit-exam request submitted for me
- **Sprint:** 2
- **Marks:** 2

### Requirement 116

- **Depends on:** 1
- **As a [stakeholder]:** Normal Student / Advising Student
- **I should be able to [action]:** connect my account to a supported third-party calendar using OAuth and synchronize my processed schedule
- **Sprint:** 2
- **Marks:** 4

**Extra comments / Advising rules you MUST follow:**

Support at least one provider, such as Google Calendar or Microsoft Outlook Calendar. The platform must not request or store the calendar password. Create recurring events for the teaching period using the university timezone. Each event includes course code and name, slot type, time, room and instructor when available.

### Requirement 117

- **Depends on:** 5
- **As a [stakeholder]:** Normal Student / Advising Student
- **I should be able to [action]:** receive notifications about open or completed group-based schedule swaps, advising schedule review and slot-change decisions, schedule processing or reopening, extra-hours decisions, payments, deferred charges, refunds, graduation-plan decisions and exit-exam decisions
- **Sprint:** 2
- **Marks:** 4

**Extra comments / Advising rules you MUST follow:**

Only events relevant to the student's type and own requests are sent.

### Requirement 118

- **Depends on:** 53
- **As a [stakeholder]:** Advising Student
- **I should be able to [action]:** receive a warning email after remaining on probation for two consecutive semesters
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

The email is sent to the student's GUC email after the second consecutive probation semester. It warns that if the student does not leave probation in the following semester, the student may be exposed to termination from the university.

### Requirement 119

- **Depends on:** 5
- **As a [stakeholder]:** Advisor
- **I should be able to [action]:** receive notifications when I am assigned an advising student or when an assigned student submits or withdraws a slot-change request
- **Sprint:** 2
- **Marks:** 2

### Requirement 120

- **Depends on:** 5
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** receive notifications when a graduation plan is submitted or when an exit-exam, mandatory-course removal, extra-hours or financial-reversal request requires action
- **Sprint:** 2
- **Marks:** 2

### Requirement 121

- **Depends on:** 6
- **As a [stakeholder]:** Advisor / Coordinator
- **I should be able to [action]:** receive reminders before the advising deadline for assigned schedules that remain open
- **Sprint:** 2
- **Marks:** 4

### Requirement 122

- **Depends on:** 1
- **As a [stakeholder]:** Coordinator
- **I should be able to [action]:** view a pending-work dashboard showing every student's workflow status, blocking step and requests awaiting action, grouped by student type, request type and Advisor
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

Statuses are system-derived from completed actions and cannot be manually overwritten by an Advisor. The dashboard includes open and completed normal-student group swaps and advising-student draft, review, change-request, approval, settlement and processing states.

### Requirement 123

- **Depends on:** 1
- **As a [stakeholder]:** Coordinator / Administrator
- **I should be able to [action]:** view the automatically recorded history of schedule processing and reopening actions
- **Sprint:** 2
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

The system records entries automatically. From a selected student's advising details, show that student's history; from the global history page, show all advising students. Each entry shows the student ID, action, schedule version, staff member's full name, GUC email and role, date and time, and reopening reason when applicable.

### Requirement 124

- **Depends on:** 122
- **As a [stakeholder]:** Coordinator / Administrator
- **I should be able to [action]:** filter the schedule activity history by action type and date range
- **Sprint:** 2
- **Marks:** 4

### Requirement 125

- **Depends on:** 122
- **As a [stakeholder]:** Coordinator / Administrator
- **I should be able to [action]:** search the schedule activity history using a student ID or staff member's name or GUC email
- **Sprint:** 2
- **Marks:** 4

### Requirement 126

- **Depends on:** 122
- **As a [stakeholder]:** Coordinator / Administrator
- **I should be able to [action]:** export the displayed schedule activity history
- **Sprint:** 2
- **Marks:** 4

### Requirement 127

- **Depends on:** 99
- **As a [stakeholder]:** Coordinator / Administrator
- **I should be able to [action]:** export filtered extra-hours financial records
- **Sprint:** 2
- **Marks:** 4

### Requirement 128

- **Depends on:** 18
- **As a [stakeholder]:** Administrator
- **I should be able to [action]:** import multiple course records into the course catalogue from a CSV file
- **Sprint:** 1
- **Marks:** 2

**Extra comments / Advising rules you MUST follow:**

The CSV includes course code, name, credit hours, course type (core, elective, huma), faculty/major, recommended semester, offering season and prerequisites. Before importing, the system validates the required columns and values and shows row-level errors. New course codes are created and existing course codes are updated without creating duplicates. If any row is invalid, no rows are imported until the file is corrected.

**Total marks: 341 <!-- =SUM(G2:G129) -->**

## 2. Non-functional Requirements

**NOTE: UI AND UX GRADING WILL BE SUBJECTIVE (BASED ON OPINION OF ASSIGNED PRODUCT MANAGER)**

### UX

| No. | UX | Sprint # | Out of | Comments |
| --- | --- | --- | --- | --- |
| 1 | Information Architecture | 2 | 20 | Information layout on pages are divided properly, not a lot of whitepaces, no random buttons, menus are created correctly |
| 2 | Feedback and Responsiveness | 2 | 5 |  |
| 3 | Navigation is Reversible | 2 | 5 | DO NOT rely on the back button of the browser! 1 mark pre non-revisrsible page |
| 4 | Learnability | 2 | 5 |  |
| 5 | Visibility | 2 | 5 |  |
| 6 | Efficiency | 2 | 5 |  |
| 7 | Design for errors | 2 | 10 |  |
| 8 | Satisfaction | 2 | 5 |  |

**Subtotal: 60**

### UI

| No. | UI | Sprint # | Out of | Comments |
| --- | --- | --- | --- | --- |
| 1 | UI elements | 2 | 10 | Menus, buttons, tables, etc.. are symmetric and consistent |
| 2 | UI looks professional | 2 | 10 |  |

**Subtotal: 20**

### Smooth app flow (all past requirements are working)

- **Sprint #:** 2
- **Out of:** 20
- **Comments:** A max of 20 marks can be lost if any requirements completed in previous sprint but are no longer working. 1 mark per not working requirement.

**Total: 100**

## 3. MET and DMET Curriculum

Note that 2 hours = 1 lecture or 1 tutorial or 1 lab. E.g. MATH 103 has 4 lecture hours and 4 tutorial hours which means it has 2 lectures and 2 tutorials.
 The 8th semester is by default for the bachelor projects for non-Advising students.

### 1st Semester

| Course Code | Course Title | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CSEN 102 | Introduction to Computer Science  | 2 | 2 | 2 | 6 | X | X | X |
| MATH 103 | Maths | 4 | 4 | 0 | 8 | X | X | X |
| CHEMp 102 | Chemistry  | 0 | 0 | 2 | 2 | X | X | X |
| CHEMt 102 | Chemistry | 2 | 2 | 0 | 4 | X | X | X |
| PHYS 101 | Physics  | 3 | 2 | 0 | 5 | X | X | X |
| EDPT 201 | Production Technology | 1 | 2 | 0 | 3 | X | X | X |

### 2nd Semester

| Course Code | Course | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| MATH 203 | Mathematics I | 4 | 4 | 0 | 8 | MATH 103 | X | X |
| PHYS 202 | Physics II | 3 | 2 | 0 | 5 | PHYS 101 | X | X |
| CSEN 202 | Introduction to Computer Programming | 2 | 2 | 2 | 6 | CSEN 102 | X | X |
| ENGD 301 | Engineering Drawing & Design | 1 | 2 | 0 | 3 | X | X | X |
| ELCT 201 | Digital Logic Design | 2 | 2 | 0 | 4 | X | X | X |

### 3rd Semester

| Course Code | Course | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| MATH 301 | Mathematics III | 4 | 4 | 0 | 8 <!-- =SUM(D23:F23) --> | MATH 103 | MATH 203 | X |
| PHYSp 301 | Physics III (p) | 0 | 0 | 2 | 2 <!-- =SUM(D24:F24) --> | X | X | X |
| PHYSt 301 | Physics III (t) | 3 | 2 | 0 | 5 <!-- =SUM(D25:F25) --> | PHYS 101 | PHYS 202 | X |
| ELCT 301 | Electric Circuits I | 2 | 2 | 2 | 6 <!-- =SUM(D26:F26) --> | X | X | X |
| CSEN 301 | Data Structures and Algorithms | 2 | 2 | 2 | 6 <!-- =SUM(D27:F27) --> | CSEN 102 | CSEN 202 | X |

### 4th Semester

| Course Code | Course | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| MATH 401 | Mathematics IV Probability and Statistics | 2 | 2 | 0 | 4 <!-- =SUM(D32:F32) --> | MATH 103 | MATH 203 | MATH 301 |
| CSEN 403 | Concepts of Programming Languages | 2 | 2 | 0 | 4 <!-- =SUM(D33:F33) --> | CSEN 202 | X | X |
| CSIS 402 | Computer Organization and System Programming  | 2 | 2 | 0 | 4 <!-- =SUM(D34:F34) --> | ELCT 201 | X | X |
| CSEN 401 | Computer Programming Lab | 2 | 0 | 2 | 4 <!-- =SUM(D35:F35) --> | CSEN 202 | CSEN 301 | X |
| ELCT 401 | Electric Circuits II  | 2 | 2 | 2 | 6 <!-- =SUM(D36:F36) --> | ELCT 301 | X | X |
| COMM 401 | Signal and System Theory | 2 | 2 | 2 | 6 <!-- =SUM(D37:F37) --> | MATH 103 | X | X |

### 5th Semester

| Course Code | Course | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| MATH 501 | Mathematics V (Discrete Math) | 2 | 2 | 0 | 4 <!-- =SUM(D42:F42) --> | X | X | X |
| DMET 501 | Introduction to Media Engineering | 2 | 2 | 0 | 4 <!-- =SUM(D43:F43) --> | CSEN 202 | X | X |
| CSEN 501 | Data Base I | 2 | 2 | 2 | 6 <!-- =SUM(D44:F44) --> | X | X | X |
| CSEN 503 | Introduction to Communication Networks | 2 | 2 | 0 | 4 <!-- =SUM(D45:F45) --> | CSEN 301 | X | X |
| CSEN 605 | Digital System Design | 2 | 2 | 0 | 4 <!-- =SUM(D46:F46) --> | X | X | X |

#### For CSEN Major:

| Course Code | Course | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CSEN 502 | Theory of Computation  | 4 | 2 | 0 | 6 <!-- =SUM(D48:F48) --> | CSEN 202 | X | X |

#### For DMET Major:

| Course Code | Course | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| DMET 502 | Computer Graphics | 2 | 2 | 2 | 0 <!-- =SUM(D50:F50) --> | CSEN 202 | CSEN 301 | X |

### 6th Semester

| Course Code | Course | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CSEN 601 | Computer System Architecture | 2 | 2 | 2 | 6 <!-- =SUM(D55:F55) --> | ELCT 201 | CSIS 402 | X |
| CSEN 602 | Operating Systems | 2 | 2 | 0 | 4 <!-- =SUM(D56:F56) --> | CSEN 301 | X | X |
| MNGT 601 | Introduction to Management | 2 | 0 | 0 | 2 <!-- =SUM(D57:F57) --> | X | X | X |
| DMET 602 | Network and Media lab   | 2 | 0 | 2 | 4 <!-- =SUM(D58:F58) --> | CSEN 503 | X | X |

#### For CSEN Major:

| Course Code | Course | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CSEN 603 | Software Engineering | 2 | 0 | 2 | 4 <!-- =SUM(D60:F60) --> | X | X | X |
| CSEN 604 | Data Bases II | 2 | 0 | 2 | 4 <!-- =SUM(D61:F61) --> | CSEN 501 | X | X |

#### For DMET Major:

| Course Code | Course | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| DMET 601 | Web Technologies and Usability | 2 | 0 | 2 | 4 <!-- =SUM(D63:F63) --> | CSEN 202 | X | X |
| DMET 603 | Digital Signal Processing | 2 | 2 | 0 | 4 <!-- =SUM(D64:F64) --> | COMM 401 | X | X |

### 7th Semester

| Course Code | Course | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CSEN 701 | Embedded System Architecture | 3 | 2 | 0 | 5 <!-- =SUM(D70:F70) --> | X | X | X |

#### For CSEN Major:

| Course Code | Course | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| DMET 502 | Computer Graphics | 2 | 2 | 2 | 6 <!-- =SUM(D72:F72) --> | CSEN 202 | CSEN 301 | X |
| CSEN 703 | Analysis and Design of Algorithms | 2 | 2 | 0 | 4 <!-- =SUM(D73:F73) --> | X | X | X |
| CSEN 702 | Microprocessors | 3 | 2 | 0 | 5 <!-- =SUM(D74:F74) --> | CSEN 601 | X | X |
| CSEN 704 | Advanced Computer Lab | 0 | 0 | 4 | 4 <!-- =SUM(D75:F75) --> | X | X | X |

#### For DMET Major

| Course Code | Course | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| DMET 702 | Visualization and Animation | 3 | 2 | 2 | 7 <!-- =SUM(D77:F77) --> | CSEN 202 | CSEN 301 | DMET 502 |
| DMET 703 | Video and Audio Technology | 2 | 2 | 0 | 4 <!-- =SUM(D78:F78) --> | DMET603 | X | X |
| DMET 704 | Multimedia & Networking  | 2 | 2 | 0 | 4 <!-- =SUM(D79:F79) --> | CSEN 503 | X | X |
| DMET 706 | Advanced Media Lab | 0 | 0 | 4 | 4 <!-- =SUM(D80:F80) --> | X | X | X |

### 9th Semester

| Course Code | Course | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| DMET 901 | Computer Vision | 2 | 2 | 0 | 4 <!-- =SUM(D86:F86) --> | DMET 502 | X | X |

#### For CSEN Major:

| Course Code | Course | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CSEN 901 | Artificial Intelligence  | 2 | 2 | 0 | 4 <!-- =SUM(D88:F88) --> | CSEN 301 | X | X |
| CSEN 903 | Advanced Computer Lab | 0 | 0 | 4 | 4 <!-- =SUM(D89:F89) --> | X | X | X |
| CSEN/ DMET xxxx | Elective I | 2 | 2 | 0 | 4 <!-- =SUM(D90:F90) --> | X | X | X |
| CSEN/ DMET xxxx | Elective II | 2 | 2 | 0 | 4 <!-- =SUM(D91:F91) --> | X | X | X |

#### For DMET Major

| Course Code | Course | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| DMET 902 | Advanced Video Processing | 2 | 2 | 0 | 4 <!-- =SUM(D93:F93) --> | DMET 603 | DMET 703 | X |
| DMET 904 | Advanced Media Lab | 0 | 0 | 4 | 4 <!-- =SUM(D94:F94) --> | X | X | X |
| CSEN/ DMET xxxx | Elective I | 2 | 2 | 0 | 4 <!-- =SUM(D95:F95) --> | X | X | X |
| CSEN/ DMET xxxx | Elective II | 2 | 2 | 0 | 4 <!-- =SUM(D96:F96) --> | X | X | X |

### 10th Semester

| Course Code | Course | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| HUMA 1001 | Project Management | 2 | 2 | 0 | 4 <!-- =SUM(D102:F102) --> | X | X | X |
| CSEN/ DMET xxxx | Seminar | 2 | 0 | 0 | 2 <!-- =SUM(D103:F103) --> | X | X | X |

#### For CSEN Major:

| Course Code | Course | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CSEN 1001 | Computer and Network Security | 2 | 2 | 0 | 4 <!-- =SUM(D105:F105) --> | X | X | X |
| CSEN 1002 | Advanced Computer Lab | 0 | 0 | 4 | 4 <!-- =SUM(D106:F106) --> | X | X | X |
| CSEN 1003 | Compiler | 2 | 2 | 0 | 4 <!-- =SUM(D107:F107) --> | CSEN 502 | X | X |
| DMET/ CSEN xxxx | Elective I | 2 | 2 | 0 | 4 <!-- =SUM(D108:F108) --> | X | X | X |
| DMET/ CSEN xxxx | Elective II | 2 | 2 | 0 | 4 <!-- =SUM(D109:F109) --> | X | X | X |

#### For DMET Major

| Course Code | Course | Lecture Hours | Tutorial Hours | Lab Hours | Total Hours | Prerequisite 1 | Prerequisite 2 | Prerequisite 3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| DMET 1001 | Image Processing | 2 | 2 | 0 | 4 <!-- =SUM(D111:F111) --> | DMET 603 | X | X |
| DMET 1002 | Advanced Media Lab | 0 | 0 | 4 | 4 <!-- =SUM(D112:F112) --> | X | X | X |
| DMET 1003 | Audio and Acoustics | 2 | 2 | 0 | 4 <!-- =SUM(D113:F113) --> | DMET 603 | COMM 401 | X |
| DMET/ CSEN xxxx | Elective I | 2 | 2 | 0 | 4 <!-- =SUM(D114:F114) --> | X | X | X |
| DMET/ CSEN xxxx | Elective II | 2 | 2 | 0 | 4 <!-- =SUM(D115:F115) --> | X | X | X |

### English courses (usually assigned from semesters 1-4)

| Course Code | Course | Hours |
| --- | --- | --- |
| AS 102 | English for Academic Pruposes | 2 Hours |
| SM 101 | Scientific Methods | 2 Hours |
| CPS 402 | Communication and Presentation Skills | 2 Hours |
| RPW 401 | Research Paper Writing | 2 Hours |

### German courses (usually assigned from semesters 1-4)

| Course Code | Course | Hours |
| --- | --- | --- |
| DE 101 | German 1 | 4 Hours |
| DE 202 | German 2 | 4 Hours |
| DE 303 | German 3 | 4 Hours |
| DE 404 | German 4 | 4 Hours |

## 4. Evaluation DB

Before coming to the any of the evaluations make sure you have your MongoDB already populated with:

- 10 existing advising students including their: student ID, full name, GPA, faculty (MET), major (CS or DMET), academic standing (Probation or Good Academic Standing), study group (1st, 2nd, 3rd, 4th semester, etc..), enrollment status (active/inactive)
- All CS and DMET courses
- 10 existing electives
- 5 existing advisors
- 1 existing coordinator
- 1 existing administrator
