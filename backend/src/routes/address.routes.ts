import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { prisma } from '../utils/prisma';
import { sendSuccess, sendError } from '../utils/response';

const router = Router();

router.get('/', authenticate, async (req, res) => {
  const addresses = await prisma.address.findMany({ where: { userId: req.user!.userId } });
  return sendSuccess(res, addresses);
});

router.post('/', authenticate, async (req, res) => {
  const { label, quartier, landmark, city, latitude, longitude, instructions, isDefault } = req.body;

  if (isDefault) {
    await prisma.address.updateMany({
      where: { userId: req.user!.userId },
      data: { isDefault: false },
    });
  }

  const address = await prisma.address.create({
    data: {
      userId: req.user!.userId,
      label, quartier, landmark,
      city: city || 'Douala',
      latitude, longitude, instructions,
      isDefault: isDefault || false,
    },
  });

  return sendSuccess(res, address, 'Adresse ajoutée', 201);
});

router.patch('/:id', authenticate, async (req, res) => {
  const { id } = req.params;
  const address = await prisma.address.findUnique({ where: { id } });
  if (!address || address.userId !== req.user!.userId) {
    return sendError(res, 'Adresse introuvable', 404);
  }

  if (req.body.isDefault) {
    await prisma.address.updateMany({
      where: { userId: req.user!.userId },
      data: { isDefault: false },
    });
  }

  const updated = await prisma.address.update({ where: { id }, data: req.body });
  return sendSuccess(res, updated, 'Adresse mise à jour');
});

router.delete('/:id', authenticate, async (req, res) => {
  const { id } = req.params;
  const address = await prisma.address.findUnique({ where: { id } });
  if (!address || address.userId !== req.user!.userId) {
    return sendError(res, 'Adresse introuvable', 404);
  }
  await prisma.address.delete({ where: { id } });
  return sendSuccess(res, null, 'Adresse supprimée');
});

export default router;
