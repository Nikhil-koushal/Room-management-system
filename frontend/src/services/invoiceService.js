import { apiRequest } from './api';

export function getInvoices(filters = {}) {
  const params = new URLSearchParams();
  if (filters.month) params.set('month', filters.month);
  if (filters.year) params.set('year', filters.year);
  if (filters.status && filters.status !== 'ALL') params.set('status', filters.status);
  if (filters.tenantId) params.set('tenantId', filters.tenantId);
  if (filters.roomId) params.set('roomId', filters.roomId);
  const qs = params.toString();
  return apiRequest(`/api/invoices${qs ? `?${qs}` : ''}`);
}

export function getInvoice(invoiceId) {
  return apiRequest(`/api/invoices/${invoiceId}`);
}

export function generateInvoices(payload) {
  return apiRequest('/api/invoices/generate', {
    method: 'POST',
    body: payload
  });
}
