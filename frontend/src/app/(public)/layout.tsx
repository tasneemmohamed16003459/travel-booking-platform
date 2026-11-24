import { Navbar } from '@/components/ui/Navbar';

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Navbar />
      <main className="container-page py-10">{children}</main>
    </>
  );
}