import { PrismaService } from '@lifehub/database';
import { OwnerService } from './owner.service';
import { OWNER_ID } from './owner.constants';

describe('OwnerService', () => {
  const buildPrisma = (upsertResult: { id: string }) => {
    return {
      user: {
        upsert: jest.fn().mockResolvedValue(upsertResult),
      },
    } as unknown as PrismaService;
  };

  describe('ensureOwner', () => {
    it('provisions the owner by the fixed id when none exists', async () => {
      const prisma = buildPrisma({ id: OWNER_ID });
      const service = new OwnerService(prisma);

      const id = await service.ensureOwner();

      expect(id).toBe(OWNER_ID);
      expect(prisma.user.upsert).toHaveBeenCalledWith({
        where: { id: OWNER_ID },
        update: {},
        create: { id: OWNER_ID },
      });
      expect(service.getOwnerId()).toBe(OWNER_ID);
    });

    it('reuses the existing owner row (idempotent)', async () => {
      const prisma = buildPrisma({ id: OWNER_ID });
      const service = new OwnerService(prisma);

      const id = await service.ensureOwner();

      expect(id).toBe(OWNER_ID);
      expect(service.getOwnerId()).toBe(OWNER_ID);
    });
  });

  describe('getOwnerId', () => {
    it('throws before the owner has been provisioned', () => {
      const prisma = buildPrisma({ id: OWNER_ID });
      const service = new OwnerService(prisma);

      expect(() => service.getOwnerId()).toThrow('Owner not provisioned yet');
    });
  });
});
