import { apiRequest } from './api';

export function getReport(filters = {}) {
  const params = new URLSearchParams();
  if (filters.type) params.set('type', filters.type);
  if (filters.month) params.set('month', filters.month);
  if (filters.year) params.set('year', filters.year);
  if (filters.fromDate) params.set('fromDate', filters.fromDate);
  if (filters.toDate) params.set('toDate', filters.toDate);
  return apiRequest(`/api/reports?${params.toString()}`);
}
