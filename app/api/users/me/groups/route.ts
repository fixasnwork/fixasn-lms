import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireActiveSession } from '@/lib/routeAuth';
import { activeFreePackageWhere, activePaymentWhere } from '@/lib/packageAccess';

export async function GET(request: NextRequest) {
  const auth = await requireActiveSession(request);
  if (!auth.ok) return auth.response;
  const email = auth.session.user.email;
  const now = new Date();
  try {
    const groups = await prisma.package.findMany({
      where: {
        deletedAt: null,
        AND: [
          { OR: [{ telegramGroupUrl: { not: null } }, { whatsappGroupUrl: { not: null } }] },
          { OR: [
            { payments: { some: { ...activePaymentWhere(now), userId: email } } },
            { purchases: { some: { userId: email, paymentId: null, deletedAt: null } } },
            activeFreePackageWhere(now),
          ] },
        ],
      },
      select: { id: true, name: true, telegramGroupUrl: true, whatsappGroupUrl: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    return NextResponse.json({ groups }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ error: 'Gagal memuat daftar grup peserta.' }, { status: 500, headers: { 'Cache-Control': 'private, no-store' } });
  }
}
