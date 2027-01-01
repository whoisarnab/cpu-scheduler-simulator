import { Pencil, Trash2 } from "lucide-react";
import type { ProcessInput } from "../types/scheduling";
import { processColorForIndex } from "../services/processColors";

interface ProcessTableProps {
  processes: ProcessInput[];
  disabled?: boolean;
  onEdit: (process: ProcessInput) => void;
  onDelete: (process: ProcessInput) => void;
}

export function ProcessTable({
  processes,
  disabled = false,
  onEdit,
  onDelete,
}: ProcessTableProps) {
  return (
    <div className="table-scroll process-table-scroll">
      <table className="process-table" aria-label="Configured processes">
        <thead>
          <tr>
            <th scope="col">PID</th>
            <th scope="col">ARRIVAL TIME</th>
            <th scope="col">BURST TIME</th>
            <th scope="col">PRIORITY</th>
            <th scope="col"><span className="visually-hidden">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {processes.map((process, index) => (
            <tr key={process.id}>
              <td data-label="PID">
                <span
                  className="process-dot"
                  style={{ backgroundColor: processColorForIndex(index) }}
                />
                <strong>{process.id}</strong>
              </td>
              <td data-label="Arrival time">{process.arrivalTime}</td>
              <td data-label="Burst time">{process.burstTime}</td>
              <td data-label="Priority">{process.priority}</td>
              <td className="process-actions" data-label="Actions">
                <button
                  className="icon-button process-action-button"
                  type="button"
                  aria-label={`Edit process ${process.id}`}
                  title={`Edit ${process.id}`}
                  onClick={() => onEdit(process)}
                  disabled={disabled}
                >
                  <Pencil size={15} />
                </button>
                <button
                  className="delete-button"
                  type="button"
                  aria-label={`Delete process ${process.id}`}
                  title={`Delete ${process.id}`}
                  onClick={() => onDelete(process)}
                  disabled={disabled}
                >
                  <Trash2 size={15} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
