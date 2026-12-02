'use client';

import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from '@tanstack/react-table';
import { Copy, Ellipsis, Eye, ImageIcon, Layers, Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@/components/shadcn/badge';
import { Button } from '@/components/shadcn/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/shadcn/dropdown-menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/shadcn/table';
import type { CatalogQuestion } from '@/lib/adminQuestionCatalog';
import type { Position } from '@/lib/types';

interface QuestionDataTableProps {
  questions: CatalogQuestion[];
  positions: Position[];
  disabled: boolean;
  page: number;
  pageSize: number;
  total: number;
  onPreview: (question: CatalogQuestion) => void;
  onEdit: (question: CatalogQuestion) => void;
  onDuplicate: (question: CatalogQuestion) => void;
  onDelete: (question: CatalogQuestion) => void;
  onUsage: (question: CatalogQuestion) => void;
}

export default function QuestionDataTable({ questions, positions, disabled, page, pageSize, total, onPreview, onEdit, onDuplicate, onDelete, onUsage }: QuestionDataTableProps) {
  'use no memo'; // TanStack Table v8's mutable instance methods must not be compiler-memoized.
  const positionNames = new Map(positions.map((position) => [position.id, position.name]));
  const columns: ColumnDef<CatalogQuestion>[] = [
    { accessorKey: 'id', header: 'ID', cell: ({ row }) => <span className="text-xs font-medium text-slate-400">#{row.original.id}</span> },
    {
      accessorKey: 'question', header: 'Pertanyaan',
      cell: ({ row }) => <div className="w-64 space-y-2 lg:w-80"><button type="button" className="line-clamp-2 w-full rounded text-left text-sm leading-relaxed whitespace-pre-wrap break-words text-slate-800 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2" aria-label={`Lihat soal #${row.original.id}`} onClick={() => onPreview(row.original)}>{row.original.question || 'Soal berupa gambar'}</button>{row.original.questionImage && <span className="flex items-center gap-1.5 text-xs text-slate-500"><ImageIcon aria-hidden="true" className="size-3.5" />Memiliki gambar</span>}</div>,
    },
    {
      id: 'classification', header: 'Tipe / Kategori',
      cell: ({ row }) => <div className="flex w-28 flex-wrap gap-1.5">{(row.original.usages ?? ['SKD']).map((usage) => <Badge key={usage} className={`border-0 ${usage === 'SKB' ? 'bg-violet-50 text-violet-700' : 'bg-blue-50 text-blue-700'}`}>{usage}</Badge>)}{row.original.category !== 'SKB' && <Badge className="border-0 bg-slate-100 text-slate-600">{row.original.category}</Badge>}</div>,
    },
    { accessorKey: 'topicName', header: 'Topik', cell: ({ row }) => <p className="w-36 text-sm whitespace-normal break-words text-slate-600">{row.original.topicName || 'Belum ditentukan'}</p> },
    { id: 'positions', header: 'Jabatan', cell: ({ row }) => <p className="w-36 text-sm whitespace-normal break-words text-slate-600">{row.original.positionIds?.length ? row.original.positionIds.map((id) => positionNames.get(id) ?? `Jabatan #${id}`).join(', ') : '—'}</p> },
    {
      id: 'usage', header: 'Pemakaian',
      cell: ({ row }) => row.original.linkedTryouts.length ? <Button size="sm" variant="secondary" className="bg-brand/5 text-brand" aria-label={`Lihat pemakaian soal #${row.original.id}`} onClick={() => onUsage(row.original)}><Layers aria-hidden="true" />{row.original.linkedTryouts.length} tryout</Button> : <Badge className="border-0 bg-amber-50 text-amber-700">Belum dipakai</Badge>,
    },
    {
      id: 'actions', header: () => <span className="block text-right">Aksi</span>,
      cell: ({ row }) => {
        const question = row.original;
        return <div className="flex justify-end"><DropdownMenu>
          <DropdownMenuTrigger render={<Button size="icon-sm" variant="ghost" className="text-slate-600" />} aria-label={`Aksi soal #${question.id}`}><Ellipsis aria-hidden="true" /></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 rounded-xl p-1.5">
            <DropdownMenuItem aria-label={`Detail soal #${question.id}`} onClick={() => onPreview(question)}><Eye aria-hidden="true" />Lihat Detail</DropdownMenuItem>
            <DropdownMenuItem className="text-blue-700" disabled={disabled} aria-label={`Edit soal #${question.id}`} onClick={() => onEdit(question)}><Pencil aria-hidden="true" />Edit</DropdownMenuItem>
            <DropdownMenuItem className="text-violet-700" disabled={disabled} aria-label={`Duplikat soal #${question.id}`} onClick={() => onDuplicate(question)}><Copy aria-hidden="true" />Duplikat</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" disabled={disabled || question.linkedTryouts.length > 0} title={question.linkedTryouts.length ? 'Lepaskan soal dari semua tryout sebelum menghapusnya.' : 'Hapus soal'} aria-label={`Hapus soal #${question.id}`} onClick={() => onDelete(question)}><Trash2 aria-hidden="true" />Hapus</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu></div>;
      },
    },
  ];
  // eslint-disable-next-line react-hooks/incompatible-library -- This component opts out of compiler memoization and keeps the table instance local.
  const table = useReactTable({
    data: questions, columns, getCoreRowModel: getCoreRowModel(),
    getRowId: (question) => String(question.id),
    manualPagination: true, rowCount: total,
    state: { pagination: { pageIndex: page - 1, pageSize } },
  });

  return <div className="min-w-0 overflow-hidden rounded-2xl bg-white">
    <Table aria-label="Bank soal" className="[&_td]:px-4 [&_td]:py-4 [&_th]:px-4">
      <TableHeader className="bg-slate-50 [&_tr]:border-0">{table.getHeaderGroups().map((group) => <TableRow key={group.id} className="hover:bg-transparent">{group.headers.map((header) => <TableHead key={header.id} scope="col" className={header.column.id === 'actions' ? 'sticky right-0 z-10 bg-slate-50' : ''}>{header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}</TableHead>)}</TableRow>)}</TableHeader>
      <TableBody>{table.getRowModel().rows.map((row) => <TableRow key={row.id} aria-label={`Soal #${row.original.id}`} className="group border-slate-100 hover:bg-slate-50/70">{row.getVisibleCells().map((cell) => <TableCell key={cell.id} className={cell.column.id === 'actions' ? 'sticky right-0 bg-white group-hover:bg-slate-50' : ''}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>)}</TableRow>)}</TableBody>
    </Table>
  </div>;
}
