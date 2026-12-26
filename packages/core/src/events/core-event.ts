import { z } from "zod";

const eventBaseSchema = z.object({
  requestId: z.string().min(1),
  timestamp: z.string().datetime(),
});

export const coreEventSchema = z.discriminatedUnion("type", [
  eventBaseSchema.extend({
    type: z.literal("core.operation.started"),
    operation: z.string().min(1),
  }),
  eventBaseSchema.extend({
    type: z.literal("core.operation.completed"),
    operation: z.string().min(1),
  }),
  eventBaseSchema.extend({
    type: z.literal("core.operation.failed"),
    operation: z.string().min(1),
    code: z.string().min(1),
  }),
  eventBaseSchema.extend({
    type: z.literal("change.recorded"),
    changeId: z.string().min(1),
  }),
  eventBaseSchema.extend({
    type: z.literal("state.invalid"),
    reason: z.string().min(1),
  }),
]);

export type CoreEvent = z.infer<typeof coreEventSchema>;

export type CoreEventListener = (event: CoreEvent) => void | Promise<void>;

export class CoreEventBus {
  private listeners = new Map<string, Set<CoreEventListener>>();

  subscribe<T extends CoreEvent["type"]>(
    type: T,
    listener: (event: Extract<CoreEvent, { type: T }>) => void | Promise<void>,
  ): () => void {
    const typedListener = listener as CoreEventListener;
    const current = this.listeners.get(type) ?? new Set<CoreEventListener>();
    current.add(typedListener);
    this.listeners.set(type, current);

    return () => {
      current.delete(typedListener);
      if (current.size === 0) {
        this.listeners.delete(type);
      }
    };
  }

  async publish(event: CoreEvent): Promise<void> {
    const parsed = coreEventSchema.parse(event);
    const listeners = this.listeners.get(parsed.type) ?? [];

    await Promise.all(Array.from(listeners, (listener) => listener(parsed)));
  }
}
