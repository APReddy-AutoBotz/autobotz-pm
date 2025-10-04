import jwt from 'jsonwebtoken';
import { createHash, randomBytes } from 'crypto';

export interface JWTConfig {
  accessTokenSecret: string;
  refreshTokenSecret: string;
  accessTokenExpiry: string;
  refreshTokenExpiry: string;
  issuer: string;
  audience: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface JWTPayload {
  userId: string;
  orgId: string;
  role: string;
  permissions: string[];
  tokenId: string;
  iat?: number;
  exp?: number;
}

export class JWTRotationManager {
  private config: JWTConfig;
  private revokedTokens = new Set<string>(); // In production, use Redis
  private refreshTokenHashes = new Map<string, string>(); // In production, use database

  constructor(config?: Partial<JWTConfig>) {
    this.config = {
      accessTokenSecret: process.env.JWT_ACCESS_SECRET || 'access-secret-change-in-production',
      refreshTokenSecret: process.env.JWT_REFRESH_SECRET || 'refresh-secret-change-in-production',
      accessTokenExpiry: '15m',
      refreshTokenExpiry: '7d',
      issuer: 'autobotz-pm',
      audience: 'autobotz-users',
      ...config
    };
  }

  generateTokenPair(payload: Omit<JWTPayload, 'tokenId' | 'iat' | 'exp'>): TokenPair {
    const tokenId = randomBytes(16).toString('hex');
    const jwtPayload: JWTPayload = { ...payload, tokenId };

    const accessToken = jwt.sign(jwtPayload, this.config.accessTokenSecret, {
      expiresIn: this.config.accessTokenExpiry,
      issuer: this.config.issuer,
      audience: this.config.audience,
      algorithm: 'HS256'
    });

    const refreshToken = jwt.sign(
      { userId: payload.userId, tokenId },
      this.config.refreshTokenSecret,
      {
        expiresIn: this.config.refreshTokenExpiry,
        issuer: this.config.issuer,
        audience: this.config.audience,
        algorithm: 'HS256'
      }
    );

    // Store refresh token hash
    const refreshTokenHash = createHash('sha256').update(refreshToken).digest('hex');
    this.refreshTokenHashes.set(payload.userId, refreshTokenHash);

    return {
      accessToken,
      refreshToken,
      expiresIn: this.parseExpiry(this.config.accessTokenExpiry)
    };
  }

  verifyAccessToken(token: string): JWTPayload | null {
    try {
      if (this.revokedTokens.has(token)) {
        return null;
      }

      const payload = jwt.verify(token, this.config.accessTokenSecret, {
        issuer: this.config.issuer,
        audience: this.config.audience,
        algorithms: ['HS256']
      }) as JWTPayload;

      return payload;
    } catch (error) {
      console.warn('JWT verification failed:', error.message);
      return null;
    }
  }

  verifyRefreshToken(token: string): { userId: string; tokenId: string } | null {
    try {
      const payload = jwt.verify(token, this.config.refreshTokenSecret, {
        issuer: this.config.issuer,
        audience: this.config.audience,
        algorithms: ['HS256']
      }) as { userId: string; tokenId: string };

      // Verify refresh token hash
      const tokenHash = createHash('sha256').update(token).digest('hex');
      const storedHash = this.refreshTokenHashes.get(payload.userId);
      
      if (!storedHash || storedHash !== tokenHash) {
        return null;
      }

      return payload;
    } catch (error) {
      console.warn('Refresh token verification failed:', error.message);
      return null;
    }
  }

  refreshTokens(refreshToken: string, userPayload: Omit<JWTPayload, 'tokenId' | 'iat' | 'exp'>): TokenPair | null {
    const refreshPayload = this.verifyRefreshToken(refreshToken);
    if (!refreshPayload || refreshPayload.userId !== userPayload.userId) {
      return null;
    }

    // Revoke old refresh token
    this.refreshTokenHashes.delete(userPayload.userId);

    // Generate new token pair
    return this.generateTokenPair(userPayload);
  }

  revokeToken(token: string): void {
    this.revokedTokens.add(token);
    
    // In production, also add to Redis with TTL equal to token expiry
    // redis.setex(`revoked:${tokenHash}`, expirySeconds, '1');
  }

  revokeAllUserTokens(userId: string): void {
    // Remove refresh token
    this.refreshTokenHashes.delete(userId);
    
    // In production, add user to revoked list in Redis
    // All tokens for this user will be invalid until next login
  }

  private parseExpiry(expiry: string): number {
    const match = expiry.match(/^(\d+)([smhd])$/);
    if (!match) return 900; // Default 15 minutes

    const value = parseInt(match[1]);
    const unit = match[2];

    switch (unit) {
      case 's': return value;
      case 'm': return value * 60;
      case 'h': return value * 60 * 60;
      case 'd': return value * 24 * 60 * 60;
      default: return 900;
    }
  }

  // Cleanup expired tokens (run periodically)
  cleanup(): void {
    // In production, this would clean up Redis keys
    // For now, just clear the in-memory sets periodically
    if (this.revokedTokens.size > 10000) {
      this.revokedTokens.clear();
    }
  }
}