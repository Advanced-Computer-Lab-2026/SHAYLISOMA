# REQ 64: Mandatory-course removal requests

An active Advisor in the advising system can submit a request for an Advising Student and one of
the student's current mandatory courses. The API derives mandatory status from transcript history
using the existing REQ 61/63 calculation; client-supplied course status is never accepted. The
request stores the Advisor, reason, submission time, `PENDING` status, decision fields and version.
A unique partial index prevents more than one pending request for a student/course pair.

## API

`POST /api/mandatory-course-removal-requests` (Advisor)

```json
{
  "studentId": "<advising-student-id>",
  "courseId": "<mandatory-course-id>",
  "reason": "Explain the makeup or deferral circumstances."
}
```

Success returns `201 { "data": <request>, "message": "Mandatory-course removal request submitted" }`.
The request remains pending. It does not alter `CourseResult`, the mandatory-course calculation,
or the student's draft. A repeated pending request returns `409`.

The Advisor opens **Advising students**, selects a student, opens **Student details**, then chooses
**Request mandatory-course removal**. The dialog loads mandatory courses from the existing advising
schedule options endpoint before submission.

## Eligibility review still needed

The requirements list makeup eligibility and restricted CS/Math/Physics course pairs as valid
grounds, but the current agreed code does not define the eligibility calculations or restricted
pair list. REQ 64 therefore stores the Advisor's explanation for Coordinator review in REQ 65–69;
it does not automatically approve or reject based on unsupported rules. The existing
`BACHELOR_MIN_COMPLETED_HOURS_FOR_DEFERRAL` constant records the 157-hour boundary, but this
submission endpoint does not interpret free-text reasons as a machine-verifiable claim.

Use [the Postman collection](postman/REQ-64.postman_collection.json) to submit a request. Set
`token`, `studentId`, and `courseId` in the collection variables first.
