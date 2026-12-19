import { apiRequest } from './api';

export function getPayments(filters = {}) {
  const params = new URLSearchParams();
  if (filters.tenantId) params.set('tenantId', filters.tenantId);
  if (filters.roomId) params.set('roomId', filters.roomId);
  if (filters.method && filters.method !== 'ALL') params.set('method', filters.method);
  if (filters.fromDate) params.set('fromDate', filters.fromDate);
  if (filters.toDate) params.set('toDate', filters.toDate);
  const qs = params.toString();
  return apiRequest(`/api/payments${qs ? `?${qs}` : ''}`);
}

export function recordPayment(payload) {
  return apiRequest('/api/payments', {
    method: 'POST',
    body: payload
  });
}

export function recordRentPayment(payload) {
  return apiRequest('/api/payments/rent', {
    method: 'POST',
    body: payload
  });
}

export function recordAdditionalPayment(payload) {
  return apiRequest('/api/payments/additional', {
    method: 'POST',
    body: payload
  });
}

export function recordSingleItemPayment(payload) {
  return apiRequest('/api/payments/item', {
    method: 'POST',
    body: payload
  });
}

export function recordBulkPayment(payload) {
  return apiRequest('/api/payments/bulk', {
    method: 'POST',
    body: payload
  });
}
