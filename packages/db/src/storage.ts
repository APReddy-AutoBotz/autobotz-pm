// File storage abstraction for meeting document generator
// Supports S3, Azure Blob Storage, and local filesystem

export interface StorageConfig {
  provider: 'S3' | 'AZURE_BLOB' | 'LOCAL';
  region?: string;
  bucket?: string;
  container?: string;
  accessKey?: string;
  secretKey?: string;
  connectionString?: string;
  localPath?: string;
  cdnUrl?: string;
}

export interface StorageFile {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  metadata?: Record<string, any>;
  uploadedAt: Date;
}

export interface UploadOptions {
  filename?: string;
  mimeType?: string;
  metadata?: Record<string, any>;
  isPublic?: boolean;
  expiresIn?: number; // seconds
}

export interface PresignedUrlOptions {
  expiresIn?: number; // seconds, default 3600 (1 hour)
  operation?: 'GET' | 'PUT' | 'DELETE';
}

// Abstract storage provider interface
export abstract class StorageProvider {
  protected config: StorageConfig;

  constructor(config: StorageConfig) {
    this.config = config;
  }

  abstract upload(buffer: Buffer, key: string, options?: UploadOptions): Promise<StorageFile>;
  abstract download(key: string): Promise<Buffer>;
  abstract delete(key: string): Promise<void>;
  abstract exists(key: string): Promise<boolean>;
  abstract getPresignedUrl(key: string, options?: PresignedUrlOptions): Promise<string>;
  abstract listFiles(prefix?: string, limit?: number): Promise<StorageFile[]>;
}

// S3 Storage Provider
export class S3StorageProvider extends StorageProvider {
  private s3Client: any;

  constructor(config: StorageConfig) {
    super(config);
    this.initializeS3Client();
  }

  private initializeS3Client(): void {
    // AWS S3 client initialization would go here
    // For now, we'll use a mock implementation
    this.s3Client = {
      upload: async (params: any) => ({ Location: `https://${this.config.bucket}.s3.amazonaws.com/${params.Key}` }),
      getObject: async (params: any) => ({ Body: Buffer.from('mock data') }),
      deleteObject: async (params: any) => ({}),
      headObject: async (params: any) => ({ ContentLength: 1024 }),
      getSignedUrl: async (operation: string, params: any) => `https://presigned-url.example.com/${params.Key}`,
      listObjectsV2: async (params: any) => ({ Contents: [] }),
    };
  }

  async upload(buffer: Buffer, key: string, options: UploadOptions = {}): Promise<StorageFile> {
    const params = {
      Bucket: this.config.bucket,
      Key: key,
      Body: buffer,
      ContentType: options.mimeType || 'application/octet-stream',
      Metadata: options.metadata || {},
      ACL: options.isPublic ? 'public-read' : 'private',
    };

    const result = await this.s3Client.upload(params);
    
    return {
      id: key,
      filename: key,
      originalName: options.filename || key,
      mimeType: options.mimeType || 'application/octet-stream',
      size: buffer.length,
      url: result.Location,
      metadata: options.metadata || {},
      uploadedAt: new Date(),
    };
  }

  async download(key: string): Promise<Buffer> {
    const params = {
      Bucket: this.config.bucket,
      Key: key,
    };

    const result = await this.s3Client.getObject(params);
    return result.Body;
  }

  async delete(key: string): Promise<void> {
    const params = {
      Bucket: this.config.bucket,
      Key: key,
    };

    await this.s3Client.deleteObject(params);
  }

  async exists(key: string): Promise<boolean> {
    try {
      const params = {
        Bucket: this.config.bucket,
        Key: key,
      };
      await this.s3Client.headObject(params);
      return true;
    } catch (error: any) {
      if (error.code === 'NotFound') {
        return false;
      }
      throw error;
    }
  }

  async getPresignedUrl(key: string, options: PresignedUrlOptions = {}): Promise<string> {
    const params = {
      Bucket: this.config.bucket,
      Key: key,
      Expires: options.expiresIn || 3600,
    };

    const operation = options.operation === 'PUT' ? 'putObject' : 'getObject';
    return await this.s3Client.getSignedUrl(operation, params);
  }

  async listFiles(prefix?: string, limit?: number): Promise<StorageFile[]> {
    const params = {
      Bucket: this.config.bucket,
      Prefix: prefix,
      MaxKeys: limit || 1000,
    };

    const result = await this.s3Client.listObjectsV2(params);
    
    return (result.Contents || []).map((item: any) => ({
      id: item.Key,
      filename: item.Key,
      originalName: item.Key.split('/').pop() || item.Key,
      mimeType: 'application/octet-stream',
      size: item.Size,
      url: `https://${this.config.bucket}.s3.amazonaws.com/${item.Key}`,
      uploadedAt: item.LastModified,
    }));
  }
}

// Azure Blob Storage Provider
export class AzureBlobStorageProvider extends StorageProvider {
  private blobClient: any;

  constructor(config: StorageConfig) {
    super(config);
    this.initializeBlobClient();
  }

  private initializeBlobClient(): void {
    // Azure Blob Storage client initialization would go here
    // For now, we'll use a mock implementation
    this.blobClient = {
      uploadBlockBlob: async (containerName: string, blobName: string, data: Buffer) => ({
        url: `https://account.blob.core.windows.net/${containerName}/${blobName}`,
      }),
      downloadBlockBlob: async (containerName: string, blobName: string) => Buffer.from('mock data'),
      deleteBlob: async (containerName: string, blobName: string) => ({}),
      getBlobProperties: async (containerName: string, blobName: string) => ({ contentLength: 1024 }),
      generateBlobSASQueryParameters: async (params: any) => 'sv=2020-08-04&ss=b&srt=sco&sp=r&se=2023-12-31T23:59:59Z&st=2023-01-01T00:00:00Z&spr=https&sig=signature',
      listBlobsFlat: async (containerName: string, options: any) => ({ segment: { blobItems: [] } }),
    };
  }

  async upload(buffer: Buffer, key: string, options: UploadOptions = {}): Promise<StorageFile> {
    const result = await this.blobClient.uploadBlockBlob(
      this.config.container,
      key,
      buffer,
      buffer.length,
      {
        blobHTTPHeaders: {
          blobContentType: options.mimeType || 'application/octet-stream',
        },
        metadata: options.metadata,
      }
    );

    return {
      id: key,
      filename: key,
      originalName: options.filename || key,
      mimeType: options.mimeType || 'application/octet-stream',
      size: buffer.length,
      url: result.url,
      metadata: options.metadata || {},
      uploadedAt: new Date(),
    };
  }

  async download(key: string): Promise<Buffer> {
    return await this.blobClient.downloadBlockBlob(this.config.container, key);
  }

  async delete(key: string): Promise<void> {
    await this.blobClient.deleteBlob(this.config.container, key);
  }

  async exists(key: string): Promise<boolean> {
    try {
      await this.blobClient.getBlobProperties(this.config.container, key);
      return true;
    } catch (error: any) {
      if (error.statusCode === 404) {
        return false;
      }
      throw error;
    }
  }

  async getPresignedUrl(key: string, options: PresignedUrlOptions = {}): Promise<string> {
    const sasToken = await this.blobClient.generateBlobSASQueryParameters({
      containerName: this.config.container,
      blobName: key,
      permissions: options.operation === 'PUT' ? 'w' : 'r',
      expiresOn: new Date(Date.now() + (options.expiresIn || 3600) * 1000),
    });

    return `https://account.blob.core.windows.net/${this.config.container}/${key}?${sasToken}`;
  }

  async listFiles(prefix?: string, limit?: number): Promise<StorageFile[]> {
    const result = await this.blobClient.listBlobsFlat(this.config.container, {
      prefix,
      maxPageSize: limit || 1000,
    });

    return result.segment.blobItems.map((item: any) => ({
      id: item.name,
      filename: item.name,
      originalName: item.name.split('/').pop() || item.name,
      mimeType: item.properties.contentType || 'application/octet-stream',
      size: item.properties.contentLength,
      url: `https://account.blob.core.windows.net/${this.config.container}/${item.name}`,
      uploadedAt: item.properties.lastModified,
    }));
  }
}

// Local File System Provider
export class LocalStorageProvider extends StorageProvider {
  private fs: any;
  private path: any;

  constructor(config: StorageConfig) {
    super(config);
    this.fs = require('fs').promises;
    this.path = require('path');
    this.ensureDirectoryExists();
  }

  private async ensureDirectoryExists(): Promise<void> {
    if (this.config.localPath) {
      await this.fs.mkdir(this.config.localPath, { recursive: true });
    }
  }

  private getFilePath(key: string): string {
    return this.path.join(this.config.localPath || './uploads', key);
  }

  async upload(buffer: Buffer, key: string, options: UploadOptions = {}): Promise<StorageFile> {
    const filePath = this.getFilePath(key);
    const directory = this.path.dirname(filePath);
    
    await this.fs.mkdir(directory, { recursive: true });
    await this.fs.writeFile(filePath, buffer);

    return {
      id: key,
      filename: key,
      originalName: options.filename || key,
      mimeType: options.mimeType || 'application/octet-stream',
      size: buffer.length,
      url: `/uploads/${key}`,
      metadata: options.metadata || {},
      uploadedAt: new Date(),
    };
  }

  async download(key: string): Promise<Buffer> {
    const filePath = this.getFilePath(key);
    return await this.fs.readFile(filePath);
  }

  async delete(key: string): Promise<void> {
    const filePath = this.getFilePath(key);
    await this.fs.unlink(filePath);
  }

  async exists(key: string): Promise<boolean> {
    try {
      const filePath = this.getFilePath(key);
      await this.fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  async getPresignedUrl(key: string, options: PresignedUrlOptions = {}): Promise<string> {
    // For local storage, return direct URL (in production, this would be secured)
    return `/uploads/${key}`;
  }

  async listFiles(prefix?: string, limit?: number): Promise<StorageFile[]> {
    const basePath = this.config.localPath || './uploads';
    const searchPath = prefix ? this.path.join(basePath, prefix) : basePath;
    
    try {
      const files = await this.fs.readdir(searchPath, { withFileTypes: true });
      const results: StorageFile[] = [];
      
      for (const file of files.slice(0, limit || 1000)) {
        if (file.isFile()) {
          const filePath = this.path.join(searchPath, file.name);
          const stats = await this.fs.stat(filePath);
          const key = prefix ? `${prefix}/${file.name}` : file.name;
          
          results.push({
            id: key,
            filename: key,
            originalName: file.name,
            mimeType: 'application/octet-stream',
            size: stats.size,
            url: `/uploads/${key}`,
            uploadedAt: stats.mtime,
          });
        }
      }
      
      return results;
    } catch {
      return [];
    }
  }
}

// Storage factory
export class StorageFactory {
  static create(config: StorageConfig): StorageProvider {
    switch (config.provider) {
      case 'S3':
        return new S3StorageProvider(config);
      case 'AZURE_BLOB':
        return new AzureBlobStorageProvider(config);
      case 'LOCAL':
        return new LocalStorageProvider(config);
      default:
        throw new Error(`Unsupported storage provider: ${config.provider}`);
    }
  }
}

// Default storage configuration
const defaultStorageConfig: StorageConfig = {
  provider: (process.env.STORAGE_PROVIDER as any) || 'LOCAL',
  localPath: process.env.STORAGE_LOCAL_PATH || './uploads',
};

// Export default storage instance
export const storage = StorageFactory.create(defaultStorageConfig);

// Utility functions for meeting document generator
export class DocumentStorageService {
  private storage: StorageProvider;

  constructor(storageProvider?: StorageProvider) {
    this.storage = storageProvider || storage;
  }

  // Upload transcript file
  async uploadTranscript(buffer: Buffer, filename: string, mimeType: string): Promise<StorageFile> {
    const key = `transcripts/${Date.now()}-${filename}`;
    return await this.storage.upload(buffer, key, {
      filename,
      mimeType,
      metadata: { type: 'transcript' },
    });
  }

  // Upload document file
  async uploadDocument(buffer: Buffer, filename: string, mimeType: string): Promise<StorageFile> {
    const key = `documents/${Date.now()}-${filename}`;
    return await this.storage.upload(buffer, key, {
      filename,
      mimeType,
      metadata: { type: 'document' },
    });
  }

  // Upload generated document
  async uploadGeneratedDocument(buffer: Buffer, filename: string, documentId: string): Promise<StorageFile> {
    const key = `generated/${documentId}/${filename}`;
    return await this.storage.upload(buffer, key, {
      filename,
      mimeType: 'application/pdf',
      metadata: { type: 'generated', documentId },
    });
  }

  // Get download URL for file
  async getDownloadUrl(key: string, expiresIn: number = 3600): Promise<string> {
    return await this.storage.getPresignedUrl(key, { expiresIn, operation: 'GET' });
  }

  // Delete file
  async deleteFile(key: string): Promise<void> {
    await this.storage.delete(key);
  }

  // Check if file exists
  async fileExists(key: string): Promise<boolean> {
    return await this.storage.exists(key);
  }
}

export const documentStorageService = new DocumentStorageService();