// Multer configuration for file uploads
import multer from 'multer';
import path from 'path';
import { FILE_CONFIG } from './config.js';

// File filter function
const fileFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  // Check MIME type
  if (!(FILE_CONFIG.ALLOWED_MIME_TYPES as readonly string[]).includes(file.mimetype)) {
    return cb(new Error(`File type ${file.mimetype} is not allowed`));
  }
  
  // Check file extension
  const ext = path.extname(file.originalname).toLowerCase();
  if (!(FILE_CONFIG.ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
    return cb(new Error(`File extension ${ext} is not allowed`));
  }
  
  cb(null, true);
};

// Storage configuration - use temp directory first
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const tempPath = path.join(FILE_CONFIG.STORAGE_PATH, FILE_CONFIG.TEMP_DIR);
    cb(null, tempPath);
  },
  filename: (_req, file, cb) => {
    // Generate temporary filename
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 15);
    const ext = path.extname(file.originalname);
    cb(null, `temp_${timestamp}_${random}${ext}`);
  }
});

// Multer configuration
export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: FILE_CONFIG.MAX_FILE_SIZE,
    files: 5, // Maximum 5 files per request
    fields: 10, // Maximum 10 non-file fields
  }
});

// Error handler for multer errors
export function handleMulterError(error: any): { code: string; message: string } {
  if (error instanceof multer.MulterError) {
    switch (error.code) {
      case 'LIMIT_FILE_SIZE':
        return {
          code: 'FILE_TOO_LARGE',
          message: `File size exceeds limit of ${FILE_CONFIG.MAX_FILE_SIZE / (1024 * 1024)}MB`
        };
      case 'LIMIT_FILE_COUNT':
        return {
          code: 'TOO_MANY_FILES',
          message: 'Too many files uploaded'
        };
      case 'LIMIT_UNEXPECTED_FILE':
        return {
          code: 'UNEXPECTED_FILE',
          message: 'Unexpected file field'
        };
      default:
        return {
          code: 'UPLOAD_ERROR',
          message: error.message || 'File upload error'
        };
    }
  }
  
  if (error.message?.includes('File type') || error.message?.includes('File extension')) {
    return {
      code: 'INVALID_FILE_TYPE',
      message: error.message
    };
  }
  
  return {
    code: 'UPLOAD_ERROR',
    message: error.message || 'Unknown upload error'
  };
}
