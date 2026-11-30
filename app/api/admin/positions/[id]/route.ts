import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/adminAuth';
import { normalizeTopicName } from '@/lib/questionTopics';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const error = await requireAdmin();
  if (error) return error;
  const id = Number((await params).id);
  const body = await request.json().catch(() => null);
  const name = body?.name === undefined ? undefined : normalizeTopicName(body.name);
  if (!Number.isInteger(id) || id <= 0 || id > 2147483647 || !body || name === null ||
      (body.isActive !== undefined && typeof body.isActive !== 'boolean') || (name === undefined && body.isActive === undefined)) {
    return NextResponse.json({ error: 'Perubahan jabatan tidak valid.' }, { status: 400 });
  }
  try {
    const position = await prisma.position.update({ where: { id }, data: { ...(name ? { name } : {}), ...(body.isActive !== undefined ? { isActive: body.isActive } : {}) } });
    return NextResponse.json({ position });
  } catch {
    return NextResponse.json({ error: 'Gagal memperbarui jabatan. Periksa nama dan muat ulang daftar.' }, { status: 409 });
  }
}
