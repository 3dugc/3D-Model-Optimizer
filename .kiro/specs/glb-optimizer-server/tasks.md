# Implementation Plan: GLB Optimizer Server

## Overview

Implement the GLB model optimization server based on Node.js + Express + TypeScript. Adopt a modular architecture with each optimization component independently encapsulated and coordinated through a pipeline. Use Swagger for API documentation.

## Tasks

- [x] 1. Project Initialization and Base Architecture
  - [x] 1.1 Initialize the Node.js project and configure TypeScript
    - Create package.json and configure TypeScript compilation options
    - Install core dependencies: express, @gltf-transform/core, @gltf-transform/extensions, @gltf-transform/functions
    - Install dev dependencies: typescript, @types/express, vitest, fast-check
    - Configure tsconfig.json
    - _Requirements: 10.1, 10.2_

  - [x] 1.2 Create the project directory structure
    - Create the src/routes, src/components, src/models, src/utils directories
    - Create the entry file src/index.ts
    - _Requirements: 10.1_

  - [x] 1.3 Configure Swagger/OpenAPI
    - Install swagger-ui-express, swagger-jsdoc
    - Create the src/config/swagger.ts configuration file
    - Set up the /api-docs and /api-docs.json endpoints
    - _Requirements: 9.1, 9.2_

- [x] 2. Core Data Models and Interface Definitions
  - [x] 2.1 Define the optimization options interface
    - Create src/models/options.ts
    - Define the OptimizationOptions, SimplifyOptions, DracoOptions, TextureOptions, QuantizeOptions, CleanOptions interfaces
    - _Requirements: 2.1-2.6, 3.1-3.4, 4.1-4.6, 5.1-5.7_

  - [x] 2.2 Define result and statistics interfaces
    - Create src/models/result.ts
    - Define OptimizationResult, OptimizationStepResult, and the per-component statistics interfaces
    - _Requirements: 2.6, 3.5, 4.6, 5.7, 6.2, 7.3, 8.4_

  - [x] 2.3 Define task and error models
    - Create src/models/task.ts and src/models/error.ts
    - Define Task, TaskStatus, ErrorResponse, ERROR_CODES
    - _Requirements: 1.1, 9.3-9.5_

- [x] 3. File Handling and Validation
  - [x] 3.1 Implement the file validation utility
    - Create src/utils/file-validator.ts
    - Implement GLB file format validation and size checking
    - Define the FILE_CONSTRAINTS constant (100MB limit)
    - _Requirements: 1.2, 1.3, 1.5_

  - [ ]* 3.2 Write property tests for file validation
    - **Property 2: Invalid File Rejection**
    - **Validates: Requirements 1.2**

  - [x] 3.3 Implement file storage management
    - Create src/utils/storage.ts
    - Implement temporary file storage and result file management
    - Implement the file cleanup mechanism
    - _Requirements: 1.1, 1.4_

- [x] 4. Checkpoint - Base Architecture Validation
  - Ensure the project can compile and run, and Swagger UI is accessible
  - Ensure all tests pass; if there are problems, ask the user

- [x] 5. Optimization Component Implementation - Resource Cleanup
  - [x] 5.1 Implement the Resource Cleaner component
    - Create src/components/resource-cleaner.ts
    - Use gltf-transform prune() to remove unused resources
    - Return cleanup statistics
    - _Requirements: 7.1, 7.2, 7.3_

  - [ ]* 5.2 Write property tests for resource cleanup
    - **Property 14: Resource Cleanup Effectiveness**
    - **Validates: Requirements 7.1, 7.2**

- [x] 6. Optimization Component Implementation - Mesh Merging
  - [x] 6.1 Implement the Mesh Merger component
    - Create src/components/mesh-merger.ts
    - Use gltf-transform join() to merge meshes with the same material
    - Return merge statistics
    - _Requirements: 6.1, 6.2, 6.3_

  - [ ]* 6.2 Write property tests for mesh merging
    - **Property 12: Mesh Merge Material Preservation**
    - **Property 13: Mesh Merge Count Reduction**
    - **Validates: Requirements 6.1, 6.2**

- [x] 7. Optimization Component Implementation - Mesh Decimation
  - [x] 7.1 Implement the Mesh Simplifier component
    - Create src/components/mesh-simplifier.ts
    - Use @gltf-transform/functions simplify() and meshoptimizer
    - Support target ratio, target count, error threshold, and border preservation
    - Return decimation statistics
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_

  - [ ]* 7.2 Write property tests for mesh decimation
    - **Property 4: Mesh Simplification Target Compliance**
    - **Property 5: Simplification Ratio Validation**
    - **Validates: Requirements 2.1, 2.2, 2.3**

- [x] 8. Optimization Component Implementation - Vector Quantization
  - [x] 8.1 Implement the Vertex Quantizer component
    - Create src/components/vertex-quantizer.ts
    - Use gltf-transform quantize() to perform quantization
    - Support selective quantization of Position, Normal, UV, and Tangent
    - Return quantization statistics
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_

  - [ ]* 8.2 Write property tests for vector quantization
    - **Property 10: Quantization Size Reduction**
    - **Property 11: Selective Quantization**
    - **Validates: Requirements 5.1, 5.6**

- [x] 9. Checkpoint - Core Component Validation
  - Ensure tests for all implemented components pass
  - If there are problems, ask the user

- [x] 10. Optimization Component Implementation - Draco Compression
  - [x] 10.1 Implement the Draco Compressor component
    - Create src/components/draco-compressor.ts
    - Use @gltf-transform/extensions KHR_draco_mesh_compression
    - Support compression levels 0-10, default 7
    - Return compression statistics
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

  - [ ]* 10.2 Write property tests for Draco compression
    - **Property 6: Draco Compression Size Reduction**
    - **Property 7: Draco Compression Level Effect**
    - **Validates: Requirements 3.1, 3.2, 3.3**

- [x] 11. Optimization Component Implementation - Texture Compression
  - [x] 11.1 Implement the Texture Compressor component
    - Create src/components/texture-compressor.ts
    - Use gltf-transform textureCompress() and KHR_texture_basisu
    - Support ETC1S and UASTC modes
    - Return texture compression statistics
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_

  - [ ]* 11.2 Write property tests for texture compression
    - **Property 8: Texture Compression Output Format**
    - **Property 9: Texture Compression Statistics Completeness**
    - **Validates: Requirements 4.1, 4.6**

- [x] 12. Optimization Pipeline Implementation
  - [x] 12.1 Implement the Optimization Pipeline
    - Create src/components/optimization-pipeline.ts
    - Execute in order: clean → merge → simplify → quantize → draco → texture
    - Support any combination of optimization options
    - Implement failure isolation and error reporting
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

  - [ ]* 12.2 Write property tests for the pipeline
    - **Property 15: Pipeline Step Ordering**
    - **Property 16: Pipeline Combination Support**
    - **Property 17: Pipeline Failure Isolation**
    - **Property 18: Pipeline Report Completeness**
    - **Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5**

- [x] 13. Checkpoint - Pipeline Validation
  - Ensure the pipeline can correctly coordinate all components
  - Ensure all tests pass; if there are problems, ask the user

- [x] 14. API Route Implementation
  - [x] 14.1 Implement the file upload endpoint
    - Create src/routes/optimize.ts
    - Implement the POST /api/optimize endpoint
    - Integrate multer to handle file uploads
    - Add Swagger JSDoc annotations
    - _Requirements: 1.1, 1.2, 1.3, 1.5, 9.1_

  - [x] 14.2 Implement the file download endpoint
    - Create src/routes/download.ts
    - Implement the GET /api/download/:taskId endpoint
    - Add Swagger JSDoc annotations
    - _Requirements: 1.4, 9.1_

  - [x] 14.3 Implement the task status endpoint
    - Create src/routes/status.ts
    - Implement the GET /api/status/:taskId endpoint
    - Add Swagger JSDoc annotations
    - _Requirements: 9.1_

  - [x] 14.4 Implement the error handling middleware
    - Create src/middleware/error-handler.ts
    - Unify the error response format
    - Handle the various HTTP status codes
    - _Requirements: 9.3, 9.4, 9.5_

  - [ ]* 14.5 Write property tests for the API
    - **Property 1: Valid File Upload Acceptance**
    - **Property 3: Optimization Output Validity**
    - **Property 19: API Response Format Consistency**
    - **Property 20: API Error Status Codes**
    - **Property 21: API Processing Time Inclusion**
    - **Validates: Requirements 1.1, 1.4, 9.2, 9.3, 9.4, 9.6**

- [x] 15. Server Integration and Startup
  - [x] 15.1 Integrate all routes and middleware
    - Update src/index.ts
    - Configure the Express application
    - Integrate Swagger UI
    - Configure CORS and body parsing
    - _Requirements: 9.1, 9.2, 10.1_

  - [x] 15.2 Add configuration management
    - Create src/config/index.ts
    - Support environment variable configuration
    - Configure parameters such as file size limit and timeout
    - _Requirements: 1.5, 10.1_

- [x] 16. Final Checkpoint - Full Functional Validation
  - Ensure all tests pass
  - Ensure Swagger UI correctly displays all APIs
  - Ensure the end-to-end flow works correctly
  - If there are problems, ask the user

## Notes

- Tasks marked with `*` are optional test tasks that can be skipped to speed up MVP development
- Every task references specific requirement clauses to ensure traceability
- Checkpoint tasks are used for incremental validation
- Property tests verify general correctness properties
- Unit tests verify specific examples and boundary conditions
