/**
 * Sample Data Routes for Quick Start
 * Provides endpoints for accessing sample transcripts and documents
 */

import { Router, type Request, type Response } from 'express';
import { SampleDataService } from './sample-data-service';

const router = Router();
const sampleDataService = new SampleDataService();

/**
 * Get sample transcript
 * GET /api/meeting-document-generator/sample/transcript
 */
router.get('/sample/transcript', (req: Request, res: Response) => {
  try {
    const transcript = sampleDataService.getSampleTranscript();
    res.json({
      success: true,
      data: transcript,
    });
  } catch (error) {
    console.error('Error fetching sample transcript:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch sample transcript',
    });
  }
});

/**
 * Get sample BRD document
 * GET /api/meeting-document-generator/sample/brd
 */
router.get('/sample/brd', (req: Request, res: Response) => {
  try {
    const brd = sampleDataService.getSampleBRD();
    res.json({
      success: true,
      data: brd,
    });
  } catch (error) {
    console.error('Error fetching sample BRD:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch sample BRD',
    });
  }
});

/**
 * Get all sample documents
 * GET /api/meeting-document-generator/sample/documents
 */
router.get('/sample/documents', (req: Request, res: Response) => {
  try {
    const documents = sampleDataService.getAllSampleDocuments();
    res.json({
      success: true,
      data: documents,
      count: documents.length,
    });
  } catch (error) {
    console.error('Error fetching sample documents:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch sample documents',
    });
  }
});

/**
 * Get quick start workflow
 * GET /api/meeting-document-generator/quick-start/workflow
 */
router.get('/quick-start/workflow', (req: Request, res: Response) => {
  try {
    const workflow = sampleDataService.getQuickStartWorkflow();
    res.json({
      success: true,
      data: workflow,
    });
  } catch (error) {
    console.error('Error fetching quick start workflow:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch quick start workflow',
    });
  }
});

/**
 * Get onboarding tour
 * GET /api/meeting-document-generator/quick-start/tour
 */
router.get('/quick-start/tour', (req: Request, res: Response) => {
  try {
    const tour = sampleDataService.getOnboardingTour();
    res.json({
      success: true,
      data: tour,
    });
  } catch (error) {
    console.error('Error fetching onboarding tour:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch onboarding tour',
    });
  }
});

/**
 * Process sample transcript (demo mode)
 * POST /api/meeting-document-generator/sample/process
 */
router.post('/sample/process', async (req: Request, res: Response) => {
  try {
    const { templateType = 'BRD' } = req.body;
    
    // Simulate processing delay
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Return sample document based on template type
    let document;
    if (templateType === 'BRD') {
      document = sampleDataService.getSampleBRD();
    } else {
      // For other types, return BRD as placeholder
      document = sampleDataService.getSampleBRD();
      document.type = templateType;
      document.title = `${templateType} - E-Commerce Platform`;
    }
    
    res.json({
      success: true,
      data: {
        documentId: document.id,
        document,
        processingTime: 2.5,
        status: 'completed',
      },
    });
  } catch (error) {
    console.error('Error processing sample transcript:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to process sample transcript',
    });
  }
});

export default router;
