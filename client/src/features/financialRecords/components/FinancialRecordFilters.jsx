import TextField from '@mui/material/TextField';
import FilterBar from '../../../components/common/FilterBar';
import { labelFor } from '../../../constants/labels';
import { pillFieldSx } from '../../../theme/fieldProps';
import { FINANCIAL_RECORD_STATUSES, FINANCIAL_SETTLEMENT_OPTIONS } from '../staffQuery';
const fields = [
  {
    name: 'settlementOption',
    label: 'Settlement option',
    options: FINANCIAL_SETTLEMENT_OPTIONS.map((value) => ({ value, label: labelFor(value) })),
  },
  {
    name: 'status',
    label: 'Status',
    options: FINANCIAL_RECORD_STATUSES.map((value) => ({ value, label: labelFor(value) })),
  },
];
// REQ-99, REQ-100: shared search debounce/clear behavior; native dates use MUI 9 slotProps.
export default function FinancialRecordFilters({ values, onChange, resultCount, error }) {
  return (
    <FilterBar
      values={values}
      onChange={onChange}
      filters={fields}
      searchPlaceholder="Student ID, request ID, transaction or deferred-charge reference"
      resultCount={resultCount}
      resultLabel="financial records"
      actionFilterNames={['fromDate', 'toDate']}
      actions={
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
            sx={{ ...pillFieldSx, minWidth: 170 }}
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
            sx={{ ...pillFieldSx, minWidth: 170 }}
          />
        </>
      }
    />
  );
}
