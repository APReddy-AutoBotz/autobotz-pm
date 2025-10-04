# Attachment Management Implementation

## Overview

This document describes the implementation of task 9.2 "Implement attachment management" which provides comprehensive CRUD operations for file attachments linked to tasks.

## Database Schema Changes

### Updated Attachment Model

```prisma
model Attachment {
  id           String   @id @default(cuid())
  filename     String   // Generated unique filename
  originalName String   // Original filename from user
  filepath     String   // Relative path in storage
  mimetype     String   // MIME type for proper handling
  size         Int      // File size in bytes
  taskId       String?  // Optional task association
  uploadedBy   String   // User who uploaded the file
  description  String?  // Optional description/metadata
  createdAt    DateTime @default(now())

  task Task? @relation(fields: [taskId], references: [id], onDelete: Cascade)

  @@map("attachments")
}
```

**Key Changes:**
- Added `originalName` field to preserve user's filename
- Added `description` field for metadata
- Made `taskId` optional to support unattached files
- Made task relation optional

## Service Layer Implementation

### FileService Class

Located in `apps/api/src/files/service.ts`

#### Core Methods

1. **uploadFile(file, userId, orgId, taskId?, description?)**
   - Validates file type and size
   - Verifies task access if taskId provided
   - Stores file in organized directory structure
   - Creates database record with metadata
   - Returns file info with signed URL

2. **getAttachment(attachmentId, userId, orgId)**
   - Retrieves attachment by ID
   - Enforces organization-scoped access control
   - Returns attachment metadata with signed URL

3. **getTaskAttachments(taskId, userId, orgId)**
   - Lists all attachments for a specific task
   - Verifies user has access to the task
   - Returns array of attachments with signed URLs

4. **updateAttachment(attachmentId, userId, orgId, updates)**
   - Updates attachment metadata (currently description)
   - Enforces permission checks
   - Returns updated attachment info

5. **deleteAttachment(attachmentId, userId, orgId)**
   - Removes attachment from database
   - Deletes physical file from storage
   - Enforces permission checks

6. **getFileForDownload(token, userId, orgId)**
   - Verifies signed URL token
   - Checks file access permissions
   - Returns file data for download

#### Security Features

- **Organization Scoping**: All operations respect organization boundaries
- **Permission Checks**: Users can only access files they uploaded or files attached to tasks they can access
- **Signed URLs**: Secure, time-limited download links
- **File Validation**: Type and size restrictions

## API Routes Implementation

Located in `apps/api/src/files/routes.ts`

### Endpoints

1. **POST /files/upload**
   - Upload file with optional task association
   - Supports multipart/form-data
   - Returns attachment metadata with signed URL

2. **GET /files/attachments/:id**
   - Get attachment metadata by ID
   - Returns attachment info with signed URL

3. **GET /files/tasks/:taskId/attachments**
   - List all attachments for a task
   - Returns array of attachments with count

4. **PATCH /files/attachments/:id**
   - Update attachment description
   - Validates input data

5. **DELETE /files/attachments/:id**
   - Delete attachment and cleanup file
   - Returns success confirmation

6. **GET /files/download/:token**
   - Secure file download endpoint
   - Validates signed URL token
   - Sets appropriate headers for download

7. **GET /files/storage/stats**
   - Get storage statistics (admin feature)
   - Returns total and organization-specific stats

8. **POST /files/storage/cleanup**
   - Cleanup orphaned files (admin feature)
   - Returns count of cleaned files

### Error Handling

- Consistent error response format
- Proper HTTP status codes
- Detailed error messages for debugging
- Request ID tracking for logging

## Validation and Security

### File Validation

Located in `apps/api/src/files/validation.ts`

- **File Type Validation**: Checks MIME type and extension
- **File Size Limits**: Configurable maximum file size
- **Input Sanitization**: Cleans filenames and descriptions

### Multer Configuration

Located in `apps/api/src/files/multer.ts`

- **File Filtering**: Rejects invalid file types
- **Size Limits**: Enforces file size restrictions
- **Temporary Storage**: Uses temp directory for uploads
- **Error Handling**: Proper error messages for upload failures

## Testing Implementation

### Unit Tests

Located in `apps/api/src/files/__tests__/service.test.ts`

- Tests all FileService methods
- Mocks external dependencies
- Covers success and error scenarios
- Validates permission checks

### Route Tests

Located in `apps/api/src/files/__tests__/routes.test.ts`

- Tests all API endpoints
- Validates request/response formats
- Tests error conditions
- Verifies middleware integration

### Integration Tests

Located in `apps/api/src/files/__tests__/attachment-integration.test.ts`

- Tests complete attachment lifecycle
- Validates organization boundaries
- Tests database operations

## Requirements Coverage

### Requirement 6.1: File Attachment to Tasks ✅
- Files can be attached to tasks during upload
- Task association is optional
- Proper validation of task access

### Requirement 6.2: Secure File Download ✅
- Permission checks before download
- Signed URLs for secure access
- Organization-scoped access control

### Requirement 6.4: File Metadata Storage ✅
- Original filename preservation
- File size and type tracking
- Optional descriptions
- Upload timestamp and user tracking

### Requirement 6.5: Attachment Deletion with Cleanup ✅
- Database record removal
- Physical file deletion
- Orphaned file cleanup utility
- Permission-based deletion

## Key Features

1. **Complete CRUD Operations**
   - Create: Upload files with metadata
   - Read: Get attachment info and download files
   - Update: Modify attachment descriptions
   - Delete: Remove attachments and cleanup storage

2. **Security First**
   - Organization-scoped access control
   - Permission checks for all operations
   - Signed URLs for secure downloads
   - File type and size validation

3. **Flexible Task Association**
   - Files can be attached to tasks
   - Files can exist without task association
   - Easy task linking/unlinking

4. **Comprehensive Error Handling**
   - Detailed error messages
   - Proper HTTP status codes
   - Request tracking for debugging

5. **Storage Management**
   - Organized directory structure
   - Orphaned file cleanup
   - Storage statistics tracking

## Usage Examples

### Upload File to Task
```javascript
POST /files/upload
Content-Type: multipart/form-data

{
  file: [binary data],
  taskId: "task_123",
  description: "Project requirements document"
}
```

### Get Task Attachments
```javascript
GET /files/tasks/task_123/attachments

Response:
{
  data: [
    {
      id: "att_123",
      originalName: "requirements.pdf",
      size: 1024,
      signedUrl: { url: "...", expiresAt: "..." }
    }
  ],
  count: 1
}
```

### Download File
```javascript
GET /files/download/signed_token_here

Response: [binary file data]
Headers:
  Content-Type: application/pdf
  Content-Disposition: attachment; filename="requirements.pdf"
```

## Conclusion

The attachment management system provides a complete, secure, and scalable solution for file handling in the AutoBotZ PM platform. It supports all required operations while maintaining strong security boundaries and providing excellent error handling and validation.