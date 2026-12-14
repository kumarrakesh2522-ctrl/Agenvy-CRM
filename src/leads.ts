import { BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { LeadStatus, Prisma, User } from '@prisma/client';
import { IsBoolean, IsDateString, IsEmail, IsEnum, IsNumber, IsOptional, IsString, IsUUID, Matches, Min, MinLength } from 'class-validator';
import { Db, Me, Roles } from './core';

class NewLead {
  @IsString() @MinLength(2) clientName: string;
  @Matches(/^(\+91)?[6-9]\d{9}$/) phone: string;
  @IsOptional() @IsString() companyName?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() location?: string;
  @IsString() source: string;
  @IsString() service: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) expectedValue: number;
  @IsOptional() @IsUUID() assigneeId?: string;
  @IsOptional() @IsDateString() followUpAt?: string;
  @IsOptional() @IsString() remarks?: string;
}
class EditLead {
  @IsOptional() @IsString() @MinLength(2) clientName?: string;
  @IsOptional() @Matches(/^(\+91)?[6-9]\d{9}$/) phone?: string;
  @IsOptional() @IsString() companyName?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsString() source?: string;
  @IsOptional() @IsString() service?: string;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) expectedValue?: number;
  @IsOptional() @IsDateString() followUpAt?: string;
  @IsOptional() @IsString() remarks?: string;
}
class EditClient {
  @IsOptional() @IsString() @MinLength(2) name?: string;
  @IsOptional() @IsBoolean() active?: boolean;
}
class AddActivity {
  @IsString() @MinLength(2) action: string;
}
class Move { @IsEnum(LeadStatus) status: LeadStatus; }
const FLOW: LeadStatus[] = ['NEW', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'PROPOSAL_SENT', 'NEGOTIATION'];
const view = <T extends { number: number }>(l: T) => ({ leadId: `LD-${String(l.number).padStart(6, '0')}`, ...l });
const scope = (me: User): Prisma.LeadWhereInput => ({ orgId: me.orgId, ...(me.role === 'SALES_EXECUTIVE' && { assigneeId: me.id }) });

@Roles('SUPER_ADMIN', 'MANAGEMENT', 'SALES_MANAGER', 'SALES_EXECUTIVE')
@Controller()
export class LeadsController {
  constructor(private db: Db) {}

  private async find(me: User, id: string) {
    const l = await this.db.lead.findFirst({ where: { id, ...scope(me) }, include: { history: { orderBy: { at: 'asc' } } } });
    if (!l) throw new NotFoundException();
    return l;
  }
  @Post('leads')
  async create(@Me() me: User, @Body() b: NewLead) {
    const assigneeId = me.role === 'SALES_EXECUTIVE' ? me.id : b.assigneeId ?? me.id;
    if (!(await this.db.user.findFirst({ where: { id: assigneeId, orgId: me.orgId, active: true } }))) throw new BadRequestException('Invalid assignee');
    try {
      return view(await this.db.lead.create({ data: { ...b, phone: b.phone.slice(-10), assigneeId, orgId: me.orgId, history: { create: { actorId: me.id, action: 'CREATED' } } } }));
    } catch (e: any) { if (e.code === 'P2002') throw new ConflictException('Duplicate lead: phone number already exists'); throw e; }
  }
  @Get('leads')
  async list(@Me() me: User, @Query('status') status?: string, @Query('q') q?: string, @Query('page') page = '1') {
    if (status && !(status in LeadStatus)) throw new BadRequestException('Invalid status');
    const where: Prisma.LeadWhereInput = { ...scope(me), status: status as LeadStatus | undefined,
      ...(q && { OR: (['clientName', 'companyName', 'phone', 'email'] as const).map(f => ({ [f]: { contains: q, mode: 'insensitive' } })) }) };
    const [rows, total] = await Promise.all([
      this.db.lead.findMany({ where, orderBy: { createdAt: 'desc' }, take: 25, skip: (Math.max(1, Number(page) || 1) - 1) * 25 }),
      this.db.lead.count({ where })]);
    return { total, items: rows.map(view) };
  }
  @Get('leads/:id')
  async one(@Me() me: User, @Param('id', ParseUUIDPipe) id: string) { return view(await this.find(me, id)); }

  @Roles('SUPER_ADMIN') @Patch('leads/:id')
  async edit(@Me() me: User, @Param('id', ParseUUIDPipe) id: string, @Body() b: EditLead) {
    await this.find(me, id);
    try {
      const updated = await this.db.lead.update({
        where: { id },
        data: {
          ...b,
          ...(b.phone && { phone: b.phone.slice(-10) }),
          history: { create: { actorId: me.id, action: 'EDITED' } },
        },
        include: { history: { orderBy: { at: 'asc' } } },
      });
      return view(updated);
    } catch (e: any) { if (e.code === 'P2002') throw new ConflictException('Duplicate lead: phone number already exists'); throw e; }
  }

  @Roles('SUPER_ADMIN') @Post('leads/:id/activity')
  async addActivity(@Me() me: User, @Param('id', ParseUUIDPipe) id: string, @Body() b: AddActivity) {
    await this.find(me, id);
    return this.db.leadHistory.create({ data: { leadId: id, actorId: me.id, action: b.action.trim() } });
  }

  @Patch('leads/:id/status')
  async move(@Me() me: User, @Param('id', ParseUUIDPipe) id: string, @Body() { status }: Move) {
    const l = await this.find(me, id);
    const i = FLOW.indexOf(l.status);
    if (i < 0 || (status !== 'LOST' && status !== FLOW[i + 1])) throw new BadRequestException(`Cannot move ${l.status} to ${status}`);
    return this.db.$transaction(async tx => {
      const r = await tx.lead.updateMany({ where: { id, status: l.status }, data: { status } });
      if (!r.count) throw new ConflictException('Lead changed, reload');
      await tx.leadHistory.create({ data: { leadId: id, actorId: me.id, action: `${l.status} -> ${status}` } });
      return { id, status };
    });
  }
  @Post('leads/:id/convert')
  async convert(@Me() me: User, @Param('id', ParseUUIDPipe) id: string) {
    const l = await this.find(me, id);
    return this.db.$transaction(async tx => {
      const r = await tx.lead.updateMany({ where: { id, status: 'NEGOTIATION' }, data: { status: 'CONVERTED' } });
      if (!r.count) throw new BadRequestException('Only leads in NEGOTIATION can be converted');
      await tx.leadHistory.create({ data: { leadId: id, actorId: me.id, action: 'CONVERTED' } });
      return tx.client.create({ data: { orgId: me.orgId, leadId: id, name: l.companyName || l.clientName } });
    });
  }
  @Get('clients')
  async clients(@Me() me: User) {
    return this.db.client.findMany({
      where: { orgId: me.orgId, lead: scope(me) },
      include: { lead: { select: { number: true, phone: true, service: true, expectedValue: true, source: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Roles('SUPER_ADMIN') @Patch('clients/:id')
  async editClient(@Me() me: User, @Param('id', ParseUUIDPipe) id: string, @Body() b: EditClient) {
    const c = await this.db.client.findFirst({ where: { id, orgId: me.orgId, lead: scope(me) } });
    if (!c) throw new NotFoundException('Client not found');
    return this.db.client.update({ where: { id }, data: b });
  }

  @Get('dashboard')
  async dashboard(@Me() me: User) {
    const ist = 5.5 * 36e5, now = new Date(Date.now() + ist);
    const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth()) - ist);
    const mine = scope(me), clients = { orgId: me.orgId, lead: mine };
    const [leads, converted, total, fresh, open] = await Promise.all([
      this.db.lead.count({ where: mine }), this.db.lead.count({ where: { ...mine, status: 'CONVERTED' } }),
      this.db.client.count({ where: clients }), this.db.client.count({ where: { ...clients, createdAt: { gte: month } } }),
      this.db.lead.aggregate({ where: { ...mine, status: { in: FLOW } }, _sum: { expectedValue: true } })]);
    return { totalLeads: leads, convertedLeads: converted, conversionPct: leads ? +(converted * 100 / leads).toFixed(2) : 0,
      totalClients: total, newClientsThisMonth: fresh, openPipelineINR: open._sum.expectedValue?.toFixed(2) ?? '0.00' };
  }
}
