import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { X, Link2, Copy, CheckCircle, Search } from 'lucide-react';
import { toast } from 'sonner';
import { createPageUrl } from '../../utils';

export default function BranchOrderLinks({ onClose }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => base44.entities.Customer.list(),
  });

  const allBranches = customers.flatMap(customer => 
    (customer.branches || []).map((branch, idx) => ({
      customer_id: customer.id,
      customer_name: customer.name,
      branch_id: idx,
      branch_name: branch.branch_name,
      city: branch.city
    }))
  );

  const filteredBranches = allBranches.filter(b => 
    b.customer_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    b.branch_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    b.city?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const generateLink = (customerId, branchId) => {
    const baseUrl = window.location.origin;
    const pageUrl = createPageUrl('OrderSubmission');
    return `${baseUrl}${pageUrl}?customer_id=${customerId}&branch_id=${branchId}`;
  };

  const copyLink = (customerId, branchId) => {
    const link = generateLink(customerId, branchId);
    navigator.clipboard.writeText(link);
    setCopiedId(`${customerId}_${branchId}`);
    toast.success('הלינק הועתק ללוח!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between border-b sticky top-0 bg-white z-10">
          <CardTitle className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-blue-600" />
            לינקים להזמנות לסניפים
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>
        <CardContent className="pt-6 space-y-4">
          <div className="bg-blue-50 p-4 rounded-lg">
            <p className="text-sm text-blue-900">
              העתק את הלינק הייחודי לכל סניף ושלח אותו למנהל הסניף בווטסאפ. 
              המנהל יוכל להזמין קרטונים בקלות דרך הלינק והזמנות יכנסו למערכת אוטומטית.
            </p>
          </div>

          <div className="relative">
            <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="חיפוש סניף..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pr-10"
            />
          </div>

          <div className="space-y-2 max-h-96 overflow-y-auto">
            {filteredBranches.map((branch) => {
              const linkId = `${branch.customer_id}_${branch.branch_id}`;
              const isCopied = copiedId === linkId;
              
              return (
                <div
                  key={linkId}
                  className="flex items-center gap-3 p-4 border rounded-lg hover:bg-gray-50"
                >
                  <div className="flex-1">
                    <p className="font-medium">{branch.customer_name} - {branch.branch_name}</p>
                    <p className="text-sm text-gray-500">{branch.city}</p>
                  </div>
                  <Button
                    variant={isCopied ? "default" : "outline"}
                    size="sm"
                    onClick={() => copyLink(branch.customer_id, branch.branch_id)}
                    className={isCopied ? "bg-green-600 hover:bg-green-700" : ""}
                  >
                    {isCopied ? (
                      <>
                        <CheckCircle className="w-4 h-4 ml-2" />
                        הועתק
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 ml-2" />
                        העתק לינק
                      </>
                    )}
                  </Button>
                </div>
              );
            })}
          </div>

          {filteredBranches.length === 0 && (
            <p className="text-center text-gray-500 py-8">
              לא נמצאו סניפים
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}