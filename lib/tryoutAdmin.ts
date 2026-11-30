import prisma from '@/lib/prisma';

export async function validateTryoutIdentity(type: unknown, positionId: unknown, previousPositionId?: number | null) {
  if (type !== 'SKD' && type !== 'SKB') return 'Tipe tryout harus SKD atau SKB.';
  if (type === 'SKD') return positionId == null ? null : 'Tryout SKD tidak memiliki jabatan.';
  if (typeof positionId !== 'number' || !Number.isInteger(positionId) || positionId <= 0 || positionId > 2147483647) return 'Pilih jabatan untuk tryout SKB.';
  const position = await prisma.position.findUnique({ where: { id: positionId } });
  if (!position || (!position.isActive && previousPositionId !== positionId)) return 'Pilih jabatan yang aktif.';
  return null;
}
