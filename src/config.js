// Central API configuration for local development and deployed environments.
// Set VITE_API_BASE_URL in GitHub repository variables to the deployed API URL ending in /api.
const configuredApiUrl = import.meta.env.VITE_API_BASE_URL?.trim()

export const API_BASE_URL = (
    configuredApiUrl || 'http://127.0.0.1:8000/api'
).replace(/\/+$/, '')

export const BACKEND_URL = API_BASE_URL.replace(/\/api$/, '')
