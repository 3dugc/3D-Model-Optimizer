# Design Document: GLB Optimizer Server

## Overview

GLB Optimizer Server is a locally deployed Node.js-based service providing a RESTful API for optimizing 3D GLB model files. The server adopts a modular architecture, encapsulating each optimization capability as an independent component coordinated by an optimization pipeline.

### Core Design Principles

1. **Modularity**: Each optimization capability is independently encapsulated for easy maintenance and extension
2. **Composability**: Supports any combination of optimization options
3. **Open source compliance**: All dependencies are free and open source libraries
4. **Cross-platform compatibility**: Optimization results are compatible with Unity and the Web

### Tech Stack

- **Runtime**: Node.js
- **Web framework**: Express + swagger-ui-express + swagger-jsdoc
- **API docs**: OpenAPI 3.0 (Swagger)
- **Core libraries**: @gltf-transform/core, @gltf-transform/extensions, @gltf-transform/functions
- **Mesh decimation**: meshoptimizer (via @gltf-transform/functions)
- **Geometry compression**: draco3d (via @gltf-transform/extensions)
- **Texture compression**: sharp + @gltf-transform/functions (KTX2/Basis Universal)
- **Optional cache**: Redis (ioredis)
- **Optional cloud storage**: Tencent Cloud COS (cos-nodejs-sdk-v5)

## Architecture

```mermaid
graph TB
    subgraph "HTTP Layer"
        API[Express API Server]
        Upload[File Upload Handler]
        Download[File Download Handler]
    end

    subgraph "Core Processing"
        Pipeline[Optimization Pipeline]
        DocIO[Document I/O]
    end

    subgraph "Optimization Components"
        Simplify[Mesh Simplifier]
        Draco[Draco Compressor]
        Texture[Texture Compressor]
        Quantize[Vertex Quantizer]
        Merge[Mesh Merger]
        Clean[Resource Cleaner]
    end

    subgraph "Storage"
        TempStore[Temporary File Storage]
        ResultStore[Result Storage]
    end

    API --> Upload
    API --> Download
    Upload --> DocIO
    DocIO --> Pipeline
    Pipeline --> Simplify
    Pipeline --> Draco
    Pipeline --> Texture
    Pipeline --> Quantize
    Pipeline --> Merge
    Pipeline --> Clean
    Pipeline --> ResultStore
    Download --> ResultStore
    Upload --> TempStore
```

### Request Processing Flow

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant Pipeline
    participant Components
    participant Storage

    Client->>API: POST /optimize (GLB file + options)
    API->>Storage: Save uploaded file
    API->>Pipeline: Start optimization
    
    loop For each enabled optimization
        Pipeline->>Components: Execute optimization
        Components-->>Pipeline: Return result + stats
    end
    
    Pipeline->>Storage: Save optimized file
    Pipeline-->>API: Return task result
    API-->>Client: Return download URL + stats
    
    Client->>API: GET /download/:taskId
    API->>Storage: Retrieve file
    API-->>Client: Return optimized GLB
```

## Components and Interfaces

### 1. API Server (Express + Swagger)

```typescript
// API route definitions
interface APIRoutes {
  // Upload a file and optimize it
  'POST /api/optimize': {
    body: FormData; // file + options JSON
    response: OptimizationResult;
  };
  
  // Download the optimized file
  'GET /api/download/:taskId': {
    params: { taskId: string };
    response: Buffer; // GLB binary
  };
  
  // Get task status
  'GET /api/status/:taskId': {
    params: { taskId: string };
    response: TaskStatus;
  };
  
  // Swagger UI
  'GET /api-docs': {
    response: 'Swagger UI HTML';
  };
  
  // OpenAPI JSON
  'GET /api-docs.json': {
    response: 'OpenAPI 3.0 Specification';
  };
}
```

### OpenAPI Configuration

```typescript
// swagger.config.ts
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'GLB Optimizer Server API',
      version: '1.0.0',
      description: 'RESTful API for optimizing GLB 3D model files',
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: 'Local development server',
      },
    ],
  },
  apis: ['./src/routes/*.ts'], // Files containing JSDoc annotations
};
```

### API Endpoint JSDoc Example

```typescript
/**
 * @openapi
 * /api/optimize:
 *   post:
 *     summary: Upload and optimize a GLB file
 *     tags: [Optimization]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: GLB file to optimize
 *               options:
 *                 type: string
 *                 description: JSON string of optimization options
 *     responses:
 *       200:
 *         description: Optimization successful
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/OptimizationResult'
 *       400:
 *         description: Invalid file or options
 *       413:
 *         description: File too large
 */
```

### 2. Optimization Options Interface

```typescript
interface OptimizationOptions {
  // Mesh decimation options
  simplify?: {
    enabled: boolean;
    targetRatio?: number;        // 0.1 - 1.0, target ratio
    targetCount?: number;        // target triangle count
    error?: number;              // error threshold (0.0 - 1.0)
    lockBorder?: boolean;        // preserve border edges
  };

  // Draco compression options
  draco?: {
    enabled: boolean;
    compressionLevel?: number;   // 0-10, default 7
    quantizePosition?: number;   // position quantization bits
    quantizeNormal?: number;     // normal quantization bits
    quantizeTexcoord?: number;   // UV quantization bits
  };

  // Texture compression options
  texture?: {
    enabled: boolean;
    mode?: 'ETC1S' | 'UASTC';   // default ETC1S
    quality?: number;           // quality parameter
    slots?: string[];           // texture slots to compress
  };

  // Vector quantization options
  quantize?: {
    enabled: boolean;
    quantizePosition?: boolean;  // quantize position coordinates
    quantizeNormal?: boolean;    // quantize normals
    quantizeTexcoord?: boolean;  // quantize UVs
    quantizeColor?: boolean;     // quantize vertex colors
  };

  // Mesh merge options
  merge?: {
    enabled: boolean;
  };

  // Resource cleanup options
  clean?: {
    enabled: boolean;
    removeUnusedNodes?: boolean;
    removeUnusedMaterials?: boolean;
    removeUnusedTextures?: boolean;
  };
}
```

### 3. Optimization Result Interface

```typescript
interface OptimizationResult {
  taskId: string;
  success: boolean;
  downloadUrl: string;
  processingTime: number;       // milliseconds
  
  originalSize: number;         // original file size (bytes)
  optimizedSize: number;        // optimized file size (bytes)
  compressionRatio: number;     // compression ratio
  
  steps: OptimizationStepResult[];
}

interface OptimizationStepResult {
  step: string;                 // step name
  success: boolean;
  duration: number;             // time spent (ms)
  stats: Record<string, any>;   // step-specific statistics
  error?: string;               // error message
}
```

### 4. Mesh Simplifier Component

```typescript
interface MeshSimplifier {
  /**
   * Perform mesh decimation using meshoptimizer
   * @param document - gltf-transform Document
   * @param options - decimation options
   * @returns decimation statistics
   */
  simplify(
    document: Document,
    options: SimplifyOptions
  ): Promise<SimplifyStats>;
}

interface SimplifyOptions {
  targetRatio?: number;    // target ratio (0.1 - 1.0)
  targetCount?: number;    // target triangle count
  error?: number;          // error threshold
  lockBorder?: boolean;    // preserve border edges
}

interface SimplifyStats {
  originalTriangles: number;
  simplifiedTriangles: number;
  reductionRatio: number;
  meshesProcessed: number;
}
```

### 5. Draco Compressor Component

```typescript
interface DracoCompressor {
  /**
   * Compress geometry data using Draco
   * @param document - gltf-transform Document
   * @param options - compression options
   * @returns compression statistics
   */
  compress(
    document: Document,
    options: DracoOptions
  ): Promise<DracoStats>;
}

interface DracoOptions {
  compressionLevel?: number;    // 0-10, default 7
  quantizePosition?: number;    // position quantization bits
  quantizeNormal?: number;      // normal quantization bits
  quantizeTexcoord?: number;    // UV quantization bits
}

interface DracoStats {
  meshesCompressed: number;
  originalSize: number;
  compressedSize: number;
  compressionRatio: number;
}
```

### 6. Texture Compressor Component

```typescript
interface TextureCompressor {
  /**
   * Compress textures using Basis Universal
   * @param document - gltf-transform Document
   * @param options - compression options
   * @returns compression statistics
   */
  compress(
    document: Document,
    options: TextureOptions
  ): Promise<TextureStats>;
}

interface TextureOptions {
  mode?: 'ETC1S' | 'UASTC';    // encoding mode
  quality?: number;            // quality parameter
  slots?: string[];            // texture slots
}

interface TextureStats {
  texturesProcessed: number;
  originalSize: number;
  compressedSize: number;
  compressionRatio: number;
  details: TextureDetail[];
}

interface TextureDetail {
  name: string;
  originalFormat: string;
  originalSize: number;
  compressedSize: number;
}
```

### 7. Vertex Quantizer Component

```typescript
interface VertexQuantizer {
  /**
   * Perform vector quantization using gltf-transform quantize
   * @param document - gltf-transform Document
   * @param options - quantization options
   * @returns quantization statistics
   */
  quantize(
    document: Document,
    options: QuantizeOptions
  ): Promise<QuantizeStats>;
}

interface QuantizeOptions {
  quantizePosition?: boolean;
  quantizeNormal?: boolean;
  quantizeTexcoord?: boolean;
  quantizeColor?: boolean;
}

interface QuantizeStats {
  attributesQuantized: string[];
  originalSize: number;
  quantizedSize: number;
  reductionRatio: number;
}
```

### 8. Mesh Merger Component

```typescript
interface MeshMerger {
  /**
   * Merge meshes that use the same material
   * @param document - gltf-transform Document
   * @returns merge statistics
   */
  merge(document: Document): Promise<MergeStats>;
}

interface MergeStats {
  originalMeshCount: number;
  mergedMeshCount: number;
  meshesReduced: number;
}
```

### 9. Resource Cleaner Component

```typescript
interface ResourceCleaner {
  /**
   * Remove unused resources
   * @param document - gltf-transform Document
   * @param options - cleanup options
   * @returns cleanup statistics
   */
  clean(
    document: Document,
    options: CleanOptions
  ): Promise<CleanStats>;
}

interface CleanOptions {
  removeUnusedNodes?: boolean;
  removeUnusedMaterials?: boolean;
  removeUnusedTextures?: boolean;
}

interface CleanStats {
  nodesRemoved: number;
  materialsRemoved: number;
  texturesRemoved: number;
}
```

### 10. Optimization Pipeline

```typescript
interface OptimizationPipeline {
  /**
   * Execute the optimization pipeline
   * @param inputPath - input GLB file path
   * @param outputPath - output GLB file path
   * @param options - optimization options
   * @returns optimization result
   */
  execute(
    inputPath: string,
    outputPath: string,
    options: OptimizationOptions
  ): Promise<OptimizationResult>;
}

// Optimization step execution order
const OPTIMIZATION_ORDER = [
  'clean',      // 1. Resource cleanup
  'merge',      // 2. Mesh merging
  'simplify',   // 3. Mesh decimation
  'quantize',   // 4. Vector quantization
  'draco',      // 5. Draco compression
  'texture',    // 6. Texture compression
] as const;
```

## Data Models

### Task Model

```typescript
interface Task {
  id: string;                    // UUID
  status: TaskStatus;
  createdAt: Date;
  completedAt?: Date;
  
  inputFile: string;             // input file path
  outputFile?: string;           // output file path
  options: OptimizationOptions;
  
  result?: OptimizationResult;
  error?: string;
}

type TaskStatus = 'pending' | 'processing' | 'completed' | 'failed';
```

### File Validation

```typescript
interface FileValidation {
  isValid: boolean;
  fileSize: number;
  mimeType: string;
  errors: string[];
}

const FILE_CONSTRAINTS = {
  maxSize: 100 * 1024 * 1024,    // 100MB
  allowedMimeTypes: ['model/gltf-binary'],
  allowedExtensions: ['.glb'],
};
```

### Error Response

```typescript
interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, any>;
  };
}

// Error codes
const ERROR_CODES = {
  INVALID_FILE: 'INVALID_FILE',
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
  INVALID_OPTIONS: 'INVALID_OPTIONS',
  OPTIMIZATION_FAILED: 'OPTIMIZATION_FAILED',
  TASK_NOT_FOUND: 'TASK_NOT_FOUND',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;
```



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Valid File Upload Acceptance

*For any* valid GLB file within size limits, uploading it to the server SHALL return a valid task identifier (UUID format) and the task SHALL be retrievable.

**Validates: Requirements 1.1**

### Property 2: Invalid File Rejection

*For any* invalid file (non-GLB format, corrupted binary, empty file), uploading it to the server SHALL return an error response with appropriate error code and descriptive message.

**Validates: Requirements 1.2**

### Property 3: Optimization Output Validity

*For any* valid GLB file that completes optimization successfully, the output file SHALL be a valid GLB file that can be parsed without errors.

**Validates: Requirements 1.4**

### Property 4: Mesh Simplification Target Compliance

*For any* valid GLB model with meshes and any target ratio in range (0.1, 1.0], after simplification the resulting triangle count SHALL be less than or equal to (original count × target ratio × (1 + error tolerance)).

**Validates: Requirements 2.1, 2.2**

### Property 5: Simplification Ratio Validation

*For any* target ratio outside the valid range (0, 1], the simplifier SHALL reject the request with a parameter error.

**Validates: Requirements 2.3**

### Property 6: Draco Compression Size Reduction

*For any* valid GLB model with geometry data, after Draco compression the compressed geometry size SHALL be less than or equal to the original geometry size.

**Validates: Requirements 3.1**

### Property 7: Draco Compression Level Effect

*For any* valid GLB model, higher Draco compression levels SHALL produce smaller or equal file sizes compared to lower compression levels (monotonic relationship).

**Validates: Requirements 3.2, 3.3**

### Property 8: Texture Compression Output Format

*For any* valid GLB model with textures, after texture compression all processed textures SHALL use the KHR_texture_basisu extension.

**Validates: Requirements 4.1**

### Property 9: Texture Compression Statistics Completeness

*For any* texture compression operation on a model with N textures, the returned statistics SHALL contain exactly N texture detail entries with size information.

**Validates: Requirements 4.6**

### Property 10: Quantization Size Reduction

*For any* valid GLB model with vertex attributes, after quantization the total accessor data size SHALL be less than or equal to the original size.

**Validates: Requirements 5.1**

### Property 11: Selective Quantization

*For any* quantization request with specific attributes enabled, only those attributes SHALL be quantized while others remain unchanged.

**Validates: Requirements 5.6**

### Property 12: Mesh Merge Material Preservation

*For any* valid GLB model, after mesh merging the set of unique materials used SHALL remain unchanged (materials are preserved, only mesh count changes).

**Validates: Requirements 6.1**

### Property 13: Mesh Merge Count Reduction

*For any* valid GLB model with multiple meshes sharing materials, after merging the mesh count SHALL be less than or equal to the original count.

**Validates: Requirements 6.2**

### Property 14: Resource Cleanup Effectiveness

*For any* valid GLB model with unused resources, after cleanup the model SHALL contain no unreferenced nodes, materials, or textures.

**Validates: Requirements 7.1, 7.2**

### Property 15: Pipeline Step Ordering

*For any* optimization request with multiple steps enabled, the steps SHALL execute in the defined order: clean → merge → simplify → quantize → draco → texture.

**Validates: Requirements 8.1, 8.5**

### Property 16: Pipeline Combination Support

*For any* valid combination of optimization options (any subset of available optimizations), the pipeline SHALL complete successfully without errors.

**Validates: Requirements 8.2**

### Property 17: Pipeline Failure Isolation

*For any* pipeline execution where step N fails, steps N+1 and beyond SHALL NOT execute, and the error response SHALL identify step N as the failure point.

**Validates: Requirements 8.3**

### Property 18: Pipeline Report Completeness

*For any* successful pipeline execution with K enabled steps, the result SHALL contain exactly K step results with timing and statistics.

**Validates: Requirements 8.4**

### Property 19: API Response Format Consistency

*For any* API request (success or failure), the response SHALL be valid JSON with the defined schema structure.

**Validates: Requirements 9.2**

### Property 20: API Error Status Codes

*For any* API request with missing required parameters, the response status code SHALL be 400. *For any* request for non-existent resources, the status code SHALL be 404.

**Validates: Requirements 9.3, 9.4**

### Property 21: API Processing Time Inclusion

*For any* successful optimization request, the response SHALL include a non-negative processingTime field in milliseconds.

**Validates: Requirements 9.6**

## Error Handling

### Error Categories

| Category | HTTP Status | Error Code | Description |
|----------|-------------|------------|-------------|
| File validation error | 400 | INVALID_FILE | Invalid or corrupted file format |
| File size error | 413 | FILE_TOO_LARGE | File exceeds the 100MB limit |
| Parameter error | 400 | INVALID_OPTIONS | Invalid optimization parameters |
| Resource not found | 404 | TASK_NOT_FOUND | Task ID does not exist |
| Optimization failed | 500 | OPTIMIZATION_FAILED | An error occurred during optimization |
| Server error | 500 | INTERNAL_ERROR | Unexpected server error |

### Error Response Format

```typescript
{
  success: false,
  error: {
    code: string,        // error code
    message: string,     // user-friendly error description
    details?: {          // optional detailed information
      step?: string,     // failed optimization step
      field?: string,    // invalid parameter field
      expected?: string, // expected value/format
      received?: string  // value actually received
    }
  }
}
```

### Error Recovery Strategies

1. **File validation failure**: Return an error immediately without performing any processing
2. **Parameter validation failure**: Return detailed parameter error information indicating which parameter is invalid
3. **Optimization step failure**: Stop the pipeline, return information about the failed step, and clean up temporary files
4. **Server error**: Log detailed information, return a generic error message, and clean up resources

### Timeout Handling

- File upload timeout: 30 seconds
- Single optimization step timeout: 5 minutes
- Overall processing timeout: 30 minutes

## Testing Strategy

### Testing Approach

This project adopts a dual testing strategy:

1. **Unit tests**: Verify specific examples, boundary conditions, and error handling
2. **Property tests**: Verify general properties across all inputs

The two testing approaches complement each other and together provide comprehensive test coverage.

### Property Testing Configuration

- **Testing library**: fast-check (TypeScript property testing library)
- **Minimum iterations**: 100 runs per property test
- **Tag format**: `Feature: glb-optimizer-server, Property {number}: {property_text}`

### Test Generators

The following test data generators need to be implemented:

```typescript
// GLB file generator
const validGlbArbitrary: fc.Arbitrary<Buffer>;
const invalidFileArbitrary: fc.Arbitrary<Buffer>;

// Optimization options generator
const simplifyOptionsArbitrary: fc.Arbitrary<SimplifyOptions>;
const dracoOptionsArbitrary: fc.Arbitrary<DracoOptions>;
const textureOptionsArbitrary: fc.Arbitrary<TextureOptions>;
const quantizeOptionsArbitrary: fc.Arbitrary<QuantizeOptions>;
const pipelineOptionsArbitrary: fc.Arbitrary<OptimizationOptions>;

// Parameter range generator
const validRatioArbitrary: fc.Arbitrary<number>;  // 0.1 - 1.0
const invalidRatioArbitrary: fc.Arbitrary<number>; // < 0 or > 1
const compressionLevelArbitrary: fc.Arbitrary<number>; // 0 - 10
```

### Unit Test Coverage

Unit tests should cover:

1. **API endpoint tests**
   - File upload success/failure scenarios
   - Download endpoint returns the file correctly
   - Status queries return correct information

2. **Component integration tests**
   - Integration of each optimization component with gltf-transform
   - Pipeline component coordination

3. **Boundary condition tests**
   - Empty model handling
   - Texture compression on models without textures
   - Merge operations on models with no mergeable meshes
   - File size boundaries (close to 100MB)

4. **Error handling tests**
   - Response formats for each error category
   - Error recovery and resource cleanup

### Property Test Coverage

Each Correctness Property corresponds to one property test:

| Property | Test description |
|----------|----------|
| Property 1 | Valid file upload returns a valid task ID |
| Property 2 | Invalid file upload returns an error |
| Property 3 | Optimization output is a valid GLB |
| Property 4 | Decimation result meets the target |
| Property 5 | Invalid ratio is rejected |
| Property 6 | Draco compression reduces file size |
| Property 7 | Compression level monotonicity |
| Property 8 | Textures use the correct extension |
| Property 9 | Texture statistics completeness |
| Property 10 | Quantization reduces data size |
| Property 11 | Selective quantization is correct |
| Property 12 | Merging preserves materials |
| Property 13 | Merging reduces mesh count |
| Property 14 | Cleanup removes unused resources |
| Property 15 | Pipeline order is correct |
| Property 16 | Arbitrary combination support |
| Property 17 | Failure isolation is correct |
| Property 18 | Report completeness |
| Property 19 | Response format consistency |
| Property 20 | Error status codes are correct |
| Property 21 | Processing time is included |

### Test File Structure

```
tests/
├── unit/
│   ├── api.test.ts
│   ├── simplifier.test.ts
│   ├── draco.test.ts
│   ├── texture.test.ts
│   ├── quantizer.test.ts
│   ├── merger.test.ts
│   ├── cleaner.test.ts
│   └── pipeline.test.ts
├── property/
│   ├── generators/
│   │   ├── glb.generator.ts
│   │   └── options.generator.ts
│   ├── upload.property.ts
│   ├── simplify.property.ts
│   ├── draco.property.ts
│   ├── texture.property.ts
│   ├── quantize.property.ts
│   ├── merge.property.ts
│   ├── clean.property.ts
│   ├── pipeline.property.ts
│   └── api.property.ts
└── fixtures/
    ├── valid-model.glb
    ├── model-with-textures.glb
    └── complex-model.glb
```
