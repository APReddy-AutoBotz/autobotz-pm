import { Request, Response, NextFunction } from 'express';
import session from 'express-session';
import RedisStore from 'connect-redis';
import { createClient } from 'redis';

export interface SecureCookieConfig {
  secret: string;
  maxAge: number;
  secure: boolean;
  httpOnly: boolean;
  sameSite: 'strict' | 'lax' | 'none';
  domain?: string;
  redisUrl?: string;
}

export class SecureCookieManager {
  private static getDefaultConfig(): SecureCookieConfig {
    return {
      secret: process.env.SESSION_SECRET || 'fallback-secret-change-in-production',
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      sameSite: 'strict',
      domain: process.env.COOKIE_DOMAIN,
      redisUrl: process.env.REDIS_URL
    };
  }

  static createSessionMiddleware(customConfig?: Partial<SecureCookieConfig>) {
    const config = { ...this.getDefaultConfig(), ...customConfig };
    
    let store;
    if (config.redisUrl) {
      const redisClient = createClient({ url: config.redisUrl });
      redisClient.connect().catch(console.error);
      store = new RedisStore({ client: redisClient });
    }

    return session({
      store,
      secret: config.secret,
      resave: false,
      saveUninitialized: false,
      rolling: true, // Reset expiry on activity
      cookie: {
        maxAge: config.maxAge,
        secure: config.secure,
        httpOnly: config.httpOnly,
        sameSite: config.sameSite,
        domain: config.domain
      },
      name: 'autobotz.sid' // Custom session name
    });
  }

  static secureHeaders(req: Request, res: Response, next: NextFunction) {
    // Remove server header
    res.removeHeader('X-Powered-By');
    
    // Add security headers
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    
    // HTTPS redirect in production
    if (process.env.NODE_ENV === 'production' && req.header('x-forwarded-proto') !== 'https') {
      return res.redirect(301, `https://${req.header('host')}${req.url}`);
    }
    
    next();
  }

  static cookieParser(req: Request, res: Response, next: NextFunction) {
    // Parse cookies manually for additional security
    const cookies = req.headers.cookie;
    if (cookies) {
      req.cookies = {};
      cookies.split(';').forEach(cookie => {
        const [name, ...rest] = cookie.trim().split('=');
        const value = rest.join('=');
        if (name && value) {
          // Basic validation
          if (name.length > 100 || value.length > 4096) {
            console.warn('Suspicious cookie detected:', { name: name.substring(0, 20), ip: req.ip });
            return;
          }
          req.cookies[name] = decodeURIComponent(value);
        }
      });
    }
    next();
  }
}