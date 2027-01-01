#include "scheduler.hpp"

#include <emscripten/bind.h>

EMSCRIPTEN_BINDINGS(cpu_scheduler) {
  using namespace emscripten;
  using namespace scheduler;

  enum_<Algorithm>("Algorithm")
      .value("FCFS", Algorithm::Fcfs)
      .value("SJF_NON_PREEMPTIVE", Algorithm::SjfNonPreemptive)
      .value("SRTF", Algorithm::Srtf)
      .value("PRIORITY_NON_PREEMPTIVE", Algorithm::PriorityNonPreemptive)
      .value("PRIORITY_PREEMPTIVE", Algorithm::PriorityPreemptive)
      .value("ROUND_ROBIN", Algorithm::RoundRobin);
  value_object<Process>("Process")
      .field("id", &Process::id)
      .field("arrivalTime", &Process::arrivalTime)
      .field("burstTime", &Process::burstTime)
      .field("priority", &Process::priority);
  value_object<ExecutionSegment>("ExecutionSegment")
      .field("processId", &ExecutionSegment::processId)
      .field("startTime", &ExecutionSegment::startTime)
      .field("endTime", &ExecutionSegment::endTime)
      .field("isIdle", &ExecutionSegment::isIdle);
  value_object<ProcessMetrics>("ProcessMetrics")
      .field("processId", &ProcessMetrics::processId)
      .field("arrivalTime", &ProcessMetrics::arrivalTime)
      .field("burstTime", &ProcessMetrics::burstTime)
      .field("priority", &ProcessMetrics::priority)
      .field("startTime", &ProcessMetrics::startTime)
      .field("completionTime", &ProcessMetrics::completionTime)
      .field("turnaroundTime", &ProcessMetrics::turnaroundTime)
      .field("waitingTime", &ProcessMetrics::waitingTime)
      .field("responseTime", &ProcessMetrics::responseTime);
  register_vector<Process>("ProcessVector");
  register_vector<ExecutionSegment>("ExecutionSegmentVector");
  register_vector<ProcessMetrics>("ProcessMetricsVector");
  value_object<SchedulingResult>("SchedulingResult")
      .field("algorithm", &SchedulingResult::algorithm)
      .field("executionSegments", &SchedulingResult::executionSegments)
      .field("processMetrics", &SchedulingResult::processMetrics)
      .field("averageWaitingTime", &SchedulingResult::averageWaitingTime)
      .field("averageTurnaroundTime",
             &SchedulingResult::averageTurnaroundTime)
      .field("averageResponseTime", &SchedulingResult::averageResponseTime)
      .field("cpuUtilization", &SchedulingResult::cpuUtilization)
      .field("throughput", &SchedulingResult::throughput)
      .field("totalExecutionTime", &SchedulingResult::totalExecutionTime);
  function("runScheduling", &runScheduling);
}
