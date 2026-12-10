import { HeroScene } from '@/components/ui/HeroScene';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center relative isolate bg-primary-900 p-4">
      <HeroScene className="absolute inset-x-0 bottom-0 -z-10 h-3/5 w-full lg:h-full" />
      <div className="w-full max-w-md">{children}</div>
    </main>
  );
}