#include "scheduler.hpp"

#include <algorithm>
#include <cstdint>
#include <limits>
#include <queue>
#include <stdexcept>
#include <unordered_set>
#include <vector>

namespace scheduler {
namespace {

enum class Policy { Fcfs, Sjf, Srtf, Priority, PriorityPreemptive, RoundRobin };

struct RuntimeProcess {
  Process process;
  int remaining{};
  int startTime{-1};
  int completionTime{};
  std::size_t inputOrder{};
};

void validate(const std::vector<Process>& processes) {
  std::unordered_set<std::string> ids;
  std::int64_t totalBurstTime = 0;
  for (const auto& process : processes) {
    if (process.id.empty()) {
      throw std::invalid_argument("Process IDs must not be empty.");
    }
    if (!ids.insert(process.id).second) {
      throw std::invalid_argument("Process IDs must be unique.");
    }
    if (process.arrivalTime < 0) {
      throw std::invalid_argument("Arrival times must not be negative.");
    }
    if (process.burstTime <= 0) {
      throw std::invalid_argument("Burst times must be positive.");
    }

    totalBurstTime += process.burstTime;
    if (totalBurstTime > std::numeric_limits<int>::max()) {
      throw std::invalid_argument(
          "Total CPU burst time exceeds the supported time range.");
    }
  }
}

int checkedTime(std::int64_t time) {
  if (time > std::numeric_limits<int>::max()) {
    throw std::invalid_argument(
        "Schedule completion exceeds the supported time range.");
  }
  return static_cast<int>(time);
}

bool earlier(const RuntimeProcess& left, const RuntimeProcess& right,
             Policy policy) {
  if (policy == Policy::Sjf || policy == Policy::Srtf) {
    if (left.remaining != right.remaining) {
      return left.remaining < right.remaining;
    }
  } else if (policy == Policy::Priority ||
             policy == Policy::PriorityPreemptive) {
    if (left.process.priority != right.process.priority) {
      return left.process.priority < right.process.priority;
    }
  }

  if (left.process.arrivalTime != right.process.arrivalTime) {
    return left.process.arrivalTime < right.process.arrivalTime;
  }
  return left.inputOrder < right.inputOrder;
}

struct ReadyProcessComparator {
  const std::vector<RuntimeProcess>* processes;
  Policy policy;

  bool operator()(std::size_t left, std::size_t right) const {
    return earlier((*processes)[right], (*processes)[left], policy);
  }
};

void appendProcessSegment(SchedulingResult& result,
                          const RuntimeProcess& process, int start, int end) {
  if (!result.executionSegments.empty()) {
    auto& previous = result.executionSegments.back();
    if (!previous.isIdle && previous.processId == process.process.id &&
        previous.endTime == start) {
      previous.endTime = end;
      return;
    }
  }
  result.executionSegments.push_back(
      {process.process.id, start, end, false});
}

void appendIdleSegment(SchedulingResult& result, int start, int end) {
  if (end <= start) {
    return;
  }
  if (!result.executionSegments.empty()) {
    auto& previous = result.executionSegments.back();
    if (previous.isIdle && previous.endTime == start) {
      previous.endTime = end;
      return;
    }
  }
  result.executionSegments.push_back({"IDLE", start, end, true});
}

SchedulingResult run(const std::vector<Process>& processes, Policy policy,
                     Algorithm algorithm, int quantum) {
  validate(processes);
  if (policy == Policy::RoundRobin && quantum <= 0) {
    throw std::invalid_argument("Round Robin quantum must be positive.");
  }

  SchedulingResult result;
  result.algorithm = algorithm;
  std::vector<RuntimeProcess> runtime;
  runtime.reserve(processes.size());
  std::vector<std::size_t> arrivalOrder;
  arrivalOrder.reserve(processes.size());
  std::int64_t totalBusyTime = 0;
  for (std::size_t index = 0; index < processes.size(); ++index) {
    runtime.push_back(
        {processes[index], processes[index].burstTime, -1, 0, index});
    arrivalOrder.push_back(index);
    totalBusyTime += processes[index].burstTime;
  }
  std::stable_sort(arrivalOrder.begin(), arrivalOrder.end(),
                   [&](std::size_t left, std::size_t right) {
                     return runtime[left].process.arrivalTime <
                            runtime[right].process.arrivalTime;
                   });

  using ReadyQueue =
      std::priority_queue<std::size_t, std::vector<std::size_t>,
                          ReadyProcessComparator>;
  ReadyQueue ready(ReadyProcessComparator{&runtime, policy});
  std::queue<std::size_t> roundRobinReady;
  std::size_t nextArrival = 0;

  const auto enqueueArrivals = [&](int throughTime) {
    while (nextArrival < arrivalOrder.size() &&
           runtime[arrivalOrder[nextArrival]].process.arrivalTime <=
               throughTime) {
      const auto index = arrivalOrder[nextArrival++];
      if (policy == Policy::RoundRobin) {
        roundRobinReady.push(index);
      } else {
        ready.push(index);
      }
    }
  };

  std::int64_t time = 0;
  std::size_t finished = 0;
  while (finished < runtime.size()) {
    enqueueArrivals(checkedTime(time));

    if (policy == Policy::RoundRobin) {
      if (roundRobinReady.empty()) {
        if (nextArrival == arrivalOrder.size()) {
          throw std::logic_error("Unfinished processes have no ready arrival.");
        }
        const int nextTime =
            runtime[arrivalOrder[nextArrival]].process.arrivalTime;
        appendIdleSegment(result, checkedTime(time), nextTime);
        time = nextTime;
        enqueueArrivals(nextTime);
      }

      const auto index = roundRobinReady.front();
      roundRobinReady.pop();
      auto& current = runtime[index];
      if (current.startTime < 0) {
        current.startTime = checkedTime(time);
      }

      const int duration = std::min(quantum, current.remaining);
      const std::int64_t end = time + duration;
      const int endTime = checkedTime(end);
      appendProcessSegment(result, current, checkedTime(time), endTime);
      current.remaining -= duration;
      time = end;
      enqueueArrivals(checkedTime(time));
      if (current.remaining == 0) {
        current.completionTime = endTime;
        ++finished;
      } else {
        roundRobinReady.push(index);
      }
      continue;
    }

    if (ready.empty()) {
      if (nextArrival == arrivalOrder.size()) {
        throw std::logic_error("Unfinished processes have no ready arrival.");
      }
      const int nextTime =
          runtime[arrivalOrder[nextArrival]].process.arrivalTime;
      appendIdleSegment(result, checkedTime(time), nextTime);
      time = nextTime;
      enqueueArrivals(nextTime);
    }

    const auto index = ready.top();
    ready.pop();
    auto& current = runtime[index];
    if (current.startTime < 0) {
      current.startTime = checkedTime(time);
    }

    int duration = current.remaining;
    if ((policy == Policy::Srtf || policy == Policy::PriorityPreemptive) &&
        nextArrival < arrivalOrder.size()) {
      const int nextTime =
          runtime[arrivalOrder[nextArrival]].process.arrivalTime;
      if (nextTime > time) {
        const int timeUntilArrival = static_cast<int>(nextTime - time);
        duration = std::min(duration, timeUntilArrival);
      }
    }

    const std::int64_t end = time + duration;
    const int endTime = checkedTime(end);
    appendProcessSegment(result, current, checkedTime(time), endTime);
    current.remaining -= duration;
    time = end;
    if (current.remaining == 0) {
      current.completionTime = endTime;
      ++finished;
    } else {
      enqueueArrivals(checkedTime(time));
      ready.push(index);
    }
  }

  std::int64_t waitingTotal = 0;
  std::int64_t turnaroundTotal = 0;
  std::int64_t responseTotal = 0;
  result.processMetrics.reserve(runtime.size());
  for (const auto& item : runtime) {
    const int turnaround = item.completionTime - item.process.arrivalTime;
    const int waiting = turnaround - item.process.burstTime;
    const int response = item.startTime - item.process.arrivalTime;
    result.processMetrics.push_back(
        {item.process.id, item.process.arrivalTime, item.process.burstTime,
         item.process.priority, item.startTime, item.completionTime, turnaround,
         waiting, response});
    waitingTotal += waiting;
    turnaroundTotal += turnaround;
    responseTotal += response;
  }

  result.totalExecutionTime = checkedTime(time);
  if (!runtime.empty()) {
    const double count = static_cast<double>(runtime.size());
    result.averageWaitingTime =
        static_cast<double>(waitingTotal) / count;
    result.averageTurnaroundTime =
        static_cast<double>(turnaroundTotal) / count;
    result.averageResponseTime =
        static_cast<double>(responseTotal) / count;
    result.throughput =
        static_cast<double>(runtime.size()) / result.totalExecutionTime;
    result.cpuUtilization =
        100.0 * static_cast<double>(totalBusyTime) /
        result.totalExecutionTime;
  }
  return result;
}

}  // namespace

SchedulingResult runFcfs(const std::vector<Process>& processes) {
  return run(processes, Policy::Fcfs, Algorithm::Fcfs, 1);
}

SchedulingResult runSjfNonPreemptive(const std::vector<Process>& processes) {
  return run(processes, Policy::Sjf, Algorithm::SjfNonPreemptive, 1);
}

SchedulingResult runSrtf(const std::vector<Process>& processes) {
  return run(processes, Policy::Srtf, Algorithm::Srtf, 1);
}

SchedulingResult runPriorityNonPreemptive(
    const std::vector<Process>& processes) {
  return run(processes, Policy::Priority, Algorithm::PriorityNonPreemptive, 1);
}

SchedulingResult runPriorityPreemptive(
    const std::vector<Process>& processes) {
  return run(processes, Policy::PriorityPreemptive,
             Algorithm::PriorityPreemptive, 1);
}

SchedulingResult runRoundRobin(const std::vector<Process>& processes,
                               int quantum) {
  return run(processes, Policy::RoundRobin, Algorithm::RoundRobin, quantum);
}

SchedulingResult runScheduling(Algorithm algorithm,
                               const std::vector<Process>& processes,
                               int quantum) {
  switch (algorithm) {
    case Algorithm::Fcfs:
      return runFcfs(processes);
    case Algorithm::SjfNonPreemptive:
      return runSjfNonPreemptive(processes);
    case Algorithm::Srtf:
      return runSrtf(processes);
    case Algorithm::PriorityNonPreemptive:
      return runPriorityNonPreemptive(processes);
    case Algorithm::PriorityPreemptive:
      return runPriorityPreemptive(processes);
    case Algorithm::RoundRobin:
      return runRoundRobin(processes, quantum);
  }
  throw std::invalid_argument("Unknown scheduling algorithm.");
}

}  // namespace scheduler
