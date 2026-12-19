import { apiRequest } from './api';

export function getActivities(type = 'ALL') {
  const query = type && type !== 'ALL' ? `?type=${encodeURIComponent(type)}` : '';
  return apiRequest(`/api/activities${query}`);
}
