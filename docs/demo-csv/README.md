# CSV import demo files

In the app: log in as Administrator, open Course catalogue > Import CSV > Choose CSV,
select a file from this folder, then click Import CSV.

These files use DEMO 981 and DEMO 982. Check the catalogue first: if either already exists,
use two different valid codes consistently across all files, including prerequisites.
Successful imports write to your configured database. Invalid files should change nothing.

| Order | File | Expected result |
|---|---|---|
| 1 | 01-create.csv | 1 created, 0 updated. DEMO 981 is named CSV Demo Original. |
| 2 | 02-update.csv | 0 created, 1 updated. Same course is now CSV Demo Renamed. |
| 3 | 03-invalid-batch.csv | Rejected: row 3 has negative creditHours. DEMO 981 must still be CSV Demo Renamed; DEMO 982 must not exist. |
| 4 | 04-corrected-batch.csv | 1 created, 1 updated. DEMO 981 becomes CSV Demo Atomic Update; DEMO 982 is created with prerequisite DEMO 981. |
| 5 | 05-missing-column.csv | Rejected: creditHours column is missing. No changes. |
| 6 | 06-duplicate-codes.csv | Rejected: DEMO 981 and demo981 normalize to the same code. No changes. |
| 7 | 07-empty.csv | Rejected: header and course rows are missing. No changes. |

After successful imports, reload the catalogue/details page to check persistence.
After rejected imports, reload and verify neither course changed.

A rerun of file 01 updates DEMO 981 if it already exists, so it will not report a new creation.
List cells use semicolons: CS;DMET and WINTER;SPRING.
To remove these demo courses afterwards, delete DEMO 982 first, then DEMO 981,
because DEMO 982 references DEMO 981 as a prerequisite.
