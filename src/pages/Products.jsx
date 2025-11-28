import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, Edit, Package, TrendingDown, AlertCircle, Trash2 } from 'lucide-react';
import ProductForm from '../components/products/ProductForm';

export default function Products() {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const queryClient = useQueryClient();
  const today = new Date().toISOString().split('T')[0];

  const { data: products = [], isLoading } = useQuery({
    queryKey: ['products'],
    queryFn: () => base44.entities.Product.list('-created_date'),
  });

  const { data: priceClosings = [] } = useQuery({
    queryKey: ['price-closings'],
    queryFn: () => base44.entities.PriceClosing.list(),
  });

  // פונקציה למציאת מחיר רכש מסגירת מחירים לפי תאריך היום
  const getPurchasePriceForProduct = (productName) => {
    const matchingClosing = priceClosings.find(closing => {
      const matchesProduct = closing.product_name === productName;
      const inDateRange = closing.from_date <= today && closing.to_date >= today;
      return matchesProduct && inDateRange;
    });
    return matchingClosing?.price_per_unit || null;
  };

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Product.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });

  const filteredProducts = products.filter(p =>
    p.name?.toLowerCase().includes(search.toLowerCase()) ||
    p.category?.includes(search)
  );

  const categoryColors = {
    'הדרים': 'bg-orange-100 text-orange-700',
    'פירות_גרעין': 'bg-red-100 text-red-700',
    'פירות_קיץ': 'bg-yellow-100 text-yellow-700',
    'פירות_טרופיים': 'bg-green-100 text-green-700',
    'ירקות': 'bg-emerald-100 text-emerald-700',
    'אחר': 'bg-gray-100 text-gray-700',
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">ניהול מוצרים</h1>
          <p className="text-gray-500 mt-1">{products.length} מוצרים במערכת</p>
        </div>
        <Button
          onClick={() => {
            setEditingProduct(null);
            setShowForm(true);
          }}
          className="bg-green-600 hover:bg-green-700"
        >
          <Plus className="w-4 h-4 ml-2" />
          הוסף מוצר
        </Button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
        <Input
          placeholder="חיפוש מוצרים..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pr-10"
        />
      </div>

      {/* Form Modal */}
      {showForm && (
        <ProductForm
          product={editingProduct}
          onClose={() => {
            setShowForm(false);
            setEditingProduct(null);
          }}
        />
      )}

      {/* Products Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        {filteredProducts.map((product) => (
          <Card key={product.id} className="overflow-hidden hover:shadow-lg transition-shadow">
            <CardContent className="p-0">
              {/* Product Image */}
              <div className="h-32 bg-gradient-to-br from-green-100 to-emerald-100 flex items-center justify-center">
                {product.image_url ? (
                  <img
                    src={product.image_url}
                    alt={product.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Package className="w-12 h-12 text-green-300" />
                )}
              </div>

              {/* Product Info */}
              <div className="p-3 space-y-2">
                <div>
                  <h3 className="font-bold text-sm text-gray-900 line-clamp-1">{product.name}</h3>
                  <Badge className={`mt-1 text-xs ${categoryColors[product.category]}`}>
                    {product.category?.replace(/_/g, ' ')}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <p className="text-gray-500">מחיר מכירה</p>
                    <p className="font-bold text-green-600">
                      ₪{product.price_per_unit}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-500">מחיר רכש</p>
                    <p className="font-medium">
                      ₪{getPurchasePriceForProduct(product.name) || product.purchase_price || 0}
                    </p>
                    {getPurchasePriceForProduct(product.name) && (
                      <span className="text-[10px] text-blue-500">מסגירה</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-1 border-t">
                  <div className="flex items-center gap-1">
                    <Package className="w-3 h-3 text-gray-400" />
                    <span className={`font-medium ${
                      (product.stock_quantity || 0) < 100 ? 'text-red-600' : 'text-gray-700'
                    }`}>
                      {product.stock_quantity || 0} במלאי
                    </span>
                  </div>
                  {(product.stock_quantity || 0) < 100 && (
                    <AlertCircle className="w-3 h-3 text-red-500" />
                  )}
                </div>

                {product.season_start && (
                  <div className="text-xs text-gray-500 flex items-center gap-1">
                    <TrendingDown className="w-3 h-3" />
                    {product.season_start} - {product.season_end}
                  </div>
                )}

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 text-xs h-7"
                    onClick={() => {
                      setEditingProduct(product);
                      setShowForm(true);
                    }}
                  >
                    <Edit className="w-3 h-3 ml-1" />
                    ערוך
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                    onClick={() => {
                      if (window.confirm('האם למחוק את המוצר?')) {
                        deleteMutation.mutate(product.id);
                      }
                    }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredProducts.length === 0 && !isLoading && (
        <div className="text-center py-12">
          <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">לא נמצאו מוצרים</p>
        </div>
      )}
    </div>
  );
}