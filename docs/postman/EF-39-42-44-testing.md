# Advisa Delegator Batch 1 verification

Use a disposable local database that already contains demo data or isolated fixtures. Keep the app pointed at that database throughout manual testing. The automated tests start an Express server with mocked models and need no MongoDB process or seed command.

```powershell
node --test server/src/routes/advisorWorkload.routes.test.js
```

## Postman

Import the accompanying collection and point `baseUrl` at the isolated server (default `http://localhost:5000`). To acquire a session on that instance, send `POST /api/auth/login` with `Content-Type: application/json` and this body, using your fixture password.

```json
{
  "email": "coordinator.demo@guc.edu.eg",
  "password": "{{fixturePassword}}"
}
```

Use the `data.tabToken` value from the login response or its `Set-Cookie` header as the local `coordinatorToken`. Repeat for an active advisor and set `advisorToken`. If present, the Evaluation Demo Advisor uses `advisor.evaluation.demo@guc.edu.eg`. Keep tokens and passwords local to Postman.

Run the collection in order with a fixture containing at least one actionable case.

| Request | Authorization | Expected |
| --- | --- | --- |
| `GET {{baseUrl}}/api/advisor-workload` | Coordinator bearer | 200, saves the baseline and first case ID |
| `GET {{baseUrl}}/api/advisor-workload/allocation-preview?caseId={{caseId}}` | Coordinator bearer | 200, recommended or excluded advisors with explanations |
| `GET {{baseUrl}}/api/advisor-workload` | Coordinator bearer | 200, matches baseline if no other session changed data |
| `GET {{baseUrl}}/api/advisor-workload/allocation-preview?caseId=invalid` | Coordinator bearer | 400 |
| `GET {{baseUrl}}/api/advisor-workload` | Advisor bearer | 403 |
| `GET {{baseUrl}}/api/advisor-workload/allocation-preview?caseId={{caseId}}` | Advisor bearer | 403 |
| `GET {{baseUrl}}/api/advisor-workload` | No token or cookies | 401 |

## React UI

1. Start `npm run dev` pointed at the disposable database. Sign in as the Coordinator and open **Advisor Workload** from the sidebar or visit `http://localhost:5173/advisor-workload`.
2. Compare the department totals with the case breakdown and advisor rows. Confirm the assigned-student and actionable-case counts are separate. Confirm slot changes, schedule preparation and graduation drafts add 2, 3 and 6 points per case. If the Evaluation Demo Advisor exists and still has an empty queue, the advisor should show 0 assigned students and 0% utilization.
3. With a fixture that has advisors below 10 points, above 20 points or outside the advising system, verify the underutilized, overloaded and ineligible labels respectively.
4. Choose a case under **Allocation preview**. Check the recommended advisor, the explanations and the before-and-after points. Choose another case and check that the table updates. With a fixture that has no eligible recipient within capacity, verify that the workspace explains the outcome and leaves the before-and-after values equal.
5. Refresh the workspace and confirm the original totals remain. Optionally compare student assignments, request authorship and schedule/plan records from the fixture before and after previewing.
6. In separate Advisor, Student and Admin sessions, check that the sidebar omits the workspace and direct navigation to `/advisor-workload` is blocked.
