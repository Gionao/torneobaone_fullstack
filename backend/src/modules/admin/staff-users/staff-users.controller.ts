import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con staff-users.schemas.ts, delegare a staff-users.service.ts
export const list: RequestHandler = async () => { throw notImplemented('admin/staff-users.list'); };
export const create: RequestHandler = async () => { throw notImplemented('admin/staff-users.create'); };
export const update: RequestHandler = async () => { throw notImplemented('admin/staff-users.update'); };
export const assignRole: RequestHandler = async () => { throw notImplemented('admin/staff-users.assignRole'); };
export const revokeRole: RequestHandler = async () => { throw notImplemented('admin/staff-users.revokeRole'); };
export const listBySector: RequestHandler = async () => { throw notImplemented('admin/staff-users.listBySector'); };
