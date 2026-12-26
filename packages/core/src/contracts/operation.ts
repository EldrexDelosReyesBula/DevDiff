import { z } from "zod";

export const operationContextSchema = z.object({
  projectRoot: z.string().min(1),
  requestId: z.string().min(1),
  signal: z.any().optional(),
});

export type OperationContext = z.infer<typeof operationContextSchema>;

export interface OperationDefinition<TInput = unknown, TOutput = unknown> {
  name: string;
  inputSchema: z.ZodType<TInput, z.ZodTypeDef, any>;
  outputSchema: z.ZodType<TOutput>;
  handler: (
    input: TInput,
    context: OperationContext,
  ) => TOutput | Promise<TOutput>;
}

export type OperationResult<T> =
  | {
      ok: true;
      value: T;
      warnings: string[];
      diagnostics: string[];
    }
  | {
      ok: false;
      error: {
        code: string;
        message: string;
        retryable: boolean;
        fix?: string;
        details?: unknown;
      };
    };
