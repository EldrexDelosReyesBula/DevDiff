import { OperationContext, OperationDefinition } from "../contracts/operation";
import { CoreEventBus } from "../events/core-event";
import { OperationRegistry } from "./operation-registry";

export class DevDiffCore {
  constructor(
    private readonly registry = new OperationRegistry(),
    private readonly events = new CoreEventBus(),
  ) {}

  register<TInput, TOutput>(
    definition: OperationDefinition<TInput, TOutput>,
  ): void {
    this.registry.register(definition);
  }

  async execute<TOutput>(
    name: string,
    input: unknown,
    context: OperationContext,
  ) {
    const startedAt = new Date().toISOString();
    await this.events.publish({
      type: "core.operation.started",
      requestId: context.requestId,
      timestamp: startedAt,
      operation: name,
    });

    const result = await this.registry.execute<TOutput>(name, input, context);

    if (result.ok) {
      await this.events.publish({
        type: "core.operation.completed",
        requestId: context.requestId,
        timestamp: new Date().toISOString(),
        operation: name,
      });
    } else {
      await this.events.publish({
        type: "core.operation.failed",
        requestId: context.requestId,
        timestamp: new Date().toISOString(),
        operation: name,
        code: result.error.code,
      });
    }

    return result;
  }

  getEventBus(): CoreEventBus {
    return this.events;
  }
}
