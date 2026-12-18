# Requirements Document

## Introduction

This document defines the functional requirements of the GLB model optimization server. The server is a locally deployed Node.js-based service providing a RESTful API for optimizing 3D GLB model files. All dependency libraries are free and open source, and the optimized models are compatible with Unity and the Web.

Core optimization capabilities include:
- Mesh decimation (meshoptimizer simplify)
- Draco geometry compression (google/draco)
- Texture compression (KHR_texture_basisu / Basis Universal)
- Vector quantization (gltf-transform quantize)
- Other optimizations (merging meshes, removing unused resources)

Tech stack:
- Node.js server
- gltf-transform as the core glTF processing library (MIT)
- meshoptimizer (MIT)
- google/draco (Apache 2.0)
- Basis Universal / KTX-Software (Apache 2.0)

## Glossary

- **GLB_Optimizer_Server**: HTTP server providing GLB model optimization services
- **GLB_File**: 3D model file in glTF 2.0 binary format
- **Mesh_Simplifier**: Component that performs mesh decimation using meshoptimizer simplify
- **Draco_Compressor**: Component that compresses geometry data using google/draco
- **Texture_Compressor**: Component that compresses textures using KHR_texture_basisu (Basis Universal)
- **Vertex_Quantizer**: Component that performs vector quantization using gltf-transform quantize
- **Mesh_Merger**: Component that merges meshes with the same material
- **Resource_Cleaner**: Component that removes unused nodes and materials
- **Optimization_Pipeline**: Processing pipeline that coordinates the optimization components

## Requirements

### Requirement 1: File Upload and Download

**User Story:** As a developer, I want to upload GLB files and download the optimized results so that I can integrate them into my workflow.

#### Acceptance Criteria

1. WHEN a user uploads a valid GLB file THEN THE GLB_Optimizer_Server SHALL accept the file and return a task identifier
2. WHEN a user uploads an invalid or corrupted file THEN THE GLB_Optimizer_Server SHALL return a descriptive error message
3. WHEN a user uploads a file exceeding the size limit THEN THE GLB_Optimizer_Server SHALL reject the file and return a size-limit error
4. WHEN an optimization task completes THEN THE GLB_Optimizer_Server SHALL provide an endpoint to download the optimized GLB file
5. THE GLB_Optimizer_Server SHALL support GLB file uploads up to 100MB

### Requirement 2: Mesh Decimation

**User Story:** As a developer, I want to reduce the polygon count of a model so that I can lower the rendering burden while preserving visual quality.

#### Acceptance Criteria

1. WHEN a user requests mesh decimation specifying a target triangle count THEN THE Mesh_Simplifier SHALL use meshoptimizer simplify to reduce the mesh to the specified count
2. WHEN a user requests mesh decimation specifying a target ratio THEN THE Mesh_Simplifier SHALL use meshoptimizer simplify to reduce the mesh face count to the specified ratio
3. WHEN the target ratio specified by the user is outside the valid range (0-1) THEN THE Mesh_Simplifier SHALL return a parameter error
4. THE Mesh_Simplifier SHALL support a lock-border-edges option
5. THE Mesh_Simplifier SHALL support an error threshold control parameter
6. WHEN mesh decimation completes THEN THE Mesh_Simplifier SHALL return statistics of the original triangle count and the decimated triangle count

### Requirement 3: Draco Geometry Compression

**User Story:** As a developer, I want to compress the model's geometry data with Draco so that I can greatly reduce file transfer size.

#### Acceptance Criteria

1. WHEN a user requests Draco compression THEN THE Draco_Compressor SHALL use google/draco to compress geometry data
2. WHEN a user specifies a compression level THEN THE Draco_Compressor SHALL compress at the specified level
3. THE Draco_Compressor SHALL support compression levels 0-10, where 10 is the highest compression ratio
4. THE Draco_Compressor SHALL use compression level 7 by default
5. WHEN Draco compression completes THEN THE Draco_Compressor SHALL return a file size comparison before and after compression
6. IF an error occurs during compression THEN THE Draco_Compressor SHALL return detailed error information and preserve the original data

### Requirement 4: Texture Compression

**User Story:** As a developer, I want to compress textures into KTX2/Basis Universal format so that I get GPU-friendly textures common to Unity and the Web.

#### Acceptance Criteria

1. WHEN a user requests texture compression THEN THE Texture_Compressor SHALL use KHR_texture_basisu to convert textures to Basis Universal format
2. THE Texture_Compressor SHALL support ETC1S encoding mode
3. THE Texture_Compressor SHALL support UASTC encoding mode
4. WHEN the user does not specify an encoding mode THEN THE Texture_Compressor SHALL use ETC1S mode by default
5. THE Texture_Compressor SHALL support quality parameter configuration
6. WHEN texture compression completes THEN THE Texture_Compressor SHALL return compression statistics for each texture
7. WHEN a model contains no textures THEN THE Texture_Compressor SHALL skip texture compression and return a corresponding note

### Requirement 5: Vector Quantization

**User Story:** As a developer, I want to quantize vertex data so that I can reduce file size while retaining sufficient precision.

#### Acceptance Criteria

1. WHEN a user requests vector quantization THEN THE Vertex_Quantizer SHALL perform quantization using gltf-transform quantize
2. THE Vertex_Quantizer SHALL support quantization of Position (vertex coordinates)
3. THE Vertex_Quantizer SHALL support quantization of Normal (normals)
4. THE Vertex_Quantizer SHALL support quantization of UV/TexCoord (texture coordinates)
5. THE Vertex_Quantizer SHALL support quantization of Tangent (tangents)
6. WHEN a user specifies quantization options THEN THE Vertex_Quantizer SHALL quantize only the specified attributes
7. WHEN vector quantization completes THEN THE Vertex_Quantizer SHALL return a data size comparison before and after quantization

### Requirement 6: Mesh Merging

**User Story:** As a developer, I want to merge meshes that use the same material so that I can reduce draw calls and improve rendering performance.

#### Acceptance Criteria

1. WHEN a user requests mesh merging THEN THE Mesh_Merger SHALL merge meshes that use the same material
2. WHEN mesh merging completes THEN THE Mesh_Merger SHALL return mesh count statistics before and after merging
3. IF a model has no mergeable meshes THEN THE Mesh_Merger SHALL return a corresponding note

### Requirement 7: Resource Cleanup

**User Story:** As a developer, I want to remove unused resources from the model so that I can reduce file size.

#### Acceptance Criteria

1. WHEN a user requests resource cleanup THEN THE Resource_Cleaner SHALL remove unused nodes
2. WHEN a user requests resource cleanup THEN THE Resource_Cleaner SHALL remove unused materials
3. WHEN resource cleanup completes THEN THE Resource_Cleaner SHALL return statistics of the removed resources

### Requirement 8: Optimization Pipeline

**User Story:** As a developer, I want to perform multiple optimization operations in one go so that I can simplify my workflow.

#### Acceptance Criteria

1. WHEN a user requests combined optimization THEN THE Optimization_Pipeline SHALL execute the selected optimization steps in order
2. THE Optimization_Pipeline SHALL support any combination of optimization options (decimation, Draco compression, texture compression, vector quantization, mesh merging, resource cleanup)
3. WHEN a step in the pipeline fails THEN THE Optimization_Pipeline SHALL stop execution and return details of the failed step
4. WHEN all optimization steps complete THEN THE Optimization_Pipeline SHALL return a complete optimization report
5. THE Optimization_Pipeline SHALL execute optimizations in a sensible order: resource cleanup → mesh merging → mesh decimation → vector quantization → Draco compression → texture compression

### Requirement 9: API Interface

**User Story:** As a developer, I want to access all functionality through a RESTful API so that I can easily integrate it into existing systems.

#### Acceptance Criteria

1. THE GLB_Optimizer_Server SHALL provide RESTful API endpoints for all optimization operations
2. THE GLB_Optimizer_Server SHALL return responses in JSON format
3. WHEN an API request is missing required parameters THEN THE GLB_Optimizer_Server SHALL return a 400 status code and error details
4. WHEN a requested resource does not exist THEN THE GLB_Optimizer_Server SHALL return a 404 status code
5. WHEN an internal server error occurs THEN THE GLB_Optimizer_Server SHALL return a 500 status code and an error message
6. THE GLB_Optimizer_Server SHALL include processing time information in responses

### Requirement 10: Local Deployment and Open Source Compliance

**User Story:** As a developer, I want the server to be fully locally deployed with all dependencies free and open source, so that I can use it in an offline environment without licensing issues.

#### Acceptance Criteria

1. THE GLB_Optimizer_Server SHALL support fully local deployment with no external network connection required
2. THE GLB_Optimizer_Server SHALL use only free and open source dependency libraries
3. THE GLB_Optimizer_Server SHALL use gltf-transform (MIT) as the core glTF processing library
4. THE GLB_Optimizer_Server SHALL use meshoptimizer (MIT) for mesh decimation
5. THE GLB_Optimizer_Server SHALL use google/draco (Apache 2.0) for geometry compression
6. THE GLB_Optimizer_Server SHALL use Basis Universal / KTX-Software (Apache 2.0) for texture compression
