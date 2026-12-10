import { useEffect, useId, useRef, useSyncExternalStore } from 'react';
import { IconButton, Tooltip } from '@mui/material';
import InfoOutlined from '@mui/icons-material/InfoOutlined';

const metricGuidance = {
  'Overloaded Advisors':
    'Count advisors whose workload exceeds effective capacity. An advisor with 24 points and capacity of 20 contributes one.',
  'Available Capacity':
    'Add the unused capacity of eligible advisors. Advisors with 4 and 6 free points contribute 10 points.',
  'Pending Academic Cases':
    'Count cases that require advisor action now. Two actionable drafts and a slot change count as three cases.',
  'Active Delegations':
    'Count current grants whose coverage has started and has yet to close or expire. Two ongoing grants count as two.',
  'Workload Redistributed':
    'Add the recorded weights of approved grants. A six-point draft and a two-point slot change total eight points. Weights represent academic responsibility rather than working hours.',
  'Delegated Work Completed':
    'Add the recorded weights of grants that successfully completed in the period. A submitted six-point draft contributes six points. Missing weights are reported separately.',
  'Delegation Completion Rate':
    'Completed approvals divided by approvals with known status at cutoff, multiplied by 100. If 3 of 4 are completed, the rate is 75%. Active grants are still in progress.',
  'Average Completion Time':
    'Add elapsed approval-to-completion time and divide by completions with valid timestamps. A 20-minute and a 40-minute completion average 30 minutes.',
  Utilization:
    'Workload points divided by effective capacity, multiplied by 100. For example, 18 divided by 20 is 90%. Zero capacity and ineligible advisors have no utilization rate.',
  'Workload reduction':
    'Subtract workload after approval from workload before approval, divide by before, then multiply by 100. A change from 30 to 18 points is a 40% reduction.',
  'Coverage effectiveness':
    'Follows requests from permission through academic completion and recorded resolution. If 2 of 3 requests have linked completed work, the completed stage shows 2 of 3. Unlinked work is excluded.',
  'Delegation outcomes':
    'Groups approvals by their recorded status at the reporting cutoff. If 3 of 4 approvals completed, the completed slice is 75%.',
  'Workforce activity trends':
    'Counts approved and completed delegations on their recorded Cairo dates. If two grants were approved and one completed on Monday, the two series show 2 and 1.',
  'Assigned students':
    'Counts current permanent advising assignments. Temporary coverage does not transfer those assignments. Five assigned students remain five after delegating a case.',
  'Actionable cases':
    'Counts individual cases awaiting advisor work. A draft and a slot-change request count as two cases, even if they belong to one student.',
  'Current points':
    'Weighted academic responsibility, rather than working hours. A six-point graduation draft and a two-point slot change add up to eight points.',
  'Effective capacity':
    'Workload points an advisor can accept under current availability and leave rules. A capacity of 20 can become zero during leave.',
  Incoming:
    'Grants approved during the period with this advisor as recipient. Two approved transfers to this advisor count as two.',
  Outgoing:
    'Grants approved during the period with this advisor as original owner. Two transfers out count as two.',
  Completed:
    'Delegations successfully completed by this receiving advisor during the period. One submitted delegated draft contributes one completion.',
  'Estimated period hours saved':
    'Multiply recorded cases by minutes saved per case and divide by 60. At 8 minutes saved for 30 cases, the estimate is 4 hours.',
  'Estimated period time value':
    'Multiply period hours saved by the staff hourly cost. Four hours at EGP 200 per hour is EGP 800 of estimated staff time value.',
  'Estimated monthly hours saved':
    'Annual estimated hours divided by 12. For example, 120 annual hours are 10 monthly hours.',
  'Estimated annual hours saved':
    'Annualized case volume multiplied by minutes saved per case, divided by 60. For example, 900 cases at 8 minutes save 120 hours.',
  'Coordination time reduction':
    'Subtract assisted minutes from manual minutes, divide by manual minutes, and multiply by 100. From 10 minutes to 2 minutes is an 80% reduction.',
  'Estimated annual staff time value':
    'Annual estimated hours saved multiplied by staff hourly cost. For example, 120 hours at EGP 200 yields EGP 24,000 of estimated time value.',
  'Estimated annual net benefit':
    'Annual estimated staff time value minus annual costs. EGP 40,000 of time value less EGP 30,000 in costs gives EGP 10,000.',
  'Estimated ROI':
    'Annual net benefit divided by annual costs, multiplied by 100. EGP 10,000 divided by EGP 40,000 is 25%. Zero annual costs make ROI undefined.',
  'Estimated cost recovery':
    'Annual costs divided by annual estimated staff time value, multiplied by 12. EGP 30,000 divided by EGP 60,000 gives six months. Shown only when costs are covered within one year.',
  'Minimum Monthly Cases to Cover Annual Costs':
    'Divide annual costs by 12 times the hours saved per case times the staff hourly cost, then round up. EGP 30,000 at 8 minutes saved and EGP 200 per hour requires 94 cases per month.',
};

// Share the open identifier so focus, pointer and touch cannot show competing tooltips.
let active = null;
const listeners = new Set();
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function setActive(value) {
  if (active === value) return;
  active = value;
  for (const listener of listeners) listener();
}
const getActive = () => active;

export default function MetricInfo({
  label,
  heading = label,
  description = metricGuidance[label],
}) {
  const id = useId();
  const icon = useRef(null);
  const open = useSyncExternalStore(subscribe, getActive, () => null) === id;

  useEffect(() => {
    if (!open) return undefined;
    function dismiss(event) {
      if (
        event.type === 'keydown' ? event.key === 'Escape' : !icon.current?.contains(event.target)
      ) {
        if (getActive() === id) setActive(null);
      }
    }
    document.addEventListener('keydown', dismiss);
    document.addEventListener('pointerdown', dismiss);
    return () => {
      document.removeEventListener('keydown', dismiss);
      document.removeEventListener('pointerdown', dismiss);
    };
  }, [id, open]);

  useEffect(
    () => () => {
      if (getActive() === id) setActive(null);
    },
    [id],
  );

  if (!description) return null;
  return (
    <Tooltip
      title={description}
      describeChild
      open={open}
      enterDelay={180}
      enterNextDelay={180}
      leaveDelay={100}
      disableTouchListener
      onOpen={() => setActive(id)}
      onClose={() => {
        if (getActive() === id) setActive(null);
      }}
      slotProps={{
        tooltip: { sx: { maxWidth: 280, px: 1.25, py: 0.75, fontSize: 12, lineHeight: 1.4 } },
      }}
    >
      <IconButton
        ref={icon}
        size="small"
        aria-label={'About ' + heading}
        onPointerUp={(event) => {
          if (event.pointerType === 'touch') setActive(getActive() === id ? null : id);
        }}
        onClick={(event) => event.stopPropagation()}
        sx={{ color: 'text.secondary', p: 0.5 }}
      >
        <InfoOutlined sx={{ fontSize: 16 }} />
      </IconButton>
    </Tooltip>
  );
}
