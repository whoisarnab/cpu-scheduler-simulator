export type AlgorithmId =
  | "fcfs"
  | "sjf"
  | "srtf"
  | "priority"
  | "priority-preemptive"
  | "round-robin";

export interface ProcessInput {
  id: string;
  arrivalTime: number;
  burstTime: number;
  priority: number;
}

export interface ProcessDataset {
  id: string;
  name: string;
  description: string;
  processes: ProcessInput[];
  algorithm?: AlgorithmId;
  quantum?: number;
}

export interface ExecutionSegment {
  processId: string;
  startTime: number;
  endTime: number;
  isIdle: boolean;
}

export interface ProcessMetrics {
  processId: string;
  arrivalTime: number;
  burstTime: number;
  priority: number;
  startTime: number;
  completionTime: number;
  turnaroundTime: number;
  waitingTime: number;
  responseTime: number;
}

export interface SchedulingResult {
  algorithm: AlgorithmId;
  executionSegments: ExecutionSegment[];
  processMetrics: ProcessMetrics[];
  averageWaitingTime: number;
  averageTurnaroundTime: number;
  averageResponseTime: number;
  cpuUtilization: number;
  throughput: number;
  totalExecutionTime: number;
}

export interface SchedulingRequest {
  processes: ProcessInput[];
  algorithmIds: AlgorithmId[];
  quantum: number;
}

export interface SchedulingWorkerRequest extends SchedulingRequest {
  requestId: number;
}

export type SchedulingWorkerResponse =
  | {
      requestId: number;
      results: SchedulingResult[];
    }
  | {
      requestId: number;
      error: {
        code: "INVALID_INPUT" | "WASM_INITIALIZATION" | "ENGINE";
        message: string;
      };
    };

export interface AlgorithmOption {
  id: AlgorithmId;
  name: string;
  shortName: string;
  description: string;
  category: "Non-preemptive" | "Preemptive" | "Time-sliced";
}

export const algorithms: AlgorithmOption[] = [
  {
    id: "fcfs",
    name: "First Come, First Served",
    shortName: "FCFS",
    description: "Run processes in arrival order.",
    category: "Non-preemptive",
  },
  {
    id: "sjf",
    name: "Shortest Job First",
    shortName: "SJF",
    description: "Choose the shortest available burst.",
    category: "Non-preemptive",
  },
  {
    id: "srtf",
    name: "Shortest Remaining Time First",
    shortName: "SRTF",
    description: "Preempt when a shorter job arrives.",
    category: "Preemptive",
  },
  {
    id: "priority",
    name: "Priority Scheduling",
    shortName: "Priority",
    description: "Run the highest-priority ready process.",
    category: "Non-preemptive",
  },
  {
    id: "priority-preemptive",
    name: "Preemptive Priority",
    shortName: "Priority · P",
    description: "Preempt when a higher priority process arrives.",
    category: "Preemptive",
  },
  {
    id: "round-robin",
    name: "Round Robin",
    shortName: "RR",
    description: "Give each process a fixed time slice.",
    category: "Time-sliced",
  },
];

export const exampleProcesses: ProcessInput[] = [
  { id: "P1", arrivalTime: 0, burstTime: 7, priority: 2 },
  { id: "P2", arrivalTime: 2, burstTime: 4, priority: 1 },
  { id: "P3", arrivalTime: 4, burstTime: 1, priority: 3 },
  { id: "P4", arrivalTime: 5, burstTime: 4, priority: 2 },
];

export const processDatasets: ProcessDataset[] = [
  {
    id: "basic",
    name: "Basic example",
    description: "A balanced workload for a first comparison.",
    processes: exampleProcesses,
    algorithm: "srtf",
  },
  {
    id: "staggered",
    name: "Different arrivals",
    description: "Processes join the ready queue at different times.",
    processes: [
      { id: "P1", arrivalTime: 0, burstTime: 6, priority: 2 },
      { id: "P2", arrivalTime: 2, burstTime: 3, priority: 1 },
      { id: "P3", arrivalTime: 7, burstTime: 2, priority: 3 },
      { id: "P4", arrivalTime: 9, burstTime: 4, priority: 2 },
    ],
    algorithm: "fcfs",
  },
  {
    id: "idle",
    name: "CPU idle time",
    description: "Gaps between arrivals leave the CPU idle.",
    processes: [
      { id: "P1", arrivalTime: 3, burstTime: 2, priority: 2 },
      { id: "P2", arrivalTime: 9, burstTime: 3, priority: 1 },
      { id: "P3", arrivalTime: 15, burstTime: 1, priority: 3 },
    ],
    algorithm: "fcfs",
  },
  {
    id: "priority",
    name: "Priority scheduling",
    description: "Lower numeric values mean higher priority.",
    processes: [
      { id: "P1", arrivalTime: 0, burstTime: 6, priority: 3 },
      { id: "P2", arrivalTime: 1, burstTime: 3, priority: 1 },
      { id: "P3", arrivalTime: 2, burstTime: 4, priority: 2 },
      { id: "P4", arrivalTime: 3, burstTime: 2, priority: 1 },
    ],
    algorithm: "priority-preemptive",
  },
  {
    id: "round-robin",
    name: "Round Robin",
    description: "A short time slice lets each process take a turn.",
    processes: [
      { id: "P1", arrivalTime: 0, burstTime: 7, priority: 1 },
      { id: "P2", arrivalTime: 1, burstTime: 4, priority: 2 },
      { id: "P3", arrivalTime: 2, burstTime: 5, priority: 3 },
      { id: "P4", arrivalTime: 4, burstTime: 2, priority: 1 },
    ],
    algorithm: "round-robin",
    quantum: 2,
  },
  {
    id: "large",
    name: "Larger workload",
    description: "Twenty processes for a busier schedule.",
    processes: Array.from({ length: 20 }, (_, index) => ({
      id: `P${index + 1}`,
      arrivalTime: Math.floor(index / 3),
      burstTime: (index % 5) + 1,
      priority: (index % 4) + 1,
    })),
    algorithm: "srtf",
  },
];
