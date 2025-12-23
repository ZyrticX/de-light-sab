import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Trash2, Package } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export default function BranchProductSelector({ 
  branchId, 
  products = [], 
  selectedProducts = [], 
  onChange 
}) {
  const [open, setOpen] = useState(false);

  // Calculate total boxes
  const totalBoxes = selectedProducts.reduce((sum, p) => sum + (p.quantity || 0), 0);

  const handleAddProduct = (productId) => {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    
    // Check if product already exists
    if (selectedProducts.find(p => p.product_id === productId)) {
      return;
    }
    
    const newProducts = [
      ...selectedProducts,
      {
        product_id: productId,
        product_name: product.name,
        quantity: 1
      }
    ];
    onChange(branchId, newProducts);
  };

  const handleRemoveProduct = (productId) => {
    const newProducts = selectedProducts.filter(p => p.product_id !== productId);
    onChange(branchId, newProducts);
  };

  const handleQuantityChange = (productId, quantity) => {
    const newProducts = selectedProducts.map(p => 
      p.product_id === productId ? { ...p, quantity: parseInt(quantity) || 0 } : p
    );
    onChange(branchId, newProducts);
  };

  // Get available products (not yet selected)
  const availableProducts = products.filter(
    p => !selectedProducts.find(sp => sp.product_id === p.id)
  );

  return (
    <div className="flex flex-col gap-2" onClick={e => e.stopPropagation()}>
      {/* Selected Products Display */}
      {selectedProducts.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {selectedProducts.map(item => (
            <div 
              key={item.product_id} 
              className="flex items-center gap-1 bg-purple-50 border border-purple-200 rounded-md px-2 py-1"
            >
              <span className="text-xs text-purple-700">{item.product_name}</span>
              <Input
                type="number"
                min="1"
                max="999"
                className="h-5 w-12 text-xs text-center p-0"
                value={item.quantity || ''}
                onChange={(e) => handleQuantityChange(item.product_id, e.target.value)}
                onClick={e => e.stopPropagation()}
              />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemoveProduct(item.product_id);
                }}
                className="text-red-400 hover:text-red-600"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add Product Button */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 text-xs gap-1"
            onClick={e => e.stopPropagation()}
          >
            <Plus className="w-3 h-3" />
            הוסף מוצר
          </Button>
        </PopoverTrigger>
        <PopoverContent 
          className="w-56 p-2" 
          align="start"
          onClick={e => e.stopPropagation()}
        >
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {availableProducts.length === 0 ? (
              <p className="text-xs text-gray-500 text-center py-2">כל המוצרים נבחרו</p>
            ) : (
              availableProducts.map(product => (
                <Button
                  key={product.id}
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start text-sm h-8"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAddProduct(product.id);
                    setOpen(false);
                  }}
                >
                  <Package className="w-3 h-3 ml-2" />
                  {product.name}
                </Button>
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>

      {/* Total Summary */}
      {totalBoxes > 0 && (
        <Badge variant="secondary" className="bg-green-100 text-green-800 self-start">
          סה"כ: {totalBoxes} קרטונים
        </Badge>
      )}
    </div>
  );
}
