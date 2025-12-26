import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Package, Plus, Minus, X, ChevronDown } from 'lucide-react';

export default function BranchProductSelector({ 
  branchId, 
  branchName,
  customerName,
  selectedProducts = [], 
  onProductsChange,
  existingOrderItems = []
}) {
  const [open, setOpen] = useState(false);
  const [localProducts, setLocalProducts] = useState([]);

  // Fetch products from database
  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => base44.entities.Product.list('name'),
  });

  // Initialize local products from selectedProducts or existingOrderItems
  useEffect(() => {
    if (selectedProducts && selectedProducts.length > 0) {
      setLocalProducts(selectedProducts);
    } else if (existingOrderItems && existingOrderItems.length > 0) {
      setLocalProducts(existingOrderItems.map(item => ({
        product_id: item.product_id || '',
        product_name: item.product_name,
        quantity: item.quantity || 0
      })));
    }
  }, [selectedProducts, existingOrderItems]);

  // Calculate total boxes
  const totalBoxes = localProducts.reduce((sum, p) => sum + (p.quantity || 0), 0);

  const handleAddProduct = (product) => {
    const existing = localProducts.find(p => p.product_name === product.name);
    if (existing) {
      // Increase quantity
      setLocalProducts(prev => 
        prev.map(p => 
          p.product_name === product.name 
            ? { ...p, quantity: (p.quantity || 0) + 1 }
            : p
        )
      );
    } else {
      // Add new product
      setLocalProducts(prev => [...prev, {
        product_id: product.id,
        product_name: product.name,
        quantity: 1
      }]);
    }
  };

  const handleQuantityChange = (productName, newQuantity) => {
    if (newQuantity <= 0) {
      // Remove product
      setLocalProducts(prev => prev.filter(p => p.product_name !== productName));
    } else {
      setLocalProducts(prev => 
        prev.map(p => 
          p.product_name === productName 
            ? { ...p, quantity: newQuantity }
            : p
        )
      );
    }
  };

  const handleRemoveProduct = (productName) => {
    setLocalProducts(prev => prev.filter(p => p.product_name !== productName));
  };

  const handleSave = () => {
    onProductsChange(branchId, localProducts, totalBoxes);
    setOpen(false);
  };

  const handleClear = () => {
    setLocalProducts([]);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          onClick={(e) => e.stopPropagation()}
          className={`h-8 min-w-[80px] ${totalBoxes > 0 ? 'bg-green-50 border-green-300 text-green-700' : 'bg-white'}`}
        >
          <Package className="w-3 h-3 ml-1" />
          {totalBoxes > 0 ? (
            <span className="font-bold">{totalBoxes}</span>
          ) : (
            <span className="text-gray-400">0</span>
          )}
          <ChevronDown className="w-3 h-3 mr-1" />
        </Button>
      </PopoverTrigger>
      <PopoverContent 
        className="w-80 p-0" 
        align="start"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-3 border-b bg-slate-50">
          <div className="font-semibold text-sm">{customerName}</div>
          <div className="text-xs text-slate-500">{branchName}</div>
        </div>

        {/* Selected Products */}
        <div className="p-3 border-b max-h-48 overflow-y-auto">
          <div className="text-xs text-slate-500 mb-2">מוצרים נבחרים:</div>
          {localProducts.length === 0 ? (
            <div className="text-center text-slate-400 py-4 text-sm">
              לא נבחרו מוצרים
            </div>
          ) : (
            <div className="space-y-2">
              {localProducts.map((item) => (
                <div key={item.product_name} className="flex items-center gap-2 bg-white rounded-lg border p-2">
                  <div className="flex-1 text-sm font-medium truncate">
                    {item.product_name}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => handleQuantityChange(item.product_name, (item.quantity || 0) - 1)}
                    >
                      <Minus className="w-3 h-3" />
                    </Button>
                    <Input
                      type="number"
                      min="0"
                      value={item.quantity || 0}
                      onChange={(e) => handleQuantityChange(item.product_name, parseInt(e.target.value) || 0)}
                      className="w-12 h-6 text-center text-sm p-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => handleQuantityChange(item.product_name, (item.quantity || 0) + 1)}
                    >
                      <Plus className="w-3 h-3" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-red-500 hover:text-red-700"
                      onClick={() => handleRemoveProduct(item.product_name)}
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Product List to Add */}
        <div className="p-3 max-h-48 overflow-y-auto">
          <div className="text-xs text-slate-500 mb-2">הוסף מוצר:</div>
          <div className="grid grid-cols-2 gap-1">
            {products.map((product) => {
              const isSelected = localProducts.some(p => p.product_name === product.name);
              const selectedQty = localProducts.find(p => p.product_name === product.name)?.quantity || 0;
              return (
                <Button
                  key={product.id}
                  type="button"
                  variant={isSelected ? "secondary" : "outline"}
                  size="sm"
                  className={`h-auto py-1 px-2 text-xs justify-start ${isSelected ? 'bg-green-100 border-green-300' : ''}`}
                  onClick={() => handleAddProduct(product)}
                >
                  <Plus className="w-3 h-3 ml-1 flex-shrink-0" />
                  <span className="truncate">{product.name}</span>
                  {isSelected && (
                    <Badge className="mr-auto bg-green-600 text-white text-xs px-1">
                      {selectedQty}
                    </Badge>
                  )}
                </Button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t bg-slate-50 flex items-center justify-between">
          <div className="text-sm">
            <span className="text-slate-500">סה"כ: </span>
            <span className="font-bold text-green-700">{totalBoxes} קרטונים</span>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClear}
              disabled={localProducts.length === 0}
            >
              נקה
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              className="bg-green-600 hover:bg-green-700"
            >
              שמור
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}


