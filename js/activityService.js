import { generateId, nowISO } from './utils.js';

export function createActivity(type, action, description) {
  return {
    id: generateId('act'),
    type,
    action,
    description,
    timestamp: nowISO(),
  };
}

export function logActivity(state, type, action, description) {
  state.activities.unshift(createActivity(type, action, description));
}
