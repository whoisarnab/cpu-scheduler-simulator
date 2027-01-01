# CPU Scheduling Simulator

A responsive browser application for exploring CPU scheduling algorithms. The
React interface sends workloads to a C++20 engine compiled to WebAssembly and
runs it in a Web Worker; scheduling results are never fabricated or calculated
in the frontend.

## Screenshots

Screenshots will be added after capturing the WASM-enabled production build.
Without the generated engine assets, the application displays an explicit
initialization error instead of simulated results.

## Features

- Create, edit, remove, and load sample processes with input validation.
- Simulate six scheduling algorithms and inspect process and aggregate metrics.
- Explore the actual execution timeline with a virtualized Gantt chart, playback,
  seeking, and process status indicators.
- Compare all algorithms on the same workload with responsive analytics,
  workload-specific insights, sortable metrics, CSV/JSON export, and printing.
- Use light or dark themes and responsive navigation.
- Build as a static site for GitHub Pages project subpaths.

## Technology

- C++20, CMake, and Emscripten/Embind
- React 18, TypeScript strict mode, Vite, and Tailwind CSS
- Web Workers for non-blocking simulations
- Recharts for analytics
- Vitest and React Testing Library for frontend tests; CTest for native and WASM
  integration tests

## Architecture

- `engine/` holds scheduling types, the six algorithms, native tests, and
  Embind bindings.
- `frontend/src/` contains the React pages and components, shared TypeScript
  types, validation and export services, charts, and worker client.
- `frontend/src/workers/scheduler.worker.ts` loads the generated Emscripten
  module once and marshals requests/results. The engine's calculations remain
  in C++.
- `engine/CMakeLists.txt` supports native builds and an Emscripten target. The
  WASM build stages `scheduler.js` and `scheduler.wasm` under the ignored
  `frontend/public/wasm/` directory; Vite copies them to the site output.
- `frontend/vite.config.ts` uses `VITE_BASE_PATH` for project-site asset paths.
  The app uses in-memory page navigation, so it does not require a nested-route
  refresh fallback.

## Scheduling algorithms

FCFS, SJF non-preemptive, SRTF, priority non-preemptive, priority preemptive,
and Round Robin. Lower priority numbers represent higher priority. Times and
quantums are integer time units; process IDs must be unique and burst times
must be positive. Results include completion, turnaround, waiting, and response
times per process; averages; CPU utilization; throughput; total execution time;
and a timeline with explicit CPU-idle segments. Scheduling ties are resolved
deterministically by arrival time and then original input order.

## Prerequisites

- Node.js 20 or newer and npm
- CMake 3.20 or newer and a C++20 compiler for native development
- Emscripten SDK 3.1.64 for WASM builds and engine-backed simulations

Frontend type checking, tests, and static builds do not require Emscripten.
Running a simulation does require the generated WASM assets.

## Install and run the frontend

```sh
cd frontend
npm ci
npm run dev
```

In another terminal, run the frontend checks and production build:

```sh
cd frontend
npm run typecheck
npm test
npm run build
```

## Native C++ Release build and tests

Run from the repository root:

```sh
cmake -S engine -B engine/build-release -DCMAKE_BUILD_TYPE=Release
cmake --build engine/build-release --parallel
ctest --test-dir engine/build-release --output-on-failure
```

## Emscripten Release build and integration tests

Install the pinned SDK version from the official Emscripten SDK repository:

```sh
git clone --depth 1 --branch 3.1.64 \
  https://github.com/emscripten-core/emsdk.git
cd emsdk
./emsdk install 3.1.64
./emsdk activate 3.1.64
source ./emsdk_env.sh
cd /path/to/cpu-scheduler-simulator
```

Build the engine and generate the frontend runtime assets:

```sh
emcmake cmake -S engine -B engine/build-wasm -DCMAKE_BUILD_TYPE=Release \
  -DCPU_SCHEDULER_BUILD_WASM=ON
cmake --build engine/build-wasm --parallel
```

The WASM CTest suite includes native-module and worker integration checks. The
worker test needs a frontend build with a relative asset base:

```sh
cd frontend
VITE_BASE_PATH=./ npm run build
cd ..
ctest --test-dir engine/build-wasm --output-on-failure
```

Generated build-tree outputs are in `engine/build-wasm/wasm/`. Runtime copies
are staged in `frontend/public/wasm/`, ignored by Git, and included in
`frontend/dist/`. The output and staging locations can be changed with
`CPU_SCHEDULER_WASM_OUTPUT_DIR` and `CPU_SCHEDULER_WASM_ASSET_DIR`.

## GitHub Pages

The workflow in `.github/workflows/deploy-pages.yml` builds/tests the native
engine, WASM module, and frontend, then publishes the static output using the
official GitHub Pages Actions. It runs on pushes to `master` and supports manual
dispatch. The remote repository currently has no default branch; `master` is
the existing local branch. If the repository is initialized with a different
deployment branch, update the workflow trigger to match it.

To enable Pages after the workflow is pushed:

1. Open the repository's **Settings → Pages**.
2. Set **Build and deployment → Source** to **GitHub Actions**.
3. Push to `master` or run the workflow manually from the Actions tab.

No deployment has been performed. The project-site base path is derived from
the repository name in CI. For a local production build, set it explicitly:

```sh
cd frontend
VITE_BASE_PATH=/cpu-scheduler-simulator/ npm run build
```

The live demo is not published yet: `https://<owner>.github.io/<repository>/`.
