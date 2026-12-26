import { z } from "zod";

export const DEVDIFF_ERROR_CODES = [
  "invalid_input",
  "operation_not_found",
  "operation_failed",
  "plugin_denied",
  "plugin_failed",
  "state_invalid",
  "state_conflict",
  "internal",
] as const;

export const devdiffErrorCodeSchema = z.enum(DEVDIFF_ERROR_CODES);

export type DevDiffErrorCode = z.infer<typeof devdiffErrorCodeSchema>;

export interface DevDiffErrorOptions {
  code: DevDiffErrorCode;
  message: string;
  retryable?: boolean;
  fix?: string;
  details?: unknown;
  cause?: unknown;
}

export class DevDiffError extends Error {
  readonly code: DevDiffErrorCode;
  readonly retryable: boolean;
  readonly fix?: string;
  readonly details?: unknown;

  constructor(options: DevDiffErrorOptions) {
    super(options.message, { cause: options.cause });
    this.name = "DevDiffError";
    this.code = options.code;
    this.retryable = options.retryable ?? false;
    this.fix = options.fix;
    this.details = options.details;
  }

  toJSON(): {
    code: DevDiffErrorCode;
    message: string;
    retryable: boolean;
    fix?: string;
    details?: unknown;
  } {
    return {
      code: this.code,
      message: this.message,
      retryable: this.retryable,
      fix: this.fix,
      details: this.details,
    };
  }
}

export function toDevDiffError(error: unknown): DevDiffError {
  if (error instanceof DevDiffError) {
    return error;
  }

  if (error instanceof Error) {
    return new DevDiffError({
      code: "internal",
      message: error.message,
      cause: error,
    });
  }

  return new DevDiffError({
    code: "internal",
    message: "An unknown error occurred.",
    details: error,
  });
}
