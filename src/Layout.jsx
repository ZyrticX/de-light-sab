import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from './utils';
import { 
  Menu, X, Home, Package, Users, ShoppingCart, Truck, 
  ShoppingBag, AlertTriangle, BarChart3, Apple, Navigation
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import NotificationBell from '@/components/notifications/NotificationBell';

export default function Layout({ children, currentPageName }) {
  const [isOpen, setIsOpen] = useState(false);

  const menuItems = [
            { name: 'Dashboard', icon: Home, page: 'Dashboard' },
            { name: 'מוצרים', icon: Apple, page: 'Products' },
            { name: 'לקוחות', icon: Users, page: 'Customers' },
            { name: 'הזמנות', icon: ShoppingCart, page: 'Orders' },
            { name: 'נהגים', icon: Truck, page: 'Drivers' },
            { name: 'נקודות העמסה', icon: Package, page: 'LoadingPoints' },
            { name: 'מסלולים', icon: Menu, page: 'RoutePlanning' },
            { name: 'אפליקציית נהג', icon: Navigation, page: 'DriverApp' },
            { name: 'כרטיסי נהגים', icon: BarChart3, page: 'DriverPayments' },
            { name: 'רכש', icon: ShoppingBag, page: 'Purchases' },
            { name: 'סגירות מחירים', icon: ShoppingBag, page: 'PriceClosings' },
            { name: 'פחת', icon: AlertTriangle, page: 'Wastage' },
            { name: 'דוחות', icon: BarChart3, page: 'Reports' },
          ];

  return (
    <div dir="rtl" className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      <style>{`
        :root {
          --primary: 239 84% 67%;
          --primary-foreground: 0 0% 100%;
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in {
          animation: fadeIn 0.3s ease-out;
        }
      `}</style>

      {/* Header */}
      <header className="bg-white/80 backdrop-blur-lg border-b border-slate-200/50 shadow-lg sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-3">
            <div className="flex items-center gap-3 flex-shrink-0">
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-2xl blur-sm opacity-50"></div>
                <div className="relative bg-gradient-to-br from-blue-500 to-indigo-600 p-2.5 rounded-2xl shadow-lg">
                  <Package className="w-6 h-6 text-white" />
                </div>
              </div>
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">פרש מרקט</h1>
                <p className="text-xs text-slate-600 font-medium">מערכת ניהול הפצה</p>
              </div>
            </div>

            {/* Desktop Menu */}
            <nav className="hidden md:flex flex-wrap items-center gap-1 max-w-3xl mr-auto ml-4">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isActive = currentPageName === item.page;
                return (
                  <Link
                    key={item.page}
                    to={createPageUrl(item.page)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl transition-all ${
                      isActive
                        ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-medium shadow-lg shadow-blue-500/30'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-blue-600'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-sm">{item.name}</span>
                  </Link>
                );
              })}
              <NotificationBell />
            </nav>

            {/* Mobile Menu Button */}
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setIsOpen(!isOpen)}
            >
              {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile Menu */}
        {isOpen && (
          <div className="md:hidden border-t border-green-100 bg-white">
            <nav className="px-4 py-3 space-y-1">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isActive = currentPageName === item.page;
                return (
                  <Link
                    key={item.page}
                    to={createPageUrl(item.page)}
                    onClick={() => setIsOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                      isActive
                        ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-medium shadow-lg'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}