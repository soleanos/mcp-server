/**
 * Shared validation utilities for services
 */

export const ValidationUtils = {
  /**
   * Validates and normalizes a URL
   * @param url - URL to validate
   * @param serviceName - Name of the service for error messages
   * @returns Normalized base URL including any configured path prefix
   * @throws Error if URL is invalid
   */
  validateUrl(url: string, serviceName: string): string {
    try {
      const parsed = new URL(url);
      const normalizedPath = parsed.pathname === "/"
        ? ""
        : parsed.pathname.replace(/\/$/, "");
      return `${parsed.origin}${normalizedPath}`;
    } catch {
      throw new Error(`Invalid ${serviceName} URL: ${url}`);
    }
  },

  /**
   * Validates that a token is present and not empty
   * @param token - Token to validate
   * @param serviceName - Name of the service for error messages
   * @throws Error if token is missing or empty
   */
  validateToken(token: string | undefined, serviceName: string): void {
    if (!token?.trim()) {
      throw new Error(`${serviceName} authentication token is required`);
    }
  },

  /**
   * Validates that a string value is non-empty
   * @param value - Value to validate
   * @param fieldName - Name of the field for error messages
   * @throws Error if value is empty
   */
  validateNonEmpty(value: string, fieldName: string): void {
    if (!value.trim()) {
      throw new Error(`${fieldName} is required and cannot be empty`);
    }
  },

  /**
   * Validates a positive integer
   * @param value - Value to validate
   * @param fieldName - Name of the field for error messages
   * @throws Error if value is not a positive integer
   */
  validatePositiveInteger(value: number, fieldName: string): void {
    if (!Number.isInteger(value) || value < 1) {
      throw new Error(`${fieldName} must be a positive integer`);
    }
  },
} as const;
