import { apiFetchBlob, apiRequest } from './api';

export function getTenants() {
  return apiRequest('/api/tenants');
}

export function getTenant(id) {
  return apiRequest(`/api/tenants/${id}`);
}

export function getTenantProfile(id) {
  return apiRequest(`/api/tenants/${id}/profile`);
}

export function createTenant(payload) {
  return apiRequest('/api/tenants', {
    method: 'POST',
    body: payload
  });
}

export function updateTenant(id, payload) {
  return apiRequest(`/api/tenants/${id}`, {
    method: 'PUT',
    body: payload
  });
}

export function deleteTenant(id) {
  return apiRequest(`/api/tenants/${id}`, {
    method: 'DELETE'
  });
}

export function revealTenantAadhaar(id) {
  return apiRequest(`/api/tenants/${id}/aadhaar`);
}

export function uploadTenantAadhaarDocument(id, file) {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest(`/api/tenants/${id}/aadhaar-document`, {
    method: 'POST',
    body: formData
  });
}

export function fetchTenantAadhaarDocument(id) {
  return apiFetchBlob(`/api/tenants/${id}/aadhaar-document`);
}

export function getTenantHistory(id) {
  return apiRequest(`/api/tenants/${id}/history`);
}

export function getTenantPayments(id) {
  return apiRequest(`/api/tenants/${id}/payments`);
}

export function addTenantCharge(tenantId, payload) {
  return apiRequest(`/api/tenants/${tenantId}/charges`, {
    method: 'POST',
    body: payload
  });
}

export function getTenancies(status = null) {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiRequest(`/api/tenancies${query}`);
}

export function assignRoomToTenant(payload) {
  return apiRequest('/api/tenancies', {
    method: 'POST',
    body: payload
  });
}

export function vacateTenancy(tenancyId, payload = {}) {
  return apiRequest(`/api/tenancies/${tenancyId}/vacate`, {
    method: 'POST',
    body: payload
  });
}

export function renewTenancy(tenancyId, payload = {}) {
  return apiRequest(`/api/tenancies/${tenancyId}/renew`, {
    method: 'POST',
    body: payload
  });
}
