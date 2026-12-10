import { scanDelegationLifecycle } from './advisorDelegationLifecycle.service.js';
import { queueAdvisingAlerts } from './advisingAlerts.service.js';
import { scanDoubleSwitches } from './doubleSwitch.service.js';
import { drainNotificationDeliveries } from './notificationDelivery.service.js';
import { scanReliefRequests } from './workloadRelief.service.js';

// REQ-118/121: no scheduler dependency; database leases/receipts survive process restarts.
export function startAlertWorker() {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const [doubleSwitchScan, ...scans] = await Promise.allSettled([
        scanDoubleSwitches(),
        queueAdvisingAlerts(),
        scanDelegationLifecycle(),
        scanReliefRequests(),
      ]);
      if (doubleSwitchScan.status === 'rejected') {
        console.error('Double Switch scan could not complete; it will retry in one minute');
      }
      await drainNotificationDeliveries();
      if (scans.some((scan) => scan.status === 'rejected')) throw new Error('Alert scan failed');
    } catch {
      console.error('Calendar/alert worker could not complete a scan; it will retry in one minute');
    } finally {
      running = false;
    }
  };
  void tick();
  const timer = setInterval(tick, 60_000);
  timer.unref();
  return () => clearInterval(timer);
}
