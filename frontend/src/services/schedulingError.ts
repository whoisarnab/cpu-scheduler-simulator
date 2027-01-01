export type SchedulingErrorCode =
  | "INVALID_INPUT"
  | "WASM_INITIALIZATION"
  | "ENGINE"
  | "WORKER";

export class SchedulingError extends Error {
  constructor(
    readonly code: SchedulingErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "SchedulingError";
  }
}
