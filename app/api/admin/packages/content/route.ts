import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';
import prisma from '@/lib/prisma';
import { summarizePackageContent } from '@/lib/packageContent';

export async function GET() {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const packages = await prisma.package.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        packageTryouts: {
          where: { tryout: { deletedAt: null } },
          select: { tryout: { select: { type: true, positionId: true, position: { select: { name: true } } } } },
        },
      },
    });
    const contents = Object.fromEntries(packages.map((pkg) => [pkg.id, summarizePackageContent(
      pkg.packageTryouts.map(({ tryout }) => ({
        type: tryout.type === 'SKB' ? 'SKB' : 'SKD',
        positionId: tryout.positionId,
        positionName: tryout.position?.name,
      })),
    )]));
    return NextResponse.json({ contents });
  } catch {
    return NextResponse.json({ error: 'Gagal memuat jenis konten paket.' }, { status: 500 });
  }
}
