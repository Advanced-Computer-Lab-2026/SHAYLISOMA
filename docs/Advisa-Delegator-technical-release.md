# Advisa Delegator technical release notes

## Academic operations

- Workload uses normalized case identities and 2, 3 and 6 points for slot changes, schedule preparation and graduation drafts. Assigned student totals are independent of workload weights. Preview is read-only. Approval recalculates eligibility and capacity inside the allocation fence transaction.
- Graduation draft autosave debounces edits and serializes versioned saves. Preparing a draft is separate from submitting it. Saved-version consent, named receiving advisors and draft confidentiality still govern delegated editing.
- An outstanding workload relief request supports an additional round within its category. History retains original requests, author decisions, approvals, and completion totals. Resolution and overload elimination remain separate outcomes.
- Schedule preparation grants are bound to an advisor, student, term and case. The stable identity survives draft creation. Only sending a valid schedule for student review completes the grant. Expiry or revocation restores unfinished workload to the original advisor while preserving saved schedule edits.
- Ordinary and delegated schedule editors serialize course, group and draft-only edits. The server remains authoritative for seats, versions and academic eligibility. Explicit review waits for pending writes. A connection failure pauses delegated editing until a fresh grant check succeeds. Terminal denial clears the protected editor.

## Read paths and deployment

- Workload reads overlap independent roster and academic query groups outside transactions. Grant documents are projected to fields used in the calculation. Transaction reads retain ordered execution.
- The schedule editor requests targeted options and loads groups when needed. The existing full options contract remains available. The grant access probe returns an empty success response and enforces the same scoped authorization as schedule reads.
- Insights loads the Excel module on export. CSV and measured operational reporting remain independent of illustrative calculator estimates.
- MongoDB must support multi-document replica-set transactions. Provision and verify the unique active-grant indexes before release. Approval fails closed if the prerequisites are absent. No live index was created in this batch.
- The REQ-14 duplicate advisor assignment contract returns HTTP 409. The existing Postman expectation of 200 needs the collection owner's approval before correction. Verify a repeat request adds no duplicate alert.
- Development demo autofill intentionally retains the local credential exposure described in the release review. Coordinate credential rotation with the affected owners. No credential or environment change was made by this batch.
