import { useId, useState, type FormEvent } from "react";
import { Check, X } from "lucide-react";
import type { ProcessInput } from "../types/scheduling";
import {
  createProcessDraft,
  generateProcessId,
  processFromDraft,
  validateProcessDraft,
  type ProcessDraft,
  type ProcessDraftErrors,
} from "../services/processManagement";

interface ProcessFormProps {
  processes: ProcessInput[];
  editingProcess?: ProcessInput;
  disabled?: boolean;
  onSave: (process: ProcessInput, previousProcess?: ProcessInput) => void;
  onCancel: () => void;
}

export function ProcessForm({
  processes,
  editingProcess,
  disabled = false,
  onSave,
  onCancel,
}: ProcessFormProps) {
  const [draft, setDraft] = useState<ProcessDraft>(() => ({
    ...createProcessDraft(editingProcess),
    id: editingProcess?.id ?? generateProcessId(processes),
  }));
  const [errors, setErrors] = useState<ProcessDraftErrors>({});
  const formId = useId();

  function updateDraft(field: keyof ProcessDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validateProcessDraft(draft, processes, editingProcess);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }
    onSave(processFromDraft(draft), editingProcess);
  }

  return (
    <form
      className="process-form"
      aria-labelledby={`${formId}-title`}
      noValidate
      onSubmit={submit}
    >
      <div className="process-form-heading">
        <div>
          <h3 id={`${formId}-title`}>
            {editingProcess ? `Edit process ${editingProcess.id}` : "Add a process"}
          </h3>
          <p>Use a unique ID. All times are integer CPU units.</p>
        </div>
      </div>
      <div className="process-form-fields">
        <label className="process-field">
          <span>Process ID</span>
          <input
            autoFocus
            autoComplete="off"
            id={`${formId}-pid`}
            value={draft.id}
            disabled={disabled}
            required
            aria-invalid={Boolean(errors.id)}
            aria-describedby={errors.id ? `${formId}-pid-error` : undefined}
            onChange={(event) => updateDraft("id", event.target.value)}
          />
          {errors.id && (
            <span className="field-error" id={`${formId}-pid-error`} role="alert">
              {errors.id}
            </span>
          )}
        </label>
        <label className="process-field">
          <span>Arrival time</span>
          <input
            id={`${formId}-arrival`}
            type="number"
            inputMode="numeric"
            min="0"
            max="2147483647"
            step="1"
            value={draft.arrivalTime}
            disabled={disabled}
            required
            aria-invalid={Boolean(errors.arrivalTime)}
            aria-describedby={
              errors.arrivalTime ? `${formId}-arrival-error` : undefined
            }
            onChange={(event) => updateDraft("arrivalTime", event.target.value)}
          />
          {errors.arrivalTime && (
            <span
              className="field-error"
              id={`${formId}-arrival-error`}
              role="alert"
            >
              {errors.arrivalTime}
            </span>
          )}
        </label>
        <label className="process-field">
          <span>Burst time</span>
          <input
            id={`${formId}-burst`}
            type="number"
            inputMode="numeric"
            min="1"
            max="2147483647"
            step="1"
            value={draft.burstTime}
            disabled={disabled}
            required
            aria-invalid={Boolean(errors.burstTime)}
            aria-describedby={errors.burstTime ? `${formId}-burst-error` : undefined}
            onChange={(event) => updateDraft("burstTime", event.target.value)}
          />
          {errors.burstTime && (
            <span
              className="field-error"
              id={`${formId}-burst-error`}
              role="alert"
            >
              {errors.burstTime}
            </span>
          )}
        </label>
        <label className="process-field">
          <span>Priority</span>
          <input
            id={`${formId}-priority`}
            aria-label="Priority"
            type="number"
            min="-2147483648"
            max="2147483647"
            step="1"
            value={draft.priority}
            disabled={disabled}
            required
            aria-invalid={Boolean(errors.priority)}
            aria-describedby={`${formId}-priority-help${errors.priority ? ` ${formId}-priority-error` : ""}`}
            onChange={(event) => updateDraft("priority", event.target.value)}
          />
          <span className="field-help" id={`${formId}-priority-help`}>
            Lower number means higher priority.
          </span>
          {errors.priority && (
            <span
              className="field-error"
              id={`${formId}-priority-error`}
              role="alert"
            >
              {errors.priority}
            </span>
          )}
        </label>
      </div>
      <div className="process-form-actions">
        <button className="button button-primary" type="submit" disabled={disabled}>
          <Check size={15} />
          {editingProcess ? "Save changes" : "Add process"}
        </button>
        <button
          className="button button-quiet"
          type="button"
          onClick={onCancel}
          disabled={disabled}
        >
          <X size={15} /> Cancel
        </button>
      </div>
    </form>
  );
}
