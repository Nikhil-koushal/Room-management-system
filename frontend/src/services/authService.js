import { apiRequest, encodeBasicAuth } from './api';

export async function registerOwner(payload) {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: payload,
    skipAuth: true,
    skipUnauthorizedCallback: true
  });
}

export async function loginWithCredentials(email, password) {
  const normalizedEmail = email.trim().toLowerCase();
  const header = encodeBasicAuth(normalizedEmail, password);
  const profile = await apiRequest('/api/auth/me', {
    method: 'GET',
    authHeader: header,
    skipUnauthorizedCallback: true
  });
  return { header, profile };
}

export async function fetchCurrentOwner() {
  return apiRequest('/api/auth/me', {
    method: 'GET'
  });
}

export async function updateOwnerSettings(payload) {
  return apiRequest('/api/auth/settings', {
    method: 'PUT',
    body: payload
  });
}
