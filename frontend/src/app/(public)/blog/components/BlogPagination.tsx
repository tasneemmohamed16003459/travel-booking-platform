'use client';

import { useRouter } from 'next/navigation';
import { Pagination } from '@/components/ui/Pagination';

interface BlogPaginationProps {
  page: number;
  totalPages: number;
  keyword?: string;
}

export default function BlogPagination({
  page,
  totalPages,
  keyword,
}: BlogPaginationProps) {
  const router = useRouter();

  function handlePageChange(newPage: number) {
    const params = new URLSearchParams();

    params.set('page', String(newPage));

if (keyword) {
  params.set('keyword', keyword);
}

router.push(`/blog?${params.toString()}`);
  }

  return (
    <Pagination
      page={page}
      totalPages={totalPages}
      onChange={handlePageChange}
    />
  );
}