import { PrismaService } from '@lifehub/database';
import { OwnerService } from './owner.service';

describe('OwnerService', () => {
  const buildPrisma = (findFirstResult: { id: string } | null) => {
    return {
      user: {
        findFirst: jest.fn().mockResolvedValue(findFirstResult),
        create: jest.fn().mockResolvedValue({ id: 'owner-1' }),
      },
    } as unknown as PrismaService;
  };

  describe('ensureOwner', () => {
    it('creates the owner when none exists', async () => {
      const prisma = buildPrisma(null);
      const service = new OwnerService(prisma);

      const id = await service.ensureOwner();

      expect(id).toBe('owner-1');
      expect(prisma.user.create).toHaveBeenCalledTimes(1);
      expect(service.getOwnerId()).toBe('owner-1');
    });

    it('reuses the existing owner (idempotent)', async () => {
      const prisma = buildPrisma({ id: 'existing' });
      const service = new OwnerService(prisma);

      const id = await service.ensureOwner();

      expect(id).toBe('existing');
      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(service.getOwnerId()).toBe('existing');
    });
  });

  describe('getOwnerId', () => {
    it('throws before the owner has been provisioned', () => {
      const prisma = buildPrisma(null);
      const service = new OwnerService(prisma);

      expect(() => service.getOwnerId()).toThrow('Owner not provisioned yet');
    });
  });
});
