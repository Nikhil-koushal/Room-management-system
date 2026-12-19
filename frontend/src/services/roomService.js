import { apiRequest } from './api';

export function getRooms() {
  return apiRequest('/api/rooms');
}

export function createRoom(payload, copyLatest = true) {
  return apiRequest(`/api/rooms?copyLatest=${copyLatest ? 'true' : 'false'}`, {
    method: 'POST',
    body: payload
  });
}

export function updateRoom(roomId, payload) {
  return apiRequest(`/api/rooms/${roomId}`, {
    method: 'PUT',
    body: payload
  });
}

export function deleteRoom(roomId) {
  return apiRequest(`/api/rooms/${roomId}`, {
    method: 'DELETE'
  });
}

export function getRoomCharges(roomId) {
  return apiRequest(`/api/rooms/${roomId}/charges`);
}

export function saveRoomCharges(roomId, charges) {
  return apiRequest(`/api/rooms/${roomId}/charges`, {
    method: 'POST',
    body: charges
  });
}
