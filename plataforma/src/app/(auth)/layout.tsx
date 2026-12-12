import Link from "next/link";

import { BRAND } from "@/lib/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center px-5 py-10">
      <Link href="/" className="display text-3xl">
        {BRAND}
      </Link>
      <div className="card mt-8 w-full max-w-md p-7 shadow-sm">{children}</div>
    </div>
  );
}
