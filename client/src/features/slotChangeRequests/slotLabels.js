import { labelFor } from '../../constants/labels';

/** "Tutorial 2" */
export const slotName = (slot) => (slot ? `${labelFor(slot.type)} ${slot.groupNumber}` : '—');
