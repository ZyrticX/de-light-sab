import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from './utils';
import { 
  Menu, X, Home, Package, Users, ShoppingCart, Truck, 
  ShoppingBag, AlertTriangle, BarChart3, Apple, Navigation, GripVertical
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import NotificationBell from '@/components/notifications/NotificationBell';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';

const defaultMenuItems = [
  { name: 'Dashboard', icon: 'Home', page: 'Dashboard' },
  { name: 'מוצרים', icon: 'Apple', page: 'Products' },
  { name: 'לקוחות', icon: 'Users', page: 'Customers' },
  { name: 'הזמנות', icon: 'ShoppingCart', page: 'Orders' },
  { name: 'נהגים', icon: 'Truck', page: 'Drivers' },
  { name: 'נקודות העמסה', icon: 'Package', page: 'LoadingPoints' },
  { name: 'מסלולים', icon: 'Menu', page: 'RoutePlanning' },
  { name: 'אפליקציית נהג', icon: 'Navigation', page: 'DriverApp' },
  { name: 'כרטיסי נהגים', icon: 'BarChart3', page: 'DriverPayments' },
  { name: 'רכש', icon: 'ShoppingBag', page: 'Purchases' },
  { name: 'סגירות מחירים', icon: 'ShoppingBag', page: 'PriceClosings' },
  { name: 'פחת', icon: 'AlertTriangle', page: 'Wastage' },
  { name: 'דוחות', icon: 'BarChart3', page: 'Reports' },
];

const iconMap = {
  Home, Apple, Users, ShoppingCart, Truck, Package, Menu, Navigation, BarChart3, ShoppingBag, AlertTriangle
};

export default function Layout({ children, currentPageName }) {
  const [isOpen, setIsOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [menuItems, setMenuItems] = useState(() => {
    const saved = localStorage.getItem('menuOrder');
    if (saved) {
      const savedOrder = JSON.parse(saved);
      return savedOrder.map(page => defaultMenuItems.find(item => item.page === page)).filter(Boolean);
    }
    return defaultMenuItems;
  });

  useEffect(() => {
    localStorage.setItem('menuOrder', JSON.stringify(menuItems.map(item => item.page)));
  }, [menuItems]);

  const handleDragEnd = (result) => {
    if (!result.destination) return;
    const items = Array.from(menuItems);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    setMenuItems(items);
  };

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
                const Icon = iconMap[item.icon];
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
                    {Icon && <Icon className="w-4 h-4" />}
                    <span className="text-sm">{item.name}</span>
                  </Link>
                );
              })}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setEditMode(true)}
                className="text-slate-400 hover:text-slate-600"
                title="סדר תפריט"
              >
                <GripVertical className="w-4 h-4" />
              </Button>
              <NotificationBell />
            </nav>

            {/* Menu Editor Modal */}
            {editMode && (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] p-4" onClick={() => setEditMode(false)}>
                <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-4xl w-full max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                  <h3 className="text-lg font-bold mb-4 text-center">סדר את התפריט</h3>
                  <DragDropContext onDragEnd={handleDragEnd}>
                    <Droppable droppableId="menu-editor" direction="horizontal">
                      {(provided) => (
                        <div
                          {...provided.droppableProps}
                          ref={provided.innerRef}
                          className="flex flex-wrap gap-2 justify-center"
                        >
                          {menuItems.map((item, index) => {
                            const Icon = iconMap[item.icon];
                            return (
                              <Draggable key={item.page} draggableId={item.page} index={index}>
                                {(provided, snapshot) => (
                                  <div
                                    ref={provided.innerRef}
                                    {...provided.draggableProps}
                                    {...provided.dragHandleProps}
                                    className={`flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border-2 border-slate-200 cursor-grab active:cursor-grabbing ${snapshot.isDragging ? 'shadow-xl bg-white border-blue-400 scale-105' : ''}`}
                                  >
                                    <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold">
                                      {index + 1}
                                    </span>
                                    <GripVertical className="w-3 h-3 text-slate-400" />
                                    {Icon && <Icon className="w-4 h-4 text-slate-600" />}
                                    <span className="text-sm font-medium text-slate-700">{item.name}</span>
                                  </div>
                                )}
                              </Draggable>
                            );
                          })}
                          {provided.placeholder}
                        </div>
                      )}
                    </Droppable>
                  </DragDropContext>
                  <Button
                    onClick={() => setEditMode(false)}
                    className="w-full mt-4 bg-green-600 hover:bg-green-700"
                  >
                    סיום
                  </Button>
                </div>
              </div>
            )}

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
                const Icon = iconMap[item.icon];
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
                    {Icon && <Icon className="w-5 h-5" />}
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