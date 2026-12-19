/**
 * Centralized API Client for Spring Boot HTTP Basic Backend.
 *
 * Security note on HTTP Basic in browsers:
 * - Credentials are NEVER stored in localStorage.
 * - The encoded Basic token is held in memory and mirrored in sessionStorage
 *   only for the lifetime of the active browser tab so page reloads remain signed in.
 * - In production, HTTP Basic must be served strictly over HTTPS and preferably
 *   upgraded to an HttpOnly session cookie or short-lived token flow.
 */

const RAW_API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
export const API_BASE_URL = RAW_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:8080' : '');
const SESSION_KEY = 'rms_session_auth';

let inMemoryAuthHeader = null;
let unauthorizedHandler = null;

export function encodeBasicAuth(email, password) {
  const bytes = new TextEncoder().encode(`${email}:${password}`);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return `Basic ${btoa(binary)}`;
}

export function setAuthHeader(header) {
  inMemoryAuthHeader = header;
  if (header) {
    sessionStorage.setItem(SESSION_KEY, header);
  } else {
    sessionStorage.removeItem(SESSION_KEY);
  }
}

export function getAuthHeader() {
  if (inMemoryAuthHeader) return inMemoryAuthHeader;
  const stored = sessionStorage.getItem(SESSION_KEY);
  if (stored) {
    inMemoryAuthHeader = stored;
    return stored;
  }
  return null;
}

export function clearAuthHeader() {
  inMemoryAuthHeader = null;
  sessionStorage.removeItem(SESSION_KEY);
}

export function registerUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function parseBody(response) {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

function buildErrorMessage(status, data) {
  if (data && Array.isArray(data.details) && data.details.length > 0) {
    return data.details.map((d) => `${d.field}: ${d.message}`).join('; ');
  }
  if (data?.error) return data.error;
  if (data?.message) return data.message;

  switch (status) {
    case 400:
      return 'Invalid request data. Please check your inputs.';
    case 401:
      return 'Invalid credentials or session expired.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested record was not found.';
    case 409:
      return 'This action conflicts with existing data.';
    default:
      return 'Server error occurred. Please try again.';
  }
}

export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body = undefined,
    authHeader = undefined,
    skipAuth = false,
    skipUnauthorizedCallback = false
  } = options;

  const headers = {
    Accept: 'application/json'
  };

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  if (!skipAuth) {
    const header = authHeader || getAuthHeader();
    if (header) {
      headers.Authorization = header;
    }
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? (isFormData ? body : JSON.stringify(body)) : undefined
    });
  } catch {
    throw new ApiError(0, 'Unable to reach the backend server. Please check your connection and try again.');
  }

  const data = await parseBody(response);

  if (!response.ok) {
    if (response.status === 401 && !skipUnauthorizedCallback && unauthorizedHandler) {
      unauthorizedHandler();
    }
    throw new ApiError(
      response.status,
      buildErrorMessage(response.status, data),
      data?.details || null
    );
  }

  return data;
}

export async function apiFetchBlob(path) {
  const headers = {};
  const header = getAuthHeader();
  if (header) headers.Authorization = header;

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { method: 'GET', headers });
  } catch {
    throw new ApiError(0, 'Unable to reach the backend server. Please check your connection and try again.');
  }

  if (!response.ok) {
    const data = await parseBody(response);
    if (response.status === 401 && unauthorizedHandler) unauthorizedHandler();
    throw new ApiError(response.status, buildErrorMessage(response.status, data));
  }

  return {
    blob: await response.blob(),
    contentType: response.headers.get('Content-Type') || 'application/octet-stream'
  };
}
