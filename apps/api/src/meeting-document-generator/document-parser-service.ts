// Meeting Document Generator - Document Parser Service
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

// Import parsing libraries
import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import { detect } from 'chardet';
import iconv from 'iconv-lite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface ParsedContent {
  text: string;
  metadata: {
    pageCount?: number;
    wordCount: number;
    characterCount: number;
    encoding?: string;
    language?: string;
    extractionMethod: string;
    confidence: number;
  };
  sections?: ParsedSection[];
  error?: string;
}

export interface ParsedSection {
  title: string;
  content: string;
  level: number;
  pageNumber?: number;
}

export class DocumentParserService {
  
  // Parse document based on file type
  async parseDocument(filePath: string, mimeType: string, originalName: string): Promise<ParsedContent> {
    try {
      const fileBuffer = await fs.readFile(filePath);
      
      switch (mimeType) {
        case 'application/pdf':
          return await this.parsePDF(fileBuffer);
        
        case 'application/msword':
        case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
          return await this.parseDOCX(fileBuffer);
        
        case 'text/plain':
          return await this.parseTextFile(fileBuffer, originalName);
        
        default:
          // Try to parse as text if unknown type
          return await this.parseTextFile(fileBuffer, originalName);
      }
    } catch (error: any) {
      return {
        text: '',
        metadata: {
          wordCount: 0,
          characterCount: 0,
          extractionMethod: 'error',
          confidence: 0
        },
        error: `Failed to parse document: ${error.message}`
      };
    }
  }

  // Parse PDF files
  private async parsePDF(buffer: Buffer): Promise<ParsedContent> {
    try {
      const data = await pdfParse(buffer, {
        // Options for better text extraction
        normalizeWhitespace: true,
        disableCombineTextItems: false
      });

      const text = data.text;
      const sections = this.extractSectionsFromText(text);
      
      return {
        text,
        metadata: {
          pageCount: data.numpages,
          wordCount: this.countWords(text),
          characterCount: text.length,
          extractionMethod: 'pdf-parse',
          confidence: this.calculateExtractionConfidence(text, data.numpages)
        },
        sections
      };
    } catch (error: any) {
      // Fallback: try to extract text using alternative method
      try {
        const fallbackText = await this.fallbackPDFExtraction(buffer);
        return {
          text: fallbackText,
          metadata: {
            wordCount: this.countWords(fallbackText),
            characterCount: fallbackText.length,
            extractionMethod: 'pdf-fallback',
            confidence: 0.5
          },
          error: `Primary PDF extraction failed, used fallback: ${error.message}`
        };
      } catch (fallbackError: any) {
        throw new Error(`PDF parsing failed: ${error.message}. Fallback also failed: ${fallbackError.message}`);
      }
    }
  }

  // Parse DOCX files
  private async parseDOCX(buffer: Buffer): Promise<ParsedContent> {
    try {
      const result = await mammoth.extractRawText(buffer);
      const text = result.value;
      const sections = this.extractSectionsFromText(text);
      
      // Check for conversion warnings
      const hasWarnings = result.messages && result.messages.length > 0;
      const confidence = hasWarnings ? 0.8 : 0.95;
      
      return {
        text,
        metadata: {
          wordCount: this.countWords(text),
          characterCount: text.length,
          extractionMethod: 'mammoth',
          confidence
        },
        sections,
        error: hasWarnings ? `Conversion warnings: ${result.messages.map(m => m.message).join(', ')}` : undefined
      };
    } catch (error: any) {
      // Try alternative extraction method
      try {
        const fallbackResult = await mammoth.convertToHtml(buffer);
        const htmlText = this.stripHtmlTags(fallbackResult.value);
        
        return {
          text: htmlText,
          metadata: {
            wordCount: this.countWords(htmlText),
            characterCount: htmlText.length,
            extractionMethod: 'mammoth-html-fallback',
            confidence: 0.7
          },
          error: `Primary DOCX extraction failed, used HTML fallback: ${error.message}`
        };
      } catch (fallbackError: any) {
        throw new Error(`DOCX parsing failed: ${error.message}. Fallback also failed: ${fallbackError.message}`);
      }
    }
  }

  // Parse text files with encoding detection
  private async parseTextFile(buffer: Buffer, filename: string): Promise<ParsedContent> {
    try {
      // Detect encoding
      const detectedEncoding = detect(buffer);
      const encoding = detectedEncoding || 'utf8';
      
      // Convert to UTF-8 if needed
      let text: string;
      if (encoding.toLowerCase() === 'utf8' || encoding.toLowerCase() === 'utf-8') {
        text = buffer.toString('utf8');
      } else {
        text = iconv.decode(buffer, encoding);
      }
      
      // Clean up text
      text = this.cleanupText(text);
      const sections = this.extractSectionsFromText(text);
      
      return {
        text,
        metadata: {
          wordCount: this.countWords(text),
          characterCount: text.length,
          encoding,
          extractionMethod: 'text-file',
          confidence: 0.99
        },
        sections
      };
    } catch (error: any) {
      // Fallback to UTF-8
      try {
        const fallbackText = buffer.toString('utf8');
        const cleanText = this.cleanupText(fallbackText);
        
        return {
          text: cleanText,
          metadata: {
            wordCount: this.countWords(cleanText),
            characterCount: cleanText.length,
            encoding: 'utf8-fallback',
            extractionMethod: 'text-file-fallback',
            confidence: 0.6
          },
          error: `Encoding detection failed, used UTF-8 fallback: ${error.message}`
        };
      } catch (fallbackError: any) {
        throw new Error(`Text file parsing failed: ${error.message}. UTF-8 fallback also failed: ${fallbackError.message}`);
      }
    }
  }

  // Fallback PDF extraction method
  private async fallbackPDFExtraction(buffer: Buffer): Promise<string> {
    // This is a simplified fallback - in production, you might use other libraries
    // like pdf2pic + OCR, or pdf-poppler
    const text = buffer.toString('utf8');
    
    // Try to extract readable text from the buffer
    const readableText = text.replace(/[^\x20-\x7E\n\r\t]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    
    if (readableText.length < 50) {
      throw new Error('No readable text found in PDF');
    }
    
    return readableText;
  }

  // Extract sections from text based on common patterns
  private extractSectionsFromText(text: string): ParsedSection[] {
    const sections: ParsedSection[] = [];
    const lines = text.split('\n');
    
    let currentSection: ParsedSection | null = null;
    let currentContent: string[] = [];
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // Skip empty lines
      if (!line) {
        if (currentContent.length > 0) {
          currentContent.push('');
        }
        continue;
      }
      
      // Check if line looks like a heading
      const headingMatch = this.detectHeading(line);
      
      if (headingMatch) {
        // Save previous section
        if (currentSection && currentContent.length > 0) {
          currentSection.content = currentContent.join('\n').trim();
          sections.push(currentSection);
        }
        
        // Start new section
        currentSection = {
          title: headingMatch.title,
          content: '',
          level: headingMatch.level
        };
        currentContent = [];
      } else if (currentSection) {
        // Add to current section content
        currentContent.push(line);
      } else {
        // No section yet, create a default one
        if (!currentSection) {
          currentSection = {
            title: 'Introduction',
            content: '',
            level: 1
          };
          currentContent = [];
        }
        currentContent.push(line);
      }
    }
    
    // Add final section
    if (currentSection && currentContent.length > 0) {
      currentSection.content = currentContent.join('\n').trim();
      sections.push(currentSection);
    }
    
    return sections;
  }

  // Detect if a line is a heading
  private detectHeading(line: string): { title: string; level: number } | null {
    // Pattern 1: Numbered headings (1. Title, 1.1 Title, etc.)
    const numberedMatch = line.match(/^(\d+(?:\.\d+)*)\s+(.+)$/);
    if (numberedMatch) {
      const level = numberedMatch[1].split('.').length;
      return { title: numberedMatch[2], level };
    }
    
    // Pattern 2: All caps headings
    if (line === line.toUpperCase() && line.length > 3 && line.length < 100) {
      return { title: line, level: 1 };
    }
    
    // Pattern 3: Title case headings (first letter of each word capitalized)
    const titleCaseMatch = line.match(/^[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*$/);
    if (titleCaseMatch && line.length < 100) {
      return { title: line, level: 2 };
    }
    
    // Pattern 4: Lines ending with colon
    if (line.endsWith(':') && line.length < 100 && !line.includes(',')) {
      return { title: line.slice(0, -1), level: 3 };
    }
    
    return null;
  }

  // Clean up extracted text
  private cleanupText(text: string): string {
    return text
      // Normalize line endings
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      // Remove excessive whitespace
      .replace(/[ \t]+/g, ' ')
      // Remove excessive line breaks
      .replace(/\n{3,}/g, '\n\n')
      // Trim
      .trim();
  }

  // Strip HTML tags
  private stripHtmlTags(html: string): string {
    return html
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Count words in text
  private countWords(text: string): number {
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
  }

  // Calculate extraction confidence based on text quality
  private calculateExtractionConfidence(text: string, pageCount?: number): number {
    let confidence = 0.8; // Base confidence
    
    // Check text length vs page count ratio
    if (pageCount) {
      const avgCharsPerPage = text.length / pageCount;
      if (avgCharsPerPage < 100) {
        confidence -= 0.3; // Very little text per page
      } else if (avgCharsPerPage > 2000) {
        confidence += 0.1; // Good amount of text
      }
    }
    
    // Check for garbled text patterns
    const garbledRatio = (text.match(/[^\x20-\x7E\n\r\t]/g) || []).length / text.length;
    if (garbledRatio > 0.1) {
      confidence -= 0.2;
    }
    
    // Check for repeated characters (OCR artifacts)
    const repeatedChars = text.match(/(.)\1{5,}/g);
    if (repeatedChars && repeatedChars.length > 0) {
      confidence -= 0.1;
    }
    
    return Math.max(0.1, Math.min(1.0, confidence));
  }

  // Get supported file types
  getSupportedFileTypes(): string[] {
    return [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain'
    ];
  }

  // Check if file type is supported
  isFileTypeSupported(mimeType: string): boolean {
    return this.getSupportedFileTypes().includes(mimeType);
  }
}