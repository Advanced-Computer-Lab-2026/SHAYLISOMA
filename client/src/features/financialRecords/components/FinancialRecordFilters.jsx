import TextField from '@mui/material/TextField';
import FilterBar from '../../../components/common/FilterBar';
import { labelFor } from '../../../constants/labels';
import { pillFieldSx } from '../../../theme/fieldProps';
import { FINANCIAL_RECORD_STATUSES, FINANCIAL_SETTLEMENT_OPTIONS } from '../staffQuery';

const settlementField = {
  name: 'settlementOption',
  label: 'Settlement option',
  options: FINANCIAL_SETTLEMENT_OPTIONS.map((value) => ({ value, label: labelFor(value) })),
};
const statusField = {
  name: 'status',
  label: 'Status',
  minWidth: 130,
  options: FINANCIAL_RECORD_STATUSES.map((value) => ({ value, label: labelFor(value) })),
};

// REQ-99, REQ-100: shared search debounce/clear behavior; native dates use MUI 9 slotProps.
// `part` splits the bar for the approved layout (docs/approved-designs/FinancialRecords):
// 'header' = search and dates (page header), 'bar' = the status filter (table's tab bar; the
// settlement option is the tab row). Without `part` every criterion shows in one bar.
export default function FinancialRecordFilters({ values, onChange, resultCount, error, part }) {
  const dates = part !== 'bar';
  const fields =
    part === 'header' ? [] : part === 'bar' ? [statusField] : [settlementField, statusField];
  return (
    <FilterBar
      values={values}
      onChange={onChange}
      filters={fields}
      showSearch={part !== 'bar'}
      searchPlaceholder="Student ID, request ID, transaction or deferred-charge reference"
      resultCount={part ? undefined : resultCount}
      resultLabel="financial records"
      actionFilterNames={dates ? ['fromDate', 'toDate'] : []}
      actions={
        dates && (
          <>
            <TextField
              label="From date (Cairo)"
              type="date"
              size="small"
              value={values.fromDate}
              onChange={(event) => onChange({ ...values, fromDate: event.target.value })}
              error={Boolean(error?.fieldErrors?.fromDate)}
              helperText={error?.fieldErrors?.fromDate}
              slotProps={{ inputLabel: { shrink: true } }}
              sx={{ ...pillFieldSx, minWidth: 160 }}
            />
            <TextField
              label="To date (Cairo)"
              type="date"
              size="small"
              value={values.toDate}
              onChange={(event) => onChange({ ...values, toDate: event.target.value })}
              error={Boolean(error?.fieldErrors?.toDate)}
              helperText={error?.fieldErrors?.toDate}
              slotProps={{ inputLabel: { shrink: true } }}
              sx={{ ...pillFieldSx, minWidth: 160 }}
            />
          </>
        )
      }
    />
  );
}
