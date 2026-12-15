import { Body, ConflictException, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Role, User } from '@prisma/client';
import { IsBoolean, IsEmail, IsEnum, IsObject, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { Db, Me, Public, Roles } from './core';

class Login { @IsEmail() email: string; @IsString() @MaxLength(72) password: string; }
class Refresh { @IsString() refreshToken: string; }
class NewUser { @IsString() @MinLength(2) name: string; @IsEmail() email: string; @IsString() @MinLength(10) @MaxLength(72) password: string; @IsEnum(Role) role: Role; @IsOptional() @IsObject() permissions?: Record<string, boolean>; }
class EditUser {
  @IsOptional() @IsString() @MinLength(2) name?: string;
  @IsOptional() @IsEnum(Role) role?: Role;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsObject() permissions?: Record<string, boolean>;
  @IsOptional() @IsString() @MinLength(10) @MaxLength(72) password?: string;
}
const hash = (s: string) => createHash('sha256').update(s).digest('hex');

@Controller()
export class AuthController {
  constructor(private db: Db, private jwt: JwtService) {}

  private async issue(userId: string, sid: string = randomUUID()) {
    const secret = randomBytes(32).toString('hex');
    const data = { tokenHash: hash(secret), expiresAt: new Date(Date.now() + 365 * 864e5) };
    await this.db.session.upsert({ where: { id: sid }, update: data, create: { id: sid, userId, ...data } });
    return { accessToken: await this.jwt.signAsync({ sub: userId, sid }), refreshToken: `${sid}.${secret}` };
  }
  @Public() @UseGuards(ThrottlerGuard) @Throttle({ default: { limit: 10, ttl: 60000 } }) @Post('auth/login')
  async login(@Body() b: Login) {
    const u = await this.db.user.findUnique({ where: { email: b.email.toLowerCase() } });
    if (!u?.active || !(await bcrypt.compare(b.password, u.passwordHash))) throw new UnauthorizedException('Invalid credentials');
    return this.issue(u.id);
  }
  @Public() @Post('auth/refresh')
  async refresh(@Body() b: Refresh) {
    const [sid, secret = ''] = b.refreshToken.split('.');
    const s = await this.db.session.findFirst({ where: { tokenHash: hash(secret), expiresAt: { gt: new Date() }, user: { active: true } } });
    if (!s || s.id !== sid) throw new UnauthorizedException();
    return this.issue(s.userId, s.id);
  }
  @Post('auth/logout')
  async logout(@Req() req: { sid: string }) { await this.db.session.delete({ where: { id: req.sid } }); return { ok: true }; }

  @Get('auth/me')
  me(@Me() me: User) {
    const defaultPerms = { business: true, portfolio: true, staff: me.role !== 'SALES_EXECUTIVE', leads: true, export: true, edit: me.role === 'SUPER_ADMIN' };
    const perms = me.role === 'SUPER_ADMIN'
      ? { business: true, portfolio: true, staff: true, leads: true, export: true, edit: true }
      : { ...defaultPerms, ...(typeof me.permissions === 'object' && me.permissions ? (me.permissions as Record<string, boolean>) : {}) };
    return { id: me.id, name: me.name, email: me.email, role: me.role, permissions: perms };
  }

  @Roles('SUPER_ADMIN', 'MANAGEMENT', 'SALES_MANAGER') @Get('users')
  async list(@Me() me: User) {
    return this.db.user.findMany({
      where: { orgId: me.orgId },
      select: { id: true, name: true, email: true, role: true, active: true, permissions: true },
      orderBy: { name: 'asc' },
    });
  }

  @Roles('SUPER_ADMIN') @Post('users')
  async create(@Me() me: User, @Body() { password, email, ...b }: NewUser) {
    try {
      const u = await this.db.user.create({ data: { ...b, email: email.toLowerCase(), orgId: me.orgId, passwordHash: await bcrypt.hash(password, 12) } });
      return { id: u.id, email: u.email, role: u.role };
    } catch (e: any) { if (e.code === 'P2002') throw new ConflictException('Email already exists'); throw e; }
  }

  @Roles('SUPER_ADMIN') @Patch('users/:id')
  async update(@Me() me: User, @Param('id', ParseUUIDPipe) id: string, @Body() { password, ...b }: EditUser) {
    const existing = await this.db.user.findFirst({ where: { id, orgId: me.orgId } });
    if (!existing) throw new NotFoundException('User not found');
    const data: Record<string, unknown> = { ...b };
    if (password) data.passwordHash = await bcrypt.hash(password, 12);
    return this.db.user.update({
      where: { id },
      data,
      select: { id: true, name: true, email: true, role: true, active: true, permissions: true },
    });
  }
}
