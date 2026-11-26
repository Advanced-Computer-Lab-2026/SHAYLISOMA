import FilterBar from '../../../components/common/FilterBar';
import { labelFor } from '../../../constants/labels';
import { FINANCIAL_RECORD_STATUSES } from '../staffQuery';

// REQ-99, REQ-100: settlement stays visible in its workflow tabs. Dates retain Cairo semantics.
export default function FinancialRecordFilters({ values, onChange, error }) {
  return (
    <FilterBar
      sx={{ mx: 2.25, mt: 1.5, mb: 0 }}
      values={values}
      onChange={onChange}
      searchPlaceholder="Student ID, request ID, transaction or deferred-charge reference"
      fieldErrors={error?.fieldErrors}
      filters={[
        {
          name: 'status',
          label: 'Status',
          options: FINANCIAL_RECORD_STATUSES.map((value) => ({ value, label: labelFor(value) })),
        },
        {
          type: 'dateRange',
          label: 'Date (Cairo)',
          from: 'fromDate',
          to: 'toDate',
          fromLabel: 'From date (Cairo)',
          toLabel: 'To date (Cairo)',
        },
      ]}
    />
  );
}
