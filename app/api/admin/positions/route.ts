import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/adminAuth';
import { normalizeTopicName } from '@/lib/questionTopics';

export async function GET() {
  const error = await requireAdmin();
  if (error) return error;
  const positions = await prisma.position.findMany({ orderBy: { name: 'asc' } });
  return NextResponse.json({ positions });
}

export async function POST(request: NextRequest) {
  const error = await requireAdmin();
  if (error) return error;
  const body = await request.json().catch(() => null);
  const name = normalizeTopicName(body?.name);
  if (!name) return NextResponse.json({ error: 'Isi nama jabatan, maksimal 120 karakter.' }, { status: 400 });
  try {
    const position = await prisma.position.create({ data: { name } });
    return NextResponse.json({ position }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Gagal menyimpan. Pastikan nama jabatan belum digunakan.' }, { status: 409 });
  }
}
