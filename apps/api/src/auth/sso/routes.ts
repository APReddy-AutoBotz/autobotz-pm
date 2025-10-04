import { Router } from 'express';
import { SAMLService } from './saml-service';
import { OIDCService } from './oidc-service';
import { UserService } from '../service';
import { AuditService } from '../../audit/service';
import { requireAuth, requireRole } from '../middleware';
import { SystemRole } from '../rbac/types';
import { logger } from '../../lib/logger';

export function createSSORoutes(
  samlService: SAMLService,
  oidcService: OIDCService,
  userService: UserService,
  auditService: AuditService
): Router {
  const router = Router();

  // SAML Routes
  router.get('/saml/login/:orgId', async (req, res) => {
    try {
      const { orgId } = req.params;
      const { relayState } = req.query;
      
      const loginUrl = await samlService.getLoginURL(orgId, relayState as string);
      res.redirect(loginUrl);
    } catch (error) {
      logger.error('SAML login initiation failed', { error: error.message });
      res.status(400).json({ error: 'Failed to initiate SAML login' });
    }
  });

  router.post('/saml/acs/:orgId', async (req, res) => {
    try {
      const { orgId } = req.params;
      const { SAMLResponse, RelayState } = req.body;
      
      const authResult = await samlService.handleSAMLResponse(orgId, SAMLResponse, RelayState);
      
      // Set authentication cookie/token
      res.cookie('auth_token', authResult.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
      });

      // Redirect to application
      const redirectUrl = RelayState || '/dashboard';
      res.redirect(redirectUrl);
    } catch (error) {
      logger.error('SAML assertion failed', { error: error.message });
      res.status(400).json({ error: 'SAML authentication failed' });
    }
  });

  // OIDC Routes
  router.get('/oidc/login/:orgId', async (req, res) => {
    try {
      const { orgId } = req.params;
      const { state } = req.query;
      
      const { url, codeVerifier } = await oidcService.getAuthorizationURL(orgId, state as string);
      
      // Store code verifier in session
      req.session.codeVerifier = codeVerifier;
      
      res.redirect(url);
    } catch (error) {
      logger.error('OIDC login initiation failed', { error: error.message });
      res.status(400).json({ error: 'Failed to initiate OIDC login' });
    }
  });

  router.get('/oidc/callback/:orgId', async (req, res) => {
    try {
      const { orgId } = req.params;
      const { code, state } = req.query;
      
      if (!code) {
        return res.status(400).json({ error: 'Authorization code required' });
      }
      
      const authResult = await oidcService.handleCallback(orgId, code as string, state as string);
      
      // Set authentication cookie/token
      res.cookie('auth_token', authResult.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
      });

      // Redirect to application
      res.redirect('/dashboard');
    } catch (error) {
      logger.error('OIDC callback failed', { error: error.message });
      res.status(400).json({ error: 'OIDC authentication failed' });
    }
  });

  // SSO Configuration Management (Admin only)
  router.post('/config/:orgId', 
    requireAuth,
    requireRole([SystemRole.OWNER, SystemRole.ADMIN]),
    async (req, res) => {
      try {
        const { orgId } = req.params;
        const ssoConfig = req.body;
        
        // Validate organization access
        if (req.user.orgId !== orgId) {
          return res.status(403).json({ error: 'Access denied' });
        }
        
        if (ssoConfig.provider === 'saml') {
          await samlService.configureSAML(orgId, ssoConfig);
        } else if (ssoConfig.provider === 'oidc') {
          await oidcService.configureOIDC(orgId, ssoConfig);
        } else {
          return res.status(400).json({ error: 'Invalid SSO provider' });
        }
        
        res.json({ success: true, message: 'SSO configuration updated' });
      } catch (error) {
        logger.error('SSO configuration failed', { error: error.message });
        res.status(400).json({ error: error.message });
      }
    }
  );

  router.get('/config/:orgId',
    requireAuth,
    requireRole([SystemRole.OWNER, SystemRole.ADMIN]),
    async (req, res) => {
      try {
        const { orgId } = req.params;
        
        // Validate organization access
        if (req.user.orgId !== orgId) {
          return res.status(403).json({ error: 'Access denied' });
        }
        
        // Return SSO configuration (without sensitive data)
        const config = await userService.getSSOConfig(orgId);
        
        if (config) {
          const sanitizedConfig = {
            provider: config.provider,
            entityId: config.entityId,
            ssoUrl: config.ssoUrl,
            attributeMapping: config.attributeMapping,
            jitProvisioning: config.jitProvisioning,
            enabled: config.enabled
          };
          res.json(sanitizedConfig);
        } else {
          res.json({ enabled: false });
        }
      } catch (error) {
        logger.error('Failed to get SSO configuration', { error: error.message });
        res.status(500).json({ error: 'Failed to get SSO configuration' });
      }
    }
  );

  // SSO Status and Metadata
  router.get('/metadata/:orgId', async (req, res) => {
    try {
      const { orgId } = req.params;
      
      // Return SAML metadata for IdP configuration
      const metadata = {
        entityId: `${process.env.API_BASE_URL}/auth/sso/saml/metadata/${orgId}`,
        acsUrl: `${process.env.API_BASE_URL}/auth/sso/saml/acs/${orgId}`,
        certificate: process.env.SAML_CERTIFICATE
      };
      
      res.json(metadata);
    } catch (error) {
      logger.error('Failed to get SSO metadata', { error: error.message });
      res.status(500).json({ error: 'Failed to get SSO metadata' });
    }
  });

  return router;
}