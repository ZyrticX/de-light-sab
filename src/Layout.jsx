import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { createPageUrl } from './utils';
import { 
  Menu, X, Home, Package, Users, ShoppingCart, Truck, 
  ShoppingBag, AlertTriangle, BarChart3, Apple, Navigation, 
  GripVertical, ChevronLeft, ChevronRight, MapPin, DollarSign,
  ClipboardList, TrendingDown, FileText, LogOut
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import NotificationBell from '@/components/notifications/NotificationBell';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';

const defaultMenuItems = [
  { name: 'דשבורד', icon: 'Home', page: 'Dashboard' },
  { name: 'מוצרים', icon: 'Apple', page: 'Products' },
  { name: 'לקוחות', icon: 'Users', page: 'Customers' },
  { name: 'הזמנות', icon: 'ShoppingCart', page: 'Orders' },
  { name: 'נהגים', icon: 'Truck', page: 'Drivers' },
  { name: 'מסלולים', icon: 'MapPin', page: 'RoutePlanning' },
  { name: 'אפליקציית נהג', icon: 'Navigation', page: 'DriverApp' },
  { name: 'כרטיסי נהגים', icon: 'DollarSign', page: 'DriverPayments' },
  { name: 'רכש', icon: 'ClipboardList', page: 'Purchases' },
  { name: 'סגירות מחירים', icon: 'FileText', page: 'PriceClosings' },
  { name: 'פחת', icon: 'TrendingDown', page: 'Wastage' },
  { name: 'דוחות', icon: 'BarChart3', page: 'Reports' },
];

const iconMap = {
  Home, Apple, Users, ShoppingCart, Truck, Package, Menu, Navigation, 
  BarChart3, ShoppingBag, AlertTriangle, MapPin, DollarSign, 
  ClipboardList, TrendingDown, FileText
};

export default function Layout({ children, currentPageName }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const location = useLocation();
  
  const [menuItems, setMenuItems] = useState(() => {
    const saved = localStorage.getItem('menuOrder');
    if (saved) {
      try {
        const savedOrder = JSON.parse(saved);
        return savedOrder.map(page => defaultMenuItems.find(item => item.page === page)).filter(Boolean);
      } catch {
        return defaultMenuItems;
      }
    }
    return defaultMenuItems;
  });

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    localStorage.setItem('menuOrder', JSON.stringify(menuItems.map(item => item.page)));
  }, [menuItems]);

  useEffect(() => {
    const saved = localStorage.getItem('sidebarOpen');
    if (saved !== null) setSidebarOpen(JSON.parse(saved));
  }, []);

  useEffect(() => {
    localStorage.setItem('sidebarOpen', JSON.stringify(sidebarOpen));
  }, [sidebarOpen]);

  const handleDragEnd = (result) => {
    if (!result.destination) return;
    const items = Array.from(menuItems);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    setMenuItems(items);
  };

  const NavItem = ({ item, collapsed = false, onClick }) => {
    const Icon = iconMap[item.icon];
    const isActive = currentPageName === item.page;
    
    return (
      <Link
        to={createPageUrl(item.page)}
        onClick={onClick}
        title={collapsed ? item.name : undefined}
        className={`
          group flex items-center gap-3 px-3 py-2.5 rounded-xl
          transition-all duration-200 relative overflow-hidden
          ${collapsed ? 'justify-center' : ''}
          ${isActive 
            ? 'bg-gradient-to-l from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25' 
            : 'text-slate-600 hover:bg-slate-100/80 hover:text-emerald-600'
          }
        `}
      >
        {Icon && (
          <Icon className={`w-5 h-5 flex-shrink-0 transition-transform duration-200 ${!isActive && 'group-hover:scale-110'}`} />
        )}
        {!collapsed && (
          <span className="text-sm font-medium">{item.name}</span>
        )}
        {isActive && !collapsed && (
          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-white rounded-r-full" />
        )}
      </Link>
    );
  };

  return (
    <div dir="rtl" className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/30 to-teal-50/20">
      {/* Desktop Sidebar */}
      <aside 
        className={`
          hidden lg:flex flex-col fixed right-0 top-0 h-screen z-40
          bg-white/95 backdrop-blur-xl border-l border-slate-200/60
          shadow-[-4px_0_24px_rgba(0,0,0,0.06)]
          transition-all duration-300 ease-in-out
          ${sidebarOpen ? 'w-64' : 'w-20'}
        `}
      >
        {/* Logo */}
        <div className={`p-4 border-b border-slate-100 ${sidebarOpen ? '' : 'px-3'}`}>
          <div className={`flex items-center ${sidebarOpen ? 'gap-3' : 'justify-center'}`}>
            <div className="relative flex-shrink-0">
              <div className="absolute inset-0 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl blur opacity-40" />
              <div className="relative bg-gradient-to-br from-emerald-500 to-teal-600 p-2.5 rounded-xl shadow-lg">
                <Package className="w-6 h-6 text-white" />
              </div>
            </div>
            {sidebarOpen && (
              <div className="overflow-hidden">
                <h1 className="text-lg font-bold text-slate-800">פרש מרקט</h1>
                <p className="text-xs text-slate-500">מערכת ניהול הפצה</p>
              </div>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {menuItems.map((item) => (
            <NavItem key={item.page} item={item} collapsed={!sidebarOpen} />
          ))}
        </nav>

        {/* Bottom Section */}
        <div className={`p-3 border-t border-slate-100 space-y-2 ${sidebarOpen ? '' : 'px-2'}`}>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setEditMode(true)}
            className={`text-slate-500 hover:text-slate-700 hover:bg-slate-100 ${sidebarOpen ? 'w-full justify-start gap-2' : 'w-full justify-center'}`}
          >
            <GripVertical className="w-4 h-4" />
            {sidebarOpen && <span className="text-sm">סדר תפריט</span>}
          </Button>
          
          <div className={`flex items-center ${sidebarOpen ? 'justify-between' : 'justify-center flex-col gap-2'}`}>
            <NotificationBell />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="text-slate-400 hover:text-slate-600 hover:bg-slate-100 h-9 w-9"
            >
              {sidebarOpen ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
            </Button>
          </div>
        </div>
      </aside>

      {/* Tablet Sidebar (Medium screens) */}
      <aside className="hidden md:flex lg:hidden flex-col fixed right-0 top-0 h-screen w-20 z-40 bg-white/95 backdrop-blur-xl border-l border-slate-200/60 shadow-[-4px_0_24px_rgba(0,0,0,0.06)]">
        <div className="p-3 border-b border-slate-100 flex justify-center">
          <div className="relative">
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl blur opacity-40" />
            <div className="relative bg-gradient-to-br from-emerald-500 to-teal-600 p-2 rounded-xl shadow-lg">
              <Package className="w-5 h-5 text-white" />
            </div>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto p-2 space-y-1">
          {menuItems.map((item) => (
            <NavItem key={item.page} item={item} collapsed={true} />
          ))}
        </nav>
        <div className="p-2 border-t border-slate-100 flex flex-col items-center gap-2">
          <NotificationBell />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setEditMode(true)}
            className="text-slate-400 hover:text-slate-600 h-9 w-9"
          >
            <GripVertical className="w-4 h-4" />
          </Button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-xl border-b border-slate-200/60 shadow-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg blur opacity-40" />
              <div className="relative bg-gradient-to-br from-emerald-500 to-teal-600 p-2 rounded-lg shadow-md">
                <Package className="w-5 h-5 text-white" />
              </div>
            </div>
            <span className="font-bold text-slate-800">פרש מרקט</span>
          </div>
          
          <div className="flex items-center gap-1">
            <NotificationBell />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen(true)}
              className="text-slate-600 h-10 w-10"
            >
              <Menu className="w-6 h-6" />
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-[100]">
          {/* Backdrop */}
          <div 
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          
          {/* Sidebar */}
          <aside 
            className="absolute right-0 top-0 h-full w-[280px] bg-white shadow-2xl"
            style={{ animation: 'slideInRight 0.25s ease-out' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="absolute inset-0 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg blur opacity-40" />
                  <div className="relative bg-gradient-to-br from-emerald-500 to-teal-600 p-2 rounded-lg shadow-md">
                    <Package className="w-5 h-5 text-white" />
                  </div>
                </div>
                <div>
                  <h2 className="font-bold text-slate-800">פרש מרקט</h2>
                  <p className="text-xs text-slate-500">מערכת ניהול הפצה</p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileMenuOpen(false)}
                className="text-slate-400 hover:text-slate-600 h-9 w-9"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>

            {/* Navigation */}
            <nav className="p-3 overflow-y-auto" style={{ height: 'calc(100% - 140px)' }}>
              <div className="space-y-1">
                {menuItems.map((item) => (
                  <NavItem 
                    key={item.page} 
                    item={item} 
                    onClick={() => setMobileMenuOpen(false)} 
                  />
                ))}
              </div>
            </nav>

            {/* Footer */}
            <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-slate-100 bg-white">
              <Button
                variant="outline"
                onClick={() => { setEditMode(true); setMobileMenuOpen(false); }}
                className="w-full gap-2"
              >
                <GripVertical className="w-4 h-4" />
                סדר תפריט
              </Button>
            </div>
          </aside>
        </div>
      )}

      {/* Menu Editor Modal */}
      {editMode && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[200] p-4"
          onClick={() => setEditMode(false)}
        >
          <div 
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[85vh] overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-100">
              <h3 className="text-xl font-bold text-slate-800 text-center">סדר את התפריט</h3>
              <p className="text-sm text-slate-500 text-center mt-1">גרור את הפריטים לשינוי הסדר</p>
            </div>
            
            <div className="p-4 overflow-y-auto" style={{ maxHeight: 'calc(85vh - 160px)' }}>
              <DragDropContext onDragEnd={handleDragEnd}>
                <Droppable droppableId="menu-editor">
                  {(provided) => (
                    <div
                      {...provided.droppableProps}
                      ref={provided.innerRef}
                      className="space-y-2"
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
                                className={`
                                  flex items-center gap-3 p-3 rounded-xl
                                  bg-slate-50 border-2 border-slate-200
                                  cursor-grab active:cursor-grabbing
                                  transition-all duration-150
                                  ${snapshot.isDragging ? 'shadow-xl bg-white border-emerald-400 scale-[1.02]' : ''}
                                `}
                              >
                                <span className="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center text-sm font-bold shadow">
                                  {index + 1}
                                </span>
                                <GripVertical className="w-4 h-4 text-slate-400" />
                                {Icon && <Icon className="w-5 h-5 text-slate-600" />}
                                <span className="font-medium text-slate-700">{item.name}</span>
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
            </div>
            
            <div className="p-4 border-t border-slate-100">
              <Button
                onClick={() => setEditMode(false)}
                className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-lg"
              >
                סיום
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className={`
        min-h-screen transition-all duration-300
        pt-16 md:pt-0
        md:mr-20 lg:mr-64
        ${!sidebarOpen ? 'lg:mr-20' : ''}
      `}>
        <div className="p-4 md:p-6 lg:p-8">
          {children}
        </div>
      </main>

      {/* Global Styles */}
      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}
