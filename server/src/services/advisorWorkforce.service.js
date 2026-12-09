import { withAllocationFence } from './advisorAllocationFence.service.js';
import { ROLES } from '../constants/enums.js';
import { AdvisorWorkforceConfiguration } from '../models/AdvisorWorkforceConfiguration.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { loadAdvisorWorkload } from './advisorWorkload.service.js';
import { DEFAULT_CAPACITY, MAX_CAPACITY, workforceSummary } from './advisorWorkforcePolicy.js';

import { queueDelegatorNotice } from './delegatorNotifications.service.js';

async function authorize(viewer, target) {
  if (
    viewer.role !== ROLES.COORDINATOR &&
    !(viewer.role === ROLES.ADVISOR && String(viewer._id) === String(target))
  ) {
    throw new AppError(403, 'You can manage only your own workforce availability');
  }
  const advisor = await User.findOne({
    _id: target,
    role: ROLES.ADVISOR,
    isActive: true,
    'advisorProfile.isInAdvisingSystem': true,
  })
    .select('_id')
    .lean();
  if (!advisor) throw new AppError(404, 'Active advising-system advisor not found');
}

export async function getWorkforceConfiguration(viewer, target) {
  await authorize(viewer, target);
  const { advisors, configurations } = await loadAdvisorWorkload();
  const row = advisors.find((advisor) => advisor._id === String(target));
  if (!row?.canConfigure) throw new AppError(404, 'Active advising-system advisor not found');
  const configuration = configurations.get(row._id);
  return {
    ...row,
    defaultCapacity: DEFAULT_CAPACITY,
    maxCapacity: MAX_CAPACITY,
    revision: configuration?.revision ?? 0,
    leaves: configuration?.leaves ?? [],
    updatedBy: configuration?.updatedBy ?? null,
    updatedAt: configuration?.updatedAt ?? null,
  };
}

// EF-40, EF-41: optimistic concurrency prevents personal and Coordinator changes from overwriting each other.
export async function updateWorkforceConfiguration(viewer, target, { revision, ...settings }) {
  await authorize(viewer, target);
  if (viewer.role === ROLES.ADVISOR && ('capacity' in settings || 'specializations' in settings)) {
    throw new AppError(403, 'Only Coordinators can update official advisor settings');
  }
  let saved;
  try {
    saved = await withAllocationFence(async (session) => {
      const existing = await AdvisorWorkforceConfiguration.findById(target).session(session).lean();
      const updated = await AdvisorWorkforceConfiguration.findOneAndUpdate(
        { _id: target, revision },
        { $set: { ...settings, updatedBy: viewer._id }, $inc: { revision: 1 } },
        { upsert: revision === 0, returnDocument: 'after', runValidators: true, session },
      );
      if (updated && ('availability' in settings || 'leaves' in settings)) {
        const workload = await loadAdvisorWorkload(session);
        const row = workload.advisors.find((advisor) => advisor._id === String(target));
        const previous = row && workforceSummary(existing, row.weightedWorkload);
        if (
          row &&
          row.weightedWorkload > row.effectiveCapacity &&
          (previous.effectiveCapacity > row.effectiveCapacity ||
            (!previous.isOnLeave && row.isOnLeave))
        ) {
          await queueDelegatorNotice(
            {
              event: 'COVERAGE_NEEDED',
              resource: target + ':' + updated.revision,
              title: 'Advisor coverage needs review',
              message: 'An availability change left work above an advisor?s effective capacity.',
              coordinators: true,
            },
            session,
          );
        }
      }
      return updated;
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  if (!saved)
    throw new AppError(409, 'Configuration changed. Reopen it and apply your changes again.');
  return getWorkforceConfiguration(viewer, target);
}
