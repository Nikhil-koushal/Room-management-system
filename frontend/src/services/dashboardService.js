import { apiRequest } from './api';

export function getDashboardSummary(warningDays = null) {
  const qs = warningDays ? `?warningDays=${encodeURIComponent(warningDays)}` : '';
  return apiRequest(`/api/dashboard/summary${qs}`);
}

export function getDashboardRooms(warningDays = null) {
  const qs = warningDays ? `?warningDays=${encodeURIComponent(warningDays)}` : '';
  return apiRequest(`/api/dashboard/rooms${qs}`);
}

export function getDashboardTenants(warningDays = null) {
  const qs = warningDays ? `?warningDays=${encodeURIComponent(warningDays)}` : '';
  return apiRequest(`/api/dashboard/tenants${qs}`);
}
