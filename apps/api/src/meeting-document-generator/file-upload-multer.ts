// Meeting Document Generator - Multer Configuration for File Upload
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { validateMeetingFileType, validateFileSize } from './file-upload-utils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Use temp directory for initial upload
    const tempDir = path.resolve(__dirname, '../../../data/temp');
    cb(null, tempDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename with timestamp
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 15);
    const ext = path.extname(file.originalname);
    const baseName = path.basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9.-]/g, '_')
      .substring(0, 50);
    
    const filename = `${baseName}_${timestamp}_${random}${ext}`;
    cb(null, filename);
  }
});

// File filter for meeting document generator
const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  // Validate file type
  if (!validateMeetingFileType(file.mimetype, file.originalname)) {
    const error = new Error('Invalid file type. Supported types: txt, docx, pdf, mp3, wav, m4a, mp4, webm') as any;
    error.code = 'INVALID_FILE_TYPE';
    return cb(error, false);
  }

  cb(null, true);
};

// Multer configuration
export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB limit for audio files
    files: 10 // Maximum 10 files per upload
  }
});

// Error handler for multer errors
export function handleMulterError(error: any): {
  code: string;
  message: string;
  details?: any;
} {
  switch (error.code) {
    case 'LIMIT_FILE_SIZE':
      return {
        code: 'FILE_TOO_LARGE',
        message: 'File size exceeds the maximum limit of 100MB'
      };
    
    case 'LIMIT_FILE_COUNT':
      return {
        code: 'TOO_MANY_FILES',
        message: 'Maximum 10 files allowed per upload'
      };
    
    case 'LIMIT_UNEXPECTED_FILE':
      return {
        code: 'UNEXPECTED_FILE',
        message: 'Unexpected file field'
      };
    
    case 'INVALID_FILE_TYPE':
      return {
        code: 'INVALID_FILE_TYPE',
        message: error.message || 'Invalid file type'
      };
    
    default:
      return {
        code: 'UPLOAD_ERROR',
        message: error.message || 'File upload failed',
        details: error
      };
  }
}