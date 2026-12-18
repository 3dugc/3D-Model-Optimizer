/**
 * SSE Progress Route
 *
 * Server-Sent Events endpoint for real-time optimization progress.
 * Client uploads file via POST /api/optimize/stream, receives SSE events
 * for each pipeline step, then a final result event.
 *
 * @module routes/progress
 */

import { Router, Request, Response } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import * as fs from 'fs';
import * as path from 'path';
import { validateGlbBuffer, FILE_CONSTRAINTS } from '../utils/file-validator';
import { getResultFilePath } from '../utils/storage';
import { executePipeline } from '../components/optimization-pipeline';
import {
  convertToGLB,
  isSupportedFormat,
  getFileExtension,
  SUPPORTED_FORMATS,
} from '../components/format-converter';
import { OptimizationOptions, OPTIMIZATION_PRESETS, PresetName } from '../models/options';
import { OptimizationError, ERROR_CODES } from '../models/error';
import { validateOptions } from '../utils/options-validator';
import logger from '../utils/logger';

const router = Router();

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: FILE_CONSTRAINTS.maxSize },
  fileFilter: (_req, file, cb) => {
    const ext = getFileExtension(file.originalname);
    if (!isSupportedFormat(ext)) {
      cb(new OptimizationError(ERROR_CODES.INVALID_FILE, `Unsupported format: ${ext}`, {
        received: ext, expected: SUPPORTED_FORMATS.join(', '),
      }));
      return;
    }
    cb(null, true);
  },
});

/**
 * POST /api/optimize/stream
 * SSE-based optimization with real-time progress events.
 */
router.post(
  '/',
  upload.single('file'),
  async (req: Request, res: Response) => {
    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    const sendEvent = (event: string, data: unknown) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      if (!req.file) {
        sendEvent('error', { code: 'INVALID_FILE', message: 'No file uploaded' });
        res.end();
        return;
      }

      const fileBuffer = req.file.buffer;
      const originalFilename = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
      const ext = getFileExtension(originalFilename);
      const taskId = uuidv4();

      sendEvent('progress', { step: 'upload', status: 'done', message: 'File upload complete' });

      // Create temp directory
      const tempDir = path.join('./temp', taskId);
      if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

      const uploadedFilePath = path.join(tempDir, `input${ext}`);
      fs.writeFileSync(uploadedFilePath, fileBuffer);

      const convertedGlbPath = path.join(tempDir, 'converted.glb');
      let inputGlbPath: string;
      let conversionInfo = { converted: false, originalFormat: ext.toUpperCase().slice(1) } as {
        converted: boolean; originalFormat: string; conversionTime?: number;
      };

      // Convert if needed
      if (ext !== '.glb') {
        sendEvent('progress', { step: 'convert', status: 'start', message: `Converting ${ext.toUpperCase()} → GLB` });
        const conversionResult = await convertToGLB(uploadedFilePath, convertedGlbPath, originalFilename);
        if (!conversionResult.success) {
          sendEvent('error', { code: 'CONVERSION_FAILED', message: conversionResult.error });
          res.end();
          return;
        }
        inputGlbPath = convertedGlbPath;
        conversionInfo = { converted: true, originalFormat: conversionResult.originalFormat, conversionTime: conversionResult.conversionTime };
        sendEvent('progress', { step: 'convert', status: 'done', message: 'Format conversion complete', duration: conversionResult.conversionTime });
      } else {
        const validation = validateGlbBuffer(fileBuffer);
        if (!validation.isValid) {
          sendEvent('error', { code: 'INVALID_FILE', message: validation.errors.join('; ') });
          res.end();
          return;
        }
        inputGlbPath = uploadedFilePath;
      }

      // Parse options (preset or custom)
      let options: OptimizationOptions = {};
      const presetName = req.body.preset as PresetName | undefined;
      if (presetName && OPTIMIZATION_PRESETS[presetName]) {
        options = { ...OPTIMIZATION_PRESETS[presetName] };
      }
      if (req.body.options) {
        try {
          const custom = JSON.parse(req.body.options);
          options = presetName ? { ...options, ...custom } : custom;
        } catch {
          sendEvent('error', { code: 'INVALID_OPTIONS', message: 'Invalid options JSON' });
          res.end();
          return;
        }
      }

      const { sanitized } = validateOptions(options);
      options = sanitized;

      const outputPath = getResultFilePath(taskId);

      // Execute pipeline with progress callback
      const result = await executePipeline(inputGlbPath, outputPath, options, (event) => {
        const stepNames: Record<string, string> = {
          'repair-input': 'Input repair',
          'clean': 'Asset cleanup',
          'merge': 'Mesh merge',
          'simplify': 'Mesh decimation',
          'quantize': 'Vertex quantization',
          'draco': 'Draco compression',
          'texture': 'Texture compression',
          'repair-output': 'Output repair',
        };
        sendEvent('progress', {
          step: event.step,
          stepName: stepNames[event.step] || event.step,
          status: event.status,
          index: event.index,
          total: event.total,
          duration: event.duration,
          error: event.error,
        });
      });

      result.taskId = taskId;
      result.downloadUrl = `/api/download/${taskId}`;

      sendEvent('result', { ...result, conversion: conversionInfo });
      sendEvent('done', { taskId });
      res.end();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error({ error: message }, 'SSE optimize failed');
      sendEvent('error', { code: 'OPTIMIZATION_FAILED', message });
      res.end();
    }
  }
);

export default router;
