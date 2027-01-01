#include "scheduler.hpp"

#include <cmath>
#include <functional>
#include <limits>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <utility>
#include <vector>

namespace {

using scheduler::Algorithm;
using scheduler::Process;
using scheduler::SchedulingResult;

void require(bool condition, const std::string& message) {
  if (!condition) {
    throw std::runtime_error(message);
  }
}

void requireNear(double actual, double expected, const std::string& label) {
  require(std::abs(actual - expected) < 1e-9,
          label + " did not match its expected value.");
}

struct ExpectedSegment {
  std::string processId;
  int startTime;
  int endTime;
  bool isIdle{};
};

void expectSegments(const SchedulingResult& result,
                   const std::vector<ExpectedSegment>& expected) {
  if (result.executionSegments.size() != expected.size()) {
    std::string actual;
    for (const auto& segment : result.executionSegments) {
      actual += " " + segment.processId + ":" +
                std::to_string(segment.startTime) + "-" +
                std::to_string(segment.endTime);
    }
    throw std::runtime_error(
        "Expected " + std::to_string(expected.size()) + " execution "
        "segments, received " +
        std::to_string(result.executionSegments.size()) + ":" + actual);
  }
  for (std::size_t index = 0; index < expected.size(); ++index) {
    const auto& actual = result.executionSegments[index];
    const auto& target = expected[index];
    const auto label = "Execution segment " + std::to_string(index) +
                       " (" + actual.processId + ", " +
                       std::to_string(actual.startTime) + "-" +
                       std::to_string(actual.endTime) + ")";
    require(actual.processId == target.processId,
            label + " has the wrong process ID.");
    require(actual.startTime == target.startTime,
            label + " has the wrong start time.");
    require(actual.endTime == target.endTime,
            label + " has the wrong end time; expected " +
                std::to_string(target.endTime) + ".");
    require(actual.isIdle == target.isIdle,
            label + " has the wrong idle state.");
  }
}

void expectConsistent(const std::vector<Process>& processes,
                      const SchedulingResult& result) {
  require(result.processMetrics.size() == processes.size(),
          "There must be one metrics record per process.");
  require(result.totalExecutionTime ==
              (result.executionSegments.empty()
                   ? 0
                   : result.executionSegments.back().endTime),
          "Total execution time must equal the final segment's finish time.");

  std::unordered_map<std::string, Process> inputById;
  std::unordered_map<std::string, int> executedTime;
  std::unordered_map<std::string, int> firstStart;
  std::unordered_map<std::string, int> finalFinish;
  for (const auto& process : processes) {
    inputById.emplace(process.id, process);
  }

  int busyTime = 0;
  int previousEnd = 0;
  for (const auto& segment : result.executionSegments) {
    require(segment.startTime == previousEnd,
            "Timeline must cover idle and busy periods without gaps.");
    require(segment.endTime > segment.startTime,
            "Execution segments must have positive duration.");
    previousEnd = segment.endTime;
    if (segment.isIdle) {
      require(segment.processId == "IDLE",
              "Idle segments must have the IDLE label.");
      continue;
    }

    require(inputById.contains(segment.processId),
            "Timeline refers to an unknown process.");
    const int duration = segment.endTime - segment.startTime;
    executedTime[segment.processId] += duration;
    firstStart.try_emplace(segment.processId, segment.startTime);
    finalFinish[segment.processId] = segment.endTime;
    busyTime += duration;
  }
  if (!result.executionSegments.empty()) {
    require(result.executionSegments.front().startTime == 0,
            "Timeline must begin at time zero.");
  }

  double waitingTotal = 0;
  double turnaroundTotal = 0;
  double responseTotal = 0;
  for (std::size_t index = 0; index < processes.size(); ++index) {
    const auto& process = processes[index];
    const auto& metrics = result.processMetrics[index];
    require(metrics.processId == process.id,
            "Metrics must preserve input process order.");
    require(metrics.arrivalTime == process.arrivalTime &&
                metrics.burstTime == process.burstTime &&
                metrics.priority == process.priority,
            "Metrics must preserve the submitted process properties.");
    require(metrics.completionTime == finalFinish.at(process.id),
            "Completion time must match the process's final finish time.");
    require(metrics.turnaroundTime ==
                metrics.completionTime - metrics.arrivalTime,
            "Turnaround time must equal completion minus arrival.");
    require(metrics.waitingTime ==
                metrics.turnaroundTime - metrics.burstTime,
            "Waiting time must equal turnaround minus burst.");
    require(metrics.responseTime ==
                metrics.startTime - metrics.arrivalTime,
            "Response time must equal first start minus arrival.");
    require(metrics.startTime == firstStart.at(process.id),
            "Start time must match the first execution segment.");
    require(executedTime[process.id] == process.burstTime,
            "Executed CPU time must equal the process burst time.");
    waitingTotal += metrics.waitingTime;
    turnaroundTotal += metrics.turnaroundTime;
    responseTotal += metrics.responseTime;
  }

  if (processes.empty()) {
    require(result.totalExecutionTime == 0,
            "An empty workload must have zero execution time.");
    requireNear(result.cpuUtilization, 0, "Empty workload utilization");
    requireNear(result.throughput, 0, "Empty workload throughput");
    return;
  }

  const double processCount = static_cast<double>(processes.size());
  requireNear(result.averageWaitingTime, waitingTotal / processCount,
              "Average waiting time");
  requireNear(result.averageTurnaroundTime, turnaroundTotal / processCount,
              "Average turnaround time");
  requireNear(result.averageResponseTime, responseTotal / processCount,
              "Average response time");
  requireNear(result.cpuUtilization,
              100.0 * busyTime / result.totalExecutionTime,
              "CPU utilization");
  requireNear(result.throughput,
              processCount / result.totalExecutionTime, "Throughput");
}

template <typename Exception, typename Callable>
void expectThrows(Callable&& callable, const std::string& label) {
  try {
    std::invoke(std::forward<Callable>(callable));
  } catch (const Exception&) {
    return;
  }
  throw std::runtime_error(label + " should have been rejected.");
}

void testSixAlgorithms() {
  const std::vector<Process> processes{
      {"P1", 0, 5, 2}, {"P2", 1, 3, 1}, {"P3", 2, 1, 3}};

  const auto fcfs = scheduler::runScheduling(Algorithm::Fcfs, processes);
  expectSegments(fcfs, {{"P1", 0, 5}, {"P2", 5, 8}, {"P3", 8, 9}});
  require(fcfs.processMetrics[1].completionTime == 8,
          "FCFS completion time should match the final P2 segment.");
  require(fcfs.processMetrics[1].waitingTime == 4,
          "FCFS P2 waiting time should include its ready-queue wait.");
  requireNear(fcfs.averageWaitingTime, 10.0 / 3.0,
              "FCFS average waiting time");
  requireNear(fcfs.cpuUtilization, 100, "FCFS CPU utilization");
  requireNear(fcfs.throughput, 1.0 / 3.0, "FCFS throughput");
  expectConsistent(processes, fcfs);

  const auto sjf =
      scheduler::runScheduling(Algorithm::SjfNonPreemptive, processes);
  expectSegments(sjf, {{"P1", 0, 5}, {"P3", 5, 6}, {"P2", 6, 9}});
  require(sjf.processMetrics[2].responseTime == 3,
          "SJF response time must use the first process start.");
  expectConsistent(processes, sjf);

  const auto srtf = scheduler::runScheduling(Algorithm::Srtf, processes);
  expectSegments(srtf, {{"P1", 0, 1}, {"P2", 1, 2}, {"P3", 2, 3},
                        {"P2", 3, 5}, {"P1", 5, 9}});
  require(srtf.processMetrics[0].completionTime == 9,
          "SRTF completion time must include both P1 execution intervals.");
  require(srtf.processMetrics[0].responseTime == 0,
          "SRTF response time must retain the first start after preemption.");
  expectConsistent(processes, srtf);

  const auto priority =
      scheduler::runScheduling(Algorithm::PriorityNonPreemptive, processes);
  expectSegments(priority,
                 {{"P1", 0, 5}, {"P2", 5, 8}, {"P3", 8, 9}});
  expectConsistent(processes, priority);

  const auto priorityPreemptive =
      scheduler::runScheduling(Algorithm::PriorityPreemptive, processes);
  expectSegments(priorityPreemptive,
                 {{"P1", 0, 1}, {"P2", 1, 4}, {"P1", 4, 8}, {"P3", 8, 9}});
  require(priorityPreemptive.processMetrics[0].waitingTime == 3,
          "Preemptive priority waiting time must exclude its first response.");
  expectConsistent(processes, priorityPreemptive);

  const auto roundRobin =
      scheduler::runScheduling(Algorithm::RoundRobin, processes, 2);
  expectSegments(roundRobin, {{"P1", 0, 2}, {"P2", 2, 4}, {"P3", 4, 5},
                              {"P1", 5, 7}, {"P2", 7, 8}, {"P1", 8, 9}});
  require(roundRobin.processMetrics[0].completionTime == 9,
          "Round Robin completion must follow its final quantum.");
  expectConsistent(processes, roundRobin);
}

void testArrivalIdleAndEmptyWorkloads() {
  const std::vector<Process> delayed{{"A", 3, 2, 0}, {"B", 7, 2, 1}};
  const std::vector<ExpectedSegment> idleTimeline{
      {"IDLE", 0, 3, true}, {"A", 3, 5}, {"IDLE", 5, 7, true}, {"B", 7, 9}};
  const std::vector<Algorithm> algorithms{
      Algorithm::Fcfs, Algorithm::SjfNonPreemptive, Algorithm::Srtf,
      Algorithm::PriorityNonPreemptive, Algorithm::PriorityPreemptive,
      Algorithm::RoundRobin};
  for (const auto algorithm : algorithms) {
    const auto result =
        scheduler::runScheduling(algorithm, delayed, 1);
    expectSegments(result, idleTimeline);
    require(result.totalExecutionTime == 9,
            "Elapsed time must include idle intervals from time zero.");
    requireNear(result.cpuUtilization, 400.0 / 9.0,
                "Idle workload utilization");
    requireNear(result.throughput, 2.0 / 9.0, "Idle workload throughput");
    expectConsistent(delayed, result);
  }

  const std::vector<Process> single{{"only", 0, 5, 0}};
  const auto one = scheduler::runScheduling(Algorithm::Srtf, single);
  expectSegments(one, {{"only", 0, 5}});
  require(one.processMetrics[0].waitingTime == 0,
          "A single process must not wait.");
  expectConsistent(single, one);

  const auto empty = scheduler::runScheduling(Algorithm::Fcfs, {});
  expectConsistent({}, empty);

  const int lateArrival = std::numeric_limits<int>::max() - 2;
  const std::vector<Process> largeTime{
      {"early", 0, 2, 0}, {"late", lateArrival, 1, 0}};
  const auto largeTimeResult =
      scheduler::runScheduling(Algorithm::Fcfs, largeTime);
  expectSegments(largeTimeResult,
                 {{"early", 0, 2}, {"IDLE", 2, lateArrival, true},
                  {"late", lateArrival, lateArrival + 1}});
  require(largeTimeResult.totalExecutionTime == lateArrival + 1,
          "A valid near-limit schedule must not be rejected by a loose bound.");
  expectConsistent(largeTime, largeTimeResult);
}

void testDeterministicTiesAndRoundRobinArrivals() {
  const std::vector<Process> simultaneous{
      {"second-in-name", 0, 2, 4}, {"first-in-name", 0, 2, 4}};
  for (const auto algorithm :
       {Algorithm::Fcfs, Algorithm::SjfNonPreemptive, Algorithm::Srtf,
        Algorithm::PriorityNonPreemptive, Algorithm::PriorityPreemptive}) {
    const auto result = scheduler::runScheduling(algorithm, simultaneous);
    require(result.executionSegments.front().processId == "second-in-name",
            "Equal keys must be resolved by original input order.");
    expectConsistent(simultaneous, result);
  }

  const auto roundRobin =
      scheduler::runScheduling(Algorithm::RoundRobin, simultaneous, 1);
  expectSegments(roundRobin, {{"second-in-name", 0, 1},
                              {"first-in-name", 1, 2},
                              {"second-in-name", 2, 3},
                              {"first-in-name", 3, 4}});
  expectConsistent(simultaneous, roundRobin);

  const std::vector<Process> unsorted{
      {"later", 3, 1, 0}, {"middle", 2, 1, 0}, {"running", 0, 4, 0}};
  const auto roundRobinUnsorted =
      scheduler::runScheduling(Algorithm::RoundRobin, unsorted, 3);
  expectSegments(roundRobinUnsorted, {{"running", 0, 3},
                                      {"middle", 3, 4},
                                      {"later", 4, 5},
                                      {"running", 5, 6}});
  expectConsistent(unsorted, roundRobinUnsorted);

  const std::vector<Process> outOfOrderFcfs{
      {"arrives-later", 4, 1, 0}, {"arrives-first", 1, 1, 0}};
  const auto fcfs = scheduler::runScheduling(Algorithm::Fcfs, outOfOrderFcfs);
  expectSegments(fcfs, {{"IDLE", 0, 1, true}, {"arrives-first", 1, 2},
                        {"IDLE", 2, 4, true}, {"arrives-later", 4, 5}});
  expectConsistent(outOfOrderFcfs, fcfs);
}

void testValidation() {
  using scheduler::runScheduling;
  expectThrows<std::invalid_argument>(
      [] { runScheduling(Algorithm::Fcfs, {{"", 0, 1, 0}}); },
      "Empty process ID");
  expectThrows<std::invalid_argument>(
      [] {
        runScheduling(Algorithm::Fcfs,
                      {{"P1", 0, 1, 0}, {"P1", 1, 2, 0}});
      },
      "Duplicate process ID");
  expectThrows<std::invalid_argument>(
      [] { runScheduling(Algorithm::Fcfs, {{"P1", -1, 1, 0}}); },
      "Negative arrival time");
  expectThrows<std::invalid_argument>(
      [] { runScheduling(Algorithm::Fcfs, {{"P1", 0, 0, 0}}); },
      "Zero burst time");
  expectThrows<std::invalid_argument>(
      [] { runScheduling(Algorithm::RoundRobin, {{"P1", 0, 1, 0}}, 0); },
      "Zero Round Robin quantum");
  expectThrows<std::invalid_argument>(
      [] { runScheduling(Algorithm::RoundRobin, {{"P1", 0, 1, 0}}, -1); },
      "Negative Round Robin quantum");
  expectThrows<std::invalid_argument>(
      [] {
        runScheduling(Algorithm::Fcfs,
                      {{"P1", 0, std::numeric_limits<int>::max(), 0},
                       {"P2", 0, 1, 0}});
      },
      "Unrepresentable total CPU burst");
  expectThrows<std::invalid_argument>(
      [] {
        runScheduling(Algorithm::Fcfs,
                      {{"P1", std::numeric_limits<int>::max(), 1, 0}});
      },
      "Schedule time overflow");
  expectThrows<std::invalid_argument>(
      [] { runScheduling(static_cast<Algorithm>(99), {}); },
      "Unknown scheduling algorithm");
}

void testLargeWorkload() {
  constexpr int processCount = 10000;
  std::vector<Process> processes;
  processes.reserve(processCount);
  for (int index = 0; index < processCount; ++index) {
    processes.push_back({"P" + std::to_string(index), 0, 1, 0});
  }

  const auto result = scheduler::runScheduling(Algorithm::Fcfs, processes);
  require(result.executionSegments.size() == processes.size(),
          "Large workload must retain each distinct process segment.");
  require(result.totalExecutionTime == processCount,
          "Large workload makespan must equal the total burst duration.");
  require(result.processMetrics.back().completionTime == processCount,
          "The final large-workload process must complete at the makespan.");
  expectConsistent(processes, result);
}

}  // namespace

int main() {
  testSixAlgorithms();
  testArrivalIdleAndEmptyWorkloads();
  testDeterministicTiesAndRoundRobinArrivals();
  testValidation();
  testLargeWorkload();
}
