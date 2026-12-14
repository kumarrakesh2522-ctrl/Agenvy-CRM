import { PrismaPg } from '@prisma/adapter-pg';
import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata, UnauthorizedException, createParamDecorator } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaClient, Role, User } from '@prisma/client';

@Injectable() export class Db extends PrismaClient { constructor() { super({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) }); } }
export const Roles = (...r: Role[]) => SetMetadata('roles', r);
export const Public = () => SetMetadata('public', true);
export const Me = createParamDecorator((_: unknown, c: ExecutionContext): User => c.switchToHttp().getRequest().user);

@Injectable() export class AuthGuard implements CanActivate {
  constructor(private jwt: JwtService, private db: Db, private ref: Reflector) {}
  async canActivate(c: ExecutionContext) {
    const targets = [c.getHandler(), c.getClass()];
    if (this.ref.getAllAndOverride('public', targets)) return true;
    const req = c.switchToHttp().getRequest();
    let sub: string, sid: string;
    try { ({ sub, sid } = await this.jwt.verifyAsync(req.headers.authorization?.replace('Bearer ', ''))); }
    catch { throw new UnauthorizedException(); }
    const s = await this.db.session.findFirst({ where: { id: sid, userId: sub }, include: { user: true } });
    if (!s || !s.user.active) throw new UnauthorizedException();
    req.user = s.user; req.sid = sid;
    const roles = this.ref.getAllAndOverride<Role[]>('roles', targets);
    if (roles && !roles.includes(s.user.role)) throw new ForbiddenException();
    return true;
  }
}
