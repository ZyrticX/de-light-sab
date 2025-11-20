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
    { name: 'פחת', icon: AlertTriangle, page: 'Wastage' },
    { name: 'דוחות', icon: BarChart3, page: 'Reports' },
  ];

  return (
    <div dir="rtl" className="min-h-screen bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50">
      <style>{`
        :root {
          --primary: 134 61% 41%;
          --primary-foreground: 0 0% 100%;
        }
      `}</style>

      {/* Header */}
      <header className="bg-white border-b border-green-100 shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-3">
            <div className="flex items-center gap-3 flex-shrink-0">
              <div className="bg-gradient-to-br from-green-500 to-emerald-600 p-2 rounded-xl">
                <Package className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">פרש מרקט</h1>
                <p className="text-xs text-gray-500">מערכת ניהול הפצה</p>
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
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all ${
                      isActive
                        ? 'bg-green-100 text-green-700 font-medium'
                        : 'text-gray-600 hover:bg-green-50 hover:text-green-600'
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
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
                      isActive
                        ? 'bg-green-100 text-green-700 font-medium'
                        : 'text-gray-600 hover:bg-green-50'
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