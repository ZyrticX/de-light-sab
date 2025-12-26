import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X, Plus, Trash2, Search, MapPin, CheckCircle } from 'lucide-react';
import CityAutocomplete from '../common/CityAutocomplete';
import AddressAutocomplete from '../common/AddressAutocomplete';

export default function CustomerForm({ customer, onClose }) {
  const [formData, setFormData] = useState(customer || {
    name: '',
    type: 'סניף',
    contact_person: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    delivery_zone: 'מרכז',
    credit_limit: 0,
    payment_terms: 'שוטף+30',
    status: 'פעיל',
    branches: []
  });

  const [branchSearch, setBranchSearch] = useState('');

  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (data) => {
      if (customer) {
        return base44.entities.Customer.update(customer.id, data);
      }
      return base44.entities.Customer.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      onClose();
    },
  });

  const addBranch = () => {
    setFormData({
      ...formData,
      branches: [...(formData.branches || []), {
        branch_name: '',
        address: '',
        city: '',
        delivery_zone: 'מרכז',
        contact_person: '',
        phone: '',
        email: '',
        latitude: null,
        longitude: null,
        coordinates_source: null
      }]
    });
  };

  const updateBranch = (index, field, value) => {
    const newBranches = [...(formData.branches || [])];
    newBranches[index] = { ...newBranches[index], [field]: value };
    
    // If address is being changed manually, clear coordinates
    if (field === 'address' && !value.includes(',')) {
      newBranches[index].latitude = null;
      newBranches[index].longitude = null;
      newBranches[index].coordinates_source = null;
    }
    
    setFormData({ ...formData, branches: newBranches });
  };

  const updateBranchCoordinates = (index, coords) => {
    const newBranches = [...(formData.branches || [])];
    newBranches[index] = {
      ...newBranches[index],
      latitude: coords.latitude,
      longitude: coords.longitude,
      coordinates_source: 'google_places'
    };
    setFormData({ ...formData, branches: newBranches });
  };

  const removeBranch = (index) => {
    setFormData({
      ...formData,
      branches: formData.branches.filter((_, i) => i !== index)
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    mutation.mutate(formData);
  };

  // Check if branch has valid coordinates
  const hasBranchCoordinates = (branch) => {
    return branch.latitude && branch.longitude && 
           typeof branch.latitude === 'number' && 
           typeof branch.longitude === 'number';
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between border-b">
          <CardTitle>{customer ? 'עריכת לקוח' : 'לקוח חדש'}</CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2 md:col-span-2">
                <Label>שם הלקוח / הרשת *</Label>
                <Input
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                />
              </div>

              <div className="space-y-2">
                <Label>סוג *</Label>
                <Select
                  value={formData.type}
                  onValueChange={(value) => setFormData({...formData, type: value})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="רשת">רשת</SelectItem>
                    <SelectItem value="סניף">סניף</SelectItem>
                    <SelectItem value="לקוח_פרטי">לקוח פרטי</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>סטטוס</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({...formData, status: value})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="פעיל">פעיל</SelectItem>
                    <SelectItem value="לא_פעיל">לא פעיל</SelectItem>
                    <SelectItem value="הקפאה">הקפאה</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>איש קשר</Label>
                <Input
                  value={formData.contact_person}
                  onChange={(e) => setFormData({...formData, contact_person: e.target.value})}
                />
              </div>

              <div className="space-y-2">
                <Label>טלפון *</Label>
                <Input
                  required
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({...formData, phone: e.target.value})}
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label>אימייל</Label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label>כתובת *</Label>
                <AddressAutocomplete
                  value={formData.address}
                  onChange={(value) => setFormData({...formData, address: value})}
                  onCoordinatesChange={(coords) => setFormData({
                    ...formData, 
                    lat: coords.latitude, 
                    lng: coords.longitude
                  })}
                  placeholder="הקלד כתובת מלאה..."
                  showCoordinateStatus={true}
                />
              </div>

              <div className="space-y-2">
                <Label>עיר</Label>
                <CityAutocomplete
                  value={formData.city}
                  onChange={(value) => setFormData({...formData, city: value})}
                  placeholder="הקלד שם עיר..."
                />
              </div>

              <div className="space-y-2">
                <Label>אזור חלוקה</Label>
                <Select
                  value={formData.delivery_zone}
                  onValueChange={(value) => setFormData({...formData, delivery_zone: value})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="צפון">צפון</SelectItem>
                    <SelectItem value="מרכז">מרכז</SelectItem>
                    <SelectItem value="דרום">דרום</SelectItem>
                    <SelectItem value="ירושלים">ירושלים</SelectItem>
                    <SelectItem value="שפלה">שפלה</SelectItem>
                    <SelectItem value="כל_הארץ">כל הארץ</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>תנאי תשלום</Label>
                <Select
                  value={formData.payment_terms}
                  onValueChange={(value) => setFormData({...formData, payment_terms: value})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="מזומן">מזומן</SelectItem>
                    <SelectItem value="שוטף+30">שוטף+30</SelectItem>
                    <SelectItem value="שוטף+60">שוטף+60</SelectItem>
                    <SelectItem value="שוטף+90">שוטף+90</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>מסגרת אשראי</Label>
                <Input
                  type="number"
                  value={formData.credit_limit}
                  onChange={(e) => setFormData({...formData, credit_limit: parseFloat(e.target.value)})}
                />
              </div>
            </div>

            {/* Branches Section */}
            <div className="space-y-3 pt-4 border-t">
              <div className="flex justify-between items-center">
                <Label className="text-base font-semibold">סניפים ({formData.branches?.length || 0})</Label>
                <Button type="button" variant="outline" size="sm" onClick={addBranch}>
                  <Plus className="w-4 h-4 ml-1" />
                  הוסף סניף
                </Button>
              </div>

              {formData.branches && formData.branches.length > 0 && (
                <div className="relative">
                  <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    placeholder="חיפוש סניף לפי שם, עיר או כתובת..."
                    value={branchSearch}
                    onChange={(e) => setBranchSearch(e.target.value)}
                    className="pr-10"
                  />
                </div>
              )}

              <div className="space-y-3 max-h-96 overflow-y-auto">
                {formData.branches?.filter((branch) => {
                  if (!branchSearch) return true;
                  const searchLower = branchSearch.toLowerCase();
                  return (
                    branch.branch_name?.toLowerCase().includes(searchLower) ||
                    branch.city?.toLowerCase().includes(searchLower) ||
                    branch.address?.toLowerCase().includes(searchLower)
                  );
                }).map((branch, index) => (
                  <Card key={index} className="bg-gray-50">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-2">
                          <Label className="font-medium">סניף {index + 1}</Label>
                          {hasBranchCoordinates(branch) ? (
                            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                              <CheckCircle className="w-3 h-3 ml-1" />
                              קואורדינטות
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                              <MapPin className="w-3 h-3 ml-1" />
                              חסרות קואורדינטות
                            </Badge>
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeBranch(index)}
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-2">
                          <Label className="text-sm">שם הסניף</Label>
                          <Input
                            value={branch.branch_name}
                            onChange={(e) => updateBranch(index, 'branch_name', e.target.value)}
                            placeholder="למשל: סניף ת״א"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-sm">איש קשר</Label>
                          <Input
                            value={branch.contact_person}
                            onChange={(e) => updateBranch(index, 'contact_person', e.target.value)}
                          />
                        </div>

                        <div className="space-y-2 md:col-span-2">
                          <Label className="text-sm flex items-center gap-2">
                            כתובת
                            {hasBranchCoordinates(branch) && (
                              <span className="text-xs text-green-600">
                                ({branch.latitude?.toFixed(4)}, {branch.longitude?.toFixed(4)})
                              </span>
                            )}
                          </Label>
                          <AddressAutocomplete
                            value={branch.address}
                            onChange={(value) => updateBranch(index, 'address', value)}
                            onCoordinatesChange={(coords) => updateBranchCoordinates(index, coords)}
                            placeholder="הקלד כתובת מלאה..."
                            showCoordinateStatus={true}
                          />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-sm">עיר</Label>
                          <CityAutocomplete
                            value={branch.city}
                            onChange={(value) => updateBranch(index, 'city', value)}
                            placeholder="הקלד שם עיר..."
                          />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-sm">אזור חלוקה</Label>
                          <Select
                            value={branch.delivery_zone || 'מרכז'}
                            onValueChange={(value) => updateBranch(index, 'delivery_zone', value)}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="בחר אזור חלוקה" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="צפון">צפון</SelectItem>
                              <SelectItem value="מרכז">מרכז</SelectItem>
                              <SelectItem value="דרום">דרום</SelectItem>
                              <SelectItem value="ירושלים">ירושלים</SelectItem>
                              <SelectItem value="שפלה">שפלה</SelectItem>
                              <SelectItem value="כל_הארץ">כל הארץ</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label className="text-sm">טלפון</Label>
                          <Input
                            type="tel"
                            value={branch.phone}
                            onChange={(e) => updateBranch(index, 'phone', e.target.value)}
                          />
                        </div>

                        <div className="space-y-2 md:col-span-2">
                          <Label className="text-sm">אימייל</Label>
                          <Input
                            type="email"
                            value={branch.email}
                            onChange={(e) => updateBranch(index, 'email', e.target.value)}
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button type="submit" className="flex-1 bg-green-600 hover:bg-green-700">
                {customer ? 'עדכן' : 'צור'} לקוח
              </Button>
              <Button type="button" variant="outline" onClick={onClose}>
                ביטול
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
