const illustrative = {
  manual: '10',
  assisted: '2',
  hourly: '200',
  license: '30000',
  operating: '0',
};

export function initialAssumptions() {
  return {
    mode: 'actual',
    actual: { ...illustrative },
    projected: { monthlyCases: '500', ...illustrative },
  };
}

export function changeAssumptions(state, action) {
  const mode = state.mode;
  if (action.type === 'switch') return { ...state, mode: action.mode };
  if (action.type === 'reset') return { ...state, [mode]: initialAssumptions()[mode] };
  return { ...state, [mode]: { ...state[mode], [action.field]: action.value } };
}

export function parseAssumptions(inputs) {
  return Object.fromEntries(
    Object.entries(inputs).map(([key, value]) => [
      key,
      !value.trim() && key !== 'operating' ? NaN : Number(value),
    ]),
  );
}

const nonnegative = (value) => Number.isFinite(value) && value >= 0;

export function breakEvenMonthlyCases(assumptions) {
  const { manual, assisted, hourly, license, operating } = assumptions;
  const annualCost = license + operating;
  if (![manual, assisted, hourly, license, operating, annualCost].every(nonnegative))
    return { value: null, note: 'Invalid or incomplete assumptions' };
  if (annualCost === 0) return { value: 0, note: 'No cost to recover' };
  if (manual <= assisted) return { value: null, note: 'No positive time savings' };
  if (hourly === 0) return { value: null, note: 'No staff time value at the entered hourly cost' };
  const value = Math.ceil(annualCost / (((manual - assisted) / 60) * hourly * 12));
  return Number.isSafeInteger(value) && value > 0
    ? { value, note: null }
    : { value: null, note: 'Outside the supported calculation range' };
}

export function costRecoveryReason(estimate, assumptions) {
  if (!estimate) return 'Invalid or incomplete assumptions';
  if (estimate.annualCost === 0) return 'No cost to recover';
  if (estimate.annualValue === null) return 'Insufficient reporting period';
  if (assumptions.manual <= assumptions.assisted || estimate.hours <= 0)
    return 'No positive time savings';
  return estimate.paybackMonths === null ? 'Not recovered within one year' : null;
}

function calculate(assumptions, cases, annualFactor) {
  const { manual, assisted, hourly, license, operating } = assumptions;
  if (![manual, assisted, hourly, license, operating, cases].every(nonnegative)) return null;
  const hours = (cases * (manual - assisted)) / 60;
  const value = hours * hourly;
  const annualHours = annualFactor === null ? null : hours * annualFactor;
  const annualValue = annualFactor === null ? null : value * annualFactor;
  const annualCost = license + operating;
  const net = annualValue === null ? null : annualValue - annualCost;
  if (
    ![hours, value, annualHours, annualValue, annualCost, net].every(
      (n) => n === null || Number.isFinite(n),
    )
  )
    return null;
  return {
    hours,
    value,
    annualHours,
    monthlyHours: annualHours === null ? null : annualHours / 12,
    reduction: cases && manual ? ((manual - assisted) * 100) / manual : null,
    annualValue,
    annualCost,
    net,
    roi: net === null || !annualCost ? null : (net * 100) / annualCost,
    paybackMonths:
      annualCost > 0 && annualValue >= annualCost ? (annualCost * 12) / annualValue : null,
  };
}

export function estimateBusinessValue(assumptions, cases, elapsedDays) {
  return calculate(
    assumptions,
    cases,
    Number.isFinite(elapsedDays) && elapsedDays >= 1 ? 365 / elapsedDays : null,
  );
}

export function projectBusinessValue(assumptions) {
  if (!Number.isSafeInteger(assumptions.monthlyCases)) return null;
  return calculate(assumptions, assumptions.monthlyCases, 12);
}
