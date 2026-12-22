/** Backend base URL from VITE_AILA_API_BASE_URL (undefined when not configured). */
export const API_BASE: string | undefined = (import.meta as any).env?.VITE_AILA_API_BASE_URL?.trim();
