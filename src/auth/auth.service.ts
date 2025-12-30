import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';

export type AdminUser = { email: string };

@Injectable()
export class AuthService {
  constructor(
    private readonly jwt: JwtService,
    private readonly cfg: ConfigService,
  ) {}

  async validateAdmin(email: string, password: string): Promise<AdminUser | null> {
    const adminEmail = this.cfg.get<string>('ADMIN_EMAIL') ?? 'bassem@coffeShop.com';
    const hash = this.cfg.get<string>('ADMIN_PASSWORD_HASH') ?? '';

    if (email.trim().toLowerCase() !== adminEmail.trim().toLowerCase()) return null;

    // If hash is not set, allow fallback to plain password ONLY for local dev.
    if (!hash) {
      const devPwd = this.cfg.get<string>('ADMIN_PASSWORD_PLAIN');
      if (devPwd && password === devPwd) return { email: adminEmail };
      return null;
    }

    const ok = await bcrypt.compare(password, hash);
    return ok ? { email: adminEmail } : null;
  }

  async issueToken(user: AdminUser) {
    const payload = { sub: user.email, email: user.email };
    return {
      access_token: await this.jwt.signAsync(payload),
      user: { email: user.email },
    };
  }
}
