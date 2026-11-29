'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Pagination } from '@/components/ui/Pagination';

// Reviews are paginated by the backend; the page number lives in ?reviewPage=
export function ReviewsPager({
  page,
  totalPages,
}: {
  page: number;
  totalPages: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();

  return (
    <Pagination
      page={page}
      totalPages={totalPages}
      onChange={(p) => {
        const qs = new URLSearchParams(sp.toString());
        if (p > 1) qs.set('reviewPage', String(p));
        else qs.delete('reviewPage');
        router.push(`${pathname}?${qs.toString()}`, { scroll: false });
      }}
    />
  );
}
