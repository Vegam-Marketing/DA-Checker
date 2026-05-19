'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Nav() {
  const pathname = usePathname();
  const links = [
    { href: '/', label: 'Upload' },
    { href: '/results', label: 'Results' },
  ];

  return (
    <nav className="border-b border-gray-200 bg-white sticky top-0 z-10">
      <div className="max-w-6xl mx-auto px-6 py-3 flex items-center gap-8">
        <Link href="/" className="font-semibold text-base">
          DA PA Audit
        </Link>
        <div className="flex gap-1 text-sm">
          {links.map((l) => {
            const isActive = pathname === l.href;
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`px-3 py-1.5 rounded-md transition-colors ${
                  isActive
                    ? 'bg-gray-100 text-black font-medium'
                    : 'text-gray-600 hover:text-black hover:bg-gray-50'
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
