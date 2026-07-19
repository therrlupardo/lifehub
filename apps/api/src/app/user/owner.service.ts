import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '@lifehub/database';

/**
 * Provisions and exposes the single `owner` user row — the foundation of
 * per-user data isolation (issue #34). The MVP has exactly one user; every
 * per-user model will carry a `userId` pointing at this owner.
 */
@Injectable()
export class OwnerService implements OnModuleInit {
  private ownerId: string | null = null;

  constructor(private readonly prisma: PrismaService) {}

  /** Idempotently ensures the single owner row exists and returns its id. */
  async ensureOwner(): Promise<string> {
    const existing = await this.prisma.user.findFirst();
    const owner = existing ?? (await this.prisma.user.create({ data: {} }));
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
