import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';
import { OWNER_ID } from './owner.constants';

/**
 * Provisions and exposes the single `owner` user row — the foundation of
 * per-user data isolation (issue #34). The MVP has exactly one user; every
 * per-user model will carry a `userId` pointing at this owner.
 *
 * Provisions by a FIXED id (`OWNER_ID`) rather than "create if none exists",
 * so this stays idempotent against migrations that seed per-user content
 * (e.g. `seed_training_content`) ahead of boot — both agree on the same row.
 */
@Injectable()
export class OwnerService implements OnModuleInit {
  private ownerId: string | null = null;

  constructor(private readonly prisma: PrismaService) {}

  /** Idempotently ensures the single owner row exists and returns its id. */
  async ensureOwner(): Promise<string> {
    const owner = await this.prisma.user.upsert({
      where: { id: OWNER_ID },
      update: {},
      create: { id: OWNER_ID },
    });
    this.ownerId = owner.id;
    return owner.id;
  }

  /** Returns the provisioned owner id; throws if called before `ensureOwner`. */
  getOwnerId(): string {
    if (this.ownerId === null) {
      throw new Error('Owner not provisioned yet');
    }
    return this.ownerId;
  }

  async onModuleInit(): Promise<void> {
    await this.ensureOwner();
  }
}
