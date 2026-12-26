import * as fs from "node:fs/promises";
import { z } from "zod";
import {
  AnalysisSource,
  AnalysisSourceInput,
  ChangeRecord,
  changeRecordSchema,
  DevDiffError,
  OperationContext,
} from "@eldrex/core";

const recordsSchema = z.array(changeRecordSchema);

export class JsonSource implements AnalysisSource {
  readonly name = "json";

  async read(
    input: AnalysisSourceInput,
    _context: OperationContext,
  ): Promise<ChangeRecord[]> {
    if (typeof input.request !== "string") {
      throw new DevDiffError({
        code: "invalid_input",
        message: "The JSON source requires a file path.",
        fix: "Pass --input <file>.",
      });
    }

    let contents: string;
    try {
      contents = await fs.readFile(input.request, "utf8");
    } catch (error) {
      throw new DevDiffError({
        code: "operation_failed",
        message: `Could not read ${input.request}.`,
        retryable: true,
        fix: "Check the file path and permissions.",
        cause: error,
      });
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(contents);
    } catch (error) {
      throw new DevDiffError({
        code: "invalid_input",
        message: `The input file is not valid JSON: ${input.request}`,
        fix: "Correct the JSON and try again.",
        cause: error,
      });
    }

    const validation = recordsSchema.safeParse(parsed);
    if (!validation.success) {
      throw new DevDiffError({
        code: "invalid_input",
        message: "The input file does not contain valid change records.",
        fix: "Check the change record schema.",
        details: validation.error.flatten(),
      });
    }

    return validation.data;
  }
}
