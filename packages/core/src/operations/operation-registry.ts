import { z } from "zod";
import {
  OperationContext,
  OperationDefinition,
  OperationResult,
} from "../contracts/operation";
import { DevDiffError, toDevDiffError } from "../errors/devdiff-error";

interface StoredOperationDefinition {
  name: string;
  inputSchema: z.ZodTypeAny;
  outputSchema: z.ZodTypeAny;
  handler: (
    input: unknown,
    context: OperationContext,
  ) => unknown | Promise<unknown>;
}

export class OperationRegistry {
  private definitions = new Map<string, StoredOperationDefinition>();

  register<TInput, TOutput>(
    definition: OperationDefinition<TInput, TOutput>,
  ): void {
    if (this.definitions.has(definition.name)) {
      throw new DevDiffError({
        code: "operation_failed",
        message: `Operation already registered: ${definition.name}`,
      });
    }

    this.definitions.set(definition.name, {
      name: definition.name,
      inputSchema: definition.inputSchema,
      outputSchema: definition.outputSchema,
      handler: (input, context) => definition.handler(input as TInput, context),
    });
  }

  async execute<TOutput>(
    name: string,
    input: unknown,
    context: OperationContext,
  ): Promise<OperationResult<TOutput>> {
    const definition = this.definitions.get(name);
    if (!definition) {
      return {
        ok: false,
        error: {
          code: "operation_not_found",
          message: `Operation not found: ${name}`,
          retryable: false,
          fix: "Register the operation before executing it.",
        },
      };
    }

    try {
      const parsedInput = definition.inputSchema.parse(input);
      const output = await definition.handler(parsedInput, context);
      const parsedOutput = definition.outputSchema.parse(output);

      return {
        ok: true,
        value: parsedOutput as TOutput,
        warnings: [],
        diagnostics: [],
      };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return {
          ok: false,
          error: {
            code: "invalid_input",
            message: "The operation input is invalid.",
            retryable: false,
            fix: "Correct the input and try again.",
            details: error.flatten(),
          },
        };
      }

      const normalized = toDevDiffError(error);
      return {
        ok: false,
        error: normalized.toJSON(),
      };
    }
  }
}
