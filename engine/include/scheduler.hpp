#pragma once

#include <string>
#include <vector>

namespace scheduler {

enum class Algorithm {
  Fcfs,
  SjfNonPreemptive,
  Srtf,
  PriorityNonPreemptive,
  PriorityPreemptive,
  RoundRobin,
};

struct Process {
  std::string id;
  int arrivalTime{};
  int burstTime{};
  int priority{};
};

struct ExecutionSegment {
  std::string processId;
  int startTime{};
  int endTime{};
  // Idle intervals use the "IDLE" label and do not represent a process.
  bool isIdle{};
};

struct ProcessMetrics {
  std::string processId;
  int arrivalTime{};
  int burstTime{};
  int priority{};
  int startTime{};
  int completionTime{};
  int turnaroundTime{};
  int waitingTime{};
  int responseTime{};
};

struct SchedulingResult {
  Algorithm algorithm{};
  std::vector<ExecutionSegment> executionSegments;
  std::vector<ProcessMetrics> processMetrics;
  double averageWaitingTime{};
  double averageTurnaroundTime{};
  double averageResponseTime{};
  // Utilization is a percentage of elapsed time from t=0 to the final finish.
  double cpuUtilization{};
  // Throughput is measured in completed processes per time unit.
  double throughput{};
  // Elapsed time from t=0 through the final completion, including idle time.
  int totalExecutionTime{};
};

SchedulingResult runFcfs(const std::vector<Process>& processes);
SchedulingResult runSjfNonPreemptive(const std::vector<Process>& processes);
SchedulingResult runSrtf(const std::vector<Process>& processes);
SchedulingResult runPriorityNonPreemptive(
    const std::vector<Process>& processes);
SchedulingResult runPriorityPreemptive(const std::vector<Process>& processes);
SchedulingResult runRoundRobin(const std::vector<Process>& processes,
                               int quantum);
SchedulingResult runScheduling(Algorithm algorithm,
                               const std::vector<Process>& processes,
                               int quantum = 1);

}  // namespace scheduler
