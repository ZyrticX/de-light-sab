import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Search, MapPin, List, Package, Plus } from 'lucide-react';

const REGION_ORDER = ["דרום","שפלה","מרכז","גוש דן","פתח תקווה","שרון","צפון","לא ידוע"];
const regionIndex = r => {
  const i = REGION_ORDER.indexOf(r?.trim());
  return i >= 0 ? i : REGION_ORDER.length - 1;
};

export default function AddStopModal({ isOpen, onClose, onAddStops }) {
  const [selectedBranches, setSelectedBranches] = useState([]);
  const [branchBoxQuantities, setBranchBoxQuantities] = useState({});
  const [viewMode, setViewMode] = useState('branches');
  const [searchQuery, setSearchQuery] = useState('');

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => base44.entities.Customer.list(),
  });

  const allBranches = customers.flatMap(customer => 
    (customer.branches || []).map((branch, idx) => ({
      id: `${customer.id}_${idx}`,
      customer_name: customer.name,
      branch_name: branch.branch_name,
      address: branch.address,
      city: branch.city,
      region: branch.region || customer.region || "לא ידוע",
      delivery_zone: branch.delivery_zone,
      original_branch: branch
    }))
  ).filter(b => b.address && b.city);

  // Grouping logic
  const citiesWithBranches = allBranches.reduce((acc, branch) => {
    if (!branch.city) return acc;
    if (!acc[branch.city]) acc[branch.city] = [];
    acc[branch.city].push(branch);
    return acc;
  }, {});
  const cities = Object.keys(citiesWithBranches).sort();

  const regionsWithBranches = allBranches.reduce((acc, branch) => {
    if (!branch.region) return acc;
    if (!acc[branch.region]) acc[branch.region] = [];
    acc[branch.region].push(branch);
    return acc;
  }, {});
  const regions = Object.keys(regionsWithBranches).sort((a, b) => regionIndex(a) - regionIndex(b));

  const zonesWithBranches = allBranches.reduce((acc, branch) => {
    if (!branch.delivery_zone) return acc;
    if (!acc[branch.delivery_zone]) acc[branch.delivery_zone] = [];
    acc[branch.delivery_zone].push(branch);
    return acc;
  }, {});
  const zones = Object.keys(zonesWithBranches).sort();

  const networksWithBranches = allBranches.reduce((acc, branch) => {
    const network = branch.customer_name;
    if (!network) return acc;
    if (!acc[network]) acc[network] = [];
    acc[network].push(branch);
    return acc;
  }, {});
  const networks = Object.keys(networksWithBranches).sort();

  // Selection helpers
  const toggleBranch = (branchId) => {
    setSelectedBranches(prev =>
      prev.includes(branchId)
        ? prev.filter(id => id !== branchId)
        : [...prev, branchId]
    );
  };

  const selectAllBranches = () => setSelectedBranches(allBranches.map(b => b.id));
  const clearAllBranches = () => {
    setSelectedBranches([]);
    setBranchBoxQuantities({});
  };

  const selectGroup = (items) => {
    const ids = items.map(b => b.id);
    setSelectedBranches(prev => [...new Set([...prev, ...ids])]);
  };

  const deselectGroup = (items) => {
    const ids = items.map(b => b.id);
    setSelectedBranches(prev => prev.filter(id => !ids.includes(id)));
  };

  const isGroupSelected = (items) => {
    const ids = items.map(b => b.id);
    return ids.every(id => selectedBranches.includes(id));
  };

  const handleAdd = () => {
    const stopsToAdd = selectedBranches.map(branchId => {
      const branch = allBranches.find(b => b.id === branchId);
      // Extract customer_id from the branch id (format: "customerId_branchIndex")
      const [customerId] = branchId.split('_');
      return {
        branch_id: branchId,
        customer_id: customerId,
        customer_name: branch.customer_name,
        branch_name: branch.branch_name,
        address: `${branch.address}, ${branch.city}`,
        city: branch.city,
        region: branch.region,
        boxes_planned: branchBoxQuantities[branchId] || 0,
        estimated_arrival: '',
        status: 'ממתין',
        _uid: Math.random().toString(36).substr(2, 9)
      };
    });
    onAddStops(stopsToAdd);
    onClose();
    clearAllBranches();
  };

  const renderBranchItem = (branch) => (
    <div
      key={branch.id}
      className="flex items-start gap-2 p-2 border rounded-lg hover:bg-gray-50"
    >
      <Checkbox
        checked={selectedBranches.includes(branch.id)}
        onCheckedChange={() => toggleBranch(branch.id)}
        className="mt-1"
      />
      <div 
        className="flex-1 space-y-1 cursor-pointer"
        onClick={() => toggleBranch(branch.id)}
      >
        <div className="flex items-center gap-2">
          <p className="font-medium text-sm">
            {branch.customer_name} - {branch.branch_name}
          </p>
        </div>
        <p className="text-xs text-gray-500">{branch.address}, {branch.city}</p>
      </div>
      {selectedBranches.includes(branch.id) && (
        <div className="flex items-center gap-1">
          <Package className="w-4 h-4 text-gray-400" />
          <Input
            type="number"
            min="0"
            placeholder="0"
            value={branchBoxQuantities[branch.id] || ''}
            onChange={(e) => setBranchBoxQuantities({
              ...branchBoxQuantities,
              [branch.id]: parseInt(e.target.value) || 0
            })}
            className="w-20 h-8 text-sm"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );

  const renderGroupSection = (title, items, icon, colorClass) => {
    const filteredItems = items.filter(item => 
      item.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
      <div className="max-h-60 overflow-y-auto space-y-2 border rounded-lg p-3">
        {filteredItems.map(item => {
          let groupBranches;
          if (title === 'cities') groupBranches = citiesWithBranches[item];
          else if (title === 'regions') groupBranches = regionsWithBranches[item];
          else if (title === 'zones') groupBranches = zonesWithBranches[item];
          else if (title === 'networks') groupBranches = networksWithBranches[item];

          const selectedCount = groupBranches.filter(b => selectedBranches.includes(b.id)).length;

          return (
            <div key={item} className="border rounded-lg p-2 space-y-2">
              <div className="flex items-center gap-3">
                <Checkbox
                  checked={isGroupSelected(groupBranches)}
                  onCheckedChange={(checked) => checked ? selectGroup(groupBranches) : deselectGroup(groupBranches)}
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    {React.cloneElement(icon, { className: `w-4 h-4 ${colorClass}` })}
                    <p className="font-bold">{item}</p>
                    <span className="text-sm text-gray-500">
                      ({selectedCount}/{groupBranches.length} נבחרו)
                    </span>
                  </div>
                </div>
              </div>
              <div className="mr-7 space-y-1">
                {groupBranches.map(branch => renderBranchItem(branch))}
              </div>
            </div>
          );
        })}
        {filteredItems.length === 0 && (
          <p className="text-center text-gray-500 py-8 text-sm">לא נמצאו תוצאות</p>
        )}
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>הוספת תחנות למסלול</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <Label>בחר סניפים ({selectedBranches.length} נבחרו)</Label>
            <div className="flex gap-2 flex-wrap">
              <Button variant={viewMode === 'branches' ? 'default' : 'outline'} size="sm" onClick={() => setViewMode('branches')}>
                <List className="w-4 h-4 ml-1" /> סניפים
              </Button>
              <Button variant={viewMode === 'cities' ? 'default' : 'outline'} size="sm" onClick={() => setViewMode('cities')}>
                <MapPin className="w-4 h-4 ml-1" /> ערים
              </Button>
              <Button variant={viewMode === 'regions' ? 'default' : 'outline'} size="sm" onClick={() => setViewMode('regions')}>
                <MapPin className="w-4 h-4 ml-1" /> אזורים
              </Button>
              <Button variant={viewMode === 'networks' ? 'default' : 'outline'} size="sm" onClick={() => setViewMode('networks')}>
                <List className="w-4 h-4 ml-1" /> רשתות
              </Button>
              <Button variant="outline" size="sm" onClick={selectAllBranches}>בחר הכל</Button>
              <Button variant="outline" size="sm" onClick={clearAllBranches}>נקה הכל</Button>
            </div>
          </div>

          <div className="relative">
            <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="חיפוש..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pr-10"
            />
          </div>

          {viewMode === 'branches' && (
            <div className="max-h-60 overflow-y-auto space-y-2 border rounded-lg p-3">
              {allBranches
                .filter(branch => 
                  branch.customer_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  branch.branch_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  branch.city?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  branch.address?.toLowerCase().includes(searchQuery.toLowerCase())
                )
                .map(branch => renderBranchItem(branch))}
              {allBranches.length === 0 && <p className="text-center text-gray-500 py-8">אין סניפים זמינים</p>}
            </div>
          )}

          {viewMode === 'cities' && renderGroupSection('cities', cities, <MapPin />, 'text-blue-600')}
          {viewMode === 'regions' && renderGroupSection('regions', regions, <MapPin />, 'text-orange-600')}
          {viewMode === 'networks' && renderGroupSection('networks', networks, <List />, 'text-purple-600')}

          <div className="flex gap-3 pt-4">
            <Button onClick={handleAdd} className="flex-1 bg-green-600 hover:bg-green-700" disabled={selectedBranches.length === 0}>
              <Plus className="w-4 h-4 ml-2" /> הוסף {selectedBranches.length} תחנות
            </Button>
            <Button variant="outline" onClick={onClose}>ביטול</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}