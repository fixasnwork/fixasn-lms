import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireActiveSession } from '@/lib/routeAuth';
import { activePaymentWhere } from '@/lib/packageAccess';
import { isPackageAvailable } from '@/lib/availability';

export async function GET(request: NextRequest, { params }: { params: Promise<{ packageId: string }> }) {
  const auth = await requireActiveSession(request);
  if (!auth.ok) return auth.response;
  const id = Number((await params).packageId);
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) return NextResponse.json({ error: 'ID paket tidak valid.' }, { status: 400 });
  const pkg = await prisma.package.findFirst({ where: { id, deletedAt: null } });
  if (!pkg) return NextResponse.json({ error: 'Paket tidak ditemukan.' }, { status: 404 });
  const email = auth.session.user.email;
  const now = new Date();
  let hasAccess = auth.session.user.role === 'admin' || (pkg.isTrial && isPackageAvailable(pkg, now));
  if (!hasAccess) {
    const [payment, enrollment] = await Promise.all([
      prisma.payment.findFirst({ where: { ...activePaymentWhere(now), userId: email, packageId: id }, select: { id: true } }),
      prisma.userPurchase.findFirst({ where: { userId: email, packageId: id, paymentId: null, deletedAt: null }, select: { id: true } }),
    ]);
    hasAccess = !!payment || !!enrollment;
  }
  return NextResponse.json({ hasAccess, telegramGroupUrl: hasAccess ? pkg.telegramGroupUrl : null, whatsappGroupUrl: hasAccess ? pkg.whatsappGroupUrl : null }, { headers: { 'Cache-Control': 'private, no-store' } });
}
