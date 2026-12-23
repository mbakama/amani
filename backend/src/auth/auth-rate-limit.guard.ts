import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common';

// Limite locale par IP. En multi-instance, ajouter une limite partagee au proxy.
@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  private readonly attempts = new Map<string, { count: number; expires: number }>();

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();
    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    for (const [ip, value] of this.attempts) {
      if (value.expires <= now) this.attempts.delete(ip);
    }
    const current = this.attempts.get(key) || { count: 0, expires: now + 15 * 60 * 1000 };
    if (current.count >= 20 || (!this.attempts.has(key) && this.attempts.size >= 10000)) {
      res.setHeader('Retry-After', Math.max(1, Math.ceil((current.expires - now) / 1000)));
      throw new HttpException('Trop de tentatives. Reessaie plus tard.', HttpStatus.TOO_MANY_REQUESTS);
    }
    current.count++;
    this.attempts.set(key, current);
    res.setHeader('Cache-Control', 'no-store');
    return true;
  }
}
