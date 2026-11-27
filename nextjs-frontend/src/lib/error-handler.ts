import type { ErrorResponse } from "@/api/openapi-client";
import type { AxiosError } from "axios";

/**
 * Centrally handle API errors and extract the message provided by the backend.
 */
export function getErrorMessage(error: unknown): string {
  if (!error) return "An unexpected error occurred";

  // Handle Axios errors (most SDK calls)
  const axiosError = error as AxiosError<ErrorResponse | string | Record<string, unknown>>;

  const responseData = axiosError.response?.data;
  if (responseData) {
    if (typeof responseData === "string" && responseData.trim()) {
      return responseData;
    }

    if (typeof responseData === "object") {
      const data = responseData as Record<string, unknown>;

      // Standard ErrorResponse structure
      if (typeof data.message === "string" && data.message.trim()) {
        return data.message;
      }

      // FastAPI/default detail shapes
      if (typeof data.detail === "string" && data.detail.trim()) {
        return data.detail;
      }

      if (Array.isArray(data.detail) && data.detail.length > 0) {
        const first = data.detail[0] as Record<string, unknown> | string;
        if (typeof first === "string") return first;
        if (first && typeof first === "object" && typeof first.msg === "string") {
          return first.msg;
        }
      }
    }
  }

  // Handle cases where the server is down or returns non-JSON
  if (axiosError.isAxiosError) {
    if (axiosError.response?.status === 413) {
      return `File too large. The maximum upload size is ${Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_SIZE_MB) || 100}MB.`;
    }
    if (axiosError.response?.status === 409) {
      return "This record already exists. Please use a different value.";
    }
    if (axiosError.code === "ERR_NETWORK") {
      return "Unable to connect to the server. Please check your internet connection.";
    }
    if (axiosError.response?.status === 500) {
      return "A server error occurred. Our team has been notified.";
    }
  }

  // Fallback to standard Error object
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return String(error);
}

/**
 * Handle validation errors specifically (422)
 */
export function getValidationErrors(
  error: unknown
): Record<string, string[]> | null {
  const axiosError = error as AxiosError<ErrorResponse>;
  if (axiosError.response?.status === 422 && axiosError.response.data?.errors) {
    return axiosError.response.data.errors as Record<string, string[]>;
  }
  return null;
}
