cmake_minimum_required(VERSION 3.20)
project(cpu_scheduler_engine LANGUAGES CXX)

option(CPU_SCHEDULER_BUILD_WASM "Build the browser WebAssembly module" OFF)
set(CPU_SCHEDULER_WASM_OUTPUT_DIR
    "${CMAKE_CURRENT_BINARY_DIR}/wasm"
    CACHE PATH "Build directory for generated WebAssembly assets")
set(CPU_SCHEDULER_WASM_ASSET_DIR
    "${CMAKE_CURRENT_SOURCE_DIR}/../frontend/public/wasm"
    CACHE PATH "Frontend public directory used to stage WebAssembly assets")
enable_testing()

add_library(scheduler_engine STATIC src/algorithms/scheduler.cpp)
target_include_directories(scheduler_engine PUBLIC include)
target_compile_features(scheduler_engine PUBLIC cxx_std_20)
set_target_properties(scheduler_engine PROPERTIES CXX_EXTENSIONS OFF)
if(EMSCRIPTEN)
  target_compile_options(scheduler_engine PRIVATE -fexceptions)
endif()

if(EMSCRIPTEN AND CPU_SCHEDULER_BUILD_WASM)
  file(MAKE_DIRECTORY "${CPU_SCHEDULER_WASM_OUTPUT_DIR}")
  add_executable(scheduler_wasm src/wasm_bindings.cpp)
  target_link_libraries(scheduler_wasm PRIVATE scheduler_engine)
  target_link_options(scheduler_wasm PRIVATE
    "-fexceptions"
    "--bind"
    "-sMODULARIZE=1"
    "-sEXPORT_ES6=1"
    "-sENVIRONMENT=web,worker,node"
    "-sALLOW_MEMORY_GROWTH=1"
  )
  target_compile_options(scheduler_wasm PRIVATE -fexceptions)
  set_target_properties(scheduler_wasm PROPERTIES
    OUTPUT_NAME scheduler
    SUFFIX ".js"
    RUNTIME_OUTPUT_DIRECTORY "${CPU_SCHEDULER_WASM_OUTPUT_DIR}"
  )
  add_custom_command(
    TARGET scheduler_wasm
    POST_BUILD
    COMMAND "${CMAKE_COMMAND}" -E make_directory
            "${CPU_SCHEDULER_WASM_ASSET_DIR}"
    COMMAND "${CMAKE_COMMAND}" -E copy_if_different
            "$<TARGET_FILE:scheduler_wasm>"
            "${CPU_SCHEDULER_WASM_ASSET_DIR}/scheduler.js"
    COMMAND "${CMAKE_COMMAND}" -E copy_if_different
            "$<TARGET_FILE_DIR:scheduler_wasm>/scheduler.wasm"
            "${CPU_SCHEDULER_WASM_ASSET_DIR}/scheduler.wasm"
    VERBATIM
  )

  find_program(NODE_EXECUTABLE node)
  if(NODE_EXECUTABLE)
    add_test(
      NAME scheduler_wasm_integration
      COMMAND "${NODE_EXECUTABLE}"
              "${CMAKE_CURRENT_SOURCE_DIR}/tests/wasm_integration.mjs"
              "$<TARGET_FILE:scheduler_wasm>"
    )
    add_test(
      NAME scheduler_worker_integration
      COMMAND "${NODE_EXECUTABLE}"
              "${CMAKE_CURRENT_SOURCE_DIR}/tests/worker_integration.mjs"
              "$<TARGET_FILE:scheduler_wasm>"
              "${CMAKE_CURRENT_SOURCE_DIR}/../frontend/dist"
    )
    set_tests_properties(
      scheduler_wasm_integration scheduler_worker_integration
      PROPERTIES TIMEOUT 120
    )
  else()
    message(WARNING
      "Node.js was not found; Emscripten CTest integration checks are disabled.")
  endif()
elseif(CPU_SCHEDULER_BUILD_WASM)
  message(FATAL_ERROR "CPU_SCHEDULER_BUILD_WASM requires the Emscripten toolchain.")
endif()

if(NOT EMSCRIPTEN)
  add_executable(scheduler_tests tests/scheduler_test.cpp)
  target_link_libraries(scheduler_tests PRIVATE scheduler_engine)
  add_test(NAME scheduler_tests COMMAND scheduler_tests)
endif()
