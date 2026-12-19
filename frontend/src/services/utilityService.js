import { apiRequest } from './api';

export function getChargeTypes() {
  return apiRequest('/api/utilities/charge-types');
}

export function createChargeType(payload) {
  return apiRequest('/api/utilities/charge-types', {
    method: 'POST',
    body: payload
  });
}

export function getRoomChargeConfigs(roomId = null) {
  const q = roomId ? `?roomId=${roomId}` : '';
  return apiRequest(`/api/utilities/configs${q}`);
}

export function saveRoomChargeConfig(payload) {
  return apiRequest('/api/utilities/configs', {
    method: 'POST',
    body: payload
  });
}

export function applyBulkFixedCharge(payload) {
  return apiRequest('/api/utilities/configs/bulk', {
    method: 'POST',
    body: payload
  });
}

export function getMeterReadings(filters = {}) {
  const params = new URLSearchParams();
  if (filters.roomId) params.set('roomId', filters.roomId);
  if (filters.month) params.set('month', filters.month);
  const qs = params.toString();
  return apiRequest(`/api/utilities/meter-readings${qs ? `?${qs}` : ''}`);
}

export function recordMeterReading(payload) {
  return apiRequest('/api/utilities/meter-readings', {
    method: 'POST',
    body: payload
  });
}
