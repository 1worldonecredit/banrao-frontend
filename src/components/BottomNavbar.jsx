import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutGrid, Wallet, PlaySquare, MessageCircle, Store } from 'lucide-react';

const NAV_ITEMS = [
  {
    path: '/dashboard',
    label: 'หน้าหลัก',
    icon: LayoutGrid,
    activeBg: 'from-emerald-500 to-teal-500',
    activeText: 'text-emerald-700',
    shadow: 'shadow-emerald-500/35'
  },
  {
    path: '/wallet',
    label: 'กระเป๋าเงิน',
    icon: Wallet,
    activeBg: 'from-sky-500 to-blue-500',
    activeText: 'text-sky-700',
    shadow: 'shadow-sky-500/35'
  },
  {
    path: '/media',
    label: 'วีดีโอ',
    icon: PlaySquare,
    activeBg: 'from-rose-500 to-pink-500',
    activeText: 'text-rose-600',
    shadow: 'shadow-rose-500/35'
  },
  {
    path: '/chat',
    label: 'แชท',
    icon: MessageCircle,
    activeBg: 'from-teal-500 to-emerald-500',
    activeText: 'text-teal-700',
    shadow: 'shadow-teal-500/35'
  },
  {
    path: '/shop',
    label: 'ร้านค้า',
    icon: Store,
    activeBg: 'from-amber-500 to-orange-500',
    activeText: 'text-amber-700',
    shadow: 'shadow-amber-500/35'
  }
];

const BottomNavbar = () => {
  const location = useLocation();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 px-2 pb-2 pt-1 pointer-events-none">
      <div className="max-w-xl mx-auto pointer-events-auto bg-white/75 backdrop-blur-xl border border-white/90 rounded-2xl shadow-[0_8px_32px_rgba(6,78,59,0.16)] px-2 py-1.5 flex items-center justify-around">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            location.pathname === item.path ||
            (item.path !== '/dashboard' && location.pathname.startsWith(item.path));

          return (
            <Link
              key={item.path}
              to={item.path}
              className="flex flex-col items-center justify-center flex-1 py-0.5 gap-0.5 no-underline group transition-all duration-200 active:scale-95"
            >
              <div
                className={`flex items-center justify-center w-10 h-8 rounded-xl transition-all duration-200 ${
                  isActive
                    ? `bg-gradient-to-tr ${item.activeBg} text-white shadow-md ${item.shadow} -translate-y-0.5`
                    : 'text-slate-500 group-hover:bg-white/80 group-hover:text-slate-700'
                }`}
              >
                <Icon size={19} strokeWidth={isActive ? 2.4 : 2} />
              </div>
              <span
                className={`text-[11px] leading-tight transition-colors ${
                  isActive ? `${item.activeText} font-extrabold` : 'text-slate-500 font-semibold'
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNavbar;