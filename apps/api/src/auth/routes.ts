import { Router, type Request, type Response } from 'express';
import { FLAGS } from '../config/flags.js';
import { generateFakeId } from '../middleware/demo.js';
import { 
  loginSchema, 
  registerSchema, 
  passwordResetRequestSchema, 
  passwordResetSchema,
  type LoginRequest, 
  type RegisterRequest 
} from './validation.js';
import { 
  loginUser, 
  registerUser, 
  getUserProfile, 
  requestPasswordReset, 
  resetPassword 
} from './service.js';
import { requireAuth } from './middleware.js';

const router = Router();

/**
 * POST /auth/login
 * Authenticate user with email and password
 */
router.post('/login', async (req: Request, res: Response) => {
  try {
    // Demo mode - return fake authentication response
    if (FLAGS.DEMO_MODE) {
      const validatedData = loginSchema.parse(req.body) as LoginRequest;
      
      const demoUser = {
        id: generateFakeId('user'),
        email: validatedData.email,
        name: validatedData.email.split('@')[0],
        role: 'admin',
        organizationId: generateFakeId('org'),
        avatar: null,
        isActive: true,
        createdAt: new Date().toISOString()
      };
      
      const demoToken = `demo-token-${Date.now()}`;
      
      return res.json({
        user: demoUser,
        token: demoToken,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // 24 hours
      });
    }
    
    // Validate request body
    const validatedData = loginSchema.parse(req.body) as LoginRequest;
    
    // Authenticate user
    const authResponse = await loginUser(validatedData);
    
    res.json(authResponse);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Authentication failed';
    
    res.status(401).json({
      error: {
        code: 'AUTHENTICATION_FAILED',
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    });
  }
});

/**
 * POST /auth/register
 * Register a new user and organization
 */
router.post('/register', async (req: Request, res: Response) => {
  try {
    console.log('Registration request received:', req.body);
    
    // Demo mode - return fake registration response
    if (FLAGS.DEMO_MODE) {
      const validatedData = registerSchema.parse(req.body) as RegisterRequest;
      
      const demoUser = {
        id: generateFakeId('user'),
        email: validatedData.email,
        name: validatedData.name,
        role: 'admin',
        organizationId: generateFakeId('org'),
        avatar: null,
        isActive: true,
        createdAt: new Date().toISOString()
      };
      
      const demoToken = `demo-token-${Date.now()}`;
      
      return res.status(201).json({
        user: demoUser,
        token: demoToken,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // 24 hours
      });
    }
    
    // Validate request body
    const validatedData = registerSchema.parse(req.body) as RegisterRequest;
    console.log('Validation passed:', validatedData);
    
    // Register user
    const authResponse = await registerUser(validatedData);
    
    res.status(201).json(authResponse);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Registration failed';
    
    // Check for specific error types
    if (message.includes('already exists')) {
      res.status(409).json({
        error: {
          code: 'USER_EXISTS',
          message,
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    } else {
      res.status(400).json({
        error: {
          code: 'REGISTRATION_FAILED',
          message,
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
    }
  }
});

/**
 * GET /auth/me
 * Get current user profile
 */
router.get('/me', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] || 'unknown'
        }
      });
      return;
    }

    const userProfile = await getUserProfile(req.user.userId);
    
    res.json({
      success: true,
      data: { user: userProfile }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get user profile';
    
    res.status(500).json({
      error: {
        code: 'PROFILE_FETCH_FAILED',
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    });
  }
});

/**
 * POST /auth/logout
 * Logout user (client-side token removal)
 */
router.post('/logout', requireAuth, (_req: Request, res: Response) => {
  // Since we're using stateless JWT tokens, logout is handled client-side
  // This endpoint exists for consistency and future token blacklisting if needed
  res.json({
    success: true,
    message: 'Logged out successfully'
  });
});

/**
 * POST /auth/forgot-password
 * Request password reset
 */
router.post('/forgot-password', async (req: Request, res: Response) => {
  try {
    // Validate request body
    const { email } = passwordResetRequestSchema.parse(req.body);
    
    // Request password reset
    const result = await requestPasswordReset(email);
    
    res.json({
      success: true,
      message: result.message
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Password reset request failed';
    
    res.status(400).json({
      error: {
        code: 'PASSWORD_RESET_REQUEST_FAILED',
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    });
  }
});

/**
 * POST /auth/reset-password
 * Reset password with token
 */
router.post('/reset-password', async (req: Request, res: Response) => {
  try {
    // Validate request body
    const { token, password } = passwordResetSchema.parse(req.body);
    
    // Reset password
    const result = await resetPassword(token, password);
    
    res.json({
      success: true,
      message: result.message
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Password reset failed';
    
    res.status(400).json({
      error: {
        code: 'PASSWORD_RESET_FAILED',
        message,
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'] || 'unknown'
      }
    });
  }
});

export default router;
