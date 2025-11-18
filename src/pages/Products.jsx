import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, Edit, Package, TrendingDown, AlertCircle } from 'lucide-react';
import ProductForm from '../components/products/ProductForm';

export default function Products() {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const queryClient = useQueryClient();

  const { data: products = [], isLoading } = useQuery({
    queryKey: ['products'],
    queryFn: () => base44.entities.Product.list('-created_date'),
  });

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
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredProducts.map((product) => (
          <Card key={product.id} className="overflow-hidden hover:shadow-lg transition-shadow">
            <CardContent className="p-0">
              {/* Product Image */}
              <div className="h-40 bg-gradient-to-br from-green-100 to-emerald-100 flex items-center justify-center">
                {product.image_url ? (
                  <img
                    src={product.image_url}
                    alt={product.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Package className="w-16 h-16 text-green-300" />
                )}
              </div>

              {/* Product Info */}
              <div className="p-4 space-y-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="font-bold text-lg text-gray-900">{product.name}</h3>
                    <Badge className={`mt-1 ${categoryColors[product.category]}`}>
                      {product.category?.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-gray-500">מחיר מכירה</p>
                    <p className="font-bold text-green-600">
                      ₪{product.price_per_unit} / {product.unit}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-500">מחיר רכש</p>
                    <p className="font-medium">
                      ₪{product.purchase_price || 0} / {product.unit}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t">
                  <div className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-gray-400" />
                    <span className={`text-sm font-medium ${
                      (product.stock_quantity || 0) < 100 ? 'text-red-600' : 'text-gray-700'
                    }`}>
                      {product.stock_quantity || 0} {product.unit} במלאי
                    </span>
                  </div>
                  {(product.stock_quantity || 0) < 100 && (
                    <AlertCircle className="w-4 h-4 text-red-500" />
                  )}
                </div>

                {product.season_start && (
                  <div className="text-xs text-gray-500 flex items-center gap-1">
                    <TrendingDown className="w-3 h-3" />
                    עונה: {product.season_start} - {product.season_end}
                  </div>
                )}

                <div className="flex gap-2 pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      setEditingProduct(product);
                      setShowForm(true);
                    }}
                  >
                    <Edit className="w-3 h-3 ml-1" />
                    ערוך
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