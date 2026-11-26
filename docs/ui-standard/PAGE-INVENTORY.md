# Page module inventory

All 42 `features/*/pages/*.jsx` modules were inventoried at commit `1e295eb`. The coverage column distinguishes current-run rendered captures from component/composition inventory. Source-only inventory is not visual acceptance. Shared wrappers may delegate their main UI to another component.

| Module | UI composition found | Rendered coverage |
|---|---|---|
| [academicTerms/AcademicTermsPage](../../client/src/features/academicTerms/pages/AcademicTermsPage.jsx) | page header, flat panel, ink focal panel, summary row, dense records | Source inventory only; not captured |
| [advisorEmails/AdvisorEmailDetailsPage](../../client/src/features/advisorEmails/pages/AdvisorEmailDetailsPage.jsx) | Shared/composed UI; see child components | Source inventory only; not captured |
| [advisorEmails/AdvisorInboxPage](../../client/src/features/advisorEmails/pages/AdvisorInboxPage.jsx) | Shared/composed UI; see child components | Captures 29 |
| [advisors/AdvisorsPage](../../client/src/features/advisors/pages/AdvisorsPage.jsx) | page header, flat panel, ink focal panel, dense records | Source inventory only; not captured |
| [advisorStudents/AdvisorStudentDetailsPage](../../client/src/features/advisorStudents/pages/AdvisorStudentDetailsPage.jsx) | page header, facts | Source inventory only; not captured |
| [advisorStudents/AdvisorStudentsPage](../../client/src/features/advisorStudents/pages/AdvisorStudentsPage.jsx) | page header, flat panel, pill views, dense records | Source inventory only; not captured |
| [auth/ForgotPasswordPage](../../client/src/features/auth/pages/ForgotPasswordPage.jsx) | fields | Source inventory only; not captured |
| [auth/LoginPage](../../client/src/features/auth/pages/LoginPage.jsx) | fields | Captures 03 |
| [auth/ResetPasswordPage](../../client/src/features/auth/pages/ResetPasswordPage.jsx) | fields | Source inventory only; not captured |
| [courses/CourseCatalogPage](../../client/src/features/courses/pages/CourseCatalogPage.jsx) | page header, flat panel, dense records | Captures 23 |
| [courses/CourseDetailsPage](../../client/src/features/courses/pages/CourseDetailsPage.jsx) | page header, flat panel, ink focal panel, summary row, confirmation | Captures 24 |
| [courses/CreateCoursePage](../../client/src/features/courses/pages/CreateCoursePage.jsx) | page header | Source inventory only; not captured |
| [courses/EditCoursePage](../../client/src/features/courses/pages/EditCoursePage.jsx) | page header | Captures 25 |
| [home/HomePage](../../client/src/features/home/pages/HomePage.jsx) | Shared/composed UI; see child components | Captures 04, 18, 22, 27, 30 |
| [notifications/NotificationsPage](../../client/src/features/notifications/pages/NotificationsPage.jsx) | page header | Captures 14 |
| [offeringDuplication/OfferingDuplicationPage](../../client/src/features/offeringDuplication/pages/OfferingDuplicationPage.jsx) | page header | Source inventory only; not captured |
| [offerings/OfferingDetailsPage](../../client/src/features/offerings/pages/OfferingDetailsPage.jsx) | page header, flat panel, ink focal panel, summary row, pill views, dense records, confirmation | Source inventory only; not captured |
| [offerings/OfferingsPage](../../client/src/features/offerings/pages/OfferingsPage.jsx) | page header, flat panel, pill views, dense records | Source inventory only; not captured |
| [preferences/SchedulingPreferencesPage](../../client/src/features/preferences/pages/SchedulingPreferencesPage.jsx) | page header, fields | Captures 08 |
| [profile/ProfilePage](../../client/src/features/profile/pages/ProfilePage.jsx) | page header, facts, section views | Captures 15, 16, 17 |
| [registration/EligibleSwapGroupsPage](../../client/src/features/registration/pages/EligibleSwapGroupsPage.jsx) | page header, weekly grid | Source inventory only; not captured |
| [registration/ProcessedSchedulePage](../../client/src/features/registration/pages/ProcessedSchedulePage.jsx) | Shared/composed UI; see child components | Source inventory only; not captured |
| [registration/RegisteredCourseDetailsPage](../../client/src/features/registration/pages/RegisteredCourseDetailsPage.jsx) | page header, records | Source inventory only; not captured |
| [registration/RegisteredCoursesPage](../../client/src/features/registration/pages/RegisteredCoursesPage.jsx) | page header, records | Source inventory only; not captured |
| [scheduleHistory/ScheduleHistoryPage](../../client/src/features/scheduleHistory/pages/ScheduleHistoryPage.jsx) | page header | Source inventory only; not captured |
| [schedules/AdvisingSchedulePage](../../client/src/features/schedules/pages/AdvisingSchedulePage.jsx) | page header, facts, weekly grid | Captures 28 |
| [schedules/SchedulePage](../../client/src/features/schedules/pages/SchedulePage.jsx) | page header, weekly grid | Captures 19, 20, 21 |
| [schedules/StudentSchedulesPage](../../client/src/features/schedules/pages/StudentSchedulesPage.jsx) | page header, records | Source inventory only; not captured |
| [scheduleTemplates/ScheduleTemplatesPage](../../client/src/features/scheduleTemplates/pages/ScheduleTemplatesPage.jsx) | page header, records, confirmation | Source inventory only; not captured |
| [students/StudentDetailsPage](../../client/src/features/students/pages/StudentDetailsPage.jsx) | page header, facts | Source inventory only; not captured |
| [students/StudentsPage](../../client/src/features/students/pages/StudentsPage.jsx) | page header, flat panel, pill views, dense records, fields | Captures 26 |
| [swaps/SwapRequestPage](../../client/src/features/swaps/pages/SwapRequestPage.jsx) | page header, weekly grid, confirmation | Source inventory only; not captured |
| [system/DesignSystemPage](../../client/src/features/system/pages/DesignSystemPage.jsx) | page header, records, facts, section views, confirmation, fields | Captures 09, 10, 11, 12, 13 |
| [system/ForbiddenPage](../../client/src/features/system/pages/ForbiddenPage.jsx) | Shared/composed UI; see child components | Source inventory only; not captured |
| [system/NotFoundPage](../../client/src/features/system/pages/NotFoundPage.jsx) | Shared/composed UI; see child components | Source inventory only; not captured |
| [transcript/StudentTranscriptPage](../../client/src/features/transcript/pages/StudentTranscriptPage.jsx) | Shared/composed UI; see child components | Source inventory only; not captured |
| [transcript/TranscriptPage](../../client/src/features/transcript/pages/TranscriptPage.jsx) | Shared/composed UI; see child components | Captures 05 |
| [users/UserDetailsPage](../../client/src/features/users/pages/UserDetailsPage.jsx) | page header, flat panel, ink focal panel | Source inventory only; not captured |
| [users/UsersPage](../../client/src/features/users/pages/UsersPage.jsx) | page header, flat panel, pill views, dense records | Source inventory only; not captured |
| [wallet/WalletPage](../../client/src/features/wallet/pages/WalletPage.jsx) | page header, facts, drawer | Captures 06, 07 |
| [welcome/WelcomePage](../../client/src/features/welcome/pages/WelcomePage.jsx) | Shared/composed UI; see child components | Captures 01, 02 |
| [workflowDashboard/WorkflowDashboardPage](../../client/src/features/workflowDashboard/pages/WorkflowDashboardPage.jsx) | page header | Captures 31 |

The role Home page was rendered as normal student, advising student, administrator, advisor, and coordinator. This inventory does not imply all roles, routes, query states, errors, and editing permutations were exercised.
